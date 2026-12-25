//! 스탠딩(표정 이미지) 파일과 따로 띄운 스탠딩 창 (→ specs/015).
//! 폴더·캐릭터 목록은 `store`의 `portraits.json`에 두고, 자른 이미지만 앱 데이터 폴더의 `portraits/`에 파일로 둔다.
//! 폴더 하나를 이미지까지 한 파일(.trpgportraits)로 내보내고 가져올 수 있다.

use std::fs;
use std::io::Read;
use std::path::PathBuf;

use flate2::read::GzDecoder;
use serde_json::Value;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;

use crate::export::{percent_decode, sanitize_file_name};
use crate::session::gzip;

/// 따로 띄운 스탠딩 창의 라벨. 이 창은 `/portraits` 경로(스탠딩 보기만 있는 페이지)를 연다.
pub const WINDOW_LABEL: &str = "portraits";

/// 따로 띄운 창이 열리고 닫힐 때 본 창에 알리는 이벤트 (값: 열려 있는지). 본 창의 「따로 띄우기」 토글이 듣는다.
pub const WINDOW_EVENT: &str = "portraits:window";

/// 이미지 파일 이름인지 (프런트엔드가 만든 `<id>.png|webp`만, 경로 조작 방지).
fn valid_image_name(name: &str) -> bool {
    let Some((stem, ext)) = name.rsplit_once('.') else { return false };
    (ext == "png" || ext == "webp")
        && !stem.is_empty()
        && stem.len() <= 40
        && stem.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

fn image_path<R: Runtime>(app: &AppHandle<R>, name: &str) -> Result<PathBuf, String> {
    if !valid_image_name(name) {
        return Err(format!("잘못된 이미지 이름: {name}"));
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("portraits");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join(name))
}

/// 자른 이미지 하나를 쓴다. 본문은 이미지 바이트, `x-file-name` 헤더는 파일 이름.
pub fn save_image<R: Runtime>(app: &AppHandle<R>, request: &Request<'_>) -> Result<(), String> {
    let name = request
        .headers()
        .get("x-file-name")
        .and_then(|v| v.to_str().ok())
        .ok_or("x-file-name 헤더가 없습니다")?
        .to_string();
    let InvokeBody::Raw(bytes) = request.body() else { return Err("내용이 비어 있습니다".into()) };
    let path = image_path(app, &name)?;
    let tmp = path.with_extension("tmp-trpg");
    fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

pub fn load_image<R: Runtime>(app: &AppHandle<R>, name: &str) -> Result<Vec<u8>, String> {
    fs::read(image_path(app, name)?).map_err(|e| e.to_string())
}

/// 이미지 파일들을 지운다. 이미 없는 파일은 넘어간다. (어느 폴더도 쓰지 않게 된 이미지만 프런트엔드가 보낸다)
pub fn delete_images<R: Runtime>(app: &AppHandle<R>, names: &[String]) -> Result<(), String> {
    for name in names {
        match fs::remove_file(image_path(app, name)?) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e.to_string()),
            _ => {}
        }
    }
    Ok(())
}

// ── 폴더 파일 (.trpgportraits) ──
// gzip으로 압축한 묶음: 머리 `TRPGPORT` + 판 1 + 폴더 JSON(길이 u32) + 이미지 수(u32) + 이미지마다 [이름 길이 u8, 이름, 크기 u32, 바이트].
// 폴더 JSON은 `{"name": 폴더 이름, "characters": [...]}` (portraits.json의 폴더 한 개와 같은 모양, 프런트엔드가 읽고 고침).

pub const FOLDER_EXTENSION: &str = "trpgportraits";
const MAGIC: &[u8; 8] = b"TRPGPORT";
const FOLDER_VERSION: u8 = 1;
/// 압축 해제 상한 (압축 폭탄 방지)
const MAX_DECOMPRESSED: u64 = 1024 * 1024 * 1024;

/// 이미지 이름과 바이트
type Images = Vec<(String, Vec<u8>)>;

/// 폴더 JSON이 쓰는 이미지 이름: `characters[*].portraits[*].image` (앱이 만든 이름만, 겹침 없이)
fn images_in_folder(folder: &Value) -> Vec<String> {
    let mut names = Vec::new();
    let characters = folder.get("characters").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
    for character in characters {
        let cards = character.get("portraits").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
        for card in cards {
            if let Some(name) = card.get("image").and_then(Value::as_str)
                && valid_image_name(name)
                && !names.iter().any(|n| n == name)
            {
                names.push(name.to_string());
            }
        }
    }
    names
}

fn pack_folder(json: &[u8], images: &[(String, Vec<u8>)]) -> Result<Vec<u8>, String> {
    let len = |n: usize| u32::try_from(n).map_err(|_| "폴더가 너무 큽니다".to_string());
    let mut out = Vec::with_capacity(json.len() + images.iter().map(|(_, b)| b.len() + 48).sum::<usize>() + 32);
    out.extend_from_slice(MAGIC);
    out.push(FOLDER_VERSION);
    out.extend_from_slice(&len(json.len())?.to_le_bytes());
    out.extend_from_slice(json);
    out.extend_from_slice(&len(images.len())?.to_le_bytes());
    for (name, bytes) in images {
        out.push(u8::try_from(name.len()).map_err(|_| "잘못된 이미지 이름".to_string())?);
        out.extend_from_slice(name.as_bytes());
        out.extend_from_slice(&len(bytes.len())?.to_le_bytes());
        out.extend_from_slice(bytes);
    }
    gzip(&out)
}

/// 폴더 JSON과 이미지들. 이름이 잘못된 이미지는 버린다.
fn unpack_folder(file: &[u8]) -> Result<(String, Images), String> {
    const BAD: &str = "스탠딩 폴더 파일이 아니거나 손상되었습니다";
    if !file.starts_with(&[0x1f, 0x8b]) {
        return Err(BAD.into());
    }
    let mut raw = Vec::new();
    GzDecoder::new(file).take(MAX_DECOMPRESSED).read_to_end(&mut raw).map_err(|_| BAD.to_string())?;
    let mut at = 0usize;
    let mut take = |n: usize| -> Result<&[u8], String> {
        let end = at.checked_add(n).filter(|&e| e <= raw.len()).ok_or(BAD)?;
        let part = &raw[at..end];
        at = end;
        Ok(part)
    };
    let u32_at = |b: &[u8]| u32::from_le_bytes([b[0], b[1], b[2], b[3]]) as usize;
    if take(8)? != MAGIC {
        return Err(BAD.into());
    }
    if take(1)?[0] != FOLDER_VERSION {
        return Err("더 새 버전의 앱에서 만든 스탠딩 폴더 파일입니다".into());
    }
    let json_len = u32_at(take(4)?);
    let json = String::from_utf8(take(json_len)?.to_vec()).map_err(|_| BAD.to_string())?;
    let count = u32_at(take(4)?);
    let mut images = Vec::new();
    for _ in 0..count {
        let name_len = take(1)?[0] as usize;
        let name = String::from_utf8_lossy(take(name_len)?).to_string();
        let size = u32_at(take(4)?);
        let bytes = take(size)?.to_vec();
        if valid_image_name(&name) {
            images.push((name, bytes));
        }
    }
    Ok((json, images))
}

/// 폴더 하나를 파일로 내보낸다 (저장 창). 본문은 폴더 JSON, `x-file-name`은 제안할 파일 이름(퍼센트 인코딩).
/// 저장한 경로, 취소하면 None. 없어진 이미지는 빼고 넣는다.
pub fn export_folder<R: Runtime>(app: &AppHandle<R>, request: &Request<'_>) -> Result<Option<String>, String> {
    let InvokeBody::Raw(json) = request.body() else { return Err("내용이 비어 있습니다".into()) };
    let folder: Value = serde_json::from_slice(json).map_err(|e| e.to_string())?;
    let file_name = request
        .headers()
        .get("x-file-name")
        .and_then(|v| v.to_str().ok())
        .map(|v| sanitize_file_name(&percent_decode(v)))
        .unwrap_or_else(|| format!("스탠딩.{FOLDER_EXTENSION}"));
    let mut images = Vec::new();
    for name in images_in_folder(&folder) {
        if let Ok(bytes) = fs::read(image_path(app, &name)?) {
            images.push((name, bytes));
        }
    }
    let packed = pack_folder(json, &images)?;
    let picked = app
        .dialog()
        .file()
        .set_title("스탠딩 폴더 내보내기")
        .set_file_name(file_name)
        .add_filter("TRPG Pasta 스탠딩 폴더", &[FOLDER_EXTENSION])
        .blocking_save_file();
    let Some(picked) = picked else { return Ok(None) };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    let tmp = path.with_extension("tmp-trpg");
    fs::write(&tmp, &packed).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(Some(path.display().to_string()))
}

/// 폴더 파일을 골라(열기 창) 이미지를 앱 데이터에 쓰고 폴더 JSON을 돌려준다. 취소하면 None.
/// 같은 이름의 이미지가 이미 있으면 그대로 둔다 (같은 파일을 두 번 가져온 경우 — 이름이 무작위라 다른 그림일 일은 없다).
pub fn import_folder<R: Runtime>(app: &AppHandle<R>) -> Result<Option<String>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("스탠딩 폴더 가져오기")
        .add_filter("TRPG Pasta 스탠딩 폴더", &[FOLDER_EXTENSION])
        .blocking_pick_file();
    let Some(picked) = picked else { return Ok(None) };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    let (json, images) = unpack_folder(&fs::read(&path).map_err(|e| e.to_string())?)?;
    for (name, bytes) in images {
        let target = image_path(app, &name)?;
        if target.exists() {
            continue;
        }
        let tmp = target.with_extension("tmp-trpg");
        fs::write(&tmp, &bytes).map_err(|e| e.to_string())?;
        fs::rename(&tmp, &target).map_err(|e| e.to_string())?;
    }
    Ok(Some(json))
}

/// 저장해 둔 창 자리 (논리 픽셀). 위치가 없으면 가운데에 연다.
#[derive(serde::Deserialize)]
pub struct WindowPlace {
    x: Option<f64>,
    y: Option<f64>,
    width: f64,
    height: f64,
    pinned: bool,
}

/// 창 머리가 어느 모니터 안에 조금이라도 보이는지 (모니터를 뺐을 때 화면 밖에 열리지 않게).
fn visible_on_some_monitor<R: Runtime>(app: &AppHandle<R>, x: f64, y: f64, width: f64) -> bool {
    let Ok(monitors) = app.available_monitors() else { return false };
    monitors.iter().any(|m| {
        let scale = m.scale_factor();
        let pos = m.position().to_logical::<f64>(scale);
        let size = m.size().to_logical::<f64>(scale);
        // 창 윗부분(제목 줄 근처 40px)이 모니터와 겹치는지
        x + width > pos.x + 40.0 && x < pos.x + size.width - 40.0 && y >= pos.y - 10.0 && y < pos.y + size.height - 40.0
    })
}

/// 스탠딩 창을 연다. 이미 열려 있으면 앞으로 가져온다.
pub fn open_window<R: Runtime>(app: &AppHandle<R>, place: WindowPlace) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
        let _ = window.unminimize();
        return window.set_focus().map_err(|e| e.to_string());
    }
    let width = place.width.clamp(220.0, 2000.0);
    let height = place.height.clamp(200.0, 2000.0);
    let mut builder = WebviewWindowBuilder::new(app, WINDOW_LABEL, WebviewUrl::App("portraits".into()))
        .title("스탠딩")
        .inner_size(width, height)
        .min_inner_size(220.0, 200.0)
        .resizable(true)
        .always_on_top(place.pinned)
        .disable_drag_drop_handler();
    // 저장된 자리가 화면 안이면 거기에, 아니면 가운데에 연다.
    let at = match (place.x, place.y) {
        (Some(x), Some(y)) if visible_on_some_monitor(app, x, y, width) => Some((x, y)),
        _ => None,
    };
    builder = match at {
        Some((x, y)) => builder.position(x, y),
        None => builder.center(),
    };
    let window = builder.build().map_err(|e| e.to_string())?;
    let _ = app.emit(WINDOW_EVENT, true);
    // 배율이 다른 모니터 사이에서도 크기·자리는 논리 픽셀 그대로
    let _ = window.set_size(LogicalSize::new(width, height));
    if let Some((x, y)) = at {
        let _ = window.set_position(LogicalPosition::new(x, y));
    }
    Ok(())
}

/// 본 창이 닫히면 스탠딩 창도 닫는다 (작은 창만 남아 앱이 떠 있지 않게).
/// 따로 띄운 창이 열려 있는지
pub fn is_open<R: Runtime>(app: &AppHandle<R>) -> bool {
    app.get_webview_window(WINDOW_LABEL).is_some()
}

/// 닫기 (닫혔다는 알림은 창이 없어질 때 `lib.rs`의 창 이벤트에서 보낸다)
pub fn close_window<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
        let _ = window.destroy();
    }
}

#[cfg(test)]
mod tests {
    use super::{images_in_folder, pack_folder, unpack_folder, valid_image_name, Value};

    #[test]
    fn folder_file_round_trip() {
        let json = r#"{"name":"폴더","characters":[{"id":"a","name":"A","portraits":[{"id":"1","name":"@x","image":"a1.png"},{"id":"2","name":"@y","image":"../bad.png"},{"id":"3","name":"@z","image":"a1.png"}]},{"id":"b","name":"B"}]}"#;
        let folder: Value = serde_json::from_str(json).unwrap();
        assert_eq!(images_in_folder(&folder), ["a1.png"]);
        let images = vec![("a1.png".to_string(), vec![1u8, 2, 3]), ("x.webp".to_string(), vec![])];
        let packed = pack_folder(json.as_bytes(), &images).unwrap();
        let (back, got) = unpack_folder(&packed).unwrap();
        assert_eq!(back, json);
        assert_eq!(got, images);
    }

    #[test]
    fn rejects_broken_folder_files() {
        assert!(unpack_folder(b"not gzip").is_err());
        assert!(unpack_folder(&crate::session::gzip(b"TRPGPORT").unwrap()).is_err());
        assert!(unpack_folder(&crate::session::gzip(b"TRPGPORT\x01\xff\xff\xff\x00{}").unwrap()).is_err());
        assert!(unpack_folder(&crate::session::gzip(b"OTHERFMT\x01\x00\x00\x00\x00\x00\x00\x00\x00").unwrap()).is_err());
        // 잘못된 이름의 이미지는 버린다
        let packed = super::pack_folder(b"{}", &[("../a.png".to_string(), vec![9])]).unwrap();
        assert_eq!(unpack_folder(&packed).unwrap().1, vec![]);
    }

    #[test]
    fn accepts_only_generated_names() {
        assert!(valid_image_name("mjx2k9-ab12cd.webp"));
        assert!(valid_image_name("a1.png"));
        assert!(!valid_image_name("../a.png"));
        assert!(!valid_image_name("a/b.png"));
        assert!(!valid_image_name("A.png"));
        assert!(!valid_image_name("a.jpg"));
        assert!(!valid_image_name(".png"));
        assert!(!valid_image_name("a.png.exe"));
        assert!(!valid_image_name(&format!("{}.png", "a".repeat(41))));
    }
}

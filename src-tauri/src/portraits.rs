//! 스탠딩(표정 이미지) 파일과 따로 띄운 스탠딩 창 (→ specs/015).
//! 캐릭터 목록은 `store`의 `portraits.json`에 두고, 자른 이미지만 앱 데이터 폴더의 `portraits/`에 파일로 둔다.

use std::fs;
use std::path::PathBuf;

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};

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

/// 이미지 파일들을 지운다. 이미 없는 파일은 넘어간다.
pub fn delete_images<R: Runtime>(app: &AppHandle<R>, names: &[String]) -> Result<(), String> {
    for name in names {
        match fs::remove_file(image_path(app, name)?) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e.to_string()),
            _ => {}
        }
    }
    Ok(())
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
    use super::valid_image_name;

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

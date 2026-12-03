<script lang="ts">
  // 조사 맵 판정 하나. 판정 명령은 「판정 형식」 채팅 매크로로 만든다: {기능} 자리에 기능 이름, 나머지 변수는 입력칸.
  // 입력값은 그 매크로의 마지막 값과 같이 쓴다 (채팅 매크로와 같은 동작: 빈 칸이 있으면 복사하지 않고 그 칸으로 안내).
  import { copyText } from "$lib/clipboard";
  import { Check, Copy, Dices } from "$lib/icons";
  import { missing, parseVars, render } from "$lib/macros/template";
  import { scenario } from "$lib/scenario/state.svelte";
  import ConfirmButton from "$lib/ui/ConfirmButton.svelte";
  import ContentCard from "./ContentCard.svelte";
  import { checkMacro, checkTemplate, markUsed, removeCheck, SKILL_VAR, usedKey } from "./maps.svelte";
  import type { MapCheck, MapNode } from "./types";

  let { check, node, editable = false }: { check: MapCheck; node: MapNode; editable?: boolean } = $props();

  const template = $derived(checkTemplate());
  const macro = $derived(checkMacro());
  /** 매크로가 없을 때(기본 형식) 쓰는 입력값 */
  let localValues = $state<Record<string, string>>({});
  const values = $derived(macro ? macro.values : localValues);
  const inputs = $derived(parseVars(template).filter((v) => v.name !== SKILL_VAR));
  const filled = $derived({ ...values, [SKILL_VAR]: check.skill });
  const command = $derived(render(template, filled));
  const key = $derived(usedKey(check.id, "cmd"));
  const used = $derived(scenario.mapUsed.has(key));

  let card = $state<HTMLDivElement>();
  let flash = $state(false);
  let failed = $state<string[]>([]);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    const empty = missing(template, filled);
    if (empty.length) {
      failed = empty;
      card?.querySelector<HTMLInputElement>(`input[data-var="${CSS.escape(empty[0])}"]`)?.focus();
      return;
    }
    failed = [];
    await copyText(command);
    markUsed(key);
    flash = true;
    clearTimeout(timer);
    timer = setTimeout(() => (flash = false), 1200);
  }

  function setValue(name: string, value: string) {
    values[name] = value;
    failed = failed.filter((n) => n !== name);
  }

  function onCardClick(e: MouseEvent) {
    if ((e.target as HTMLElement).closest("input, button")) return;
    if (window.getSelection()?.toString()) return;
    copy();
  }
</script>

<section class="check">
  {#if editable}
    <div class="edit-head">
      <Dices size={14} />
      <input class="input skill" bind:value={check.skill} placeholder="기능 (예: 관찰력)" aria-label="판정 기능" spellcheck="false" />
      <span class="preview muted" title="판정 형식 매크로로 만든 명령">{command}</span>
      <ConfirmButton onconfirm={() => removeCheck(node, check)} title="판정 지우기 (두 번 눌러야 지워집니다)" confirmLabel="한 번 더 눌러 삭제" />
    </div>
  {:else}
    <div
      bind:this={card}
      class="command"
      class:used
      class:flash
      role="button"
      tabindex="0"
      title="누르면 판정 명령 복사"
      onclick={onCardClick}
      onkeydown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          copy();
        }
      }}
    >
      <div class="head">
        <span class="label"><Dices size={13} /> 〈{check.skill || "기능"}〉 판정</span>
        <span class="status" aria-hidden="true">{#if flash}<Check size={14} /> 복사됨{:else}<Copy size={14} />{/if}</span>
      </div>
      <p class="cmd">{command}</p>
      {#if inputs.length}
        <div class="vars">
          {#each inputs as v (v.name)}
            <label class:missing={failed.includes(v.name)}>
              <span>{v.name}</span>
              <input
                class="input"
                data-var={v.name}
                value={values[v.name] ?? ""}
                oninput={(e) => setValue(v.name, e.currentTarget.value)}
                onkeydown={(e) => {
                  if (e.key === "Enter" && !e.isComposing) {
                    e.preventDefault();
                    copy();
                  }
                }}
                placeholder={v.choices.join(" / ")}
                spellcheck="false"
              />
            </label>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
  <ContentCard content={check.success} label="성공" tone="ok" usedKey={usedKey(check.id, "ok")} {editable} placeholder="성공했을 때 붙여 넣을 묘사" />
  <ContentCard content={check.failure} label="실패" tone="ng" usedKey={usedKey(check.id, "ng")} {editable} placeholder="실패했을 때 붙여 넣을 묘사" />
</section>

<style>
  .check {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface-2);
  }

  .edit-head {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--text-muted);
  }

  .skill {
    width: 140px;
    height: 30px;
  }

  .preview {
    flex: 1;
    overflow: hidden;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .command {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    cursor: pointer;
    transition: border-color 0.12s, box-shadow 0.12s;
  }

  .command:hover {
    border-color: var(--accent);
  }

  .command.used .cmd {
    opacity: 0.5;
  }

  .command.flash {
    border-color: var(--ok);
    box-shadow: 0 0 0 3px var(--ok-soft);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--text-muted);
    font-size: 12px;
    font-weight: 600;
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--text-faint);
    font-size: 11px;
  }

  .command:hover .status {
    color: var(--accent);
  }

  .command.flash .status {
    color: var(--ok);
  }

  .cmd {
    margin: 0;
    font-size: 14px;
    font-weight: 500;
  }

  .vars {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .vars label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text-muted);
    font-size: 12px;
  }

  .vars .input {
    width: 90px;
    height: 28px;
  }

  .vars label.missing .input {
    border-color: var(--danger);
  }
</style>

// 法官台詞邏輯：變數代入、自訂／預設選擇、編輯器草稿整理。
// 台詞內容本身（預設台詞、階段定義、變數說明、變數文字片段）全部在
// 設定檔 game/config.ts（本體 game/scriptConfig.ts），這裡不寫任何一句台詞。
// 流程實際唸的 = 編輯器看到的（自訂台詞或預設台詞）代入變數，沒有 fallback 整句。

import {
  DEFAULT_SCRIPTS, SCRIPT_STAGES, SCRIPT_VARIABLE_VALUES,
  type CloseActor, type ScriptStageId,
} from "./config";

export type CustomScripts = Record<string, string>;

export function substitute(text: string, vars: Record<string, string>): string {
  return text.replace(/\{([^}]+)\}/g, (whole, key: string) => vars[key] ?? whole);
}

// 某階段目前生效的台詞文字（自訂優先，沒有自訂用設定檔預設），尚未代入變數
export function effectiveScriptText(custom: CustomScripts, stage: ScriptStageId): string {
  return custom[stage] ?? DEFAULT_SCRIPTS[stage];
}

// 有自訂台詞就用自訂（代入變數），沒有就用設定檔預設（代入變數）。
// 情境變體（平安夜、女巫倒牌情境等）是各自獨立的階段，自訂一般情境不會蓋掉變體台詞。
export function resolveScript(
  custom: CustomScripts,
  stage: ScriptStageId,
  round: number,
  vars: Record<string, string>,
): string {
  const allVars = { 回合: String(round), ...vars };
  return substitute(effectiveScriptText(custom, stage), allVars);
}

/* ---------- 閉眼銜接變數的值（文字片段來自設定檔，這裡只判斷帶不帶入） ---------- */

// 設定檔閉眼句去掉句號，用來偵測某階段台詞是否已經喊過該角色閉眼
function closePhrase(actor: CloseActor): string {
  return SCRIPT_VARIABLE_VALUES.close[actor].replace(/。$/, "");
}

// {上一位閉眼}：上一階段台詞已經喊過該角色閉眼就空白（不重複喊），
// 還沒喊過才帶入設定檔的閉眼銜接句。
export function prevCloseValue(
  custom: CustomScripts,
  prevStage: ScriptStageId,
  actor: CloseActor,
): string {
  const prevText = effectiveScriptText(custom, prevStage);
  return prevText.includes(closePhrase(actor))
    ? ""
    : SCRIPT_VARIABLE_VALUES.close[actor];
}

// 女巫台詞的 {女巫閉眼}：預言家台詞會喊女巫閉眼（寫了閉眼句或 {上一位閉眼} 變數）、
// 或女巫台詞本身已寫了閉眼句，就空白；都沒有才在這裡補上，避免漏喊。
export function witchCloseValue(
  custom: CustomScripts,
  witchStage: ScriptStageId,
): string {
  const witchText = effectiveScriptText(custom, witchStage);
  const seerText = effectiveScriptText(custom, "seer");
  const seerWillClose = seerText.includes(closePhrase("女巫")) || seerText.includes("{上一位閉眼}");
  if (witchText.includes(closePhrase("女巫")) || seerWillClose) return "";
  return SCRIPT_VARIABLE_VALUES.close.女巫;
}

// 預言家台詞的 {上一位閉眼}：女巫台詞已經喊過女巫閉眼（寫了閉眼句，
// 或 {女巫閉眼} 變數在女巫階段補喊了）就空白，否則帶入閉眼銜接句。
export function seerPrevCloseValue(
  custom: CustomScripts,
  witchStage: ScriptStageId,
): string {
  const witchText = effectiveScriptText(custom, witchStage);
  const alreadyClosed = witchText.includes(closePhrase("女巫")) ||
    (witchText.includes("{女巫閉眼}") && witchCloseValue(custom, witchStage) !== "");
  return alreadyClosed ? "" : SCRIPT_VARIABLE_VALUES.close.女巫;
}

// 女巫 {用藥詢問} 的值：依藥水狀態從設定檔挑一句
export function potionAskValue(potions: { antidote: boolean; poison: boolean }): string {
  const ask = SCRIPT_VARIABLE_VALUES.potionAsk;
  if (potions.antidote && potions.poison) return ask.both;
  if (potions.antidote) return ask.antidoteOnly;
  if (potions.poison) return ask.poisonOnly;
  return ask.none;
}

/* ---------- 編輯器草稿 ---------- */

// 編輯器開啟時的草稿：有自訂用自訂，沒有就先填設定檔預設讓主持人直接改
export function initialScriptDraft(custom: CustomScripts): Record<string, string> {
  const draft: Record<string, string> = {};
  for (const s of SCRIPT_STAGES) draft[s.id] = custom[s.id] ?? s.defaultScript;
  return draft;
}

// 保存前整理：空白或跟預設一樣 = 用預設台詞，不存
export function buildScriptPayload(draft: Record<string, string>): CustomScripts {
  const payload: CustomScripts = {};
  for (const s of SCRIPT_STAGES) {
    const text = (draft[s.id] ?? "").trim();
    if (text && text !== s.defaultScript) payload[s.id] = text;
  }
  return payload;
}

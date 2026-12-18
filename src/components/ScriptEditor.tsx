// 自訂台詞編輯器：逐階段編輯法官台詞，保存走 server action 永久保存。
// 前提：App 保證 custom 已成功從 server 讀到才會掛載這裡，
// 否則草稿會全是預設台詞，一保存就把已保存的自訂台詞整組洗掉。
// 階段清單與預設台詞來自設定檔 game/config，這裡不寫死任何一句台詞；
// 編輯器顯示的預設台詞就是流程實際唸的台詞（變數代入當下值）。

import { useEffect, useState } from "react";
import { COMPOSITION, ROLES } from "../game/roles";
import { SCRIPT_STAGES } from "../game/config";
import {
  buildScriptPayload, initialScriptDraft, type CustomScripts,
} from "../game/scripts";

export function ScriptEditor({ custom, saving, saveError, onClose, onSave }: {
  custom: CustomScripts;
  saving: boolean;
  saveError: string;
  onClose: () => void;
  onSave: (payload: CustomScripts) => void;
}) {
  // 每次打開都是新掛載，草稿從目前保存的自訂台詞（或預設）開始；
  // 保存失敗時元件不卸載，編輯內容不會消失
  const [draft, setDraft] = useState<Record<string, string>>(() => initialScriptDraft(custom));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="自訂法官台詞"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="mx-auto my-2 w-full max-w-2xl rounded-xl border border-[#2d3546] bg-[#1c212b] p-4 sm:p-5">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-lg font-bold text-[#7cc4fa]">✏️ 自訂法官台詞</h2>
          <span className="flex-1" />
          <button type="button" className="btn btn-small" aria-label="關閉自訂台詞"
            onClick={onClose}>
            ✕ 關閉
          </button>
        </div>
        <p className="mb-4 text-sm leading-relaxed text-[#9aa6bd]">
          改每個階段法官要唸的台詞，按「保存台詞」後永久保存，下次打開還在。
          這裡看到的台詞就是流程實際唸的台詞，沒有另外藏一句。
          大括號是變數，唸的時候會自動換成當下的人名或銜接句（每個階段都可用 {"{回合}"}＝目前第幾輪）。
          清空某個階段、或按「恢復預設」，該階段就回到預設台詞。
          同一個流程在不同情境下是分開的階段、各自唸各自那句，例如天亮公布分「昨晚有人死亡」和「平安夜」兩個，
          女巫也分倒牌情境三個。{"{上一位閉眼}"} 這類銜接變數，上一階段已經喊過閉眼就自動空白、不會重複喊，
          還沒喊過才自動帶入；女巫的 {"{用藥詢問}"}、{"{女巫閉眼}"} 也一樣依藥水狀態和下一階段自動帶入。
          倒牌者名字不用寫進女巫台詞（台詞下方的上帝提示會顯示、用手勢指給女巫看就好）。
        </p>
        <p className="mb-4 text-sm leading-relaxed text-[#9aa6bd]">
          目前版型：{ROLES.map((r) => `${r}×${COMPOSITION[r]}`).join("、")}。
          下面只顯示這個版型會出現的台詞（共 {SCRIPT_STAGES.length} 個階段）。
        </p>

        <div className="grid gap-4">
          {SCRIPT_STAGES.map((s) => {
            const value = draft[s.id] ?? "";
            const isCustom = value.trim() !== "" && value.trim() !== s.defaultScript;
            return (
              <div key={s.id}>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <label htmlFor={`script-${s.id}`} className="text-sm font-bold">{s.label}</label>
                  {isCustom && <span className="custom-badge">已自訂</span>}
                  {value.trim() === "" && <span className="text-xs text-[#9aa6bd]">空白＝用預設台詞</span>}
                  <span className="flex-1" />
                  <button
                    type="button"
                    className="btn btn-small"
                    aria-label={`${s.label} 恢復預設台詞`}
                    onClick={() => setDraft((d) => ({ ...d, [s.id]: s.defaultScript }))}
                  >
                    恢復預設
                  </button>
                </div>
                <textarea
                  id={`script-${s.id}`}
                  className="field w-full leading-relaxed"
                  rows={2}
                  maxLength={600}
                  aria-label={`${s.label} 台詞`}
                  value={value}
                  onChange={(e) => setDraft((d) => ({ ...d, [s.id]: e.target.value }))}
                />
                {s.variables && (
                  <div className="mt-1 text-xs text-[#9aa6bd]">可用變數：{s.variables}</div>
                )}
              </div>
            );
          })}
        </div>

        {saveError && (
          <div className="rule-box mt-4" role="alert">{saveError}</div>
        )}

        <div className="pb-safe sticky bottom-0 mt-5 border-t border-[#2d3546] bg-[#1c212b]">
          <div className="flex flex-wrap items-center gap-2 py-3">
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setDraft((d) => {
                  const next = { ...d };
                  for (const s of SCRIPT_STAGES) next[s.id] = s.defaultScript;
                  return next;
                });
              }}
            >
              全部恢復預設
            </button>
            <span className="flex-1" />
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary min-h-[48px] px-5 text-base"
              disabled={saving}
              onClick={() => onSave(buildScriptPayload(draft))}
            >
              {saving ? "保存中…" : "💾 保存台詞"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


// 自動流程面板：進度列、台詞框、上帝提示（台詞正下方）、操作區、
// 上一步／確定按鈕。畫面內容由 phaseView 組裝，這裡只負責排版。

import { needIdentify } from "../game/engine";
import { FLOW, SPECIAL_LABELS } from "../game/flow";
import type { CustomScripts } from "../game/scripts";
import type { GameState } from "../game/types";
import type { PhaseView } from "./phaseView";

export function FlowPanel({
  game, view, custom, customCount, scriptsError, scriptsPending, scriptsLoaded,
  canGoBack, onBack, onConfirm, onOpenEditor, onRetryScripts,
}: {
  game: GameState;
  view: PhaseView;
  custom: CustomScripts;
  customCount: number;
  scriptsError: boolean;
  scriptsPending: boolean;
  // 已成功讀到保存的自訂台詞才開放編輯器，避免草稿是預設台詞時保存洗掉自訂台詞
  scriptsLoaded: boolean;
  canGoBack: boolean;
  onBack: () => void;
  onConfirm: () => void;
  onOpenEditor: () => void;
  onRetryScripts: () => void;
}) {
  const { phase } = game;
  const flowSteps = FLOW.filter((f) =>
    (f.id !== "hunter_id" || phase === "hunter_id" || needIdentify(game, "獵人")) &&
    (f.id !== "knight_id" || phase === "knight_id" || needIdentify(game, "騎士")));
  const flowIdx = flowSteps.findIndex((f) => f.id === phase);
  const isSpecial = flowIdx === -1;
  // view.scriptStage 是目前情境實際唸的台詞階段；
  // 不唸台詞的階段 script 為 null，不顯示台詞框
  const isCustomScript = view.script != null && !!custom[view.scriptStage];

  return (
    <section className="panel order-1 lg:order-2" aria-label="自動流程">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2>［自動流程］（主持人按確定才下一步）</h2>
        <span className="flex-1" />
        {customCount > 0 && (
          <span className="text-xs text-[#9aa6bd]">已自訂 {customCount} 個階段</span>
        )}
        <button
          type="button"
          className="btn btn-small font-bold"
          style={{ borderColor: "#38bdf8", color: "#7dd3fc" }}
          disabled={!scriptsLoaded}
          title={scriptsLoaded ? undefined : "自訂台詞讀好之前先不開放編輯，以免洗掉已保存的台詞"}
          onClick={onOpenEditor}
        >
          {!scriptsLoaded && scriptsPending
            ? "⏳ 自訂台詞讀取中…"
            : !scriptsLoaded
              ? "✏️ 自訂台詞（尚未讀取）"
              : "✏️ 自訂台詞"}
        </button>
      </div>

      {scriptsError && (
        <div className="rule-box mb-3.5 flex flex-wrap items-center gap-2">
          <span>自訂台詞讀取失敗，先用預設台詞進行。讀好之前先不開放編輯，以免洗掉已保存的台詞。</span>
          <button type="button" className="btn btn-small" onClick={onRetryScripts}>
            重新讀取台詞
          </button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-baseline gap-2.5">
        <span className="text-[13px] text-[#9aa6bd]">{view.roundLabel}</span>
        <span className="text-[19px] font-bold">{view.title}</span>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {flowSteps.map((f, i) => (
          <span
            key={f.id}
            className={`progress-step ${!isSpecial && i < flowIdx ? "done" : ""} ${!isSpecial && i === flowIdx ? "now" : ""}`}
          >
            {i + 1}. {f.label}
          </span>
        ))}
        {isSpecial && (
          <span className="progress-step special-now">{SPECIAL_LABELS[phase] ?? phase}</span>
        )}
      </div>

      {view.script != null && (
        <div className="script-box mb-3.5">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#7dd3fc]">📢 上帝台詞</span>
            {isCustomScript && <span className="custom-badge">自訂</span>}
            {scriptsPending && <span className="text-xs text-[#9aa6bd]">讀取自訂台詞中…</span>}
          </div>
          <div className="text-base">{view.script}</div>
        </div>
      )}

      {view.hint}
      {view.action && <div className="mb-3.5">{view.action}</div>}

      <div className="pb-safe sticky bottom-0 border-t border-[#2d3546] bg-[#1c212b]">
        <div className="flex items-stretch gap-2.5 py-3">
          <button type="button" className="btn min-h-[54px] rounded-[10px] px-4"
            disabled={!canGoBack} onClick={onBack}>
            ↩ 上一步
          </button>
          <button type="button" className="btn btn-primary min-h-[54px] flex-1 rounded-[10px] text-[17px]"
            disabled={!view.canConfirm}
            onClick={onConfirm}>
            {view.confirmLabel}
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------- 自訂台詞編輯器 ---------- */

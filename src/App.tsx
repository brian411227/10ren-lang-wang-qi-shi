// 10人狼王騎士局：上帝流程引導器（介面與流程比照狼人殺整合）。
// 版型固定 10 人：1 狼王、2 小狼、預言家、女巫、獵人、騎士、3 平民，沒有其他角色。
//
// 模組地圖（改東西先找對應模組，這裡只管狀態與組裝）：
//   game/roles.ts       角色定義、版型組成、陣營歸屬
//   game/types.ts       遊戲狀態型別（階段、玩家、死亡、選擇）
//   game/flow.ts        進度列順序與特殊階段標籤
//   game/config.ts      ★台詞唯一設定檔入口（本體 game/scriptConfig.ts）：
//                       預設台詞、階段定義、變數說明與
//                       變數文字片段只改那裡，編輯器看到的＝流程實際唸的
//   game/scripts.ts     台詞邏輯：變數代入、閉眼銜接判斷、編輯器草稿整理
//   game/engine.ts      規則引擎／狀態機（辨認、結算、勝負、按確定推進）
//   components/phaseView.tsx   每個階段的標題／台詞／提示／操作區組裝
//   components/controls.tsx    點選 chips、辨認選人框
//   components/FlowPanel.tsx   自動流程面板排版
//   components/PlayerBoard.tsx 紀錄板
//   components/ScriptEditor.tsx 自訂台詞編輯器
//   theme.css           樣式
// 自訂台詞存在瀏覽器 localStorage（src/api.ts），重新整理後還在。

import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { FlowPanel } from "./components/FlowPanel";
import { PlayerBoard } from "./components/PlayerBoard";
import { ScriptEditor } from "./components/ScriptEditor";
import { buildPhaseView } from "./components/phaseView";
import {
  cloneGame, confirmStage, enterSpecial, initialGame, pickWitchMode, toggleIdentify,
} from "./game/engine";
import type { Role } from "./game/roles";
import { SCRIPT_STAGES } from "./game/config";
import type { CustomScripts } from "./game/scripts";
import type { GameState, SelKey, WitchMode } from "./game/types";

export function App() {
  const queryClient = useQueryClient();
  const [game, setGame] = useState<GameState>(initialGame);
  const [history, setHistory] = useState<GameState[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [toast, setToast] = useState("");

  const scriptsQuery = useQuery({
    queryKey: ["custom-scripts"],
    queryFn: () => api.getScripts({}),
  });
  // 是否已成功讀到保存的自訂台詞（data 有值 = 至少讀成功過一次）。
  // 還沒讀完或讀取失敗時 custom 只是空物件、不是真的沒有自訂；
  // 這時絕不能開編輯器保存，否則編輯器草稿全是預設台詞，
  // 一保存就會把已保存的自訂台詞整組覆寫洗掉。
  const scriptsLoaded = scriptsQuery.data !== undefined;
  const custom: CustomScripts = scriptsQuery.data?.scripts ?? {};
  const customCount = SCRIPT_STAGES.filter((s) => custom[s.id]).length;

  const saveScripts = useMutation({
    mutationFn: (scripts: CustomScripts) => api.saveScripts({ scripts }),
    onSuccess: (data) => {
      // 先把保存結果寫進快取，之後重新讀取就算失敗，
      // 編輯器看到的也還是剛保存的那組，不會退回舊的再被覆寫
      queryClient.setQueryData(["custom-scripts"], data);
      void queryClient.invalidateQueries({ queryKey: ["custom-scripts"] });
      setEditorOpen(false);
      setSaveError("");
      setToast("自訂台詞已保存，下次打開還在 ✅");
    },
    onError: () => {
      setSaveError("保存失敗，請檢查網路後再按一次保存。你的編輯還在，不會消失。");
    },
  });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // 所有狀態變更都走這裡：clone 一份 draft 給 engine 改，再換上；
  // recordHistory 的步驟（按確定、進特殊行動）可以按「上一步」退回
  function update(fn: (draft: GameState) => void, recordHistory = false) {
    if (recordHistory) {
      setHistory((h) => [...h.slice(-59), cloneGame(game)]);
    }
    const draft = cloneGame(game);
    fn(draft);
    setGame(draft);
  }
  function goBack() {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory(history.slice(0, -1));
    setGame(prev);
  }
  // 遊戲結束後再來一局：版型固定，玩家回到未知、全部存活
  function restartGame() {
    setGame(initialGame());
    setHistory([]);
  }

  const view = buildPhaseView(game, custom, {
    onPick: (key: SelKey, value: number | "none") =>
      update((d) => { d.sel[key] = value; }),
    onPickWitch: (mode: WitchMode) => {
      const draft = cloneGame(game);
      if (pickWitchMode(draft, mode)) setGame(draft);
    },
    onToggleIdentify: (playerId: number, role: Role) =>
      update((d) => toggleIdentify(d, playerId, role)),
    onEnterSpecial: (kind: "knight" | "wolf_king_boom") =>
      update((d) => enterSpecial(d, kind), true),
    onRestart: restartGame,
  });

  const closeEditor = useCallback(() => setEditorOpen(false), []);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <main className="mx-auto max-w-[1140px] px-3.5 pb-6 sm:px-5">
        <header className="py-4">
          <h1 className="mb-1.5 text-[22px] font-bold leading-snug">🐺 10人局 狼王騎士</h1>
          <p className="text-[13px] leading-relaxed text-[#9aa6bd]">
            固定 10 人局：1 狼王、2 小狼、預言家、女巫、獵人、騎士、3 平民，不用事前填誰是誰。
            發牌後天黑，第一晚逐一喊角色睜眼辨認（騎士最後），紀錄板自動填入、剩下自動平民；之後照台詞唸、按「確定」一步一步帶就好。
          </p>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[440px_minmax(0,1fr)]">
          <PlayerBoard players={game.players} potions={game.potions} />
          <FlowPanel
            game={game}
            view={view}
            custom={custom}
            customCount={customCount}
            scriptsError={scriptsQuery.isError}
            scriptsPending={scriptsQuery.isPending}
            scriptsLoaded={scriptsLoaded}
            canGoBack={history.length > 0}
            onBack={goBack}
            onConfirm={() => update(confirmStage, true)}
            onOpenEditor={() => {
              if (!scriptsLoaded) return;
              setSaveError("");
              setEditorOpen(true);
            }}
            onRetryScripts={() => void scriptsQuery.refetch()}
          />
        </div>
      </main>

      {editorOpen && scriptsLoaded && (
        <ScriptEditor
          custom={custom}
          saving={saveScripts.isPending}
          saveError={saveError}
          onClose={closeEditor}
          onSave={(payload) => {
            // 最後一道防線：沒成功讀到保存的台詞就不准保存，
            // 避免草稿是預設台詞時把已保存的自訂台詞整組洗掉
            if (!scriptsLoaded) {
              setSaveError("自訂台詞還沒讀好，先不要保存，以免洗掉之前保存的台詞。請關閉後重新讀取台詞再編輯。");
              return;
            }
            saveScripts.mutate(payload);
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#10b981] bg-[#064e3b] px-4 py-2.5 text-sm font-bold text-[#a7f3d0] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

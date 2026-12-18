// 階段畫面組裝：依目前 phase 決定標題、要唸的台詞、上帝提示、操作區、
// 確定按鈕文字與能不能按。台詞內容只讀設定檔 game/config（經 game/scripts
// 代入變數），這裡不寫死任何一句台詞；規則判定來自 game/engine。
// 這裡只把兩者組裝成畫面，不改遊戲狀態（點選都走 handlers）。

import type { ReactNode } from "react";
import {
  aliveByRole, byId, cloneGame, evaluateWin, finishIdentification,
  hasDeathTrigger, needIdentify, roleLabel, witchCanSave, witchOutcome,
  wolfKillEndsGame, type WinInfo,
} from "../game/engine";
import { WOLF_ROLES, isGodRole, isWolfRole, type Role } from "../game/roles";
import { SCRIPT_VARIABLE_VALUES, type ScriptStageId } from "../game/config";
import {
  potionAskValue, prevCloseValue, resolveScript, seerPrevCloseValue,
  witchCloseValue, type CustomScripts,
} from "../game/scripts";
import type {
  Death, GameState, Player, SelKey, WitchMode,
} from "../game/types";
import { IdentifyBox, TargetChips, WolfIdentifyBox } from "./controls";

export interface PhaseView {
  title: string;
  roundLabel: string;
  // null＝這個階段不唸台詞（白天討論、放逐投票、騎士決鬥、狼王自爆），畫面不顯示台詞框
  script: string | null;
  // 目前情境實際唸的是哪個台詞階段（含情境變體），給「自訂」標籤判斷用
  scriptStage: ScriptStageId;
  // 上帝提示（不要唸出來）：顯示在台詞正下方、操作區上方
  hint?: ReactNode;
  action: ReactNode;
  canConfirm: boolean;
  confirmLabel: string;
}

export interface PhaseHandlers {
  onPick: (key: SelKey, value: number | "none") => void;
  onPickWitch: (mode: WitchMode) => void;
  onToggleIdentify: (playerId: number, role: Role) => void;
  onEnterSpecial: (kind: "knight" | "wolf_king_boom") => void;
  onRestart: () => void;
}

export function buildPhaseView(
  game: GameState,
  custom: CustomScripts,
  handlers: PhaseHandlers,
): PhaseView {
  const { players, potions, phase, round, sel } = game;
  const alive = players.filter((p) => p.alive);
  const idDone = (r: Role) => !needIdentify(game, r);
  const nameOf = (id: number | null | undefined) => byId(game, id)?.name ?? "？";
  const wolvesIdentified = WOLF_ROLES.every((r) => idDone(r));
  const { onPickWitch: pickWitch, onEnterSpecial: enterSpecial, onRestart: restartGame } = handlers;

  // 記下目前情境實際唸的台詞階段，給「自訂」標籤判斷用
  let spokenScriptStage: ScriptStageId = "setup";
  // 台詞一律讀設定檔（自訂或預設）代入變數，沒有另外寫死的 fallback 整句，
  // 編輯器看到什麼，流程就唸什麼
  function scriptFor(stage: ScriptStageId, vars: Record<string, string>): string {
    spokenScriptStage = stage;
    return resolveScript(custom, stage, round, vars);
  }
  function chips(key: SelKey, candidates: Player[], noneLabel: string | null, danger: boolean): ReactNode {
    return (
      <TargetChips
        value={sel[key]}
        candidates={candidates}
        noneLabel={noneLabel}
        danger={danger}
        onPick={(value) => handlers.onPick(key, value)}
      />
    );
  }
  function identifyBox(role: Role, extra?: string): ReactNode {
    return <IdentifyBox game={game} role={role} extra={extra} onToggle={handlers.onToggleIdentify} />;
  }
  function wolfIdentifyBox(): ReactNode {
    return <WolfIdentifyBox game={game} onToggle={handlers.onToggleIdentify} />;
  }

  function phaseView(): Omit<PhaseView, "scriptStage"> {
    const wolvesAlive = alive.filter((p) => isWolfRole(p.role));
    const seer = aliveByRole(game, "預言家")[0];
    const witch = aliveByRole(game, "女巫")[0];
    const knight = aliveByRole(game, "騎士")[0];
    const king = aliveByRole(game, "狼王")[0];
    const killTarget = typeof game.nightKillId === "number" ? byId(game, game.nightKillId) : undefined;
    // 不提前顯示屠邊／綁票預覽提醒，結算後照常直接結束；
    // 確定按鈕文字會先告訴主持人這一步會不會直接結束
    const endLabel = (info: WinInfo | null, trigger: boolean, normal: string): string => {
      if (!info) return normal;
      return trigger
        ? "確定 → 獵人開槍／狼王帶人（結算後直接結束）"
        : `確定 → 直接結束（${info.shortReason}）`;
    };

    switch (phase) {
      case "setup":
        return {
          title: "發牌／確認身分", roundLabel: "準備階段",
          script: scriptFor("setup", {}),
          action: null,
          canConfirm: true,
          confirmLabel: "✅ 發牌完畢，開始遊戲（天黑）",
        };
      case "night_start":
        return {
          title: "天黑閉眼", roundLabel: `第 ${round} 夜`,
          script: scriptFor("night_start", {}),
          action: null, canConfirm: true,
          confirmLabel: "確定，大家都閉眼了 → 狼人行動",
        };
      case "wolf": {
        // 狼刀直接屠邊／綁票且女巫救不了：按確定立即結算結束，不進女巫階段，
        // 按鈕先講明；女巫救得了就照常進女巫階段讓她決定救不救
        const killId = typeof sel.wolf === "number" ? sel.wolf : null;
        const killEndInfo = killId ? evaluateWin(game, [killId]) : null;
        const witchCanSaveKill = !!(witch && potions.antidote && killId && killId !== witch.id);
        const directEnd = killEndInfo && !witchCanSaveKill ? killEndInfo : null;
        return {
          title: "狼人行動", roundLabel: `第 ${round} 夜`,
          script: scriptFor(round === 1 ? "wolf_first" : "wolf", {}),
          action: (
            <>
              {(round === 1 || !wolvesIdentified) && wolfIdentifyBox()}
              {wolvesIdentified && wolvesAlive.length ? (
            <div className="action-box">
              <div className="mb-2.5 text-sm font-bold">🐺 狼人今晚襲擊誰？</div>
              {chips("wolf", alive, "不襲擊（空刀）", true)}
              {sel.wolf
                ? <div className="result-line">今晚襲擊：<b>{sel.wolf === "none" ? "無（空刀）" : nameOf(sel.wolf)}</b></div>
                : <div className="hint-line">請先點選目標，才能按確定。</div>}
            </div>
              ) : null}
            </>
          ),
          canConfirm: wolvesIdentified && (!wolvesAlive.length || !!sel.wolf),
          confirmLabel: directEnd && killId
            ? endLabel(directEnd, hasDeathTrigger(game, [{ id: killId, cause: "wolf" }]), "確定 → 女巫行動")
            : "確定 → 女巫行動",
        };
      }
      case "witch": {
        const isSelfKill = !!(witch && killTarget && killTarget.id === witch.id);
        const canSave = witchCanSave(game);
        // 狼刀不救就直接結束（屠邊／綁票）：女巫只能決定救或不救，不跳毒藥選項
        const killEndsGame = wolfKillEndsGame(game);
        const canPoison = !!(witch && potions.poison) && !killEndsGame;
        // 三種情境各有自己的可自訂台詞：倒牌的是女巫本人／有人倒牌／無人倒牌。
        // 預設台詞三種倒牌情境都唸同一句中性問法，倒牌者只放在台詞下方上帝提示、
        // 用手勢指給女巫看，不唸出來，閉眼的人才聽不出刀口。
        const witchStage: ScriptStageId = isSelfKill ? "witch_self"
          : killTarget ? "witch" : "witch_none";
        // 閉眼銜接只喊一次：{上一位閉眼}／{女巫閉眼} 的值由 scripts 依
        // 前後階段台詞判斷，文字片段來自設定檔，這裡不寫句子
        const prevClose = prevCloseValue(custom, round === 1 ? "wolf_first" : "wolf", "狼人");
        const witchClose = witchCloseValue(custom, witchStage);
        // 這刀不救就結束時台詞也只問解藥，不問毒藥（跟畫面選項一致）
        const potionAsk = potionAskValue({
          antidote: potions.antidote,
          poison: potions.poison && !killEndsGame,
        });
        const previewDeaths = witchOutcome(game).deaths;
        const endInfo = ((sel.witchMode !== "poison" || sel.poison) &&
          !(sel.witchMode === "antidote" && !canSave))
          ? evaluateWin(game, previewDeaths.map((d) => d.id)) : null;
        const endTrigger = hasDeathTrigger(game, previewDeaths);
        return {
          title: "女巫行動", roundLabel: `第 ${round} 夜`,
          script: scriptFor(witchStage, {
            上一位閉眼: prevClose,
            用藥詢問: potionAsk,
            女巫閉眼: witchClose,
            // 舊自訂台詞若還留著 {倒牌玩家} 照樣代入（主持人自己的選擇），預設已不使用
            倒牌玩家: killTarget ? killTarget.name : SCRIPT_VARIABLE_VALUES.fallenNone,
            女巫: witch?.name ?? "",
          }),
          hint: (
            <div className="action-box mb-3">
              <div className="text-sm font-bold">
                👉 上帝提示（不要唸出來）：{killTarget
                  ? `今晚倒牌的是 ${killTarget.name}${isSelfKill ? "（女巫本人，不能自救）" : ""}`
                  : "今晚無人倒牌"}
              </div>
              <div className="hint-line">
                {!witch && idDone("女巫")
                  ? "女巫已出局，台詞照唸、停頓一下按確定，不要因為倒牌狀況改口。"
                  : killTarget
                    ? isSelfKill
                      ? "用手勢指女巫自己、再搖頭表示不能自救，台詞照唸中性問法就好，閉眼的人聽不出刀口。"
                      : "用手勢指給女巫看就好，台詞照唸中性問法，閉眼的人聽不出刀口。"
                    : "用手勢比「沒有」給女巫看就好，台詞照唸中性問法，閉眼的人聽不出今晚無人倒牌。"}
              </div>
            </div>
          ),
          action: (
            <>
              {(round === 1 || !idDone("女巫")) && identifyBox("女巫")}
              {witch ? (
            <div className="action-box">
              <div className="mb-2.5 text-sm font-bold">
                🧪 女巫（{witch.name}）今晚怎麼做？
                {killTarget ? `（倒牌的是 ${killTarget.name}${isSelfKill ? "，女巫本人" : ""}）` : "（今晚無人倒牌）"}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={`chip ${sel.witchMode === "none" ? "selected" : ""}`}
                  aria-pressed={sel.witchMode === "none"} onClick={() => pickWitch("none")}>
                  不用藥
                </button>
                <button type="button" className={`chip ${sel.witchMode === "antidote" ? "selected" : ""}`}
                  aria-pressed={sel.witchMode === "antidote"} disabled={!canSave}
                  onClick={() => pickWitch("antidote")}>
                  用解藥救 {killTarget ? killTarget.name : ""}{isSelfKill ? "（不能自救）" : potions.antidote ? "" : "（已用完）"}
                </button>
                {!killEndsGame && (
                <button type="button" className={`chip danger ${sel.witchMode === "poison" ? "selected" : ""}`}
                  aria-pressed={sel.witchMode === "poison"} disabled={!canPoison}
                  onClick={() => pickWitch("poison")}>
                  用毒藥{potions.poison ? "" : "（已用完）"}
                </button>
                )}
              </div>
              {killEndsGame && (
                <div className="hint-line">⚠️ 這刀不救就直接結束，女巫只能決定救或不救，不能改用毒藥。</div>
              )}
              {isSelfKill && (
                <div className="hint-line">⚠️ 倒牌的是女巫本人，依規則全程不能自救，解藥不能使用；可選擇不用藥，或用毒藥帶走一人。</div>
              )}
              {sel.witchMode === "antidote" && !canSave && (
                <div className="hint-line">⚠️ 目前不能使用解藥，請改選「不用藥」或「用毒藥」。</div>
              )}
              {sel.witchMode === "poison" && !killEndsGame && (
                <div className="mt-3">
                  {chips("poison", alive, null, true)}
                  {!sel.poison
                    ? <div className="hint-line">請點選要毒的玩家。</div>
                    : <div className="result-line">毒藥目標：<b>{nameOf(typeof sel.poison === "number" ? sel.poison : null)}</b></div>}
                </div>
              )}
            </div>
              ) : null}
            </>
          ),
          canConfirm: idDone("女巫") && (!witch || ((sel.witchMode !== "poison" || !!sel.poison) && !(sel.witchMode === "antidote" && !canSave))),
          confirmLabel: endLabel(endInfo, endTrigger, "確定 → 預言家查驗"),
        };
      }
      case "seer": {
        const target = typeof sel.seer === "number" ? byId(game, sel.seer) : undefined;
        // 上一階段女巫實際唸的是哪個情境變體，判斷女巫閉眼喊過了沒
        const witchPlayer = players.find((pl) => pl.role === "女巫");
        const witchStage: ScriptStageId = witchPlayer && killTarget && killTarget.id === witchPlayer.id
          ? "witch_self" : killTarget ? "witch" : "witch_none";
        const isWolf = !!target && isWolfRole(target.role);
        const afterSeer = needIdentify(game, "獵人") ? "獵人辨認"
          : needIdentify(game, "騎士") ? "騎士辨認" : "天亮公布死亡";
        return {
          title: "預言家查驗", roundLabel: `第 ${round} 夜`,
          script: scriptFor("seer", { 上一位閉眼: seerPrevCloseValue(custom, witchStage) }),
          action: (
            <>
              {(round === 1 || !idDone("預言家")) && identifyBox("預言家")}
              {seer ? (
            <div className="action-box">
              <div className="mb-2.5 text-sm font-bold">🔮 預言家（{seer.name}）查驗誰？</div>
              {chips("seer", alive.filter((p) => p.id !== seer.id), "不查驗", false)}
              {target && (
                <div className="result-line">
                  查驗結果（只給上帝看，用手勢示意）：{target.name} 是{" "}
                  <span className={isWolf ? "wolf" : "good"}>{isWolf ? "狼人 👎" : "好人 👍"}</span>
                </div>
              )}
              {!sel.seer && <div className="hint-line">請先點選查驗目標，才能按確定。</div>}
            </div>
              ) : null}
            </>
          ),
          canConfirm: idDone("預言家") && (!seer || !!sel.seer),
          confirmLabel: `確定 → ${afterSeer}`,
        };
      }
      case "hunter_id": {
        const hunter = players.find((pl) => pl.role === "獵人");
        const hunterDeath = hunter ? game.nightDeaths.find((d) => d.id === hunter.id) : undefined;
        const canShoot = !!hunter && hunterDeath?.cause !== "poison";
        const nextLabel = needIdentify(game, "騎士") ? "騎士辨認（最後）" : "天亮公布死亡";
        return {
          title: "獵人辨認", roundLabel: `第 ${round} 夜`,
          // 台詞就唸編輯器裡那句；開槍狀態預設不唸出口，
          // 改放台詞下方的上帝提示、用手勢告訴獵人
          script: scriptFor("hunter_id", {
            獵人: hunter?.name ?? "",
            開槍狀態: hunter
              ? SCRIPT_VARIABLE_VALUES.hunterShootStatus[canShoot ? "can" : "cannot"]
              : "",
          }),
          hint: hunter ? (
            <div className="action-box mb-3">
              <div className="text-sm font-bold">
                👉 上帝提示（不要唸出來）：用手勢告訴獵人（{hunter.name}）：
                {canShoot
                  ? `${SCRIPT_VARIABLE_VALUES.hunterShootStatus.can} 👍`
                  : `${SCRIPT_VARIABLE_VALUES.hunterShootStatus.cannot} 👎`}
                {hunterDeath?.cause === "poison" ? "（今晚被毒，出局時不能開槍）" : ""}
              </div>
            </div>
          ) : null,
          action: identifyBox("獵人"),
          canConfirm: idDone("獵人"),
          confirmLabel: `確定 → ${nextLabel}`,
        };
      }
      case "knight_id": {
        const knightPlayer = players.find((pl) => pl.role === "騎士");
        // 騎士是最後一個辨認：辨認齊後剩下自動平民，今晚死亡達成屠邊／綁票就直接結束
        const previewGame = cloneGame(game);
        finishIdentification(previewGame);
        const endInfo = idDone("騎士")
          ? evaluateWin(previewGame, game.nightDeaths.map((d) => d.id)) : null;
        const endTrigger = hasDeathTrigger(previewGame, game.nightDeaths);
        return {
          title: "騎士辨認", roundLabel: `第 ${round} 夜`,
          script: scriptFor("knight_id", { 騎士: knightPlayer?.name ?? "" }),
          action: identifyBox("騎士", "騎士最後睜眼，只辨認身分。"),
          canConfirm: idDone("騎士"),
          confirmLabel: endLabel(endInfo, endTrigger, "確定 → 天亮公布死亡（剩下自動平民）"),
        };
      }
      case "day_announce": {
        // 公布照座號由小到大（id 即座號），不照結算先後（狼刀→毒藥），
        // 避免玩家從唸的順序猜出死因；只排公布呈現，不動結算邏輯
        const names = [...game.nightDeaths]
          .sort((a, b) => a.id - b.id)
          .map((d) => nameOf(d.id));
        // 有人死亡／平安夜是兩個各自可自訂的台詞階段，唸編輯器裡對應的那句；
        // {上一位閉眼} 第一晚騎士辨認已喊過所以空白（不重複喊），
        // 第二晚起上一位是預言家、還沒喊閉眼，自動帶入銜接句
        const prevStage: ScriptStageId = round === 1 ? "knight_id" : "seer";
        const prevActor = round === 1 ? "騎士" : "預言家";
        return {
          title: "天亮公布死亡", roundLabel: `第 ${round} 天`,
          script: scriptFor(names.length ? "day_announce" : "day_announce_peaceful", {
            上一位閉眼: prevCloseValue(custom, prevStage, prevActor),
            死亡名單: names.length ? names.join("、") : SCRIPT_VARIABLE_VALUES.deathListNone,
          }),
          action: null, canConfirm: true,
          confirmLabel: "確定，公布完畢 → 白天討論",
        };
      }
      case "day_discuss": {
        return {
          title: "白天發言討論", roundLabel: `第 ${round} 天`,
          script: null,
          action: (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-special" disabled={!knight}
                onClick={() => enterSpecial("knight")}>
                ⚔️ 騎士決鬥{knight ? `（${knight.name}）` : "（騎士已出局）"}
              </button>
              <button type="button" className="btn btn-special" disabled={!king}
                onClick={() => enterSpecial("wolf_king_boom")}>
                💥 狼王自爆帶人{king ? `（${king.name}）` : "（狼王已出局）"}
              </button>
            </div>
          ),
          canConfirm: true,
          confirmLabel: "確定，討論結束 → 放逐投票",
        };
      }
      case "vote": {
        const previewDeaths: Death[] = typeof sel.vote === "number"
          ? [{ id: sel.vote, cause: "vote" }] : [];
        const endInfo = sel.vote
          ? evaluateWin(game, previewDeaths.map((d) => d.id)) : null;
        const endTrigger = hasDeathTrigger(game, previewDeaths);
        return {
          title: "放逐投票", roundLabel: `第 ${round} 天`,
          script: null,
          action: (
            <>
              <div className="action-box">
                <div className="mb-2.5 text-sm font-bold">🗳️ 投票結果：誰被放逐？</div>
                {chips("vote", alive, "無人出局（平票）", true)}
                {sel.vote
                  ? <div className="result-line">放逐：<b>{sel.vote === "none" ? "無人出局" : nameOf(sel.vote)}</b></div>
                  : <div className="hint-line">請先點選投票結果，才能按確定。</div>}
              </div>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <button type="button" className="btn btn-special" disabled={!king}
                  onClick={() => enterSpecial("wolf_king_boom")}>
                  💥 狼王自爆帶人{king ? `（${king.name}）` : "（狼王已出局）"}
                </button>
              </div>
            </>
          ),
          canConfirm: !!sel.vote,
          confirmLabel: endInfo
            ? endLabel(endInfo, endTrigger, "確定投票結果 → 天黑").replace("確定", "確定投票結果")
            : "確定投票結果 → 天黑",
        };
      }
      case "knight": {
        const target = typeof sel.knight === "number" ? byId(game, sel.knight) : undefined;
        const previewDeaths: Death[] = knight && target
          ? [{ id: isWolfRole(target.role) ? target.id : knight.id, cause: "knight" }] : [];
        const endInfo = target
          ? evaluateWin(game, previewDeaths.map((d) => d.id)) : null;
        const endTrigger = hasDeathTrigger(game, previewDeaths);
        return {
          title: "騎士決鬥", roundLabel: `第 ${round} 天`,
          script: null,
          action: knight ? (
            <div className="action-box">
              <div className="mb-2.5 text-sm font-bold">⚔️ 騎士（{knight.name}）決鬥誰？</div>
              {chips("knight", alive.filter((p) => p.id !== knight.id), null, true)}
              {target
                ? (
                  <div className="result-line">
                    {isWolfRole(target.role)
                      ? `決鬥結果：${target.name} 是${target.role}，將出局並直接進入天黑${target.role === "狼王" ? "（狼王可先帶走一人）" : ""}。`
                      : `決鬥結果：${target.name} 是好人（${roleLabel(target)}），騎士自己出局，白天照常繼續。`}
                  </div>
                )
                : <div className="hint-line">請先點選決鬥對象，才能按確定。</div>}
            </div>
          ) : null,
          canConfirm: !!sel.knight,
          confirmLabel: endInfo
            ? endLabel(endInfo, endTrigger, "確定決鬥結果").replace("確定", "確定決鬥結果")
            : "確定決鬥結果",
        };
      }
      case "wolf_king_boom": {
        const previewDeaths: Death[] = [
          ...(king ? [{ id: king.id, cause: "boom" } as Death] : []),
          ...(typeof sel.boom === "number" ? [{ id: sel.boom, cause: "wolfking" } as Death] : []),
        ];
        const endInfo = sel.boom
          ? evaluateWin(game, previewDeaths.map((d) => d.id)) : null;
        const endTrigger = hasDeathTrigger(game, previewDeaths);
        return {
          title: "狼王自爆帶人", roundLabel: `第 ${round} 天`,
          script: null,
          action: king ? (
            <div className="action-box">
              <div className="mb-2.5 text-sm font-bold">💥 狼王（{king.name}）自爆帶走誰？</div>
              {chips("boom", alive.filter((p) => p.id !== king.id), "不帶人", true)}
              {sel.boom
                ? <div className="result-line">帶走：<b>{sel.boom === "none" ? "不帶人" : nameOf(sel.boom)}</b></div>
                : <div className="hint-line">請先點選要帶走的人，才能按確定。</div>}
            </div>
          ) : null,
          canConfirm: !!sel.boom,
          confirmLabel: endInfo
            ? endLabel(endInfo, endTrigger, "確定自爆帶人 → 天黑").replace("確定", "確定自爆帶人")
            : "確定自爆帶人 → 天黑",
        };
      }
      case "hunter_shot":
      case "wolf_king_take": {
        const trig = game.triggerQueue[0];
        const actor = trig ? byId(game, trig.playerId) : undefined;
        const isHunter = phase === "hunter_shot";
        const isNightGun = isHunter && !!trig?.isNight;
        const takeTarget = typeof sel.take === "number" ? byId(game, sel.take) : undefined;
        const previewDeaths: Death[] = takeTarget
          ? [{ id: takeTarget.id, cause: isHunter ? "hunter" : "wolfking" }] : [];
        const endInfo = sel.take
          ? evaluateWin(game, previewDeaths.map((d) => d.id)) : null;
        const endTrigger = hasDeathTrigger(game, previewDeaths) || game.triggerQueue.length > 1;
        return {
          title: isHunter
            ? (isNightGun ? "獵人開槍（夜槍）" : "獵人開槍（日槍）")
            : "狼王帶人",
          roundLabel: `第 ${round} 天`,
          script: isHunter
            ? scriptFor("hunter_shot", { 獵人: actor?.name ?? "" })
            : scriptFor("wolf_king_take", { 狼王: actor?.name ?? "" }),
          action: (
            <div className="action-box">
              <div className="mb-2.5 text-sm font-bold">
                {isHunter ? "🔫 獵人" : "👑 狼王"}（{actor?.name ?? ""}）帶走誰？
              </div>
              {chips("take", alive, "不發動", true)}
              {sel.take
                ? <div className="result-line">帶走：<b>{sel.take === "none" ? "不發動" : nameOf(sel.take)}</b></div>
                : <div className="hint-line">請先點選，才能按確定。</div>}
            </div>
          ),
          canConfirm: !!sel.take,
          confirmLabel: endLabel(endInfo, endTrigger, "確定 → 繼續流程"),
        };
      }
      case "gameover": {
        const wolvesLeft = alive.filter((p) => isWolfRole(p.role)).length;
        const godsLeft = alive.filter((p) => isGodRole(p.role)).length;
        const villagersLeft = alive.filter((p) => p.role === "平民").length;
        return {
          title: "遊戲結束", roundLabel: `第 ${round} 天`,
          script: scriptFor("gameover", {
            獲勝陣營: game.winner ?? "",
            獲勝原因: game.winReason ?? "",
          }),
          action: (
            <div className="gameover-box">
              <div className="mb-1.5 text-[22px] font-bold">🏆 {game.winner ?? ""}獲勝</div>
              {game.winReason && <div className="mb-1.5 font-bold">{game.winReason}</div>}
              <div>
                存活人數：狼人 {wolvesLeft} 人、好人 {godsLeft + villagersLeft} 人
                （神職 {godsLeft}、平民 {villagersLeft}）
              </div>
              <div>存活玩家：{alive.map((p) => `${p.name}（${roleLabel(p)}）`).join("、") || "無"}</div>
              <button type="button" className="btn btn-primary mt-3 min-h-[48px] px-5 text-base" onClick={restartGame}>
                再來一局（重開）
              </button>
            </div>
          ),
          canConfirm: true,
          confirmLabel: "還沒結束，繼續遊戲 → 下一步",
        };
      }
    }
  }

  const view = phaseView();
  return { ...view, scriptStage: spokenScriptStage };
}

// 規則引擎／狀態機：開局、辨認、死亡結算、勝負判定、女巫結算、
// 主持人按「確定」後依目前階段推進（confirmStage）。
// 全部是操作在 draft GameState 上的純函式，不碰畫面；
// 夜晚順序固定：狼人 → 女巫 → 預言家 →（第一晚）獵人辨認 → 騎士辨認 → 天亮。

import { SCRIPT_VARIABLE_VALUES } from "./config";
import {
  COMPOSITION, ROLES, TOTAL_PLAYERS,
  isGodRole, isWolfRole, type Role,
} from "./roles";
import type {
  Death, GameState, Phase, Player, Sel, WitchMode,
} from "./types";

function freshSel(): Sel {
  return { wolf: null, seer: null, witchMode: "none", poison: null, vote: null, knight: null, boom: null, take: null };
}
export function initialGame(): GameState {
  return {
    players: Array.from({ length: TOTAL_PLAYERS }, (_, i) => ({
      id: i + 1, name: `${i + 1}號`, role: null, alive: true,
    })),
    potions: { antidote: true, poison: true },
    phase: "setup",
    round: 1,
    nightKillId: null,
    nightDeaths: [],
    triggerQueue: [],
    afterTriggers: null,
    winner: null,
    winReason: null,
    continuePhase: null,
    pendingNightRound: null,
    sel: freshSel(),
  };
}
export function cloneGame(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

/* ---------- 規則引擎（操作在 draft 上） ---------- */
export function byId(g: GameState, id: number | null | undefined): Player | undefined {
  return g.players.find((p) => p.id === id);
}
export function aliveByRole(g: GameState, role: Role): Player[] {
  return g.players.filter((p) => p.alive && p.role === role);
}
export function roleLabel(p: Player): string {
  return p.role ?? "未知";
}
// 已辨認出該角色的人數（不分生死）
export function assignedCount(g: GameState, role: Role): number {
  return g.players.filter((p) => p.role === role).length;
}
// 版型裡有、但還沒辨認齊的角色（第一晚該階段要先點出誰是他）
export function needIdentify(g: GameState, role: Role): boolean {
  return COMPOSITION[role] > assignedCount(g, role);
}
// 非平民角色全辨認齊後，剩下未辨認的自動判定為平民
export function finishIdentification(g: GameState) {
  if (ROLES.some((r) => r !== "平民" && needIdentify(g, r))) return;
  for (const p of g.players) {
    if (p.role == null) p.role = "平民";
  }
}
/* 勝負判定：一達成立刻結束
   - 狼人全滅 → 好人陣營獲勝
   - 屠邊：神職全滅或平民全滅 → 狼人陣營獲勝
   - 綁票：狼人存活數 ≥ 好人存活數 → 狼人陣營獲勝
   extraDeadIds 是尚未套用到 alive 的待結算死亡（例如夜晚死亡），
   用來在天亮公布前就先判定，讓屠邊／綁票不用等天亮。 */
export interface WinInfo {
  winner: string;
  shortReason: string;
  reason: string;
}
export function evaluateWin(g: GameState, extraDeadIds: Iterable<number> = []): WinInfo | null {
  // 還有玩家未辨認（第一晚辨認進行中）先不判勝負，避免把未知的人誤算成神職／平民全滅；
  // 辨認完成（平民自動判定）後會再結算一次，屠邊／綁票照樣在天亮前結束
  if (g.players.some((p) => p.role == null)) return null;
  const extraDead = new Set(extraDeadIds);
  const alive = g.players.filter((p) => p.alive && !extraDead.has(p.id));
  const wolves = alive.filter((p) => isWolfRole(p.role)).length;
  const gods = alive.filter((p) => isGodRole(p.role)).length;
  const villagers = alive.filter((p) => p.role === "平民").length;
  const good = gods + villagers;
  // 獲勝陣營／原因的文字來自台詞設定檔（遊戲結束台詞的變數值），這裡只判定條件
  const win = SCRIPT_VARIABLE_VALUES.win;
  if (wolves === 0) {
    return { winner: win.goodCamp, shortReason: win.wolvesGone, reason: win.wolvesGone };
  }
  if (gods === 0 || villagers === 0) {
    const side = gods === 0 && villagers === 0 ? win.godsAndVillagersGone
      : gods === 0 ? win.godsGone : win.villagersGone;
    return { winner: win.wolfCamp, shortReason: win.sideShort, reason: win.sideReason(side) };
  }
  if (wolves >= good) {
    return {
      winner: win.wolfCamp, shortReason: win.tieShort,
      reason: win.tieReason(wolves, good),
    };
  }
  return null;
}
function applyWin(g: GameState, info: WinInfo, continuePhase: Phase) {
  g.winner = info.winner;
  g.winReason = info.reason;
  g.continuePhase = continuePhase;
  g.phase = "gameover";
}
// 這批死亡會不會觸發獵人開槍／狼王帶人（與 applyDeaths 的觸發條件一致）
export function hasDeathTrigger(g: GameState, deaths: Death[]): boolean {
  return deaths.some((d) => {
    const p = byId(g, d.id);
    if (!p || !p.alive) return false;
    if (p.role === "獵人" && d.cause !== "poison") return true;
    if (p.role === "狼王" && ["vote", "knight", "hunter", "wolf"].includes(d.cause)) return true;
    return false;
  });
}
// timing 分辨獵人夜槍（夜晚出局開槍）與日槍（白天出局開槍）
function applyDeaths(g: GameState, deaths: Death[], timing: "night" | "day") {
  for (const d of deaths) {
    const p = byId(g, d.id);
    if (!p || !p.alive) continue;
    p.alive = false;
    if (p.role === "獵人" && d.cause !== "poison") {
      g.triggerQueue.push({ type: "hunter_shot", playerId: p.id, isNight: timing === "night" });
    }
    if (p.role === "狼王" && ["vote", "knight", "hunter", "wolf"].includes(d.cause)) {
      g.triggerQueue.push({ type: "wolf_king_take", playerId: p.id, isNight: timing === "night" });
    }
  }
}
// 死亡結算後決定下一步：先處理獵人／狼王觸發，再判勝負（一達成立刻結束），最後去 nextPhase
function proceedAfterDeaths(g: GameState, nextPhase: Phase) {
  g.afterTriggers = nextPhase;
  const first = g.triggerQueue[0];
  if (first) {
    g.phase = first.type;
    g.sel.take = null;
    return;
  }
  const info = evaluateWin(g);
  if (info) {
    applyWin(g, info, nextPhase);
    return;
  }
  g.phase = nextPhase;
}
// 夜晚死亡一結算就先判定：屠邊／綁票／狼全滅達成時不等天亮，
// 直接套用死亡並結束（有獵人觸發先開槍，開槍後再判定）；未達成回傳 false，照常跑後面流程。
function settleNightEarly(g: GameState): boolean {
  const info = evaluateWin(g, g.nightDeaths.map((d) => d.id));
  if (!info) return false;
  const deaths = g.nightDeaths.slice();
  g.nightDeaths = [];
  applyDeaths(g, deaths, "night");
  proceedAfterDeaths(g, "day_discuss");
  return true;
}
// 女巫現在能不能用解藥救今晚倒牌的人：女巫存活、解藥還在、有人倒牌，
// 且倒牌的不是女巫本人（全程不能自救）
export function witchCanSave(g: GameState): boolean {
  const witch = aliveByRole(g, "女巫")[0];
  return !!witch && g.potions.antidote &&
    typeof g.nightKillId === "number" && g.nightKillId !== witch.id;
}
// 狼刀若成立（女巫不救）是否直接分勝負（屠邊／綁票／狼全滅）：
// 這種刀口女巫只能決定救或不救，不能改用毒藥拖延結算
export function wolfKillEndsGame(g: GameState): boolean {
  return typeof g.nightKillId === "number" &&
    evaluateWin(g, [g.nightKillId]) !== null;
}
/* 女巫結算（純計算，不改狀態）：依狼刀與女巫選擇算出今晚死亡。
   confirm 時套用藥水扣除；畫面預覽也用同一份計算，提前提示會不會直接結束。 */
export interface WitchOutcome {
  deaths: Death[];
  antidoteUsed: boolean;
  poisonUsed: boolean;
}
export function witchOutcome(g: GameState): WitchOutcome {
  const deaths: Death[] = [];
  // 女巫全程不能自救：倒牌的是女巫本人時，解藥不生效也不扣除
  const saved = g.sel.witchMode === "antidote" && witchCanSave(g);
  if (typeof g.nightKillId === "number" && !saved) {
    deaths.push({ id: g.nightKillId, cause: "wolf" });
  }
  let poisonUsed = false;
  // 狼刀不救就直接結束時毒藥不生效也不扣除（女巫只能救或不救）
  if (g.sel.witchMode === "poison" && typeof g.sel.poison === "number" &&
      !wolfKillEndsGame(g)) {
    poisonUsed = true;
    if (!deaths.some((d) => d.id === g.sel.poison)) {
      deaths.push({ id: g.sel.poison, cause: "poison" });
    }
  }
  return { deaths, antidoteUsed: saved, poisonUsed };
}
function startNight(g: GameState, nextRound: number) {
  g.round = nextRound;
  g.nightKillId = null;
  g.nightDeaths = [];
  g.sel = freshSel();
  g.phase = "night_start";
}
function goToNextNight(g: GameState) {
  proceedAfterDeaths(g, "night_start");
  if (g.phase === "night_start") startNight(g, g.round + 1);
  else g.pendingNightRound = g.round + 1;
}
// 夜晚行動階段都跑完後：還沒辨認的獵人先辨認（確認開槍狀態）、騎士最後辨認；
// 都辨認齊就把剩下未辨認的自動判定為平民，再結算今晚死亡是否達成屠邊／綁票
// （第一晚辨認中延後判定的勝負在這裡補判，天亮公布前直接結束），最後天亮。
function goAfterNightStages(g: GameState) {
  if (needIdentify(g, "獵人")) {
    g.phase = "hunter_id";
    return;
  }
  if (needIdentify(g, "騎士")) {
    g.phase = "knight_id";
    return;
  }
  finishIdentification(g);
  if (settleNightEarly(g)) return;
  g.phase = "day_announce";
}

// 主持人按確定：依目前階段結算並自動進下一步
// 夜晚順序固定：狼人 → 女巫 → 預言家 →（第一晚）獵人辨認 → 騎士辨認 → 天亮
export function confirmStage(g: GameState) {
  switch (g.phase) {
    case "setup":
      // 發牌完畢按確定，直接進第一夜
      startNight(g, 1);
      break;
    case "night_start":
      g.phase = "wolf"; g.sel.wolf = null;
      break;
    case "wolf": {
      const killId = g.sel.wolf;
      g.nightKillId = killId;
      g.sel.witchMode = "none"; g.sel.poison = null;
      // 狼刀直接屠邊／綁票且女巫救不了（解藥用完／女巫已出局／刀的是女巫本人不能自救）：
      // 立即結算結束，不再跳女巫毒藥、預言家等後續選項；獵人等死亡技能仍先結算。
      // 女巫救得了就照常進女巫階段，讓她決定救不救（此時只能救或不救，不能用毒藥）。
      if (typeof killId === "number" && wolfKillEndsGame(g) && !witchCanSave(g)) {
        g.nightDeaths = [{ id: killId, cause: "wolf" }];
        if (settleNightEarly(g)) break;
        g.nightDeaths = [];
      }
      g.phase = "witch";
      break;
    }
    case "witch": {
      const outcome = witchOutcome(g);
      if (outcome.antidoteUsed) g.potions.antidote = false;
      if (outcome.poisonUsed) g.potions.poison = false;
      g.nightDeaths = outcome.deaths;
      // 屠邊／綁票／狼全滅一達成立刻結束，不等後面的階段與天亮公布
      if (settleNightEarly(g)) break;
      g.phase = "seer"; g.sel.seer = null;
      break;
    }
    case "seer":
      goAfterNightStages(g);
      break;
    case "hunter_id":
    case "knight_id":
      // 第一晚辨認階段：法官已在畫面上點出誰是獵人／騎士（紀錄板同步填入），
      // 按確定後接下一個辨認（騎士最後）或自動判定平民並天亮
      goAfterNightStages(g);
      break;
    case "day_announce": {
      const deaths = g.nightDeaths.slice();
      g.nightDeaths = [];
      applyDeaths(g, deaths, "night");
      proceedAfterDeaths(g, "day_discuss");
      break;
    }
    case "day_discuss":
      g.phase = "vote"; g.sel.vote = null;
      break;
    case "vote":
      if (typeof g.sel.vote === "number") {
        applyDeaths(g, [{ id: g.sel.vote, cause: "vote" }], "day");
      }
      goToNextNight(g);
      break;
    case "knight": {
      const knight = aliveByRole(g, "騎士")[0];
      const target = typeof g.sel.knight === "number" ? byId(g, g.sel.knight) : undefined;
      if (!knight || !target) { g.phase = "day_discuss"; break; }
      if (isWolfRole(target.role)) {
        // 決鬥成功：狼死亡，白天直接結束進入天黑（狼王可先帶走一人）
        applyDeaths(g, [{ id: target.id, cause: "knight" }], "day");
        goToNextNight(g);
      } else {
        // 決鬥好人：騎士出局，白天照常繼續
        applyDeaths(g, [{ id: knight.id, cause: "knight" }], "day");
        proceedAfterDeaths(g, "day_discuss");
      }
      break;
    }
    case "wolf_king_boom": {
      const king = aliveByRole(g, "狼王")[0];
      const deaths: Death[] = [];
      if (king) deaths.push({ id: king.id, cause: "boom" });
      if (typeof g.sel.boom === "number") deaths.push({ id: g.sel.boom, cause: "wolfking" });
      applyDeaths(g, deaths, "day");
      goToNextNight(g);
      break;
    }
    case "hunter_shot":
    case "wolf_king_take": {
      const trig = g.triggerQueue[0];
      g.triggerQueue.shift();
      if (typeof g.sel.take === "number") {
        applyDeaths(
          g,
          [{ id: g.sel.take, cause: g.phase === "hunter_shot" ? "hunter" : "wolfking" }],
          trig?.isNight ? "night" : "day",
        );
      }
      const nextTrig = g.triggerQueue[0];
      if (nextTrig) {
        g.phase = nextTrig.type;
        g.sel.take = null;
      } else {
        const next = g.afterTriggers ?? "day_discuss";
        g.afterTriggers = null;
        const info = evaluateWin(g);
        if (info) {
          applyWin(g, info, next);
        } else if (next === "night_start") {
          startNight(g, g.pendingNightRound ?? g.round + 1);
          g.pendingNightRound = null;
        } else {
          g.phase = next;
        }
      }
      break;
    }
    case "gameover":
      // 主持人選擇不結束、繼續遊戲
      g.winner = null;
      g.winReason = null;
      if (g.continuePhase === "night_start") {
        startNight(g, g.pendingNightRound ?? g.round + 1);
        g.pendingNightRound = null;
      } else {
        g.phase = g.continuePhase ?? "day_discuss";
      }
      g.continuePhase = null;
      break;
  }
}

/* ---------- 主持人操作（畫面事件 → 狀態變更） ---------- */
// 第一晚辨認：點玩家＝他是這個角色（紀錄板同步填入），再點一次取消辨認。
// 已辨認成其他角色的人不能選；選滿版型數量就不能再多選。
export function toggleIdentify(g: GameState, playerId: number, role: Role) {
  const target = byId(g, playerId);
  if (!target) return;
  if (target.role === role) {
    target.role = null;
  } else if (target.role == null && assignedCount(g, role) < COMPOSITION[role]) {
    target.role = role;
  }
}
// 女巫選藥：全程不能自救，倒牌的是女巫本人時不能選解藥；
// 狼刀不救就直接結束時不能改用毒藥（回傳 false 表示不接受這次點選）
export function pickWitchMode(g: GameState, mode: WitchMode): boolean {
  if (mode === "antidote" && !witchCanSave(g)) return false;
  if (mode === "poison" && wolfKillEndsGame(g)) return false;
  g.sel.witchMode = mode;
  if (mode !== "poison") g.sel.poison = null;
  return true;
}
// 白天特殊行動入口（騎士決鬥／狼王自爆）：清掉舊選擇再切階段
export function enterSpecial(g: GameState, kind: "knight" | "wolf_king_boom") {
  g.sel.knight = null;
  g.sel.boom = null;
  g.phase = kind;
}

// 遊戲狀態型別：流程階段、玩家、死亡結算、主持人當下選擇。
// 純型別，不含邏輯；規則在 engine.ts，角色在 roles.ts。

import type { Role } from "./roles";

export type Phase =
  | "setup" | "night_start" | "wolf" | "witch" | "seer"
  | "hunter_id" | "knight_id"
  | "day_announce" | "day_discuss" | "vote"
  | "knight" | "wolf_king_boom"
  | "hunter_shot" | "wolf_king_take" | "gameover";

// role 為 null＝尚未辨認（開局只知版型，第一晚逐一喊角色睜眼時才填入）
export interface Player { id: number; name: string; role: Role | null; alive: boolean }
export type Cause = "wolf" | "poison" | "vote" | "knight" | "boom" | "hunter" | "wolfking";
export interface Death { id: number; cause: Cause }
export interface Trigger { type: "hunter_shot" | "wolf_king_take"; playerId: number; isNight: boolean }
export type Target = number | "none" | null;
export interface Sel {
  wolf: Target; seer: Target; witchMode: WitchMode;
  poison: Target; vote: Target; knight: Target; boom: Target; take: Target;
}
export interface GameState {
  players: Player[];
  potions: { antidote: boolean; poison: boolean };
  phase: Phase;
  round: number;
  nightKillId: Target;
  nightDeaths: Death[];
  triggerQueue: Trigger[];
  afterTriggers: Phase | null;
  winner: string | null;
  winReason: string | null;
  continuePhase: Phase | null;
  pendingNightRound: number | null;
  sel: Sel;
}


// 主持人點選目標的欄位（Sel 裡存 Target 的那些）
export type SelKey = "wolf" | "seer" | "poison" | "vote" | "knight" | "boom" | "take";
export type WitchMode = "none" | "antidote" | "poison";

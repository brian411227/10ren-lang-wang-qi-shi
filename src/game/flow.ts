// 流程階段的顯示定義：進度列順序與特殊階段標籤（資料驅動）。
// 階段之間怎麼跳轉是 engine.ts 的 confirmStage，這裡只管畫面怎麼標示。

import type { Phase } from "./types";

// 主流程順序（特殊階段不在此列）
export const FLOW: { id: Phase; label: string }[] = [
  { id: "setup", label: "發牌" },
  { id: "night_start", label: "天黑閉眼" },
  { id: "wolf", label: "狼人行動" },
  { id: "witch", label: "女巫行動" },
  { id: "seer", label: "預言家查驗" },
  { id: "hunter_id", label: "獵人辨認" },
  { id: "knight_id", label: "騎士辨認" },
  { id: "day_announce", label: "天亮公布" },
  { id: "day_discuss", label: "白天討論" },
  { id: "vote", label: "放逐投票" },
];
export const SPECIAL_LABELS: Partial<Record<Phase, string>> = {
  hunter_id: "🔫 獵人辨認",
  knight_id: "⚔️ 騎士辨認",
  knight: "⚔️ 騎士決鬥",
  wolf_king_boom: "💥 狼王自爆帶人",
  hunter_shot: "🔫 獵人開槍",
  wolf_king_take: "👑 狼王帶人",
  gameover: "🏁 遊戲結束",
};

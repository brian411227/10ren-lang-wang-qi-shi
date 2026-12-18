// 角色定義（資料驅動）：版型組成、陣營歸屬都在這裡。
// 改版型人數只改 COMPOSITION；新增角色先在這裡登記，再到 engine 加規則、
// 設定檔 game/config 加台詞階段、phaseView 加畫面。

export const ROLES = ["小狼", "狼王", "預言家", "女巫", "獵人", "騎士", "平民"] as const;
export type Role = (typeof ROLES)[number];
export const WOLF_ROLES: Role[] = ["小狼", "狼王"];
export const GOD_ROLES: Role[] = ["預言家", "女巫", "獵人", "騎士"];
// 固定版型：1 狼王、2 小狼、預女獵騎、3 平民，共 10 人
export const COMPOSITION: Record<Role, number> = {
  小狼: 2, 狼王: 1, 預言家: 1, 女巫: 1, 獵人: 1, 騎士: 1, 平民: 3,
};

// 總人數由版型推導，不另外寫死
export const TOTAL_PLAYERS = ROLES.reduce((sum, r) => sum + COMPOSITION[r], 0);

export function isWolfRole(role: Role | null | undefined): boolean {
  return role != null && WOLF_ROLES.includes(role);
}
export function isGodRole(role: Role | null | undefined): boolean {
  return role != null && GOD_ROLES.includes(role);
}

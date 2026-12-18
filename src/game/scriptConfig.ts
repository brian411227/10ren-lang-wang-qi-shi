// ★ 台詞唯一設定檔 ★
//
// 所有預設台詞、台詞階段定義、變數說明、變數代入的文字片段都只寫在這裡。
// 編輯器（ScriptEditor）與流程（phaseView）都只讀這份設定：
// 編輯器看到的預設台詞，就是流程實際唸的台詞（大括號變數代入當下值）。
// phaseView / engine 不准另外寫死整句台詞或 fallback 整句；
// 情境差異（平安夜、藥水狀態、上一位閉眼銜接…）一律用變數代入，
// 變數要代入的文字片段也定義在下面的 SCRIPT_VARIABLE_VALUES。
//
// 之後改台詞：只改這個檔案。新增台詞階段：在 SCRIPT_STAGES 加一筆，
// api.ts 的保存白名單會自動跟著這份清單，不用再改第二處。
// 白天討論、放逐投票、騎士決鬥與狼王自爆不唸台詞，所以不在台詞階段裡。

export type ScriptStageId =
  | "setup" | "night_start" | "wolf_first" | "wolf"
  | "witch" | "witch_self" | "witch_none" | "seer"
  | "hunter_id" | "knight_id"
  | "day_announce" | "day_announce_peaceful"
  | "hunter_shot" | "wolf_king_take" | "gameover";

export interface ScriptStageConfig {
  id: ScriptStageId;
  label: string;
  // 編輯器顯示的可用變數說明
  variables: string;
  // 預設台詞：編輯器顯示這句，流程也唸這句（變數代入後）
  defaultScript: string;
}

// {上一位閉眼}：閉眼銜接變數。上一階段台詞已經喊過閉眼（例如第一晚騎士辨認
// 結尾的「騎士請閉眼。」）就自動空白，不重複喊；還沒喊過就自動帶入
// 「○○請閉眼。」（文字在 SCRIPT_VARIABLE_VALUES.close）。
const PREV_CLOSE_VAR =
  "{上一位閉眼}＝上一階段的閉眼銜接（系統自動帶入；上一階段已喊過閉眼就自動空白，不會重複喊）";

// 女巫台詞只唸中性句子：倒牌者是誰只顯示在台詞下方的上帝提示、用手勢指給女巫看，
// 不寫進台詞，閉眼的人才聽不出刀口（本人倒牌／無人倒牌也唸同一句）。
// {用藥詢問}：依藥水狀態帶入（用完的藥就不再問）。
// {女巫閉眼}：預言家台詞會喊女巫閉眼時空白；沒喊時系統自動補上。
const WITCH_SCRIPT_VARS =
  `${PREV_CLOSE_VAR}、` +
  "{用藥詢問}＝依藥水狀態自動帶入的問法（用完的藥不再問）、" +
  "{女巫閉眼}＝預言家台詞沒喊女巫閉眼時系統自動補上、{女巫}＝女巫玩家；" +
  "倒牌者只看台詞下方的上帝提示、用手勢指給女巫，不要寫進台詞唸出來";

const WITCH_DEFAULT = "「{上一位閉眼}女巫請睜眼，{用藥詢問}{女巫閉眼}」";

export const SCRIPT_STAGES: readonly ScriptStageConfig[] = [
  { id: "setup", label: "發牌／確認身分", variables: "", defaultScript: "「請確認角色身分」" },
  { id: "night_start", label: "天黑閉眼", variables: "", defaultScript: "「天黑請閉眼」" },
  { id: "wolf_first", label: "狼人行動（第一晚）", variables: "", defaultScript: "「狼人現身請睜眼，狼人請殺人。（法官請狼王比👍）」" },
  { id: "wolf", label: "狼人行動（第二晚起）", variables: "", defaultScript: "「狼人現身請睜眼，狼人請殺人。」" },
  // 女巫三種倒牌情境唸同一句中性台詞，差別只在台詞下方的上帝提示（手勢指給女巫看）
  { id: "witch", label: "女巫行動（今晚有人倒牌；台詞不唸倒牌者）", variables: WITCH_SCRIPT_VARS, defaultScript: WITCH_DEFAULT },
  { id: "witch_self", label: "女巫行動（倒牌的是女巫本人；台詞與平常相同，避免洩漏）", variables: WITCH_SCRIPT_VARS, defaultScript: WITCH_DEFAULT },
  { id: "witch_none", label: "女巫行動（今晚無人倒牌；台詞與平常相同，避免洩漏）", variables: WITCH_SCRIPT_VARS, defaultScript: WITCH_DEFAULT },
  {
    id: "seer", label: "預言家查驗",
    variables: `${PREV_CLOSE_VAR}，例如「女巫請閉眼。」`,
    defaultScript: "「{上一位閉眼}預言家請睜眼，請指出你想查驗哪一位玩家。」",
  },
  {
    id: "hunter_id", label: "獵人辨認（第一晚）",
    variables: "{獵人}＝獵人玩家、{開槍狀態}＝可以開槍／不能開槍；開槍狀態預設不唸出口，台詞下方的上帝提示會顯示、用手勢告訴獵人",
    defaultScript: "「獵人請睜眼，確認你的開槍狀態。獵人請閉眼。」",
  },
  {
    id: "knight_id", label: "騎士辨認（第一晚最後）",
    variables: "{騎士}＝騎士玩家",
    defaultScript: "「騎士請睜眼，確認身分。騎士請閉眼。」",
  },
  {
    id: "day_announce", label: "天亮公布死亡（昨晚有人死亡）",
    variables: `${PREV_CLOSE_VAR}（第一晚騎士辨認已喊閉眼所以空白；第二晚起自動帶入「預言家請閉眼。」）、{死亡名單}＝昨晚死亡的人（照座號由小到大公布，不照死因先後）`,
    defaultScript: "「{上一位閉眼}天亮請睜眼。昨晚死亡的是{死亡名單}。」",
  },
  {
    id: "day_announce_peaceful", label: "天亮公布（平安夜）",
    variables: `${PREV_CLOSE_VAR}（第一晚騎士辨認已喊閉眼所以空白；第二晚起自動帶入「預言家請閉眼。」）`,
    defaultScript: "「{上一位閉眼}天亮請睜眼。昨晚是平安夜，沒有人死亡。」",
  },
  {
    id: "hunter_shot", label: "🔫 獵人開槍",
    variables: "{獵人}＝出局的獵人玩家",
    defaultScript: "「獵人{獵人}出局，請問你要開槍帶走誰？」",
  },
  {
    id: "wolf_king_take", label: "👑 狼王帶人",
    variables: "{狼王}＝出局的狼王玩家",
    defaultScript: "「狼王{狼王}出局，請指定你要帶走哪一位玩家。」",
  },
  {
    id: "gameover", label: "🏁 遊戲結束",
    variables: "{獲勝陣營}＝好人陣營／狼人陣營、{獲勝原因}＝屠邊／綁票／狼人全滅的說明",
    defaultScript: "「遊戲結束，{獲勝陣營}獲勝！{獲勝原因}。」",
  },
];

// 預設台詞表由上面的階段設定推導，不另外再寫一份
export const DEFAULT_SCRIPTS: Record<ScriptStageId, string> = Object.fromEntries(
  SCRIPT_STAGES.map((s) => [s.id, s.defaultScript]),
) as Record<ScriptStageId, string>;

// 變數代入的文字片段：情境差異要唸出口的文字都在這裡，
// phaseView / engine 只決定「帶入哪一個」，不自己寫句子。
export const SCRIPT_VARIABLE_VALUES = {
  // {上一位閉眼} / {女巫閉眼} 要帶入的閉眼銜接句
  close: {
    狼人: "狼人請閉眼。",
    女巫: "女巫請閉眼。",
    預言家: "預言家請閉眼。",
    騎士: "騎士請閉眼。",
  },
  // 女巫 {用藥詢問}：依藥水狀態分流，用完的藥就不再問，兩瓶都用完就停頓帶過
  potionAsk: {
    both: "你要使用解藥嗎？要使用毒藥嗎？",
    antidoteOnly: "你要使用解藥嗎？",
    poisonOnly: "你要使用毒藥嗎？",
    none: "請稍等一下。",
  },
  // 獵人辨認 {開槍狀態}
  hunterShootStatus: {
    can: "可以開槍",
    cannot: "不能開槍",
  },
  // 舊自訂台詞若還留著 {倒牌玩家}，無人倒牌時帶入這個
  fallenNone: "無人倒牌",
  // {死亡名單} 在平安夜階段被自訂台詞引用時帶入這個
  deathListNone: "無人（平安夜）",
  // 遊戲結束 {獲勝陣營} / {獲勝原因}
  win: {
    goodCamp: "好人陣營",
    wolfCamp: "狼人陣營",
    wolvesGone: "狼人全滅",
    sideShort: "屠邊",
    tieShort: "綁票",
    godsAndVillagersGone: "神職與平民全滅",
    godsGone: "神職全滅",
    villagersGone: "平民全滅",
    sideReason: (side: string) => `屠邊：${side}`,
    tieReason: (wolves: number, good: number) => `綁票：狼人 ${wolves} 人 ≥ 好人 ${good} 人`,
  },
} as const;

export type CloseActor = keyof typeof SCRIPT_VARIABLE_VALUES.close;

// 自訂台詞的保存層（GitHub Pages 靜態版）：存在瀏覽器 localStorage。
// 介面與原本的 server action 版相同（getScripts / saveScripts），
// App.tsx 不用改呼叫方式；台詞只存在這台裝置的這個瀏覽器裡，
// 換裝置或清除瀏覽器資料就不在了。

import { SCRIPT_STAGES } from "./game/config";
import type { CustomScripts } from "./game/scripts";

const STORAGE_KEY = "10ren-lang-wang-qi-shi:custom-scripts";
const STAGE_IDS = new Set<string>(SCRIPT_STAGES.map((s) => s.id));

// 只留下合法階段、去頭尾空白、非空、長度上限 600 字的台詞，
// 其餘視為沒自訂（用預設台詞）。與原本 server 端的清洗規則一致。
function clean(scripts: Record<string, unknown>): CustomScripts {
  const cleaned: CustomScripts = {};
  for (const [stageId, text] of Object.entries(scripts)) {
    if (!STAGE_IDS.has(stageId) || typeof text !== "string") continue;
    const trimmed = text.trim();
    if (trimmed) cleaned[stageId] = trimmed.slice(0, 600);
  }
  return cleaned;
}

export const api = {
  // 讀取已保存的自訂台詞。localStorage 讀不到或內容壞掉時丟出錯誤，
  // 讓 App 知道「還沒讀好」——這時編輯器入口會停用，
  // 避免拿著全預設的草稿一保存，把已保存的台詞整組覆寫洗掉。
  async getScripts(_args: Record<string, never>): Promise<{ scripts: CustomScripts }> {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { scripts: {} };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("保存的自訂台詞格式不正確");
    }
    return { scripts: clean(parsed as Record<string, unknown>) };
  },

  // 整組覆寫保存自訂台詞；沒送出的階段回到預設台詞。
  // 回傳清洗後實際保存的內容，App 會先寫進快取再重新讀取。
  async saveScripts(args: { scripts: CustomScripts }): Promise<{ scripts: CustomScripts }> {
    const cleaned = clean(args.scripts);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    return { scripts: cleaned };
  },
};

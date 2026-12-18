# 10人狼王騎士局 — 模組地圖

純前端遊戲邏輯 + server 保存自訂台詞。改東西先找對應模組，不要往 App.tsx 塞。

| 檔案 | 負責 | 常改什麼 |
|---|---|---|
| `game/roles.ts` | 角色定義、版型組成、狼／神歸屬 | 改版型人數（只改 `COMPOSITION`，總人數自動推導） |
| `game/types.ts` | 狀態型別：階段、玩家、死亡、選擇 | 新增階段或狀態欄位 |
| `game/flow.ts` | 進度列順序、特殊階段標籤 | 改進度列顯示 |
| `game/config.ts` → `game/scriptConfig.ts` | ★台詞唯一設定檔：預設台詞、階段定義、變數說明、變數文字片段 | 改台詞只改設定檔本體；編輯器看到的＝流程實際唸的 |
| `game/scripts.ts` | 台詞邏輯：變數代入、閉眼銜接判斷、編輯器草稿整理（不含任何一句台詞） | 改變數代入邏輯 |
| `game/engine.ts` | 規則引擎／狀態機：辨認、死亡結算、勝負判定、女巫結算、`confirmStage` 推進 | 改規則、夜晚順序、勝負條件 |
| `components/phaseView.tsx` | 每個階段的標題／台詞／上帝提示／操作區／確定按鈕組裝 | 改某階段畫面或提示 |
| `components/controls.tsx` | 點選 chips、辨認選人框 | 改選人 UI |
| `components/FlowPanel.tsx` | 自動流程面板排版（台詞框、提示在台詞下方、確定列） | 改流程面板版面 |
| `components/PlayerBoard.tsx` | 紀錄板（角色生死、藥水狀態，只顯示） | 改紀錄板 |
| `components/ScriptEditor.tsx` | 自訂台詞編輯器 | 改編輯器 |
| `App.tsx` | 狀態持有、歷史（上一步）、台詞讀寫、組裝 | 很少改 |
| `theme.css` | 樣式（深色牌桌主題） | 改顏色／元件樣式 |
| `api.ts` | 自訂台詞讀寫（localStorage） | 改保存方式 |
| `game/scriptConfig.ts` | ★台詞唯一設定檔本體 | 改預設台詞／階段定義只改這裡 |

## 常見修改

- **改預設台詞**：只改設定檔 `game/scriptConfig.ts` 的 `SCRIPT_STAGES`（每階段的 `defaultScript`）與 `SCRIPT_VARIABLE_VALUES`（變數文字片段）。編輯器與流程都讀這份，改完兩邊一起變；注意主持人已自訂的階段不會被預設蓋掉。`phaseView`／`engine` 不准寫死整句台詞或 fallback，情境差異用變數代入。
- **改版型人數**：`game/roles.ts` 的 `COMPOSITION`。但夜晚流程（`engine.ts` 的 `confirmStage`、
  `phaseView.tsx` 的各階段畫面）是照目前角色寫的，加新角色要三處一起加：
  roles 登記 → engine 規則 → 設定檔加台詞階段（server 白名單自動跟上）→ phaseView 畫面。
- **某階段不要唸台詞**：`phaseView.tsx` 該階段 `script: null`，並從 `game/scripts.ts` 的
  設定檔的 `SCRIPT_STAGES` 移除（白天討論、放逐投票、騎士決鬥、狼王自爆就是這樣）。
- **上帝提示**：`phaseView.tsx` 各階段的 `hint`，由 FlowPanel 顯示在台詞正下方，不要寫進台詞。

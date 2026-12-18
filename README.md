# 10人狼王騎士局（GitHub Pages 版）

狼人殺上帝流程引導器，固定 10 人局：1 狼王、2 小狼、預言家、女巫、獵人、騎士、3 平民。
發牌後天黑，第一晚逐一喊角色睜眼辨認（騎士最後），紀錄板自動填入、剩下自動平民；
之後照台詞唸、按「確定」一步一步帶就好。女巫全程不能自救，屠邊／綁票即時結算，
天亮死亡名單照座號公布（猜不出死因）。

純前端靜態網站（React + TypeScript + Vite + Tailwind CSS），沒有後端：
自訂台詞存在瀏覽器 localStorage，重新整理後還在；換裝置或清除瀏覽器資料就不在了。
遊戲進度不保存，重新整理會回到開局。

## 本地開發

需要 Node.js 20 以上。

```bash
npm install
npm run dev      # 本地預覽（http://localhost:5173）
npm run build    # 型別檢查 + 打包，產物在 dist/
npm run preview  # 預覽 build 產物
```

## 部署到 GitHub Pages

這個 repo 已附 `.github/workflows/deploy.yml`，push 到 `main` 分支就會自動 build 並部署。

1. 在 GitHub 新建一個 repo（例如 `10ren-lang-wang-qi-shi`），把這個專案的全部檔案 push 上去。
   注意：免費帳號的 GitHub Pages 需要 repo 是 **public**，部署後的網頁也是公開的，任何人有連結都能開。
2. 到 repo 的 **Settings → Pages**，把 **Build and deployment → Source** 選成 **GitHub Actions**。
3. push 到 `main` 後，到 **Actions** 分頁看部署進度；完成後網址是
   `https://<你的帳號>.github.io/<repo 名稱>/`。
4. 之後改完程式再 push，網站會自動更新。

`vite.config.ts` 已設定 `base: "./"`（相對路徑），所以不用改設定就能放在 Pages 的子路徑下。

## 改東西去哪改（模組地圖）

詳細模組地圖在 `src/README.md`。最常用的：

| 想改什麼 | 改哪個檔案 |
| --- | --- |
| 預設台詞、台詞階段、變數文字 | `src/game/scriptConfig.ts`（唯一台詞設定檔，編輯器看到的＝流程實際唸的） |
| 版型組成、角色定義 | `src/game/roles.ts` |
| 規則、結算、勝負判定 | `src/game/engine.ts` |
| 進度列順序 | `src/game/flow.ts` |
| 畫面排版 | `src/components/`、`src/theme.css` |
| 自訂台詞保存方式 | `src/api.ts`（目前 localStorage） |

自訂台詞在網頁上按「✏️ 自訂台詞」就能改，不用動程式碼。

# V19 瀏覽器回歸基準

比對固定 V19 提交 `b91a6cd02f284826f20245d358dde4ea437017d9` 與目前工作樹。CI 僅在 PR 或手動執行，不會部署。先合併前置靜態 CI，再把本 PR 目標改成 main；不要將測試分支當正式發行。

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run test:site
```

Ubuntu CI 以鎖版的 Linux Chromium `158.0.1` 跑測試。本機若標準 Chromium 已安裝，可使用預設 Playwright 瀏覽器；也可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指定已知的 Chromium。需要包含 V19 基準提交的 checkout；CI 用完整歷史。

- 同次執行、同瀏覽器與字型分別繪製 V19 和候選，桌面 1440×900、手機 390×844 全頁要求零像素差。快照凍結時間並採 reduced motion；互動與動態另實測。不同作業系統跨次截圖不適合彼此做像素基準。
- 比對圖、JSON／HTML 結果、失敗追蹤由私人／公開 PR 當前 repo 的 GitHub Actions artifact 保存 30 天（這裡只處理現有公開頁面的資料）。
- 功能驗證包含四張 Banner 3 秒切換及動畫、三商品圖片/詳情、情境/餐桌、鍵盤/焦點、爆炸圖、手機選單 730/731px 邊界及 reduced motion。
- P2 以固定 V19 重現重排商品造成錯圖；要求修正候選的測試刻意等 P3-A 才啟用。若要先看到負向證據：`REQUIRE_KEYED_VERIFY=1 npm run test:site -- --grep 'candidate keeps all three product photos'`。本地確實對 V19 失敗，候選修復應通過。
- 已執行 Chromium 本機 11 通過、1 設計性跳過；兩張基準比較皆為零像素差。Firefox、Safari 與真機未測。

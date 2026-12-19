# 開發來源與單檔交付

此分支把 P3-A 候選版拆成 HTML 模板與主內容／對話框 partial、CSS、兩組 JS 控制器及 8 份已在公開 V19 顯示的 WebP。雞毛圖在生成結果仍有 2 個初始出現點，共 9 次嵌入。沒有新增或改寫文案、動態、圖片內容或任何私人素材。

```sh
python3 scripts/build_site.py          # 比對，失敗時不寫入
python3 scripts/build_site.py --write  # 只有需要時才重建
npm run test:site
```

正式發布仍使用根目錄 `index.html`；執行期不讀取 site-src、無額外請求或建置服務，不更改 Pages。開發修改應先改 site-src 並輸出差異。本 PR 的重建與 P3-A index 逐位元相同（Git blob `4966aed9f052011209cf9876749b35b3f4a51ca5`）。靜態契約 10/10、瀏覽器 12/12 通過，兩種視窗全頁與 V19 為 0 像素差。將來若要再拆互動程式或更換素材，用另一張 Issue，不在本 PR 實作。
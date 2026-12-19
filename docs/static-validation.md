# 靜態品質檢查

此檢查只讀公開網站原始檔，不執行網站 JavaScript，不修改首頁或發布設定。需要 Python 3.10+ 與 Node.js 24。

```sh
python3 scripts/check_site.py
python3 scripts/validate_site.py
python3 -m unittest discover -s tests -p test_validate_site.py -v
```

- JavaScript：以 Node 解析 inline／本機 JavaScript 語法，不執行程式。
- 圖片：檢查 Base64、宣告格式與實際容器；WebP 另檢查 RIFF 長度、影像資料區塊與邊界。本機圖片也必須存在且格式相符。僅允許原有動態填充的圖片位置無靜態來源。
- 連結：盤點重複 ID、頁內定位、本機相對連結及 ARIA ID 參照；不連網檢查外部連結。
- 商品：三種商品在卡片、詳情、情境、Banner、餐桌及 JavaScript 資料表的鍵值應對齊。檢查卡片名稱與資料表名稱；不把可以因用途不同的文案（如情境描述）要求逐字一致。仍有舊式 idx 時檢查卡片順序。
- 測試：以當前頁面與記憶體中的負面變體（語法錯誤、錯誤圖片、失效錨點、商品錯配）驗證檢查器，不修改網站來源。

這是靜態契約檢查，**不**替代瀏覽器實際解碼、輪播／動畫、操作及桌面／手機視覺回歸。

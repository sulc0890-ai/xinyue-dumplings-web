# 新月水餃品牌官網

單頁靜態品牌網站，無需套件安裝或建置。現有網站基準為 V19。

## 專案結構

- `index.html`：網站入口，內嵌 CSS、JavaScript 與圖片。
- `AGENTS.md`：代理工作守則與批准邊界。
- `.github/ISSUE_TEMPLATE/task.yml`：任務表單。
- `.github/pull_request_template.md`：交付模板。
- `.github/workflows/ci.yml`：PR 與 main 的基本 CI。
- `scripts/check_site.py`：必要檔案及 HTML 結構檢查。

## 預覽與驗證

以瀏覽器開啟 index.html，或在 repo 根目錄執行 `python3 -m http.server 8000` 後開啟 localhost:8000。
執行 `python3 scripts/check_site.py`（Python 3，無第三方依賴）。
基本 CI 不代表瀏覽器功能通過；網站變更須另外檢查桌面、手機、圖片、連結、輪播及互動，記錄結果。

## 維護與版本規則（本 PR 批准後生效）

本公開 repo 為網站可發布程式碼的唯一維護來源；main 為已批准發布基準。私人備份或品牌知識庫不得成為另一條獨立網站開發主線。
私人資料、未公開素材與憑證不得同步至本 repo。
如需更新私人網站備份，經所有者批准後，以已發布的 main commit 為來源，記錄來源 commit SHA 並比對 index.html blob SHA；不自動雙向同步。同步尚未自動化。

## 發布流程

1. 建立 issue，確認範圍及驗收。
2. 從 main 建立 agent/角色/issue-描述 分支。
3. 小步提交、執行檢查，建立 PR 並記錄限制。
4. 所有者確認 CI 與正式發布影響後批准合併；AI 不自行合併。
5. GitHub Pages 由 main 發布；確認 Actions 部署結果與實際頁面。
6. 記錄發布 commit SHA、版本及驗證結果。

預覽／發布網址：https://sulc0890-ai.github.io/xinyue-dumplings-web/

自訂網域、其他正式主機及其部署方式待確認。本文件不變更任何部署設定。

## 版本回復

確認最後正常發布的 commit，建立回復分支，以 revert 或經審核的檔案還原建立 PR；驗證後由所有者批准合併，再確認 Pages 部署與實際頁面。禁止強制推送 main 或自行回復正式環境。

## 安全

本 repo 為公開。遵守 AGENTS.md；不提交私人資料、密碼、權杖或金鑰。

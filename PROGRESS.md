# PROGRESS — 進度記錄

- 記錄時間：2026-12-28
- 目前狀態：**Phase 6 已完成並提交；Phase 7（主題切換，優先度最低）尚未開始**
- 站台狀態：可運行、無 console error（P6 驗收時以瀏覽器實測通過）
- 分支：`master`（**仍未設定 git remote**，未推上 GitHub）

---

## 1. 已完成並提交的 phase

| Phase | 內容 | Commit |
| --- | --- | --- |
| — | repo bootstrap + `.gitignore` + `phase.md` 計劃 | `7e50d63` |
| P0 | 靜態 SPA 骨架：header / tabs / hash router / 佔位卡 / toast / modal | `580dcb2` |
| P1 | IndexedDB v1（4 stores）+ 記憶體 fallback + Course CRUD + 儲存資訊 | `306716f` |
| P2 | JSONL 逐行解析（alias / header / topic 分配 / quarantine）+ 匯入流程 + 題庫列表 | `48f4d26` |
| P3a | mastery 狀態機 + scheduler + 範圍選擇器 | `859129c` |
| P3b | Focus mode：隱藏頂部 bar、側欄進度、MC 紅綠回饋 + 逐項解釋 | `31e79dc` |
| P4 | Short 題 O/X 自評 + 進度儀表板 | `348a3be` |
| P5 | 題目編輯 + Topic 合併 + Scoped reset | `a83727f` |
| P6 | JSONL / JSON bundle 匯出、bundle 還原、quota 與多分頁韌性 | `e185ae2` |

（中間 `dd15aac`、`055f439`、`eac8196` 為文件更新）

### 實際可用功能（已手動驗證）

1. 建立 / 改名 / 刪除 Course；重新載入後資料保留（IndexedDB）。
2. JSONL 匯入：壞行進 Quarantine（附行號 + 原因），有效行照常入庫。
3. 題庫頁：Lecture → Topic → questionId 分組、搜尋、mastery 篩選、逐題編輯。
4. 設定頁：儲存後端 / 用量 / 持久化、隔離區、Topic 合併、Scoped reset。
5. 練習頁：範圍勾選 → focus mode（sidebar + 答題卡），MC 紅綠 + 逐項解釋、Short 自評 O/X。
6. 進度頁：整體統計、mastery 六級分佈、Lecture / Topic 表格、待加強 / 未作答清單。
7. 題目維護：編輯（保留 `appear/correct`，可選重設完成度）、改 tag 重新歸類、合併 Topic、範圍重置。
8. **備份**：
   - 下載題庫 JSONL（不含完成度，可再貼回匯入）。
   - 下載 JSON bundle（含 `appear/correct/streak`）。
   - 上傳 bundle → 建立「（還原）」新課程，id 重新配置、`questionId` 重編、mastery 由計數器重算。
9. **韌性**：
   - `QuotaExceededError` → banner 提示先匯出備份、再刪課程。
   - 用量 ≥ 80% → 設定頁顯示「剩餘空間偏低」。
   - `BroadcastChannel` 跨分頁：其他分頁結構性變更時顯示「請按 F5 重新載入」（逐題作答不觸發）。

### 測試狀態

- `node --test` → **31 tests passed**
  - parser 9、mastery 8、scheduler 6、exporter 6、db-memory 2。
- 瀏覽器實測：
  - P6：設定頁「備份與匯出」三個按鈕、兩個下載 toast、四頁 smoke test、console 全空。
  - 先前各 phase：匯入、範圍、focus mode、Short 自評、進度頁、編輯 / 合併 / 重置。

---

## 2. 未完成 / 待驗證

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| P7 主題切換（neon / Claude / Gemini 深 / Gemini 淺 / Swiss） | **未開始** | 目前只有 neon 深色；設定頁有 `settings-theme` 佔位卡 |
| 使用說明 + 題目導入格式文件（含 ChatGPT prompt） | 未開始 | `phase.md` §5 遠期目標 |
| bundle 匯入的端到端點擊測試 | **未測** | 轉換與寫入路徑有 Node 測試；但「下載 → 選檔上傳」未在瀏覽器實跑（headless 選檔限制） |
| 多分頁 banner | **未實測** | `BroadcastChannel` 邏輯已接好，未開兩個分頁實際驗證 |
| QuotaExceeded 實際觸發 | 未測 | 只有錯誤訊息分類與 banner 文案，沒有塞滿配額驗證 |
| 大題庫效能 | 未驗證 | 只測過 2–9 題；500+ 題的匯入 / 列表 / 進度頁未測 |
| 匯入重複題 | 未處理 | 同一份 JSONL 貼兩次會產生重複題目（bundle 還原是新建課程，不會覆蓋） |
| 刪除單一題目 | 未實作 | 編輯器目前只能改，不能刪；不在 P5/P6 計劃內 |
| git remote / 實際部署 Pages | 未做 | 靜態可部署性已檢查（相對路徑、無 build、hash 路由、`.nojekyll`） |

### 目前頁面上的佔位（如實）

- 設定頁：`data-placeholder="settings-theme"`（P7：五套主題 + 偏好記憶）。
- 其他畫面已無「未實作」佔位。

---

## 3. 如何重新開站驗收

```powershell
cd z:\tmp\ReviseMC
python -m http.server 8123
# 開 http://127.0.0.1:8123/index.html
```

- 雙擊 `index.html` 也可開，但 `file://` 會退回記憶體模式（頁首黃色提示）。
- 單元測試：`node --test`。
- 示範題庫：`samples/demo.jsonl`。

---

## 4. 下一步：P7（主題切換，優先度最低）

使用者原話：「幫我改 styles，我希望可以選擇不同 css styles，增加在最終 phase，優先度最低。」

目標：CSS token 化 + 五套主題 + 切換器 + 記住偏好。

建議落點與步驟：

1. **Token 化**
   - 現在 `assets/css/app.css` 的 `:root` 已有一組 token，但仍有硬編碼色（例如 `#0b1220`、`.opt-edit`、`.dist-fill` 等）。
   - 新增 `assets/css/themes.css`：`html[data-theme="neon"]`、`[data-theme="claude"]`、`[data-theme="gemini-dark"]`、
     `[data-theme="gemini-light"]`、`[data-theme="swiss"]` 各自覆寫 token；
     `app.css` 只留結構與元件樣式，顏色一律走 `var(--*)`。
   - 需要補的 token：`--page-bg`、`--card-bg`、`--card-bg-hover`、`--ink`、`--ink-muted`、`--line`、
     `--accent`、`--accent-ink`、`--ok`、`--bad`、`--warn`、`--radius`、`--radius-sm`、`--shadow`、
     `--font-ui`、`--font-display`、`--font-mono`、`--line-height`、`--reading-width`。
2. **五套主題要點**
   - `neon`：現有深藍 + teal/indigo 漸層（保持不變，作為預設）。
   - `claude`（Warm Minimalism / Editorial Serif）：#FAF9F5 底、#F4F3EE 卡、#E5E2D9 邊、#1F1E1D 字、
     #6B6963 次、#D97757 強調；標題 / 題幹用 serif（Newsreader / Source Serif 4 / Georgia），
     UI 用 Inter/system-ui；行高 1.65–1.75；圓角 12–16；靠邊框與色調分層，幾乎不用陰影；
     正確用 muted sage、錯誤用 soft brick。
   - `gemini-dark`：Material 3 Luminous Dark。#131314 底、#1E1F20 卡、#282A2C hover、#E3E3E3 字、
     #9AA0A6 次、#333537 邊；`#4285F4 → #9B72CB → #D96570` 漸層只用在重點（進度條、focus ring、完成高亮）；
     圓角 18–24、pill 按鈕、tabular-nums。
   - `gemini-light`：同上但 #FFFFFF 底、#F0F4F9 卡、#E9EEF6 hover、#1F1F1F 字、#5E5E5E 次、#DDE3EA 邊。
   - `swiss`：12 欄模組化網格、Helvetica / Inter 只用 Regular + Bold、超大標題 + 極小正文、
     全部左對齊、黑 / 米白 / #DA291C、零陰影零漸層、細線分隔、01/02 編號。
3. **切換器**
   - `<html data-theme="...">`；`src/ui/theme.js`：`localStorage['reviseMC.theme']` 讀寫（try/catch），
     載入時先套用避免閃爍；設定頁 `settings-theme` 佔位改成真面板（5 個選項 + 預覽色塊）；
     可加 header 小按鈕（非必要）。
4. **驗收**
   - 五套主題都能通過四頁 smoke test，無 console error；
   - 切換後 reload 仍記得；`prefers-color-scheme` 不強制覆蓋手動選擇；
   - 檢查對比（深色主題的 muted text 不要低於 4.5:1）；
   - 完成後 `git commit -m "P7: theme system with five switchable styles"`，更新 `phase.md` / `PROGRESS.md`。

---

## 5. 檔案地圖（給下一個 session）

```
index.html                 版面與 script 載入順序（util → grouping → mastery → scheduler → db → parser → importer → exporter → dom → router → import-flow → practice → question-editor → backup → views → app）
assets/css/app.css         全部樣式（token 在 :root；focus mode / progress / editor 樣式在檔尾）
src/app.js                 App 狀態、course 切換、header、view 掛載、startPractice、BroadcastChannel
src/core/util.js           normKey / lecture 排序 / topic id 分配 / formatPct
src/core/grouping.js       byLecture()
src/core/mastery.js        狀態機 / 權重 / summarize / resetProgress
src/core/scheduler.js      N/A 隊列 + 加權抽題 + describe()
src/core/db.js             IndexedDB v1 + 記憶體 fallback + saveQuestions + setChangeListener
src/core/parser.js         JSONL 逐行解析（quarantine、alias、topic merge）
src/core/importer.js       解析 → 單一 transaction 寫入
src/core/exporter.js       toJsonl / toBundle / parseBundle / toImportRecords
src/ui/dom.js              h() / placeholderPanel() / statCard() / toast() / modal()
src/ui/router.js           hash 路由
src/ui/import-flow.js      匯入 modal + 結果報告
src/ui/practice.js         focus mode（session、sidebar、MC / Short、commitAnswer）
src/ui/question-editor.js  題目編輯 modal
src/ui/backup.js           備份面板（匯出 JSONL / bundle、匯入 bundle）
src/ui/views/{quiz,library,progress,settings}.js
tests/*.test.js            parser / mastery / scheduler / exporter / db-memory（共 31 tests）
samples/demo.jsonl         示範題庫
```

---

## 6. 誠實聲明

- P0–P6 的「可用功能」都是實際跑過 UI 或 Node 測試驗證的；P7 與文件仍沒有程式碼。
- bundle 匯入的**檔案上傳點擊流程**未實測（headless 瀏覽器不便選檔）；轉換與寫入由 Node 測試覆蓋。
- 多分頁 banner 與 QuotaExceeded banner 只有程式碼路徑，沒有實際觸發驗證。
- 尚未做 500+ 題的效能測試。
- 尚未設定 git remote，GitHub Pages 仍未實際部署。

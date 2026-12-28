# PROGRESS — 進度記錄

- 記錄時間：2026-12-28
- 目前狀態：**P0–P7 全部完成並提交**（剩 `USAGE.md` 使用說明待補）
- 站台狀態：可運行、功能可用；P7 驗收時 4 套主題實切、Prompt 按鈕實測
- 分支：`master`（**仍未設定 git remote**，未推上 GitHub）

---

## 1. 已完成並提交的 phase

| Phase | 內容 | Commit |
| --- | --- | --- |
| — | repo bootstrap + `.gitignore` + `phase.md` 計劃 | `7e50d63` |
| P0 | 靜態 SPA 骨架：header / tabs / hash router / 佔位卡 / toast / modal | `580dcb2` |
| P1 | IndexedDB v1 + 記憶體 fallback + Course CRUD + 儲存資訊 | `306716f` |
| P2 | JSONL 逐行解析（alias / header / topic / quarantine）+ 匯入流程 + 題庫列表 | `48f4d26` |
| P3a | mastery 狀態機 + scheduler + 範圍選擇器 | `859129c` |
| P3b | Focus mode：隱藏頂部 bar、側欄進度、MC 紅綠回饋 + 逐項解釋 | `31e79dc` |
| P4 | Short 題 O/X 自評 + 進度儀表板 | `348a3be` |
| P5 | 題目編輯 + Topic 合併 + Scoped reset | `a83727f` |
| P6 | JSONL / bundle 匯出、bundle 還原、quota 與多分頁韌性 | `e185ae2` |
| P7 | 五套主題切換（token 化 + localStorage）+ 匯入頁「複製 LLM 出題 Prompt」+ `docs/import-format.md` | `1037d9f` |

（`dd15aac` / `055f439` / `eac8196` / `828645e` 為文件更新）

### 實際可用功能（已手動驗證）

1. Course 建立 / 改名 / 刪除；資料存在 IndexedDB，重載後保留。
2. JSONL 匯入：壞行隔離（行號 + 原因），有效行入庫；header 重貼不重複分配 topic id。
3. 題庫：Lecture → Topic → questionId 分組、搜尋、mastery 篩選、逐題編輯。
4. 設定：儲存資訊、隔離區、Topic 合併、Scoped reset、備份、主題。
5. 練習：範圍勾選 → focus mode（sidebar + 答題卡）；MC 紅綠 + 逐項解釋；Short 自評 O/X。
6. 進度：整體統計、mastery 六級分佈、Lecture / Topic 表格、待加強 / 未作答清單。
7. 備份：下載 JSONL（僅題庫）/ JSON bundle（含統計）；上傳 bundle 還原成新課程。
8. **P7 主題**：neon / Claude / Gemini Dark / Gemini Light / Swiss，設定頁卡片切換，
   偏好存 `localStorage['reviseMC.theme']`，head 先套用避免閃爍。
9. **P7 追加**：匯入對話框「複製 LLM 出題 Prompt」→ 剪貼簿（失敗退 `execCommand`，
   再失敗開手動複製 modal），成功 toast「已複製出題 Prompt，貼給 LLM 即可」；不做跳轉。
10. 文件：`docs/import-format.md`（格式 / alias / 驗證與隔離 / 完整 prompt / 範例 / FAQ）。

### 測試狀態

- `node --test` → **31 tests passed**（parser 9、mastery 8、scheduler 6、exporter 6、db-memory 2）。
- 瀏覽器實測：
  - P7 主題：5 張卡片 + 「目前」徽章；點 Claude → `body` 背景 `rgb(250,249,245)`；reload 後仍是 Claude；
    點 Swiss → 直角、無圓角卡片；切回 Neon 正常。
  - P7 Prompt：按鈕點擊後 `MC.llmPrompt.copy()` 回傳 true，toast 元素
    `<div class="toast is-ok">已複製出題 Prompt，貼給 LLM 即可</div>` 確實插入 `#toast-root`。
  - 先前各 phase 實測紀錄見下表前的功能清單。

---

## 2. 未完成 / 待驗證

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| `USAGE.md` 使用說明 | **未寫** | phase.md §5 仍在；內容涵蓋開站方式、首次使用流程、mastery 解釋、備份 |
| Gemini Dark / Gemini Light 的視覺細節 | 只切過、未截圖審閱 | 對比度與版面未逐頁檢查；Claude / Swiss 有截圖證據 |
| bundle 匯入的端到端點擊 | **未測** | 轉換與寫入有 Node 測試；瀏覽器選檔未實跑 |
| 多分頁 banner / QuotaExceeded | 未實測 | 只有程式碼路徑 |
| 大題庫效能 | 未驗證 | 只測過 2–9 題 |
| 匯入重複題 | 未處理 | 同份 JSONL 貼兩次會重複 |
| 刪除單一題目 | 未實作 | 編輯器只能改 |
| git remote / Pages 部署 | 未做 | 靜態可部署性已檢查 |

### 目前頁面上的佔位（如實）

- 已無「Phase 預留」佔位卡；設定頁的 P6 / P7 佔位已換成真實面板。
- `dom.placeholderPanel()` 函式仍保留在 `src/ui/dom.js`，目前沒有呼叫點（未來新功能可重用）。

---

## 3. 如何重新開站驗收

```powershell
cd z:\tmp\ReviseMC
python -m http.server 8123
# 開 http://127.0.0.1:8123/index.html
```

- 雙擊 `index.html` 也可開（`file://` → 記憶體模式，頁首有黃色提示）。
- 單元測試：`node --test`。
- 示範題庫：`samples/demo.jsonl`。
- 匯入時可先按「複製 LLM 出題 Prompt」，貼給 LLM 產生新題庫。

---

## 4. 建議的收尾順序

1. **驗收整體流程**（建議在 Neon 與 Claude 各走一次）：
   建立 course → 匯入 `samples/demo.jsonl` → 選範圍 → 練習（MC + Short）→ 進度 →
   題庫編輯 / 合併 / 重置 → 匯出 JSONL / bundle。
2. **寫 `USAGE.md`**（唯一缺的文件）：開站、首次使用、mastery 六狀態、備份與換裝置。
3. **可選 polish**：
   - 檢查 Gemini Dark / Light 的對比與表格密度；
   - 「刪除題目」（題庫列加刪除 + 二次確認）；
   - 匯入去重（同 prompt + options 視為重複，匯入報告列出）；
   - 設定 git remote → 推上 GitHub → 開 Pages 實測（記得 `.nojekyll` 已在）。
4. 每次改動後：`node --test` + 手動開頁確認 console 乾淨，再 commit。

---

## 5. 檔案地圖

```
index.html                 版面、script 載入順序（llm-prompt 以 ?v= 版本化）、head 內先套用主題
assets/css/app.css         token（:root）+ 版面 + 元件
assets/css/themes.css      claude / gemini-dark / gemini-light / swiss（neon 在 :root）
src/app.js                 App 狀態、header、view 掛載、startPractice、BroadcastChannel
src/core/util.js           normKey / 排序 / topic id / formatPct
src/core/grouping.js       byLecture()
src/core/mastery.js        狀態機 / 權重 / summarize / resetProgress
src/core/scheduler.js      N/A 隊列 + 加權抽題
src/core/db.js             IndexedDB v1 + 記憶體 fallback + saveQuestions + setChangeListener
src/core/parser.js         JSONL 解析（quarantine / alias / topic merge）
src/core/importer.js       解析 → 單一 transaction 寫入
src/core/exporter.js       toJsonl / toBundle / parseBundle / toImportRecords
src/core/llm-prompt.js     LLM 出題 prompt 原文 + 複製（clipboard / execCommand / 手動 modal）
src/ui/dom.js              h() / placeholderPanel() / statCard() / toast() / modal()
src/ui/router.js           hash 路由
src/ui/theme.js            五套主題定義與切換 + localStorage
src/ui/import-flow.js      匯入 modal（含複製 Prompt 按鈕）+ 結果報告
src/ui/practice.js         focus mode（session / sidebar / MC / Short / commitAnswer）
src/ui/question-editor.js  題目編輯
src/ui/backup.js           備份面板
src/ui/views/{quiz,library,progress,settings}.js
docs/import-format.md      題庫格式、驗證、prompt、FAQ
tests/*.test.js            31 tests
samples/demo.jsonl         9 題示範（含 short）
```

---

## 6. 誠實聲明

- 所有「可用功能」都跑過 UI 或 Node 測試，但**沒有做過長時間、大量資料的壓力測試**。
- 測試瀏覽器曾快取舊版 `llm-prompt.js`（載入時報 `TypeError`），已用 `?v=20261228` 破除；
  若你在別的瀏覽器看到同名錯誤，請強制重新整理（Ctrl/Cmd + Shift + R）確認拿到新版。
- Gemini Dark / Light 只確認可切換，未逐頁檢查對比；Claude / Swiss 有截圖。
- bundle 的選檔上傳、多分頁 banner、quota 爆掉這三件事沒有實際點擊驗證。
- 未設 remote，GitHub Pages 尚未真的部署過。

# PROGRESS — 進度記錄

- 記錄時間：2026-12-28
- 目前狀態：**Phase 4 已完成並提交；Phase 5 尚未開始**
- 站台狀態：可運行、無 console error（P4 驗收時以瀏覽器實測通過）
- 分支：`master`（**仍未設定 git remote**，未推上 GitHub）

---

## 1. 已完成並提交的 phase

| Phase | 內容 | Commit |
| --- | --- | --- |
| — | repo bootstrap + `.gitignore` + `phase.md` 計劃 | `7e50d63` |
| P0 | 靜態 SPA 骨架：header / tabs / hash router / 佔位卡 / toast / modal | `580dcb2` |
| P1 | IndexedDB v1（4 stores）+ 記憶體 fallback + Course CRUD + 儲存資訊 | `306716f` |
| P2 | JSONL 逐行解析（alias / header / topic 分配 / quarantine）+ 匯入流程 + 題庫列表 | `48f4d26` |
| P3a | mastery 狀態機 + scheduler（N/A 隊列 / 加權抽題）+ 範圍選擇器 + 23 個單元測試 | `859129c` |
| P3b | Focus mode 練習：隱藏頂部 bar、左側 sidebar、MC 紅綠回饋 + 逐項解釋 + 統計寫回 | `31e79dc` |
| — | 暫停記錄（PROGRESS / 遠期文件目標） | `dd15aac` |
| P4 | Short 題 O/X 自評（與 MC 共用寫回邏輯）+ 進度儀表板（分佈、Lecture/Topic 表、待加強清單） | `348a3be` |

### 實際可用功能（已手動驗證）

1. 建立 / 改名 / 刪除 Course；重新載入後資料保留（IndexedDB）。
2. 貼上或選檔匯入 JSONL：壞行進 Quarantine（附行號 + 原因），有效行照常入庫；
   同一 header 重貼不會重複分配 topic id；questionId 連續遞增。
3. 題庫頁：依 Lecture → Topic → questionId 分組，可搜尋、可依 mastery 篩選。
4. 設定頁：儲存後端、用量估算、持久化狀態、隔離區清單與清除。
5. 練習頁：Lecture / Topic / 單題勾選範圍，顯示「已選 / 未作答 / 加權池 / 已封存」。
6. Focus mode 練習：頂部 bar 隱藏、左側 sidebar（離開 / Lecture 進度 / 點擊展開 tag 進度；
   每次收合或重開 sidebar 一律回到全收合）、右側答題卡。
   - MC：點選項即時紅綠 + 逐項解釋 + 正確答案解釋。
   - Short：顯示 `keys` / `rubric`，自評 `O 我答對了` / `X 我答錯了`，與 MC 走同一狀態機。
   - 作答即時寫回 `appear / correct / streak / hasEverCorrect / mastery`。
7. 進度頁：整體統計（總題數 / 已作答 / 已封存 / 平均完成度 / 正確率）、mastery 六級分佈條、
   Lecture 與 Topic 表格（已掌握數、進度條、平均、正確率）、待加強 / 未作答清單（各最多 8 題）。

### 測試狀態

- `node --test` → **23 tests passed**（parser 9、mastery 8、scheduler 6）。
- P0–P4 每個 phase 都做過瀏覽器實測（含建立課程、匯入、範圍勾選、focus mode、Short 自評、進度頁），
  當時 console 乾淨、無紅色錯誤 banner。

---

## 2. 未完成 / 待驗證

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| P5 編輯題目 / 合併 Topic / Scoped reset | **未開始** | 題庫頁仍是唯讀，不能改題或改分類 |
| P6 匯出 JSONL / JSON bundle、quota 處理、多分頁 | 未開始 | 目前沒有備份出口，資料只能留在瀏覽器 |
| P7 主題切換（neon + Claude / Gemini 深 / Gemini 淺 / Swiss） | 未開始 | 只有一套 neon 深色；token 已集中在 `:root`，但未拆成可切換主題 |
| 使用說明 + 題目導入格式文件（含 ChatGPT prompt） | 未開始 | 已列入 `phase.md` §5 遠期目標 |
| 大題庫效能 | 未驗證 | 只測過 2–9 題；500+ 題的匯入與題庫頁渲染速度未知 |
| 匯入重複題 | 未處理 | 同一份 JSONL 貼兩次會產生重複題目，目前不自動去重 |
| 加權抽題的長期行為 | 待觀察 | 已避免「連續抽中同一題」，但沒有「本輪已答不再抽」機制 |
| git remote / 實際部署 Pages | 未做 | 只做了靜態可部署性檢查（相對路徑、無 build、hash 路由、`.nojekyll`） |

### 目前頁面上的佔位（如實）

- 設定頁：`data-placeholder="settings-maintenance"`（P5：Topic 合併、Scoped reset）。
- 練習頁：原本的 P3b 佔位卡已移除，改成「練習方式」說明卡（focus mode 已可用）。
- 題庫頁：已無佔位卡；P5 會加「編輯 / 合併」入口。

---

## 3. 如何重新開站驗收

```powershell
cd z:\tmp\ReviseMC
python -m http.server 8123
# 開 http://127.0.0.1:8123/index.html
```

- 直接雙擊 `index.html` 也可開，但 `file://` 下會退回記憶體模式（頁首黃色提示，重新載入資料消失）。
- 單元測試：`node --test`。
- 示範題庫：`samples/demo.jsonl`（9 題，含 1 題 short）。

---

## 4. 下一步：P5（題目維護）

建議實作順序（皆為既有檔案增量修改）：

1. **編輯題目**
   - `src/ui/views/library.js`：每列加「編輯」按鈕 → `MC.questionEditor.open(ctx, q)`。
   - 新增 `src/ui/question-editor.js`：表單改 `prompt / options / explanations / answer / tag / type`；
     驗證規則沿用 `src/core/parser.js` 的邏輯（可把該段驗證抽成 `parser.validateQuestion`）。
   - 儲存時 **保留 `appear` / `correct`**；提供「同時重設完成度」勾選 → `mastery.resetProgress(q)`。
   - 改 `tag` 時用 `util.normKey` 重新比對 topic（找不到就落到該 lecture 的 `no tag`）。
2. **手動合併 Topic**（設定頁 `settings-maintenance` 佔位改成真面板）
   - 選來源 topic + 目標 topic（同 course）；把所有 `question.topicId === source.id` 的題目改指目標，
     `topicLectureId` / `topicName` 一併更新，再刪除來源 topic。
   - `src/core/db.js` 需要一個批次寫入 `saveQuestions(list)`（內部用 `putMany('questions', ...)`）＋ `deleteTopic`（已存在）。
3. **Scoped reset**
   - 依 Lecture 或 Topic 選範圍 → 對範圍內題目套 `mastery.resetProgress` → 批次寫回。
   - UI 可重用練習頁的 Lecture/Topic 勾選樣式（`.scope-lecture` / `.scope-topic`）。

完成後：`git commit -m "P5: question editor, topic merge and scoped reset"`，
並更新 `phase.md` 狀態表與此檔的「未完成」清單。

---

## 5. 檔案地圖（給下一個 session）

```
index.html                 版面與 script 載入順序（util → grouping → mastery → scheduler → db → parser → importer → dom → router → import-flow → practice → views → app）
assets/css/app.css         全部樣式（token 在 :root；focus mode / progress 樣式在檔尾）
src/app.js                 App 狀態、course 切換、header、view 掛載、startPractice
src/core/util.js           normKey / lecture 排序 / topic id 分配 / formatPct
src/core/grouping.js       byLecture()：Lecture → Topic → 題目分組（題庫、sidebar、進度頁共用）
src/core/mastery.js        狀態機 / 權重 / summarize / resetProgress
src/core/scheduler.js      N/A 隊列 + 加權抽題 + describe()
src/core/db.js             IndexedDB v1（courses/topics/questions/quarantine）+ 記憶體 fallback
src/core/parser.js         JSONL 逐行解析（quarantine、alias、topic merge）
src/core/importer.js       解析 → 單一 transaction 寫入
src/ui/dom.js              h() / placeholderPanel() / statCard() / toast() / modal()
src/ui/router.js           hash 路由
src/ui/import-flow.js      匯入 modal + 結果報告
src/ui/practice.js         focus mode（session、sidebar、MC / Short 答題、完成頁、commitAnswer）
src/ui/views/{quiz,library,progress,settings}.js
tests/*.test.js            node:test 單元測試
samples/demo.jsonl         示範題庫
```

---

## 6. 誠實聲明

- P0–P4 的「可用功能」都是實際跑過 UI 驗證的；P5–P7 與文件仍完全沒有程式碼。
- 尚未做真實使用者的長時間測試（例如 500 題以上的匯入效能、IndexedDB 配額壓力）。
- 尚未設定 git remote，因此 GitHub Pages 仍未實際部署過。
- P4 的進度頁只用手上 2 題的小資料集驗證，大題庫下的表格長度與效能未實測。

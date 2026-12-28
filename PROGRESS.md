# PROGRESS — 進度記錄

- 記錄時間：2026-12-28
- 目前狀態：**Phase 5 已完成並提交；Phase 6 尚未開始**
- 站台狀態：可運行、無 console error（P5 驗收時以瀏覽器實測通過）
- 分支：`master`（**仍未設定 git remote**，未推上 GitHub）

---

## 1. 已完成並提交的 phase

| Phase | 內容 | Commit |
| --- | --- | --- |
| — | repo bootstrap + `.gitignore` + `phase.md` 計劃 | `7e50d63` |
| P0 | 靜態 SPA 骨架：header / tabs / hash router / 佔位卡 / toast / modal | `580dcb2` |
| P1 | IndexedDB v1（4 stores）+ 記憶體 fallback + Course CRUD + 儲存資訊 | `306716f` |
| P2 | JSONL 逐行解析（alias / header / topic 分配 / quarantine）+ 匯入流程 + 題庫列表 | `48f4d26` |
| P3a | mastery 狀態機 + scheduler（N/A 隊列 / 加權抽題）+ 範圍選擇器 + 23 單元測試 | `859129c` |
| P3b | Focus mode：隱藏頂部 bar、左側 sidebar、MC 紅綠回饋 + 逐項解釋 + 統計寫回 | `31e79dc` |
| — | 暫停記錄（PROGRESS / 遠期文件目標） | `dd15aac` |
| P4 | Short 題 O/X 自評（共用寫回邏輯）+ 進度儀表板（分佈、Lecture/Topic 表、清單） | `348a3be` |
| — | P4 完成文件更新 | `055f439` |
| P5 | 題目編輯（保留 appear/correct）+ Topic 合併 + Scoped reset + 設定頁佔位整理 | `a83727f` |

### 實際可用功能（已手動驗證）

1. 建立 / 改名 / 刪除 Course；重新載入後資料保留（IndexedDB）。
2. 貼上或選檔匯入 JSONL：壞行進 Quarantine（附行號 + 原因），有效行照常入庫。
3. 題庫頁：Lecture → Topic → questionId 分組、搜尋、mastery 篩選、**逐題「編輯」**。
4. 設定頁：儲存後端 / 用量 / 持久化、隔離區清單與清除、**Topic 合併**、**Scoped reset**。
5. 練習頁：Lecture / Topic / 單題勾選範圍，顯示範圍摘要。
6. Focus mode：sidebar（離開 / Lecture 進度 / 點擊展開 tag）、MC 紅綠 + 逐項解釋、Short 自評 O/X。
7. 進度頁：整體統計、mastery 六級分佈、Lecture / Topic 表格、待加強 / 未作答清單。
8. 維護能力：
   - 編輯題目可改 `prompt/options/explanations/answer/tag/type`；`appear/correct` 保留，
     勾「同時重設完成度」才清 `streak/hasEverCorrect/mastery`。
   - 改 tag 會用 `normKey` 重新歸類（`lectureTopicId` > 唯一 topic 名 > 該 lecture 的 `no tag`，必要時自動建立）。
   - 合併 Topic：題目改歸目標、來源 topic 刪除（單次批次寫入）。
   - Scoped reset：全部 / Lecture / Topic 三種範圍，保留 `appear/correct`。

### 測試狀態

- `node --test` → **23 tests passed**（parser 9、mastery 8、scheduler 6）。
- 每個 phase 都做過瀏覽器實測；P5 實測：編輯 prompt/tag → 題目從 5a 移到 5b、合併 Topic → 只剩 5b 且 3 題、
  作答一題後 Scoped reset → mastery 由 50% 變 0% 但 correct/appear 仍為 1/1、進度頁平均 0% / 正確率 100%。
  console 全程無訊息、無紅色 banner。

---

## 2. 未完成 / 待驗證

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| P6 匯出 JSONL / JSON bundle、quota、多分頁 | **未開始** | 目前沒有備份出口；資料只能留在瀏覽器 |
| P7 主題切換（neon + Claude / Gemini 深 / Gemini 淺 / Swiss） | 未開始 | 只有 neon 深色；token 在 `:root` 但未拆主題檔 |
| 使用說明 + 題目導入格式文件（含 ChatGPT prompt） | 未開始 | 已列入 `phase.md` §5 遠期目標 |
| 大題庫效能 | 未驗證 | 只測過 2–9 題；500+ 題的匯入與列表渲染速度未知 |
| 匯入重複題 | 未處理 | 同一份 JSONL 貼兩次會產生重複題目 |
| 編輯器缺少「刪除題目」 | 未實作 | P5 計劃未包含；如需要可在 P6 一併加 |
| 編輯器只允許 4–5 選項 | 設計限制 | 與 parser/spec 一致；非 MC 的選項數無法調整 |
| 加權抽題的長期行為 | 待觀察 | 已避免「連續抽中同一題」 |
| git remote / 實際部署 Pages | 未做 | 只做了靜態可部署性檢查（相對路徑、無 build、hash 路由、`.nojekyll`） |

### 目前頁面上的佔位（如實）

- 設定頁：`data-placeholder="settings-backup"`（P6：備份 / 匯出 / 匯入）。
- 設定頁：`data-placeholder="settings-theme"`（P7：主題切換）。
- 其他頁面已無「未實作」佔位（練習頁改為「練習方式」說明卡）。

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

## 4. 下一步：P6（匯出、匯入與韌性）

建議落點：

1. **新增 `src/core/exporter.js`**（純函式，可加測試）
   - `toJsonl(topics, questions)`：每個 lecture 先輸出一行 header（topics 依 `lectureTopicId` 排序），
     再接該 lecture 的題目行；`tag` 用 `lectureTopicId`；short 題輸出 `type/keys/rubric`。
   - `toBundle(course, topics, questions)`：`{ schema: 1, exportedAt, course, topics, questions }`。
   - `parseBundle(json)`：版本檢查 + 基本欄位驗證，回傳 `{ courseName, topics, questions }`。
2. **新增 `src/ui/backup.js`**：設定頁 `settings-backup` 佔位改成真面板
   - 「下載題庫 JSONL」「下載 JSON bundle」用 `Blob` + `URL.createObjectURL` 觸發下載。
   - 「匯入 bundle」用 `<input type="file">` → 建新 course（名稱加「（還原）」）→ 重新配 `questionId`
     （沿用 `MC.importer.maxQuestionSeq` 的邏輯）→ `MC.db.writeImport`。
3. **韌性**
   - 所有寫入路徑包一層錯誤提示；`QuotaExceededError` 時顯示 banner 並提示立即匯出備份。
   - `navigator.storage.estimate()` 超過 80% 時在設定頁顯示警告。
   - `BroadcastChannel('reviseMC')`：寫入後通知其他分頁重新載入（或顯示「資料已更新，請重新整理」）。
4. 完成後 `git commit -m "P6: export/import bundle and storage resilience"`，更新 `phase.md` / `PROGRESS.md`。

---

## 5. 檔案地圖（給下一個 session）

```
index.html                 版面與 script 載入順序（util → grouping → mastery → scheduler → db → parser → importer → dom → router → import-flow → practice → question-editor → views → app）
assets/css/app.css         全部樣式（token 在 :root；focus mode / progress / editor 樣式在檔尾）
src/app.js                 App 狀態、course 切換、header、view 掛載、startPractice
src/core/util.js           normKey / lecture 排序 / topic id 分配 / formatPct
src/core/grouping.js       byLecture()：Lecture → Topic → 題目分組
src/core/mastery.js        狀態機 / 權重 / summarize / resetProgress
src/core/scheduler.js      N/A 隊列 + 加權抽題 + describe()
src/core/db.js             IndexedDB v1（4 stores）+ 記憶體 fallback + saveQuestions
src/core/parser.js         JSONL 逐行解析（quarantine、alias、topic merge）
src/core/importer.js       解析 → 單一 transaction 寫入
src/ui/dom.js              h() / placeholderPanel() / statCard() / toast() / modal()
src/ui/router.js           hash 路由
src/ui/import-flow.js      匯入 modal + 結果報告
src/ui/practice.js         focus mode（session、sidebar、MC / Short、commitAnswer）
src/ui/question-editor.js  題目編輯 modal（tag 重新歸類、可選重設完成度）
src/ui/views/{quiz,library,progress,settings}.js
tests/*.test.js            node:test 單元測試
samples/demo.jsonl         示範題庫
```

---

## 6. 誠實聲明

- P0–P5 的「可用功能」都是實際跑過 UI 驗證的；P6–P7 與文件仍沒有程式碼。
- 尚未做真實使用者的長時間測試（例如 500 題以上的匯入效能、IndexedDB 配額壓力）。
- 尚未設定 git remote，因此 GitHub Pages 仍未實際部署過。
- 編輯器目前不能刪除題目、也不能改題目的 lecture（只能透過 tag 間接移動）；這些不在 P5 驗收範圍內。
- 「合併 Topic」不會重建 `topic.id` 字串，只改題目指向；舊 id 的 topic 會被刪除，因此不會留下孤兒題目，
  但若同時開兩個分頁操作，可能出現短暫不一致（多分頁同步留到 P6）。

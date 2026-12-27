# PROGRESS — 進度記錄（暫停點）

- 記錄時間：2026-12-27（深夜暫停）
- 目前狀態：**Phase 3b 已完成並提交；Phase 4 尚未開始**
- 站台狀態：可運行、無 console error（最後一次瀏覽器實測於 P3b 驗收時完成）
- 分支：`master`（尚未設定 git remote，未推上 GitHub）

---

## 1. 已完成並提交的 phase

| Phase | 內容 | Commit |
| --- | --- | --- |
| — | repo bootstrap + `.gitignore` + `phase.md` 計劃 | `7e50d63 chore: bootstrap repo with phase plan` |
| P0 | 靜態 SPA 骨架：header / tabs / hash router / 佔位卡 / toast / modal | `580dcb2 P0: scaffold static SPA shell ...` |
| P1 | IndexedDB v1（4 stores）+ 記憶體 fallback + Course CRUD + 設定頁儲存資訊 | `306716f P1: IndexedDB layer, course management ...` |
| P2 | JSONL 逐行解析（alias / header / topic 分配 / quarantine）+ 匯入流程 + 報告 + 題庫列表 | `48f4d26 P2: JSONL parser with quarantine ...` |
| P3a | mastery 狀態機 + scheduler（N/A 隊列 / 加權抽題）+ 練習範圍選擇器 + 23 個單元測試 | `859129c P3a: mastery state machine, scheduler ...` |
| P3b | Focus mode 練習：隱藏頂部 bar、左側 sidebar（離開 / Lecture 進度 / tag 展開）、MC 紅綠回饋 + 逐項解釋 + 統計寫回 | `31e79dc P3b: focus-mode MC runner ...` |

### 實際可用功能（已手動驗證）

1. 建立 / 改名 / 刪除 Course；重新載入後資料保留（IndexedDB）。
2. 貼上或選檔匯入 JSONL：壞行進 Quarantine（附行號 + 原因），有效行照常入庫；
   同一 header 重貼不會重複分配 topic id；questionId 連續遞增。
3. 題庫頁：依 Lecture → Topic → questionId 分組，可搜尋、可依 mastery 篩選。
4. 設定頁：儲存後端、用量估算、持久化狀態、隔離區清單與清除。
5. 練習頁：Lecture / Topic / 單題勾選範圍，顯示「已選 / 未作答 / 加權池 / 已封存」。
6. 開始練習 → focus mode：頂部 bar 消失，左側 sidebar（離開、Lecture 進度、點擊展開 tag 進度，
   每次收合／重開 sidebar 都回到全收合），右側答題卡；點選項即時紅綠 + 逐項解釋；
   作答寫回 `appear/correct/streak/hasEverCorrect/mastery`；「下一題」依 N/A 隊列 → 加權抽題。

### 測試狀態

- `node --test` → **23 tests passed**（parser 9、mastery 8、scheduler 6）。
- 每個 phase 都做過一次瀏覽器實測（建立課程、匯入、範圍勾選、focus mode、離開回到 dashboard），
  當時 console 乾淨、無紅色錯誤 banner。

---

## 2. 未完成 / 待驗證

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| P4 Short 題自評 + 進度儀表板 | **未開始** | 現在 Short 題只顯示「P4 開放」與「跳過」按鈕，**不計分** |
| P5 編輯題目 / 合併 Topic / Scoped reset | 未開始 | 題庫頁仍是唯讀 |
| P6 匯出 JSONL / JSON bundle、quota 處理、多分頁 | 未開始 | 目前沒有備份出口 |
| P7 主題切換（neon + Claude / Gemini 深 / Gemini 淺 / Swiss） | 未開始 | 目前只有一套 neon 深色主題；CSS token 已集中在 `:root`，但未抽成可切換檔案 |
| 使用說明書 + 題目導入格式文件（含 ChatGPT prompt） | 未開始 | 已寫入 `phase.md` §5 遠期目標 |
| 加權抽題的長期行為 | 待觀察 | 已避免「連續抽中同一題」，但沒有「本輪已答不再抽」的機制 |
| 匯入重複題 | 未處理 | 同一份 JSONL 貼兩次會產生重複題目，目前不自動去重 |
| git remote | 未設定 | 要上 GitHub Pages 需先 `git remote add` 再 push |

### 目前頁面上的佔位（如實）

- 練習頁：`data-placeholder="quiz-runner"` 說明答題介面以 focus mode 呈現（P3b 已實作，佔位卡仍留著，
  可在 P4 收尾時移除或改成「已可用」提示）。
- 設定頁：`settings-maintenance`（P5）。
- 題庫頁：已改為真實列表，`library-edit` 佔位已在 P2 移除。

---

## 3. 如何重新開站驗收

```powershell
cd z:\tmp\ReviseMC
python -m http.server 8123
# 開 http://127.0.0.1:8123/index.html
```

- 直接雙擊 `index.html` 也可開，但 `file://` 下會退回記憶體模式（頁首有黃色提示，重新載入資料消失）。
- 單元測試：`node --test`。
- 示範題庫：`samples/demo.jsonl`（9 題，含 1 題 short）。

---

## 4. 明天從哪裡接（建議順序）

1. **先驗收 P3b**（5 分鐘）：建立 course → 匯入 `samples/demo.jsonl` → 選範圍 → 開始練習 →
   確認 sidebar 收合行為、答題回饋、離開後統計有更新。
2. **做 P4**（下一個 phase）：
   - `src/ui/practice.js`：Short 題卡改為自評 O / X，按下後呼叫 `MC.mastery.applyAnswer(q, true/false)`
     並 `MC.db.saveQuestion`，與 MC 共用同一套寫回邏輯（可把 choose() 內的寫回抽成 `commitAnswer(q, isCorrect)`）。
   - `src/ui/views/progress.js`：用 `MC.mastery.summarize` + `MC.group.byLecture` 畫
     Lecture / Topic 進度條、mastery 分佈、accuracy、待加強清單。
   - 完成後 `git commit -m "P4: short self-grade and progress dashboard"`。
3. 之後 P5 → P6 → P7（P7 優先度最低），最後補 `phase.md` §5 的文件。

---

## 5. 檔案地圖（給下一個 session）

```
index.html                 版面與 script 載入順序（util → grouping → mastery → scheduler → db → parser → importer → dom → router → import-flow → practice → views → app）
assets/css/app.css         全部樣式（token 在 :root；focus mode 在檔尾）
src/app.js                 App 狀態、course 切換、header、view 掛載、startPractice
src/core/util.js           normKey / lecture 排序 / topic id 分配 / formatPct
src/core/grouping.js       byLecture()：Lecture → Topic → 題目分組（題庫與 sidebar 共用）
src/core/mastery.js        狀態機 / 權重 / summarize / resetProgress
src/core/scheduler.js      N/A 隊列 + 加權抽題 + describe()
src/core/db.js             IndexedDB v1（courses/topics/questions/quarantine）+ 記憶體 fallback
src/core/parser.js         JSONL 逐行解析（quarantine、alias、topic merge）
src/core/importer.js       解析 → 單一 transaction 寫入
src/ui/dom.js              h() / placeholderPanel() / statCard() / toast() / modal()
src/ui/router.js           hash 路由
src/ui/import-flow.js      匯入 modal + 結果報告
src/ui/practice.js         focus mode（session、sidebar、MC 答題、完成頁）
src/ui/views/{quiz,library,progress,settings}.js
tests/*.test.js            node:test 單元測試
samples/demo.jsonl         示範題庫
```

---

## 6. 誠實聲明

- P0–P3b 的「可用功能」清單是實際跑過 UI 驗證的；P4–P7 完全沒有程式碼，只是計劃。
- 尚未做真實使用者的長時間測試（例如 500 題以上的匯入效能、IndexedDB 配額壓力）。
- 尚未設定 git remote，因此 GitHub Pages 仍未實際部署過（只做了靜態可部署性檢查：相對路徑、無 build、hash 路由）。

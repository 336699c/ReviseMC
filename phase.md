# ReviseMC — Incremental Phase Plan

本檔案係專案的**交付契約**。規則只有一條：

> 每個 phase 結束時，`index.html` 必須可以直接打開、**零 console error**、
> 所有未完成功能以佔位卡片（`data-placeholder` + phase 標籤）預留，不出現死連結或白畫面。

- 最後更新：2026-12-28
- 目前進度：**P0–P7 全部完成並提交**；剩下文件（使用說明）待補（詳見狀態表與 `PROGRESS.md`）

---

## 0. 專案摘要

| 項目 | 決定 |
| --- | --- |
| 形態 | 純前端 SPA，**無 build step、無 npm 執行期依賴、無後端** |
| 部署 | GitHub Pages（任何靜態檔伺服器皆可；`file://` 亦可開） |
| 技術棧 | HTML5 + CSS（CSS Variables / Grid / Flex）+ Vanilla JS |
| JS 載入方式 | **classic script + UMD-lite 包裝**：同一份檔案瀏覽器可載入、Node 可 `require()` 做單元測試 |
| 持久化 | IndexedDB（DB `reviseMC` v1，4 個 store：`courses` / `topics` / `questions` / `quarantine`）；不支援時自動退回記憶體模式並於頁首顯示 banner |
| 目錄 | `index.html`、`assets/css/app.css`、`src/core/*`（純邏輯，可測試）、`src/ui/*`（畫面）、`tests/*`（Node 單元測試） |

### 為何不用 ES Modules
`file://` 直接雙擊打開時 ES Modules 會被 CORS 封鎖。classic script 即開即用，UMD-lite 包裝保留了 Node 測試能力，代價只是每檔多 4 行外殼。

### 資料契約（不隨 phase 改變）

- `topics`：`{ id: courseId|lecture|normKey, courseId, lecture, lectureTopicId: "5a", normKey, displayName }`
  - `normKey` = 只保留 `[a-zA-Z0-9]` 後轉小寫；`displayName` 取該 key **首次出現**的原字串。
  - `lectureTopicId` 依 lecture 內順序分配 `5a, 5b, 5c...`；重新貼上時同 `normKey` **沿用原 id**。
- `questions`：`{ uid, courseId, questionId: "q_0001", lecture, topicId, topicLectureId, type, prompt, options[], explanations[], answer, rubric, keys, appear, correct, streak, hasEverCorrect, mastery }`
- `mastery` 由計數器**派生**（寫入時同步存一份，方便排序與統計）：
  | mastery | 條件 | 權重 |
  | --- | --- | --- |
  | `NA` | `appear === 0` | 不進加權池 |
  | `0` | `appear > 0` 且 `hasEverCorrect === false` | 1.0 |
  | `0.33` | 曾答對、最近答錯（`streak === 0`） | 0.66 |
  | `0.5` | `correct === 1` 且 `streak === 1` | 0.5 |
  | `0.66` | `correct >= 2` 且 `streak === 1` | 0.33 |
  | `1.0` | `streak >= 2` | 0（封存） |

---

## 1. Phase 總覽

| Phase | 主題 | 一句話交付 | 狀態 |
| --- | --- | --- | --- |
| **P0** | 骨架與導航 | 可運行外殼：版面、hash router、四個 view 空狀態 | ✅ 完成 |
| **P1** | 持久化與課程 | IndexedDB 存取層 + Course 建立/切換/刪除 | ✅ 完成 |
| **P2** | JSONL 匯入 | 逐行容錯解析、Topic 分配、Quarantine 報告 | ✅ 完成 |
| **P3a** | 抽題引擎 | 範圍選擇 + N/A 隊列 + 加權抽題 + 狀態機（純邏輯） | ✅ 完成 |
| **P3b** | MC 測驗 | 答題畫面、紅綠回饋、逐項解釋、統計寫回 + focus mode | ✅ 完成 |
| **P4** | Short 題與儀表板 | 自評 O/X、Topic 進度、mastery 分佈 | ✅ 完成 |
| **P5** | 題目維護 | 編輯題目、手動合併 Topic、範圍重置 | ✅ 完成 |
| **P6** | 匯出與韌性 | JSONL/JSON bundle 匯出匯入、quota 處理、收尾 | ✅ 完成 |
| **P7** | 主題切換（最終、優先度最低） | CSS tokens 化 + 5 套主題（neon / Claude / Gemini 深 / Gemini 淺 / Swiss）+ 記住偏好 | ✅ 完成 |

---

## P0 — 骨架與導航

**目標**：先立好外殼，之後所有功能都掛在同一套 layout 上，避免每個 phase 重畫版面。

**交付**
- `index.html`：header（品牌 / course 切換器）、tab nav、`<main id="view-root">`、footer、modal root、toast root。
- `assets/css/app.css`：設計 token（色票、間距、字級、圓角、陰影）+ 卡片 / 按鈕 / 表單 / badge 樣式；響應式（<=720px 收窄）。
- `src/ui/router.js`：`#/quiz`、`#/library`、`#/progress`、`#/settings`，未知 hash 自動 fallback 到 quiz。
- `src/ui/dom.js`：`h()` 建 DOM、`placeholderPanel()` 佔位卡、`toast()`、`modal()`。
- 四個 view 的空狀態（Quiz / Library / Progress / Settings）。

**佔位項**：全部功能面板（匯入、抽題、統計、設定）。

**驗收**
1. 雙擊 `index.html`：版面完整，console 無 error。
2. 四個 tab 可切換、active 樣式正確、重新載入後停在原 hash。
3. 每個未完成區塊有 `data-placeholder` 屬性與可見的 phase 標籤。

---

## P1 — 持久化與課程管理

**目標**：建立資料層與 Course 生命週期，之後所有資料都在 course 命名空間下隔離。

**交付**
- `src/core/db.js`：IDB v1 schema（4 stores + `courseId` index、`[courseId+questionId]` 複合 index）、Promise 化 transaction wrapper、`onupgradeneeded` 集中升級、`versionchange` 提示重載。
- 記憶體 fallback backend（**同一組 API**），不支援 IDB 時自動啟用並顯示 banner。
- `src/core/util.js`：`normKey`、lecture / lectureTopicId 排序、`nextTopicId`、`nextQuestionId`、`escapeHtml`。
- Course CRUD：建立、改名、刪除（連帶清除該 course 的 topics / questions / quarantine）、切換（記憶最後選擇）。
- Settings view：課程管理表、儲存後端資訊、`navigator.storage.estimate()`、要求持久化按鈕。

**佔位項**：匯入流程、抽題、統計圖表。

**驗收**
1. 建立 / 改名 / 刪除 course，reload 後狀態正確（記憶體模式需提示「不會持久」）。
2. 刪除 course 後，DevTools → IndexedDB 內該 course 的 topics / questions / quarantine 一併消失。
3. 無 course 時各 view 顯示「先建立課程」引導，不出錯。
4. Settings 顯示後端類型與用量估算。

---

## P2 — JSONL 匯入與題庫入庫

**目標**：把 LLM 產生的 JSONL 安全地變成題庫；壞行不能拖死整份檔案。

**交付**
- `src/core/parser.js`（純函式，可測試）：
  - 逐行 `JSON.parse`，任何失敗 → quarantine（附行號與原因），其餘照常。
  - header：`{type:"header", lecture, topics[]}` → 正規化、去重、按 lecture 分配 `5a/5b...`；與既有 topic 重疊時**沿用原 id**。
  - 題目列：alias 映射（`q/question/prompt`、`options/opts/choices`、`explanations/opt_explanations/rationales`、`answer/ans/correct_index`、`tag/topic/lecture_id`）。
  - tag 解析：命中 `lectureTopicId` → 直接歸屬；否則 `normKey` 比對，**恰好 1 個**才歸屬；0 或多於 1 → 歸入該 lecture 的 `no tag` topic。
  - 驗證：MC 需 4–5 個選項、`explanations` 等長、`answer` 在範圍內；Short 需 `prompt`。
- `src/core/importer.js`：解析結果 → 單一 `readwrite` transaction 批次寫入（先分類 Valid / Quarantine 再落盤）。
- UI：Paste Modal（貼上 / 選檔）、匯入報告（成功數 / 隔離數 / topic 變更）、Quarantine 清單（可清除）。
- **題庫瀏覽**：按 Lecture → Topic → questionId 分組的唯讀列表，支援關鍵字搜尋與 mastery 篩選（用來驗證匯入結果）。
- `samples/demo.jsonl`：可直接貼入的示範題庫。

**佔位項**：抽題流程仍為佔位。

**驗收**
1. 貼入「3 條正常 + 2 條壞行」→ 顯示 3 成功 / 2 隔離，壞行有行號與原因。
2. 同一 header 貼兩次 → topic id 不變、不重複建立。
3. 題目 id 連續遞增且 course 內不重複。
4. 重新整理後題庫仍在。

---

## P3a — 抽題引擎（純邏輯）

**目標**：把 spec §5.2 的抽題規則寫成可測試的純函式。

**交付**
- `src/core/scheduler.js`：`buildQueue`（N/A 依 lecture → lectureTopicId → questionId 排序）、`buildWeightedPool`、`pickWeighted`（roulette wheel）、`nextQuestion`。
- `src/core/mastery.js`：`computeMastery`、`applyAnswer`、`resetProgress`、`summarize`。
- Scope 選擇器 UI（Lecture → Topic → 個別題目勾選）+ 範圍摘要。
- `tests/`：mastery 狀態轉換表（含 spec 全部例子）、排隊順序、加權池排除 `1.0` 與 `NA`。

**驗收**
1. scope 內有 `NA` 時必定先出，且順序確定。
2. `NA` 清空後只抽 `mastery < 1.0`，權重符合表。
3. scope 外題目（含錯題）永不抽取。

---

## P3b — MC 測驗流程（含 Focus Mode）

**目標**：可真正做題並把結果寫回；練習時進入專注模式。

**交付**
- **Focus mode**：開始練習後隱藏頂部 header bar（品牌 / course 切換 / tabs 全部不顯示），畫面只保留左側 sidebar + 主區答題卡；按「離開」回 dashboard（恢復一般版面）。
- **左側 Sidebar**：頂部「離開」按鈕；列出每個 Lecture 的進度（完成數 / 總數 + 百分比）。點擊某個 Lecture 才展開該 Lecture 下各 Tag 的進度。
  - 預設**全部收合**；每次關閉 sidebar 再打開，所有 Lecture 必須回到收合狀態（不記憶展開狀態）。
  - sidebar 可收合／展開（窄螢幕時覆蓋式 drawer）。
- **答題卡位置**：在 focus mode 主區（右側），**不沿用** P3a 範圍選擇器下方的位置。
- 題目卡：選項按鈕、點擊後紅/綠標示 + 展開逐項解釋與正確答案解釋。
- 寫回：`applyAnswer` → 更新 `appear/correct/streak/hasEverCorrect/mastery`，單筆 `put`。
- Session 摘要：本輪答題數、答對率、剩餘 `NA` / 加權池大小、結束或繼續。

**佔位項**：Short 題（顯示「Phase 4」標籤）、錯題本。

**驗收**
1. 開始練習後頂部 bar 消失、只剩 sidebar + 答題卡；「離開」可回 dashboard。
2. 每個 Lecture 預設收合；展開 A 後關閉 sidebar 再開，A 亦已收合。
3. 答錯 → `mastery` 由 `NA` 變 `0`；連答對 2 次 → `1.0` 且不再被抽中。
4. 解釋與正確答案能同時看到；同一題第二次點擊不重複計分。
5. reload 後統計保留。

---

## P4 — Short 題與進度儀表板

**目標**：補齊 Short 題自評，並讓使用者看到整體進度。

**狀態**：✅ 完成（commit 見 `git log`，訊息 `P4: ...`）

**交付**
- Short 題卡：顯示 `keys` / `rubric`，使用者自判 O / X → 套用同一狀態機（與 MC 共用 `commitAnswer`）。
- Progress view：每 Lecture / Topic 的 `completedCount / totalCount`、平均 mastery、accuracy、mastery 分佈條（`NA/0/0.33/0.5/0.66/1.0`）。
- 未作答 / 待加強 / 已封存 三個清單（唯讀，可點開看題）。

**實作備註**
- 進度口徑寫在儀表板上：平均完成度＝全部題目 mastery 平均（N/A 視作 0）；已掌握＝100%；正確率＝correct / appear。
- 「待加強」「未作答」各顯示最多 8 題（按 lecture → topic → questionId 排序）；完整清單仍可在題庫頁用篩選查看。
- Short 題自評後與 MC 一樣寫回 `appear / correct / streak / hasEverCorrect / mastery`，因此同一題連兩次 O 才封存。

**驗收**
1. Short 題自評 O/X 後統計與 MC 一致。
2. 進度數字與題目實際計數一致（0 題時顯示空狀態）。

---

## P5 — 題目維護

**目標**：讓使用者修正 LLM 產生的題目與分類。

**狀態**：✅ 完成

**交付**
- 編輯題目 modal（題庫頁每列「編輯」）：改 `prompt/options/explanations/answer/tag/type`，**保留 `appear` 與 `correct`**，勾選「同時重設完成度」才清 `mastery/streak/hasEverCorrect`。
- 手動合併 Topic（設定頁）：來源 Topic → 目標 Topic，題目重新歸屬、來源 topic 刪除。
- Scoped Reset（設定頁）：按「全部 / Lecture / Topic」清除完成度（保留 `appear/correct`）。

**實作備註**
- 編輯器可切換 MC ↔ Short；MC 限制 4–5 個選項、radio 指定正確答案、每項各自解釋。
- 改 tag 時以 `normKey` 重新比對：`lectureTopicId` 直接命中 > 唯一 topic 名命中 > 其餘落到該 lecture 的 `no tag`（不存在則自動建立）。
- 合併與重設都走單次 `putMany` 批次寫入（`MC.db.saveQuestions`），完成後重新載入 course 資料再重繪。
- 設定頁新增 P6（備份/匯出）與 P7（主題切換）佔位卡；兩者已在 P6 / P7 換成真實面板。

**驗收**
1. 編輯後 `appear/correct` 不變；勾選重設後 `mastery` 回到 `0`。
2. 合併後題目 `topicId` 全部指向目標、來源 topic 消失。
3. 重置只影響所選範圍。

---

## P6 — 匯出、匯入與韌性

**目標**：資料可带走、可備份，極端情況不白畫面。

**狀態**：✅ 完成

**交付**
- `src/core/exporter.js`（純函式，可測試）
  - `toJsonl()`：每 lecture 一行 header + 題目行，可再貼回「匯入 JSONL」。
  - `toBundle()`：題庫 + `appear/correct/streak/hasEverCorrect` + topic 定義。
  - `parseBundle()`：schema / 欄位驗證，`mastery` 由計數器重算。
  - `toImportRecords()`：以新 `courseId` 重建 topic / question id，`questionId` 重編避免撞號。
- `src/ui/backup.js`：設定頁「備份與匯出」面板（下載 JSONL / bundle、上傳 bundle 還原成新課程）。
- 韌性：
  - `QuotaExceededError` 會顯示 banner，提示先匯出備份再刪課程。
  - 設定頁用量 ≥ 80% 時顯示「剩餘空間偏低，建議先下載備份」。
  - `BroadcastChannel('reviseMC')`：其他分頁有結構性變更時，本頁顯示「請按 F5 重新載入」banner；
    逐題作答不會觸發（避免洗版）。
- 單元測試：`tests/exporter.test.js`（格式 / roundtrip / 錯誤 / 匯入 record）與
  `tests/db-memory.test.js`（記憶體 backend 的寫入、刪除連帶清除、change listener 時機）。
  測試總數 31。

**實作備註**
- JSONL 不含完成度；bundle 才有。這是刻意的分工，避免「重新匯入題庫」意外覆蓋進度（實際上是 append，不會覆蓋）。
- bundle 匯入一律建立新課程（名稱加「（還原）」），不做就地覆蓋，最安全。
- 尚未做「下載後自動上傳」的端到端點擊測試；bundle 轉換與寫入路徑由 Node 測試覆蓋。

**驗收**
1. 匯出 → 清空 → 匯入，題目數與統計一致。
2. 模擬 IDB 失敗時仍可操作（記憶體模式）並能匯出。

---

## P7 — 主題切換（最終）

**目標**：同一份功能、同一組 DOM，換 CSS token 就能切五種視覺；偏好要記住。

**狀態**：✅ 完成

**交付**
- `assets/css/themes.css`：以 `html[data-theme="..."]` 覆寫 token。
  - `neon`（預設，定義在 `app.css` 的 `:root`）
  - `claude`：暖白 #FAF9F5、#D97757 強調、襯線標題、無陰影、行高 1.72
  - `gemini-dark`：Material 3 深色、#4285F4→#9B72CB→#D96570 漸層只用在重點、22px 圓角、pill 按鈕
  - `gemini-light`：明亮版 Gemini
  - `swiss`：Helvetica、黑 + #DA291C、零圓角零陰影、大寫小標
- `app.css` token 化：header / sidebar / input / hover / modal / toast / track / tint / ok / bad / warn
  的軟色與邊線全部走 `var(--*)`；新增 `--font-ui` / `--font-display` / `--line-height` / `--btn-primary` 等。
- `src/ui/theme.js`：`MC.theme`（THEMES / current / set / init），偏好存 `localStorage['reviseMC.theme']`；
  `index.html` 的 head 先套用一次避免閃爍。
- 設定頁「主題」面板：5 張卡片（色票 + 名稱 + 說明 + 「目前」徽章），點擊即時切換。
- 追加需求：**匯入頁「複製 LLM 出題 Prompt」按鈕**
  - Prompt 原文在 `src/core/llm-prompt.js`，與 `docs/import-format.md` §6 一致。
  - 點擊 → `navigator.clipboard.writeText`（失敗退回 `execCommand`）→ toast「已複製出題 Prompt，貼給 LLM 即可」；
    兩者都失敗才開「手動複製出題 Prompt」modal（textarea 已全選）。
  - 不做任何跳轉。
- 文件：`docs/import-format.md`（格式、alias、驗證 / 隔離對照、完整 prompt、範例、FAQ）。

**實作備註**
- 主題差異全部靠 token；只有 swiss / gemini 的圓角與 swiss 的大寫小標用少量
  `html[data-theme="..."] .component` 覆寫，不影響其他主題。
- `llm-prompt.js` 以 `?v=20261228` 載入：舊版在載入時取用 `MC.dom` 會報錯，
  版本查詢參數可強制重新抓取，避免使用者被舊快取卡住。
- 全站只用系統字體堆疊，不加外部字體請求，確保離線與 GitHub Pages 正常。

**驗收**
1. 五套主題皆可切換，重新載入後仍記得（localStorage）。
2. 切換不影響資料與任何功能。
3. console 無錯誤；Prompt 按鈕能複製（或提供手動複製）。

### P7.1 後續修訂（使用者驗收後）

**出題約定變更**
- 除非使用者另外指定：題目一律用**英文**出題；MC 預設 **5 個選項**（4 個仍可匯入）。
- 同步更新 `src/core/llm-prompt.js` 與 `docs/import-format.md`（§3、§6、FAQ）。

**JSONL 容錯（`src/core/parser.js`）**
- 快路徑：逐行 `JSON.parse`，行號準確、效能好。
- 失敗時從該行做「尊重字串」的括號掃描（`scanFrom`）：字串內的 `{` / `}` 不會被誤判，
  可跨行、可拆同一行多個物件。
- 自動處理：字串內真正的換行（escape 成 `\n`）、多物件黏在同一行（`}{` / `},{`）、
  markdown fence、JSON 陣列包裹、尾隨逗號。
- 未閉合的物件只隔離「起始行」，不會吞掉後面的好題目；仍無法解析者附行號與原因進隔離區。
- `summary.repaired` 計數；匯入結果多一張「自動修復」卡與提示文字。
- 新增 7 個 parser 測試，測試總數 31 → 38。
- `parser.js` 以 `?v=20261228` 載入，避免使用者被舊快取卡住。

**已知限制**
- 字串內有未 escape 的雙引號（`"q":"What is "X"?"`）仍無法自動修復，會進隔離區。

### P7.2 後續修訂（使用者驗收後）

**出題 prompt**
- 要求錯誤選項「似是而非」：在概念 / 數值 / 字面上與正確答案相近（同類演算法、同公式不同條件、
  常見混淆術語），讓沒真正掌握的人容易選錯；不得使用一眼荒謬或與題幹無關的選項。
- 同步更新 `src/core/llm-prompt.js` 與 `docs/import-format.md`（§3 註記、§6 prompt）。

**Focus mode 選項洗牌**
- 每次呈現 MC 題時以 `util.shuffleIndices` 重新洗牌「顯示順序」，只影響顯示，
  不改動存檔的 `options` / `explanations` / `answer`。
- 映射抽成純模組 `src/core/quiz-presenter.js`（`buildOrder` / `presentedOptions` /
  `answerPosition` / `isCorrect`）：選項字母（A–E）、文字、解釋、是否正確全部由同一份
  `order` 決定；「正確答案是 X」的 X 也是顯示字母。
- 洗牌後若剛好等於原順序，會做一次輪換，避免看起來沒打亂。
- 新增 `tests/util.test.js` 與 `tests/quiz-presenter.test.js`（排列、強制輪換、固定 random、
  顯示順序 ↔ 原始索引 ↔ 正確答案的映射、缺解釋），測試總數 48。

**已知限制**
- 每次重新呈現同一題都會重新洗牌，因此同一題前後兩次的選項字母不同（刻意設計）。

---

## 2. Commit 公約

| 時機 | 訊息格式 |
| --- | --- |
| 首個提交 | `chore: bootstrap repo with phase plan` |
| Phase 完成 | `P<n>: <一句話成果>`（例：`P1: IndexedDB layer and course management`） |
| Phase 半程 | `P<n>a: <已完成部分>`（例：`P3a: scheduler and mastery state machine`） |
| 修 bug | `fix: <問題>`（可附 `P<n>` 前綴） |

Commit 前自測：`node --test` 全綠（若有測試）+ 手動開頁確認 console 乾淨。

---

## 3. 驗收與自測方式

```powershell
# 建議（IndexedDB 可用）
cd z:\tmp\ReviseMC
python -m http.server 8000   # 然後開 http://localhost:8000

# 或直接雙擊 index.html（file:// 下會退回記憶體模式，功能仍可試）
```

- 單元測試：`node --test`（自動搜尋 `tests/*.test.js`，不需要 npm install）。
- 每個 phase 驗收時，先看 `phase.md` 對應的「驗收」段落，再手動走一次。

### GitHub Pages 部署（已驗證可行）
- 全站資源都是**相對路徑**（`assets/css/app.css`、`src/*.js`），可在
  `https://<user>.github.io/<repo>/` 子路徑下正常載入；無絕對路徑、無 build step、無 `fetch`。
- 路由用 hash（`#/quiz`），不需要 404 fallback 或任何伺服器 rewrite。
- 推送後：repo → Settings → Pages → Source = `Deploy from a branch` → 選 `main` / `root`（本 repo 目前分支為 `master`）。
- IndexedDB 在 Pages（https）正常；`file://` 會退回記憶體模式（頁首有提示）。
- `.nojekyll` 已加入，避免 GitHub 的 Jekyll 處理靜態檔。

---

## 4. 已知取捨

1. **classic script 而非 ES Modules**：換取 `file://` 可開與零 build；代價是依賴 `window.MC` 命名空間。
2. **mastery 存兩份**（計數器 + 派生值）：方便排序與統計，寫入時統一由 `mastery.applyAnswer` 產生，避免不一致。
3. **Topic 正規化以 course 為範圍**：同名 topic 出現在多個 lecture 時，tag 會變歧義 → 依 spec 歸入 `no tag`，而非猜測。
4. **`no tag` 是每 lecture 一個真實 topic**：可被計分、可被合併，不當作隱藏分類。

---

## 5. 遠期目標（未排入 phase 的必做文件）

> 這些不急，但成品交付前必須完成；優先度低於 P6，可與 P7 主題切換並行。

1. **使用說明書**（待補）：一份 `USAGE.md`（或 `docs/usage.md`），涵蓋
   - 如何開站（本機靜態伺服器 / GitHub Pages）、IndexedDB 與記憶體模式的差別；
   - 第一次使用流程：建立 Course → 匯入 JSONL → 選範圍 → 練習 → 看進度；
   - 完成度（mastery）六個狀態與權重的白話解釋；
   - 匯出／備份與換裝置的做法。
2. **題目導入格式文件**：✅ 已完成 → `docs/import-format.md`
   - 格式、alias 表、驗證規則、Quarantine 對照、可直接貼給 ChatGPT 的 prompt、範例與 FAQ；
   - App 內「複製 LLM 出題 Prompt」按鈕與文件 §6 同步。
3. **主題切換（P7）**：✅ 已完成，文件可再補「主題如何選擇與記憶」。

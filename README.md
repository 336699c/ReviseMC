以下係整合晒你所有澄清同邊界條件嘅完整 **User Requirement Specification**，可直接交畀 OpenCode 做 data handling、state machine 同 IndexedDB 架構（刻意唔寫 UI 美學／視覺設計，只保留功能與資料契約）。

---

# User Requirement Specification: Client-Side Concept Quiz Engine (GitHub Pages)

## 1. 系統定位與部署邊界

* **架構形態**：純前端 Single-Page Application（Vanilla HTML + CSS + JS，或單檔打包輸出），**零 Backend／零 Server**，可無痛部署於 **GitHub Pages**。
* **核心用途**：配合外部 LLM（如 ChatGPT）由 PPT/講義生成題庫，主力做 **Concept 釐清**（MC 為主、Short Question 為輔）；計數與 Long Question 留返 Past Paper。
* **持久化層**：以 **IndexedDB** 為主儲存（支援多 Course 隔離、大容量題庫與解釋文字）；僅在極端不支援 IndexedDB 時退回記憶體／提示匯出備份，**唔依賴 `localStorage` 5MB 上限**。

---

## 2. 資料模型與多 Course 隔離

* **Course 隔離**：每個 Course 擁有獨立命名空間（`courseId`），題目、Topic Mapper、作答紀錄互不干擾。
* **Question ID 唯一性**：`question-id` **同一 Course 內不可重複**；**不同 Course 之間可重複**。由前端／匯入器自動分配（例如 `q_0001` 或遞增序號），唔依賴 LLM 自訂 ID。
* **每題必存統計欄位**：
* `appear`（整數，預設 `0`）：總作答／出現次數。
* `correct`（整數，預設 `0`）：答啱次數。
* `accuracy`（顯示用指標，唔入抽題權重）：`appear === 0 ? null : correct / appear`。
* `streak`（整數，預設 `0`）：連續答啱次數。
* `hasEverCorrect`（boolean，預設 `false`）：歷史上是否曾答啱至少 1 次。
* `mastery`（enum / 數值）：`NA` | `0` | `0.33` | `0.5` | `0.66` | `1.0`。



---

## 3. JSONL 輸入格式、Alias 與容錯解析

採用 **逐行解析（Line-by-Line）**，禁止整份 JSON 原子失敗；任何壞行寫入 **Quarantine（隔離區）** 並附行號與錯誤原因，其餘有效行照常入庫。

### 3.1 Header 行（Lecture Mapper）

```jsonl
{"type":"header","lecture":"5","topics":["ABC","DEF","Banker Algorithm","Page Fault"]}

```

* **Topic 正規化（Key 生成）**：擷取 `[a-zA-Z0-9]` 並拼接轉小寫（例如 `"TCP Congestion"` → `"tcpcongestion"`）。
* **顯示名稱**：保留該正規化 Key **首次出現**嘅原裝字串（例如 `"TCP Congestion"`）。
* **Header 內去重**：若同一份 `topics` 陣列出現多個相同正規化 Key（如 `["TCP Congestion","TCPCongestion","tcpCongestion","tcp 你好嗎 Congestion"]`），只保留第一個有效項目，其餘忽略。
* **ID 自動分配**：按 Lecture 自動分配 `5a`, `5b`, `5c`...。

### 3.2 題目行（支援 Alias）

建議標準欄位（同時支援合理 Alias 映射）：

* `tag`（alias: `topic`, `lecture_id`）：可填 `lecture-id`（如 `"5a"`）或 `lecture tag`（如 `"Banker Algorithm"`）。
* `q`（alias: `question`, `prompt`）：題目內容。
* `options`（alias: `opts`, `choices`）：4 或 5 個選項陣列。
* `explanations`（alias: `opt_explanations`, `rationales`）：與 `options` 等長（4 或 5 個）嘅逐項解釋陣列。
* `answer`（alias: `ans`, `correct_index`）：整數 `0..4`（MC 模式）。
* 可選 `type`（`"mc"` | `"short"`，預設 `"mc"`）；若為 `"short"`，可帶 `rubric` / `keys` 供自評對照。

### 3.3 Tag 匹配與 Fallback 規則

1. 若 `tag` 命中已註冊之 `lecture-id`（如 `"5a"`），直接歸入該 Topic。
2. 否則用同一套 `[a-zA-Z0-9]` 正規化比對 `topics`：
* **恰好 1 個匹配** → 歸入該 Topic。
* **0 個匹配 或 多於 1 個匹配** → 一律歸入 `no tag`（自動分配至該 Lecture 的預設 Topic）。



---

## 4. Lecture 合併與題目編輯規則

* **Paste 新 Lecture 時自動 Merge**：
* 同一 `lecture` 下，若新 `topics` 與既有 Topic 正規化 Key 重疊，**沿用原有 `lecture-topic-id`**（例：原 `[A,B,C]`、新 `[B,D,F]` → `B` 維持 `5b`，`D`/`F` 順延分配新 ID）。


* **手動 Merge Topics（Settings）**：
* 提供 Settings 介面讓用戶手動將來源 Topic 合併至目標 Topic，並重新歸屬相關題目。


* **修改題目（Edit Modal / Page）**：
* **必須保留** `correct` 與 `appear`。
* 提供勾選選項：**是否重設完成度（`mastery` / `streak` / `hasEverCorrect`）**。



---

## 5. 完成度狀態機、抽題權重與 Userflow

### 5.1 單題完成度狀態機

| 狀態 | 條件 / 語義 | 抽題權重（Weight） | 備註 |
| --- | --- | --- | --- |
| `N/A` | `appear === 0`（未答過） | **不入加權池**（走順序優先） | 顯示為 `N/A` |
| `0` (`0%`) | `appear > 0` 且 `hasEverCorrect === false` | `1.0` | 例：`XX` |
| `0.33` (`33%`) | 曾答啱，但最近一次答錯且 `streak === 0` | `0.66` | 例：`OX`, `OXX`, `XXOX`, `XXOXOX` |
| `0.5` (`50%`) | 歷史累計答啱 1 次，且最近一次為 `O` | `0.5` | 例：`O`, `XO`, `XXXXXXXO` |
| `0.66` (`66%`) | 歷史累計答啱 `>= 2`，但 `streak === 1` | `0.33` | 例：`OXXO`, `XXOXO`, `XXOXOXO` |
| `1.0` (`100%`) | `streak >= 2`（必然 `correct >= 2`） | `0.0`（封存，不再抽） | 例：`OO`, `OXOO`, `XOO`, `OXOXOO`, `XXXXXXXOO`, `OXXOXXOO` |

* **作答轉換**：
* 答啱（MC 選中 `answer`；Short 用戶自評 Pass）：`appear += 1`, `correct += 1`, `streak += 1`, `hasEverCorrect = true`。
* 答錯（MC 選錯；Short 用戶自評 Fail）：`appear += 1`, `streak = 0`（`correct` 與 `hasEverCorrect` 不變）。


* **Topic 進度計算**：按該 Topic 下題目之 `mastery`（`N/A` 視作 `0` 參與平均，或同時顯示 `completedCount / totalCount` 與平均 `%`；需在 spec 中明確標示計算口徑）。

### 5.2 嚴格 Userflow

1. **選 Course / 開啟 Paste Modal**：貼入 JSONL → 逐行驗證 → 顯示入庫數與 Quarantine 錯誤清單 → 順序 Append 入庫。
2. **選範圍（Scope）**：可勾選特定 Lecture、Topic 或個別題目組合。範圍外題目（包括範圍外錯題）**絕不抽取**。
3. **N/A 優先閘門（Deterministic Queue）**：
* 只要目前 Scope 內存在任何 `appear === 0`（`N/A`）題目，**唔做加權隨機**。
* 嚴格按 **最小 `lecture` → 最小 `lecture-topic-id` → 最小 `question-id`** 順序出題。
* 若中途新增題目或擴大 Scope 引入新 `N/A`，立即優先清晒新 `N/A`。


4. **加權隨機抽題**：
* 當 Scope 內已無 `N/A` 題時，收集所有 `mastery < 1.0` 的題目，以各自 `weight` 做 weighted random sampling（類似 softmax/roulette wheel）；`1.0` 題目不參與。


5. **作答與回饋**：
* MC：點擊選項即時標示紅/綠，並展開該選項對應解釋及正確答案解釋。
* Short：先顯示題目與參考要點，由用戶自判 `O` / `X`。


6. **局部清除狀態（Scoped Reset）**：
* 支援按 Tag 或按 Lecture 清除完成度（重設 `mastery`、`streak`、`hasEverCorrect` 為初始未完成態），**但保留 `correct` 與 `appear`**。


7. **匯出／匯入**：
* 支援按 Course 匯出與匯入（JSONL 題庫格式及含作答紀錄的 JSON Bundle）。



---

## 6. IndexedDB 設計與 Headless / GitHub Pages 用法

### 6.1 為什麼用 IndexedDB（配合 Headless / Static SPA）

* GitHub Pages 只有靜態檔案，冇 server；IndexedDB 係瀏覽器原生非同步儲存，容量遠大於 `localStorage`，適合存大量題目＋每題 4–5 份 `explanations` 同作答歷史。
* **Headless 含義**：唔需要 SSR 或後端 API；所有 persistence、parser、scheduler、validator 都寫成純 JS module（方便做單元測試或 CLI/Node 模擬跑 parser，瀏覽器端直接掛載）。

### 6.2 建議 Schema（4 個 Object Stores）

* `courses`（`keyPath: "courseId"`）：課程中繼資料、建立時間。
* `topics`（`keyPath: "id"`, indexes: `courseId`, `[courseId+lecture+normKey]`）：Mapper、顯示名稱、merge 對應。
* `questions`（`keyPath: "uid"`, indexes: `courseId`, `[courseId+questionId]`, `topicId`）：題目本體、選項、解釋、統計與 `mastery`。
* `quarantine`（`keyPath: "id"`, indexes: `courseId`）：匯入時被隔離嘅壞行與原因。

### 6.3 實作要點與防雷

1. **封裝 Promise/Async 層**：用 `idb` 風格輕量 wrapper 統一 `tx.oncomplete` / `onerror`，避免 callback hell。
2. **版本升級（`onupgradeneeded`）**：首次建庫或改 index 時集中處理，切勿喺每次開頁硬改 version。
3. **原子批次寫入**：匯入 JSONL 時先在記憶體完成逐行分類（Valid vs Quarantine），再於單一 `readwrite` transaction 批次 `put`，減少 I/O 抖動。
4. **Quota / Private Mode 處理**：捕捉 `QuotaExceededError` 或開啟失敗時，彈出明確提示並提供一鍵下載 JSON/JSONL 備份；同時支援 `navigator.storage?.persist()` 降低瀏覽器清理風險。
5. **跨分頁安全**：同一個 GitHub Pages 網域開兩個 tab 時，監聽 `versionchange` 提示重新載入，避免 schema lock 卡死。
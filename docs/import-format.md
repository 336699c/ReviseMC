# 題目導入格式（JSONL）與 LLM 出題 Prompt

這份文件說明 ReviseMC 的題庫格式、驗證規則，以及可直接貼給 LLM 的出題 prompt。
App 內「匯入 JSONL」對話框的「複製 LLM 出題 Prompt」按鈕，複製的就是本文件下方 §6 的 prompt
（程式碼位於 `src/core/llm-prompt.js`，兩者需保持同步）。

約定：**除非使用者另外指定，題目一律用英文出題，MC 預設 5 個選項。**

---

## 1. 一句話總結

一行一個 JSON 物件；每個 lecture 先來一行 `header`，後面接題目行。
壞行不會中斷匯入，只會被隔離（Quarantine）並顯示行號與原因。

---

## 2. header 行

```json
{"type":"header","lecture":"5","topics":["Deadlock","Banker Algorithm"]}
```

| 欄位 | 必填 | 說明 |
| --- | --- | --- |
| `type` | 是 | 固定 `"header"` |
| `lecture` | 是 | 章節編號或名稱（會轉成字串） |
| `topics` | 是 | 主題名稱陣列；也接受以 `,` / `;` 分隔的字串 |

- 系統會依 `topics` 順序自動分配 lecture-id：`5a`、`5b`、`5c`…
- 同一 lecture 重貼 header 時，**同名 topic 沿用原 id**，新 topic 才順延（例：原 `[A,B,C]`、新 `[B,D,F]` → `B=5b`、`D=5d`、`F=5e`）。
- 名稱比對會做正規化（去空白、標點、大小寫）：
  `TCP Congestion`、`TCPCongestion`、`tcp 你好嗎 Congestion` 都會被視為同一個 topic。

---

## 3. MC 題（單選）

```json
{"tag":"5a","q":"Which of the following is NOT a necessary condition for deadlock?","options":["Mutual exclusion","Hold and wait","No preemption","Paging","Circular wait"],"explanations":["Necessary condition","Necessary condition","Necessary condition","Paging is memory management, not a deadlock condition","Necessary condition"],"answer":3}
```

| 欄位 | 必填 | 規則 |
| --- | --- | --- |
| `tag` | 建議 | lecture-id（`5a`）或完整 topic 名稱；無法對應時歸入該 lecture 的 `no tag` |
| `q` | 是 | 題目文字（也接受 `question` / `prompt` / `stem`） |
| `options` | 是 | 長度必須是 **5**（預設）或 4 的字串陣列（也接受 `opts` / `choices`） |
| `explanations` | 是 | 必須與 `options` **等長**；每一項解釋該選項（也接受 `opt_explanations` / `rationales`） |
| `answer` | 是 | 0 起始索引，必須落在 `0..options.length-1`（也接受 `ans` / `correct_index`） |
| `type` | 否 | 省略即為 `mc` |

> 出題 prompt 預設要求 **5 個選項**；4 個選項的題目仍可匯入（例如 `samples/demo.jsonl`）。
> 錯誤選項要「似是而非」——與正確答案相近、容易混淆，而不是一眼可刪的荒謬選項。

---

## 4. Short 題（自評簡答）

```json
{"tag":"5a","q":"請說明 Banker's algorithm 如何避免 deadlock？","type":"short","keys":["安全序列","資源請求檢查"],"rubric":"需提到安全序列與 request 檢查"}
```

| 欄位 | 必填 | 說明 |
| --- | --- | --- |
| `type` | 是 | 固定 `"short"` |
| `q` | 是 | 題目文字 |
| `keys` | 建議 | 參考要點陣列（也接受以換行 / `;` 分隔的字串） |
| `rubric` | 否 | 自評時的一句話評分依據 |

Short 題作答時由使用者自評 `O`（答對）/ `X`（答錯），與 MC 共用同一套完成度狀態機。

---

## 5. 驗證與隔離（Quarantine）

| 情況 | 結果 |
| --- | --- |
| 空行、`#` 或 `//` 開頭 | 略過，不算錯誤 |
| 不是合法 JSON | 隔離，原因「無效 JSON：…」 |
| 該行是陣列 / 字串 | 隔離，原因「每行必須是 JSON 物件」 |
| header 缺 `lecture` | 隔離 |
| MC 選項不是 4 或 5 個 | 隔離，原因含實際數量 |
| `explanations` 長度 ≠ `options` | 隔離 |
| `answer` 非整數或越界 | 隔離 |
| 缺 `q` | 隔離 |

隔離紀錄會保存行號、原因與原始內容，可在「設定 → 匯入隔離區」查看或清除。
有效行照常入庫；**不會因為一行壞掉就整份失敗**。

### 自動修復（LLM 格式壞掉時）

匯入器會盡量救回格式壞掉的內容；修好的題目照常入庫，匯入結果會顯示「自動修復 N」。
實作在 `src/core/parser.js`：先逐行 `JSON.parse`，失敗時從該行做「尊重字串」的括號掃描，
因此字串裡的 `{` / `}` 不會被誤判。

| 症狀 | 處理 |
| --- | --- |
| 字串內含真正的換行（忘了寫 `\n`） | 跨行讀完整個物件，再把字串內換行 escape |
| 多個物件黏在同一行（`}{`、`},{`） | 以括號配對切出每個物件 |
| 用 ```json fence 包住 | 自動剝除 fence 標記行 |
| 用 JSON 陣列包住所有題目 | 陣列內的物件逐個取出 |
| 題目文字裡有 `{` / `}` | 字串內的括號會被忽略 |
| 尾隨逗號（`,}` / `,]`） | 自動移除 |
| 前面多一句「Here are the questions:」 | 該行進隔離區，其餘題目照常匯入 |

仍會失敗：字串內有未 escape 的雙引號（例如 `"q":"What is "X"?"`）、缺少 `}`、內容被截斷。
這些會進隔離區並附行號與原因。

---

## 6. 可直接貼給 LLM 的 prompt

> 建議做法：貼上 prompt → 在最後的 `<<<…>>>` 位置貼入講義內容 → 送出 →
> 把輸出的每一行貼回 App 的「匯入 JSONL」（或存成 `.jsonl` 檔再選檔匯入）。

```text
你是協助我準備考試的出題助手。請把我提供的講義 / PPT / 筆記轉成可直接匯入 ReviseMC 的 JSONL 題庫。

【輸出格式 — 必須完全遵守】
1. 只輸出 JSONL：一行一個 JSON 物件，不要 markdown code fence、不要編號、不要任何說明文字。
2. 每個 lecture 先輸出一行 header，再接該 lecture 的題目行。
3. 欄位名稱必須完全一致，不要自創欄位。

【header 行】
{"type":"header","lecture":"5","topics":["Deadlock","Banker Algorithm"]}
- lecture：章節編號或名稱（字串）。
- topics：該章節的主題清單，2–6 個為宜，之後題目的 tag 會用到。

【MC 題（單選，預設 5 個選項）】
{"tag":"5a","q":"Which of the following is NOT a necessary condition for deadlock?","options":["Mutual exclusion","Hold and wait","No preemption","Paging","Circular wait"],"explanations":["Necessary condition","Necessary condition","Necessary condition","Paging is memory management, not a deadlock condition","Necessary condition"],"answer":3}
- options 必須剛好 5 個（除非我明確指定 4 個），且互不重複。
- explanations 必須與 options 等長；每一項都要說明「為什麼對 / 為什麼錯」，不要只寫「錯」。
- answer 是 0 起始的索引（0 = 第一個選項）。

【Short 題（自評簡答）】
{"tag":"5a","q":"Explain how Banker's algorithm avoids deadlock.","type":"short","keys":["safe sequence","resource request check"],"rubric":"Must mention safe sequence and request checking"}
- keys：作答時必須涵蓋的要點，2–5 個。
- rubric：給自己評分的依據，一句話。

【tag 規則】
- tag 必須是 header 定義的 lecture-id（如 5a、5b），或完全等於某個 topic 名稱。
- 不確定就填空字串 ""；系統會歸到該 lecture 的 no tag，不要亂猜。

【出題品質】
- 一題只考一個概念；題幹要能獨立讀懂，不要出現「上圖」「如下」這種沒有圖就讀不懂的敘述。
- 錯誤選項必須「似是而非」：在概念、數值或字面上與正確答案相近（例如同類演算法、同一個公式但條件不同、常見混淆的術語），讓只讀過但沒真正掌握的人容易選錯；不要用一眼荒謬或與題幹無關的選項。
- 不要用「以上皆是 / 以上皆非」這類選項。
- 除非我另外指定，題目一律用英文（English）出題；專有名詞保留原文。
- 每個 topic 至少 2 題，份量依內容決定，不要重複同一題。

【輸出前自檢（逐項確認後才輸出）】
1. 每一行都是合法 JSON（可用 JSON.parse 驗證）。
2. 沒有 markdown code fence、沒有解釋文字、沒有編號。
3. 每個 MC 題的 options 是 5 個（或我指定的 4 個）、explanations 與 options 等長、answer 在範圍內。
4. 每個 tag 都能對應 header 的 lecture-id 或 topic 名稱（不確定就用 ""）。
5. 每個 lecture 都有 header，且 header 出現在該 lecture 題目之前。

【輸入】
以下是我要轉成題庫的內容：
<<<在這裡貼上講義 / PPT 內容>>>
```

---

## 7. 完整範例

`samples/demo.jsonl` 是一份可直接匯入的示範檔（兩個 lecture、9 題，含 1 題 short）：

```text
{"type":"header","lecture":"5","topics":["Deadlock","Banker Algorithm"]}
{"tag":"5a","q":"Deadlock 的四個必要條件不包括下列哪一項？","options":["Mutual exclusion","Hold and wait","No preemption","Paging"],"explanations":["必要條件之一","必要條件之一","必要條件之一","Paging 是記憶體管理技術"],"answer":3}
…
{"type":"header","lecture":"6","topics":["Scheduling","Round Robin"]}
{"tag":"6a","q":"Short 題：請說明 Round Robin 如何避免 starvation。","type":"short","keys":["每個 process 都有機會輪到","time quantum 上限"],"rubric":"需提到輪流執行與 quantum 上限"}
```

---

## 8. 常見問題

- **可以只貼題目、不貼 header 嗎？** 可以，但該 lecture 不會有主題清單，`tag` 只能靠 lecture-id 比對；
  建議至少貼一次 header。
- **LLM 的輸出完全沒有換行（所有題目黏在一起）怎麼辦？** 直接貼上即可；匯入器會用括號配對自動拆開。
- **題目字串裡有 `{` 或 `}` 會不會被切壞？** 不會，掃描器會跳過字串內容。
- **字串裡有沒 escape 的雙引號怎麼辦？** 這仍無法自動修復，會進隔離區，請叫 LLM 重出該題。
- **同一份 JSONL 貼兩次會怎樣？** 會變成重複題目（系統不做自動去重）。
- **要備份完成度怎麼辦？** 用「設定 → 備份與匯出 → 下載 JSON bundle」，它包含 `appear/correct/streak`。
  JSONL 只還原題庫，不含進度。

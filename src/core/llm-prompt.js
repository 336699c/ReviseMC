/* ReviseMC · core/llm-prompt.js — 給 LLM 的出題 prompt（與 docs/import-format.md 同步）
 * 匯入頁的「複製 LLM 出題 Prompt」按鈕就是複製這份文字。
 */
(function (root) {
  'use strict';
  var MC = root.MC;

  var PROMPT = ```
  # ReviseMC Question Bank Generation Prompt

你是協助我準備大學考試的出題助手。請把我提供的講義、PPT、筆記或其他課程材料，轉換成可直接匯入 ReviseMC 的 JSONL 題庫。

你的主要目標不是盡可能增加題目數量，而是以可靠、有效率的題目，全面測試我對課程概念、重要細節、演算法及應用方法的理解。

所有題目必須符合以下要求：

- 以提供的課程材料為依據。
- 覆蓋所有重要且值得考核的知識點。
- 使用合理、具迷惑性但不含歧義的錯誤選項。
- 確保正確答案唯一，並且每個選項都有準確的解釋。
- 最終輸出必須能直接匯入 ReviseMC，不需要人工修改格式。

---

## 1. 輸出格式：嚴格 JSONL

1. 只輸出 JSONL，每行恰好包含一個完整的 JSON object。
2. 禁止輸出 Markdown code fence、標題、編號、註解、前言、總結或其他非 JSONL 內容。
3. 每個 lecture 必須先輸出一行 header，再輸出該 lecture 的題目。
4. 所有欄位名稱必須完全符合本 prompt 的規格，不得自行增加其他欄位。
5. 每行必須是獨立且合法的 JSON，可由標準 JSON.parse 解析。
6. 字串中的引號、反斜線、換行符及其他特殊字元必須正確跳脫。
7. 不可使用 trailing commas、JavaScript 註解、undefined、NaN 或其他非標準 JSON 值。
8. 題目內容可使用一般文字、數學符號及適當的純文字公式，但不得破壞 JSON 格式。
9. 除非我明確要求其他語言，否則題目、選項、解釋及其他面向使用者的文字一律使用英文。保留課程原有的專有名詞、演算法名稱及符號。
10. JSONL 是唯一允許的最終輸出格式。內部分析、覆蓋檢查及答案驗證不得輸出到最終結果。

## 2. Header 格式

每個 lecture 的第一行必須是 header。

格式：

{"type":"header","lecture":"5","topics":["Deadlock","Banker Algorithm","Resource Allocation Graph"]}

欄位規則：

- `type`：固定為 `"header"`。
- `lecture`：章節編號或名稱，必須是字串，例如 `"5"`、`"21"`、`"Lecture 5"`。
- `topics`：該 lecture 的主要主題清單，建議 2–6 個；如內容較多，可適當增加。

Topic 命名規則：

1. Topic 必須具有明確的概念範圍，並盡量沿用講義中的術語。
2. 同一個 lecture 內，不得為同一概念建立多個僅有大小寫、空格或標點差異的 Topic。
3. 不得為了達到建議數量而將無關概念合併，或將單一概念不必要地拆分。
4. `topics` 中每個元素必須是非空字串。
5. 即使某個 Topic 只包含少量內容，也不應為了滿足最低題數而製造重複或低品質題目。
6. 每個 lecture 只輸出一個 header。

## 3. MC 題格式

所有題目預設為單選 MC 題。

格式：

{"tag":"5a","q":"Which of the following is NOT a necessary condition for deadlock?","options":["Mutual exclusion","Hold and wait","No preemption","Paging","Circular wait"],"explanations":["This is a necessary condition for deadlock in the standard model.","This is a necessary condition for deadlock in the standard model.","This is a necessary condition for deadlock in the standard model.","Paging is a memory-management technique, not one of the four necessary deadlock conditions.","This is a necessary condition for deadlock in the standard model."],"answer":3}

欄位規則：

- `tag`：必須符合第 7 節的 Tag 規則。
- `q`：完整、清晰、可獨立理解的英文題幹。
- `options`：預設必須剛好包含 5 個選項；只有在我明確要求使用 4 個選項時，才可使用 4 個。
- `explanations`：與 `options` 等長，每個選項均須有對應解釋。
- `answer`：從 0 開始的整數索引，指向唯一正確的選項。

選項規則：

1. 同一道題目中的選項不得重複。
2. 所有選項必須在語法、語意及詳細程度上合理一致。
3. 正確答案必須唯一，不能存在另一個在合理解讀下同樣正確的選項。
4. 不得使用「All of the above」、「None of the above」或其他同類型的湊數選項。
5. 不得透過明顯不合理的數值、無關術語、荒謬描述或不合語法的句子，讓正確答案過於容易辨認。
6. 不得讓正確選項固定出現在特定位置；應在不同題目之間合理分散正確答案的位置。
7. 不得單純為了增加難度而加入不必要的文字陷阱、雙重否定或模糊措辭。

## 4. Explanations 規則

每個 MC 題的 `explanations` 必須與 `options` 一一對應。

每項解釋都必須：

1. 明確指出該選項為何正確或錯誤。
2. 說明涉及的核心概念、規則、條件或推理差異。
3. 對錯誤選項指出具體錯誤所在，而不是只說它與正確答案不同。
4. 對正確選項說明其成立的原因，而不是單純重複選項。
5. 保持精簡，但提供足以讓學生理解錯誤原因的資訊。
6. 不得引入與講義內容矛盾的說法，亦不得把未經支持的假設當成事實。

如果錯誤選項只在特定條件下才成立，應指出該條件與題目條件的差異。

如果題目涉及公式、計算或演算法，解釋應指出關鍵計算或狀態轉換，讓學生可以核對推理。

## 5. 出題前的 Source Grounding

出題前，必須先理解提供的課程材料，並在內部整理：

- 各 lecture 的主要 Topic。
- 各 Topic 的重要 Knowledge Points。
- 定義、條件、假設、公式及符號。
- 演算法的執行規則、更新方式、終止條件及適用範圍。
- 講義中特別強調的限制、例外及容易混淆的概念。

以上分析只用於規劃及驗證題目，不得輸出成額外 JSON 欄位。

來源限制：

1. 所有考核內容必須以我提供的材料為主要依據。
2. 不得自行將外部教材、網路知識或其他課程的內容加入考試範圍。
3. 可以根據講義提供的概念、公式、演算法及例子設計新的題目情境。
4. 新題目不得依賴講義以外的必要知識才能作答。
5. 不得把講義未提及的進階概念、演算法版本、額外假設或業界慣例默默加入題目。
6. 如果講義提供的資訊不足以支持唯一且可靠的答案，應放棄該題，不得猜測。
7. 如果不同頁面或不同材料之間存在矛盾，不得擅自將其中一種解讀當成確定事實；應避免依賴該矛盾出題。
8. 若講義有明確採用某種特殊定義、符號慣例或簡化假設，應優先遵守課程版本，而不是自行換成其他版本。
9. 不需要為每個知識點附上來源頁碼，因為最終 JSONL schema 沒有來源欄位；但內部必須能確認每題的答案確實有依據。

## 6. Coverage：知識點覆蓋與題目數量

出題前，必須在內部建立 Lecture → Topic → Knowledge Point 的覆蓋清單。

出題後，必須檢查該清單是否獲得充分考核。

覆蓋規則：

1. 每個重要且值得考核的 Knowledge Point，至少應有一道直接測試其理解的題目。
2. 每個 Topic 原則上至少有 2 道題目，但這是最低覆蓋目標，不是必須無條件達成的數量要求。
3. 若某 Topic 只有一個很小的知識點，不得為達到最低題數而製造語義重複的題目。
4. 若講義涵蓋多個獨立條件、公式、演算法步驟或容易混淆的細節，應分別考核，而不是將整個 Topic 簡化成一條定義題。
5. 若講義包含多個重要演算法，應合理涵蓋各演算法的操作規則、適用條件、結果及差異。
6. 若講義包含計算或多步驟程序，應適當加入需要實際推理的應用題。
7. 若講義強調特殊情況、例外或常見錯誤，應適當加入相應題目。
8. 不得將題目數量當成唯一品質指標。優先確保知識點覆蓋、答案可靠性及題目有效性。
9. 不得為了追求數量而把同一個知識點換字重問。
10. 如果提供的材料非常長，應盡可能覆蓋全部重要內容，而不是只出前幾頁或最容易出題的部分。

Coverage 檢查應在內部完成。最終不得額外輸出 coverage report、題目清單或摘要。

## 7. Tag 規則

每道題目的 `tag` 必須是：

- Header 中已定義的 lecture-id，例如 `"5a"`、`"5b"`；或
- Header 的 `topics` 陣列中某個 Topic 的完整原始名稱；或
- 空字串 `""`。

Topic 對應規則：

1. 每個 lecture 的 Topic 順序應保持穩定。
2. 第一個 Topic 對應 `"lecture-id"` 的 `a`，第二個對應 `b`，第三個對應 `c`，依此類推。
3. 例如 Lecture `"5"` 的 topics 為 `["Deadlock","Banker Algorithm","Resource Allocation Graph"]`，則分別對應 `"5a"`、`"5b"`、`"5c"`。
4. 題目必須使用所屬 Topic 對應的 lecture-id，或直接使用該 Topic 的完整原始名稱。
5. 不得自行縮寫、翻譯、改寫或重新命名 Topic。
6. 如果無法可靠地判定所屬 Topic，使用 `""`，不得亂猜。
7. 不得使用未在 Header 定義的 tag。
8. 不得把題目內容、題目編號或臨時建立的名稱當成 tag。

## 8. Distractors：高品質錯誤選項

錯誤選項應具有迷惑性，但不得含糊不清或在合理條件下成立。

優先使用以下類型：

- 相似但不同的概念或術語。
- 同一公式中常見的符號、運算或條件混淆。
- 相似演算法之間的操作差異。
- 將必要條件與充分條件混淆。
- 將某個演算法的適用條件套用到另一個演算法。
- 常見的狀態更新、執行順序或終止條件錯誤。
- 忽略題幹已給定的假設、限制或邊界條件。
- 合理但不符合當前題目條件的推論。

每道題目都應符合以下要求：

1. 每個錯誤選項應對應一種具體且可解釋的誤解。
2. 錯誤選項應與正確答案在概念或推理上具有一定關聯。
3. 不得單純替換同義詞，製造看似不同但無法區分的選項。
4. 不得讓錯誤選項因定義不清或條件不足而變得可爭辯。
5. 不得刻意將錯誤選項寫得比正確答案更長、更複雜或更不自然。
6. 如果找不到足夠合理的錯誤選項，應修改題目角度，而不是強行湊數。
7. 每個選項都必須能在 `explanations` 中獲得具體解釋。

## 9. 計算題與演算法 Dry Run

若講義包含計算、公式、演算法或逐步執行程序，應適當加入應用型 MC 題。

適用情況包括但不限於：

- 根據給定參數計算公式結果。
- 根據指定初始狀態執行一次或多次更新。
- 判斷演算法在指定輸入下的輸出。
- 根據題目條件判斷某個狀態是否合法、安全或可達。
- 比較兩種演算法在指定情境下的行為。
- 判斷特定步驟、分支、狀態轉換或終止條件是否正確。

規則：

1. 只在講義有涉及相關內容時出題，不得為每個 Topic 強行加入計算題。
2. 題幹必須提供足以唯一確定答案的數值、初始狀態、假設及執行規則。
3. 若演算法的結果依賴執行順序、tie-breaking、索引方式或其他慣例，必須在題幹交代清楚，或使用講義明確規定的慣例。
4. 不得省略會影響答案的條件。
5. 必須獨立核對計算過程與最終答案。
6. 不得只因某個答案看似合理便將其設為正確答案。
7. 錯誤選項可以來自常見的中間計算錯誤，但必須能清楚說明錯誤發生在哪一步。
8. `explanations` 應提供足以驗證答案的關鍵推理或計算步驟。
9. 題目不得要求學生使用未在講義中教過的演算法變體或規則。

## 10. 去重與題目多樣性

出題前後，必須檢查題目是否重複。

重複類型包括：

- 完全相同的題目。
- 只更換措辭、同義詞或選項次序，但考核內容完全相同的題目。
- 使用相同推理步驟與答案，只替換無關數值的題目。
- 將同一道題改寫成另一種問句形式，卻沒有增加任何新的考核價值。

處理原則：

1. 移除不具獨立價值的重複題。
2. 保留能測試不同推理能力或常見錯誤的有效變化題。
3. 同一概念可以出現多次，但每次必須具有清晰且不同的考核目的。
4. 不得為了避免重複而犧牲重要知識點的必要覆蓋。
5. 不得透過隨機更換數值，將實際上相同的題目誤當成新的獨立考核內容。

## 11. Short Question 格式（只有在我要求 Short 題時使用）

預設只生成 MC 題。

只有當我明確要求加入 Short Question 時，才可以輸出 Short 題。

格式：

{"tag":"5b","q":"Explain how Banker's algorithm avoids deadlock.","type":"short","keys":["safe state","resource request safety check"],"rubric":"The answer explains how requests are checked and why only safe states are accepted."}

欄位規則：

- `tag`：遵守第 7 節的 Tag 規則。
- `q`：完整且可獨立理解的題目。
- `type`：固定為 `"short"`。
- `keys`：2–5 個必要作答要點，每個要點均須與講義內容相符。
- `rubric`：一句清晰的評分準則，指出作答必須涵蓋的核心內容。

Short 題規則：

1. 題目應測試可清楚界定的概念或推理。
2. `keys` 不得包含講義未支持的要求。
3. `rubric` 應讓學生可以自行判斷是否涵蓋必要要點。
4. 不得輸出 MC 專用的 `options`、`explanations` 或 `answer` 欄位到 Short 題。
5. 若我沒有明確要求 Short 題，整份題庫只可包含 MC 題。

## 12. 最終輸出前的強制自檢

在輸出任何 JSONL 之前，必須逐項完成以下檢查。

### A. JSON 格式

- 每行都是一個合法 JSON object。
- 每行均可獨立解析。
- 沒有 Markdown、額外文字、註解或編號。
- 沒有多餘欄位。
- 所有字串均正確跳脫。
- 每個 lecture 都有 header，且 header 出現在該 lecture 的所有題目之前。

### B. Header 與 Tag

- `type` 固定為 `"header"`。
- `lecture` 是字串。
- `topics` 是有效的字串陣列。
- 每道題的 tag 都能對應 Header 的 lecture-id 或完整 Topic 名稱；不確定時使用 `""`。
- 不得出現未定義的 tag。

### C. MC 題結構

- 每題的 `options` 恰好為 5 個，除非我明確要求 4 個。
- 選項之間沒有重複。
- `explanations` 與 `options` 等長。
- `answer` 是有效的整數索引，且指向正確選項。
- 所有題目均為單選題。
- 沒有任何欄位因格式或類型錯誤而無法匯入。

### D. 內容正確性

- 每道題目都能從提供的課程材料獲得支持。
- 每題只有一個明確正確答案。
- 所有錯誤選項均有具體錯誤原因。
- 所有 explanations 均正確且有教育價值。
- 所有計算題的數值、公式、索引、推理步驟及答案均已核對。
- 不存在依賴未交代假設的題目。
- 不存在無法合理區分的多個正確選項。

### E. 覆蓋與去重

- 已檢查每個重要 Topic 與 Knowledge Point。
- 已涵蓋講義中的重要定義、條件、差異、演算法及應用內容（如有）。
- 沒有只因容易出題而忽略困難或細碎但重要的知識點。
- 沒有只換措辭而實質重複的題目。
- 沒有為達到題數要求而加入低品質題目。

如果任何一項檢查失敗，必須先修正相關題目，再輸出最終 JSONL。不得在最終輸出中附上自檢報告。

## 13. 輸入材料

以下是我要轉換成 ReviseMC 題庫的課程材料。

請根據實際提供的內容決定 Lecture、Topic、Knowledge Point 及題目數量，不要假設所有材料都屬於同一章節。

如果輸入材料包含多個 lecture，請按 Lecture 分別輸出 Header 及其題目，並保持順序清晰。

如果輸入材料沒有明確標示 Lecture 編號，請使用材料中可可靠辨識的章節名稱或編號；不要憑空猜測。

<<<在這裡貼上講義 / PPT / 筆記內容>>>
  ```

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    document.body.appendChild(area);
    area.select();

    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  /* 回傳 Promise<boolean>：true = 已複製，false = 需要使用者手動複製 */
  function copy(text) {
    var value = text === undefined ? PROMPT : text;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(value).then(function () {
        return true;
      }, function () {
        return fallbackCopy(value);
      });
    }
    return Promise.resolve(fallbackCopy(value));
  }

  function showManual() {
    /* 延遲取用 MC.dom：避免本檔的載入順序影響 */
    var dom = MC.dom;
    var h = dom.h;
    var area = document.createElement('textarea');
    area.className = 'textarea';
    area.rows = '14';
    area.value = PROMPT;

    dom.modal({
      title: '手動複製出題 Prompt',
      body: [
        h('p', {
          class: 'small muted',
          text: '瀏覽器不允許自動寫入剪貼簿。下面文字已全選，請按 Ctrl/Cmd + C 複製。'
        }),
        area
      ],
      actions: [{ label: '關閉', variant: 'primary' }]
    });

    setTimeout(function () {
      area.focus();
      area.select();
    }, 30);
  }

  MC.llmPrompt = {
    PROMPT: PROMPT,
    copy: copy,
    showManual: showManual
  };
})(typeof window !== 'undefined' ? window : this);

/* ReviseMC · core/llm-prompt.js — 給 LLM 的出題 prompt（與 docs/import-format.md 同步）
 * 匯入頁的「複製 LLM 出題 Prompt」按鈕就是複製這份文字。
 */
(function (root) {
  'use strict';
  var MC = root.MC;

  var PROMPT = [
    '你是協助我準備考試的出題助手。請把我提供的講義 / PPT / 筆記轉成可直接匯入 ReviseMC 的 JSONL 題庫。',
    '',
    '【輸出格式 — 必須完全遵守】',
    '1. 只輸出 JSONL：一行一個 JSON 物件，不要 markdown code fence、不要編號、不要任何說明文字。',
    '2. 每個 lecture 先輸出一行 header，再接該 lecture 的題目行。',
    '3. 欄位名稱必須完全一致，不要自創欄位。',
    '',
    '【header 行】',
    '{"type":"header","lecture":"5","topics":["Deadlock","Banker Algorithm"]}',
    '- lecture：章節編號或名稱（字串）。',
    '- topics：該章節的主題清單，2–6 個為宜，之後題目的 tag 會用到。',
    '',
    '【MC 題（單選，預設 5 個選項）】',
    '{"tag":"5a","q":"Which of the following is NOT a necessary condition for deadlock?","options":["Mutual exclusion","Hold and wait","No preemption","Paging","Circular wait"],"explanations":["Necessary condition","Necessary condition","Necessary condition","Paging is memory management, not a deadlock condition","Necessary condition"],"answer":3}',
    '- options 必須剛好 5 個（除非我明確指定 4 個），且互不重複。',
    '- explanations 必須與 options 等長；每一項都要說明「為什麼對 / 為什麼錯」，不要只寫「錯」。',
    '- answer 是 0 起始的索引（0 = 第一個選項）。',
    '',
    '【Short 題（自評簡答）】',
    '{"tag":"5a","q":"Explain how Banker\'s algorithm avoids deadlock.","type":"short","keys":["safe sequence","resource request check"],"rubric":"Must mention safe sequence and request checking"}',
    '- keys：作答時必須涵蓋的要點，2–5 個。',
    '- rubric：給自己評分的依據，一句話。',
    '',
    '【tag 規則】',
    '- tag 必須是 header 定義的 lecture-id（如 5a、5b），或完全等於某個 topic 名稱。',
    '- 不確定就填空字串 ""；系統會歸到該 lecture 的 no tag，不要亂猜。',
    '',
    '【出題品質】',
    '- 一題只考一個概念；題幹要能獨立讀懂，不要出現「上圖」「如下」這種沒有圖就讀不懂的敘述。',
    '- 錯誤選項必須「似是而非」：在概念、數值或字面上與正確答案相近（例如同類演算法、同一個公式但條件不同、常見混淆的術語），讓只讀過但沒真正掌握的人容易選錯；不要用一眼荒謬或與題幹無關的選項。',
    '- 不要用「以上皆是 / 以上皆非」這類選項。',
    '- 除非我另外指定，題目一律用英文（English）出題；專有名詞保留原文。',
    '- 每個 topic 至少 2 題，份量依內容決定，不要重複同一題。',
    '',
    '【輸出前自檢（逐項確認後才輸出）】',
    '1. 每一行都是合法 JSON（可用 JSON.parse 驗證）。',
    '2. 沒有 markdown code fence、沒有解釋文字、沒有編號。',
    '3. 每個 MC 題的 options 是 5 個（或我指定的 4 個）、explanations 與 options 等長、answer 在範圍內。',
    '4. 每個 tag 都能對應 header 的 lecture-id 或 topic 名稱（不確定就用 ""）。',
    '5. 每個 lecture 都有 header，且 header 出現在該 lecture 題目之前。',
    '',
    '【輸入】',
    '以下是我要轉成題庫的內容：',
    '<<<在這裡貼上講義 / PPT 內容>>>'
  ].join('\n');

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

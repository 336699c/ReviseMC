/* ReviseMC · core/importer.js — 把 JSONL 解析結果寫入指定 course
 * 流程：讀既有 topics/questions → 計算下一個 questionId → 解析 → 單一 transaction 批次寫入
 */
(function (root) {
  'use strict';
  var MC = root.MC;

  function maxQuestionSeq(questions) {
    var max = 0;
    (questions || []).forEach(function (q) {
      var n = MC.util.questionSeq(q.questionId);
      if (n !== Number.MAX_SAFE_INTEGER && n > max) max = n;
    });
    return max;
  }

  function importText(courseId, text) {
    return Promise.all([
      MC.db.getTopics(courseId),
      MC.db.getQuestions(courseId)
    ]).then(function (res) {
      var parsed = MC.parser.parse(text, {
        courseId: courseId,
        existingTopics: res[0],
        startSeq: maxQuestionSeq(res[1]) + 1
      });

      if (!parsed.questions.length && !parsed.newTopics.length && !parsed.quarantine.length) {
        return { parsed: parsed, written: 0 };
      }

      return MC.db.writeImport({
        topics: parsed.newTopics,
        questions: parsed.questions,
        quarantine: parsed.quarantine
      }).then(function () {
        return { parsed: parsed, written: parsed.questions.length };
      });
    });
  }

  MC.importer = { importText: importText, maxQuestionSeq: maxQuestionSeq };
})(typeof window !== 'undefined' ? window : this);

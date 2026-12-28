/* ReviseMC · core/quiz-presenter.js — 答題呈現的純邏輯（P7.2）
 *
 *  MC 選項在顯示時會重新洗牌，但儲存的 options / explanations / answer 不變。
 *  這個模組負責「顯示順序 → 字母、文字、解釋、是否正確」的映射，
 *  讓 practice.js 只做 DOM，映射本身可用 Node 測試覆蓋。
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./util.js'));
    return;
  }
  root.MC = root.MC || {};
  root.MC.quizPresenter = factory(root.MC.util);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (util) {
  'use strict';

  function buildOrder(q, random) {
    return util.shuffleIndices((q && q.options ? q.options.length : 0), random);
  }

  function presentedOptions(q, order) {
    var options = (q && q.options) || [];
    var explanations = (q && q.explanations) || [];

    return order.map(function (original, position) {
      return {
        position: position,
        letter: String.fromCharCode(65 + position),
        original: original,
        text: options[original],
        explanation: explanations[original] ? explanations[original] : '（沒有提供解釋）',
        isCorrect: original === q.answer
      };
    });
  }

  function answerPosition(q, order) {
    return order.indexOf(q.answer);
  }

  function isCorrect(q, originalIndex) {
    return originalIndex === q.answer;
  }

  return {
    buildOrder: buildOrder,
    presentedOptions: presentedOptions,
    answerPosition: answerPosition,
    isCorrect: isCorrect
  };
});

/* ReviseMC · core/mastery.js — 完成度狀態機（純函式，spec §5.1）
 *
 *   N/A   appear === 0                     → 不進加權池
 *   0     appear > 0 且從未答對            → weight 1.0
 *   0.33  曾答對，但最近一次答錯（streak 0）→ weight 0.66
 *   0.5   correct === 1 且 streak === 1     → weight 0.5
 *   0.66  correct >= 2 且 streak === 1      → weight 0.33
 *   1.0   streak >= 2                       → weight 0（封存）
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = factory(); return; }
  root.MC = root.MC || {};
  root.MC.mastery = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var WEIGHTS = { '0': 1.0, '0.33': 0.66, '0.5': 0.5, '0.66': 0.33, '1.0': 0 };
  var ORDER = ['NA', '0', '0.33', '0.5', '0.66', '1.0'];

  function weightFor(mastery) {
    if (!Object.prototype.hasOwnProperty.call(WEIGHTS, mastery)) return null;
    return WEIGHTS[mastery];
  }

  function computeMastery(stats) {
    var appear = stats.appear | 0;
    var correct = stats.correct | 0;
    var streak = stats.streak | 0;
    var hasEverCorrect = !!stats.hasEverCorrect;

    if (appear <= 0) return 'NA';
    if (streak >= 2) return '1.0';
    if (hasEverCorrect && streak === 1 && correct >= 2) return '0.66';
    if (hasEverCorrect && streak === 1) return '0.5';
    if (hasEverCorrect) return '0.33';
    return '0';
  }

  /* 回傳要寫回的統計欄位（不改動原物件） */
  function applyAnswer(question, isCorrect) {
    var next = {
      appear: (question.appear | 0) + 1,
      correct: question.correct | 0,
      streak: question.streak | 0,
      hasEverCorrect: !!question.hasEverCorrect
    };

    if (isCorrect) {
      next.correct += 1;
      next.streak += 1;
      next.hasEverCorrect = true;
    } else {
      next.streak = 0;
    }

    next.mastery = computeMastery(next);
    return next;
  }

  /* 重設完成度：保留 appear / correct，只清 streak / hasEverCorrect / mastery */
  function resetProgress(question) {
    var stats = {
      appear: question.appear | 0,
      correct: question.correct | 0,
      streak: 0,
      hasEverCorrect: false
    };
    return {
      streak: 0,
      hasEverCorrect: false,
      mastery: computeMastery(stats)
    };
  }

  function label(mastery) {
    if (mastery === 'NA' || mastery === undefined || mastery === null) return 'N/A';
    var num = parseFloat(mastery);
    return isNaN(num) ? 'N/A' : Math.round(num * 100) + '%';
  }

  /* 統計口徑：
   *   avg        → 所有題目（N/A 視作 0）的平均，用於「整體進度」
   *   avgStarted → 只計已作答題目的平均，用於「已開始部分的掌握度」
   *   accuracy   → 歷史 correct / appear（與現時 mastery 無關）
   */
  function summarize(questions) {
    var list = questions || [];
    var total = list.length;
    var notStarted = 0;
    var mastered = 0;
    var sum = 0;
    var correct = 0;
    var appear = 0;
    var distribution = { NA: 0, '0': 0, '0.33': 0, '0.5': 0, '0.66': 0, '1.0': 0 };

    list.forEach(function (q) {
      var m = q.mastery;
      if (m === undefined || m === null || m === 'NA') {
        notStarted += 1;
        distribution.NA += 1;
        return;
      }
      var value = parseFloat(m);
      if (isNaN(value)) value = 0;
      sum += value;
      if (m === '1.0') mastered += 1;
      if (distribution[m] === undefined) distribution['0'] += 1;
      else distribution[m] += 1;
      correct += q.correct | 0;
      appear += q.appear | 0;
    });

    var started = total - notStarted;
    return {
      total: total,
      notStarted: notStarted,
      started: started,
      mastered: mastered,
      avg: total ? sum / total : 0,
      avgStarted: started ? sum / started : 0,
      accuracy: appear ? correct / appear : null,
      distribution: distribution
    };
  }

  return {
    WEIGHTS: WEIGHTS,
    ORDER: ORDER,
    weightFor: weightFor,
    computeMastery: computeMastery,
    applyAnswer: applyAnswer,
    resetProgress: resetProgress,
    label: label,
    summarize: summarize
  };
});

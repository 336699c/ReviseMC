/* ReviseMC · core/scheduler.js — 抽題引擎（純函式，spec §5.2）
 *
 *  1. scope 內只要還有 appear === 0，就嚴格按
 *     lecture → lectureTopicId → questionId 順序出題（deterministic queue）
 *  2. 全部答過之後，只從 mastery < 1.0 的題目做加權隨機（roulette wheel）
 *  3. 1.0（封存）與 N/A 都不進加權池
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./util.js'), require('./mastery.js'));
    return;
  }
  root.MC = root.MC || {};
  root.MC.scheduler = factory(root.MC.util, root.MC.mastery);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (util, mastery) {
  'use strict';

  function sortQueue(questions) {
    return questions.slice().sort(function (a, b) {
      var byLecture = util.compareLecture(a.lecture, b.lecture);
      if (byLecture) return byLecture;
      var byTopic = util.compareTopicId(a.topicLectureId || '', b.topicLectureId || '');
      if (byTopic) return byTopic;
      return util.compareQuestionId(a.questionId, b.questionId);
    });
  }

  function isNew(q) {
    return (q.appear | 0) === 0;
  }

  function buildQueue(questions) {
    return sortQueue((questions || []).filter(isNew));
  }

  function buildWeightedPool(questions) {
    return (questions || []).filter(function (q) {
      var weight = mastery.weightFor(q.mastery);
      return weight !== null && weight > 0;
    });
  }

  function pickWeighted(pool, rng) {
    var random = typeof rng === 'function' ? rng : Math.random;
    var total = 0;
    var i;

    for (i = 0; i < pool.length; i += 1) {
      total += mastery.weightFor(pool[i].mastery) || 0;
    }
    if (total <= 0) return null;

    var target = random() * total;
    for (i = 0; i < pool.length; i += 1) {
      target -= mastery.weightFor(pool[i].mastery) || 0;
      if (target < 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  /* 回傳 { question, mode, queueSize | poolSize } 或 null（範圍內全部封存） */
  function nextQuestion(questions, rng) {
    var queue = buildQueue(questions);
    if (queue.length) {
      return { question: queue[0], mode: 'queue', queueSize: queue.length };
    }

    var pool = buildWeightedPool(questions);
    if (!pool.length) return null;

    var picked = pickWeighted(pool, rng);
    if (!picked) return null;
    return { question: picked, mode: 'weighted', poolSize: pool.length };
  }

  function describe(questions) {
    var list = questions || [];
    var summary = mastery.summarize(list);
    var pool = buildWeightedPool(list);
    var weightTotal = 0;
    pool.forEach(function (q) { weightTotal += mastery.weightFor(q.mastery) || 0; });

    return {
      total: summary.total,
      notStarted: summary.notStarted,
      mastered: summary.mastered,
      poolSize: pool.length,
      queueSize: summary.notStarted,
      weightTotal: weightTotal,
      done: summary.total > 0 && summary.notStarted === 0 && pool.length === 0
    };
  }

  return {
    sortQueue: sortQueue,
    buildQueue: buildQueue,
    buildWeightedPool: buildWeightedPool,
    pickWeighted: pickWeighted,
    nextQuestion: nextQuestion,
    describe: describe
  };
});

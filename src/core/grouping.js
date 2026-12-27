/* ReviseMC · core/grouping.js — 把題目按 Lecture → Topic 分組（純函式） */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./util.js'));
    return;
  }
  root.MC = root.MC || {};
  root.MC.group = factory(root.MC.util);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (util) {
  'use strict';

  function byLecture(questions) {
    var lectures = {};

    (questions || []).forEach(function (q) {
      var lecture = q.lecture || 'unassigned';
      var topicKey = q.topicId || (lecture + '|' + (q.topicLectureId || 'na'));

      if (!lectures[lecture]) lectures[lecture] = { lecture: lecture, topics: {}, count: 0 };
      var bucket = lectures[lecture];
      bucket.count += 1;

      if (!bucket.topics[topicKey]) {
        bucket.topics[topicKey] = {
          key: topicKey,
          sortKey: q.topicLectureId || '',
          label: q.topicLectureId || '—',
          name: q.topicName || '',
          items: []
        };
      }
      bucket.topics[topicKey].items.push(q);
    });

    return Object.keys(lectures).map(function (key) {
      var bucket = lectures[key];
      bucket.topicList = Object.keys(bucket.topics).map(function (k) { return bucket.topics[k]; })
        .sort(function (a, b) { return util.compareTopicId(a.sortKey, b.sortKey); });
      bucket.topicList.forEach(function (topic) {
        topic.items.sort(function (a, b) { return util.compareQuestionId(a.questionId, b.questionId); });
      });
      return bucket;
    }).sort(function (a, b) { return util.compareLecture(a.lecture, b.lecture); });
  }

  return { byLecture: byLecture };
});

/* ReviseMC · core/exporter.js — 匯出 JSONL / JSON bundle 與 bundle 解析（純函式）
 *
 *   toJsonl()     只匯出題庫（可再貼回匯入），不含完成度
 *   toBundle()    匯出題庫 + 統計（appear/correct/streak/hasEverCorrect），可跨裝置還原
 *   parseBundle() 驗證 bundle 並回傳正規化資料（mastery 由計數器重算，避免不一致）
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./util.js'), require('./mastery.js'));
    return;
  }
  root.MC = root.MC || {};
  root.MC.exporter = factory(root.MC.util, root.MC.mastery);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (util, mastery) {
  'use strict';

  function questionLine(q) {
    var line = {
      tag: q.topicLectureId || q.tag || '',
      q: q.prompt
    };

    if (q.type === 'short') {
      line.type = 'short';
      if (q.keys && q.keys.length) line.keys = q.keys.slice();
      if (q.rubric) line.rubric = q.rubric;
      return line;
    }

    line.options = (q.options || []).slice();
    line.explanations = (q.explanations || []).slice();
    line.answer = typeof q.answer === 'number' ? q.answer : 0;
    return line;
  }

  function toJsonl(topics, questions) {
    var groups = {};

    (questions || []).forEach(function (q) {
      var lecture = String(q.lecture || 'unassigned');
      if (!groups[lecture]) groups[lecture] = [];
      groups[lecture].push(q);
    });

    /* 只有 topic、沒有題目的 lecture 也輸出 header，保留結構 */
    (topics || []).forEach(function (topic) {
      var lecture = String(topic.lecture || 'unassigned');
      if (!groups[lecture]) groups[lecture] = [];
    });

    var lines = [];

    Object.keys(groups).sort(util.compareLecture).forEach(function (lecture) {
      var lectureTopics = (topics || []).filter(function (topic) {
        return String(topic.lecture) === lecture;
      }).sort(function (a, b) {
        return util.compareTopicId(a.lectureTopicId, b.lectureTopicId);
      });

      lines.push(JSON.stringify({
        type: 'header',
        lecture: lecture,
        topics: lectureTopics.map(function (topic) { return topic.displayName; })
      }));

      groups[lecture].slice().sort(function (a, b) {
        var byTopic = util.compareTopicId(a.topicLectureId || '', b.topicLectureId || '');
        if (byTopic) return byTopic;
        return util.compareQuestionId(a.questionId, b.questionId);
      }).forEach(function (q) {
        lines.push(JSON.stringify(questionLine(q)));
      });
    });

    return lines.join('\n');
  }

  function toBundle(course, topics, questions) {
    return {
      schema: 1,
      app: 'ReviseMC',
      exportedAt: new Date().toISOString(),
      course: { name: (course && course.name) || '未命名課程' },
      topics: (topics || []).map(function (topic) {
        return {
          id: topic.id,
          lecture: String(topic.lecture),
          lectureTopicId: topic.lectureTopicId,
          normKey: topic.normKey,
          displayName: topic.displayName
        };
      }).sort(function (a, b) {
        var byLecture = util.compareLecture(a.lecture, b.lecture);
        if (byLecture) return byLecture;
        return util.compareTopicId(a.lectureTopicId, b.lectureTopicId);
      }),
      questions: (questions || []).map(function (q) {
        return {
          questionId: q.questionId,
          lecture: String(q.lecture),
          topicId: q.topicId,
          topicLectureId: q.topicLectureId,
          topicName: q.topicName,
          tag: q.tag || '',
          type: q.type,
          prompt: q.prompt,
          options: q.options || null,
          explanations: q.explanations || null,
          answer: typeof q.answer === 'number' ? q.answer : null,
          keys: q.keys || [],
          rubric: q.rubric || '',
          appear: q.appear | 0,
          correct: q.correct | 0,
          streak: q.streak | 0,
          hasEverCorrect: !!q.hasEverCorrect
        };
      })
    };
  }

  function parseBundle(text) {
    var data;
    try {
      data = typeof text === 'string' ? JSON.parse(text) : text;
    } catch (err) {
      throw new Error('不是合法的 JSON：' + err.message);
    }

    if (!data || typeof data !== 'object') throw new Error('bundle 內容必須是物件');
    if (data.schema !== 1) throw new Error('不支援的 bundle schema：' + data.schema);
    if (!Array.isArray(data.topics)) throw new Error('bundle 缺少 topics 陣列');
    if (!Array.isArray(data.questions)) throw new Error('bundle 缺少 questions 陣列');

    var topics = data.topics.filter(function (topic) {
      return topic && util.trimStr(topic.lecture) && util.trimStr(topic.displayName);
    }).map(function (topic) {
      return {
        id: topic.id || (String(topic.lecture) + '|' + util.normKey(topic.displayName)),
        lecture: String(topic.lecture),
        lectureTopicId: util.trimStr(topic.lectureTopicId),
        normKey: util.normKey(topic.normKey || topic.displayName),
        displayName: util.trimStr(topic.displayName)
      };
    });

    var questions = data.questions.filter(function (q) {
      return q && util.trimStr(q.prompt);
    }).map(function (q) {
      var type = q.type === 'short' ? 'short' : 'mc';
      var stats = {
        appear: q.appear | 0,
        correct: q.correct | 0,
        streak: q.streak | 0,
        hasEverCorrect: !!q.hasEverCorrect
      };

      return {
        questionId: util.trimStr(q.questionId),
        lecture: String(q.lecture || 'unassigned'),
        topicId: q.topicId || '',
        topicLectureId: util.trimStr(q.topicLectureId),
        topicName: util.trimStr(q.topicName),
        tag: util.trimStr(q.tag),
        type: type,
        prompt: util.trimStr(q.prompt),
        options: type === 'mc' && Array.isArray(q.options) ? q.options.map(String) : null,
        explanations: type === 'mc' && Array.isArray(q.explanations) ? q.explanations.map(String) : null,
        answer: type === 'mc' && typeof q.answer === 'number' ? q.answer : null,
        keys: Array.isArray(q.keys) ? q.keys.map(String) : [],
        rubric: util.trimStr(q.rubric),
        appear: stats.appear,
        correct: stats.correct,
        streak: stats.streak,
        hasEverCorrect: stats.hasEverCorrect,
        mastery: mastery.computeMastery(stats)
      };
    });

    if (!questions.length) throw new Error('bundle 內沒有可用題目');

    return {
      courseName: util.trimStr(data.course && data.course.name) || '未命名課程',
      exportedAt: data.exportedAt || null,
      topics: topics,
      questions: questions
    };
  }

  /* 把 parseBundle 的結果轉成可直接寫入 DB 的 records（純函式，供 UI 與測試共用）
   *  - topic / question id 重新以新 courseId 產生（id 格式與 db.makeTopicId 一致）
   *  - questionId 依 lecture → topic → 原 id 重新編號，避免撞號
   */
  function toImportRecords(courseId, parsed) {
    var topics = [];
    var topicByOldId = {};

    (parsed.topics || []).forEach(function (topic) {
      var norm = topic.normKey || util.normKey(topic.displayName);
      var record = {
        id: courseId + '|' + topic.lecture + '|' + norm,
        courseId: courseId,
        lecture: topic.lecture,
        lectureTopicId: topic.lectureTopicId,
        normKey: norm,
        displayName: topic.displayName,
        createdAt: Date.now()
      };
      topics.push(record);
      topicByOldId[topic.id] = record;
    });

    function ensureNoTag(lecture) {
      var found = topics.filter(function (topic) {
        return topic.lecture === lecture && topic.normKey === 'notag';
      })[0];
      if (found) return found;

      var used = topics.map(function (topic) { return topic.lectureTopicId; });
      var record = {
        id: courseId + '|' + lecture + '|notag',
        courseId: courseId,
        lecture: lecture,
        lectureTopicId: util.nextTopicId(lecture, used),
        normKey: 'notag',
        displayName: 'no tag',
        createdAt: Date.now()
      };
      topics.push(record);
      return record;
    }

    var ordered = (parsed.questions || []).slice().sort(function (a, b) {
      var byLecture = util.compareLecture(a.lecture, b.lecture);
      if (byLecture) return byLecture;
      var byTopic = util.compareTopicId(a.topicLectureId || '', b.topicLectureId || '');
      if (byTopic) return byTopic;
      return util.compareQuestionId(a.questionId, b.questionId);
    });

    var questions = ordered.map(function (q, index) {
      var topic = topicByOldId[q.topicId];

      if (!topic) {
        topic = topics.filter(function (t) {
          return t.lecture === q.lecture && t.lectureTopicId === q.topicLectureId;
        })[0];
      }
      if (!topic) topic = ensureNoTag(q.lecture);

      var questionId = 'q_' + util.padNum(index + 1, 4);

      return {
        uid: courseId + '|' + questionId,
        courseId: courseId,
        questionId: questionId,
        lecture: topic.lecture,
        topicId: topic.id,
        topicLectureId: topic.lectureTopicId,
        topicName: topic.displayName,
        tag: q.tag,
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        explanations: q.explanations,
        answer: q.answer,
        keys: q.keys,
        rubric: q.rubric,
        appear: q.appear,
        correct: q.correct,
        streak: q.streak,
        hasEverCorrect: q.hasEverCorrect,
        mastery: mastery.computeMastery(q),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
    });

    return { topics: topics, questions: questions };
  }

  return {
    toJsonl: toJsonl,
    toBundle: toBundle,
    parseBundle: parseBundle,
    toImportRecords: toImportRecords,
    questionLine: questionLine
  };
});

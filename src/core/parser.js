/* ReviseMC · core/parser.js — JSONL 逐行容錯解析（純函式）
 *
 * 契約：
 *   任何壞行只會進入 quarantine（附行號 + 原因），其餘有效行照常入庫；
 *   絕不因單行失敗而整份放棄。
 *
 * 支援：
 *   header 行  {"type":"header","lecture":"5","topics":["A","B"]}
 *   題目行      {"tag":"5a","q":"...","options":[...],"explanations":[...],"answer":0}
 *               {"tag":"Banker Algorithm","q":"...","type":"short","keys":["..."]}
 *   alias       q/question/prompt、options/opts/choices、
 *               explanations/opt_explanations/rationales、answer/ans/correct_index、
 *               tag/topic/lecture_id
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./util.js'));
    return;
  }
  root.MC = root.MC || {};
  root.MC.parser = factory(root.MC.util);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (util) {
  'use strict';

  var ALIAS = {
    prompt: ['q', 'question', 'prompt', 'stem'],
    options: ['options', 'opts', 'choices'],
    explanations: ['explanations', 'opt_explanations', 'rationales'],
    answer: ['answer', 'ans', 'correct_index', 'correctIndex'],
    tag: ['tag', 'topic', 'lecture_id', 'lectureId'],
    type: ['type', 'qtype'],
    lecture: ['lecture'],
    keys: ['keys', 'key_points', 'keyPoints'],
    rubric: ['rubric']
  };

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function pick(obj, keys) {
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
      var value = obj[key];
      if (value === undefined || value === null || value === '') continue;
      return value;
    }
    return undefined;
  }

  function toText(value) {
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return null;
  }

  function toTextArray(value) {
    if (!Array.isArray(value)) return null;
    var out = [];
    for (var i = 0; i < value.length; i += 1) {
      var text = toText(value[i]);
      if (text === null) return null;
      out.push(text);
    }
    return out;
  }

  function normalizeTopicList(value) {
    if (value === undefined || value === null) return null;
    if (Array.isArray(value)) {
      return value.map(function (item) { return toText(item); })
        .filter(function (item) { return item !== null && item !== ''; });
    }
    if (typeof value === 'string') {
      return value.split(/[,，;；\n]/).map(function (item) { return item.trim(); })
        .filter(function (item) { return item !== ''; });
    }
    return null;
  }

  /* ---------------- 解析上下文 ---------------- */

  function createContext(opts) {
    var options = opts || {};
    var courseId = options.courseId || '';
    var topics = (options.existingTopics || []).slice();
    var byLectureId = {};
    var byNorm = {};
    var usedIdList = [];

    topics.forEach(function (topic) {
      var id = String(topic.lectureTopicId || '').toLowerCase();
      if (id) {
        byLectureId[id] = topic;
        usedIdList.push(topic.lectureTopicId);
      }
      var key = topic.normKey || util.normKey(topic.displayName);
      if (!byNorm[key]) byNorm[key] = [];
      byNorm[key].push(topic);
    });

    return {
      courseId: courseId,
      topics: topics,
      newTopics: [],
      questions: [],
      quarantine: [],
      byLectureId: byLectureId,
      byNorm: byNorm,
      usedIdList: usedIdList,
      nextSeq: Math.max(1, parseInt(options.startSeq, 10) || 1),
      lastLecture: util.trimStr(options.defaultLecture) || null
    };
  }

  function addTopic(state, lecture, rawName) {
    var name = util.trimStr(rawName);
    var key = util.normKey(name);
    if (!key) return null;

    var sameLecture = (state.byNorm[key] || []).filter(function (topic) {
      return topic.lecture === lecture;
    })[0];
    if (sameLecture) return sameLecture;

    var topic = {
      id: state.courseId + '|' + lecture + '|' + key,
      courseId: state.courseId,
      lecture: lecture,
      lectureTopicId: util.nextTopicId(lecture, state.usedIdList),
      normKey: key,
      displayName: name,
      createdAt: Date.now()
    };

    state.topics.push(topic);
    state.newTopics.push(topic);
    state.usedIdList.push(topic.lectureTopicId);
    state.byLectureId[String(topic.lectureTopicId).toLowerCase()] = topic;
    if (!state.byNorm[key]) state.byNorm[key] = [];
    state.byNorm[key].push(topic);
    return topic;
  }

  function ensureNoTagTopic(state, lecture) {
    return addTopic(state, lecture, 'no tag');
  }

  function resolveTopic(state, tag, lectureHint) {
    var tagText = util.trimStr(tag);

    if (tagText) {
      var direct = state.byLectureId[tagText.toLowerCase()];
      if (direct) return direct;

      var key = util.normKey(tagText);
      if (key) {
        var matches = state.byNorm[key] || [];
        if (matches.length === 1) return matches[0];
      }
    }

    var guessed = util.trimStr(lectureHint) || state.lastLecture;
    if (!guessed && tagText) {
      var loose = state.byNorm[util.normKey(tagText)] || [];
      if (loose.length) guessed = loose[0].lecture;
    }
    if (!guessed) guessed = 'unassigned';

    return ensureNoTagTopic(state, guessed);
  }

  /* ---------------- header ---------------- */

  function applyHeader(state, obj) {
    var lecture = util.trimStr(pick(obj, ['lecture', 'lecture_id', 'lectureId']));
    if (!lecture) return { ok: false, reason: 'header 缺少 lecture' };

    var names = normalizeTopicList(pick(obj, ['topics', 'topic']));
    if (names === null) return { ok: false, reason: 'header 的 topics 必須是字串陣列' };

    names.forEach(function (name) { addTopic(state, lecture, name); });
    state.lastLecture = lecture;

    return { ok: true, lecture: lecture };
  }

  /* ---------------- 題目 ---------------- */

  function readChoiceList(raw, aliases, label) {
    var value = pick(raw, aliases);
    if (value === undefined) return { missing: true };
    if (!Array.isArray(value)) return { error: label + ' 必須是陣列' };
    var list = toTextArray(value);
    if (list === null) return { error: label + ' 內含非文字項目（只接受字串或數字）' };
    return { list: list };
  }

  function readQuestion(state, raw) {
    var type = util.trimStr(pick(raw, ALIAS.type)).toLowerCase() || 'mc';
    if (type !== 'mc' && type !== 'short') {
      return { error: '不支援的題型：「' + type + '」（只接受 mc / short）' };
    }

    var prompt = toText(pick(raw, ALIAS.prompt));
    if (prompt === null || prompt === '') {
      return { error: '缺少題目內容（q / question / prompt）' };
    }

    var optionsRes = readChoiceList(raw, ALIAS.options, 'options');
    if (optionsRes.error) return { error: optionsRes.error };

    var options = optionsRes.missing ? null : optionsRes.list;
    if (type === 'mc') {
      if (!options) return { error: 'MC 題缺少 options' };
      if (options.length !== 4 && options.length !== 5) {
        return { error: 'MC 選項必須是 4 或 5 個（實際 ' + options.length + ' 個）' };
      }
    } else if (options && options.length < 2) {
      return { error: '選項至少需要 2 個' };
    }

    var expRes = readChoiceList(raw, ALIAS.explanations, 'explanations');
    if (expRes.error) return { error: expRes.error };

    var explanations = expRes.missing ? null : expRes.list;
    if (type === 'mc') {
      if (!explanations) return { error: 'MC 題缺少 explanations（需與 options 等長）' };
      if (explanations.length !== options.length) {
        return {
          error: 'explanations 長度（' + explanations.length + '）與 options（' + options.length + '）不一致'
        };
      }
    } else if (explanations && options && explanations.length !== options.length) {
      return { error: 'explanations 與 options 長度不一致' };
    }

    var answer = null;
    if (type === 'mc') {
      var answerRaw = pick(raw, ALIAS.answer);
      if (answerRaw === undefined) return { error: 'MC 題缺少 answer' };
      var answerNum = typeof answerRaw === 'number' ? answerRaw : parseInt(String(answerRaw).trim(), 10);
      if (isNaN(answerNum) || !isFinite(answerNum) || Math.floor(answerNum) !== answerNum) {
        return { error: 'answer 必須是整數索引（0..' + (options.length - 1) + '）' };
      }
      if (answerNum < 0 || answerNum > options.length - 1) {
        return { error: 'answer 超出範圍：' + answerNum + '（0..' + (options.length - 1) + '）' };
      }
      answer = answerNum;
    }

    var keys = [];
    if (type === 'short') {
      var keysRaw = pick(raw, ALIAS.keys);
      if (Array.isArray(keysRaw)) {
        keys = keysRaw.map(function (item) { return util.trimStr(item); })
          .filter(function (item) { return item !== ''; });
      } else if (typeof keysRaw === 'string' && keysRaw.trim()) {
        keys = keysRaw.split(/\n|;|；/).map(function (item) { return item.trim(); })
          .filter(function (item) { return item !== ''; });
      }
    }

    var rubricRaw = pick(raw, ALIAS.rubric);
    var rubric = rubricRaw === undefined ? '' : (Array.isArray(rubricRaw) ? rubricRaw.join('\n') : util.trimStr(rubricRaw));

    var tag = util.trimStr(pick(raw, ALIAS.tag));
    var lectureHint = util.trimStr(pick(raw, ALIAS.lecture));
    var topic = resolveTopic(state, tag, lectureHint);

    var questionId = 'q_' + util.padNum(state.nextSeq, 4);
    state.nextSeq += 1;

    return {
      question: {
        uid: state.courseId + '|' + questionId,
        courseId: state.courseId,
        questionId: questionId,
        lecture: topic.lecture,
        topicId: topic.id,
        topicLectureId: topic.lectureTopicId,
        topicName: topic.displayName,
        tag: tag,
        type: type,
        prompt: prompt,
        options: options,
        explanations: explanations,
        answer: answer,
        keys: keys,
        rubric: rubric,
        appear: 0,
        correct: 0,
        streak: 0,
        hasEverCorrect: false,
        mastery: 'NA',
        createdAt: Date.now()
      }
    };
  }

  /* ---------------- 主流程 ---------------- */

  function parse(text, opts) {
    var state = createContext(opts);
    var lines = String(text === null || text === undefined ? '' : text).split(/\r\n|\n|\r/);
    var summary = {
      totalLines: lines.length,
      blankLines: 0,
      commentLines: 0,
      headers: 0,
      questions: 0,
      quarantine: 0,
      newTopics: 0
    };

    function quarantine(lineNo, rawLine, reason) {
      state.quarantine.push({
        courseId: state.courseId,
        lineNo: lineNo,
        raw: String(rawLine).slice(0, 800),
        reason: reason,
        createdAt: Date.now()
      });
    }

    lines.forEach(function (line, index) {
      var lineNo = index + 1;
      var trimmed = line.trim();

      if (!trimmed) { summary.blankLines += 1; return; }
      /* 容許 LLM 產生的註解行，不算錯誤 */
      if (trimmed.charAt(0) === '#' || trimmed.slice(0, 2) === '//') {
        summary.commentLines += 1;
        return;
      }

      var obj;
      try {
        obj = JSON.parse(trimmed);
      } catch (err) {
        quarantine(lineNo, line, '無效 JSON：' + err.message);
        return;
      }

      if (!isPlainObject(obj)) {
        quarantine(lineNo, line, '每行必須是 JSON 物件');
        return;
      }

      if (util.trimStr(obj.type).toLowerCase() === 'header') {
        var headerRes = applyHeader(state, obj);
        if (!headerRes.ok) { quarantine(lineNo, line, headerRes.reason); return; }
        summary.headers += 1;
        return;
      }

      var questionRes = readQuestion(state, obj);
      if (questionRes.error) { quarantine(lineNo, line, questionRes.error); return; }

      state.questions.push(questionRes.question);
      summary.questions += 1;
    });

    summary.quarantine = state.quarantine.length;
    summary.newTopics = state.newTopics.length;

    return {
      topics: state.topics,
      newTopics: state.newTopics,
      questions: state.questions,
      quarantine: state.quarantine,
      summary: summary
    };
  }

  return {
    parse: parse,
    ALIAS: ALIAS
  };
});

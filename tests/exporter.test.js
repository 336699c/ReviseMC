'use strict';

const test = require('node:test');
const assert = require('node:assert');
const exporter = require('../src/core/exporter.js');
const parser = require('../src/core/parser.js');

function topic(lecture, lectureTopicId, displayName) {
  return {
    id: 'c1|' + lecture + '|' + lectureTopicId,
    courseId: 'c1',
    lecture: String(lecture),
    lectureTopicId,
    normKey: displayName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase(),
    displayName
  };
}

const TOPICS = [topic('5', '5a', 'Deadlock'), topic('5', '5b', 'Banker Algorithm'), topic('6', '6a', 'Scheduling')];

const QUESTIONS = [
  {
    uid: 'c1|q_0002', courseId: 'c1', questionId: 'q_0002', lecture: '5',
    topicId: TOPICS[1].id, topicLectureId: '5b', topicName: 'Banker Algorithm', tag: '5b',
    type: 'mc', prompt: 'Banker?', options: ['A', 'B', 'C', 'D'],
    explanations: ['a', 'b', 'c', 'd'], answer: 1, keys: [], rubric: '',
    appear: 3, correct: 2, streak: 1, hasEverCorrect: true, mastery: '0.66'
  },
  {
    uid: 'c1|q_0001', courseId: 'c1', questionId: 'q_0001', lecture: '5',
    topicId: TOPICS[0].id, topicLectureId: '5a', topicName: 'Deadlock', tag: '5a',
    type: 'mc', prompt: 'Deadlock?', options: ['A', 'B', 'C', 'D'],
    explanations: ['a', 'b', 'c', 'd'], answer: 0, keys: [], rubric: '',
    appear: 0, correct: 0, streak: 0, hasEverCorrect: false, mastery: 'NA'
  },
  {
    uid: 'c1|q_0003', courseId: 'c1', questionId: 'q_0003', lecture: '6',
    topicId: TOPICS[2].id, topicLectureId: '6a', topicName: 'Scheduling', tag: '6a',
    type: 'short', prompt: 'Explain RR', options: null, explanations: null, answer: null,
    keys: ['quantum', 'fairness'], rubric: '需提到 quantum',
    appear: 2, correct: 2, streak: 2, hasEverCorrect: true, mastery: '1.0'
  }
];

test('toJsonl：每個 lecture 一行 header，題目依 topic / questionId 排序', () => {
  const text = exporter.toJsonl(TOPICS, QUESTIONS);
  const lines = text.split('\n');

  assert.strictEqual(lines.length, 5, '2 個 lecture header + 3 題');

  const header5 = JSON.parse(lines[0]);
  assert.deepStrictEqual(header5, { type: 'header', lecture: '5', topics: ['Deadlock', 'Banker Algorithm'] });
  assert.strictEqual(JSON.parse(lines[1]).q, 'Deadlock?');
  assert.strictEqual(JSON.parse(lines[2]).q, 'Banker?');
  assert.strictEqual(JSON.parse(lines[3]).type, 'header');
  assert.strictEqual(JSON.parse(lines[4]).type, 'short');
});

test('toJsonl → parser 可以無損回讀題數與 tag', () => {
  const text = exporter.toJsonl(TOPICS, QUESTIONS);
  const parsed = parser.parse(text, { courseId: 'c2' });

  assert.strictEqual(parsed.quarantine.length, 0);
  assert.strictEqual(parsed.questions.length, 3);
  assert.deepStrictEqual(parsed.questions.map((q) => q.topicLectureId), ['5a', '5b', '6a']);
  assert.strictEqual(parsed.questions[2].type, 'short');
  assert.deepStrictEqual(parsed.questions[2].keys, ['quantum', 'fairness']);
});

test('toBundle → parseBundle：統計保留，mastery 由計數器重算', () => {
  const bundle = exporter.toBundle({ name: 'OS' }, TOPICS, QUESTIONS);
  const restored = exporter.parseBundle(JSON.stringify(bundle));

  assert.strictEqual(restored.courseName, 'OS');
  assert.strictEqual(restored.topics.length, 3);
  assert.strictEqual(restored.questions.length, 3);

  const byId = {};
  restored.questions.forEach((q) => { byId[q.questionId] = q; });

  assert.strictEqual(byId.q_0001.mastery, 'NA');
  assert.strictEqual(byId.q_0002.mastery, '0.66');
  assert.strictEqual(byId.q_0003.mastery, '1.0');
  assert.strictEqual(byId.q_0002.appear, 3);
  assert.strictEqual(byId.q_0002.correct, 2);
});

test('toImportRecords：重新配 id、questionId 重編、統計保留', () => {
  const bundle = exporter.toBundle({ name: 'OS' }, TOPICS, QUESTIONS);
  const parsed = exporter.parseBundle(JSON.stringify(bundle));
  const records = exporter.toImportRecords('c9', parsed);

  assert.strictEqual(records.topics.length, 3);
  records.topics.forEach((t) => {
    assert.strictEqual(t.courseId, 'c9');
    assert.ok(t.id.indexOf('c9|') === 0);
  });

  assert.deepStrictEqual(records.questions.map((q) => q.questionId), ['q_0001', 'q_0002', 'q_0003']);
  assert.deepStrictEqual(records.questions.map((q) => q.uid), ['c9|q_0001', 'c9|q_0002', 'c9|q_0003']);
  assert.deepStrictEqual(records.questions.map((q) => q.topicLectureId), ['5a', '5b', '6a']);

  assert.strictEqual(records.questions[0].mastery, 'NA');
  assert.strictEqual(records.questions[1].mastery, '0.66');
  assert.strictEqual(records.questions[2].mastery, '1.0');

  const topicIds = records.topics.map((t) => t.id);
  records.questions.forEach((q) => assert.ok(topicIds.indexOf(q.topicId) >= 0));
});

test('toImportRecords：找不到 topic 時先比 lectureTopicId，再落 no tag', () => {
  const parsed = {
    topics: [{ id: 'old1', lecture: '7', lectureTopicId: '7a', normKey: 'paging', displayName: 'Paging' }],
    questions: [{
      questionId: 'q_0001', lecture: '7', topicId: 'missing', topicLectureId: '7a',
      type: 'mc', prompt: 'Q?', options: ['A', 'B', 'C', 'D'], explanations: ['a', 'b', 'c', 'd'],
      answer: 0, appear: 0, correct: 0, streak: 0, hasEverCorrect: false, tag: '7a'
    }]
  };
  const records = exporter.toImportRecords('c2', parsed);
  assert.strictEqual(records.questions[0].topicLectureId, '7a');
  assert.strictEqual(records.questions[0].topicName, 'Paging');

  const parsed2 = {
    topics: [],
    questions: [{
      questionId: 'q_0007', lecture: '8', topicId: 'nope', topicLectureId: '9z',
      type: 'mc', prompt: 'Q2?', options: ['A', 'B', 'C', 'D'], explanations: ['a', 'b', 'c', 'd'],
      answer: 1, appear: 2, correct: 1, streak: 0, hasEverCorrect: true, tag: ''
    }]
  };
  const records2 = exporter.toImportRecords('c3', parsed2);
  assert.strictEqual(records2.topics.length, 1);
  assert.strictEqual(records2.topics[0].normKey, 'notag');
  assert.strictEqual(records2.questions[0].topicLectureId, '8a');
  assert.strictEqual(records2.questions[0].mastery, '0.33');
});

test('parseBundle：壞資料要給明確錯誤', () => {
  assert.throws(() => exporter.parseBundle('{oops'), /合法的 JSON/);
  assert.throws(() => exporter.parseBundle(JSON.stringify({ schema: 9 })), /schema/);
  assert.throws(
    () => exporter.parseBundle(JSON.stringify({ schema: 1, topics: [], questions: [] })),
    /沒有可用題目/
  );
});

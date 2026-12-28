'use strict';

const test = require('node:test');
const assert = require('node:assert');
const db = require('../src/core/db.js');
const exporter = require('../src/core/exporter.js');

/* Node 沒有 indexedDB，db.init() 會落到記憶體 backend，用同一組 API 驗證寫入路徑 */

const TOPICS = [
  { id: 'old|5|5a', courseId: 'old', lecture: '5', lectureTopicId: '5a', normKey: 'deadlock', displayName: 'Deadlock' },
  { id: 'old|5|5b', courseId: 'old', lecture: '5', lectureTopicId: '5b', normKey: 'banker', displayName: 'Banker' }
];

const QUESTIONS = [
  {
    uid: 'old|q_0001', courseId: 'old', questionId: 'q_0001', lecture: '5',
    topicId: 'old|5|5a', topicLectureId: '5a', topicName: 'Deadlock', tag: '5a',
    type: 'mc', prompt: 'Q1?', options: ['A', 'B', 'C', 'D'], explanations: ['a', 'b', 'c', 'd'],
    answer: 0, keys: [], rubric: '', appear: 2, correct: 2, streak: 2, hasEverCorrect: true, mastery: '1.0'
  },
  {
    uid: 'old|q_0002', courseId: 'old', questionId: 'q_0002', lecture: '5',
    topicId: 'old|5|5b', topicLectureId: '5b', topicName: 'Banker', tag: '5b',
    type: 'short', prompt: 'Q2?', options: null, explanations: null, answer: null,
    keys: ['k1'], rubric: 'r', appear: 0, correct: 0, streak: 0, hasEverCorrect: false, mastery: 'NA'
  }
];

test('bundle records 可以寫入並讀回（memory backend）', async () => {
  const info = await db.init();
  assert.strictEqual(info.kind, 'memory', 'Node 環境應落到記憶體 backend');

  const course = await db.createCourse('還原測試');
  const parsed = exporter.parseBundle(JSON.stringify(exporter.toBundle({ name: '來源' }, TOPICS, QUESTIONS)));
  const records = exporter.toImportRecords(course.courseId, parsed);

  await db.writeImport({ topics: records.topics, questions: records.questions, quarantine: [] });

  const loaded = await db.loadCourse(course.courseId);
  assert.strictEqual(loaded.topics.length, 2);
  assert.strictEqual(loaded.questions.length, 2);

  const byId = {};
  loaded.questions.forEach((q) => { byId[q.questionId] = q; });
  assert.strictEqual(byId.q_0001.mastery, '1.0');
  assert.strictEqual(byId.q_0002.mastery, 'NA');
  assert.strictEqual(byId.q_0002.type, 'short');

  /* 刪除 course 需連帶清掉 topics / questions */
  await db.deleteCourse(course.courseId);
  const after = await db.loadCourse(course.courseId);
  assert.strictEqual(after.topics.length, 0);
  assert.strictEqual(after.questions.length, 0);

  await db.clearAll();
});

test('change listener 只在結構性寫入時觸發', async () => {
  await db.init();
  let count = 0;
  db.setChangeListener(() => { count += 1; });

  const course = await db.createCourse('事件測試');
  assert.strictEqual(count, 1);

  await db.saveQuestion({ uid: 'x|q_0001', courseId: course.courseId, questionId: 'q_0001', appear: 1 });
  assert.strictEqual(count, 1, '逐題作答不應觸發');

  await db.saveQuestions([{ uid: 'x|q_0002', courseId: course.courseId, questionId: 'q_0002' }]);
  assert.strictEqual(count, 2, '批次寫入應觸發');

  await db.deleteCourse(course.courseId);
  assert.strictEqual(count, 3);

  db.setChangeListener(null);
  await db.clearAll();
});

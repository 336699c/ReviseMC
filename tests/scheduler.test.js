'use strict';

const test = require('node:test');
const assert = require('node:assert');
const scheduler = require('../src/core/scheduler.js');

function q(lecture, topicLectureId, questionId, masteryLevel, appear) {
  return {
    lecture: String(lecture),
    topicLectureId,
    questionId,
    question: questionId,
    mastery: masteryLevel || 'NA',
    appear: appear === undefined ? (masteryLevel && masteryLevel !== 'NA' ? 1 : 0) : appear,
    correct: 0
  };
}

test('N/A 隊列：lecture → lectureTopicId → questionId 嚴格排序', () => {
  const list = [
    q('10', '10a', 'q_0005'),
    q('5', '5b', 'q_0003'),
    q('5', '5a', 'q_0002'),
    q('5', '5a', 'q_0010'),
    q('2', '2a', 'q_0001')
  ];

  const queue = scheduler.buildQueue(list);
  assert.deepStrictEqual(
    queue.map((item) => item.questionId),
    ['q_0001', 'q_0002', 'q_0010', 'q_0003', 'q_0005']
  );
});

test('只要還有 N/A，就一定先出 queue 的第一題', () => {
  const list = [
    q('5', '5a', 'q_0001', '0'),
    q('5', '5a', 'q_0002'),
    q('5', '5b', 'q_0003', '0.5')
  ];

  const next = scheduler.nextQuestion(list, () => 0);
  assert.strictEqual(next.mode, 'queue');
  assert.strictEqual(next.question.questionId, 'q_0002');
  assert.strictEqual(next.queueSize, 1);
});

test('加權池排除 N/A 與 1.0', () => {
  const list = [
    q('5', '5a', 'q_0001', 'NA', 0),
    q('5', '5a', 'q_0002', '0'),
    q('5', '5a', 'q_0003', '0.33'),
    q('5', '5a', 'q_0004', '0.5'),
    q('5', '5a', 'q_0005', '0.66'),
    q('5', '5a', 'q_0006', '1.0')
  ];

  const pool = scheduler.buildWeightedPool(list);
  assert.deepStrictEqual(pool.map((item) => item.questionId), ['q_0002', 'q_0003', 'q_0004', 'q_0005']);
});

test('roulette wheel 依權重分佈挑選（rng 可控）', () => {
  const pool = [
    q('5', '5a', 'q_0001', '0'),     // 1.0
    q('5', '5a', 'q_0002', '0.5'),   // 0.5
    q('5', '5a', 'q_0003', '1.0')    // 0（不應入池）
  ];
  const candidates = pool.filter((item) => item.mastery !== '1.0');

  assert.strictEqual(scheduler.pickWeighted(candidates, () => 0).questionId, 'q_0001');
  assert.strictEqual(scheduler.pickWeighted(candidates, () => 0.99).questionId, 'q_0002');
});

test('全部封存時回傳 null', () => {
  const list = [q('5', '5a', 'q_0001', '1.0'), q('5', '5b', 'q_0002', '1.0')];
  assert.strictEqual(scheduler.nextQuestion(list, () => 0.5), null);
  assert.strictEqual(scheduler.describe(list).done, true);
});

test('describe：queue / pool 數量與 done 判斷', () => {
  const list = [
    q('5', '5a', 'q_0001', 'NA', 0),
    q('5', '5a', 'q_0002', '0'),
    q('5', '5a', 'q_0003', '1.0')
  ];
  const info = scheduler.describe(list);
  assert.strictEqual(info.total, 3);
  assert.strictEqual(info.notStarted, 1);
  assert.strictEqual(info.queueSize, 1);
  assert.strictEqual(info.poolSize, 1);
  assert.strictEqual(info.mastered, 1);
  assert.strictEqual(info.done, false);
});

test('只會在傳入的 scope 內抽題', () => {
  const inScope = [q('5', '5a', 'q_0001', '0'), q('5', '5a', 'q_0002', '0')];
  const outOfScope = q('6', '6a', 'q_0003', '0');

  for (let i = 0; i < 50; i += 1) {
    const next = scheduler.nextQuestion(inScope, Math.random);
    assert.ok(next.question !== outOfScope);
    assert.ok(inScope.indexOf(next.question) >= 0);
  }
});

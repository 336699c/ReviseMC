'use strict';

const test = require('node:test');
const assert = require('node:assert');
const parser = require('../src/core/parser.js');

function mc(extra) {
  return Object.assign({
    tag: '5a',
    q: 'Which one?',
    options: ['A', 'B', 'C', 'D'],
    explanations: ['a', 'b', 'c', 'd'],
    answer: 1
  }, extra || {});
}

function lines(list) {
  return list.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n');
}

test('header：topic 正規化去重，displayName 取首次出現', () => {
  const text = lines([
    { type: 'header', lecture: '5', topics: ['TCP Congestion', 'TCPCongestion', 'tcp 你好嗎 Congestion'] }
  ]);
  const res = parser.parse(text, { courseId: 'c1' });

  assert.strictEqual(res.newTopics.length, 1);
  assert.strictEqual(res.newTopics[0].normKey, 'tcpcongestion');
  assert.strictEqual(res.newTopics[0].displayName, 'TCP Congestion');
  assert.strictEqual(res.newTopics[0].lectureTopicId, '5a');
  assert.strictEqual(res.summary.quarantine, 0);
});

test('header 重貼：重疊 topic 沿用原 id，新 topic 順延', () => {
  const first = parser.parse(
    lines([{ type: 'header', lecture: '5', topics: ['A', 'B', 'C'] }]),
    { courseId: 'c1' }
  );
  const ids = {};
  first.topics.forEach((t) => { ids[t.normKey] = t.lectureTopicId; });
  assert.deepStrictEqual(ids, { a: '5a', b: '5b', c: '5c' });

  const second = parser.parse(
    lines([{ type: 'header', lecture: '5', topics: ['B', 'D', 'F'] }]),
    { courseId: 'c1', existingTopics: first.topics }
  );

  const after = {};
  second.topics.forEach((t) => { after[t.normKey] = t.lectureTopicId; });
  assert.strictEqual(after.b, '5b', 'B 必須沿用 5b');
  assert.strictEqual(after.d, '5d', 'D 順延為 5d');
  assert.strictEqual(after.f, '5e', 'F 順延為 5e');
  assert.strictEqual(second.newTopics.length, 2);
});

test('壞行只隔離自己，有效行照常入庫', () => {
  const text = lines([
    { type: 'header', lecture: '5', topics: ['A'] },
    '{ 壞掉的 json',
    mc({ tag: 'A', q: 'Q1' }),
    JSON.stringify([1, 2, 3]),
    mc({ tag: 'A', q: 'Q2' }),
    mc({ tag: 'A', q: 'Q3', options: ['A', 'B', 'C'], explanations: ['a', 'b', 'c'], answer: 0 })
  ]);

  const res = parser.parse(text, { courseId: 'c1' });

  assert.strictEqual(res.questions.length, 2);
  assert.strictEqual(res.quarantine.length, 3);
  assert.strictEqual(res.quarantine[0].lineNo, 2);
  assert.strictEqual(res.quarantine[1].lineNo, 4);
  assert.strictEqual(res.quarantine[2].lineNo, 6);
  assert.ok(res.quarantine[2].reason.includes('4 或 5'));
});

test('MC 驗證：explanations 長度不符 / answer 越界 / 缺欄位', () => {
  const text = lines([
    mc({ q: 'bad exp', explanations: ['a', 'b'] }),
    mc({ q: 'bad answer', answer: 9 }),
    { q: 'no options' },
    mc({ q: 'ok' })
  ]);

  const res = parser.parse(text, { courseId: 'c1' });

  assert.strictEqual(res.questions.length, 1);
  assert.strictEqual(res.questions[0].prompt, 'ok');
  assert.strictEqual(res.quarantine.length, 3);
  assert.ok(res.quarantine[0].reason.includes('不一致'));
  assert.ok(res.quarantine[1].reason.includes('超出範圍'));
  assert.ok(res.quarantine[2].reason.includes('缺少 options'));
});

test('alias 欄位對照', () => {
  const text = lines([
    { type: 'header', lecture: '7', topics: ['Banker Algorithm'] },
    {
      topic: 'Banker Algorithm',
      question: 'Is it safe?',
      choices: ['yes', 'no', 'maybe', 'never'],
      rationales: ['r1', 'r2', 'r3', 'r4'],
      correct_index: 0
    }
  ]);

  const res = parser.parse(text, { courseId: 'c1' });

  assert.strictEqual(res.quarantine.length, 0);
  assert.strictEqual(res.questions.length, 1);
  assert.strictEqual(res.questions[0].prompt, 'Is it safe?');
  assert.strictEqual(res.questions[0].answer, 0);
  assert.strictEqual(res.questions[0].type, 'mc');
  assert.strictEqual(res.questions[0].topicLectureId, '7a');
});

test('tag 解析：lecture-id 命中 > topic 名唯一命中 > 歧義進 no tag', () => {
  const headers = lines([
    { type: 'header', lecture: '5', topics: ['Deadlock'] },
    { type: 'header', lecture: '6', topics: ['Deadlock'] }
  ]);
  const base = parser.parse(headers, { courseId: 'c1' });

  const text = lines([
    mc({ tag: '5a', q: 'by id' }),
    mc({ tag: 'Deadlock', q: 'ambiguous' }),
    { type: 'header', lecture: '7', topics: ['Scheduling'] },
    mc({ tag: 'Scheduling', q: 'unique in 7' }),
    mc({ tag: '完全不存在', q: 'unknown' })
  ]);

  const res = parser.parse(text, { courseId: 'c1', existingTopics: base.topics });
  const byPrompt = {};
  res.questions.forEach((q) => { byPrompt[q.prompt] = q; });

  assert.strictEqual(byPrompt['by id'].topicLectureId, '5a');
  assert.strictEqual(byPrompt['unique in 7'].topicLectureId, '7a');
  assert.strictEqual(byPrompt['ambiguous'].topicName, 'no tag');
  assert.strictEqual(byPrompt['unknown'].topicName, 'no tag');
  assert.strictEqual(res.quarantine.length, 0);
});

test('questionId 由 startSeq 起連續遞增', () => {
  const text = lines([mc({ q: 'a' }), mc({ q: 'b' }), mc({ q: 'c' })]);
  const res = parser.parse(text, { courseId: 'c1', startSeq: 12 });

  assert.deepStrictEqual(res.questions.map((q) => q.questionId), ['q_0012', 'q_0013', 'q_0014']);
  assert.strictEqual(res.questions[0].mastery, 'NA');
  assert.strictEqual(res.questions[0].uid, 'c1|q_0012');
});

test('short 題：keys 與 rubric，無需 options / answer', () => {
  const text = lines([
    { tag: '5a', q: 'Explain banker algorithm', type: 'short', keys: ['safety', 'request'], rubric: '要提到安全序列' }
  ]);
  const res = parser.parse(text, { courseId: 'c1' });

  assert.strictEqual(res.quarantine.length, 0);
  assert.strictEqual(res.questions.length, 1);
  assert.strictEqual(res.questions[0].type, 'short');
  assert.deepStrictEqual(res.questions[0].keys, ['safety', 'request']);
  assert.strictEqual(res.questions[0].rubric, '要提到安全序列');
  assert.strictEqual(res.questions[0].answer, null);
});

test('註解行與空行被忽略，不進 quarantine', () => {
  const text = '# 這是註解\n\n' + lines([mc({ q: 'real' })]) + '\n// 另一個註解\n';
  const res = parser.parse(text, { courseId: 'c1' });

  assert.strictEqual(res.questions.length, 1);
  assert.strictEqual(res.quarantine.length, 0);
  assert.strictEqual(res.summary.commentLines, 2);
  assert.strictEqual(res.summary.blankLines, 2);
});

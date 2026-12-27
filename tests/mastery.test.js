'use strict';

const test = require('node:test');
const assert = require('node:assert');
const mastery = require('../src/core/mastery.js');

function simulate(sequence) {
  let q = { appear: 0, correct: 0, streak: 0, hasEverCorrect: false, mastery: 'NA' };
  for (const ch of sequence) {
    q = Object.assign({}, q, mastery.applyAnswer(q, ch === 'O'));
  }
  return q;
}

test('未作答 → N/A', () => {
  assert.strictEqual(mastery.computeMastery({ appear: 0, correct: 0, streak: 0, hasEverCorrect: false }), 'NA');
  assert.strictEqual(mastery.weightFor('NA'), null);
});

test('spec §5.1 的狀態轉換例子', () => {
  const cases = {
    'X': '0',
    'XX': '0',
    'XXXX': '0',
    'O': '0.5',
    'XO': '0.5',
    'XXXXXXXO': '0.5',
    'OX': '0.33',
    'OXX': '0.33',
    'XXOX': '0.33',
    'XXOXOX': '0.33',
    'OO': '1.0',
    'OXXO': '0.66',
    'XXOXO': '0.66',
    'XXOXOXO': '0.66',
    'XOO': '1.0',
    'OXOO': '1.0',
    'XXXXXXXOO': '1.0',
    'OXXOXXOO': '1.0',
    'OXOXOO': '1.0'
  };

  Object.keys(cases).forEach((sequence) => {
    assert.strictEqual(simulate(sequence).mastery, cases[sequence], '序列 ' + sequence);
  });
});

test('答題後計數器正確（答錯不清 correct，只清 streak）', () => {
  const afterOne = simulate('O');
  assert.deepStrictEqual(
    { appear: afterOne.appear, correct: afterOne.correct, streak: afterOne.streak, hasEverCorrect: afterOne.hasEverCorrect },
    { appear: 1, correct: 1, streak: 1, hasEverCorrect: true }
  );

  const afterWrong = simulate('OX');
  assert.deepStrictEqual(
    { appear: afterWrong.appear, correct: afterWrong.correct, streak: afterWrong.streak, hasEverCorrect: afterWrong.hasEverCorrect },
    { appear: 2, correct: 1, streak: 0, hasEverCorrect: true }
  );
});

test('權重表', () => {
  assert.strictEqual(mastery.weightFor('0'), 1.0);
  assert.strictEqual(mastery.weightFor('0.33'), 0.66);
  assert.strictEqual(mastery.weightFor('0.5'), 0.5);
  assert.strictEqual(mastery.weightFor('0.66'), 0.33);
  assert.strictEqual(mastery.weightFor('1.0'), 0);
  assert.strictEqual(mastery.weightFor('unknown'), null);
});

test('resetProgress：保留 appear / correct，清 streak / hasEverCorrect', () => {
  const q = { appear: 5, correct: 2, streak: 1, hasEverCorrect: true, mastery: '0.66' };
  const reset = mastery.resetProgress(q);

  assert.strictEqual(reset.streak, 0);
  assert.strictEqual(reset.hasEverCorrect, false);
  assert.strictEqual(reset.mastery, '0');
});

test('summarize：N/A 視作 0 參與平均，並提供已開始平均與 accuracy', () => {
  const questions = [
    { mastery: 'NA', appear: 0, correct: 0 },
    { mastery: 'NA', appear: 0, correct: 0 },
    { mastery: '0.5', appear: 2, correct: 1 },
    { mastery: '1.0', appear: 4, correct: 3 }
  ];
  const s = mastery.summarize(questions);

  assert.strictEqual(s.total, 4);
  assert.strictEqual(s.notStarted, 2);
  assert.strictEqual(s.mastered, 1);
  assert.strictEqual(s.avg, (0 + 0 + 0.5 + 1) / 4);
  assert.strictEqual(s.avgStarted, (0.5 + 1) / 2);
  assert.strictEqual(s.accuracy, 4 / 6);
  assert.strictEqual(s.distribution.NA, 2);
  assert.strictEqual(s.distribution['1.0'], 1);
});

test('label 顯示', () => {
  assert.strictEqual(mastery.label('NA'), 'N/A');
  assert.strictEqual(mastery.label('0.33'), '33%');
  assert.strictEqual(mastery.label('1.0'), '100%');
});

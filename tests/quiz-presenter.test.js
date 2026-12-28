'use strict';

const test = require('node:test');
const assert = require('node:assert');
const presenter = require('../src/core/quiz-presenter.js');

const Q = {
  prompt: 'Which is correct?',
  options: ['zero', 'one', 'two', 'three', 'four'],
  explanations: ['e0', 'e1', 'e2', 'e3', 'e4'],
  answer: 3
};

test('buildOrder：回傳合法排列，長度等於選項數', () => {
  const order = presenter.buildOrder(Q);
  assert.strictEqual(order.length, 5);
  assert.deepStrictEqual(order.slice().sort((a, b) => a - b), [0, 1, 2, 3, 4]);
});

test('presentedOptions：字母依顯示順序，文字與解釋跟著原始索引', () => {
  const order = [2, 0, 4, 1, 3];
  const items = presenter.presentedOptions(Q, order);

  assert.deepStrictEqual(items.map((item) => item.letter), ['A', 'B', 'C', 'D', 'E']);
  assert.deepStrictEqual(items.map((item) => item.text), ['two', 'zero', 'four', 'one', 'three']);
  assert.deepStrictEqual(items.map((item) => item.explanation), ['e2', 'e0', 'e4', 'e1', 'e3']);
  assert.deepStrictEqual(items.map((item) => item.isCorrect), [false, false, false, false, true]);
});

test('answerPosition：正確答案的顯示字母對應打亂後的位置', () => {
  assert.strictEqual(presenter.answerPosition(Q, [2, 0, 4, 1, 3]), 4);
  assert.strictEqual(presenter.answerPosition(Q, [3, 0, 1, 2, 4]), 0);
  assert.strictEqual(presenter.answerPosition(Q, [0, 1, 2, 4, 3]), 4);
});

test('isCorrect：以原始索引判斷，不受顯示順序影響', () => {
  assert.strictEqual(presenter.isCorrect(Q, 3), true);
  assert.strictEqual(presenter.isCorrect(Q, 0), false);

  /* 顯示在第一位的選項是原始 index 2，即使它在 A，也不是正確答案 */
  const order = [2, 0, 4, 1, 3];
  const items = presenter.presentedOptions(Q, order);
  assert.strictEqual(presenter.isCorrect(Q, items[0].original), false);
  assert.strictEqual(presenter.isCorrect(Q, items[4].original), true);
});

test('presentedOptions：缺解釋時給預設文字', () => {
  const q = { options: ['a', 'b'], explanations: ['', null], answer: 0 };
  const items = presenter.presentedOptions(q, [1, 0]);
  assert.strictEqual(items[0].text, 'b');
  assert.strictEqual(items[0].explanation, '（沒有提供解釋）');
  assert.strictEqual(items[1].explanation, '（沒有提供解釋）');
});

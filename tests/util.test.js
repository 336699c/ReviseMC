'use strict';

const test = require('node:test');
const assert = require('node:assert');
const util = require('../src/core/util.js');

test('shuffleIndices：回傳 0..n-1 的排列', () => {
  for (let run = 0; run < 50; run += 1) {
    const order = util.shuffleIndices(5);
    assert.deepStrictEqual(order.slice().sort((a, b) => a - b), [0, 1, 2, 3, 4]);
  }
});

test('shuffleIndices：洗回原順序時會輪換，不會看起來沒打亂', () => {
  const order = util.shuffleIndices(5, () => 0.99999);
  assert.notDeepStrictEqual(order, [0, 1, 2, 3, 4]);
  assert.deepStrictEqual(order, [1, 2, 3, 4, 0]);
});

test('shuffleIndices：注入固定 random 可重現結果', () => {
  assert.deepStrictEqual(util.shuffleIndices(4, () => 0), [1, 2, 3, 0]);
});

test('shuffleIndices：0 / 1 個元素不會壞', () => {
  assert.deepStrictEqual(util.shuffleIndices(0), []);
  assert.deepStrictEqual(util.shuffleIndices(1), [0]);
});

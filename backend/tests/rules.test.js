const test = require('node:test');
const assert = require('node:assert/strict');
const { nextPredictionTarget } = require('../services/predictions');
const { takeLocal } = require('../services/rateLimit');
const { orderedReplay } = require('../ws/replay');

test('prediction locks the current over and targets the next over or innings', () => {
  assert.deepEqual(nextPredictionTarget(null, { innings: 1, over: 0 }, 0, 248, 1), { innings: 1, over: 0, loop: 1 });
  assert.deepEqual(nextPredictionTarget({ innings: 1, over: 4 }, { innings: 1, over: 4 }, 30, 248, 1), { innings: 1, over: 5, loop: 1 });
  assert.deepEqual(nextPredictionTarget({ innings: 1, over: 19 }, { innings: 1, over: 19 }, 240, 248, 1), { innings: 2, over: 0, loop: 1 });
  assert.deepEqual(nextPredictionTarget({ innings: 2, over: 19 }, { innings: 2, over: 19 }, 248, 248, 1), { innings: 1, over: 0, loop: 2 });
});

test('rate limit allows five hits and rejects the sixth in ten seconds', () => {
  for (let i = 0; i < 5; i++) assert.ok(takeLocal('u1', 5, 10000, 1000 + i));
  assert.equal(takeLocal('u1', 5, 10000, 1005), false);
  assert.ok(takeLocal('u1', 5, 10000, 12000));
});

test('replay merge sorts and removes duplicates without losing pending live balls', () => {
  const result = orderedReplay([{ seq: 1 }, { seq: 2 }, { seq: 3 }], [{ seq: 3 }, { seq: 4 }, { seq: 6 }], 1);
  assert.deepEqual(result.map(x => x.seq), [2, 3, 4, 6]);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeBalls, bucketFor, scorePrediction } = require('../services/score');
test('score counts legal balls only and computes run rate', () => {
  const result = summarizeBalls([{ innings: 1, runs: 4, legal: true }, { innings: 1, runs: 1, legal: false }, { innings: 1, runs: 2, legal: true, wicket: true }], 1);
  assert.deepEqual(result, { innings: 1, runs: 7, wickets: 1, legalBalls: 2, overs: '0.2', runRate: 21 });
});
test('prediction buckets and adjacent scoring', () => {
  assert.equal(bucketFor(5), '0-5'); assert.equal(bucketFor(10), '6-10'); assert.equal(bucketFor(11), '11+');
  assert.equal(scorePrediction('0-5', '0-5'), 10); assert.equal(scorePrediction('0-5', '6-10'), 3); assert.equal(scorePrediction('0-5', '11+'), 0);
});

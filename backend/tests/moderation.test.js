const test = require('node:test');
const assert = require('node:assert/strict');
const { isLocallyBlocked } = require('../services/moderation');
test('local blocklist catches words but does not match harmless substrings', () => {
  assert.equal(isLocallyBlocked('That was shit'), true);
  assert.equal(isLocallyBlocked('classical batting'), false);
});

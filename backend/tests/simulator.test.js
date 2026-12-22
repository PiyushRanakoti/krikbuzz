const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMatchScript, teams } = require('../simulator/matchScript');
test('fixed script contains two named innings and realistic extras/wickets', () => {
  const script = buildMatchScript();
  assert.equal(script[0].innings, 1);
  assert.ok(script.some(b => b.wicket)); assert.ok(script.some(b => b.extraType === 'wide'));
  assert.ok(script.some(b => b.extraType === 'no-ball')); assert.ok(script.some(b => b.extraType === 'bye'));
  assert.equal(script.find(b => b.innings === 2).battingTeam, teams.away.name);
  assert.ok(script.every(b => b.batter && b.bowler && Number.isInteger(b.runs)));
  assert.ok(new Set(script.filter(b => b.innings === 1).map(b => b.bowler)).size > 1);
  assert.ok(new Set(script.filter(b => b.innings === 1).map(b => b.batter)).size > 1);
  for (const innings of [1, 2]) assert.equal(script.filter(b => b.innings === innings && b.legal).length, 120);
});

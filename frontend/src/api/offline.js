// Keeps the last scorecard on the device so it can be read without a network.
const KEY = 'krikbuzz_scorecard';

export function loadScorecard() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

export function saveScorecard(match, balls) {
  // The last 140 balls cover the whole current innings.
  try { localStorage.setItem(KEY, JSON.stringify({ match, balls: balls.slice(-300), savedAt: Date.now() })); } catch { /* Storage full or blocked. */ }
}

const teams = {
  home: { name: 'Delhi Falcons', players: ['Aarav Sharma', 'Rohan Mehta', 'Dev Malhotra', 'Kabir Singh', 'Ishaan Verma', 'Vihaan Rao', 'Arjun Nair', 'Yash Kapoor', 'Manav Gill', 'Reyansh Das', 'Aditya Bose'] },
  away: { name: 'Mumbai Mariners', players: ['Atharv Patil', 'Sai Kulkarni', 'Neel Joshi', 'Om Desai', 'Kunal Shah', 'Ritvik Pawar', 'Samar Khan', 'Dhruv Iyer', 'Parth More', 'Ayaan Sheikh', 'Harsh Jadhav'] }
};
// Bump when the script changes, so cached commentary is never reused for different deliveries.
const SCRIPT_VERSION = 2;
const overPatterns = [
  ['R1', 'R4', 'D', 'R2', 'R1', 'D'], ['R0', 'R1', 'R1', 'R4', 'R0', 'R2'],
  ['R1', 'R2', 'R0', 'R6', 'R1', 'R1'], ['R4', 'R0', 'R1', 'R0', 'R1', 'R2'],
  ['D', 'R1', 'R4', 'R2', 'R0', 'R1'], ['R2', 'R1', 'R1', 'R0', 'R4', 'R1'],
  ['R0', 'R0', 'R1', 'R2', 'R1', 'R4'], ['R6', 'R1', 'R0', 'R1', 'R2', 'R1']
];
function makeInningsScript(seed) {
  const result = [];
  const extras = new Map([[10, 'X'], [33, 'N'], [89, 'X'], [110, 'N']]);
  const byes = new Set([58]);
  for (let legalIndex = 0; legalIndex < 120; legalIndex++) {
    if (extras.has(legalIndex)) result.push(extras.get(legalIndex));
    const over = Math.floor(legalIndex / 6);
    const pattern = overPatterns[(over + seed) % overPatterns.length];
    // The chase falls short: every other over of the second innings has one fewer scoring shot.
    const held = seed === 1 && over % 2 === 0 && legalIndex % 6 === 1;
    // Five wickets spread across the innings; the rest are run-scoring and dot balls.
    if ([3, 7, 11, 15, 18].includes(over) && legalIndex % 6 === (seed % 2 ? 4 : 3)) result.push('W');
    else if (byes.has(legalIndex)) result.push('B');
    else result.push(held ? 'R0' : pattern[legalIndex % 6]);
  }
  return result;
}

function buildMatchScript() {
  const deliveries = [];
  [makeInningsScript(0), makeInningsScript(1)].forEach((script, index) => {
    const innings = index + 1;
    const batting = index === 0 ? teams.home : teams.away;
    const bowling = index === 0 ? teams.away : teams.home;
    // Five bowlers from the fielding side take turns: four overs each, never two in a row.
    const attack = bowling.players.slice(6);
    let legalBalls = 0, batterIndex = 0, nonStrikerIndex = 1, nextIn = 2;
    script.forEach(code => {
      const over = Math.floor(legalBalls / 6);
      const bowler = attack[over % attack.length];
      const batter = batting.players[batterIndex];
      let runs = 0, batRuns = 0, extras = 0, extraType = null, wicket = false, legal = true, wicketType = null;
      if (code[0] === 'R') { batRuns = Number(code.slice(1)); runs = batRuns; }
      if (code === 'W') { wicket = true; wicketType = 'caught'; }
      if (code === 'X') { runs = 1; extras = 1; extraType = 'wide'; legal = false; }
      if (code === 'N') { runs = 2; batRuns = 1; extras = 1; extraType = 'no-ball'; legal = false; }
      if (code === 'B') { runs = 1; extras = 1; extraType = 'bye'; }
      deliveries.push({ innings, over, ball: legalBalls % 6 + 1, battingTeam: batting.name, bowlingTeam: bowling.name,
        batter, nonStriker: batting.players[nonStrikerIndex], bowler, runs, batRuns, extras, extraType,
        wicket, wicketType, dismissed: wicket ? batter : null, legal });
      if (legal) legalBalls++;
      // The next player in replaces the striker. Wide and no-ball penalties are not run, so they do not change ends.
      const ran = extraType === 'bye' ? runs : batRuns;
      if (wicket) batterIndex = nextIn++;
      else if (ran % 2 === 1) [batterIndex, nonStrikerIndex] = [nonStrikerIndex, batterIndex];
      if (legal && legalBalls % 6 === 0) [batterIndex, nonStrikerIndex] = [nonStrikerIndex, batterIndex];
    });
  });
  return deliveries;
}
module.exports = { teams, buildMatchScript, SCRIPT_VERSION };

const teams = {
  home: { name: 'Delhi Falcons', players: ['Aarav Sharma', 'Rohan Mehta', 'Dev Malhotra', 'Kabir Singh', 'Ishaan Verma', 'Vihaan Rao', 'Arjun Nair', 'Yash Kapoor', 'Manav Gill', 'Reyansh Das', 'Aditya Bose'] },
  away: { name: 'Mumbai Mariners', players: ['Atharv Patil', 'Sai Kulkarni', 'Neel Joshi', 'Om Desai', 'Kunal Shah', 'Ritvik Pawar', 'Samar Khan', 'Dhruv Iyer', 'Parth More', 'Ayaan Sheikh', 'Harsh Jadhav'] }
};
const bowlers = { home: ['Ritvik Pawar', 'Samar Khan', 'Dhruv Iyer', 'Parth More'], away: ['Yash Kapoor', 'Manav Gill', 'Reyansh Das', 'Aditya Bose'] };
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
    // Five wickets spread across the innings; the rest are run-scoring and dot balls.
    if ([3, 7, 11, 15, 18].includes(over) && legalIndex % 6 === (seed % 2 ? 4 : 3)) result.push('W');
    else if (byes.has(legalIndex)) result.push('B');
    else result.push(pattern[legalIndex % 6]);
  }
  return result;
}

function buildMatchScript() {
  const deliveries = [];
  [makeInningsScript(0), makeInningsScript(1)].forEach((script, index) => {
    const innings = index + 1;
    const batting = index === 0 ? teams.home : teams.away;
    const bowling = index === 0 ? teams.away : teams.home;
    let legalBalls = 0, batterIndex = 0, nonStrikerIndex = 1;
    script.forEach(code => {
      const over = Math.floor(legalBalls / 6);
      const bowler = bowlers[index === 0 ? 'away' : 'home'][Math.floor(over / 2) % 4];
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
      if (wicket) batterIndex = Math.min(batterIndex + 1, batting.players.length - 1);
      else if (runs % 2 === 1) [batterIndex, nonStrikerIndex] = [nonStrikerIndex, batterIndex];
      if (legal && legalBalls % 6 === 0) [batterIndex, nonStrikerIndex] = [nonStrikerIndex, batterIndex];
    });
  });
  return deliveries;
}
module.exports = { teams, buildMatchScript };

// A simulated T20 thriller. The players are real; the match and every ball in it are invented.
const teams = {
  home: { name: 'India', players: ['Abhishek Sharma', 'Sanju Samson', 'Tilak Varma', 'Suryakumar Yadav', 'Hardik Pandya', 'Shivam Dube', 'Axar Patel', 'Arshdeep Singh', 'Kuldeep Yadav', 'Varun Chakravarthy', 'Jasprit Bumrah'] },
  away: { name: 'Australia', players: ['Travis Head', 'Mitchell Marsh', 'Josh Inglis', 'Cameron Green', 'Glenn Maxwell', 'Tim David', 'Marcus Stoinis', 'Nathan Ellis', 'Adam Zampa', 'Xavier Bartlett', 'Josh Hazlewood'] }
};
// Bump when the script changes: the demo restarts and cached commentary is not reused.
const SCRIPT_VERSION = 3;

// One line per over. Digits are runs off the bat; W caught, Wb bowled, Wl lbw, X wide, N no-ball, B bye.
const INDIA = [
  '4 0 6 1 4 1', '1 4 0 Wb 2 4', '6 1 X 1 4 0 1', '1 4 1 0 2 1', '4 6 0 1 W 1',
  '2 4 1 1 0 4', '1 B 2 0 1 4', '1 6 1 Wl 0 1', '2 1 4 1 1 2', '0 1 1 6 2 1',
  '4 1 0 1 1 1', '1 2 W 0 4 1', '1 X 1 4 2 1 1', '6 4 1 0 2 1', '0 1 Wb 1 1 4',
  '2 4 1 N 1 1 0', '1 W 1 2 4 1', '6 1 4 X 0 1 1', '1 4 W 6 2 1', '6 4 1 W 2 6'
];
const AUSTRALIA = [
  '4 4 0 6 1 4', '1 0 4 1 X 1 1', '0 W 1 4 2 0', '6 1 1 1 4 0', '1 1 Wb 0 4 1',
  '4 1 1 2 0 4', '1 B 0 2 1 1', '2 1 W 1 0 4', '1 4 1 1 6 0', '1 2 1 0 4 1',
  '6 1 1 2 1 1', '0 1 4 Wl 1 2', '6 X 4 1 0 2 1', '1 1 6 1 1 4', 'W 1 0 2 4 1',
  '6 4 1 1 0 2', '4 1 Wb 1 6 1', '2 N 4 1 1 0 4', '1 W 4 1 W 2', '6 4 W 6 1 1'
];
const WICKETS = { W: 'caught', Wb: 'bowled', Wl: 'lbw' };

function buildMatchScript() {
  const deliveries = [];
  [INDIA, AUSTRALIA].forEach((overs, index) => {
    const innings = index + 1;
    const batting = index === 0 ? teams.home : teams.away;
    const bowling = index === 0 ? teams.away : teams.home;
    // Five bowlers from the fielding side take turns: four overs each, never two in a row.
    const attack = bowling.players.slice(6);
    let legalBalls = 0, batterIndex = 0, nonStrikerIndex = 1, nextIn = 2;
    overs.join(' ').split(' ').forEach(code => {
      const over = Math.floor(legalBalls / 6);
      const bowler = attack[over % attack.length];
      const batter = batting.players[batterIndex];
      let runs = 0, batRuns = 0, extras = 0, extraType = null, wicket = false, legal = true, wicketType = null;
      if (/^\d$/.test(code)) { batRuns = Number(code); runs = batRuns; }
      if (WICKETS[code]) { wicket = true; wicketType = WICKETS[code]; }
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

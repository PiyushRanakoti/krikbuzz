function orderedReplay(replayedBalls, pendingBalls, since) {
  const bySeq = new Map();
  for (const ball of [...replayedBalls, ...pendingBalls]) if (ball.seq > since) bySeq.set(ball.seq, ball);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}
module.exports = { orderedReplay };

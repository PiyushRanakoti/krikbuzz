function nextPredictionTarget(latest, nextItem, position, scriptLength, loop) {
  let target = { innings: nextItem.innings, over: nextItem.over, loop: position >= scriptLength ? loop + 1 : loop };
  if (!latest) return target;
  if (latest.innings === 1 && latest.over === 19) return { innings: 2, over: 0, loop };
  if (latest.innings === 2 && latest.over === 19) return { innings: 1, over: 0, loop: loop + 1 };
  if (nextItem.innings === latest.innings && nextItem.over === latest.over) target.over = latest.over + 1;
  return target;
}
module.exports = { nextPredictionTarget };

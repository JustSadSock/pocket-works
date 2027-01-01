// Observe committed game transitions only. No client scores, reward ids or seat numbers.
export function assessPikoAwards(previous, next, actor) {
  const g = next?.game, old = previous?.game;
  if (!old || !g || previous.phase !== 'play' || previous.match !== next.match ||
      !Array.isArray(next.seats) || next.seats.length < 2) return [];
  const awards = [];
  const award = (index, id) => {
    const seat = next.seats[index];
    if (seat?.id && !seat.guest && !g.players[index].bot && seat.profile?.id)
      awards.push({playerId:seat.id, accountId:seat.profile.id, achievementId:'piko.' + id});
  };
  const i = next.seats.findIndex(s => s.id === actor);
  if (i < 0) return [];
  if (old.bankNo === g.bankNo && old.passed?.includes(i)) {
    const before = old.players[i].dream?.count || 0;
    const after = g.players[i].dream?.count || 0;
    if (after === before + 1 && after === 20) award(i, 'angler');
    if (after === before + 1 && after === 90) award(i, 'whale');
  }
  if (next.rev !== previous.rev + 1) return awards;
  // A substitute's automatic move must not count as the absent player's set.
  if (next.effect?.type === 'set' && next.effect.index === i &&
      old.turn === i && g.owner === i && g.lastSize === 4 && g.pot.length === old.pot.length + 4)
    award(i,'four');
  if (old.bank > 0 && old.owner >= 0 && g.bankNo === old.bankNo + 1 &&
      g.bank === 0 && next.effect?.power !== 6) award(old.owner, 'bank');
  if (next.phase === 'finished' && old.winner < 0 && g.winner >= 0 &&
      g.players[g.winner].score >= 100) award(g.winner, 'champion');
  return awards;
}

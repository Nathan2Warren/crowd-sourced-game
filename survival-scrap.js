// Scrap is shared by the whole squad. The score remains a separate record.
export function startFund(run, tick) {
  Object.assign(run, {runId:tick, scrap:120, purchases:0});
}

// Every successful spend advances the version. Two teammates acting on the
// same offer cannot buy it twice, even if both packets arrive on one tick.
export function spendScrap(run, player, order, quote) {
  if (!['ready','active'].includes(run.phase) || !player.life.hp) return 'Only living survivors can spend scrap during a run.';
  if (order.runId !== run.runId || order.purchases !== run.purchases) return 'Squad funds changed. Try again.';
  const offer = quote();
  if (typeof offer === 'string') return offer;
  if (!offer || !Number.isSafeInteger(offer.cost) || offer.cost <= 0) return 'Unavailable.';
  if (offer.cost > run.scrap) return 'Need ' + (offer.cost - run.scrap) + ' more scrap.';
  offer.apply();
  run.scrap -= offer.cost;
  run.purchases++;
  return offer.message;
}

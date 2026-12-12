import {supplies, supplyOffer} from './public/survival-offers.js';

export function equipSquadPerks(player, upgrades) {
  player.life.survivalGuard = upgrades.guard;
  player.life.survivalRecovery = upgrades.recovery;
}

export function quoteSupply(run, players, itemId, tick) {
  const item = supplies.find(item => item.id === itemId);
  if (!item) return 'Unknown supply.';
  const living = [...players.values()].filter(p => p.life.hp > 0);
  const {rank, cost, reason} = supplyOffer(run, item, living.some(p => p.life.hp < 100));
  if (reason) return reason;
  const upgrade = item.prices.length > 1;
  return {
    cost,
    message: item.name + (upgrade ? ' rank ' + (rank + 1) : '') + ' for the squad · −' + cost + ' scrap',
    apply() {
      if (upgrade) run.upgrades[itemId] = rank + 1;
      if (itemId === 'shelter') run.shelterWave = run.wave;
      for (const p of living) {
        if (upgrade) equipSquadPerks(p, run.upgrades);
        if (itemId === 'aid') p.life.hp = Math.min(100, p.life.hp + 40);
        if (itemId === 'shelter') p.life.immuneUntil = Math.max(p.life.immuneUntil, tick + 150);
      }
    },
  };
}

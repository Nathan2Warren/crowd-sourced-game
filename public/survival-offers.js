// The room and the panel use the same prices. A rank lasts for this run.
export const supplies = [
  {id:'guard', name:'Guard', prices:[80,160,280], detail:'Take 10% less damage per rank.'},
  {id:'recovery', name:'Recovery', prices:[60,100,150], detail:'Start regenerating health 2s sooner per rank.'},
  {id:'salvage', name:'Salvage', prices:[100,180,300], detail:'Earn 3 extra scrap per defeat per rank.'},
  {id:'aid', name:'First aid', prices:[45], detail:'Restore 40 HP to each standing survivor.'},
  {id:'shelter', name:'Safe passage', prices:[90], detail:'Shield the squad for 5s. Once per wave.'},
];

export function supplyOffer(run, item, injured) {
  const rank = run.upgrades[item.id] ?? 0;
  const cost = item.prices[rank];
  if (cost == null) return {rank, reason:'Max rank'};
  if (item.id === 'aid' && !injured) return {rank, cost, reason:'Full health'};
  if (item.id === 'shelter' && run.shelterWave === run.wave) return {rank, cost, reason:'Used this wave'};
  return {rank, cost};
}

// Enemy identifiers and art cues are shared by the room and its viewers.
// Health and speed are multipliers on the current wave's common infected.
export const infectedTypes = {
  ordinary: {name:'Infected', tip:'Closes on the nearest survivor.'},
  reeler: {name:'Reeler', tip:'A taut cord pulls you out of position.'},
  vault: {name:'Vault', tip:'Crouches briefly before leaping and pinning.', speed:1.14},
  bloom: {name:'Bloom', tip:'A burst marks you for the horde.', hp:.8},
  seep: {name:'Seep', tip:'Step out of the warning circle before the pool forms.', speed:.88},
  hitch: {name:'Hitch', tip:'Latches on and steers a survivor.', hp:.85, speed:1.14},
  ram: {name:'Ram', tip:'Sidestep its straight rush or get carried away.', hp:1.6},
  sleeper: {name:'Sleeper', tip:'Dormant until disturbed. Its rage is short and fast.', hp:1.5},
  drifter: {name:'Drifter', tip:'Roams before a sudden sprint.', hp:1.5},
  brute: {name:'Brute', tip:'The heavy wave leader stomps in a wide circle.', hp:6, speed:.8},
  cinder: {name:'Cinder', tip:'Sealed gear keeps it from burning.'},
  rattle: {name:'Rattle', tip:'Its calls rally the nearby horde.'},
  mire: {name:'Mire', tip:'Crawls and splashes mud at close range.'},
  muffler: {name:'Muffler', tip:'Ignores calls and marks, pursuing the nearest survivor.', hp:1.2},
  guard: {name:'Guard', tip:'Front plating absorbs most direct hits.', speed:.9},
  courier: {name:'Courier', tip:'Flees at first and carries 25 extra scrap.', creditBonus:25},
  collector: {name:'Collector', tip:'Rare carrier with 50 extra scrap under its plating.', creditBonus:50, hp:1.6},
};

// Separate rotations keep early groups readable and later ones mixed.
// The first wave is always ordinary and a Brute never replaces a wave's
// final enemy. A slot means one spawn toward the existing wave goal.
const specialists = ['vault','bloom','reeler','seep','hitch','ram','sleeper','drifter'];
const uncommon = ['rattle','mire','cinder','courier','muffler','guard'];
export function infectedStrain(wave, slot) {
  if (wave === 1) return 'ordinary';
  if (slot === 0 && wave % 5 === 0) return 'brute';
  if (wave % 6 === 0 && slot === 1) return 'collector';
  if (slot % 5 === 0) return specialists[((wave - 2) * 2 + slot / 5) % specialists.length];
  if (slot % 5 === 2) return uncommon[((wave - 2) * 2 + (slot - 2) / 5) % uncommon.length];
  return 'ordinary';
}

import {infectedTypes} from './infected-roster.js';

const effects = {
  bloom:'Marked by Bloom', mire:'Mire splash', pin:'Pinned by Vault',
  pull:'Reeler is pulling you', ride:'Hitch is steering you', carry:'Ram is carrying you',
};
const warnings = {
  brute:'Stomp incoming', ram:'Charge incoming', reeler:'Incoming pull', vault:'Leap incoming',
  hitch:'Incoming latch', seep:'Watch the ground', bloom:'Burst incoming',
};

export function threatCue(run, npcs, local) {
  if (!run || run.phase !== 'active' || local.dead) return null;
  const effect = run.afflictions?.[local.id];
  if (effects[effect]) return {effect, label:effects[effect]};
  const enemy = npcs.find(n => n.action === 'windup' && n.victim === local.id && !n.dead && warnings[n.strain]);
  if (!enemy) return null;
  return {effect:'warning', label:infectedTypes[enemy.strain].name + ' · ' + warnings[enemy.strain]};
}

function fillGuide(container) {
  // Each row follows the eight game models rendered in infected-lineup.png.
  const groups = [
    ['Specialists', ['reeler','vault','bloom','seep','hitch','ram','sleeper','drifter']],
    ['Brute and uncommon', ['brute','cinder','rattle','mire','muffler','guard','courier','collector']],
  ];
  const headTops = [[15,12,12,13,20,16,13,14], [137,151,146,151,151,150,148,151]];
  for (const [row, [title, strains]] of groups.entries()) {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = title;
    section.append(heading);
    for (const [col, strain] of strains.entries()) {
      const entry = document.createElement('p');
      const portrait = document.createElement('i');
      portrait.style.backgroundPosition = (-5 - 58 * col) + 'px -' + headTops[row][col] + 'px';
      if (strain === 'cinder') portrait.style.backgroundPositionX = '-69px';
      portrait.setAttribute('aria-hidden','true');
      const name = document.createElement('b');
      name.textContent = infectedTypes[strain].name;
      entry.append(portrait, name, infectedTypes[strain].tip);
      section.append(entry);
    }
    container.append(section);
  }
}

export function setupThreats(pause, resume) {
  const alert = document.getElementById('infected-alert');
  const open = document.getElementById('infected-guide-open');
  const guide = document.getElementById('infected-guide');
  fillGuide(guide.querySelector('[data-roster]'));
  open.onclick = () => {
    pause();
    guide.showModal();
    guide.scrollTop = 0;
  };
  guide.addEventListener('close', () => {if (!guide.open) resume();});
  function clear() {
    alert.hidden = open.hidden = true;
    if (guide.open) guide.close();
  }
  return {
    clear,
    update(run, npcs, local) {
      const browsing = run?.phase === 'lobby' || run?.phase === 'finished';
      open.hidden = !browsing;
      if (guide.open && !browsing) guide.close();
      const cue = threatCue(run, npcs, local);
      alert.hidden = !cue;
      if (cue && alert.firstChild.textContent !== cue.label) {
        alert.dataset.effect = cue.effect;
        alert.firstChild.textContent = cue.label;
      }
    },
  };
}

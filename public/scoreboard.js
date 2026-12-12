import {goal, modes, teamColors, teamNames, teams} from './island-rules.js';
import {raceClock} from './marina-sprint.js';

const number = new Intl.NumberFormat('en-US');
const money = value => '$' + number.format(value);
const phases = {practice:'Warm-up', waiting:'Waiting', setup:'Setup', active:'Live', paused:'Paused', finished:'Final'};

// Only include visible stats. Movement and animation snapshots should not
// rebuild the table or change the scroll position while the board is open.
export function standings(players, id, {match, survival, racing, best}) {
  const rows = players.map(p => ({
    id:p.id, name:p.username || 'Player ' + p.id, self:p.id === id, team:p.team,
    kills:p.score?.kills ?? 0, deaths:p.score?.deaths ?? 0,
    health:p.dead ? 0 : Math.max(0, Math.round(p.hp ?? 0)),
  })).sort((a,b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
  if (match) {
    const status = match.winner ? teamNames[match.winner] + ' wins' : phases[match.phase];
    return {
      mode:modes[match.mode].name, status, target:'First to ' + money(goal),
      groups:teams.map(team => ({
        label:teamNames[team], color:teamColors[team], score:money(match.scores[team]),
        fraction:Math.min(1, match.scores[team] / goal), rows:rows.filter(row => row.team === team),
      })),
    };
  }
  if (survival) return {
    mode:'Zombie Survival', status:survival.wave ? 'Wave ' + survival.wave : 'Lobby',
    groups:[{label:'Squad', score:number.format(survival.score) + ' pts', rows}],
  };
  return {
    mode:racing ? 'Marina Sprint' : 'Free Roam', status:'Live',
    groups:[{label:racing ? 'Drivers' : 'Players', rows,
      score:racing && best != null ? 'Best ' + raceClock(best) : ''}],
  };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function roster(group) {
  const section = element('section', 'standings');
  if (group.color) section.style.setProperty('--side', group.color);
  const heading = element('div', 'side-heading');
  const alive = group.rows.filter(row => row.health > 0).length;
  heading.append(element('strong', '', group.label), element('span', '', alive + ' / ' + group.rows.length + ' alive'),
    element('b', '', group.score));
  section.append(heading);
  if (group.fraction != null) {
    const bar = element('div', 'score-progress');
    bar.style.setProperty('--progress', group.fraction * 100 + '%');
    section.append(bar);
  }
  if (!group.rows.length) {
    section.append(element('p', 'empty-side', 'Waiting for players'));
    return section;
  }
  const table = element('table');
  table.setAttribute('aria-label', group.label);
  const header = table.createTHead().insertRow();
  for (const title of ['#','Player','HP','Kills','Deaths','+/−','K/D']) {
    const cell = element('th', '', title);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  group.rows.forEach((player, index) => {
    const row = body.insertRow();
    if (player.self) row.classList.add('self');
    if (!player.health) row.classList.add('down');
    row.insertCell().textContent = index + 1;
    const name = element('th');
    name.scope = 'row';
    const identity = element('div', 'identity');
    identity.append(element('span', 'nickname', player.name));
    if (player.self) identity.append(element('small', '', 'You'));
    name.append(identity);
    row.append(name);
    const hp = row.insertCell();
    hp.append(element('span', '', player.health || 'Out'));
    const meter = element('i');
    meter.style.setProperty('--health', Math.min(100, player.health) + '%');
    hp.append(meter);
    const diff = player.kills - player.deaths;
    row.insertCell().textContent = player.kills;
    row.insertCell().textContent = player.deaths;
    const delta = row.insertCell();
    delta.textContent = (diff > 0 ? '+' : '') + diff;
    if (diff) delta.className = diff > 0 ? 'positive' : 'negative';
    row.insertCell().textContent = (player.kills / Math.max(1, player.deaths)).toFixed(2);
  });
  section.append(table);
  return section;
}

export function matchScoreboard(panel, map) {
  panel.querySelector('[data-map-name]').textContent = map;
  const list = panel.querySelector('[data-standings]');
  let previous;
  return (players, id, game) => {
    const board = standings(players, id, game);
    const key = JSON.stringify(board);
    if (key === previous) return;
    previous = key;
    panel.querySelector('[data-mode]').textContent = board.mode;
    panel.querySelector('[data-phase]').textContent = board.status;
    panel.querySelector('[data-target]').textContent = board.target ?? '';
    panel.querySelector('[data-count]').textContent = players.length + (players.length === 1 ? ' player' : ' players');
    list.replaceChildren(...board.groups.map(roster));
  };
}

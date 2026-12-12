import assert from 'node:assert/strict';
import {standings} from '../public/scoreboard.js';
import {goal} from '../public/island-rules.js';

const players = [
  {id:5, team:'lantern', hp:64.8, score:{kills:4, deaths:0}},
  {id:3, team:'brickell', hp:90, score:{kills:4, deaths:2}},
  {id:1, team:'lantern', hp:25, username:'Park', score:{kills:4, deaths:0}},
  {id:2, team:'brickell', dead:true, hp:0},
];
const match = {mode:'repo-wars', phase:'active', scores:{brickell:goal/2, lantern:goal/4}};
const board = standings(players, 5, {match});
assert.equal(board.mode, 'Repo Wars');
assert.deepEqual(board.groups.map(g => g.label), ['Brickell Avenue','Lantern Point']);
assert.deepEqual(board.groups.map(g => g.score), ['$2,500,000','$1,250,000']);
assert.deepEqual(board.groups.map(g => g.fraction), [.5,.25]);
assert.deepEqual(board.groups.map(g => g.rows.map(p => p.id)), [[3,2],[1,5]]);
assert.equal(board.groups[0].rows[1].health, 0);
assert.equal(board.groups[1].rows[0].name, 'Park');
assert.equal(board.groups[1].rows[1].name, 'Player 5');
assert.equal(board.groups[1].rows[1].health, 65);
assert.equal(board.groups[1].rows[1].self, true);
assert.deepEqual(players.map(p => p.id), [5,3,1,2], 'do not reorder network snapshots');

const solo = standings([players[0]], 5, {match:{...match,phase:'practice'}});
assert.equal(solo.status, 'Warm-up');
assert.equal(solo.groups[0].rows.length, 0);
const free = standings(players, 3, {});
assert.deepEqual(free.groups[0].rows.map(p => p.id), [1,5,3,2]);
assert.equal(free.groups[0].rows.filter(p => p.self).length, 1);
const coop = standings(players, 3, {survival:{wave:4,score:7200}});
assert.equal(coop.status, 'Wave 4');
assert.equal(coop.groups[0].score, '7,200 pts');
assert.equal(standings(players, 3, {racing:true, best:63420}).groups[0].score, 'Best 1:03.42');

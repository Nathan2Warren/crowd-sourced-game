import assert from 'node:assert/strict';
import {test} from 'node:test';
import {allyName} from '../public/ally-names.js';
import {volleyballMember} from '../public/volleyball-court.js';

test('team and co-op labels match the scoreboard, including guest names', () => {
  for (const team of ['brickell', 'lantern', 'survivors']) {
    const local = {id:1, team};
    const peer = {id:3, team};
    assert.equal(allyName(local, peer), 'Player 3');
    peer.username = 'Fox_42';
    assert.equal(allyName(local, peer), 'Fox_42');
    peer.team = 'other';
    assert.equal(allyName(local, peer), null);
  }
});

test('exclude self, NPCs, downed players and unassigned free-roam players', () => {
  const local = {id:1, team:'survivors'};
  assert.equal(allyName(local, local), null);
  assert.equal(allyName(local, {...local, id:'npc'}), null);
  assert.equal(allyName(local, {...local, id:2, dead:true}), null);
  assert.equal(allyName({id:1}, {id:2, username:'Fox_42'}), null);
});

test('only the doubles partner on the same court is an ally', () => {
  const courts = [{players:[1, 2, 3, 4]}, {players:[5, 6, 7, 8]}];
  const local = {id:3};
  const court = volleyballMember(courts, local.id);
  assert.equal(allyName(local, {id:4}, court), 'Player 4');
  assert.equal(allyName(local, {id:2}, court), null);
  assert.equal(allyName(local, {id:8}, court), null);
});

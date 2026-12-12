import assert from 'node:assert/strict';
import {test} from 'node:test';
import {threatCue} from '../public/survival-threats.js';

test('only the targeted survivor sees the warning and a current effect takes priority',()=>{
  const run={phase:'active',afflictions:{}}, local={id:3};
  const npcs=[{action:'windup',victim:3,strain:'ram'}];
  assert.match(threatCue(run,npcs,local).label,/Ram/);
  assert.equal(threatCue(run,npcs,{id:1}),null);
  run.afflictions[3]='mire';
  assert.equal(threatCue(run,npcs,local).effect,'mire');
  assert.equal(threatCue(run,npcs,{...local,dead:true}),null);
  run.phase='finished';
  assert.equal(threatCue(run,npcs,local),null);
});

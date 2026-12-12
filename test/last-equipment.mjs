import assert from 'node:assert/strict';
import {equipmentSelection} from '../public/arcade-melee.js';

let state={current:4,previous:undefined};
function choose(action){
  state=equipmentSelection(state.current,state.previous,action) ?? state;
  return state.current;
}

assert.equal(choose('KeyQ'),4,'no previous selection at spawn');
assert.equal(choose(4),4);
assert.equal(choose('KeyQ'),4);
assert.equal(choose(1),1);
assert.equal(choose(1),1);
assert.equal(choose('KeyQ'),4,'selecting the current slot twice preserves history');
assert.equal(choose('KeyQ'),1);
assert.equal(choose(8),8);
assert.equal(choose('tool'),1,'touch still cycles from the last slot to the first');
assert.equal(choose('KeyQ'),8);
assert.equal(choose(2),2,'a market equip counts as a new selection');
assert.equal(choose('KeyQ'),8);
assert.equal(choose('KeyQ'),2);
assert.equal(choose('tool'),3,'touch can leave the last two slots');
assert.equal(choose(0),3,'putting away equipment does not select a new slot');
assert.equal(choose('KeyQ'),2);

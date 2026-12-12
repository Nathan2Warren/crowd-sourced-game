import assert from 'node:assert/strict';
import {BREAKABLES,groundHeight} from '../public/world.js';
import {igniteStack,stepBurningStacks} from '../public/burning-stacks.js';

const world=()=>({doors:{},hp:Object.fromEntries(BREAKABLES.map(s=>[s.id,s.hp]))});
const [stack,other]=BREAKABLES,{id,x,z,radius}=stack,y=groundHeight(x,z);
{
  const w=world();
  assert(igniteStack(w,stack,5));
  assert.equal(w.hp[id],3);
  assert(!w.doors.groundFires);
  for(let t=5;t<=95;t++){
    assert(!igniteStack(w,stack,t),'contact cannot restart a running clock');
    stepBurningStacks(w,t);
    stepBurningStacks(w,t);
    assert.equal(w.hp[id],3-Math.floor((t-5)/30),'one HP per second');
  }
  assert(!w.doors.burningStacks);
  assert(!igniteStack(w,stack,96),'a cleared roadblock stays clear');
  assert.equal(w.hp[other.id],3);
}
{
  const w=world(),patch={x:x-radius-.4,y,z,radius:.5,until:12};
  w.doors.groundFires=[{...patch,y:y+3},{...patch,radius:.2},{...patch,until:10}];
  stepBurningStacks(w,10);
  assert(!w.doors.burningStacks,'other floors, distant or expired patches cannot ignite');
  w.doors.groundFires.push(patch);
  stepBurningStacks(w,11);
  const late=JSON.parse(JSON.stringify(w));
  assert.deepEqual(Object.keys(late.doors.burningStacks),[id]);
  assert.equal(late.doors.burningStacks[id].y,y);
  assert.equal(late.hp[id],3);
  stepBurningStacks(w,41);
  assert.equal(w.hp[id],2,'the stack continues after the patch expires');
  w.hp[id]=0;
  stepBurningStacks(w,42);
  assert(!w.doors.burningStacks,'another source cleared the roadblock');
}
{
  const w=world();
  igniteStack(w,stack,0);
  igniteStack(w,other,0);
  delete w.doors.burningStacks[other.id];
  stepBurningStacks(w,30);
  assert.equal(w.hp[other.id],3,'extinguished stacks stop taking damage');
  assert.equal(w.hp[id],2);
  stepBurningStacks(w,91);
  assert.equal(w.hp[id],2,'expired fires cannot deliver late damage');
  assert(!w.doors.burningStacks);
}

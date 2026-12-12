import assert from 'node:assert/strict';
import {spawn,stepPlayer} from '../public/world.js';

const dt=1/30;
const step=(state,input={})=>stepPlayer(state,input,dt,{});
const speed=s=>Math.hypot(s.vx,s.vz);
function land(state,input){
  for(let tick=0;!state.grounded && tick<30;tick++)state=step(state,input);
  assert(state.grounded);
  return state;
}
const start=spawn();
for(const vx of [4.6,7.4]){
  const launch=step({...start,vx,vz:0},{jump:true});
  assert(!launch.grounded);
  assert.equal(launch.vx,vx,'releasing on takeoff keeps momentum');
  assert.equal(land(launch).vx,vx,'coast without air braking');
  assert.equal(land(launch,{x:1,sprint:true}).vx,vx,'sprint cannot add speed in flight');
  const turn=land(launch,{z:1,sprint:true});
  assert(turn.z>start.z+.3 && turn.z<start.z+1,'allow a small correction');
  assert(turn.x>start.x+vx*.65,'a strafe preserves forward travel');
  const reverse=land(launch,{x:-1,sprint:true});
  assert(reverse.vx>0 && reverse.vx<vx,'opposite input brakes without reversing the jump');
  let s=launch;
  for(let i=0;i<30 && !s.grounded;i++){
    s=step(s,{x:Math.sin(i),z:Math.cos(i),sprint:true,jump:true});
    assert(speed(s)<=vx+1e-8,'rotating input and repeated jump presses cannot stack speed');
  }
}
const vertical=step(start,{jump:true});
const drift=land(vertical,{x:1,sprint:true});
assert(drift.x>start.x && drift.x<start.x+1,'no full-speed strafe after jumping in place');
const push=step(start,{jump:true,x:1,z:1});
assert(speed(push)>3 && speed(push)<4.6,'a standing push can reach a ledge');
const falling={...start,y:start.y+2,grounded:false,vx:3,vz:0};
assert.equal(step(falling).vx,3,'walking off a ledge preserves travel');
assert.equal(stepPlayer(falling,{z:1},0,{}).vz,0);
assert.equal(step(vertical,{z:.25}).vz,step(vertical,{z:1}).vz/4);
for(const parachute of ['packed','open']){
  const s=step({...falling,parachute},{z:1});
  assert.equal(s.vx,0);
  assert.equal(s.vz,parachute==='open'?3.6:2.3);
}

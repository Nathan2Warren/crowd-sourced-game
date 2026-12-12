import assert from 'node:assert/strict';
import {spawn,stepPlayer} from '../public/world.js';

const dt=1/30;
const step=(state,input={})=>stepPlayer(state,input,dt,{});
const speed=s=>Math.hypot(s.vx,s.vz);
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} should be ${b}`);
const start=spawn();
for(const sprint of [false,true]){
  const top=sprint?7.4:4.6;
  let straight=start,diagonal=start;
  for(let tick=0;tick<(sprint?5:3);tick++){
    straight=step(straight,{x:1,sprint});
    diagonal=step(diagonal,{x:1,z:1,sprint});
    close(speed(diagonal),speed(straight));
    assert(speed(straight)<=top);
  }
  assert(straight.vx>top*.95,'get up to pace within three walking or five sprinting ticks');
  straight=step(straight,{x:1,sprint});
  diagonal=step(diagonal,{x:1,z:1,sprint});
  close(straight.vx,top);
  close(speed(diagonal),top);
  let stop=straight,reverse=straight;
  for(let tick=0;tick<(sprint?3:2);tick++){
    stop=step(stop);
    reverse=step(reverse,{x:-1,sprint});
  }
  assert(reverse.vx<0 && stop.vx>0,'active braking changes direction before coasting stops');
  stop=step(stop);
  assert.equal(speed(stop),0);
  assert(stop.x-straight.x<(sprint?.39:.14));
  assert.equal(step(stop).x,stop.x);
}
for(const [stance,top] of [[undefined,4.6],['crouch',2.25],['prone',1.05]]){
  let state=start;
  for(let i=0;i<6;i++)state=step(state,{x:.3,z:.4,stance});
  close(speed(state),top*.5);
}
const run={...start,vx:7.4,vz:0};
assert.equal(stepPlayer(run,{},0,{}).vx,run.vx);
close(stepPlayer(run,{},dt/2,{}).vx,(run.vx+step(run).vx)/2);

import {BREAKABLES,groundHeight} from './world.js';

const interval=30;
const stacks=BREAKABLES.map(s=>({...s,y:groundHeight(s.x,s.z)}));

// Keep the clock on the stack, so repeated contact cannot add damage timers.
export function igniteStack(world,stack,tick){
  const {doors,hp}=world,{id,x,z,radius,height}=stack;
  if(!hp[id] || doors.burningStacks?.[id])return false;
  (doors.burningStacks??={})[id]={
    x,y:stack.y??groundHeight(x,z),z,radius,height,
    start:tick,next:tick+interval,until:tick+3*interval,
  };
  return true;
}

export function stepBurningStacks(world,tick){
  const {doors,hp}=world;
  if(!doors.burningStacks && !doors.groundFires)return;
  if(doors.groundFires)for(const stack of stacks){
    if(!hp[stack.id] || doors.burningStacks?.[stack.id])continue;
    for(const fire of doors.groundFires){
      // A patch has to touch the base on the same floor.
      if(tick>=fire.until || Math.abs(fire.y-stack.y)>.45)continue;
      const dx=stack.x-fire.x,dz=stack.z-fire.z;
      if(dx*dx+dz*dz>(stack.radius+fire.radius)**2)continue;
      igniteStack(world,stack,tick);
      break;
    }
  }
  const burning=doors.burningStacks;
  if(!burning)return;
  let active=false;
  for(const id in burning){
    const fire=burning[id];
    if(hp[id]>0 && tick>=fire.next && tick<=fire.until){
      hp[id]--;
      fire.next=tick+interval;
    }
    if(!hp[id] || tick>=fire.until)delete burning[id];
    else active=true;
  }
  if(!active)delete doors.burningStacks;
}

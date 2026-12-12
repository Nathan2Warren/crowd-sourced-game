import {groundHeight,solidTopAt,waterSurfaceAt} from './world.js';
import {igniteArea} from './district-fire.js';

// Keep the server limit within the renderer's existing ground flame pool.
// The tagged source stays off the wire, even after the thrower disconnects.
const limit=14;
const sources=new WeakMap();

export function lightGround(doors,at,source,tick,large){
  const {x,z}=at,y=groundHeight(x,z,at.y+.15,doors);
  if(!Number.isFinite(y) || Math.abs(at.y-y)>.12 || y<=waterSurfaceAt(x,z,y)+.03)return;
  const fires=doors.groundFires??=[];
  const radius=large?1.6:.9,until=tick+(large?180:120);
  for(const f of fires){
    if(f.shooter!==source.shooter || Math.abs(y-f.y)>.3 || (f.x-x)**2+(f.z-z)**2>.6**2)continue;
    f.until=Math.max(f.until,until);
    if(radius>f.radius){
      f.radius=radius;
      igniteArea(doors,f,radius,tick,source.team);
    }
    sources.set(f,source);
    return;
  }
  if(fires.length>=limit){
    let oldest=0;
    for(let i=1;i<fires.length;i++)if(fires[i].until<fires[oldest].until)oldest=i;
    fires.splice(oldest,1);
  }
  const f={x:+x.toFixed(2),y:+y.toFixed(2),z:+z.toFixed(2),radius,until,shooter:source.shooter};
  sources.set(f,source);
  fires.push(f);
  igniteArea(doors,f,radius,tick,source.team);
}

export function expireGroundFires(doors,tick){
  const fires=doors.groundFires;
  if(!fires)return;
  for(let i=fires.length-1;i>=0;i--)if(tick>=fires[i].until)fires.splice(i,1);
  if(!fires.length)delete doors.groundFires;
}

// Only test obstructions for nearby feet on the same surface. A wall between
// the patch and a character should stop contact, even at a thin shopfront.
export function fireContact(world,fire,feet){
  const dx=feet.x-fire.x,dz=feet.z-fire.z;
  if(Math.abs(feet.y-fire.y)>.45 || dx*dx+dz*dz>fire.radius**2)return;
  const y=Math.max(fire.y,feet.y)+.25;
  const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.2);
  for(let i=1;i<steps;i++){
    if(solidTopAt(fire.x+dx*i/steps,fire.z+dz*i/steps,world.hp,.12,y,world.doors)>y)return;
  }
  return sources.get(fire);
}

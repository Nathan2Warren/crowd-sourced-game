import {blocked, groundHeight, insideTravelArea, stepPlayer, waterSurfaceAt} from './public/world.js';
import {barricadeCost, repairCost, barricadeHP, halfSpan, barrierBetween, nearbyBarrier} from './public/survival-barricades.js';

// Bound snapshot cost on endless runs. The oldest panel rotates out when
// the squad builds beyond the limit, so it can still move across town.
const maxPanels=12;

export function installBarricades(world){
  const walls=world.survival.barricades=[];
  Object.defineProperty(world,'survivalBarred',{value:(from,to)=>!!barrierBetween(walls,from,to)});
}

function overlaps(a,b,halfWidth,halfDepth){
  if(Math.abs(a.y-b.y)>1.25)return false;
  const x=a.x-b.x, z=a.z-b.z, c=Math.cos(b.yaw), s=Math.sin(b.yaw);
  return Math.abs(x*c+z*s)<halfWidth && Math.abs(x*s-z*c)<halfDepth;
}

// All coordinates, prices, health and target eligibility come from the room.
export function barricadeOffer(world,player,npcs,repairId){
  const {survival:run,doors,hp}=world, walls=run.barricades;
  const {state:feet,yaw}=player, c=Math.cos(yaw), s=Math.sin(yaw);
  const front=nearbyBarrier(walls,feet,yaw);
  if(repairId!=null && front?.id!==repairId)return 'Face the damaged barricade to repair it.';
  for(const distance of [.5,1,1.5,2]){
    const x=feet.x+s*distance, z=feet.z-c*distance;
    if(blocked(x,feet.y,z,hp,doors,1.2))return 'Move to open ground.';
  }
  if(front){
    if(front.hp===barricadeHP)return 'Barricade already at full strength.';
    return {cost:repairCost,apply(){front.hp=barricadeHP;},message:'Barricade repaired.'};
  }
  const x=feet.x+s*2.25, z=feet.z-c*2.25;
  const y=groundHeight(x,z,feet.y+.3,doors);
  const panel={id:run.purchases+1,x,y,z,yaw,hp:barricadeHP};
  for(let i=-4;i<=4;i++){
    const offset=halfSpan*i/4, px=x+c*offset, pz=z+s*offset;
    const floor=groundHeight(px,pz,feet.y+.3,doors);
    if(!insideTravelArea(px,pz,.35) || Math.abs(floor-feet.y)>.3 || Math.abs(floor-y)>.14 ||
      floor<waterSurfaceAt(px,pz,floor) || blocked(px,floor,pz,hp,doors,1.2))return 'Find clear, level ground.';
    const point={x:px,y,z:pz};
    if(walls.some(w=>overlaps(point,w,halfSpan+.15,.52)))return 'Leave room between barricades.';
    if(world.traffic?.some(car=>overlaps(point,car,1.2,2.65)))return 'Move away from the vehicle.';
  }
  if(npcs.some(z=>z.life.hp && overlaps(z.state,panel,halfSpan+.25,.5)))return 'Infected in the way.';
  const recycle=walls.length>=maxPanels;
  return {cost:barricadeCost,apply(){
    if(recycle)walls.shift();
    walls.push(panel);
  },message:recycle?'Built a barricade and retired the oldest.':'Barricade built. Face it to repair.'};
}

export function attackBarrier(z,target,tick,world){
  const run=world.survival;
  if(!run?.barricades?.length)return false;
  // During a rush the target can sidestep, but the infected keeps its heading.
  const {x,y,z:depth}=z.state;
  const towards=z.action==='rush' || z.action==='leap'
    ? {x:x+Math.sin(z.aim),y,z:depth-Math.cos(z.aim)} : target.state;
  const reach=Math.hypot(towards.x-x,towards.z-depth)<=1.4 ? 1.4 : .8;
  const wall=barrierBetween(run.barricades,z.state,towards,reach);
  if(!wall)return false;
  if(!z.state.grounded)z.state=stepPlayer(z.state,{},1/30,world.hp,world);
  z.moving=false;
  z.yaw=Math.atan2(target.state.x-z.state.x,z.state.z-target.state.z);
  z.lastAdvance=tick;
  z.action=z.victim=z.actionUntil=undefined;
  if(tick>=z.nextBite){
    z.nextBite=tick+26;
    wall.hp-=(14+Math.min(run.wave,16))*(z.brute?3:1);
    if(wall.hp<=0)run.barricades.splice(run.barricades.indexOf(wall),1);
  }
  return true;
}

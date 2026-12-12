import {blocked, stepPlayer} from './public/world.js';
import {crewHelicopterKind,pilotJetKind} from './public/aircraft-fleet.js';
import {drivenRoad} from './public/rover.js';
import {crewBoat} from './public/patrol-boats.js';
import {damageActor} from './public/rivals.js';
import {infectedTypes} from './public/infected-roster.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const activeRange={vault:4.8, hitch:3.6, reeler:9, ram:8, bloom:3, seep:10, brute:2.8};
const holdDuration={pin:34, ride:49, pull:44, carry:24};

function onFoot(player, world) {
  const {state:s,id}=player;
  return s.grounded && !s.ride && !s.climb && !s.liftTravel && !s.onYacht && !player.life.fall &&
    !drivenRoad(world,id) && !crewBoat(world,id) && !crewHelicopterKind(world,id) && !pilotJetKind(world,id) &&
    world.tank?.driver!==id && world.tank?.gunner!==id && world.yacht?.driver!==id && world.yacht?.gunner!==id &&
    !world.traffic?.some(car=>car.takeover?.playerId===id);
}

// Check the route when starting and resolving a special, including a barrier
// built after the tell. Normal movement still uses the world's stepPlayer.
function clearRoute(a,b,world) {
  if(Math.abs(a.y-b.y)>1.4 || world.survivalBarred?.(a,b))return false;
  const n=Math.ceil(distance(a,b)/.45);
  for(let i=1;i<n;i++){
    const t=i/n;
    if(blocked(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t,world.hp,world.doors))return false;
  }
  return true;
}

function strike(p,damage,tick) {
  const hp=p.life.hp;
  damageActor(p,damage,tick);
  if(p.life.hp<hp)p.life.lastBiteTick=tick;
}

function action(z,type,until,victim) {
  z.action=type;
  z.actionUntil=until;
  z.victim=victim;
}
function release(z,tick) {
  action(z);
  z.nextSpecial=tick+120;
  z.nextBite=Math.max(z.nextBite,tick+12);
}

// Per-run state, kept separate from map residents and other rooms. Only the
// zone geometry and current survivor effects are included in snapshots.
export function infectedAbilities(state) {
  const marks=new Map();
  function clear(){
    marks.clear();
    state.zones=[];
    state.afflictions={};
  }
  clear();

  function zone(kind,feet,r,tick,duration){
    const {x,y,z}=feet;
    state.zones.push({kind,x,y,z,r,start:tick,end:tick+duration});
  }

  function pulse(kind,feet,r,tick,living,world){
    zone(kind,feet,r,tick,kind==='rattle'?60:20);
    if(kind==='rattle')return;
    for(const p of living){
      if(distance(p.state,feet)>r || !onFoot(p,world) || !clearRoute(feet,p.state,world))continue;
      if(kind==='stomp')strike(p,12+state.wave,tick);
      if(kind==='bloom' || kind==='mire')marks.set(p.id,{kind,end:tick+(kind==='bloom'?105:42)});
    }
  }

  function advance(players,tick,world){
    state.zones=state.zones.filter(effect=>tick<effect.end);
    state.afflictions={};
    for(const p of players.values()){
      delete p.state.infectedControl;
      if(!p.life.hp)continue;
      const mark=marks.get(p.id);
      if(mark && tick<mark.end)state.afflictions[p.id]=mark.kind;
      if(tick%15===0 && state.zones.some(zone=>zone.kind==='seep' && distance(p.state,zone)<=zone.r &&
        onFoot(p,world) && clearRoute(zone,p.state,world)))strike(p,5,tick);
    }
    for(const [id,mark] of marks)if(tick>=mark.end || !players.get(id)?.life.hp)marks.delete(id);
  }

  function targetFor(z,living){
    let nearest, best=Infinity;
    for(const p of living){
      if(!p.life.hp)continue;
      if(p.id===z.victim)return p;
      const marked=z.strain!=='muffler' && state.afflictions[p.id]==='bloom';
      const d=distance(z.state,p.state)*(marked?.25:1);
      if(d<best){nearest=p;best=d;}
    }
    return nearest;
  }

  function speed(z,target){
    const rallied=z.strain!=='muffler' && (state.afflictions[target.id]==='bloom' ||
      state.zones.some(zone=>zone.kind==='rattle' && distance(zone,z.state)<zone.r));
    return (infectedTypes[z.strain]?.speed??1)*(rallied?1.4:1);
  }

  function move(z,input,world){
    z.moving=!!(input.x || input.z);
    z.state=stepPlayer(z.state,input,1/30,world.hp,world,{swimmerSand:false});
  }

  // A fallen, interrupted or missing attacker releases control immediately.
  // Holds have a fixed end, a short immunity afterwards and never suppress
  // aiming or other survivor actions, even if there is nobody left to help.
  function hold(z,p,tick,world,range){
    if(tick>=z.actionUntil || z.life.hp<z.holdHp || p.id!==z.victim || !onFoot(p,world) ||
       (z.action!=='pull' && range>2.2) || !clearRoute(z.state,p.state,world) ||
       (z.action==='pull' && range<=1.25)){
      release(z,tick);
      return;
    }
    let x=0, dz=0;
    if(z.action==='pull'){
      x=(z.state.x-p.state.x)/range;
      dz=(z.state.z-p.state.z)/range;
    }else if(z.action!=='pin'){
      const yaw=z.aim+(z.action==='ride'?1.1*Math.sin((z.actionUntil-tick)*.16):0);
      x=Math.sin(yaw);dz=-Math.cos(yaw);
    }
    p.state.infectedControl={x,z:dz,sprint:z.action==='carry'};
    state.afflictions[p.id]=z.action;
    p.life.freeUntil=tick+60;
    move(z,z.action==='ride' || z.action==='carry' ? p.state.infectedControl : {},world);
  }

  function grab(z,p,type,tick,world,range){
    if(!onFoot(p,world) || tick<p.life.freeUntil || tick<p.life.immuneUntil || !clearRoute(z.state,p.state,world)){
      release(z,tick);
      return;
    }
    action(z,type,tick+holdDuration[type],p.id);
    z.holdHp=z.life.hp;
    strike(p,6+state.wave,tick);
    if(p.life.hp)hold(z,p,tick,world,range);
  }

  // Returns true only while this strain takes over normal chasing and biting.
  function act(z,p,range,tick,living,world){
    const kind=z.strain;
    if(!kind || kind==='ordinary' || z.state.swimming || z.crawling && kind!=='mire')return false;
    const here=z.state;
    if(z.action==='flee' || z.action==='rest' || z.action==='wander'){
      const sleeper=kind==='sleeper' || kind==='drifter';
      if(tick>=z.actionUntil || (sleeper && (range<4 || z.life.hp<z.maxHp))){
        action(z,sleeper?'rage':undefined,sleeper?tick+120:undefined);
      }else{
        const pace=z.action==='wander'?.23:z.action==='flee'?.82:0;
        if(z.action==='wander')z.yaw=z.infected+tick*.017;
        if(z.action==='flee')z.yaw+=Math.PI;
        move(z,{x:Math.sin(z.yaw)*pace,z:-Math.cos(z.yaw)*pace},world);
        return true;
      }
    }
    if(z.action==='rage'){
      if(tick>=z.actionUntil)action(z);
      else if(range>1.05){
        move(z,{x:Math.sin(z.yaw),z:-Math.cos(z.yaw),sprint:true},world);
        return true;
      }
    }
    if(kind==='rattle' && tick>=z.nextSpecial){
      pulse('rattle',here,10,tick,living,world);
      action(z,'call',tick+25);
      z.nextSpecial=tick+150;
    }
    if(z.action==='call' && tick>=z.actionUntil)action(z);
    if(kind==='mire' && range<2.5 && tick>=z.nextSpecial){
      pulse('mire',here,2.5,tick,living,world);
      z.nextSpecial=tick+90;
    }
    if(!activeRange[kind])return false;
    if(holdDuration[z.action]){
      hold(z,p,tick,world,range);
      return true;
    }
    if(!z.action){
      if(tick<z.nextSpecial || range>activeRange[kind] || !here.grounded || !onFoot(p,world) ||
         tick<p.life.immuneUntil || !clearRoute(here,p.state,world))return false;
      const duration=kind==='seep'?32:kind==='brute'||kind==='bloom'?30:24;
      action(z,'windup',tick+duration,p.id);
      z.aim=z.yaw;
      if(kind==='seep'){
        const {x,y,z:depth}=p.state;
        z.pool={x,y,z:depth};
        zone('warning',z.pool,2.3,tick,duration);
      }else if(kind==='brute' || kind==='bloom')zone('warning',here,kind==='brute'?3.2:4,tick,duration);
    }
    if(z.action==='windup'){
      z.yaw=z.aim;
      z.moving=false;
      if(tick<z.actionUntil)return true;
      if(kind==='seep'){
        if(clearRoute(here,z.pool,world))zone('seep',z.pool,2.3,tick,105);
      }else if(kind==='brute')pulse('stomp',here,3.2,tick,living,world);
      else if(kind==='bloom')pulse('bloom',here,4,tick,living,world);
      else if(kind==='reeler'){
        if(p.id===z.victim && range<=10 && range>1.25){
          grab(z,p,'pull',tick,world,range);
          return true;
        }
      }else{
        const leap=kind!=='ram';
        action(z,leap?'leap':'rush',tick+(leap?25:35),p.id);
        move(z,{x:Math.sin(z.aim),z:-Math.cos(z.aim),jump:leap,sprint:true},world);
        return true;
      }
      release(z,tick);
      return true;
    }
    if(z.action==='leap' || z.action==='rush'){
      z.yaw=z.aim;
      if(tick>=z.actionUntil)release(z,tick);
      else if(range<=1.25 && z.victim===p.id){
        grab(z,p,kind==='ram'?'carry':kind==='hitch'?'ride':'pin',tick,world,range);
      }else move(z,{x:Math.sin(z.aim),z:-Math.cos(z.aim),sprint:true},world);
      return true;
    }
    return false;
  }

  function defeated(z,tick,living,world){
    if(z.strain==='bloom')pulse('bloom',z.state,4,tick,living,world);
  }

  return {advance,clear,defeated,targetFor,speed,act,release};
}

import {sidewalkPace,curbWait} from './sidewalk-crossings.js';
import {stepPedestrianReaction} from './pedestrian-reactions.js';
import {outpostPatrols} from './outpost-patrols.js';
import {militaryPatrols} from './military-patrols.js';
import {brickellResidents} from './brickell-residents.js';
import {resortGuests} from './resort-guests.js';
// The server advances every actor's lifecycle on the same 30 Hz clock.
import { damageRover } from './rover.js';
import { vehicleContact } from './vehicle-contact.js';
import { CITY, groundHeight, stepPlayer, stanceBodyHeight } from './world.js';

import { startFall, advanceFall } from './falls.js';

const MAX_HP = 100;
const RESPAWN_TICKS = 90;
const SHIELD_TICKS = 60;
const patrols = [
  { id: 'rival-fern', name: 'Fern', points: CITY ? [[-7.55,8],[-7.55,16.2],[-8.25,13.7],[-8.25,8.1]] : [[-3.5, 8], [-2.8, 7.6], [-3.3, 6.7]] },
  { id: 'rival-rowan', name: 'Rowan', points: [[10, 13], [11, 12], [12, 13.5]] },
  ...(CITY ? [...brickellResidents,...militaryPatrols] : outpostPatrols),
];

export function newLife(tick, shield = true) {
  return { hp: MAX_HP, returnAt: 0, immuneUntil: shield ? tick + SHIELD_TICKS : 0 };
}

export function healthView(actor, tick) {
  const life = actor.life;
  const f = life.fall;
  const fall = f ? { cause: f.cause, yaw: f.yaw, speed: f.speed, age: (tick-f.started)/30,
started:f.started,
    settled: f.settled !== null, recovery: life.hp && f.settled !== null ? Math.min(1,(tick-f.settled)/16) : 0 } : null;
  const lostParts=life.lostParts && Object.fromEntries(Object.entries(life.lostParts).map(
    ([part,hit])=>[part,{...hit,age:Math.min(8,(tick-hit.tick)/30)}]));
  // The newest damaging hit seeds client ragdolls and wound effects. It stops
  // being sent once it is old and the body is no longer falling.
  const hit=life.impact, impact=hit && (f || tick-hit.tick<60) ? {...hit,age:(tick-hit.tick)/30} : undefined;
  return { ...(life.burn && {burning:true}), fall, ...(impact && {impact}), lostParts, deathKind:life.deathKind, lastShotTick:life.lastShotTick,lastBiteTick:life.lastBiteTick,hitSector:life.hitSector, hp: life.hp, maxHp: MAX_HP, dead: life.hp === 0,
    protected: tick < life.immuneUntil, respawnIn: Math.max(0, (life.returnAt - tick) / 30) };
}

const finite=v=>Number.isFinite(v) ? v : 0;
const centi=v=>Math.round(finite(v)*100)/100;
// One shared hit event: kind 'shot'|'melee'|'blast'|'vehicle', the hit part if
// known, the world contact point and the impulse velocity (m/s) it imparts.
export function recordImpact(actor,tick,{kind='shot',part,x,y,z,dx=0,dy=0,dz=0,speed}={}) {
  const s=actor.state;
  actor.life.impact={tick,kind,...(part && {part}),x:centi(x??s.x),y:centi(y??s.y+1.1),z:centi(z??s.z),
    dx:centi(dx),dy:centi(dy),dz:centi(dz),...(speed!=null && {speed:centi(speed)})};
}
// A bullet's push grows with its damage; a headshot snaps harder.
function shotImpulse(amount,direction,impact) {
  const flat=Math.hypot(direction.x||0,direction.z||0)||1;
  const push=Math.min(5.5,1.3+amount*.045)*(impact?.part==='head' ? 1.3 : 1)*(impact?.kind==='melee' ? .8 : 1);
  return {dx:(direction.x||0)/flat*push,dy:.25+Math.max(-.5,Math.min(.5,direction.y||0))*push,dz:(direction.z||0)/flat*push};
}

// Returns true only on the transition to zero, even if several shots arrive together.
// `impact` may carry kind, part and contact point; blasts also give dx/dy/dz.
export function damageActor(actor, amount, tick, direction, impact) {
  const life = actor.life;
  if (life.hp === 0 || tick < life.immuneUntil) return false;
  if(actor.infected && (actor.strain==='guard' || actor.strain==='collector') &&
     direction && impact?.kind!=='blast' && direction.x*Math.sin(actor.yaw)-direction.z*Math.cos(actor.yaw)<0){
    amount=Math.ceil(amount*.25);
  }
  if(!(amount>0))return false;
  if(life.survivalGuard)amount=Math.max(1,Math.round(amount*(1-.1*life.survivalGuard)));
  life.lastHurtTick=tick;
  life.hp = Math.max(0, life.hp - amount);
  if(direction || impact)recordImpact(actor,tick,{...impact,...(impact?.dx==null && direction && shotImpulse(amount,direction,impact))});
  if (life.hp !== 0) return false;
  if(actor.score)actor.score.deaths++;
  life.returnAt = tick + RESPAWN_TICKS;
  actor.moving = actor.sprint = false;
  const hit=(direction || impact) && life.impact?.tick===tick ? life.impact : null;
  const blast=hit?.kind==='blast';
  if (!life.fall) startFall(actor, tick, hit ? {x:hit.dx*(blast?.6:.55),z:hit.dz*(blast?.6:.55),y:blast?hit.dy*.6:1.2}
    : { x: Math.sin(actor.yaw || 0) * 1.5, z: -Math.cos(actor.yaw || 0) * 1.5, y: 1.2 }, 'defeat');
  return true;
}

// The room clock runs at 30 Hz. An actual hit resets the recovery cadence.
export function recoverPlayerHealth(player,tick){
  const life=player.life;
  if(life.hp<=0 || life.hp>=MAX_HP || life.lastHurtTick==null)return;
  const age=tick-life.lastHurtTick;
  const delay=300-60*(life.survivalRecovery??0);
  if(age>=delay && (age-delay)%15===0)life.hp=Math.min(MAX_HP,life.hp+1);
}

export function respawnDue(actor, tick) {
  return actor.life.hp === 0 && tick >= actor.life.returnAt;
}

function patrolStart(route) {
  const [x, z] = route.points[0];
  return { x, y: groundHeight(x, z), z, vy: 0, grounded: true };
}

export function newRivals({resort=false}={}) {
  const routes=CITY && resort ? [...patrols,...resortGuests] : patrols;
  return routes.map((route,index) => ({ sidewalk:CITY && index>=2 && !route.id.startsWith('military-guard-') ? sidewalkPace(index) : null, id: route.id, name: route.name, route, next: 1, pauseUntil: 0,
    state: patrolStart(route), yaw: Math.PI, moving: false, weapon: 1, life: newLife(0, false) }));
}

export function stepRivalLife(actor, tick, dt, hp, world) {
  if (respawnDue(actor, tick)) {
    actor.state = patrolStart(actor.route);
    actor.next = 1;
    actor.life = newLife(tick);
    delete actor.crossing;delete actor.checkingTraffic;delete actor.reaction;delete actor.escapeTrail;delete actor.panicCry;
    actor.pauseUntil = tick + 30;
  }
  if (advanceFall(actor,tick,dt,hp,world) || !actor.life.hp){delete actor.reaction;return true;}
  if(stepPedestrianReaction(actor,tick,dt,world)){delete actor.checkingTraffic;return true;}
  return false;
}

export function updateRival(actor, tick, dt, hp, world) {
  if(stepRivalLife(actor,tick,dt,hp,world))return;
  if(tick<actor.pauseUntil)return;
  const [x, z] = actor.route.points[actor.next];
  const dx = x - actor.state.x, dz = z - actor.state.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.12) {
    actor.next = (actor.next + 1) % actor.route.points.length;
    delete actor.crossing;delete actor.checkingTraffic;
    actor.pauseUntil = tick + (actor.sidewalk ? (actor.next===1 ? actor.sidewalk.pause : 3) : 55);
    actor.state.vx=actor.state.vz=0;
    actor.moving = false;
    return;
  }
  const heading=Math.atan2(dx,-dz);
  let speed=.17;
  if(actor.sidewalk){
    const turn=Math.atan2(Math.sin(heading-actor.yaw),Math.cos(heading-actor.yaw));
    actor.yaw+=Math.max(-dt*3.4,Math.min(dt*3.4,turn));
    if(curbWait(actor,tick,world)){
      actor.moving=false;actor.state.vx=actor.state.vz=0;actor.checkingTraffic=true;return;
    }
    delete actor.checkingTraffic;
    speed=actor.crossing ? Math.max(.32,actor.sidewalk.speed) : actor.sidewalk.speed;
    speed*=Math.max(.48,1-.34*Math.abs(turn));
  }else actor.yaw=heading;
  actor.moving = true;
  actor.state = stepPlayer(actor.state, { x: dx / distance * speed, z: dz / distance * speed }, dt, hp, world);
}

export function rivalView(actor, tick) {
  return { id: actor.id, name: actor.name, ...actor.state, yaw: actor.yaw,
    moving: actor.moving,...(actor.pursuedDog && {pursuedDog:actor.pursuedDog,sprint:actor.sprint}),...(actor.checkingTraffic && {checkingTraffic:true}), weapon: actor.weapon,...(actor.officer && {officer:true,searching:!actor.visible,targetId:actor.targetId,cruiserId:actor.cruiserId,sprint:actor.sprint}),...(actor.reaction && {reaction:actor.reaction.type}),...(actor.reaction?.type==='drenched' && {drenchedAt:actor.reaction.since}),...(actor.reaction?.type==='gunfire' && {sprint:actor.moving,panicCry:actor.panicCry}), ...(actor.partyEvac && {evacLook:actor.evacLook,reaction:'shipwreck',panicCry:actor.panicCry}), ...healthView(actor, tick),
    ...(actor.infected && {infected:actor.infected, maxHp:actor.maxHp, holstered:true, ...(actor.brute && {brute:true}),
      ...(actor.strain && actor.strain!=='ordinary' && {strain:actor.strain}),
      ...(actor.action && actor.life.hp && {action:actor.action,actionUntil:actor.actionUntil,victim:actor.victim})}) };
}

export function vehicleContacts(world, kind, before, actors, tick, dt, players, onPersonHit) {
  const vehicle = world[kind]??world.traffic?.find(car=>car.id===kind);
  const vx = (vehicle.x - before.x) / dt, vz = (vehicle.z - before.z) / dt;
  const helicopter=kind.startsWith('heli');
  const descent = helicopter ? Math.max(0, (before.y - vehicle.y) / dt) : 0;
  const speed = Math.hypot(vx, vz, descent);
  if (vehicle.wrecked || speed < 1.8) return;
  const hull=vehicle.model?{traffic:[vehicle]}:{[kind]:vehicle};
  const crew = [world.tank?.driver,world.tank?.gunner,...(world.traffic??[]).flatMap(car=>[car.driver,car.npcDriver,car.takeover?.npcId]),...['rover','rover2','rover3'].flatMap(kind=>[world[kind]?.driver,world[kind]?.gunner]),world.supercar?.driver,...['heli','heli2','heli3','heli4'].flatMap(kind=>[world[kind]?.pilot,world[kind]?.gunner]),...['jet','jet2','jet3'].map(kind=>world[kind]?.pilot),...(world.boats??[]).flatMap(b=>[b.driver,b.gunner])];
  for (const actor of actors) {
    if ((actor.officer && actor.targetId!==(vehicle.pilot??vehicle.driver)) || crew.includes(actor.id) || !actor.life.hp || actor.life.fall || tick < actor.life.immuneUntil) continue;
    const p = actor.state, dx = p.x - vehicle.x, dz = p.z - vehicle.z;
    // Use the walking hull immediately after the vehicle moves, before an
    // on-foot tick can push the target clear. Ignore surfaces moving away.
    const hit=vehicleContact(p.x,p.y,p.z,hull,CITY,stanceBodyHeight(p.stance));
    if(hit.depth<=.00001) continue;
    const approach=(vx*hit.dx+vz*hit.dz)/hit.depth;
    if(Math.max(approach,descent)<1.8) continue;
    if(!helicopter)onPersonHit?.(world,vehicle,actor,tick);
    const outward = descent / Math.max(.1, Math.hypot(dx, dz));
    const impulse = { x: vx * 1.25 + dx*outward, z: vz * 1.25 + dz*outward, y: 1 + speed*.53 };
    recordImpact(actor,tick,{kind:'vehicle',x:p.x-hit.dx/hit.depth*.3,y:p.y+.55,z:p.z-hit.dz/hit.depth*.3,
      dx:impulse.x,dy:impulse.y,dz:impulse.z,speed});
    startFall(actor, tick, impulse, kind);
    if(damageActor(actor,Math.round(speed*18),tick)){
      const driver=actors.find(p=>p.id===(helicopter?vehicle.pilot:vehicle.driver));
      if(driver?.score && driver!==actor){
        driver.score.kills++;
        world.wanted?.record(world.wanted.session(driver),actor.officer?'officer':'defeat',tick);
      }
    }
    if (!helicopter && vehicle.hp>0) {
      // A knocked-down person cannot register another impact while the car overlaps.
      damageRover(world,1,players,kind);
      if (vehicle.wrecked) break;
    }
  }
}

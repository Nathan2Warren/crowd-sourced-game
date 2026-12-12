import {blocked, groundHeight, insideTravelArea, stepPlayer, waterSurfaceAt} from './public/world.js';
import {damageActor, newLife} from './public/rivals.js';
import {advanceFall, startFall} from './public/falls.js';
import {startFund} from './survival-scrap.js';
import {equipSquadPerks} from './survival-shop.js';
import {attackBarrier} from './survival-barricades.js';
import {infectedAbilities} from './infected-abilities.js';
import {infectedStrain,infectedTypes} from './public/infected-roster.js';

export function squadSpawn(id) {
  const x = -20 + ((id-1)%4), z = -210 + Math.floor((id-1)/4);
  return {x, z, y:groundHeight(x,z), vy:0, grounded:true};
}

function restore(player, tick) {
  player.state = squadSpawn(player.id);
  player.life = newLife(tick);
  player.team = 'survivors';
  player.score = {kills:0, deaths:0, team:player.team};
  player.weapon = 1;
  player.holstered = player.moving = player.sprint = false;
  player.yaw = player.fireReady = 0;
  player.inputs.length = 0;
  player.ack = player.lastSeq;
  delete player.meleeSwing;
  player.launcherLock = null;
}

// Every fifth wave is led by a Brute. Quick kills chain a combo multiplier.
export const bruteEvery=5, comboTicks=90, maxCombo=5;
export const comboMultiplier=combo=>1+.5*(Math.min(maxCombo,Math.max(1,combo))-1);

// records outlives each run's world, so Play again keeps the squad's best.
export function zombieSurvival(records={best:0,bestWave:0}) {
  const state = {phase:'lobby', wave:0, kills:0, score:0, waveKills:0, goal:0, readyIn:0, combo:0, best:records.best, bestWave:records.bestWave, bonus:null};
  let comboUntil = 0;
  state.upgrades={guard:0,recovery:0,salvage:0};
  function join(player,tick) {
    restore(player,tick);
    equipSquadPerks(player,state.upgrades);
  }
  let spawned = 0, nextSpawn = 0, nextId = 0, startsAt = 0;
  const abilities=infectedAbilities(state);

  function finish() {
    abilities.clear();
    state.phase='finished';
    state.combo=0;
    if (state.score>state.best) {state.best=state.score; state.newBest=true;}
    state.bestWave=Math.max(state.bestWave,state.wave);
    Object.assign(records,{best:state.best,bestWave:state.bestWave});
  }

  function nextWave(tick) {
    abilities.clear();
    state.wave++;
    state.waveKills = spawned = 0;
    state.goal = 4 + 2*state.wave;
    state.brute = state.wave%bruteEvery===0;
    state.phase = 'ready';
    // Keep the initial countdown short. Give survivors time to shop after a clear.
    state.readyIn = state.wave === 1 ? 3 : 10;
    startsAt = tick + state.readyIn * 30;
    nextSpawn = startsAt;
  }

  // Look for clear approaches around the next survivor, rotating the first
  // direction each spawn so a squad on the move gets attacked from different sides.
  function approach(living, seed, world) {
    const target=living[(seed-1)%living.length].state;
    for (let i=0; i<16; i++) {
      const angle=seed*2.4 + i*Math.PI/4;
      const r=i<8 ? 13 : 7;
      const x=target.x+Math.sin(angle)*r, z=target.z+Math.cos(angle)*r;
      if (!insideTravelArea(x,z) || living.some(p=>Math.hypot(p.state.x-x,p.state.z-z)<5)) continue;
      const floor=groundHeight(x,z,target.y+1.8,world.doors);
      const water=waterSurfaceAt(x,z,target.y);
      const swimming=floor<water-.75;
      const y=swimming ? water-.72 : floor;
      if ((swimming && !target.swimming) || Math.abs(y-target.y)>3 || blocked(x,y,z,world.hp,world.doors)) continue;
      return {x,y,z,grounded:!swimming,vy:0,...(swimming && {swimming:true})};
    }
    return null;
  }

  function spawnZombie(position, tick, strain) {
    const id = ++nextId;
    const type=infectedTypes[strain];
    const maxHp = Math.round((65 + 10*(state.wave-1))*(type.hp??1));
    const action=type.creditBonus?'flee':strain==='sleeper'?'rest':strain==='drifter'?'wander':undefined;
    return {id:'infected-'+id, name:type.name, infected:id, ...(strain==='brute' && {brute:true}), yaw:0, moving:false, weapon:0,
      strain, nextSpecial:tick+18, creditBonus:type.creditBonus, crawling:strain==='mire',
      ...(action && {action,actionUntil:tick+(action==='flee'?75:180)}),
      life:{...newLife(tick,false), hp:maxHp}, maxHp, nextBite:tick+18,
      state:position, lastAdvance:tick, progressX:position.x, progressZ:position.z};
  }

  function advance(players, npcs, tick, world) {
    if (state.phase==='lobby' || state.phase==='finished') return;
    abilities.advance(players,tick,world);
    const living = [...players.values()].filter(p=>p.life.hp>0);
    // Resolve each death once, even if several players hit it on the same tick.
    for (let i=npcs.length-1; i>=0; i--) {
      const z = npcs[i];
      if (z.life.hp) continue;
      if (z.downAt===undefined) {
        abilities.defeated(z,tick,living,world);
        z.downAt = tick;
        state.kills++;
        state.waveKills++;
        state.scrap += (z.brute ? 50 : 10) + (z.creditBonus ?? 0) + 3*state.upgrades.salvage;
        state.combo = tick<=comboUntil ? state.combo+1 : 1;
        comboUntil = tick+comboTicks;
        const base = (z.brute?1000:100)*state.wave;
        state.score += Math.round(base*comboMultiplier(state.combo));
      }
      if (tick-z.downAt>=24) npcs.splice(i,1);
      else advanceFall(z,tick,1/30,world.hp,world);
    }
    if (!living.length) {finish(); return;}
    if (state.combo && tick>comboUntil) state.combo=0;
    if (state.phase==='ready') {
      state.readyIn = Math.max(0,Math.ceil((startsAt-tick)/30));
      if (tick<startsAt) return;
      state.phase='active';
    }
    if (state.waveKills>=state.goal) {
      // Clearing a wave pays a bonus, doubled if the whole squad is still standing.
      const flawless = [...players.values()].every(p=>p.life.hp>0);
      const bonus = 250*state.wave*(flawless?2:1);
      state.score += bonus;
      state.scrap += flawless ? 60 : 40;
      state.bonus = {wave:state.wave, points:bonus, flawless};
      for (const player of players.values()) {
        if (!player.life.hp) {
          const score = player.score;
          join(player,tick);
          player.score = score;
        }
      }
      nextWave(tick);
      return;
    }
    const cap = Math.min(14,2+living.length+state.wave);
    if (spawned<state.goal && tick>=nextSpawn && npcs.length<cap) {
      const position=approach(living,nextId+1+Math.floor(tick/30),world);
      if(position){
        // The Brute leads its wave so the squad sees it coming.
        npcs.push(spawnZombie(position,tick,infectedStrain(state.wave,spawned)));
        spawned++;
      }
      nextSpawn = tick + Math.max(5,30-2*state.wave);
    }
    for (const z of npcs) {
      if (!z.life.hp) continue;
      if (!z.crawling && (z.life.lostParts?.leftLeg || z.life.lostParts?.rightLeg)) {
        z.crawling=true;
        if (!z.life.fall) startFall(z,tick,{x:0,y:0,z:0},'lostLeg');
      }
      const falling=advanceFall(z,tick,1/30,world.hp,world);
      if(z.action && (falling || z.state.climb || z.state.swimming || z.crawling))abilities.release(z,tick);
      if (z.crawling && z.state.grounded) z.state.stance='prone';
      if (falling) continue;
      if(z.state.climb){
        z.state=stepPlayer(z.state,{},1/30,world.hp,world);
        z.lastAdvance=tick;
        continue;
      }
      const target=abilities.targetFor(z,living);
      if (!target) break;
      if (attackBarrier(z,target,tick,world)) continue;
      const dx=target.state.x-z.state.x, dz=target.state.z-z.state.z;
      const range=Math.hypot(dx,dz);
      z.yaw = Math.atan2(dx,-dz);
      if(abilities.act(z,target,range,tick,living,world))continue;
      const headingAshore=z.state.swimming && !target.state.swimming && range>.04;
      z.moving = range>1.05 || headingAshore;
      if (z.moving) {
        // Use the same terrain and wall collisions as the squad, including on bridges.
        // Prone movement uses the same 1.05 m/s cap as a crawling survivor.
        const speed = z.crawling ? .80 : (1.75+Math.min(2.8,(state.wave-1)*.27))/4.6*abilities.speed(z,target);
        let x=dx/range, zMove=dz/range;
        for (const other of npcs) {
          if (other===z || !other.life.hp) continue;
          const sx=z.state.x-other.state.x, sz=z.state.z-other.state.z;
          const gap=Math.hypot(sx,sz);
          if (gap>0 && gap<.62) {
            const push=(.62-gap)/gap;
            x+=sx*push;
            zMove+=sz*push;
          }
        }
        // Stagger shoreline probes across the wave; use the normal swimmer's ledge grab.
        const swimY=headingAshore && (tick+z.infected)%12===0 ? 1 : 0;
        // Shore-chasing infected use the existing ledge grab instead of
        // standing on the player's visual sand apron before they can climb.
        z.state=stepPlayer(z.state,{x:x*speed,z:zMove*speed,swimY},1/30,world.hp,world,{swimmerSand:false});
        if(Math.hypot(z.state.x-z.progressX,z.state.z-z.progressZ)>1){
          z.lastAdvance=tick;
          z.progressX=z.state.x;
          z.progressZ=z.state.z;
        }else if(tick-z.lastAdvance>300 && range>3){
          // An impassable route must not strand the last enemy of a wave.
          const position=approach(living,z.infected+Math.floor(tick/30),world);
          if(position)z.state=z.crawling && position.grounded ? {...position,stance:'prone'} : position;
          z.lastAdvance=tick;
        }
      }else{
        z.lastAdvance=tick;
        if(!z.state.grounded && !z.state.swimming)z.state=stepPlayer(z.state,{},1/30,world.hp,world);
      }
      if (!z.state.climb && range<=1.4 && Math.abs(target.state.y-z.state.y)<1.8 && tick>=z.nextBite) {
        const hpBefore = target.life.hp;
        damageActor(target,(9+2*state.wave)*(z.brute?2:1),tick);
        if (target.life.hp < hpBefore) target.life.lastBiteTick = tick;
        z.nextBite = tick+26;
      }
    }
    if (living.every(p=>!p.life.hp)) finish();
  }
  return {state, advance, join, start(players,tick) {
    if (state.phase!=='lobby' || !players.size) return false;
    startFund(state,tick);
    for (const p of players.values()) join(p,tick);
    Object.assign(state, {wave:0, kills:0, score:0, combo:0, bonus:null, newBest:false});
    nextWave(tick);
    return true;
  }};
}

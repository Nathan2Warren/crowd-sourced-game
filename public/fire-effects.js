import * as THREE from 'three';
import {flameFx} from './flame-fx.js';
import {burnScars} from './burn-scars.js';
import {charRemains} from './char-remains.js';
import {fireSite} from './district-fire.js';
import {groundHeight} from './world.js';

// All smoke uses the scene's existing bounded billboard pool; flames, the
// liquid stream, embers, scorch and the flicker light come from flameFx.
export function districtFireEffects(scene,puff,random){
  // Reserve four side flames and three top flames per breakable stack.
  const fx=flameFx(scene,{random,puff}),sheets=fx.tongues(36),actorSheets=fx.tongues(48+6*7),scars=burnScars(scene);
  const remains=charRemains(scene),floors=new Map();
  // Where the ash lies: the deck or pier top, else the ground under the site.
  function floorOf(site){
    let y=floors.get(site.id);
    if(y===undefined){
      y=site.y ?? groundHeight(site.x,site.z,site.kind==='timber'?2:1.5);
      if(!Number.isFinite(y))y=groundHeight(site.x,site.z,3);
      floors.set(site.id,y=Number.isFinite(y)?y:0);
    }
    return y;
  }
  // Collapsed houses already leave rubble; everything else leaves char.
  function drawRemains(doors,local,tick){
    const patches=[];
    for(const id in doors.fires){
      const f=doors.fires[id];
      if(f.stage!=='burned')continue;
      const site=fireSite(id);
      if(!site || site.kind==='house' || site.kind==='station')continue;
      const far=Math.hypot(local.x-site.x,local.z-site.z)-Math.max(site.w,site.d)/2;
      if(far>140)continue;
      const pad=site.kind==='timber'?0:site.kind==='tree'?1.3:.7;
      patches.push({x:site.x,y:floorOf(site),z:site.z,w:site.w+pad,d:site.d+pad,far,
        heat:remains.heat(tick,f.end),seed:(site.x*.37+site.z*.11)%1});
    }
    patches.sort((a,b)=>a.far-b.far);
    remains.draw(patches);
    // The closest fresh remains keep smouldering for a while.
    let smoke=0;
    for(const p of patches){
      if(smoke>=4 || p.far>70)break;
      if(p.heat<.25 || (sequence+smoke)%3)continue;
      smoke++;
      at.set(p.x+(random()-.5)*p.w*.6,p.y+.15,p.z+(random()-.5)*p.d*.6);
      velocity.set((random()-.5)*.25,.55+random()*.4,(random()-.5)*.25);
      puff(at,velocity.clone(),.3,1.1+p.heat*.6,1.6+random()*.8,0x3b3835,.38+p.heat*.2);
    }
  }
  const at=new THREE.Vector3(),velocity=new THREE.Vector3();
  let delay=0,sequence=0,focus=null,siteGlows=[];
  function pulse(shot){
    const dx=shot.to.x-shot.from.x,dy=shot.to.y-shot.from.y,dz=shot.to.z-shot.from.z;
    const length=Math.hypot(dx,dy,dz);
    if(length<.01)return;
    fx.stream(shot.shooter,shot.from,shot.to,shot.id);
    // Oily black smoke and a few hot wisps roll off the far end of the jet.
    for(let i=0;i<3;i++){
      const t=.74+.2*random();
      at.set(shot.from.x+dx*t,shot.from.y+dy*t+.2,shot.from.z+dz*t);
      velocity.set((random()-.5)*.5+dx/length*.6,.7+random()*.6,(random()-.5)*.5+dz/length*.6);
      if(i===0)puff(at,velocity.clone(),.16,.42,.22+random()*.12,0xffb35a,.62);
      else puff(at,velocity.clone(),.35,1.5+random()*.8,1.2+random()*.6,i===1?0x2b2826:0x46403a,.58);
    }
  }
  let actorDelay=0,emitActors=false;
  function burningActor(actor,local){
    if(Math.hypot(actor.x-local.x,actor.z-local.z)>55)return;
    const prone=actor.stance==='prone',height=prone?.28:actor.stance==='crouch'?.8:1.12;
    // Flames climb from the clothing at waist height and lick past the head.
    fx.blaze(actorSheets,actor.x,actor.y+height*(prone?.2:.38),actor.z,
      {width:prone?.95:.62,height:height*(prone?1.5:1.05),heat:1.05,smoke:0,sparks:1.4,light:.9});
    if(!emitActors)return;
    at.set(actor.x+(random()-.5)*.3,actor.y+height*1.25,actor.z+(random()-.5)*.3);
    velocity.set((random()-.5)*.3,.9+random()*.6,(random()-.5)*.3);
    if((sequence+actor.x*7|0)%2)puff(at,velocity.clone(),.22,.95,.9+random()*.4,0x34302c,.58);
    else puff(at,velocity.clone(),.14,.30,.30,0xff9a45,.75);
  }
  function update(doors,local,dt,tick){
    focus=local;fx.update(dt,doors?.groundFires,tick,local);actorSheets.begin();
    for(const id in doors?.burningStacks){
      const {x,y,z,height,radius,until}=doors.burningStacks[id];
      if(tick>=until || (x-local.x)**2+(z-local.z)**2>82*82)continue;
      // The mesh shrinks toward 78% height as the stack loses health.
      fx.blaze(actorSheets,x,y+height*.78,z,{width:radius*1.7,height:1+radius*.7});
      for(let k=0;k<4;k++){
        const angle=k*Math.PI/2;
        actorSheets.add(x+Math.cos(angle)*radius*.9,y+.08,z+Math.sin(angle)*radius*.9,
          radius*.85,height*(.87+.13*Math.sin(fx.time*6+k)),1);
      }
    }
    actorDelay-=dt;emitActors=actorDelay<=0;
    if(emitActors)actorDelay=.12;
    for(const g of siteGlows)fx.glow(g.x,g.y,g.z,g.strength);
    if(!doors?.fires){siteGlows=[];sheets.begin();sheets.finish();scars.begin();scars.finish();remains.draw([]);return;}
    delay-=dt;if(delay>0)return;
    delay=.12;sequence++;sheets.begin();scars.begin();siteGlows=[];
    drawRemains(doors,local,tick);
    const active=Object.entries(doors.fires).filter(([,v])=>v.stage==='burning' && Math.hypot(local.x-v.x,local.z-v.z)<82)
      .sort(([,a],[,b])=>Math.hypot(local.x-a.x,local.z-a.z)-Math.hypot(local.x-b.x,local.z-b.z)).slice(0,3);
    for(const [id,f] of active){
      const site=fireSite(id),house=site.kind==='house',station=site.kind==='station',spread=f.level;
      siteGlows.push({x:f.x,y:Math.max(1,f.y),z:f.z,strength:.8+spread*.35});
      const alongX=house && Math.abs(f.z-site.z)/site.d>Math.abs(f.x-site.x)/site.w;
      if(house)scars.add(site,f,alongX);
      // Fire travels along the siding from the point of impact. Give the
      // sheets a little clearance so the facade cannot hide their centers.
      const ox=house&&!alongX?Math.sign(f.x-site.x)*.18:0;
      const oz=house&&alongX?Math.sign(f.z-site.z)*.18:0;
      for(let k=0;k<2+spread*2;k++){
        const u=k/(1+spread*2)-.5;
        let x=f.x,z=f.z,y=Math.max(.87,f.y-.63),size=1;
        if(house){
          const span=spread*(1.45+spread*.48);
          x=alongX?THREE.MathUtils.clamp(x+u*span,site.x-site.w/2,site.x+site.w/2):x+ox;
          z=alongX?z+oz:THREE.MathUtils.clamp(z+u*span,site.z-site.d/2,site.z+site.d/2);
          y+=Math.abs(u)*spread*.20;size=1.19;
        }else if(station){
          x=spread===1?f.x+u*.82:site.x+(k%2?3.7:-3.7)+u*1.2;
          z=site.z+.62-(k%3)*.46;y=1;size=1.06;
        }else{x+=u*.9;z+=Math.sin(k*3.1)*.20;size=.77;}
        const variation=.82+.18*Math.sin(k*9.8);
        sheets.add(x,y,z,size*(.46+spread*.31),size*(.54+spread*.91)*variation,.85+spread*.12);
        if(k===0 && spread>1)fx.embers(at.set(x,y+size*spread*.6,z),1,{spread:.8,lift:2});
      }
      for(let j=0;j<spread+1;j++){
        let x=f.x,y=f.y,z=f.z;
        if(house && j>0){
          const eastWest=Math.abs(f.x-site.x)/site.w>Math.abs(f.z-site.z)/site.d;
          const drift=Math.sin((sequence%13+j)*2.4)*spread*.8;
          if(eastWest)z=THREE.MathUtils.clamp(z+drift,site.z-site.d/2,site.z+site.d/2);
          else x=THREE.MathUtils.clamp(x+drift,site.x-site.w/2,site.x+site.w/2);
          y+=random()*spread*.72;
        }else if(station && j>0){
          x=site.x+(j%2?3.7:-3.7);z=site.z+(random()-.5)*1.05;y=1.17+j*.2;
        }
        at.set(x+(random()-.5)*.42,Math.max(1,y-.22),z+(random()-.5)*.46);
        velocity.set(.12,1.4+random()*.98,.05);
        puff(at,velocity.clone(),.46+spread*.16,.30+spread*.21,.42+random()*.24,0xf05d22,.89);
        at.y-=.16;velocity.y=1.8;
        puff(at,velocity.clone(),.28+spread*.09,.18+spread*.09,.34,0xffc75a,.98);
        if((house || station) && spread>1 && (sequence+j)%4===0){
          // Light flakes peel away from the hot face and drift down through
          // the flame front, then a darker billow rolls out at eave height.
          at.y+=.65+spread*.48;velocity.set(.46+random()*.40,-.24-random()*.46,.16);
          puff(at,velocity.clone(),.07,.045,.71,0xffc476,.92);
          velocity.set(.75+random()*.40,.78+random()*.40,.23);
          puff(at,velocity.clone(),.45,1.4+spread*.25,1.10,0x494746,.50);
        }else if((sequence+j)%2===0){
          at.y+=.78;velocity.set(.38+random()*.2,1.3+random()*.6,.12);
          puff(at,velocity.clone(),.35+spread*.14,1.00+spread*.50,1.42+random()*.65,0x534f48,.59);
        }
      }
    }
    sheets.finish();scars.finish();
  }
  // A small licking flame that follows a hot-streak basketball.
  function hotBall(point,local){
    if(Math.hypot(point.x-local.x,point.z-local.z)>55)return;
    fx.blaze(actorSheets,point.x,point.y-.08,point.z,{width:.3,height:.42,heat:1,smoke:0,sparks:1.8,light:.55});
  }
  return {pulse,update,burningActor,hotBall,pilot:point=>fx.pilot(point),finishActors(){actorSheets.finish();fx.finish(focus);},fx};
}

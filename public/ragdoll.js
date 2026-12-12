import {infectedLook,poseInfected} from './zombie-view.js';
import {poseBeachClub} from './beach-club-cast.js';
import {poseCabaret} from './club-lucero-dance.js';
import {civilianLooks,beachStaffLooks,cabaretLooks} from './civilian-style.js';
import {crewBoat} from './patrol-boats.js';
import {Vector3} from 'three';
import {createRangerRig,poseRig} from './ranger-pose.js';
import {MAP,CITY,groundHeight,solidTopAt} from './world.js';
import {vehicleContact} from './vehicle-contact.js';

export const J={hipL:0,hipR:1,shoulderL:2,shoulderR:3,head:4,elbowL:5,elbowR:6,
  wristL:7,wristR:8,kneeL:9,kneeR:10,ankleL:11,ankleR:12,toeL:13,toeR:14,back:15,pelvisBack:16};
const radius=[.125,.125,.13,.13,.157,.073,.073,.058,.058,.084,.084,.075,.075,.062,.062,.14,.105];
const inverseMass=[.67,.67,.55,.55,.84,1.4,1.4,2,2,.95,.95,1.3,1.3,1.6,1.6,.60,.8];
const frame=new WeakMap();
const difference=new Vector3();
export const pointSet=()=>radius.map(()=>new Vector3());
function at(out,node,x=0,y=0,z=0){out.set(x,y,z).applyMatrix4(node.matrixWorld);}
export function readJoints(rig,out) {
  rig.root.updateMatrixWorld(true);
  for(let side=0;side<2;side++){
    const l=rig.limbs[side];at(out[J.hipL+side],l.leg);at(out[J.shoulderL+side],l.arm);
    at(out[J.kneeL+side],l.knee);at(out[J.ankleL+side],l.ankle);
    at(out[J.toeL+side],l.ankle,0,-.078,-.145);at(out[J.elbowL+side],l.forearm);
    at(out[J.wristL+side],l.forearm,0,-.265);
  }
  at(out[J.head],rig.head,0,.155,-.008);at(out[J.back],rig.upper,0,1.26,.18);at(out[J.pelvisBack],rig.body,0,.975,.138);
}

// Keep advancing the live rig every tick so gait and foot placement stay in
// sync. Most poses never need world-space joints. Traverse the hierarchy once
// on the first query, leaving the previous sample's buffer intact for a tick.
function newFrame(){
  const state={rig:createRangerRig(),now:pointSet(),last:pointSet(),dirty:true};
  state.hit={
    indices:J,origin:{},
    get joints(){
      if(state.dirty){
        readJoints(state.rig,state.now);
        state.dirty=false;
      }
      return state.now;
    }
  };
  return state;
}

export function sampleRanger(actor,dt,world,tick=0) {
  if(!actor.life.hp || actor.life.fall)return;
  let state=frame.get(actor.life);
  if(!state) {
    state=newFrame();
    if(actor.infected)state.rig.civilian=civilianLooks[infectedLook(actor.infected)];
    if(actor.evacLook)state.rig.civilian=civilianLooks[actor.evacLook];
    if(actor.venue)state.rig.civilian=civilianLooks[actor.lookId]??beachStaffLooks[actor.lookId]??cabaretLooks[actor.id];
    frame.set(actor.life,state);
  }
  const swap=state.last;state.last=state.now;state.now=swap;
  const vehicle=world?.tank?.gunner===actor.id ? world.tank : crewBoat(world,actor.id)??world?.rover;
  const pose={...actor.state,id:actor.id,yaw:actor.yaw,weapon:actor.weapon,
    holstered:actor.infected ? true : actor.holstered,moving:actor.moving,sprint:actor.sprint,infected:actor.infected};
  poseRig(state.rig,pose,dt,
    vehicle?.driver===actor.id ? vehicle : null,vehicle?.gunner===actor.id ? vehicle : null,world?.doors);
  if(actor.infected)poseInfected(state.rig,pose,tick/30);
  if(actor.onDuty && !actor.reaction){
    if(actor.program.performer)poseCabaret(state.rig,actor.program,tick/30);
    else poseBeachClub(state.rig,actor.program,tick);
  }
  state.dirty=true;
  actor.hitPose=state.hit;
  const origin=state.hit.origin;
  origin.x=actor.state.x;origin.y=actor.state.y;origin.z=actor.state.z;
}


// Ragdolls are cosmetic and simulated by each browser, seeded from the
// server's impact event (life.impact). The server only moves the body's anchor.
const H=1/60, GRAVITY=19;
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function createRagdoll(live) {
  const points=live.map(p=>p.clone()),previous=live.map(p=>p.clone()),edges=[];
  // The packed torso keeps its volume. Limbs remain independent articulated chains.
  function link(a,b,min,max,stiffness=1){
    const length=points[a].distanceTo(points[b]);
    edges.push({a,b,min:min??length,max:max??length,stiffness});
  }
  function triangle(a,b,c){link(a,b);link(a,c);link(b,c);}
  triangle(J.hipL,J.hipR,J.pelvisBack);
  triangle(J.shoulderL,J.shoulderR,J.back);
  // A compliant waist couples the two body volumes without welding their pitch and twist.
  for(const hip of [J.hipL,J.hipR]){
    for(const shoulder of [J.shoulderL,J.shoulderR]){
      const span=points[hip].distanceTo(points[shoulder]);
      link(hip,shoulder,span*.95,span*1.03,.75);
    }
    link(hip,J.back,.31,.39);
  }
  link(J.pelvisBack,J.back,.24,.36);
  link(J.pelvisBack,J.shoulderL,.47,.60);link(J.pelvisBack,J.shoulderR,.47,.60);
  link(J.shoulderL,J.head,.304,.365);link(J.shoulderR,J.head,.304,.365);
  link(J.back,J.head,.39,.54);link(J.hipL,J.head,.63,.77);link(J.hipR,J.head,.63,.77);
  for(let i=0;i<2;i++){
    const hip=J.hipL+i,knee=J.kneeL+i,ankle=J.ankleL+i,toe=J.toeL+i;
    const shoulder=J.shoulderL+i,elbow=J.elbowL+i,wrist=J.wristL+i;
    link(hip,knee);link(knee,ankle);link(ankle,toe);link(shoulder,elbow);link(elbow,wrist);
    link(hip,ankle,.24,.795);link(knee,toe,.34,.54);link(shoulder,wrist,.115,.534);
    link(J.back,elbow,.22,.72);link(J.head,wrist,.19,1.15);link(J.back,wrist,.20,.97);
  }
  link(J.kneeL,J.kneeR,.15,.69);link(J.ankleL,J.ankleR,.13,1.1);
  return {points,previous,edges,floor:new Float64Array(points.length),onVehicle:new Uint8Array(points.length),
    fallSpeed:new Float64Array(points.length),quiet:0,asleep:false,carry:0,age:0};
}

// impact: {kind:'shot'|'melee'|'blast'|'vehicle'|'collapse', x,y,z contact point, dx,dy,dz impulse (m/s)}.
// Vehicles sweep the legs faster than the head, so the body pivots onto the hood;
// bullets push hardest at the joints nearest the wound; blasts throw outward and up.
export function applyImpact(rag,impact,seed=0) {
  const P=rag.points,O=rag.previous;
  const ix=impact.dx||0,iy=impact.dy||0,iz=impact.dz||0;
  if(!(Math.hypot(ix,iy,iz)>0))return;
  let feet=Infinity;for(const p of P)feet=Math.min(feet,p.y);
  const hips=difference.addVectors(P[J.hipL],P[J.hipR]).multiplyScalar(.5);
  const cx=Number.isFinite(impact.x)?impact.x:hips.x,cy=Number.isFinite(impact.y)?impact.y:hips.y,cz=Number.isFinite(impact.z)?impact.z:hips.z;
  const twist=Math.sin(seed*1.37)*.55,flat=Math.hypot(ix,iz)||1;
  for(let i=0;i<P.length;i++){
    const p=P[i],lift=Math.max(0,p.y-feet),low=1-smooth(.3,1.05,lift);
    let vx,vy,vz;
    if(impact.kind==='vehicle'){
      const k=.55+.75*low;
      vx=ix*k+iz/flat*twist*lift*1.2;vz=iz*k-ix/flat*twist*lift*1.2;vy=iy*(.55+.65*low);
    }else if(impact.kind==='blast'){
      let ox=p.x-cx,oz=p.z-cz;const d=Math.hypot(ox,oz)||1;ox/=d;oz/=d;
      const s=Math.hypot(ix,iz);
      vx=ix*(.75+.35*low)+ox*s*.25;vz=iz*(.75+.35*low)+oz*s*.25;vy=iy*(.8+.45*low);
    }else{
      const d2=(p.x-cx)**2+(p.y-cy)**2+(p.z-cz)**2,w=Math.exp(-d2/.08);
      const k=(impact.kind==='collapse' ? .55 : .22)+1.7*w;
      vx=ix*k;vy=iy*k;vz=iz*k;
      // Legs give way instead of the whole figure sliding like a plank.
      if(i===J.kneeL || i===J.kneeR){vx+=ix/flat*.35;vz+=iz/flat*.35;vy-=.9;}
      if(i===J.hipL || i===J.hipR || i===J.pelvisBack)vy-=.6;
    }
    O[i].x-=vx*H;O[i].y-=vy*H;O[i].z-=vz*H;
  }
  rag.asleep=false;rag.quiet=0;
}

const forward=new Vector3(),middle=new Vector3();
// Knees fold only backward and elbows only forward, relative to the pelvis and chest.
function hinge(P,a,joint,b,front,sign,stiffness){
  middle.addVectors(P[a],P[b]).multiplyScalar(.5);
  const off=((P[joint].x-middle.x)*front.x+(P[joint].y-middle.y)*front.y+(P[joint].z-middle.z)*front.z)*sign;
  if(off>=-.01)return;
  const push=(-.01-off)*stiffness*sign;
  P[joint].addScaledVector(front,push*.67);P[a].addScaledVector(front,-push*.17);P[b].addScaledVector(front,-push*.16);
}
function constrain(rag) {
  for(const {a,b,min,max,stiffness} of rag.edges){
    const p=rag.points[a],q=rag.points[b];
    difference.subVectors(q,p);const length=difference.length();
    if(length<1e-7 || (length>=min && length<=max))continue;
    const correction=(length-Math.min(max,Math.max(min,length)))*stiffness/(length*(inverseMass[a]+inverseMass[b]));
    p.addScaledVector(difference,correction*inverseMass[a]);q.addScaledVector(difference,-correction*inverseMass[b]);
  }
  const P=rag.points;
  forward.addVectors(P[J.hipL],P[J.hipR]).multiplyScalar(.5).sub(P[J.pelvisBack]);
  if(forward.lengthSq()>1e-6){forward.normalize();for(let i=0;i<2;i++)hinge(P,J.hipL+i,J.kneeL+i,J.ankleL+i,forward,1,.6);}
  forward.addVectors(P[J.shoulderL],P[J.shoulderR]).multiplyScalar(.5).sub(P[J.back]);
  if(forward.lengthSq()>1e-6){forward.normalize();for(let i=0;i<2;i++)hinge(P,J.shoulderL+i,J.elbowL+i,J.wristL+i,forward,-1,.3);}
}
function substep(rag,hp,world,anchor) {
  const P=rag.points,O=rag.previous;
  rag.age+=H;
  for(let i=0;i<P.length;i++){
    const p=P[i],old=O[i];difference.subVectors(p,old).multiplyScalar(.996);
    old.copy(p);p.add(difference);p.y-=GRAVITY*H*H;rag.fallSpeed[i]=(p.y-old.y)/H;
  }
  // Terrain, roofs and hulls are sampled once per step; the constraint passes reuse them.
  for(let i=0;i<P.length;i++){
    const p=P[i],old=O[i],r=radius[i];
    const top=solidTopAt(p.x,p.z,hp,r,p.y+r,world?.doors);
    let floor=Math.max(groundHeight(p.x,p.z),MAP.waterY-.08);
    if(top<=Math.max(old.y,p.y)+r+.075) floor=Math.max(floor,top);
    else {p.x=old.x;p.z=old.z;}
    const contact=world ? vehicleContact(p.x,p.y-r,p.z,world,CITY,r*2) : null;
    if(contact?.depth){p.x+=contact.dx;p.z+=contact.dz;}
    rag.onVehicle[i]=contact && contact.floor>floor ? 1 : 0;
    rag.floor[i]=contact ? Math.max(floor,contact.floor) : floor;
  }
  for(let pass=0;pass<6;pass++){
    constrain(rag);
    for(let i=0;i<P.length;i++){const f=rag.floor[i]+radius[i];if(P[i].y<f)P[i].y=f;}
  }
  let movement=0;
  for(let i=0;i<P.length;i++){
    const p=P[i],old=O[i];
    if(p.y<=rag.floor[i]+radius[i]+.003){
      // Coulomb friction lets a fast body tumble and slide before it stops; hoods are slicker.
      const vx=p.x-old.x,vz=p.z-old.z,v=Math.hypot(vx,vz);
      const slow=v>1e-7 ? Math.max(0,v*.97-(rag.onVehicle[i]?.28:.62)*GRAVITY*H*H)/v : 0;
      old.x=p.x-vx*slow;old.z=p.z-vz*slow;
      const impact=rag.fallSpeed[i];
      old.y=impact<-4.5 ? p.y+impact*.16*H : p.y;
    }
    movement=Math.max(movement,p.distanceToSquared(old));
  }
  // Late in the fall, keep the cosmetic body near the server's gameplay anchor.
  if(anchor && rag.age>1.2){
    const hx=(P[J.hipL].x+P[J.hipR].x)/2,hz=(P[J.hipL].z+P[J.hipR].z)/2;
    const dx=anchor.x-hx,dz=anchor.z-hz,d=Math.hypot(dx,dz);
    if(d>.8){const k=(d-.8)/d*Math.min(1,1.5*H);for(let i=0;i<P.length;i++){P[i].x+=dx*k;P[i].z+=dz*k;O[i].x+=dx*k;O[i].z+=dz*k;}}
  }
  rag.quiet=movement<.000004 ? rag.quiet+1 : 0;
  if((rag.quiet>=24 && rag.age>.7) || rag.age>14)rag.asleep=true;
}
// Advance on a fixed 60 Hz clock. `limit` caps catch-up after a hitch.
export function stepRagdoll(rag,dt,hp,world,anchor,limit=4) {
  if(rag.asleep)return false;
  rag.carry=Math.min(rag.carry+dt,limit*H);
  while(rag.carry>=H && !rag.asleep){rag.carry-=H;substep(rag,hp,world,anchor);}
  return true;
}
export function wakeRagdoll(rag){rag.asleep=false;rag.quiet=0;rag.age=Math.min(rag.age,1.2);}

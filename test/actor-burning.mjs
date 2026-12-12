import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition,fire,advanceThrowables,stepBurningActors}=await import('../public/expedition.js');
const {healthView,newLife}=await import('../public/rivals.js');
const {createWanted}=await import('../public/wanted.js');
const world=newExpedition();
const actor=(id,z)=>({id,life:newLife(0,false),state:{x:0,y:1,z,grounded:true},yaw:0});
const player=Object.assign(actor(1,15),{weapon:5,fireReady:0,score:{kills:0,deaths:0}});
const civilian=actor('test-walker',12),other=actor(2,10);
const players=new Map([[1,player],[2,other]]),npcs=[civilian];
const cast=t=>fire(world,player,{aimYaw:0,aimPitch:0},t,players,npcs);
const step=t=>stepBurningActors(world,players,npcs,t);
cast(10);step(10);
assert.equal(healthView(civilian,10).burning,true);
assert.equal(civilian.life.hp,92);
assert.equal(other.life.hp,100,'first pedestrian shields the one behind');
cast(16);step(16);assert.equal(civilian.life.hp,92,'refresh never stacks damage');
step(25);assert.equal(civilian.life.hp,84);
civilian.state.swimming=true;step(26);assert.equal(healthView(civilian,26).burning,undefined);
civilian.state.x=8;other.life.immuneUntil=50;
cast(40);step(40);assert.equal(other.life.hp,100);
cast(50);step(50);assert.equal(other.life.hp,92);
for(let t=51;t<=145;t++)step(t);
assert.equal(other.life.hp,52);assert.equal(healthView(other,145).burning,undefined);
other.life.hp=5;cast(146);step(146);step(147);
assert.equal(other.life.hp,0);assert.equal(player.score.kills,1);
// The capsule keeps its launch identity through contact and delayed damage.
function contact(target,replace=false){
  const room=newExpedition(),owner={...actor(1,15),team:'blue',weapon:6,fireReady:0,score:{kills:0,deaths:0}};
  const peers=new Map([[owner.id,owner]]),locals=[];
  if(typeof target.id==='number')peers.set(target.id,target);else locals.push(target);
  room.wanted=createWanted(room,peers);
  room.wanted.set(owner,true);
  fire(room,owner,{aimYaw:0,aimPitch:-.25},0,peers,locals);
  if(replace){
    room.wanted.set(owner,false);
    peers.set(owner.id,{...actor(owner.id,15),score:{kills:0,deaths:0}});
    room.wanted.set(peers.get(owner.id),true);
  }
  for(let i=0;i<110 && room.throwables;i++)advanceThrowables(room,peers,locals,i);
  assert(!room.throwables);
  return {room,owner,current:peers.get(owner.id),advance:t=>stepBurningActors(room,peers,locals,t)};
}
for(const replace of [false,true]){
  const target=actor(replace?2:'walker',12);
  target.life.hp=16;
  const {room,owner,current,advance}=contact(target,replace);
  const tick=room.shots.at(-1).tick;
  assert.equal(healthView(target,tick).burning,true);
  target.state.x=12; // Damage continues after leaving contact.
  advance(tick);advance(tick+14);assert.equal(target.life.hp,8);
  advance(tick+15);advance(tick+30);assert.equal(target.life.hp,0);
  assert.equal(owner.score.kills,1);
  assert.equal(current.score.kills,replace?0:1);
  assert.equal(room.wanted.session(current).heat,replace?0:2);
  assert(!target.life.burn);
}
for(const reason of ['team','shield','swimming']){
  const target=actor(2,12);
  if(reason==='team')target.team='blue';
  if(reason==='shield')target.life.immuneUntil=60;
  if(reason==='swimming')target.state.swimming=true;
  const {room,advance}=contact(target);
  advance(room.shots.at(-1).tick);
  assert(!target.life.burn,reason);
  assert.equal(target.life.hp,100,reason);
}
console.log('PASS actor ignition, damage cadence, protection, immersion, expiry and delayed defeat credit');

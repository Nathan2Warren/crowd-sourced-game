import assert from 'node:assert/strict';
import {test} from 'node:test';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {zombieSurvival}=await import('../zombie-survival.js');
const {infectedAbilities}=await import('../infected-abilities.js');
const {infectedTypes,infectedStrain}=await import('../public/infected-roster.js');
const {stepPlayer,groundHeight}=await import('../public/world.js');
const {damageActor,rivalView}=await import('../public/rivals.js');
const {stepBurningActors}=await import('../public/expedition.js');

function arena(strain,d) {
  const run=zombieSurvival(), world={hp:{},doors:{},survival:run.state};
  const p={id:1,inputs:[],lastSeq:0}, players=new Map([[1,p]]), npcs=[];
  run.start(players,0);
  run.advance(players,npcs,90,world);
  const z=npcs[0];
  Object.assign(z,{strain,nextSpecial:91,state:{x:-20,y:groundHeight(-20,-210+d),z:-210+d,grounded:true}});
  let tick=90;
  function step(){
    p.state=stepPlayer(p.state,{},1/30,world.hp,world);
    run.advance(players,npcs,++tick,world);
    // Isolate the first attack from the rest of the wave.
    npcs.splice(1);
  }
  return {run,p,z,players,world,step};
}

test('the endless rotation covers every strain, preserving the opening wave and Brute cadence',()=>{
  const seen=new Set();
  for(let wave=1;wave<=100;wave++){
    for(let i=0;i<4+2*wave;i++){
      const kind=infectedStrain(wave,i);
      if(wave<=6)seen.add(kind);
      if(wave===1)assert.equal(kind,'ordinary');
      assert.equal(kind==='brute',wave%5===0 && i===0);
      assert.ok(infectedTypes[kind]);
    }
  }
  assert.deepEqual(seen,new Set(Object.keys(infectedTypes)));
});

test('roles, opening behaviors and bonuses reach the room and visible state',()=>{
  const players=new Map([[1,{id:1,inputs:[],lastSeq:0}]]), npcs=[];
  const seen=new Set();
  // Start a fresh room and clear each enemy immediately.
  const game=zombieSurvival();
  const world={hp:{},survival:game.state};
  game.start(players,0);
  for(let tick=0;tick<8000 && game.state.wave<=6;tick++){
    game.advance(players,npcs,tick,world);
    for(const z of npcs)if(z.life.hp){
      const view=rivalView(z,tick);
      assert.equal(view.strain??'ordinary',z.strain);
      if(z.strain==='sleeper')assert.equal(view.action,'rest');
      if(z.strain==='drifter')assert.equal(view.action,'wander');
      if(z.strain==='mire')assert.equal(view.stance,'prone');
      if(z.strain==='courier'||z.strain==='collector'){
        assert.equal(view.action,'flee');
        assert.equal(z.creditBonus,z.strain==='courier'?25:50);
      }
      seen.add(z.strain);
      z.life.hp=0;
    }
  }
  assert.equal(game.state.wave,7);
  assert.deepEqual(seen,new Set(Object.keys(infectedTypes)));
});

for(const [kind,d,effect] of [['vault',3,'pin'],['reeler',6,'pull'],['hitch',3,'ride'],['ram',5,'carry']]){
  test(kind+' warns, connects and releases a solo survivor',()=>{
    const {p,z,run,step}=arena(kind,d);
    step();
    assert.equal(z.action,'windup');
    assert.equal(rivalView(z,91).victim,p.id);
    for(let i=0;i<65 && !p.state.infectedControl;i++)step();
    assert.equal(run.state.afflictions[p.id],effect);
    assert.ok(p.state.infectedControl);
    for(let i=0;i<55;i++)step();
    assert.equal(p.state.infectedControl,undefined);
    assert.equal(run.state.afflictions[p.id],undefined);
    if(kind==='reeler')assert.ok(p.state.z>-209);
    if(kind==='ram'||kind==='hitch')assert.ok(p.state.z<-211);
  });
}

test('a barrier placed during a windup cancels the pull, and damage breaks a hold',()=>{
  const blocked=arena('reeler',6);
  blocked.step();
  blocked.world.survivalBarred=()=>true;
  for(let i=0;i<25;i++)blocked.step();
  assert.equal(blocked.p.state.infectedControl,undefined);
  const open=arena('reeler',6);
  for(let i=0;i<25;i++)open.step();
  assert.ok(open.p.state.infectedControl);
  open.z.life.hp--;
  open.step();
  assert.equal(open.p.state.infectedControl,undefined);
});

test('pool and stomp attacks respect their warnings and the marked location',()=>{
  const pool=arena('seep',6);
  pool.step();
  assert.equal(pool.run.state.zones[0].kind,'warning');
  for(let i=0;i<31;i++)pool.step();
  assert.equal(pool.p.life.hp,100);
  pool.step();
  assert.equal(pool.run.state.zones[0].kind,'seep');
  for(let i=0;i<15;i++)pool.step();
  assert.ok(pool.p.life.hp<100);
  const stomp=arena('brute',2.6);
  stomp.step();
  stomp.p.state.z-=4;
  for(let i=0;i<30;i++)stomp.step();
  assert.equal(stomp.p.life.hp,100);
  assert.equal(stomp.run.state.zones[0].kind,'stomp');
});

test('burst marks and calls rally the horde except for insulated infected',()=>{
  const {p,z,world,players}=arena('bloom',2);
  const effects=infectedAbilities(world.survival);
  effects.defeated(z,100,[p],world);
  effects.advance(players,101,world);
  assert.equal(world.survival.afflictions[p.id],'bloom');
  const other={id:2,life:{hp:100},state:{...z.state,z:z.state.z+1}};
  assert.equal(effects.targetFor(z,[p,other]),p);
  z.strain='muffler';
  assert.equal(effects.targetFor(z,[p,other]),other);
  effects.advance(players,210,world);
  assert.deepEqual(world.survival.afflictions,{});
  z.strain='rattle';
  effects.act(z,p,2,210,[p],world);
  assert.equal(effects.speed(z,p),1.4);
  z.strain='muffler';
  assert.equal(effects.speed(z,p),1);
  z.strain='mire';
  z.nextSpecial=211;
  effects.act(z,p,2,211,[p],world);
  effects.advance(players,212,world);
  assert.equal(world.survival.afflictions[p.id],'mire');
});

test('rousing a dormant or wandering infected begins a brief rage',()=>{
  for(const [strain,action] of [['sleeper','rest'],['drifter','wander']]){
    const {z,step}=arena(strain,7);
    Object.assign(z,{action,actionUntil:270});
    step();
    assert.equal(z.action,action);
    z.life.hp--;
    step();
    assert.equal(z.action,'rage');
    assert.equal(z.actionUntil,212);
  }
});

test('plating is directional, and only Cinders shrug off a burn',()=>{
  const {world,z,players}=arena('guard',2);
  z.yaw=0;
  damageActor(z,20,91,{x:0,z:1});
  assert.equal(z.life.hp,z.maxHp-5);
  damageActor(z,20,92,{x:0,z:-1});
  assert.equal(z.life.hp,z.maxHp-25);
  z.strain='cinder';
  z.life.burn={next:93,until:120};
  stepBurningActors(world,players,[z],93);
  assert.equal(z.life.hp,z.maxHp-25);
  assert.equal(z.life.burn,undefined);
  z.strain='ordinary';
  z.life.burn={next:94,until:120};
  stepBurningActors(world,players,[z],94);
  assert.equal(z.life.hp,z.maxHp-33);
});

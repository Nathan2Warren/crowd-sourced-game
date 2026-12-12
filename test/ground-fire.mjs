import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

if(!process.env.GROUND_FIRE_TEST){
  for(const map of ['outpost','brickell']){
    const r=spawnSync(process.execPath,[process.argv[1]],{stdio:'inherit',
      env:{...process.env,GOY_THEFT_AUTO_MAP:map,GROUND_FIRE_TEST:map}});
    assert.equal(r.status,0,map);
  }
}else{
  const {advanceThrowables,fire,newExpedition,stepBurningActors}=await import('../public/expedition.js');
  const {BREAKABLES,groundHeight,CITY}=await import('../public/world.js');
  const {driveWater,fireEngine}=await import('../public/fire-engine.js');
  const {lightGround}=await import('../public/ground-fire.js');
  const {newLife}=await import('../public/rivals.js');
  const actor=(id,x,z)=>({id,yaw:0,life:newLife(0,false),state:{x,y:groundHeight(x,z),z,grounded:true}});
  function cast(weapon,x=0,z=15,aimPitch=-1.1){
    const world=newExpedition();
    const owner={...actor(1,x,z),weapon,fireReady:0,team:1,score:{kills:0,deaths:0}};
    const players=new Map([[1,owner]]);
    fire(world,owner,{aimYaw:0,aimPitch},0,players,[]);
    for(let t=0;t<110 && world.throwables;t++)advanceThrowables(world,players,[],t);
    return {world,players,owner,tick:world.shots.at(-1).tick};
  }
  function douse(world,{x,z}){
    const car=fireEngine(1,{x,z:z+4});
    car.driver=2;
    for(let t=10;t<21;t++)driveWater(world,car,{aimYaw:0,aimPitch:-.6,fire:true},t);
  }

  for(const weapon of [5,6]){
    const {world,players,owner,tick}=cast(weapon),{doors}=world;
    const [f]=doors.groundFires;
    assert.equal(f.until,tick+(weapon===5?120:180));
    assert.equal(f.radius,weapon===5?.9:1.6);
    assert.deepEqual(JSON.parse(JSON.stringify(doors)).groundFires,[f]);
    const guest=actor(2,f.x,f.z),friend=actor(3,f.x,f.z),shielded=actor(4,f.x,f.z);
    friend.team=1;shielded.life.immuneUntil=100;
    const upstairs=actor('upstairs',f.x,f.z),walker=actor('walker',f.x,f.z);
    upstairs.state.y+=3;
    for(const p of [guest,friend,shielded])players.set(p.id,p);
    const step=t=>stepBurningActors(world,players,[walker,upstairs],t);
    step(tick+1);
    for(const p of [owner,friend,shielded,upstairs])assert.equal(p.life.hp,100);
    for(const p of [guest,walker])assert.equal(p.life.hp,92);
    // A second fire can prolong the burn, but the original cadence survives.
    lightGround(doors,f,{shooter:10,team:1},tick+2,false);
    assert.equal(doors.groundFires.length,2);
    step(tick+2);
    assert.equal(guest.life.hp,92);
    guest.state.x+=5;
    walker.state.swimming=true;
    step(tick+3);
    assert(!walker.life.burn);
    step(tick+16);
    assert.equal(guest.life.hp,84);
    for(let t=tick+17;t<=tick+91;t++)step(t);
    assert(guest.life.burn);
    assert.equal(guest.life.hp,44,'seven half-second hits over 91 ticks of exposure and afterburn');
    step(tick+92);
    assert(!guest.life.burn);
    assert.equal(walker.life.hp,92);
    for(let t=tick+93;t<=f.until;t++)step(t);
    assert.equal(guest.life.hp,44);
    step(f.until+2);
    assert(!doors.groundFires);

    const stack=BREAKABLES[0],hit=()=>cast(weapon,stack.x,stack.z+4,weapon===5?0:-.2);
    const a=hit();
    assert(a.world.doors.burningStacks[stack.id]);
    assert(!a.world.doors.groundFires);
    for(let t=a.tick;t<=a.tick+90;t++)stepBurningActors(a.world,a.players,[],t);
    assert.equal(a.world.hp[stack.id],0);
    assert(!a.world.doors.burningStacks);
    const b=hit();
    douse(b.world,stack);
    assert(!b.world.doors.burningStacks);
    const c=cast(weapon);
    douse(c.world,c.world.doors.groundFires[0]);
    assert(!c.world.doors.groundFires);
    if(CITY)assert(!cast(weapon,90,-90).world.doors.groundFires,'no fires underwater');
  }
  assert(!cast(5,0,15,.8).world.doors.groundFires,'a miss leaves no patch');
  {
    const {world,players}=cast(5),[f]=world.doors.groundFires;
    const walker=actor('walker',f.x,f.z),rider=actor('rider',f.x,f.z);
    const car=fireEngine(1,{x:f.x,z:f.z+4});
    car.driver=4;
    world.traffic=[car,{npcDriver:rider.id}];
    const step=t=>stepBurningActors(world,players,[walker,rider],t);
    step(1);
    assert.equal(walker.life.hp,92);
    assert.equal(rider.life.hp,100,'a seated resident stays protected');
    for(let t=2;t<=20;t++){
      driveWater(world,car,{aimYaw:0,aimPitch:-.43,fire:true},t);
      step(t);
    }
    assert(!walker.life.burn,'the same stream that causes a splash puts out a character');
    assert.equal(walker.life.hp,92);
  }
  if(CITY){
    const {shadeSpots}=await import('../public/beach-layout.js');
    const {x,z}=shadeSpots[0],doors={};
    lightGround(doors,{x,y:groundHeight(x,z+1),z:z+1},{shooter:1,team:1},0,true);
    assert.equal(doors.fires['parasol-0'].stage,'burning','a ground fire ignites nearby wood');
    assert.equal(doors.fires['parasol-0'].team,1);
  }
  const {world:{doors}}=cast(5);
  const f=doors.groundFires[0];
  lightGround(doors,f,{shooter:1},10,true);
  assert.equal(doors.groundFires.length,1);
  assert.equal(f.until,190);
  assert.equal(f.radius,1.6);
  for(let i=2;i<=22;i++)lightGround(doors,f,{shooter:i},i,false);
  assert.equal(doors.groundFires.length,14);
  assert(doors.groundFires.includes(f),'discard the soonest to expire');
}

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import WebSocket from 'ws';
import * as THREE from 'three';

process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition}=await import('../public/expedition.js');
const {zombieSurvival}=await import('../zombie-survival.js');
const {barricadeOffer,installBarricades,attackBarrier}=await import('../survival-barricades.js');
const {spendScrap}=await import('../survival-scrap.js');
const {barrierBetween,barricadeHP}=await import('../public/survival-barricades.js');
const {Batch}=await import('../public/scene.js');
const {createBarricadeView}=await import('../public/survival-barricade-view.js');

function start(){
  const world=newExpedition(), game=zombieSurvival(), p={id:1,inputs:[],lastSeq:0};
  const players=new Map([[1,p]]), npcs=[];
  world.survival=game.state;
  installBarricades(world);
  game.start(players,0);
  const run=game.state;
  const order=repairId=>spendScrap(run,p,{...run},()=>barricadeOffer(world,p,npcs,repairId));
  return {world,game,players,npcs,p,run,order};
}

test('build, no duplicate spend, repair and destruction in a live wave',()=>{
  const {world,game,players,npcs,p,run,order}=start();
  order();
  const wall=run.barricades[0];
  assert.equal(run.scrap,80);
  order();
  assert.equal(run.scrap,80);
  game.advance(players,npcs,90,world);
  const attacker=npcs[0];
  Object.assign(attacker.state,{x:wall.x,y:wall.y,z:wall.z-.6});
  attacker.nextBite=91;
  p.state.z=wall.z+.5;
  assert.equal(world.survivalBarred(attacker.state,p.state),true);
  game.advance(players,npcs,91,world);
  assert.ok(wall.hp<barricadeHP);
  assert.equal(p.life.hp,100);
  order(wall.id);
  assert.equal(run.scrap,65);
  assert.equal(wall.hp,barricadeHP);
  wall.hp=1;
  game.advance(players,npcs,117,world);
  assert.equal(run.barricades.length,0);
  order(wall.id);
  assert.equal(run.scrap,65,'a stale repair cannot buy a new panel');
  game.advance(players,npcs,143,world);
  assert.ok(p.life.hp<100,'pursuit resumes after breach');
});

test('crossings respect orientation, endpoints and floor, even during a leap',()=>{
  const {world,run,p,order}=start();
  p.yaw=Math.PI/2;
  order();
  const wall=run.barricades[0];
  const a={x:wall.x+.5,y:wall.y,z:wall.z}, b={...a,x:wall.x-.5};
  assert.equal(barrierBetween([wall],a,b),wall);
  assert.equal(barrierBetween([wall],b,a),wall);
  assert.equal(barrierBetween([wall],{...a,z:a.z+2},{...b,z:b.z+2}),null);
  assert.equal(barrierBetween([wall],{...a,y:a.y+3},{...b,y:b.y+3}),null);
  const z={state:{...a,y:a.y+1.25,vy:0,grounded:false},aim:-Math.PI/2,action:'leap',nextBite:1};
  assert.ok(attackBarrier(z,p,2,world));
  assert.equal(z.action,undefined);
  assert.ok(z.state.y<a.y+1.25);
});

test('invalid ground, insufficient funds and occupied placements leave no panels',()=>{
  const {run,npcs,p,order}=start();
  p.state.y+=4;
  order();
  p.state.y-=4;
  npcs.push({state:{...p.state,z:p.state.z-2.25},life:{hp:100}});
  order();
  assert.equal(run.scrap,120);
  npcs.length=0;
  run.scrap=39;
  order();
  assert.equal(run.barricades.length,0);
});

test('shared geometry and meter track damage, rotation, and removal',()=>{
  const scene=new THREE.Scene();
  const draw=createBarricadeView(scene,Batch,new THREE.BoxGeometry(),new THREE.MeshLambertMaterial());
  const wall={x:2,y:1,z:-8,yaw:.75,hp:barricadeHP};
  draw([wall,{...wall,x:8}]);
  const [panel,second]=scene.children;
  assert.equal(panel.geometry,second.geometry);
  assert.equal(panel.rotation.y,-.75);
  const full=panel.children[0].scale.x;
  draw([{...wall,hp:barricadeHP/2}]);
  assert.equal(panel.children[0].scale.x,full/2);
  assert.equal(second.visible,false);
  draw([]);
  assert.equal(panel.visible,false);
});

test('one server order reaches squad and late joiners at the server-selected location',async t=>{
  const server=spawn(process.execPath,['server.js'],{cwd:new URL('..',import.meta.url),
    env:{...process.env,GOY_THEFT_AUTO_MAP:'',HOST:'127.0.0.1',PORT:'0'},stdio:['ignore','pipe','inherit']});
  const clients=[];
  t.after(async()=>{for(const c of clients)c.ws.terminate();server.kill();await once(server,'exit');});
  let log='';
  server.stdout.on('data',chunk=>log+=chunk);
  async function until(check){
    for(let i=0;i<400;i++){const result=check();if(result)return result;await delay(25);}
    throw Error('No survival snapshot: '+log);
  }
  const address=await until(()=>log.match(/http:\/\/[^/\s]+/)?.[0]);
  async function join(){
    const ws=new WebSocket(address.replace('http:','ws:')+'/world?map=brickell&mode=zombies');
    const c={ws};clients.push(c);
    ws.on('message',raw=>{
      const m=JSON.parse(raw);
      if(m.type==='snapshot')c.run=m.world.survival;
    });
    await until(()=>c.run);
    return c;
  }
  const owner=await join(),peer=await join();
  owner.ws.send(JSON.stringify({type:'startSurvival'}));
  await until(()=>owner.run.phase==='ready');
  owner.ws.send(JSON.stringify({type:'buildBarricade',runId:owner.run.runId,purchases:0,x:999,hp:999,cost:1}));
  await until(()=>owner.run.purchases===1 && peer.run.purchases===1);
  const late=await join();
  const [panel]=owner.run.barricades;
  assert.equal(panel.x,-20);
  assert.equal(panel.hp,barricadeHP);
  for(const c of [peer,late]){
    assert.equal(c.run.scrap,80);
    assert.deepEqual(c.run.barricades,[panel]);
  }
});

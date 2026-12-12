import assert from 'node:assert/strict';
import {compactAmbientView} from '../ambient-snapshot.js';
const actor={id:'dog-pip',x:-6.987654321,z:3.20198765,y:1.23412,yaw:.5432198765,vy:0,
  size:.87654321,hp:40,phase:'feeding',tick:12345,event:{x:1.0987654321},carrier:null};
const boat={...actor,id:'boat',driver:null,gunner:null,pitch:-.01434897654,roll:.002134590};
const occupied={...boat,driver:7},gunner={...boat,gunner:4},copilot={...boat,pilot:3};
const world={npcs:[actor],dogs:[actor],traffic:[boat,occupied],boats:[boat,gunner,copilot],sharks:[actor],doors:{angles:[.129876]}};
const original=structuredClone(world),view=compactAmbientView(world);
assert.deepEqual(world,original);assert.deepEqual(Object.keys(view),Object.keys(world));
for(const p of [view.dogs[0],view.npcs[0],view.traffic[0],view.boats[0]]){
  assert.equal(p.x,-6.988);assert.equal(p.yaw,.5432);assert.equal(p.tick,12345);
  assert.equal(p.size,actor.size);assert.deepEqual(p.event,actor.event);
  assert.deepEqual(Object.keys(p),Object.keys(p.id==='boat'?boat:actor));
}
assert.equal(view.boats[0].pitch,-.0143);
assert.deepEqual(view.traffic[1],occupied);assert.deepEqual(view.boats.slice(1),[gunner,copilot]);
assert.deepEqual(view.sharks,world.sharks);assert.deepEqual(view.doors,world.doors);
const partial=compactAmbientView({npcs:[],boats:[],traffic:[]});
assert(!Object.hasOwn(partial,'dogs'));
console.log('Ambient poses stay within 0.5 mm and 0.00005 radians. World state, occupied vehicles, schema and event payloads retain original precision.');

// Visual motion is interpolated on clients, including older text clients.
// The gameplay state and event cues can alias its source data on the server.
const prior={x:-1.12345,y:.000314,z:-38.198975,tick:9};
const effect={id:12003,x:13.124567,y:-.02356,z:1.309283,vx:-34.567834,vy:5.333333,vz:.00021,
  prior,source:null,age:10,left:56.432123,shooter:4,weapon:1};
const simple={id:12004,x:0,y:1.11115,z:-8.78923,age:1};
const busy={...world,bullets:[effect,simple],shots:[{tick:10,from:prior,to:{...simple}}]};
const saved=structuredClone(busy);
const packed=compactAmbientView(busy);
assert.deepEqual(busy,saved);
assert.deepEqual(packed.shots,saved.shots);
assert.deepEqual(packed.bullets,[
  {...effect,x:13.125,y:-.024,z:1.309,vx:-34.568,vy:5.333,vz:0,prior:{...prior,x:-1.123,y:0,z:-38.199}},
  {...simple,y:1.111,z:-8.789}
]);
assert(!Object.hasOwn(partial,'bullets'));
assert.deepEqual(compactAmbientView({...world,bullets:[]}).bullets,[]);
assert(JSON.stringify(packed.bullets).length<JSON.stringify(saved.bullets).length);
console.log('Visual motion reduced to millimetre precision without changing server data, event cues or schema.');

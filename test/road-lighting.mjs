import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {lampPose,roadLighting,skyDarkness} from '../public/road-lighting.js';
import {lampWorking} from '../public/road-fittings.js';
const car={kind:'supercar',x:0,y:.7,z:12,yaw:0,suspension:{pitch:0,roll:0,heave:0}};
const flat=lampPose(car,-1);
assert(flat.z<car.z && flat.x<car.x && flat.aim<0);
car.suspension.pitch=.08;
assert(lampPose(car,-1).y>flat.y && lampPose(car,-1).aim>flat.aim);
car.yaw=Math.PI/2;assert(lampPose(car,1).x>car.x && lampPose(car,1,true).x<car.x);
car.fittingDamage=[60,0,0,0];assert(!lampWorking(car,0) && lampWorking(car,2));
console.log('PASS dipped headlamp aim, suspension pitch, rotated rear spill and independently failed lenses.');

test('lighting presets restore daylight and share the evening sky and light rig',t=>{
  globalThis.document={createElement:()=>({getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
  })})};
  t.after(()=>{delete globalThis.document;});
  const load=t.mock.method(THREE.TextureLoader.prototype,'load',()=>new THREE.Texture());
  const scene=new THREE.Scene(),ambient=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight();
  scene.fog=new THREE.FogExp2();
  scene.add(ambient,sun);
  const {setLevel}=roadLighting(scene,ambient,sun);
  const state=()=>({
    darkness:skyDarkness.value,fill:ambient.intensity,sky:ambient.color.getHex(),bounce:ambient.groundColor.getHex(),
    key:sun.intensity,sun:sun.color.getHex(),fog:scene.fog.color.getHex()
  });
  const day=state(),objects=scene.children.slice();
  assert.equal(skyDarkness.value,0);
  assert.equal(load.mock.callCount(),0);
  assert(ambient.color.b>ambient.color.r && sun.color.r>sun.color.b);
  setLevel('dusk');
  const dusk=state();
  assert(ambient.color.b>ambient.color.r && sun.color.r>sun.color.b);
  assert.notEqual(day.bounce,dusk.bounce);
  setLevel('night');
  assert.equal(skyDarkness.value,1);
  assert(day.fill>dusk.fill && dusk.fill>ambient.intensity);
  assert(day.key>dusk.key && dusk.key>sun.intensity);
  setLevel('day');
  assert.deepEqual(state(),day);
  assert.equal(load.mock.callCount(),1);
  assert.deepEqual(scene.children,objects);
});

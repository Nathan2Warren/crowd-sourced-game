import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addCarrierRamp} from '../public/eisenhower-carrier.js';
import {carrierRamp,carrierRampSegments} from '../public/eisenhower-carrier-layout.js';

const scene=new THREE.Scene();
addCarrierRamp(scene);
const ramp=scene.getObjectByName('Carrier shore ramp');
assert(ramp,'carrier ramp builds before the game starts rendering');
// The unbatched ramp had 197 separate pieces across these seven finishes.
assert.equal(ramp.children.length,7,'one draw per material for the entire ramp');
assert.equal(new Set(ramp.children.map(m=>m.material)).size,7);
let triangles=0;
for(const mesh of ramp.children){
  assert.equal(mesh.userData.impactSurface,'metal');
  assert.equal(mesh.receiveShadow,!mesh.isInstancedMesh,'only deck and plates receive shadows');
  triangles+=mesh.geometry.index.count/3*(mesh.isInstancedMesh?mesh.count:1);
}
assert.equal(triangles,4894,'all original panels, markings, supports and rails remain');

scene.updateMatrixWorld(true);
for(const [a,b] of carrierRampSegments){
  const middle=new THREE.Vector3().lerpVectors(a,b,.5);
  const ray=new THREE.Raycaster(middle.clone().add(new THREE.Vector3(0,2,0)),new THREE.Vector3(0,-1,0));
  const hit=ray.intersectObject(ramp)[0];
  assert(hit && Math.abs(hit.point.y-middle.y)<.025,'the visible deck follows the walking surface');
}
const {shore,riseEnd,width}=carrierRamp;
const middle=new THREE.Vector3().lerpVectors(shore,riseEnd,.5);
middle.y+=1.07;
const rail=new THREE.Raycaster(middle,new THREE.Vector3(1,0,0)).intersectObject(ramp)[0];
assert(rail && Math.abs(rail.distance-width/2)<.07,'the rail follows the edge of the incline');
console.log('PASS carrier ramp batching, deck height and rail placement');

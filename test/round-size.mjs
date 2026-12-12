import assert from 'node:assert/strict';
import * as THREE from 'three';
import {flightRounds} from '../public/round-view.js';

const scene=new THREE.Scene(),draw=flightRounds(scene),mesh=scene.getObjectByName('Flying rounds');
const sizes=[
  // Weapon, full width, length in scene units.
  [1,.019,.076],[2,.019,.060],[3,.019,.076],
  ['yachtGun',.019,.076],['pilotGun',.019,.076],['turret',.024,.100],
];
const tip=new THREE.Vector3(3,1,-4);
draw(sizes.map(([weapon],id)=>({id,weapon,...tip,vx:0,vy:0,vz:-1,age:5})));
assert.equal(mesh.count,sizes.length);
mesh.geometry.computeBoundingBox();
for(const [i,[weapon,width,length]] of sizes.entries()){
  const matrix=new THREE.Matrix4();
  mesh.getMatrixAt(i,matrix);
  const box=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
  const nose=box.getCenter(new THREE.Vector3()).setZ(box.min.z);
  assert.ok(nose.distanceTo(tip)<1e-6,`${weapon} nose stays on the replicated point`);
  const size=box.getSize(new THREE.Vector3());
  assert.ok(size.distanceTo(new THREE.Vector3(width,width,length))<1e-6,`${weapon} rendered size`);
}

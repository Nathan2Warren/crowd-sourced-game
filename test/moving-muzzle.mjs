import assert from 'node:assert/strict';
import * as THREE from 'three';
import {flightRounds} from '../public/round-view.js';

const scene=new THREE.Scene(), draw=flightRounds(scene), mesh=scene.getObjectByName('Flying rounds');
const barrel=new THREE.Vector3(3,1,-.6), matrix=new THREE.Matrix4(), p=new THREE.Vector3();
const bullet={id:1,weapon:1,shooter:7,vx:0,vy:0,vz:-30,x:0,y:1,z:0,age:1};
function sample(age,id=1){
  draw([{...bullet,id,z:-age,visualAge:age}],(_actor,_gun,out)=>out.copy(barrel));
  mesh.getMatrixAt(0,matrix);
  return p.setFromMatrixPosition(matrix);
}
assert.ok(sample(0).distanceTo(barrel)<.00001);
barrel.x=9;
assert.equal(sample(1).x,2.25); // the airborne round was released from the old pose
assert.equal(sample(0,2).x,9); // next shot follows the shooter's new pose
assert.equal(sample(4,2).x,0); // converges on the replicated trajectory
// The first interpolated sample can already be partway through a tick.
function local(id,age,eye=null,visible=true,source=null){
  const round={...bullet,id,source,z:-age,visualAge:age};
  draw([round],(_actor,_gun,out)=>visible ? out.copy(barrel) : null,7,eye);
  assert.equal(round.x,0);
  assert.equal(round.z,-age);
  mesh.getMatrixAt(0,matrix);
  return p.setFromMatrixPosition(matrix);
}
for(const side of [-1,1]){
  const id=side+4;
  barrel.x=side*.5;
  assert.ok(local(id,.25).distanceTo(barrel)<1e-6,'launch at the displayed tip while strafing');
  barrel.x+=side;
  assert.equal(local(id,.75).x,side*.25,'a released round no longer follows the player');
  assert.equal(local(id,1.25).x,0,'back on the replicated line within a tick');
  assert.equal(local(id,1.5).x,0,'no second launch');
  assert.ok(local(id+1,.4).distanceTo(barrel)<1e-6,'the next shot uses the new pose');
}
const eye=new THREE.Vector3(0,1,0);
assert.equal(local(7,0,eye).x,0,'sights ignore the off-axis model');
eye.x=.5;
assert.ok(local(8,.25,eye).distanceTo(new THREE.Vector3(.5,1,-.25))<1e-6,'sighted shots start on the moving view axis');
eye.x=1;
assert.equal(local(8,.75,eye).x,.25,'the view does not drag an airborne round');
assert.equal(local(8,1.25,eye).x,0);
assert.equal(local(9,0,null,false).x,0,'hidden tool');
assert.equal(local(9,.5).x,0,'revealing the tool cannot relaunch a round');
assert.equal(local(10,2).x,0,'old rounds stay on their path');
assert.equal(local(11,0,null,true,'car-1').x,0,'vehicle shot');
assert.ok(local(12,0).distanceTo(barrel)<1e-6);
assert.equal(local(12,.25,eye).x,0,'switching to sights drops the old pose');
assert.equal(local(12,.5).x,0,'switching back cannot relaunch a round');
draw([],()=>null);
assert.equal(mesh.count,0);

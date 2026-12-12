import assert from 'node:assert/strict';
import * as THREE from 'three';
import {dressClassicRanger} from '../public/scene.js';
import {createRangerRig} from '../public/ranger-pose.js';
import {rangerIdentity} from '../public/ranger-surfaces.js';

const uniform=new THREE.MeshStandardMaterial();
const visors=Array.from({length:4},()=>new THREE.MeshPhongMaterial());
const coats=new Set();
for(const id of [1,2,3,4]){
  const rig=createRangerRig();
  dressClassicRanger(rig,id,null,uniform,visors);
  const torso=rig.upper.children.find(child=>child.isMesh);
  coats.add(torso.geometry.attributes.color.array.slice(0,3).join(','));
  let meshes=0,triangles=0,vertices=0,lenses=0;
  rig.root.traverse(node=>{
    if(!node.isMesh)return;
    if(node.material===visors[rangerIdentity(id)])lenses++;
    else assert.equal(node.material,uniform);
    const g=node.geometry;
    meshes++;
    triangles+=g.index.count/3;
    vertices+=g.attributes.position.count;
  });
  for(const {arm,forearm,leg,knee} of rig.limbs){
    for(const [joint,end] of [[arm,forearm],[leg,knee]]){
      const garment=joint.children.find(child=>child.isSkinnedMesh);
      assert.equal(garment.skeleton.bones[0],joint);
      assert.equal(garment.skeleton.bones[1],end);
    }
  }
  assert.equal(lenses,1);
  // Original classic outfit, excluding equipment shared by all avatars.
  assert(meshes<=12 && triangles<=16136 && vertices<=13411,JSON.stringify({meshes,triangles,vertices}));
}
assert.equal(coats.size,4);
console.log('PASS classic ranger identities, materials, joint bindings and geometry budget');

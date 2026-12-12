import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {militaryFence,fenceDown} from './military-island.js';

const count=militaryFence.length;
const lengthOf=bay=>Math.max(bay.w,bay.d);
const heading=bay=>bay.w>bay.d?0:-Math.PI/2;

// Keep the placeholder inexpensive even if the model never arrives. Compact
// the live bays on damage so a missing panel has no drawable or pickable post.
function placeholder(base,poleGeometry){
  const wire=new THREE.MeshStandardMaterial({color:0x87938b,roughness:.8,metalness:.5,side:THREE.DoubleSide,transparent:true,opacity:.34});
  const posts=new THREE.InstancedMesh(poleGeometry,wire,count*2);
  const panels=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,2.35),wire,count);
  base.add(posts,panels);
  const frame=new THREE.Matrix4(),part=new THREE.Matrix4();
  return {
    update(down){
      let n=0;
      for(const [i,bay] of militaryFence.entries()){
        if(down[i])continue;
        const length=lengthOf(bay);
        frame.makeRotationY(heading(bay)).setPosition(bay.x,2.075,bay.z);
        panels.setMatrixAt(n,part.makeScale(length,1,1).premultiply(frame));
        posts.setMatrixAt(2*n,part.makeTranslation(-length/2,0,0).premultiply(frame));
        posts.setMatrixAt(2*n+1,part.makeTranslation(length/2,0,0).premultiply(frame));
        n++;
      }
      panels.count=n;posts.count=2*n;
      for(const mesh of [panels,posts]){
        mesh.instanceMatrix.needsUpdate=true;
        mesh.boundingSphere=null;
      }
    },
    dispose(){
      base.remove(posts,panels);
      posts.dispose();panels.dispose();panels.geometry.dispose();wire.dispose();
    }
  };
}

export function militaryFenceView(base,loader=typeof window!=='undefined'?new GLTFLoader():null){
  const poleGeometry=new THREE.CylinderGeometry(.055,.055,2.55,6);
  let fallback=placeholder(base,poleGeometry);
  const down=new Array(count).fill(false);
  fallback.update(down);
  const batches=[];
  function addBatch(geometry,material,name,place){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.impactSurface='metal';
    const original=militaryFence.map(place);
    batches.push({mesh,original});
    base.add(mesh);
  }
  const matrix=new THREE.Matrix4(),fallen=new THREE.Matrix4();
  function updateBay(i){
    const bay=militaryFence[i];
    if(down[i]){
      fallen.makeTranslation(bay.x,.9,bay.z)
        .multiply(matrix.makeRotationY(heading(bay)))
        .multiply(matrix.makeRotationX(Math.PI/2))
        .multiply(matrix.makeRotationY(-heading(bay)))
        .multiply(matrix.makeTranslation(-bay.x,-2.075,-bay.z));
    }
    for(const {mesh,original} of batches){
      mesh.setMatrixAt(i,down[i]?matrix.multiplyMatrices(fallen,original[i]):original[i]);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.boundingSphere=null;
    }
  }
  loader?.load('./chainlink_fence_tileable.glb',({scene:model})=>{
    // GLTFLoader strips periods from Object3D.name. The original node names
    // identify two adjacent panels and one post of the twelve-metre tile.
    const parts=['Plane.004','Plane.010','Cylinder.004'];
    const meshes=model.getObjectsByProperty('isMesh',true);
    const selected=parts.map(part=>meshes.find(mesh=>mesh.userData.name?.startsWith(part+'_')));
    if(selected.some(mesh=>!mesh))return;
    model.updateMatrixWorld(true);
    const bounds=new THREE.Box3();
    for(const mesh of selected)bounds.expandByObject(mesh);
    const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    if(!(size.x>0 && size.y>0))return;
    for(const mesh of selected){
      const material=mesh.material.clone();material.side=THREE.DoubleSide;
      const local=new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z).multiply(mesh.matrixWorld);
      addBatch(mesh.geometry,material,'Military chain-link fence bays',bay=>{
        const scale=lengthOf(bay)/size.x;
        return new THREE.Matrix4().makeRotationY(heading(bay)).setPosition(bay.x,2.075,bay.z)
          .scale(new THREE.Vector3(scale,2.55/size.y,scale)).multiply(local);
      });
    }
    addBatch(poleGeometry,new THREE.MeshStandardMaterial({color:0x74817a,roughness:.65,metalness:.55}),'Military fence start posts',bay=>
      new THREE.Matrix4().makeTranslation(bay.x-(bay.w>bay.d?lengthOf(bay)/2:0),2.075,bay.z-(bay.w>bay.d?0:lengthOf(bay)/2)));
    for(let i=0;i<count;i++)updateBay(i);
    fallback.dispose();fallback=null;
  });
  return doors=>{
    let changed=false;
    for(let i=0;i<count;i++){
      const next=fenceDown(doors,militaryFence[i].fenceId);
      if(down[i]===next)continue;
      down[i]=next;changed=true;
      if(!fallback)updateBay(i);
    }
    if(changed)fallback?.update(down);
  };
}

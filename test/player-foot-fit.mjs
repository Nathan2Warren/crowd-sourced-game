import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setImmediate} from 'node:timers/promises';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createRangerRig,poseRig} from '../public/ranger-pose.js';
import {fitPlayerScan,preloadPlayerScan} from '../public/player-scan.js';
import {fitNathan,poseNathan,preloadNathan} from '../public/player-nathan.js';
import {groundHeight} from '../public/world.js';

// Use the shipped skins and their real weights without needing browser image decoding.
globalThis.self=globalThis;
globalThis.location={search:''};
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const parser=new GLTFLoader(),pending=[];
const load=GLTFLoader.prototype.loadAsync;
try{
  GLTFLoader.prototype.loadAsync=url=>{
    const result=readFile(new URL('../public/'+url,import.meta.url)).then(bytes=>
      parser.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''));
    pending.push(result);
    return result;
  };
  preloadPlayerScan();
  preloadNathan();
  await Promise.all(pending);
  await setImmediate();
}finally{
  GLTFLoader.prototype.loadAsync=load;
}

const y=groundHeight(0,15);
for(const kind of ['mike','pink','nathan']){
  const rig=createRangerRig(),plain=createRangerRig();
  if(kind==='nathan')fitNathan(rig);
  else fitPlayerScan(rig,kind);
  for(const stance of ['stand','crouch','prone']){
    const state={x:0,z:15,y,yaw:0,grounded:true,id:2,holstered:true,weapon:1,stance};
    for(let i=0;i<20;i++){
      poseRig(rig,state,1/60);
      poseNathan(rig);
      poseRig(plain,state,1/60);
    }
    rig.root.updateMatrixWorld(true);
    plain.root.updateMatrixWorld(true);
    const box=new Box3().setFromObject(rig.root,true);
    const clearance=box.min.y-y;
    assert.ok(clearance>-.01 && clearance<(stance==='prone' ? .06 : .01),
      kind+' '+stance+' ground clearance '+clearance);
    if(stance==='stand')assert.ok(box.max.y-y>1.70 && box.max.y-y<1.80);
    // The visible skin must not move any gameplay joints.
    assert.deepEqual(rig.head.matrixWorld.elements,plain.head.matrixWorld.elements);
    for(const [i,limb] of rig.limbs.entries())for(const joint of ['ankle','forearm']){
      assert.deepEqual(limb[joint].matrixWorld.elements,plain.limbs[i][joint].matrixWorld.elements);
    }
  }
}

// Both hands should extend down from the wrists, even if multiple players
// share the skin. Check the bind vertices regardless of how parts are batched.
const first=createRangerRig(),second=createRangerRig();
fitPlayerScan(first,'pink');
const parts=first.root.children.filter(node=>node.isSkinnedMesh);
const positions=parts.map(part=>part.geometry.attributes.position.array.slice());
fitPlayerScan(second,'pink');
const other=second.root.children.filter(node=>node.isSkinnedMesh);
const fingertips=new Set();
for(const [i,{geometry,skeleton}] of parts.entries()){
  assert.equal(geometry,other[i].geometry);
  const {position,skinIndex}=geometry.attributes;
  assert.deepEqual(position.array,positions[i]);
  for(let j=0;j<position.count;j++){
    const bone=skeleton.bones[skinIndex.getX(j)];
    if(!first.limbs.some(limb=>limb.forearm===bone))continue;
    assert.ok(Math.abs(position.getX(j))<.26);
    if(position.getY(j)<.81)fingertips.add(bone);
  }
}
for(const limb of first.limbs)assert.ok(fingertips.has(limb.forearm));

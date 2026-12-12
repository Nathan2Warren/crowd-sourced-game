import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {batchScanParts,fitCharacterScan} from '../public/player-scan.js';
import {createRangerRig} from '../public/ranger-pose.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
for(const file of ['pink-girl','army-man-fitted']){
  const bytes=await readFile(new URL('../public/'+file+'.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const parts=[];scene.traverse(p=>{if(p.isSkinnedMesh)parts.push(p);});
  const packed=batchScanParts(parts);
  assert.equal(packed.length,1);
  const {geometry}=packed[0];
  assert.equal(geometry.userData.sharedFieldKit,true);
  let vertex=0,index=0;
  for(const part of parts){
    const src=part.geometry;
    for(const [name,a] of Object.entries(src.attributes)){
      const output=geometry.getAttribute(name);
      assert.equal(a.normalized,output.normalized);
      assert.deepEqual(output.array.subarray(vertex*a.itemSize,(vertex+a.count)*a.itemSize),a.array);
    }
    for(const i of src.index.array)assert.equal(geometry.index.array[index++],i+vertex);
    vertex+=src.attributes.position.count;
  }
  assert.equal(index,geometry.index.count);
  const rig=createRangerRig();
  fitCharacterScan(rig,packed,file);
  assert.equal(rig.root.children.filter(p=>p.isSkinnedMesh).length,1);
  const mixed=[parts[0],{...parts[1],material:parts[1].material.clone()}];
  assert.equal(batchScanParts(mixed),mixed);
  console.log(file,parts.length,'draws to 1, unchanged',index/3,'triangles');
}

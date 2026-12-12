import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {militaryFence} from '../public/military-island.js';
import {militaryFenceView} from '../public/military-fence-view.js';

// Run the real loader's node naming and transforms without a browser image decoder.
const data=await readFile(new URL('../public/chainlink_fence_tileable.glb',import.meta.url));
const loader=new GLTFLoader();
loader.register(parser=>({name:'geometryOnly',beforeRoot(){parser.json.materials=[{}];}}));
const model=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const base=new THREE.Group(),count=militaryFence.length;
let loaded;
const update=militaryFenceView(base,{load(url,done){loaded=done;}});
assert.deepEqual(base.children.map(mesh=>mesh.count),[2*count,count]);
const doors={militaryFence:{[militaryFence[0].fenceId]:true}};
update(doors);
assert.deepEqual(base.children.map(mesh=>mesh.count),[2*(count-1),count-1]);
loaded(model);
assert.equal(base.children.length,4,'loaded tile replaces the fallback');
assert(base.children.every(mesh=>mesh.isInstancedMesh && mesh.count===count));

function bounds(i){
  const box=new THREE.Box3(),transform=new THREE.Matrix4();
  for(const mesh of base.children){
    mesh.getMatrixAt(i,transform);
    mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox.clone().applyMatrix4(transform));
  }
  return box;
}
const neighbor=bounds(1);
assert(bounds(0).max.y<1.5,'damage before the model arrived survives the swap');
update({});
const intact=bounds(0);
assert(intact.max.y>3 && intact.min.y<1);
assert(bounds(1).equals(neighbor));
const revision=base.children[0].instanceMatrix.version;
update({});
assert.equal(base.children[0].instanceMatrix.version,revision,'unchanged bays require no upload');
const side=militaryFence.findIndex(b=>b.w<b.d);
const vertical=bounds(side);
assert(vertical.getSize(new THREE.Vector3()).z>3.9);
update({militaryFence:{[militaryFence[side].fenceId]:true}});
assert(bounds(side).max.y<1.5);
assert(bounds(0).equals(intact));
update({});
assert(bounds(side).equals(vertical));

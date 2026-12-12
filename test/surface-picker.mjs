import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {surfacePicker} from '../public/surface-hits.js';

function panel(z,surface){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(20,20,48,48),
    new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  mesh.userData.impactSurface=surface;
  mesh.position.z=z;
  return mesh;
}

test('batched effects match ordinary Three.js picking on moving, overlapping geometry',t=>{
  const scene=new THREE.Scene(),parent=new THREE.Group();
  const rear=panel(-4,'wood'),front=panel(0,'metal');
  parent.add(rear,front);scene.add(parent);
  parent.position.set(15,-3,27);parent.rotation.set(.06,.3,-.09);
  front.scale.set(1.4,.7,1.1);
  const fast=surfacePicker(scene);
  // A custom raycast stays on the unfiltered Three.js path.
  const ordinary=function(ray,hits){THREE.Mesh.prototype.raycast.call(this,ray,hits);};
  rear.raycast=front.raycast=ordinary;
  const full=surfacePicker(scene);
  delete rear.raycast;delete front.raycast;
  const triangle=THREE.Ray.prototype.intersectTriangle;
  let calls=0;
  THREE.Ray.prototype.intersectTriangle=function(...args){calls++;return triangle.apply(this,args);};
  t.after(()=>{THREE.Ray.prototype.intersectTriangle=triangle;});
  let checked=0,filtered=0,unfiltered=0;
  for(let i=0;i<48;i++){
    front.rotation.y=i*.05;
    front.visible=i%7!==0;
    front.layers.set(i%5?0:1);
    front.geometry.setDrawRange(0,i%4?Infinity:3000);
    const original={...front.geometry.drawRange};
    const start=parent.localToWorld(new THREE.Vector3(i%17-8,i%11-5,12));
    const end=parent.localToWorld(new THREE.Vector3(i%13-6,i%13-6,i%3?-12:1));
    calls=0;
    const actual=fast({},start,end);filtered+=calls;
    calls=0;
    assert.deepEqual(actual,full({},start,end));unfiltered+=calls;
    assert.deepEqual(front.geometry.drawRange,original);
    if(actual)checked++;
  }
  assert(checked>20);
  assert(filtered<unfiltered/4,'most distant triangles are skipped');
});

test('changed and restored index spans cannot leave stale effect contacts',()=>{
  const scene=new THREE.Scene(),mesh=panel(0,'metal');
  scene.add(mesh);
  const pick=surfacePicker(scene);
  const hit=()=>pick({},new THREE.Vector3(.22,.1,1),new THREE.Vector3(.22,.1,-1));
  assert.equal(hit().surface,'metal');
  const index=mesh.geometry.index,original=index.array.slice();
  index.array.fill(0);index.needsUpdate=true;
  assert.equal(hit(),undefined);
  index.array.set(original);index.needsUpdate=true;
  assert.equal(hit().surface,'metal');
  mesh.geometry.translate(30,0,0);
  assert.equal(hit(),undefined);
  mesh.geometry.translate(-30,0,0);
  assert.equal(hit().surface,'metal');
  mesh.geometry=new THREE.BoxGeometry(.4,.4,.4);
  assert.equal(hit(),undefined);
});

import assert from 'node:assert/strict';
import * as THREE from 'three';
import {boundScenery} from '../public/scenery-bounds.js';

const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,16/9,.09,730);
const renderer={shadowMap:{autoUpdate:false,needsUpdate:false}};
const tower=new THREE.Mesh(new THREE.BoxGeometry(10,110,30));
const parent=new THREE.Group();
parent.position.set(-40,52,20);parent.add(tower);scene.add(parent);
scene.updateMatrixWorld();
boundScenery(scene,[tower]);
function check(visible){
  camera.updateMatrixWorld();
  scene.onBeforeRender(renderer,scene,camera);
  assert.equal(tower.visible,visible);
  scene.onAfterRender(renderer,scene,camera);
  assert(tower.visible,'offscreen geometry remains available between renders');
}
const frustum=new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix);
assert(frustum.intersectsObject(tower),'the original sphere overlaps the view');
check(false);
renderer.shadowMap.needsUpdate=true;check(true);
renderer.shadowMap.needsUpdate=false;
camera.lookAt(-40,0,20);check(true);
camera.rotation.set(0,0,0);
parent.position.set(8,52,-1);scene.updateMatrixWorld();
check(true); // Part of the building intersects the edge of the view.
camera.fov=10;camera.updateProjectionMatrix();check(false);
tower.visible=false;
scene.onBeforeRender(renderer,scene,camera);scene.onAfterRender(renderer,scene,camera);
assert(!tower.visible,'never revive a mesh hidden by the game');

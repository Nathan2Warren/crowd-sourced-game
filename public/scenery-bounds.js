import * as THREE from 'three';

// Three's default sphere can reach behind the camera for tall or wide
// batches. Check the tighter boxes after the camera and world transforms are
// current. Only register fixed geometry, never animated or instanced meshes.
export function boundScenery(scene,meshes){
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4(),box=new THREE.Box3();
  const hidden=[];
  for(const mesh of meshes)mesh.geometry.computeBoundingBox();
  scene.onBeforeRender=(renderer,world,camera)=>{
    // Offscreen buildings still cast shadows when refreshing the sun map.
    if(renderer.shadowMap.autoUpdate || renderer.shadowMap.needsUpdate)return;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const mesh of meshes){
      if(!mesh.visible)continue;
      box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      if(!frustum.intersectsBox(box)){
        mesh.visible=false;
        hidden.push(mesh);
      }
    }
  };
  scene.onAfterRender=()=>{
    // Keep the rest of the scene (including surface picking) camera independent.
    for(const mesh of hidden)mesh.visible=true;
    hidden.length=0;
  };
}

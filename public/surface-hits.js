import * as THREE from 'three';
import { CITY } from './world.js';
import { roadway } from './brickell-map.js';

// Large scenery batches contain distant neighborhoods in one draw. Keep the
// source index order, but skip spans whose boxes miss the cosmetic ray.
// A private geometry view borrows the buffers so the live draw range never
// changes. Three.js still computes every candidate triangle hit and normal.
const span=64*3;
function surfaceRanges(mesh){
  const source=mesh.geometry,index=source.index,position=source.attributes.position;
  if(!index || index.count<span*8 || mesh.raycast!==THREE.Mesh.prototype.raycast ||
      mesh.getVertexPosition!==THREE.Mesh.prototype.getVertexPosition ||
      mesh.morphTargetInfluences || Array.isArray(mesh.material))return;
  const boxes=[],point=new THREE.Vector3();
  for(let start=0;start<index.count;start+=span){
    const box=new THREE.Box3(),end=Math.min(start+span,index.count);
    for(let i=start;i<end;i++)box.expandByPoint(point.fromBufferAttribute(position,index.getX(i)));
    boxes.push(box.expandByScalar(1e-6));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.index=index;geometry.attributes=source.attributes;
  const proxy=new THREE.Mesh(geometry,mesh.material);
  return {boxes,proxy,source,index,position,indexVersion:index.version,positionVersion:position.version};
}

// Inspect the rendered surfaces only when a shot event arrives. Gameplay hits
// can use generous targeting volumes, so these cosmetic contacts use triangles.
export function surfacePicker(scene) {
  const objects=[], ray=new THREE.Raycaster(), hits=[];
  scene.traverse(mesh=>{
    if(mesh.isMesh && mesh.userData.impactSurface)objects.push({mesh,ranges:surfaceRanges(mesh)});
  });
  const inverse=new THREE.Matrix4(),segment=new THREE.Box3(),tip=new THREE.Vector3();
  const localRay=new THREE.Ray();
  function intersect(entry){
    const {mesh,ranges}=entry;
    if(!ranges || mesh.geometry.drawRange.start%3!==0 || Array.isArray(mesh.material)){
      mesh.raycast(ray,hits);return;
    }
    const {boxes,proxy,source,index,position,indexVersion,positionVersion}=ranges;
    // Broken panes can change triangle indices and scenery can be replaced.
    if(source!==mesh.geometry || index!==source.index || position!==source.attributes.position ||
        indexVersion!==index.version || positionVersion!==position.version){
      entry.ranges=surfaceRanges(mesh);
      return intersect(entry);
    }
    inverse.copy(mesh.matrixWorld).invert();
    localRay.copy(ray.ray).applyMatrix4(inverse);
    ray.ray.at(ray.far,tip).applyMatrix4(inverse);
    segment.makeEmpty().expandByPoint(localRay.origin).expandByPoint(tip);
    proxy.material=mesh.material;
    proxy.matrixWorld.copy(mesh.matrixWorld);
    const range=source.drawRange,limit=Math.min(index.count,range.start+range.count);
    const first=hits.length;
    for(let i=Math.floor(range.start/span);i*span<limit;i++){
      if(!segment.intersectsBox(boxes[i]) || !localRay.intersectsBox(boxes[i]))continue;
      if(!source.boundingSphere)source.computeBoundingSphere();
      proxy.geometry.boundingSphere=source.boundingSphere;
      const start=Math.max(range.start,i*span);
      proxy.geometry.setDrawRange(start,Math.min((i+1)*span,limit)-start);
      proxy.raycast(ray,hits);
    }
    for(let i=first;i<hits.length;i++)hits[i].object=mesh;
  }
  const transform=new THREE.Matrix4(), normalMatrix=new THREE.Matrix3();
  function isVisible(mesh) {
    for (let node=mesh;node;node=node.parent) if (!node.visible) return false;
    return true;
  }
  return (shot,start,end,sourceVehicle)=>{
    const distance=start.distanceTo(end);
    if(distance<.01) return;
    ray.ray.origin.copy(start);ray.ray.direction.subVectors(end,start).normalize();
    ray.near=.012;ray.far=distance+(shot.hitKind ? 1.9 : .08);
    hits.length=0;
    for(const entry of objects){
      const {mesh}=entry;
      if(!mesh.layers.test(ray.layers))continue;
      // The destroying round and the removed crate arrive in the same snapshot.
      const justDestroyed = shot.hitKind === 'crystal' && mesh.userData.target === shot.targetId;
      if((!isVisible(mesh) && !justDestroyed) || (sourceVehicle && sourceVehicle===mesh.userData.vehicle)) continue;
      mesh.updateWorldMatrix(true,false);
      intersect(entry);
    }
    hits.sort((a,b)=>a.distance-b.distance);
    const first=hits[0];
    if(!first) return;
    const {object,point,face}=first, data=object.userData;
    if(first.distance>distance+.08 && data.target!==shot.targetId) return;
    let surface=data.impactSurface;
    if(surface==='gear') surface=first.uv && first.uv.y>.5 && first.uv.x>.5 ? 'solid' : 'wood';
    if(surface==='palm') surface=face.materialIndex===0 ? 'wood' : 'solid';
    // Painted road markings sit a few millimetres above the asphalt sheet.
    if(surface==='street' && CITY && roadway(point.x,point.z) && Math.abs(point.y-.71)<.025) surface='asphalt';
    if(!['metal','wood','asphalt'].includes(surface)) return;
    if (object.isInstancedMesh) {
      object.getMatrixAt(first.instanceId,transform);
      transform.premultiply(object.matrixWorld);
    } else transform.copy(object.matrixWorld);
    const normal=face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(transform));
    if(normal.dot(ray.ray.direction)>0)normal.negate();
    return {point,surface,normal};
  };
}

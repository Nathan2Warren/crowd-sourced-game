import assert from 'node:assert/strict';
import {Group,Raycaster,Vector3} from 'three';
import {addResidentialSpirals} from '../public/residential-spiral-view.js';
import {residenceSpirals,spiralPoint,spiralSupport} from '../public/residential-spirals.js';
import {Batch} from '../public/scene.js';

// Inspect the outer arc of each flight before the batch applies its transform.
const scene=new Group();
let checked=0;
class StairBatch extends Batch {
  add(geometry,tint,x,y,z,...transform){
    const depth=geometry.parameters?.options?.depth;
    if(depth===.115 || depth===.045){
      const s=residenceSpirals[scene.children.length],rim=depth===.115?s.r:s.r+.017;
      const p=geometry.attributes.position,angles=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        if(Math.abs(Math.hypot(x,z)-rim)<1e-5)angles.push(Math.atan2(z,x));
      }
      angles.sort((a,b)=>a-b);
      const flight=s.ys.findIndex(level=>level>y+depth)-1;
      const span=(s.end-s.start)/s.steps[flight];
      assert(Math.abs(angles[0])<1e-6 && angles.at(-1)>span,'seams overlap');
      for(let i=1;i<angles.length;i++){
        const sag=rim*(1-Math.cos((angles[i]-angles[i-1])/2));
        assert(sag<.00071,'rim chord error within tolerance');
      }
      checked++;
    }
    super.add(geometry,tint,x,y,z,...transform);
  }
}
addResidentialSpirals(scene,StairBatch);
assert.equal(checked,2*residenceSpirals.flatMap(s=>s.steps).reduce((a,b)=>a+b));
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
let triangles=0;
for(const [i,s] of residenceSpirals.entries()){
  const mesh=scene.children[i],g=mesh.geometry;
  triangles+=g.index.count/3;
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  assert(Math.abs(min.x-(s.x-1.09*s.r))<.0001 && Math.abs(max.x-(s.x+s.hole))<.0001);
  assert(Math.abs(min.z-(s.z-s.hole))<.0001 && Math.abs(max.z-(s.z+s.hole))<.0001);
  function surface(x,z,y){
    ray.ray.origin.set(x,y+1.81,z);
    return ray.intersectObject(mesh)[0]?.point.y;
  }
  for(const [floor,count] of s.steps.entries()){
    const bottom=s.ys[floor],top=s.ys[floor+1];
    assert(Math.abs(surface(s.x-s.r*.7,s.z,top)-top)<.0001,'west landing');
    for(let j=0;j<count;j++){
      const t=(j+.55)/count,{x,z}=spiralPoint(s,t);
      const y=spiralSupport(s,x,z,bottom+(top-bottom)*t);
      assert(Math.abs(surface(x,z,y)-y)<.0001,'clear overhead and visible tread at support height');
    }
  }
}
assert(triangles<45000,'all six staircases fit the triangle budget');
console.log(checked+' treads and rims, '+triangles+' total staircase triangles');

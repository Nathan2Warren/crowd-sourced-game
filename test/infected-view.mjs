import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {Batch} from '../public/scene.js';
import {createRangerRig,poseRig} from '../public/ranger-pose.js';
import {infectedWardrobe,poseInfected} from '../public/zombie-view.js';
import {fitStrain,infectedCues} from '../public/infected-view.js';
import {infectedTypes} from '../public/infected-roster.js';

const material=new THREE.MeshLambertMaterial({vertexColors:true});
const state={id:'infected-1',infected:1,x:0,y:0,z:0,yaw:0,grounded:true,holstered:true};
function actor(strain){
  const rig=createRangerRig();
  rig.civilian=infectedWardrobe({width:1,height:1,swing:1},1);
  rig.shadow=new THREE.Mesh();
  fitStrain(rig,strain,Batch,material);
  return rig;
}

test('the full infected roster has distinct joint-mounted geometry and intact poses',()=>{
  const shapes=new Set();
  for(const strain of Object.keys(infectedTypes)){
    const a=actor(strain),parts=[];
    a.root.traverse(node=>{if(node.isMesh)parts.push(node);});
    assert.equal(parts.length===0,strain==='ordinary');
    assert.ok(parts.length<=2,'at most two outfit batches per strain');
    for(const p of parts){
      assert.ok(p.geometry.attributes.color.array.every(Number.isFinite));
      assert.ok(p.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(p.parent===a.head || p.parent===a.upper);
    }
    const outline=parts.map(p=>p.geometry.attributes.position.array.join(',')).join('/');
    assert.ok(!shapes.has(outline),strain+' has its own shape');
    shapes.add(outline);
    for(const action of ['rest','rush','call','windup','rage','pin','leap','pull','ride','carry','flee']){
      const s={...state,strain,action};
      poseRig(a,s,1/30);poseInfected(a,s,1.2,createRangerRig());
      a.root.updateMatrixWorld();
      assert.ok(a.root.matrixWorld.elements.every(Number.isFinite));
      const hem=a.upper.localToWorld(new THREE.Vector3(0,1.01,0));
      const belt=a.body.localToWorld(new THREE.Vector3(0,1.01,0));
      assert.ok(hem.distanceTo(belt)<1e-6,strain+' waist stays attached during '+action);
      if(strain==='brute')assert.ok(a.root.scale.y>=1.2,'Brute stays taller after posing');
    }
  }
});

test('telegraphs preserve the footprint, respect reduced motion and clear on replay',()=>{
  const scene=new THREE.Scene(),draw=infectedCues(scene);
  const zones=['seep','bloom','rattle','stomp','mire','warning'].map((kind,i)=>({
    x:i*5,y:1,z:2,r:2.3,kind,start:30,end:60,
  }));
  const z={...state,strain:'reeler',action:'windup',actionUntil:52};
  const world={frameTick:45,survival:{zones},npcs:[z]};
  const avatars=new Map([[z.id,actor(z.strain)],[7,createRangerRig()]]);
  avatars.get(7).root.position.set(3,1,-4);
  draw(world,avatars,false);
  const rings=scene.getObjectByName('Infected signals'),spray=scene.getObjectByName('Infected motes');
  const matrix=new THREE.Matrix4();
  rings.getMatrixAt(0,matrix);
  assert.ok(Math.abs(matrix.elements[0]-zones[0].r)<1e-5);
  assert.ok(rings.count>zones.length && spray.count>0);
  draw(world,avatars,true);
  assert.equal(rings.count,zones.length+1);
  assert.equal(spray.count,0);
  z.action='pull';z.victim=7;
  draw(world,avatars,false);
  const cords=scene.getObjectByName('Reeler cords');
  assert.equal(cords.count,1);
  cords.getMatrixAt(0,matrix);
  const end=new THREE.Vector3(0,.5,0).applyMatrix4(matrix);
  assert.ok(end.distanceTo(new THREE.Vector3(3,2.315,-4))<1e-5);
  avatars.delete(7);
  draw(world,avatars,false);
  assert.equal(cords.count,0);
  draw({survival:{},npcs:[]},avatars,false);
  for(const layer of scene.children){
    assert.equal(layer.count,0);
    assert.equal(layer.visible,false);
  }
});

import assert from 'node:assert/strict';
import {Scene,Matrix4} from 'three';
import {districtFireEffects} from '../public/fire-effects.js';

const scene=new Scene(),local={x:0,y:0,z:0},view=districtFireEffects(scene,()=>{},()=>.5);
const objects=scene.children.slice(),scorch=scene.getObjectByName('Fuel scorch');
const flames=objects.filter(o=>o.name==='Flame tongues');
const count=()=>flames.reduce((n,m)=>n+m.count,0);
function draw(doors,tick){
  view.update(doors,local,1/60,tick);
  view.finishActors();
}

// Late join: no shot history, authored sites or simulation tick yet.
const fire=Object.freeze({x:2,y:.8,z:-5,radius:1.6,until:150});
const doors={groundFires:[fire]};
draw(doors);
assert.equal(scorch.count,1);
assert(count()>0 && view.fx.light.intensity>0);
const first=new Matrix4(),again=new Matrix4();
scorch.getMatrixAt(0,first);
assert(first.elements.every(Number.isFinite));
assert.equal(first.elements[12],fire.x);
for(let i=0;i<30;i++)draw(doors,i);
scorch.getMatrixAt(0,again);
assert.deepEqual(again,first,'rendering a snapshot repeatedly never grows its radius');
draw(doors,149);
assert(count()>0);
draw(doors,150);
assert.equal(count(),0);
assert.equal(scorch.count,0);
draw({groundFires:[{...fire,until:270}]},151);
assert.equal(scorch.count,1);
draw({},152);
assert.equal(count(),0,'removing the server fire clears its flames');
assert.equal(scorch.count,0);

const stack={x:3,y:.8,z:0,height:3,radius:1.35,start:0,until:90};
draw({burningStacks:{switchback:stack}},50);
const batch=flames.find(o=>o.count>0);
assert.equal(batch.count,7);
batch.getMatrixAt(1,again);
assert(again.elements[13]+again.elements[5]>stack.y+stack.height,'visible above the stack');
draw({},51);
assert.equal(count(),0);

// Simulated fires have first claim on the same fixed batch as cosmetic effects.
for(let i=0;i<14;i++)view.fx.ground(3*i,0,10);
draw({groundFires:Array.from({length:14},(_,i)=>({...fire,x:i*3}))},100);
assert.equal(scorch.count,14);
scorch.getMatrixAt(13,again);
assert.equal(again.elements[14],fire.z);
assert.deepEqual(scene.children,objects,'no extra meshes or lights');
draw({},101);
assert.equal(scorch.count,14,'independent cosmetic effects remain');
scorch.getMatrixAt(0,again);
assert.equal(again.elements[14],10);

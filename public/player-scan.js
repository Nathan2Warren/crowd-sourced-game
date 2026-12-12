import {Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3} from 'three';
import {styleCharacter} from './character-style.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CITY} from './world.js';

export async function loadCharacterScan(loader,url) {
  const {scene}=await loader.loadAsync(url);
  const meshes=[];
  scene.traverse(node=>{
    if(!node.isSkinnedMesh)return;
    node.geometry.userData.sharedFieldKit=true;
    meshes.push(node);
  });
  if(!meshes.length)throw new Error('Missing character skin in '+url);
  return meshes;
}

export function fitCharacterScan(rig,meshes,name,receiveShadow=false,soleLift=0) {
  const byName={body:rig.body,spine:rig.spine,upper:rig.upper,head:rig.head};
  for(const limb of rig.limbs){
    const side=limb.side<0?'Left':'Right';
    for(const part of ['leg','knee','ankle','arm','forearm'])byName[side+part]=limb[part];
  }
  const skeletons=new Map();
  for(const template of meshes){
    const source=template.skeleton;
    if(!skeletons.has(source)){
      // The planted ankle sits lower than in the scans. Lift the shoe intact
      // and shorten the shin toward the knee, leaving the posing rig alone.
      const inverses=soleLift ? source.boneInverses.map((bind,i)=>{
        const name=source.bones[i].name;
        if(name.endsWith('ankle'))return new Matrix4().makeTranslation(0,soleLift,0).multiply(bind);
        if(name.endsWith('knee'))return new Matrix4().makeScale(1,1-soleLift/.50,1).multiply(bind);
        return bind;
      }) : source.boneInverses;
      skeletons.set(source,new Skeleton(source.bones.map(bone=>byName[bone.name]),inverses));
    }
    const skin=new SkinnedMesh(template.geometry,template.material);
    skin.name=name;skin.receiveShadow=receiveShadow;
    skin.bind(skeletons.get(source),template.bindMatrix);
    skin.boundingSphere=new Sphere(new Vector3(0,.85,0),2.1);
    rig.root.add(skin);
  }
}

// The fitted player scans can have a separate mesh for each garment even
// when all parts use the same skin and material. Batch once per template.
export function batchScanParts(parts){
  const first=parts[0];
  if(parts.length<2 || !parts.every(part=>part.material===first.material &&
    part.skeleton===first.skeleton && part.bindMatrix.equals(first.bindMatrix) &&
    !part.morphTargetInfluences && !part.geometry.groups.length))return parts;
  const geometry=mergeGeometries(parts.map(part=>part.geometry));
  if(!geometry)return parts;
  geometry.userData.sharedFieldKit=true;
  return [{geometry,material:first.material,skeleton:first.skeleton,bindMatrix:first.bindMatrix}];
}

const templates = new Map(), pending = new Map();
const files = {mike:'./mike-alger.glb',pink:'./pink-girl.glb',army:'./army-man-fitted.glb'};
export function preloadPlayerScan() {
  for(const [kind,file] of Object.entries(files)) {
    if(kind==='army' && !CITY)continue;
    if(pending.has(kind))continue;
    pending.set(kind,new GLTFLoader().loadAsync(file).then(({scene}) => {
      const models=[];
      scene.traverse(node=>{if(node.isSkinnedMesh){
        node.geometry.userData.sharedFieldKit=true;
        models.push(node);
      }});
      if (!models.length) throw new Error('Missing player skin');
      styleCharacter(models[0].material,kind);
      templates.set(kind,batchScanParts(models));
    }).catch(error => console.warn(kind+' player skin unavailable; showing field kit.', error)));
  }
}
export function usePlayerScan(state, available=templates) {
  if(typeof state.id !== 'number')return typeof state.id === 'string' && state.id.startsWith('military-guard-') && available.has('army') ? 'army' : null;
  const override=new URLSearchParams(location.search).get('avatar');
  const kind=Object.hasOwn(files,override) || override==='classic' ? override : state.character ?? 'mike';
  return available.has(kind) ? kind : null;
}
export function fitPlayerScan(rig,kind) {
  // Pink's exported hands still point out in a T-pose. They're weighted to
  // the forearms, so rotate the vertices around each wrist once on the shared
  // geometry and blend through the wrist seam. No extra joints are needed.
  if(kind==='pink')for(const {geometry,skeleton} of templates.get(kind)){
    if(geometry.userData.wristsFitted)continue;
    const {position,normal,skinIndex}=geometry.attributes;
    for(let i=0;i<position.count;i++){
      const bone=skeleton.bones[skinIndex.getX(i)].name;
      if(!bone.endsWith('forearm'))continue;
      const side=bone==='Leftforearm' ? -1 : 1;
      const x=side*position.getX(i)-.203,y=position.getY(i)-.977;
      const blend=Math.min(1,.5+(x-y)/.07);
      if(blend<=0)continue;
      position.setXY(i,side*(.203+x+(y-x)*blend),.977+y-(x+y)*blend);
      const nx=side*normal.getX(i),ny=normal.getY(i);
      normal.setXY(i,side*(nx+(ny-nx)*blend),ny-(nx+ny)*blend);
    }
    geometry.userData.wristsFitted=true;
  }
  const soleLift=kind==='pink' ? .054 : kind==='mike' ? .049 : 0;
  fitCharacterScan(rig,templates.get(kind),kind+' player skin',false,soleLift);
  rig.scanned = kind;
}

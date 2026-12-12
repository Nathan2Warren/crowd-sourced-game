import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {eisenhowerCarrier,carrierDeckTop,carrierRamp,carrierRampSegments,carrierRampSupportRows,carrierRampRailSpan,carrierRampRailSides,carrierRampTurnGuard} from './eisenhower-carrier-layout.js';

export function addCarrierRamp(scene){
  const ramp=new THREE.Group();ramp.name='Carrier shore ramp';
  const deckMaterial=new THREE.MeshStandardMaterial({color:0x535f62,metalness:.32,roughness:.78,side:THREE.DoubleSide});
  const plateMaterials=[0x626e70,0x596568].map(color=>new THREE.MeshStandardMaterial({color,metalness:.26,roughness:.82,side:THREE.DoubleSide}));
  const safetyMaterial=new THREE.MeshStandardMaterial({color:0xc5a34b,metalness:.18,roughness:.76,side:THREE.DoubleSide});
  const landingMaterial=new THREE.MeshStandardMaterial({color:0x46555a,metalness:.28,roughness:.8,side:THREE.DoubleSide});
  const railMaterial=new THREE.MeshStandardMaterial({color:0xaab7b4,metalness:.58,roughness:.48});
  const trimMaterial=new THREE.MeshStandardMaterial({color:0x34464b,metalness:.38,roughness:.7});
  // All pieces are static. Keep independent vertices for the original seams
  // and normals, but submit only one surface or beam batch per material.
  const surfaces=new Map(),beams=new Map([[railMaterial,[]],[trimMaterial,[]]]);
  const surface=(material,vertices,indices)=>{
    if(!surfaces.has(material))surfaces.set(material,{positions:[],indices:[]});
    const batch=surfaces.get(material),offset=batch.positions.length/3;
    batch.positions.push(...vertices);
    for(const i of indices)batch.indices.push(offset+i);
  };
  const up=new THREE.Vector3(0,1,0),rotation=new THREE.Quaternion();
  const beam=(a,b,radius,material)=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start);
    const scale=new THREE.Vector3(radius,direction.length(),radius);
    rotation.setFromUnitVectors(up,direction.normalize());
    beams.get(material).push(new THREE.Matrix4().compose(start.lerp(end,.5),rotation,scale));
  };
  for(const [segment,[a,b]] of carrierRampSegments.entries()){
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const sideX=-dz/length*carrierRamp.width/2,sideZ=dx/length*carrierRamp.width/2;
    const point=(t,side=0,lift=0)=>[a.x+dx*t+side*sideX,a.y+(b.y-a.y)*t+lift,a.z+dz*t+side*sideZ];
    const plate=(from,to,left,right,lift,material)=>{
      surface(material,[
        ...point(from,left,lift),...point(from,right,lift),
        ...point(to,left,lift),...point(to,right,lift),
      ],[0,1,2,1,3,2]);
    };
    // A closed, thick deck reads as a steel gangway from the shore and water.
    // Its upper face is exactly the height used by walking collision.
    const vertices=[
      a.x+sideX,a.y,a.z+sideZ,a.x-sideX,a.y,a.z-sideZ,
      b.x+sideX,b.y,b.z+sideZ,b.x-sideX,b.y,b.z-sideZ,
      a.x+sideX,a.y-.48,a.z+sideZ,a.x-sideX,a.y-.48,a.z-sideZ,
      b.x+sideX,b.y-.48,b.z+sideZ,b.x-sideX,b.y-.48,b.z-sideZ,
    ];
    surface(deckMaterial,vertices,[0,1,2,1,3,2,4,6,5,5,6,7,
      0,2,4,2,6,4,1,5,3,3,5,7,0,4,1,1,4,5,2,3,6,3,7,6]);
    // Flush plates, seams and side markings make the route read as a finished
    // steel boarding gangway without adding lips to walking collision.
    for(let distance=0;distance<length-.08;distance+=3){
      const from=(distance+.08)/length,to=Math.min(distance+2.9,length-.08)/length;
      if(to>from)plate(from,to,-.87,.87,.012,plateMaterials[Math.floor(distance/3)%2]);
    }
    for(const side of [-1,1])plate(0,1,side*.91,side*.97,.018,safetyMaterial);
    if(segment===1 || segment===2)
      plate(0,Math.min(3/length,1),-.82,.82,.023,landingMaterial);
    for(const side of [-1,1]){
      beam(point(0,side,-.42),point(1,side,-.42),.18,trimMaterial);
      if(!carrierRampRailSides(segment).includes(side))continue;
      // The corner opens for the turn; the final opening begins on the deck.
      const {start,end}=carrierRampRailSpan(segment,length);
      beam(point(start,side,1.07),point(end,side,1.07),.063,railMaterial);
      beam(point(start,side,.45),point(end,side,.45),.035,railMaterial);
      for(let t=start;t<=end+.001;t+=3/length)
        beam(point(t,side),point(t,side,1.07),.046,railMaterial);
      beam(point(end,side),point(end,side,1.07),.046,railMaterial);
    }
    for(let distance=4;distance<length-1;distance+=4)
      beam(point(distance/length,-.97,.014),point(distance/length,.97,.014),.012,trimMaterial);
    // Paired trestles and cross-braces connect the elevated route to the bed.
    // Stop before the hull so supports never pass through the carrier.
    for(const {distance,posts} of carrierRampSupportRows.filter(row=>row.segment===segment)){
      const t=distance/length;
      for(const [index,side] of [-.78,.78].entries()){
        const top=point(t,side,-.5),floor=posts[index].base;
        beam([posts[index].x,floor,posts[index].z],top,.26,trimMaterial);
        const brace=point((distance+5)/length,side,-.5);
        beam([top[0],floor+(top[1]-floor)*.55,top[2]],brace,.11,trimMaterial);
      }
      beam(point(t,-.82,-.53),point(t,.82,-.53),.16,trimMaterial);
    }
  }
  // Close the exposed outside corner while leaving the westward turn open.
  for(const lift of [.45,1.07])
    beam([carrierRampTurnGuard.west,carrierDeckTop+lift,carrierRampTurnGuard.z],
      [carrierRampTurnGuard.east,carrierDeckTop+lift,carrierRampTurnGuard.z],
      lift>1?.063:.035,railMaterial);
  beam([carrierRampTurnGuard.east,carrierDeckTop,carrierRampTurnGuard.z],
    [carrierRampTurnGuard.east,carrierDeckTop+1.07,carrierRampTurnGuard.z],.046,railMaterial);
  for(const [material,{positions,indices}] of surfaces){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,material);
    mesh.receiveShadow=true;mesh.userData.impactSurface='metal';ramp.add(mesh);
  }
  const cylinder=new THREE.CylinderGeometry(1,1,1,8);
  for(const [material,matrices] of beams){
    const mesh=new THREE.InstancedMesh(cylinder,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.userData.impactSurface='metal';ramp.add(mesh);
  }
  scene.add(ramp);
}

export function addEisenhowerCarrier(scene,waterY){
  addCarrierRamp(scene);
  new GLTFLoader().load(new URL('./eisenhower-carrier.glb',import.meta.url).href,({scene:model})=>{
    // Sketchfab's GLB node already converts the source's Z-up frame to Y-up.
    model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model);
    const size=bounds.getSize(new THREE.Vector3());
    if(!Number.isFinite(size.z) || size.z<=0)return;
    const scale=eisenhowerCarrier.length/size.z;
    model.scale.setScalar(scale);
    model.position.set(
      eisenhowerCarrier.x-scale*(bounds.min.x+bounds.max.x)/2,
      waterY-scale*eisenhowerCarrier.waterlineModelY,
      eisenhowerCarrier.z-scale*(bounds.min.z+bounds.max.z)/2,
    );
    model.name='USS Dwight D. Eisenhower (static scenery)';
    model.traverse(part=>{
      if(!part.isMesh)return;
      part.castShadow=false;
      part.receiveShadow=false;
      part.userData.impactSurface='metal';
    });
    scene.add(model);
  },undefined,error=>console.warn('Could not load carrier model',error));
}

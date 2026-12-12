import * as THREE from 'three';

// Harbor salvage and coral growths give each strain a silhouette at street
// distance. Bake the details by joint so they follow the existing animation.
const accents={
  reeler:0x5ad2dc, vault:0xefe275, bloom:0xda4f76, seep:0xc7eb48,
  hitch:0x78bab4, ram:0xd37c31, sleeper:0x9183b5, drifter:0xd5837e,
  brute:0xb85a3d, cinder:0xd99836, rattle:0xc97847, mire:0x989340,
  muffler:0x40d9b3, guard:0x74b5ee, courier:0x51f3e6, collector:0xffca53,
};
const slate=0x283948, brass=0x946b3d, bone=0xeee5bd;
const sides=[-1,1];
let shell,box,collar,spire;

export function fitStrain(actor,strain,Batch,material){
  actor.strain=strain;
  const tint=accents[strain];
  if(!tint)return;
  shell??=new THREE.SphereGeometry(1,8,5);
  box??=new THREE.BoxGeometry();
  collar??=new THREE.TorusGeometry(1,.13,5,16);
  spire??=new THREE.ConeGeometry(1,1,6);
  const chest=new Batch(),face=new Batch();
  // Scale through the civilian profile: poseRig resets the root on each frame.
  const profile=actor.civilian;
  if(strain==='brute'){profile.width=1.52;profile.height=1.25;}
  if(strain==='ram')profile.width=1.31;
  if(strain==='hitch'){profile.width=.81;profile.height=.82;}
  if(strain==='bloom')profile.width=1.28;
  if(strain==='guard' || strain==='collector'){
    for(let i=0;i<4;i++){
      chest.add(box,slate,0,1.395-i*.095,-.125,.43-i*.026,.100,.102,-.15);
      chest.add(box,i===0?tint:0x546974,0,1.401-i*.095,-.181,.37-i*.026,.028,.012);
    }
    face.add(shell,slate,0,.216,.002,.138,.104,.143);
    face.add(box,tint,0,.163,-.112,.216,.031,.054);
  }
  if(strain==='courier' || strain==='collector'){
    const pack=strain==='collector'?0x875522:0x145570;
    chest.add(box,pack,0,1.264,.214,.39,.41,.221);
    chest.add(box,tint,0,1.285,.334,.344,.087,.032);
    chest.add(box,slate,0,1.454,.214,.414,.072,.25);
    for(const s of sides){
      chest.beam(pack,[s*.135,1.47,.19],[s*.145,1.474,-.13],.076,.04);
      const z=strain==='collector'?-.207:-.159;
      chest.beam(tint,[s*.145,1.475,z],[s*.092,1.058,z],.04,.018);
      chest.add(box,slate,s*.112,1.204,z-.012,.068,.077,.028);
      chest.add(box,brass,s*.112,1.213,z-.029,.042,.03,.004);
      chest.add(box,slate,s*.128,1.251,.348,.042,.356,.034);
      chest.add(box,brass,s*.128,1.321,.365,.064,.055,.015);
    }
  }
  if(strain==='reeler'){
    for(let i=0;i<3;i++)chest.add(collar,i===1?tint:0x217e9d,0,1.359,.18+i*.044,.24,.245,.19,0,.11*i);
    for(const s of sides){
      face.add(spire,tint,s*.083,.026,-.078,.03,.138,.03,2.84,0,s*.194);
      chest.beam(0x188699,[s*.133,1.34,.21],[s*.31,1.65,.10],.055);
      chest.add(spire,tint,s*.31,1.67,.1,.066,.166,.065,-.65,0,-s*.24);
    }
  }
  if(strain==='vault' || strain==='hitch'){
    const high=strain==='vault';
    for(const s of sides){
      for(let i=0;i<3;i++){
        const scale=high ? .38-.067*i : .25-.04*i;
        chest.add(spire,i===1?0x35758c:tint,s*(.225+i*.043),1.49-i*.05,.128, .071,scale,.057,.64,0,-s*(.35+i*.39));
      }
      if(!high)face.add(shell,0x3ba994,s*.091,.23,.08,.075,.144,.085,.65,0,-s*.5);
    }
    for(const s of sides)face.add(spire,tint,s*.088,.21,-.076,.04,.12,.042,.15,0,-s*.42);
  }
  if(strain==='bloom' || strain==='seep'){
    const flowering=strain==='bloom',base=flowering?0x732c4d:0x387039;
    for(const s of sides){
      for(let i=0;i<5;i++){
        const a=i*.65;
        const x=s*(.165+Math.sin(a)*.09),y=1.37+Math.cos(a)*.19;
        chest.add(flowering?shell:spire,base,x,y,.042,.08,.185,.097,.12,-s*.31,-s*a);
        chest.add(spire,tint,x,y+.043,-.039,.048,.226,.057,.12,-s*.31,-s*a);
      }
      chest.beam(base,[s*.16,1.425,-.109],[-s*.093,1.19,-.141],.065,.048);
    }
    for(let i=0;i<6;i++){
      const x=.162-.051*i,y=1.42-.057*i;
      chest.add(shell,base,x,y,-.129,.077,.073,.064);
      chest.add(shell,tint,x+.024,y+.026,-.18,.024,.021,.022);
    }
    if(!flowering)face.add(shell,base,0,.006,-.092,.089,.076,.063);
  }
  if(strain==='ram' || strain==='brute'){
    const heavy=strain==='brute';
    for(const s of sides){
      for(let i=0;i<3;i++){
        chest.add(shell,i===1?brass:slate,s*(.17+.047*i),1.51-.058*i,.009,.122,.105,.182);
        chest.add(shell,tint,s*(.17+.047*i),1.51-.058*i,-.155,.066,.043,.032);
      }
      if(heavy)chest.add(spire,bone,s*.26,1.613,.048,.084,.348,.076,.16,0,-s*.64);
      else face.add(spire,bone,s*.126,.202,-.147,.067,.274,.067,-1.25,0,-s*.32);
    }
    face.add(shell,tint,0,.221,.003,.136,.092,.155);
    for(let i=0;i<3;i++){
      chest.add(box,slate,0,1.397-i*.116,-.123,.388-i*.035,.127,.091,.16);
      chest.add(box,brass,0,1.398-i*.116,-.167,.376-i*.035,.052,.026,.16);
    }
  }
  if(strain==='sleeper' || strain==='drifter'){
    for(let i=-4;i<=4;i++){
      const a=i*.369;
      chest.add(shell,i%2?tint:0x665393,.265*Math.sin(a),1.534+.278*Math.cos(a),.118,.06,.153,.047,.16,0,-a);
    }
    for(const s of sides)chest.beam(0x5f446c,[s*.161,1.437,-.109],[0,1.307,-.163],.059,.033);
    if(strain==='drifter')chest.add(collar,0xd07256,0,1.289,-.157,.113,.126,.093);
  }
  if(strain==='cinder'){
    chest.add(shell,tint,0,1.269,.006,.227,.295,.182);
    face.add(shell,tint,0,.129,.028,.17,.197,.176);
    face.add(shell,slate,0,.142,-.084,.15,.126,.103);
    face.add(shell,0xacf0eb,0,.16,-.155,.121,.05,.047);
    for(const y of [1.17,1.32])chest.add(collar,bone,0,y,.006,.207,.175,.157,Math.PI/2);
  }
  if(strain==='rattle'){
    for(let i=-2;i<=2;i++){
      const h=.3-.062*Math.abs(i);
      chest.add(box,brass,i*.107,1.29,.169,.09,.43,.116);
      chest.add(shell,tint,i*.107,1.48+h/2,.16,.051,h*.65,.046);
      chest.add(shell,bone,i*.107,1.49+h,.16,.054,.041,.056);
      chest.add(shell,tint,i*.069,1.34,-.134,.034,.071,.035);
    }
  }
  if(strain==='mire'){
    for(let i=-3;i<=3;i++){
      chest.add(shell,0x5c4c34,i*.057,1.29,.109,.106,.21,.126);
      chest.add(spire,i%2?tint:0x53703a,i*.066,1.31,.27,.058,.245+.07*Math.cos(i*4),.043,1.34,0,-i*.31);
    }
    for(const s of sides){
      chest.add(shell,0x625235,s*.135,1.405,-.049,.124,.121,.13);
      chest.add(spire,tint,s*.20,1.385,-.151,.052,.228,.067,-2.64,0,s*.39);
      face.add(spire,tint,s*.081,.139,-.069,.034,.137,.048,-2.85,0,s*.11);
    }
    face.add(shell,0x625235,0,.235,.008,.146,.094,.133);
  }
  if(strain==='muffler'){
    face.add(collar,slate,0,.173,.008,.137,.156,.201);
    for(const s of sides){
      face.add(shell,slate,s*.126,.129,.005,.054,.097,.088);
      face.add(shell,tint,s*.156,.129,.006,.051,.084,.077);
      chest.beam(tint,[s*.15,1.43,-.102],[0,1.23,-.152],.057,.036);
    }
  }
  for(const mesh of [chest.mesh(actor.upper,material,false),face.mesh(actor.head,material,false)]){
    if(!mesh)continue;
    const {position,color}=mesh.geometry.attributes;
    for(let i=0;i<color.count;i++){
      const salt=Math.sin(36*position.getX(i)+11*position.getY(i))*Math.cos(25*position.getZ(i));
      const wear=.65+.35*salt;
      color.setXYZ(i,color.getX(i)*wear,color.getY(i)*wear,color.getZ(i)*wear);
    }
  }
}

// The server owns the footprint and lifetime of each hazard. A fixed rim
// marks the full radius even as the inner pulse travels across it.
const zoneColor={seep:accents.seep,bloom:accents.bloom,stomp:0xffbc82,rattle:0xffc451,mire:0xb69045,warning:0xff5b3e};
export function infectedCues(scene){
  const layers=[];
  function layer(name,geometry,capacity,opacity){
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({
      transparent:true,opacity,depthWrite:false,toneMapped:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    }),capacity);
    mesh.name=name;mesh.count=0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);layers.push(mesh);return mesh;
  }
  const rings=layer('Infected signals',new THREE.RingGeometry(.964,1,56).rotateX(-Math.PI/2),128,.93);
  const pools=layer('Infected zones',new THREE.CircleGeometry(1,48).rotateX(-Math.PI/2),48,.32);
  const spray=layer('Infected motes',new THREE.IcosahedronGeometry(1),384,.81);
  const cords=layer('Reeler cords',new THREE.CylinderGeometry(.022,.022,1,6),14,.97);
  const pose=new THREE.Object3D(),tint=new THREE.Color(),up=new THREE.Vector3(0,1,0);
  const from=new THREE.Vector3(),to=new THREE.Vector3(),axis=new THREE.Vector3();
  function stamp(layer,color,x,y,z,size){
    if(layer.count>=layer.instanceMatrix.count)return;
    pose.position.set(x,y,z);pose.scale.setScalar(size);
    pose.updateMatrix();
    layer.setMatrixAt(layer.count,pose.matrix);layer.setColorAt(layer.count++,tint.setHex(color));
  }
  return (world,avatars,reducedMotion)=>{
    const tick=world.frameTick??world.simTick??0;
    for(const layer of layers)layer.count=0;
    pose.quaternion.identity();
    for(const area of world.survival.zones??[]){
      const {kind,x,y,z,r,start,end}=area;
      const hue=zoneColor[kind];
      const t=THREE.MathUtils.clamp((tick-start)/(end-start),0,1);
      const pool=kind==='seep',warning=kind==='warning';
      stamp(rings,hue,x,y+.048,z,r);
      if(pool || warning || kind==='mire')stamp(pools,hue,x,y+.028,z,r);
      if(reducedMotion)continue;
      const pulse=warning ? 1-t : pool ? .72+.09*Math.sin(tick*.15) : t;
      stamp(rings,hue,x,y+.049,z,r*pulse);
      for(let i=0;i<12;i++){
        const angle=i*2.4;
        const u=pool?(t*4+i*.38)%1:t;
        const radius=r*(warning ? .974 : pool ? .55+.35*Math.sin(i*4) : Math.sqrt(u));
        const height=4*u*(1-u)*(kind==='bloom' ? 1.78 : warning ? .14 : .43);
        stamp(spray,hue,x+radius*Math.cos(angle),y+height+.044,z+radius*Math.sin(angle),.026+.058*(1-u));
      }
    }
    for(const z of world.npcs??[]){
      if(z.dead)continue;
      if(z.action==='windup' || z.action==='rage'){
        const hue=z.action==='rage'?0xff4e36:accents[z.strain];
        const remaining=THREE.MathUtils.clamp((z.actionUntil-tick)/24,0,1);
        stamp(rings,hue,z.x,z.y+.054,z.z,reducedMotion ? .66 : .41+.62*remaining);
      }
    }
    for(const z of world.npcs??[]){
      if(z.dead || z.action!=='pull')continue;
      const actor=avatars.get(z.id),victim=avatars.get(z.victim);
      if(!actor || !victim)continue;
      actor.head.localToWorld(from.set(0,.075,-.074));
      victim.upper.localToWorld(to.set(0,1.315,0));
      axis.subVectors(to,from);
      const length=axis.length();
      if(!length)continue;
      pose.position.lerpVectors(from,to,.5);
      pose.quaternion.setFromUnitVectors(up,axis.normalize());
      pose.scale.set(1,length,1);pose.updateMatrix();
      cords.setMatrixAt(cords.count,pose.matrix);
      cords.setColorAt(cords.count++,tint.setHex(accents.reeler));
    }
    for(const layer of layers){
      layer.visible=layer.count>0;
      if(!layer.visible)continue;
      layer.instanceMatrix.needsUpdate=true;
      layer.instanceColor.needsUpdate=true;
    }
  };
}

import * as THREE from 'three';
import {barricadeHP,halfSpan} from './survival-barricades.js';

// One shared batch of salvaged roadwork panels, feet and reflective chevrons.
function panelGeometry(Batch,cube){
  const b=new Batch();
  const steel=0x3c4b52, trim=0xaebabc, amber=0xf19a32, ink=0x182937;
  const box=(color,x,y,z,w,h,d)=>b.add(cube,color,x,y,z,w,h,d);
  const width=halfSpan*2;
  for(const side of [-1,1]){
    const x=side*(halfSpan-.17);
    box(steel,x,.07,0,.28,.15,.86);
    box(trim,x,.63,0,.15,1.22,.15);
    box(amber,x,1.24,0,.18,.10,.18);
    for(const face of [-1,1]){
      b.beam(steel,[x,.14,face*.36],[x,.65,0],.085);
      box(amber,x,.16,face*.37,.25,.05,.10);
    }
    b.beam(trim,[x,.3,side*.045],[-x,1.04,side*.045],.085,.07);
  }
  box(steel,0,.36,0,width,.16,.19);
  box(ink,0,.94,0,width,.38,.22);
  box(amber,0,.765,0,width,.04,.24);
  box(amber,0,1.115,0,width,.04,.24);
  for(const face of [-1,1]){
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        const x=side*(.21+i*.245);
        b.beam(i%2?0xffe8ac:amber,[x+side*.08,.81,face*.12],[x-side*.08,1.07,face*.12],.12,.025);
      }
      for(const y of [.36,.94])box(trim,side*1.43,y,face*.12,.075,.075,.05);
    }
  }
  box(ink,0,1.18,0,1.66,.13,.11);
  return b.geometry();
}

export function createBarricadeView(scene,Batch,cube,material){
  const panel=panelGeometry(Batch,cube);
  const meters=[0xff5237,0xffb73c,0x7ceed3].map(color=>new THREE.MeshBasicMaterial({color,toneMapped:false}));
  const pool=[];
  return function draw(walls){
    for(let i=0;i<walls.length;i++){
      const w=walls[i];
      if(!pool[i]){
        const body=new THREE.Mesh(panel,material),meter=new THREE.Mesh(cube,meters[2]);
        body.name='Squad barricade';
        body.receiveShadow=true;
        body.add(meter);
        scene.add(body);
        pool.push({body,meter});
      }
      const {body,meter}=pool[i], ratio=w.hp/barricadeHP;
      body.visible=true;
      body.position.set(w.x,w.y,w.z);
      body.rotation.y=-w.yaw;
      meter.position.set(.78*(ratio-1),1.18,0);
      meter.scale.set(1.56*ratio,.07,.13);
      meter.material=meters[ratio>.60 ? 2 : ratio>.25 ? 1 : 0];
    }
    for(let i=walls.length;i<pool.length;i++)pool[i].body.visible=false;
  };
}

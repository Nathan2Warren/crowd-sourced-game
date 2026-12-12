const infectedLooks=['rival-maia','rival-omar','rival-ines','rival-diego'];
export const infectedLook=id=>infectedLooks[id%infectedLooks.length];

const pallor=[0x99977c,0x888778,0xa79e88,0xaba58e];
const cloth=[0x765251,0x4b5a61,0x827768,0x758182];
const trousers=[0x33444a,0x3b3b33,0x3b414b,0x45424c];
export function infectedWardrobe(look,id){
  const cell=id%infectedLooks.length;
  return {...look,infectedFace:cell,skin:pallor[cell],top:cloth[cell],pants:trousers[cell],hair:0x383532,extra:null};
}

export function poseInfected(avatar, state, time, victim) {
  if(state.dead || state.climb || state.swimming)return;
  if(state.fall){
    if(state.fall.cause==='lostLeg'){
      // Tip forward into the same hip position as the prone rig. Stay down
      // through the last frames of the fall instead of playing its get-up.
      const t=Math.min(1,state.fall.age/.42);
      const lean=t*t*(3-2*t);
      avatar.body.rotation.x=-1.38*lean;
      avatar.body.position.y=.14*lean;
      avatar.body.position.z=.96*lean;
      avatar.head.rotation.x=.87*lean;
    }
    return;
  }
  if(state.stance==='prone'){
    const pull=state.moving ? Math.sin(time*5+state.infected) : 0;
    for(const {arm,forearm,side} of avatar.limbs){
      arm.rotation.set(2.05+side*.42*pull,side*.12,side*.24);
      forearm.rotation.set(.91-side*.40*pull,0,0);
    }
    return;
  }
  // Bias one shoulder forward and leave the other arm trailing. Tie the
  // lurch to the planted-foot cycle so it survives changes in chase speed.
  const lead=state.infected%2 ? -1 : 1;
  const gait=avatar.gait;
  const phase=state.moving && gait ? gait.phase*2*Math.PI : time*1.55+state.infected;
  const sway=Math.sin(phase),lurch=state.moving ? .5+.5*sway : .15;
  avatar.spine.rotation.x-=.27+.13*lurch;
  avatar.spine.rotation.z+=lead*(.055+.045*sway);
  avatar.head.rotation.x+=.11+.09*lurch;
  avatar.head.rotation.z=lead*(.17+.055*sway);
  for(const {arm,forearm,side} of avatar.limbs){
    const reaching=side===lead;
    arm.rotation.set(reaching?1.20+.27*lurch:.39-.20*sway,side*.09,side*(reaching?.18:.24));
    forearm.rotation.set(reaching?.20+.19*lurch:.51+.16*sway,0,-side*.09);
  }
  const {action,strain}=state;
  if(!action)return;
  const {spine,head}=avatar;
  if(action==='rest'){
    spine.rotation.x-=.58;
    head.rotation.x-=.32;
  }else if(action==='windup'){
    spine.rotation.x+=(strain==='brute' || strain==='seep') ? .58 : -.36;
    head.rotation.x=-spine.rotation.x;
  }else if(action==='leap' || action==='pin' || action==='rush' || action==='rage'){
    spine.rotation.x-=.37;
    head.rotation.x+=.38;
  }else if(action==='ride' && victim){
    // Render the smaller rider clinging to the survivor's shoulders while
    // the server moves the two actors together.
    const yaw=victim.root.rotation.y;
    avatar.root.rotation.y=yaw;
    avatar.root.position.copy(victim.root.position);
    avatar.root.position.x+=.26*Math.sin(yaw);
    avatar.root.position.z+=.26*Math.cos(yaw);
    avatar.root.position.y+=.59;
    avatar.shadow.visible=false;
  }
  for(const {arm,forearm,leg,knee,side} of avatar.limbs){
    if(action==='rest'){
      arm.rotation.set(.65,0,-side*.20);
      forearm.rotation.set(2.03,-side*.45,0);
    }else if(action==='windup' || action==='call'){
      const windBack=strain==='vault' || strain==='hitch' || strain==='ram';
      arm.rotation.set(windBack?-.87:2.38,0,side*.51);
      forearm.rotation.x=.46;
    }else if(action==='pull' || action==='pin' || action==='carry'){
      arm.rotation.set(action==='pull'?1.56:1.02,0,-side*.22);
      forearm.rotation.x=.36+.21*sway;
    }else if(action==='ride' || action==='leap'){
      arm.rotation.set(action==='ride' ? .84 : 2.21,0,side*.27);
      leg.rotation.set(1.45,0,side*.46);knee.rotation.x=-1.62;
    }else if(action==='rush' || action==='rage' || action==='flee'){
      arm.rotation.set(.1+side*sway*.88,0,side*.19);
      forearm.rotation.x=1.25;
    }
  }
}

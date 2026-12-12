import {footStickPace} from './foot-stick.js';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

const gestures={
  swimming:{name:'Swimming',axis:'Swim',look:'Drag to look',tip:'Hold Dive to descend. Hold Rise to surface or climb ashore.',help:'Equip scuba at the surface for a longer dive. Air refills at the surface.'},
  diving:{name:'Diving',axis:'Steer',look:'Drag to look',tip:'Choose a straight dive or a front flip. Tap Open for entry in the gold zone.',help:'Use the movement stick for a small course correction in the air.'},
  basketball:{name:'Basketball',axis:'Move',look:'Drag to aim',tip:'Face the hoop and hold Shoot. Release in the gold band.',help:'Walk off the court or tap Leave basketball to return to free roam.'},
  foot:{name:'On foot',axis:'Move',look:'Drag to look',tip:'Nudge the stick to run. Push forward to its edge to sprint. Swipe right of the stick to look.',help:'Hold Fire to shoot. Drag on Fire to aim while shooting. Open Gear to change stance or switch weapons.'},
  car:{name:'Driver',axis:'Steer',up:'Gas',down:'Reverse',look:'Drag to look',tip:'Push up for gas, down to brake or reverse. Move the stick sideways to steer.',help:'Swipe the right side to look around. Open Driver tools for the horn and rear view.'},
  engine:{name:'Fire engine',axis:'Steer',up:'Gas',down:'Reverse',look:'Drag to aim',tip:'Use the left stick to drive. Drag the right side to aim the roof monitor.',help:'Hold Spray water to cool a fire. Drag on Spray water to aim while driving.'},
  tank:{name:'Tank driver',axis:'Steer',up:'Gas',down:'Reverse',look:'Drag to aim',tip:'Push up to drive and sideways to turn. Drag the right side to aim the cannon.',help:'Hold Cannon to fire. Down on the stick brakes or reverses.'},
  helm:{name:'Boat helm',axis:'Steer',up:'Ahead',down:'Astern',look:'Drag to look',tip:'Push up for forward throttle, down for reverse, and sideways to steer.',help:'Swipe the right side to look around. Use the labeled helm action to leave your station.'},
  heli:{name:'Helicopter pilot',axis:'Fly',up:'Forward',down:'Back',look:'Drag to look',tip:'Hold Climb to lift off. Drag the stick to fly and swipe the right side to turn your view.',help:'Hold Descend to lower altitude. Fire missile launches straight ahead. Flight tools contains the cargo hook and seat controls.'},
  jet:{name:'Jet pilot',axis:'Throttle',up:'Faster',down:'Slower',look:'Drag to fly',tip:'Push up for throttle. Drag up or down to pitch and sideways to bank.',help:'Hold Cannon for guns, tap Missile to launch, and tap Bomb to drop. Release the right thumb to center the flight stick.'},
  turret:{name:'Gunner',look:'Drag to aim',tip:'Drag the open right side to turn the turret. Hold Fire turret to shoot.',help:'You can aim while holding Fire turret by dragging that same thumb.'},
  seat:{name:'Seated',look:'Drag to look',tip:'Swipe the right side to look around. Tap Leave dance to stand.',help:'Your movement and equipment controls return when you stand.'},
  volleyball:{name:'Beach volleyball',axis:'Move',look:'Drag to look',tip:'Follow the landing marker. Tap Dig for a low ball or Spike for a high ball near the net.',help:'Serve from behind your back line. Tap Leave volleyball to exit the game.'},
  skateboard:{name:'Skateboard',axis:'Steer',up:'Push',down:'Brake',look:'Drag to look',tip:'Tap Ollie and move the stick left or right to rotate in the air.',help:'Land with the board lined up along your direction of travel. Landing sideways at speed causes a wipeout.'},
};
export function createTouchControls(canvas,{wake,look,endLook,action,pause,blocked,releaseMouse}){
  const byId=id=>document.getElementById(id);
  const root=byId('touch-controls'),pad=byId('touch-pad'),knob=byId('touch-stick'),menu=byId('game-menu');
  const quick=byId('touch-actions'),tools=byId('touch-tools');
  const tip=byId('touch-tip'),lookCue=byId('touch-look'),reference=byId('touch-reference');
  const seen=new Set();
  try{for(const role of JSON.parse(localStorage.getItem('goy-theft-auto.touchTips.v1')||'[]'))seen.add(role);}catch{}
  let tipRole=null,lastRole=null,sawStick=false,sawLook=false;
  function dismissTip(){
    if(tipRole){seen.add(tipRole);try{localStorage.setItem('goy-theft-auto.touchTips.v1',JSON.stringify([...seen]));}catch{}}
    tip.hidden=true;tipRole=null;
  }
  function showTip(){
    if(!layout?.active || !visible)return;
    tipRole=layout.role;sawStick=sawLook=false;tip.querySelector('span').textContent=gestures[tipRole].tip;tip.hidden=false;
  }
  tip.querySelector('button').onclick=dismissTip;
  reference.querySelector('[data-replay-tip]').onclick=()=>{menu.close();showTip();};
  const primary=matchMedia('(pointer: coarse)');
  const holds=new Map(),buttons=new Map(),axes={x:0,y:0,sprint:false};
  let visible=false,moveId=null,lookId=null,prevX=0,prevY=0,originX=0,originY=0,radius=34;
  let current='',layout=null,hasGame=false;
  function capture(target,id){
    // A first touch may arrive while the desktop mouse lock is releasing.
    // Window listeners keep that contact live until its normal release.
    if(!document.pointerLockElement)target.setPointerCapture(id);
  }
  function consume(e){e.preventDefault();e.stopPropagation();}
  function clearPad(){
    moveId=null;axes.x=axes.y=0;axes.sprint=false;pad.classList.remove('sprinting');knob.style.transform='';
  }
  function reset(){
    clearPad();tools.hidden=true;quick.querySelector('[data-action=more]')?.setAttribute('aria-expanded','false');
    if(lookId!==null)endLook();
    lookId=null;
    for(const el of holds.values())el.classList.remove('down');
    holds.clear();
  }
  function setMode(on){
    if(visible===on)return;
    visible=on;root.hidden=!on;document.documentElement.classList.toggle('touch-play',on);
    if(!on){reset();tip.hidden=true;lastRole=null;current='';if(menu.open)menu.close();tools.hidden=true;}
    if(on && document.pointerLockElement===canvas)releaseMouse();
    if(on && layout)render(layout);
  }
  setMode(primary.matches);
  primary.addEventListener('change',e=>setMode(e.matches));
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')setMode(true);
    else if(e.pointerType==='mouse' && e.target===canvas)setMode(false);
  },true);

  function padMotion(e){
    const dx=(e.clientX-originX)/radius,dy=(e.clientY-originY)/radius;
    const distance=Math.hypot(dx,dy),amount=clamp((distance-.10)/.90,0,1);
    axes.x=distance?dx/distance*amount:0;axes.y=distance?-dy/distance*amount:0;
    axes.sprint=layout?.role==='foot' && footStickPace(axes.x,axes.y,axes.sprint).sprint;
    pad.classList.toggle('sprinting',axes.sprint);
    if(tipRole && amount>.35){sawStick=true;if(sawLook)dismissTip();}
    knob.style.transform='translate('+axes.x*radius+'px,'+-axes.y*radius+'px)';
  }
  pad.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch' || moveId!==null || blocked() || !hasGame)return;
    consume(e);wake();moveId=e.pointerId;
    const rect=pad.getBoundingClientRect();radius=rect.width*.34;
    originX=rect.left+rect.width/2;originY=rect.top+rect.height/2;
    capture(pad,moveId);padMotion(e);
  });
  function startLook(e){
    if(lookId!==null)return;
    lookId=e.pointerId;prevX=e.clientX;prevY=e.clientY;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch' || !visible || e.clientX<innerWidth*.36 || blocked() || !hasGame)return;
    consume(e);wake();startLook(e);capture(canvas,e.pointerId);
  });
  function press(e){
    const el=e.target.closest('button[data-action]');
    if(!el || e.pointerType!=='touch' || blocked() || !hasGame)return;
    consume(e);wake();capture(el,e.pointerId);
    const code=el.dataset.action;
    holds.set(e.pointerId,el);el.classList.add('down');
    if(code==='more'){tools.hidden=!tools.hidden;el.setAttribute('aria-expanded',String(!tools.hidden));return;}
    if(code==='KeyF')startLook(e);
    action(code);
    if(tools.contains(el) && !['KeyK','KeyV','ShiftLeft'].includes(code))tools.hidden=true;
  }
  quick.addEventListener('pointerdown',press);tools.addEventListener('pointerdown',press);
  function buttonClick(e){
    if(e.detail!==0 && e.pointerType!=='mouse')return;
    const btn=e.target.closest('button[data-action]');if(!btn || blocked() || !hasGame)return;
    if(btn.dataset.action==='more'){tools.hidden=!tools.hidden;return;}
    action(btn.dataset.action);
  }
  quick.addEventListener('click',buttonClick);tools.addEventListener('click',buttonClick);
  window.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch' || !visible)return;
    if(e.pointerId===moveId){consume(e);padMotion(e);}
    if(e.pointerId===lookId){
      const dx=e.clientX-prevX,dy=e.clientY-prevY;
      if(tipRole && Math.hypot(dx,dy)>2){sawLook=true;if(sawStick || !gestures[tipRole].axis)dismissTip();}
      consume(e);look(dx,dy);prevX=e.clientX;prevY=e.clientY;
    }
  },{passive:false});
  function release(e){
    if(e.pointerId===moveId)clearPad();
    if(e.pointerId===lookId){lookId=null;endLook();}
    const button=holds.get(e.pointerId);
    if(button){holds.delete(e.pointerId);if(![...holds.values()].includes(button))button.classList.remove('down');}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,release,true);
  window.addEventListener('resize',()=>{if(visible)pause();});
  window.addEventListener('pagehide',reset);
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});

  function setButtons(row,entries){
    const visibleCodes=new Set();
    for(const [code,label,disabled=false] of entries){
      let button=buttons.get(row.id+'/'+code);
      if(!button){
        button=document.createElement('button');button.type='button';button.className='touch-button';
        button.dataset.action=code;buttons.set(row.id+'/'+code,button);row.append(button);
      }
      button.hidden=false;button.disabled=disabled;
      if(button.textContent!==label)button.textContent=label;
      if(code==='more'){button.setAttribute('aria-controls','touch-tools');button.setAttribute('aria-expanded',String(!tools.hidden));}
      visibleCodes.add(code);
    }
    for(const el of row.children)if(!visibleCodes.has(el.dataset.action)){
      el.hidden=true;
      for(const [id,button] of holds)if(button===el)release({pointerId:id});
    }
  }
  function render(config){
    layout=config;hasGame=config.active;
    if(!visible)return;
    const key=JSON.stringify(config);
    if(key===current)return;
    current=key;
    const g=gestures[config.role];
    root.dataset.role=config.role;
    pad.querySelector('.pad-up').textContent=g.up||'▴';pad.querySelector('.pad-down').textContent=g.down||'▾';
    byId('touch-axis-label').textContent=g.axis||'';pad.setAttribute('aria-label',g.name+' joystick');
    lookCue.querySelector('span').textContent=g.look;
    reference.querySelector('h3').textContent=g.name;reference.querySelector('p').textContent=g.tip+' '+g.help;
    pad.hidden=!hasGame || !g.axis;quick.hidden=lookCue.hidden=!hasGame;
    if(!hasGame){tip.hidden=true;tipRole=null;lastRole=null;}
    else if(lastRole!==config.role){
      tipRole=null;tip.hidden=true;tools.hidden=true;lastRole=config.role;
      if(!seen.has(lastRole))showTip();
    }
    if(!hasGame){reset();tools.hidden=true;}
    setButtons(quick,config.quick);setButtons(tools,config.tools);
  }
  return {get active(){return visible;},axes,reset,render,
    down(code){for(const button of holds.values())if(button.dataset.action===code)return true;return false;}};
}

export function touchUseLabel(use){
  if(use?.role==='drive' && use.target!=='tank' && use.label.startsWith('Drive ')){
    return 'Get in '+use.label.slice(6);
  }
  return use?.label;
}

export function touchLayout({role,active,pistol,swapPistol,canRefuel,canSpear,scuba,submerged,jamBoard,fishAction,canReload,holsterLabel,onBoard,canOpen,throwable,melee,shoot,use,dogAction,stance,canAim,sighted,jump,sprint,seat,occupancy,hook,caseAction,race,replay,cruiserLights}){
  const foot=role==='foot',heli=role==='heli',jet=role==='jet';
  const quick=[],extra=[];
  if(role==='swimming'){
    quick.push(['KeyC','Dive'],['Space','Rise / climb']);
    if(!submerged)quick.push(['KeyG',scuba?'Stow scuba':'Equip scuba']);
    if(canSpear)quick.push(['KeyF','Spear']);
    if(use)quick.push(['KeyE',use]);
    return {active,role,axis:gestures.swimming.axis,quick,tools:[]};
  }
  if(role==='diving'){
    if(onBoard)quick.push(['Space','Straight dive'],['KeyC','Front flip']);
    else if(canOpen)quick.push(['Space','Open for entry']);
    return {active,role,axis:gestures.diving.axis,quick,tools:[]};
  }
  if(fishAction)quick.push(['KeyG',fishAction,fishAction==='Watch the float']);
  if(use)quick.push(['KeyE',use]);
  if(canRefuel)quick.push(['KeyU','Refuel']);
  if((foot || pistol) && canReload)quick.push(['reload','Reload']);
  if(foot && holsterLabel)quick.push(['Digit0',holsterLabel]);
  if(foot && dogAction)quick.push(['KeyX',dogAction]);
  if(jamBoard)quick.push(['KeyF','Kickflip'],['KeyX','Shove-it']);
  if(shoot)quick.push(['KeyF','Shoot']);
  if(canAim && !melee)quick.push(['aim',sighted?'Lower sight':'Aim']);
  if((foot || role==='volleyball' || role==='skateboard') && jump)quick.push(['Space',jump]);
  if(heli)quick.push(['Space','Climb'],['ShiftLeft','Descend'],['KeyR','Missile']);
  if(jet)quick.push(['KeyR','Missile'],['KeyB','Bomb']);
  if(pistol || (foot?canAim:['heli','jet','turret','tank','engine'].includes(role))){
    const label=pistol?'Fire pistol':role==='engine'?'Spray water':heli?'Forward guns':role==='turret'?'Fire turret':jet || role==='tank'?'Cannon':foot && melee?'Swing':foot && throwable?'Throw':'Fire';
    quick.push(['KeyF',label]);
  }
  if(foot){
    if(stance)extra.push(['KeyC',stance==='crouch'?'Stand':'Crouch'],['KeyZ',stance==='prone'?'Stand':'Prone'],['run',sprint?'Walk':'Sprint']);
    if(canAim || holsterLabel)extra.push(['tool','Switch weapon']);
    if(caseAction)extra.push(['KeyG','Handle case']);
    if(replay)extra.push(['KeyR','Replay']);
  }
  if(swapPistol)extra.push(['KeyP',pistol?'Mounted controls':'Draw pistol']);
  if(seat)seat.forEach((name,i)=>{
    const occupied=occupancy?.[i];
    extra.push(['Digit'+(i+1),occupied?name+' · '+occupied:name+' seat',!!occupied]);
  });
  if(heli)extra.push([hook?'KeyL':'KeyK',hook?'Release load':'Hold hook']);
  if(['car','engine'].includes(role))extra.push(['KeyH','Horn'],['KeyV','Look back']);
  if(cruiserLights!=null)extra.push(['KeyL',cruiserLights?'Lights off':'Lights on']);
  if(race)extra.push(['KeyT','Marina Sprint']);
  const toolsName=foot?'Gear':heli || jet?'Flight tools':role==='helm' || role==='turret'?'Crew tools':'Driver tools';
  if(extra.length)quick.push(['more',toolsName]);
  return {active,role,axis:gestures[role].axis,quick,tools:extra};
}

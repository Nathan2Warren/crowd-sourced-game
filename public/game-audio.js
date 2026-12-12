import {venueSet} from './venue-soundtrack.js';
import {courtContactAudio,courtContactBuffer} from './basketball-audio.js';
import {hoop} from './basketball-layout.js';
import {wheelContactSounds,wheelLandingBuffer} from './skate-touchdown.js';
import {beachDJ} from './beach-club.js';
import {dogWhimper,dogWhimpers} from './dog-whimper.js';
import {sharkBiteVoiceGain} from './shark-dog-feedback.js';
import {projectorRoar} from './projector-roar.js';
import {dogOwnerDialogue,ownerSpeech} from './dog-owner-dialogue.js';
import {marineBlastCalls,marineImpactSound} from './marine-float.js';
import {crowdPanicAudio,crowdVoices} from './crowd-panic-audio.js';
import {bankDesk} from './bank-rules.js';
import {vaultDoorCenter} from './bank-vault.js';
import {vaultAlarmed} from './bank-presentation.js';
import {clubSpeaker} from './club-lucero.js';
import {ambientScene,ambientBuffer} from './district-ambience.js';
import {doorBuffer,doorCue} from './car-door-sound.js';
import {roadHandle} from './road-cabin.js';
import {isCheetahCar} from './supercar-layout.js';
import {fallAudioTracker} from './collapse-sound-cues.js';
import {MAP} from './world.js';
import {signalingCruiser,sirenLoop} from './pursuit-signals.js';
import {tireMix,tireScreechMix,tireLoop} from './tire-road-sound.js';
import {acousticSpace,transmission} from './acoustic-space.js';
import {civilianEngineLoop,civilianEngineMix} from './civilian-engine.js';
import {tankDriveLoop,tankDriveMix} from './tank-drive-audio.js';
import {treeCrackBuffer} from './tree-crack-audio.js';
import {jetLoop,jetMix} from './jet-audio.js';
import {jetKinds,helicopterKinds,isHelicopterKind} from './aircraft-fleet.js';
import {weaponSound,chainGunLoop} from './weapon-sound.js';
import {roadContactSound,roadLandingSound} from './road-contact-sound.js';
import {isArcadeMelee,meleeAudioTracker,meleeBuffer} from './arcade-melee-feedback.js';

import {fatalBiteCalls,sharkDefeatSound,sharkStrikeWaterSound} from './shark-defeat-audio.js';
import {dolphinCalls,dolphinSound} from './dolphin-audio.js';
import {boatLoop,boatMix} from './boat-audio.js';
import {placement as spatialPlacement,soundProfile,dopplerFactor,distantBlend,variation,roomImpulse,outdoorImpulse} from './spatial-audio.js';
import {createSoundBank} from './sound-bank.js';
import {footstepTracker,footstepSurface} from './footstep-audio.js';
import {CITY} from './world.js';
// Each voice is synthesized once per AudioContext and reused for playback.
const shapes={
  'water-pop':[.23,92,1310,16],'ember-wash':[.20,48,820,11],masonry:[.61,57,850,7.8],settling:[.35,140,1810,15],collapse:[1.8,46,940,4.5],
  glass:[.68,0,1800,1], wood:[.38,145,1400,11], impact:[.13,270,3000,25], 'vehicle-person-hit':[.30,115,1000,18], metal:[.27,470,3300,16],
  headPop:[.16,340,2600,30], explosion:[1.05,63,790,4.5], wreck:[1.55,47,1050,3.8],
};
function synth(context,name) {
  if(name.startsWith('melee/'))return meleeBuffer(context,name.slice(6));
  if(name.startsWith('hoops/'))return courtContactBuffer(context,name.slice(6));
  if(name.startsWith('park-wheel/'))return wheelLandingBuffer(context,name==='park-wheel/bike');
  if(name.startsWith('dog-whimper-'))return dogWhimper(context,name==='dog-whimper-small');
  if(name==='projector-roar')return projectorRoar(context);
  if(name==='marine-impact')return marineImpactSound(context);
  if(name==='shark-strike-water')return sharkStrikeWaterSound(context);
  if(name==='shark-defeat')return sharkDefeatSound(context);
  if(name.startsWith('amb/'))return ambientBuffer(context,name.slice(4));
  if(name==='door-open' || name==='door-close')return doorBuffer(context,name==='door-close');
  if(name==='patrol-siren')return sirenLoop(context);
  if(name==='tree-crack')return treeCrackBuffer(context);
  if(name==='branch-alarm'){
    const rate=context.sampleRate,buffer=context.createBuffer(1,Math.round(rate*1.6),rate);
    const wave=buffer.getChannelData(0);
    // Two struck pitches and a rest distinguish the indoor bell from a passing siren.
    for(let i=0;i<wave.length;i++){
      const time=i/rate,second=time>=.34,t=second?time-.34:time;
      const angle=2*Math.PI*(second?622:784)*t;
      const envelope=Math.min(1,t*240)*Math.exp(-8*t)*Math.min(1,(1.6-time)*35);
      wave[i]=envelope*(.58*Math.sin(angle)+.23*Math.sin(2.71*angle)+.12*Math.sin(4.13*angle));
    }
    return buffer;
  }
  if(name.startsWith('tread/'))return tireLoop(context,name.slice(6));
  if(name==='district-fire'){
    const rate=context.sampleRate,buffer=context.createBuffer(1,rate*2,rate),samples=buffer.getChannelData(0);
    let seed=2447,brown=0,pop=0;
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const n=seed/2147483648-1;
      brown+=(n-brown)*.041;pop*=.986;
      if(seed<3100000)pop=.15+Math.abs(n)*.35;
      const edge=Math.min(1,i/256,(samples.length-1-i)/256);
      samples[i]=edge*(brown*.68+n*pop);
    }
    return buffer;
  }
  if(name==='horn'){
    const rate=context.sampleRate,buffer=context.createBuffer(1,Math.ceil(rate*.43),rate),samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++){
      const t=i/rate,a=t*Math.PI*2;
      const tone=Math.sin(a*392)+.72*Math.sin(a*494)+.34*Math.sin(a*784)+.19*Math.sin(a*1176);
      samples[i]=.48*Math.tanh(tone)*Math.min(1,t*45,Math.max(0,.43-t)*13);
    }
    return buffer;
  }
  if(name.startsWith('civilian/'))return civilianEngineLoop(context,name.slice(9));
  if(name==='jetFan' || name==='jetExhaust')return jetLoop(context,name==='jetExhaust');
  if(name==='tank-engine' || name==='tank-tracks')return tankDriveLoop(context,name==='tank-tracks');
  if(name==='chainGun')return chainGunLoop(context);
  if(name.startsWith('landing-'))return roadLandingSound(context,name==='landing-hard');
  if(name.startsWith('bump-'))return roadContactSound(context,name.includes('hard'),name.endsWith('wood'));
  if(name==='outboard' || name==='wake')return boatLoop(context,name);
  const loop=name==='engine' || name==='rotor';
  const [length,bass,cutoff,decay]=shapes[name] ?? [1,0,0,0];
  const rate=context.sampleRate,buffer=context.createBuffer(1,Math.round(length*rate),rate);
  const samples=buffer.getChannelData(0);
  let seed=18791,low=0,phase=0;
  for(let i=0;i<samples.length;i++) {
    const t=i/rate;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1;
    low+=(noise-low)*(1-Math.exp(-2*Math.PI*(loop ? 700 : cutoff)*1/rate));
    if(loop) {
      const rotor=name==='rotor';
      const cycle=t*(rotor ? 18 : 32);
      const thump=Math.exp(-(cycle%1)*(rotor ? 6 : 4));
      const motor=Math.sin(2*Math.PI*t*(rotor ? 53 : 64))+.33*Math.sin(2*Math.PI*t*(rotor ? 106 : 96));
      samples[i]=rotor ? .30*motor+.57*thump*(.8*Math.sin(2*Math.PI*72*t)+.7*low)
        : .37*motor+.48*thump*(Math.sin(2*Math.PI*32*t)+low);
    } else if(name==='glass'){
      const crack=(noise-low)*Math.exp(-48*t);
      const chime=[.026,.079,.138,.217,.36].reduce((a,start,k)=>{
        const u=t-start;
        return u<0?a:a+Math.exp(-u*(18+k*2))*Math.sin(u*(12500+k*3480))*(.19-k*.02);
      },0);
      samples[i]=Math.min(1,t*2200)*(crack*.85+chime);
    } else if(name==='headPop') {
      phase+=2*Math.PI*bass*(1+2*Math.exp(-37*t))/rate;
      samples[i]=Math.min(1,t*950)*Math.exp(-decay*t)*(.83*Math.sin(phase)+.17*low);
    } else {
      phase+=2*Math.PI*bass*(.55+1.6*Math.exp(-22*t))/rate;
      const tail=Math.min(1,(length-t)*45);
      const body=Math.sin(phase)*Math.exp(-decay*t);
      const grit=low*Math.exp(-decay*t*.85);
      const ring=name==='metal' ? .27*Math.sin(2*Math.PI*1260*t)*Math.exp(-13*t) : 0;
      samples[i]=Math.min(1,t*1400)*tail*(.56*body+1.05*grit+ring);
    }
  }
  return buffer;
}

const gunVoice=weapon=>weapon==='turret' || weapon==='yachtGun' ? 'turret' : weapon===2 ? 'sidearm' : weapon===3 ? 'rifle' : 'carbine';
const bodies=new Set(['player','npc','shark','dolphin','manatee','dog','alligator']);
const panes=new Set(['glass','vehicleGlass','crystal']);
// What a round struck, for the impact recording.
export function bulletSurface(shot){
  if(shot.injury || bodies.has(shot.hitKind))return 'body';
  if(panes.has(shot.hitKind))return 'glass';
  if(shot.hitKind==null || shot.hitKind==='scenery' || shot.hitKind==='insured')return 'ground';
  return 'metal';
}
const placement=(listener,yaw,point,name)=>spatialPlacement(listener,yaw,point,soundProfile(name));

export function createGameAudio(button,slider,level,caption) {
  const action=button.querySelector('#sound-action');
  const key='goy-theft-auto.audio.v1';
  let settings={muted:false,volume:.6};
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved && typeof saved.muted==='boolean' && Number.isFinite(saved.volume))
      settings={muted:saved.muted,volume:Math.max(0,Math.min(1,saved.volume))};
  } catch {}
  let context,master,limiter,roomBus,outdoorBus,bank,environmentWorld;
  let listenerSpace=acousticSpace(null,null);
  let priorSharks,priorManatees;
  let previousDolphins,previousSharkDefeats;
  let previousVehicles={},lastGlass=0,lastTree=0,lastWall=0,lastWoodClip='',nextEnvironment=0;
  const civilianVoices=crowdPanicAudio(),thefts=dogOwnerDialogue(),ownerLine=ownerSpeech();
  let captionTimer;
  const sprayLines=new Map();
  const collapse=fallAudioTracker(MAP.buildings);
  const musicLoading=new Set(),musicRetryAt=new Map();
  async function loadMusic(name,file){
    if(buffers.has(name) || musicLoading.has(name) || performance.now()<(musicRetryAt.get(name)??0))return;
    musicLoading.add(name);
    try{
      const response=await fetch('./audio/'+file);
      if(!response.ok)throw Error('Music unavailable');
      buffers.set(name,await context.decodeAudioData(await response.arrayBuffer()));
      musicRetryAt.delete(name);
    }catch{musicRetryAt.set(name,performance.now()+30000);}
    finally{musicLoading.delete(name);}
  }
  let recordingsStarted=false;
  async function loadRecordings(){
    if(recordingsStarted || !context)return;
    recordingsStarted=true;
    await Promise.all(Object.entries({'hoops/swish':'outdoor-net',wood:'wood-crack','wood-02':'wood-crack-02','wood-03':'wood-crack-03','wood-06':'wood-crack-06','tree-crack':'tree-crack-09',collapse:'building-collapse-567249', 'shark-defeat':'shark-defeat',glass:'plate-glass',rotor:'helicopter-rotor-third','tank-engine':'tank-engine-heavy',masonry:'concrete-impact',settling:'concrete-settle','vehicle-person-hit':'vehicle-person-hit','tank-car-crush':'tank-car-crush','tire-squeal':'tire-squeal','crowd-reactions':'crowd-reactions'}).map(async ([name,file])=>{
      try{
        const res=await fetch('./audio/'+file+(name.startsWith('wood')||name==='tree-crack'?'.flac':name==='collapse'||name==='tank-car-crush'||name==='tire-squeal'?'.mp3':name==='rotor'?'.wav':'.ogg'));
        if(!res.ok)return;
        // Decode the packed mono dialogue at its native bandwidth even on a 96 kHz output.
        const Offline=window.OfflineAudioContext || window.webkitOfflineAudioContext;
        const decoder=name==='crowd-reactions' && Offline ? new Offline(1,1,24000) : context;
        const buffer=await decoder.decodeAudioData(await res.arrayBuffer());
        if(name==='tire-squeal'){
          const fade=Math.min(Math.floor(buffer.sampleRate*.12),Math.floor(buffer.length/3));
          for(let channel=0;channel<buffer.numberOfChannels;channel++){
            const samples=buffer.getChannelData(channel);
            for(let i=0;i<fade;i++){
              samples[i]*=i/fade;
              samples[samples.length-1-i]*=i/fade;
            }
          }
        }
        buffers.set(name,buffer);
      }catch{/* Keep synthesized playback available on browsers without Opus. */}
    }));
  }
  const venuePlayers=new Map();
  const flameEmitters=new Map();
  const buffers=new Map(),loops=new Map(),voices=new Set();
  function controls() {
    if(settings.muted || settings.volume<=0 || document.hidden)ownerLine.stop();
    action.textContent=settings.muted ? 'Unmute' : 'Mute';
    button.setAttribute('aria-label',settings.muted ? 'Unmute game sound' : 'Mute game sound');
    button.setAttribute('aria-pressed',String(settings.muted));
    slider.value=String(Math.round(settings.volume*100));level.value=slider.value+'%';
    if(master) master.gain.setTargetAtTime(settings.muted || document.hidden ? 0 : settings.volume,context.currentTime,.012);
  }
  function save() {
    try { localStorage.setItem(key,JSON.stringify(settings)); } catch {}
    controls();
  }
  controls();
  slider.oninput=()=>{settings.volume=Number(slider.value)/100;save();};
  document.addEventListener('visibilitychange',controls);
  // Prepare only the silent graph while the page is idle. Leave the master
  // disconnected and keep the live context and sample bank unset until input.
  const Audio=window.AudioContext || window.webkitAudioContext;
  let prepared;
  function prepare(idle){
    const ctx=new Audio();
    try{
      if(idle && ctx.state==='running')ctx.suspend().catch(()=>{});
      const compressor=ctx.createDynamicsCompressor();
      compressor.threshold.value=-12;compressor.ratio.value=5;
      // Two shared reverbs for hard rooms and outdoor echoes.
      const bus=impulse=>{
        const input=ctx.createGain(),verb=ctx.createConvolver();
        verb.normalize=false;verb.buffer=impulse;input.connect(verb);verb.connect(compressor);
        return input;
      };
      return {ctx,compressor,room:bus(roomImpulse(ctx)),outdoor:bus(outdoorImpulse(ctx,CITY))};
    }catch(error){
      ctx.close().catch(()=>{});
      throw error;
    }
  }
  if(Audio)window.requestIdleCallback?.(()=>{
    if(context || document.hidden || settings.muted || !settings.volume)return;
    try{prepared=prepare(true);}catch{/* Some browsers require a gesture even for setup. */}
  });
  function unlock(event) {
    if(!event.isTrusted || event.metaKey || event.altKey || event.ctrlKey || !Audio)return;
    if(!context) {
      const graph=prepared??prepare(false);
      context=graph.ctx;limiter=graph.compressor;roomBus=graph.room;outdoorBus=graph.outdoor;
      master=context.createGain();
      master.gain.value=settings.muted || document.hidden ? 0 : settings.volume;
      limiter.connect(master);master.connect(context.destination);
      bank=createSoundBank(context);
      for(const category of ['weapons','impacts','footsteps'])void bank.load(category);
    }
    // Queue resume even if a suspend from idle preparation is still pending.
    if(prepared || context.state!=='running')context.resume().catch(()=>{});
    prepared=null;
    if(!recordingsStarted)window.speechSynthesis?.getVoices();
    void loadRecordings();
  }
  // The recorded take when its category has loaded, otherwise the synthesized one.
  function sample(name,loop,variant){
    const recorded=loop ? bank?.loop(name) : bank?.pick(name,variant);
    if(recorded)return {buffer:recorded,level:bank.gain(name),recorded:true};
    const designed=['carbine','sidearm','turret','launch','rifle'].includes(name);
    const dolphin=name.startsWith('dolphin/');
    const key=designed || dolphin ? name+variant : name;
    if(!buffers.has(key))buffers.set(key,dolphin ? dolphinSound(context,name.slice(8),variant) :
      designed ? weaponSound(context,name==='rifle'?'carbine':name,variant) : synth(context,synthAlias[name]??name));
    return {buffer:buffers.get(key),level:1,recorded:false};
  }
  const synthAlias={'supercar-engine':'engine'};
  const hasSynth=name=>!/-(far|high)$/.test(name) && !/^(step\/|bullet-|ricochet)/.test(name);
  function voice(name,loop=false,variant=0) {
    const take=sample(name,loop,variant);
    const source=context.createBufferSource(),gain=context.createGain(),pan=context.createStereoPanner();
    source.buffer=take.buffer;source.loop=loop;
    const tone=context.createBiquadFilter();tone.type='lowpass';tone.Q.value=.65;tone.frequency.value=20000;
    const room=context.createGain(),echo=context.createGain();room.gain.value=echo.gain.value=0;
    source.connect(gain);gain.connect(pan);pan.connect(tone);tone.connect(limiter);
    tone.connect(room);room.connect(roomBus);tone.connect(echo);echo.connect(outdoorBus);
    const v={source,gain,pan,tone,room,echo,level:take.level,profile:soundProfile(name),nextTone:0,transmission:1};voices.add(v);
    source.onended=()=>{voices.delete(v);for(const node of [source,gain,pan,tone,room,echo])node.disconnect();};
    return v;
  }
  const audible=()=>context?.state==='running' && !settings.muted && settings.volume>0 && !document.hidden;
  // Walls and doors, air absorption over range and the head's shadow for
  // sources behind share one low-pass; reverb sends follow the listener's space.
  function passage(voice,point,place){
    const now=context.currentTime;
    if(now>=voice.nextTone){
      voice.transmission=transmission(listenerSpace,acousticSpace(point,environmentWorld));
      const hz=Math.min(750+19250*voice.transmission**2,place?.air??20000);
      if(!voice.nextTone)voice.tone.frequency.value=hz;
      else voice.tone.frequency.setTargetAtTime(hz,now,.045);
      const indoors=!!listenerSpace.id,wet=place?.wet??.3,p=voice.profile;
      const room=indoors ? 2.4*listenerSpace.reflection*p.room*wet : 0;
      const echo=indoors ? .18*p.echo*wet*listenerSpace.opening : (listenerSpace.reflection ? 1.4 : 1)*.34*p.echo*wet;
      if(!voice.nextTone){voice.room.gain.value=room;voice.echo.gain.value=echo;}
      else{voice.room.gain.setTargetAtTime(room,now,.08);voice.echo.gain.setTargetAtTime(echo,now,.08);}
      voice.nextTone=now+.085;
    }
    return .42+.58*voice.transmission;
  }
  function burst(name,point,listener,yaw,volume,eventId=0,segment=null) {
    if(!audible() || !point || voices.size>=32)return;
    if(!hasSynth(name) && !bank?.has(name))return;
    const place=placement(listener,yaw,point,name);
    if(place.gain<.006 && !bank?.has(name+'-far'))return;
    // Guns and blasts swap to a distant recording as range grows.
    const reach=soundProfile(name).ref,far=bank?.has(name+'-far') ? distantBlend(place.distance,reach*1.1,reach*5) : 0;
    const spoken=name==='bank-robbery' || segment;
    const vary=spoken ? {rate:1,gain:1} : variation(eventId+(name.length<<4));
    const start=context.currentTime+place.delay;
    for(const [layer,mix] of [[name,1-.85*far],[name+'-far',far]]){
      if(mix<.02 || (layer!==name && !bank.has(layer)))continue;
      const v=voice(layer,false,eventId);
      v.source.playbackRate.value=vary.rate;
      const level=layer===name ? place.gain : 1/(1+(place.distance/(reach*4))**1.5);
      v.gain.gain.value=volume*v.level*vary.gain*mix*level*passage(v,point,place);v.pan.pan.value=place.pan;
      if(segment)v.source.start(start,segment.start,segment.duration);
      else v.source.start(start);
    }
    return true;
  }
  let bankSerial=0,pendingBankClip=false,bankVoiceUntil=0,lastVaultPhase=null;
  let previousRides;
  let previousDogs;
  const courtSounds=courtContactAudio();
  const meleeSounds=meleeAudioTracker();
  function melee(actors,tick,listener,yaw){
    meleeSounds.step(actors,tick,listener,(name,point,gain,seq)=>burst(name,point,listener,yaw,.78*gain,seq));
  }
  // A spear throw thumps out of the band; a catch lands with a soft wet impact.
  const heardSpears=new Map();
  function spears(players,tick,listener,yaw){
    for(const who of players??[]){
      const last=who.spearfishing?.last;
      if(!last || heardSpears.get(who.id)===last.tick)continue;
      heardSpears.set(who.id,last.tick);
      if(tick-last.tick>12)continue;
      burst('water-pop',last.from,listener,yaw,.62,last.tick);
      if(last.catch)burst('marine-impact',last.to,listener,yaw,.5,last.tick);
    }
  }
  function reset(world) {
    bankSerial=world?.bank?.serial??0;pendingBankClip=false;bankVoiceUntil=0;
    courtSounds.reset(world?.basketball);
    meleeSounds.reset();heardSpears.clear();
    previousRides=world?.rides;
    previousDogs=world?.dogs;
    thefts.reset(world?.dogs);ownerLine.stop();clearTimeout(captionTimer);
    if(caption)caption.hidden=true;
    collapse.reset();flameEmitters.clear();
    priorSharks=world?.sharks;priorManatees=world?.manatees;
    previousDolphins=world?.dolphins;
    previousSharkDefeats=world?.sharkDefeats;
    environmentWorld=world;

    listenerSpace=acousticSpace(null,null);
    for(const key of venuePlayers.keys())stopVenue(key);
    for(const v of voices)v.source.stop();
    voices.clear();loops.clear();walking.reset();passing.clear();nextEnvironment=0;lastJetRange=null;lastPatrol=null;
    lastGlass=world?.doors?.glassSeq??0;
    lastTree=world?.doors?.treeSeq??0;
    lastWall=world?.doors?.wallSeq??0;
    previousVehicles={};
    sprayLines.clear();
    civilianVoices.reset(audibleResidents(world));
    if(world)for(const [key,v] of roadAndAirVehicles(world))previousVehicles[key]=v;
  }
  function audibleResidents(world){
    if(!world?.volleyball)return world?.npcs;
    return [...world.npcs,...world.basketball.npcs.filter((_,i)=>world.basketball.players[i]==null),
      ...world.volleyball.flatMap(game=>game.phase==='closed'?[]:game.athletes.filter((_,i)=>game.players[i]==null))];
  }
  function roadAndAirVehicles(world){
    return [['rover',world.rover],['rover2',world.rover2],['rover3',world.rover3],...helicopterKinds.map(kind=>[kind,world[kind]]),...jetKinds.map(kind=>[kind,world[kind]]),['supercar',world.supercar],...[...(world.traffic??[]),...(world.patrolCars??[])].map(c=>[c.id,c])].filter(([,v])=>v);
  }
  function events(world,listener,yaw,shots,light='day') {
    environmentWorld=world;
    const bankState=world.bank;
    if(bankState){
      const near=Math.hypot(listener.x-bankDesk.x,listener.y-bankDesk.y,listener.z-bankDesk.z)<30;
      if(bankState.serial!==bankSerial){
        bankSerial=bankState.serial;
        pendingBankClip=bankState.phase==='alarm' && near && audible();
      }
      if(bankState.phase!=='alarm' || !near || !audible())pendingBankClip=false;
      if(near && audible())loadMusic('bank-robbery','bank-robbery.mp3');
      if(pendingBankClip && buffers.has('bank-robbery') && burst('bank-robbery',bankDesk,listener,yaw,1,bankState.serial)){
        bankVoiceUntil=context.currentTime+buffers.get('bank-robbery').duration;
        pendingBankClip=false;
      }
    }
    dogWhimpers(previousDogs,world.dogs,world.simTick,(dog,tick,contact)=>{
      const gain=contact?sharkBiteVoiceGain(contact,listener):1;
      if(gain>0)burst(dog.size<.9?'dog-whimper-small':'dog-whimper-large',contact??dog,listener,yaw,.89*gain,tick);
    });
    previousDogs=world.dogs;
    listenerSpace=acousticSpace(listener,world);
    courtSounds.step(world.basketball,cue=>{
      if(Math.hypot(listener.x-hoop.x,listener.z-hoop.z)<=38)
        burst('hoops/'+cue.kind,hoop,listener,yaw,cue.kind==='swish'?.66:.86,cue.id);
    });
    wheelContactSounds(previousRides,world.rides,world.simTick,(kind,event)=>{
      if(Math.hypot(listener.x-event.x,listener.z-event.z)<28)
        burst('park-wheel/'+kind,event,listener,yaw,.25+.48*event.impact,event.tick);
    });
    previousRides=world.rides;
    const residents=audibleResidents(world);
    for(const npc of residents??[]){
      const time=npc.drenchedAt;
      if(time==null || time===sprayLines.get(npc.id) || world.simTick-time>18 || npc.dead)continue;
      sprayLines.set(npc.id,time);
      const mouth={x:npc.x,y:npc.y+1.5,z:npc.z};
      if(Math.hypot(listener.x-mouth.x,listener.z-mouth.z)>30 || document.hidden)continue;
      const index=(time+npc.id.length)%3,clip=[3,6,11][index];
      if(caption){
        clearTimeout(captionTimer);caption.hidden=false;
        caption.textContent=npc.name+' · “'+['Stop it!','Go away!','What are you doing?'][index]+'”';
        captionTimer=setTimeout(()=>{caption.hidden=true;},2400);
      }
      if(audible() && buffers.has('crowd-reactions'))
        burst('crowd-reactions',mouth,listener,yaw,1.18,time,crowdVoices[5][clip]);
    }
    thefts.step(world,listener,(line,owner,mouth,fade,tick)=>{
      if(document.hidden)return;
      const show=text=>{
        if(!caption)return;
        clearTimeout(captionTimer);caption.hidden=false;caption.textContent=owner.name+' · “'+text+'”';
        captionTimer=setTimeout(()=>{caption.hidden=true;},2900);
      };
      show(line.say);
      if(!audible())return;
      const level=fade*placement(listener,yaw,mouth).gain;
      ownerLine.say(line,settings.volume*level,()=>{
        if(!audible() || !buffers.has('crowd-reactions'))return;
        show(line.fallback);
        burst('crowd-reactions',mouth,listener,yaw,1.28*fade,tick,line.clip);
      });
    });
    if(context && context.currentTime>=nextEnvironment){
      nextEnvironment=context.currentTime+.2;
      const {bed,water}=ambientScene(world.map==='brickell',listener,light,listenerSpace);
      const beachRange=world.map==='brickell'?Math.hypot(listener.x-beachDJ.x,listener.y-beachDJ.y,listener.z-beachDJ.z):Infinity;
      const inEarshot=world.map==='brickell' && Math.hypot(listener.x-clubSpeaker.x,listener.z-clubSpeaker.z)<19;
      let party=null,partyRange=36;
      for(const b of world.boats??[]){
        if(!b.partyYacht || b.wrecked)continue;
        const range=Math.hypot(listener.x-b.x,listener.y-b.y-2,listener.z-b.z);
        if(range<partyRange){party=b;partyRange=range;}
      }
      if(party && audible())loadMusic('lucero','lucero-trio.ogg');
      venueMusic('beach-dj',beachDJ,beachRange<32,.72*Math.max(0,1-beachRange/32),listener,yaw);
      motor('lucero',party,!!party && buffers.has('lucero'),1,.55*(1-partyRange/36),listener,yaw,'yacht-party-music');
      venueMusic('club-speakers',clubSpeaker,inEarshot,.56,listener,yaw);
      const vault=bankState?.vault;
      if(vault?.phase==='open' && (lastVaultPhase==='fuse' || (lastVaultPhase && lastVaultPhase!=='open' && vault.method==='charge')))
        burst('explosion',vaultDoorCenter,listener,yaw,1.1,0);
      lastVaultPhase=vault?.phase;
      const bankAlarm=bankState?.phase==='alarm' || bankState?.phase==='handoff' || vaultAlarmed(vault);
      const nearBank=bankAlarm && Math.hypot(listener.x-bankDesk.x,listener.y-bankDesk.y,listener.z-bankDesk.z)<45;
      motor('branch-alarm',bankDesk,nearBank,1,context.currentTime<bankVoiceUntil?.24:.84,listener,yaw);
      const local=new Set();
      for(const layer of [bed,water]){
        if(!layer || layer.gain<.009)continue;
        const key='amb/'+layer.name;local.add(key);
        motor(key,layer.point,true,1,layer.gain,listener,yaw);
      }
      for(const key of loops.keys())if(key.startsWith('amb/') && !local.has(key))stopMotor(key);
    }
    const impact=s=>burst('marine-impact',{x:s.hitX,y:s.hitY,z:s.hitZ},listener,yaw,.88,s.hitSeq);
    marineBlastCalls(previousDolphins,world.dolphins,impact);
    marineBlastCalls(priorSharks,world.sharks,impact);
    marineBlastCalls(priorManatees,world.manatees,impact);
    priorSharks=world.sharks;priorManatees=world.manatees;
    fatalBiteCalls(previousSharkDefeats,world.sharkDefeats,world.simTick,listener,
      event=>{
        const variant=event.tick+event.sharkIndex;
        burst('shark-defeat',event,listener,yaw,.86,variant);
        burst('shark-strike-water',event,listener,yaw,.51,variant);
      });
    previousSharkDefeats=world.sharkDefeats;
    dolphinCalls(previousDolphins,world.dolphins,listener,(kind,point,gain,id)=>
      burst('dolphin/'+kind,point,listener,yaw,gain,id));
    previousDolphins=world.dolphins;
    for(const e of world.doors?.glassSounds??[])if(e.seq>lastGlass)burst('glass',e,listener,yaw,.95,e.seq);
    lastGlass=world.doors?.glassSeq??0;
    for(const e of world.doors?.treeSounds??[])if(e.seq>lastTree)burst('tree-crack',e,listener,yaw,1.1,e.seq);
    lastTree=world.doors?.treeSeq??0;
    for(const e of world.doors?.wallSounds??[])if(e.seq>lastWall){
      if(e.material==='wood'){
        const choices=['wood','wood-02','wood-03','wood-06'].filter(name=>buffers.has(name));
        let clip=choices[e.seq%choices.length]??'wood';
        if(choices.length>1 && clip===lastWoodClip)clip=choices[(choices.indexOf(clip)+1)%choices.length];
        lastWoodClip=clip;
        burst(clip,e,listener,yaw,1.05,e.seq);
      }else burst('masonry',e,listener,yaw,.94,e.seq);
    }
    lastWall=world.doors?.wallSeq??0;
    collapse.step(world.doors?.structureFalls??[],cue=>{
      if(voices.size>=24)return;
      burst(cue.collapse?'collapse':cue.settling?'settling':'masonry',cue,listener,yaw,cue.collapse ? .9 : cue.settling ? .42 : .55,Math.round(cue.at*100));
    });
    let nearest,range=34;
    for(const f of Object.values(world.doors?.fires??{})){
      if(f.stage!=='burning')continue;
      const distance=Math.hypot(listener.x-f.x,listener.y-f.y,listener.z-f.z);
      if(distance<range){nearest=f;range=distance;}
    }
    motor('district-fire',nearest,!!nearest,1,.73,listener,yaw);
    civilianVoices.step(residents,world.simTick,listener,(cue,mouth,gain,id)=>{
      if(buffers.has('crowd-reactions'))burst('crowd-reactions',mouth,listener,yaw,gain,id,cue);
    });
    const impacts=[];
    for(const shot of shots) {
      if(isArcadeMelee(shot.weapon) || (shot.weapon==='muzzle' && isArcadeMelee(shot.firedWeapon)))continue;
      if(shot.hit)impacts.push(shot);
      if(shot.weapon==='molotov')burst(shot.water?'water-pop':'ember-wash',shot.to,listener,yaw,.55,shot.id);
      else if(shot.weapon==='ember'){
        if(audible())flameEmitters.set(shot.shooter,{point:shot.from,until:context.currentTime+.32});
      }
      else if(shot.weapon==='roadSplash')burst('shark-strike-water',shot.to,listener,yaw,.49+.61*shot.power,shot.id);
      else if(shot.weapon==='vehicleWreck')burst('wreck',shot.to,listener,yaw,1.3,shot.id);
      else if(shot.weapon==='vehicleCrush'){
        burst(buffers.has('tank-car-crush')?'tank-car-crush':'metal',shot.to,listener,yaw,1.05,shot.id);
        if(buffers.has('tank-car-crush'))burst('metal',shot.to,listener,yaw,.27,shot.id);
      }
      else if(shot.weapon==='vehiclePersonHit')burst('vehicle-person-hit',shot.to,listener,yaw,.75,shot.id);
      else if(shot.weapon==='muzzle' && shot.firedWeapon!=='pilotGun' && !(world.map==='brickell' && isHelicopterKind(shot.source)))burst(gunVoice(shot.firedWeapon),shot.from,listener,yaw,.9,shot.id);
      else if(shot.weapon==='launch')burst('launch',shot.from,listener,yaw,.93,shot.id);
      else if(shot.weapon==='missile')burst('explosion',shot.to,listener,yaw,1.2,shot.id);
      else if(shot.hit && shot.injury!=='headPop'){
        const surface=bulletSurface(shot);
        if(bank?.has('bullet-'+surface)){
          burst('bullet-'+surface,shot.to,listener,yaw,surface==='body'?.7:.55,shot.id);
          if((surface==='ground' || surface==='metal') && shot.id%4===0)burst('ricochet',shot.to,listener,yaw,.4,shot.id);
        }
        else burst(surface==='metal' ? 'metal' : 'impact',shot.to,listener,yaw,.45);
      }
      if(shot.injury==='headPop')burst('headPop',shot.injuryPoint ?? shot.to,listener,yaw,.84,shot.id);
    }
    for(const [id,emitter] of flameEmitters){
      const active=audible() && context.currentTime<emitter.until;
      motor('projector-roar',emitter.point,active,1,.77,listener,yaw,'projector-'+id);
      if(!active)flameEmitters.delete(id);
    }
    const nextVehicles={};
    for(const [kind,vehicle] of roadAndAirVehicles(world)) {
      const prior=previousVehicles[kind],bump=vehicle.contactSound,landing=vehicle.landingSound;
      const cue=!isHelicopterKind(kind) && !jetKinds.includes(kind) && doorCue(prior,vehicle);
      if(cue)burst(cue,roadHandle(vehicle,vehicle.takeover?.progress??vehicle.boarding?.progress??0),listener,yaw,cue==='door-close'?.61:.39);
      if(prior && landing && landing.id!==prior.landingSound?.id){
        burst(landing.speed>=5?'landing-hard':'landing-soft',landing,listener,yaw,Math.min(1.35,.28+.10*landing.speed),landing.id);
      }
      if(prior && vehicle.horn && prior.horn?.id!==vehicle.horn.id)burst('horn',vehicle.horn,listener,yaw,.94,vehicle.horn.id);
      const contact=prior && bump && bump.id!==prior.contactSound?.id;
      if(contact) {
        const name='bump-'+(bump.speed>3?'hard':'soft')+'-'+(bump.wood?'wood':'body');
        burst(name,bump,listener,yaw,Math.min(1.3,.27+.085*bump.speed));
      }
      if(isHelicopterKind(kind) && prior && vehicle.wrecked && !prior.wrecked)burst('wreck',vehicle,listener,yaw,1.3);
      else if(prior && !vehicle.wrecked && !contact && vehicle.hp<prior.hp && !impacts.some(hit=>hit.hitKind===kind ||
        (hit.weapon==='missile' && Math.hypot(vehicle.x-hit.to.x,vehicle.y-hit.to.y,vehicle.z-hit.to.z)<5))) {
        burst('metal',vehicle,listener,yaw,.72);
      }
      nextVehicles[kind]=vehicle;
    }
    previousVehicles=nextVehicles;
  }
  function stopVenue(key) {
    const player=venuePlayers.get(key);
    if(!player)return;
    player.set.stop();
    for(const node of [player.gain,player.pan,player.tone,player.room,player.echo])node.disconnect();
    venuePlayers.delete(key);
  }
  function venueMusic(key,point,active,volume,listener,yaw) {
    if(!active || !audible()){stopVenue(key);return;}
    let player=venuePlayers.get(key);
    if(!player){
      const gain=context.createGain(),pan=context.createStereoPanner(),tone=context.createBiquadFilter();
      tone.type='lowpass';tone.frequency.value=20000;tone.Q.value=.65;gain.gain.value=0;
      const room=context.createGain(),echo=context.createGain();room.gain.value=echo.gain.value=0;
      gain.connect(pan);pan.connect(tone);tone.connect(limiter);tone.connect(room);room.connect(roomBus);tone.connect(echo);echo.connect(outdoorBus);
      player={gain,pan,tone,room,echo,profile:soundProfile('voice'),nextTone:0,transmission:1,set:venueSet(context,gain)};
      venuePlayers.set(key,player);
    }
    const now=context.currentTime,place=placement(listener,yaw,point);
    player.gain.gain.setTargetAtTime(volume*place.gain*passage(player,point,place),now,.08);
    player.pan.pan.setTargetAtTime(place.pan,now,.05);
    void player.set.update();
  }
  function stopMotor(key) {
    const track=loops.get(key);
    if(!track)return;
    const now=context.currentTime;
    track.gain.gain.setTargetAtTime(0,now,.04);
    track.source.stop(now+.18);loops.delete(key);
  }
  function motor(name,v,active,rate,volume,listener,yaw,key=name) {
    if(!active || !audible()) {
      stopMotor(key);
      return;
    }
    let track=loops.get(key);
    // Swap in the recording once it has loaded.
    if(track && track.source.buffer!==sample(name,true,0).buffer){
      stopMotor(key);track=null;
    }
    if(!track) {
      track=voice(name,true);
      track.gain.gain.value=0;track.doppler=1;
      track.source.start();
      loops.set(key,track);
    }
    const now=context.currentTime,place=placement(listener,yaw,v,name);
    // Doppler from how fast the range is closing, smoothed over a few frames.
    const elapsed=track.heard ? now-track.heard.at : 0;
    if(elapsed>.03){
      const closing=(track.heard.distance-place.distance)/elapsed;
      track.doppler+=(dopplerFactor(closing)-track.doppler)*Math.min(1,elapsed*6);
    }
    if(!track.heard || elapsed>.03)track.heard={distance:place.distance,at:now};
    track.source.playbackRate.setTargetAtTime(rate*track.doppler,now,.13);
    track.gain.gain.setTargetAtTime(volume*track.level*place.gain*passage(track,v,place),now,.08);
    track.pan.pan.setTargetAtTime(place.pan,now,.05);
  }
  // A recorded engine idles near its natural pitch and blends into a
  // high-rev recording as revs climb, instead of pitching one loop 3x.
  const highLayer=name=>name.startsWith('civilian/') ? 'engine-high' : name+'-high';
  function engine(name,v,active,rate,volume,listener,yaw,key=name){
    if(!bank?.has(name)){motor(name,v,active,rate,volume,listener,yaw,key);stopMotor(key+'/high');return;}
    const revs=Math.max(0,Math.min(1,(rate-.8)/2.2)),high=highLayer(name);
    const both=bank.has(high);
    motor(name,v,active,.94+(both?.45:.9)*revs,volume*(both?Math.cos(revs*Math.PI/2)**.6:1),listener,yaw,key);
    if(both)motor(high,v,active && revs>.02,.78+.42*revs,volume*.9*Math.sin(revs*Math.PI/2)**.8,listener,yaw,key+'/high');
  }
  function engines(listener,yaw,heli,rover,boats=[],chainFiring=false,supercar=null,heli2=null,secondChainFiring=false,extraRovers=[],extraHelis=[]) {
    motor('chainGun',heli,chainFiring && heli.fuel!==0,1,.94,listener,yaw);
    if(heli2)motor('chainGun',heli2,secondChainFiring && heli2.fuel!==0,1,.94,listener,yaw,'chainGun2');
    engine('engine',rover,rover.driver!=null && !rover.wrecked && rover.fuel!==0,.8+Math.min(2.1,Math.abs(rover.speed)*.13),.28,listener,yaw);
    for(const car of extraRovers)if(car)engine('engine',car,car.driver!=null && !car.wrecked && car.fuel!==0,.8+Math.min(2.1,Math.abs(car.speed)*.13),.28,listener,yaw,'engine/'+car.kind);
    if(supercar)engine('supercar-engine',supercar,supercar.driver!=null && !supercar.wrecked && supercar.fuel!==0,1.12+Math.abs(supercar.speed)*.064,.27,listener,yaw,'cheetah-engine');
    const airspeed=Math.hypot(heli.vx??0,heli.vz??0);
    const drive=(heli.pilot!=null || heli.abandonedFor!=null) && !heli.wrecked && heli.fuel!==0;
    const near=Math.hypot(heli.x-listener.x,heli.y-listener.y,heli.z-listener.z)<180;
    motor('rotor',heli,drive && near,heli.grounded?.88:1+Math.min(.085,airspeed*.002),heli.grounded?.41:.61,listener,yaw);
    if(heli2){
      const speed=Math.hypot(heli2.vx??0,heli2.vz??0);
      const active=(heli2.pilot!=null || heli2.abandonedFor!=null) && !heli2.wrecked && heli2.fuel!==0;
      const nearby=Math.hypot(heli2.x-listener.x,heli2.y-listener.y,heli2.z-listener.z)<180;
      motor('rotor',heli2,active && nearby,heli2.grounded?.88:1+Math.min(.085,speed*.002),heli2.grounded?.41:.61,listener,yaw,'rotor2');
    }
    for(const [kind,craft] of extraHelis){
      if(!craft)continue;
      const speed=Math.hypot(craft.vx??0,craft.vz??0);
      const active=(craft.pilot!=null || craft.abandonedFor!=null) && !craft.wrecked && craft.fuel!==0;
      const nearby=Math.hypot(craft.x-listener.x,craft.y-listener.y,craft.z-listener.z)<180;
      motor('rotor',craft,active && nearby,craft.grounded?.88:1+Math.min(.085,speed*.002),craft.grounded?.41:.61,listener,yaw,'rotor/'+kind);
      motor('chainGun',craft,craft.chainFiring && craft.fuel!==0,1,.94,listener,yaw,'chainGun/'+kind);
    }
    const present=new Set();
    for(const boat of boats) {
      if((boat.driver==null && !boat.cruising) || boat.wrecked)continue;
      if(boat.cruising && Math.hypot(boat.x-listener.x,boat.z-listener.z)>45)continue;
      const mix=boatMix(boat), motorKey='boat/motor/'+boat.id, wakeKey='boat/wake/'+boat.id;
      if(boat.fuel!==0){
        present.add(motorKey);
        motor('outboard',boat,true,mix.motorRate,mix.motorVolume,listener,yaw,motorKey);
      }
      if(mix.wakeVolume>.001) {
        present.add(wakeKey);
        motor('wake',boat,true,mix.wakeRate,mix.wakeVolume,listener,yaw,wakeKey);
      }
    }
    for(const key of loops.keys())if(key.startsWith('boat/') && !present.has(key))stopMotor(key);
  }
  function trafficEngines(listener,yaw,cars){
    const sounding=new Set();
    for(const car of cars){
      if(car.wrecked || car.fuel===0 || (car.npcDriver==null && car.driver==null) ||
        Math.hypot(car.x-listener.x,car.y-listener.y,car.z-listener.z)>65)continue;
      const key='traffic/'+car.id;
      sounding.add(key);
      if(isCheetahCar(car)){
        engine('supercar-engine',car,true,1.12+Math.abs(car.speed)*.064,.27,listener,yaw,key);
        continue;
      }
      const mix=civilianEngineMix(car);
      engine('civilian/'+car.model,car,true,mix.rate,mix.gain,listener,yaw,key);
      if(car.model==='engine' && car.water){
        const jetKey=key+'/water',end=car.water;
        const charged=Math.min(1,Math.max(0,((environmentWorld?.simTick??end.since)-end.since)/11));
        sounding.add(jetKey);
        motor('wake',car,true,1.6+.85*charged,.23+.26*charged,listener,yaw,jetKey);
        if(end.ny!=null){
          const splashKey=key+'/splash';sounding.add(splashKey);
          motor('wake',end,true,.90,.26,listener,yaw,splashKey);
        }
      }
    }
    for(const key of loops.keys())if(key.startsWith('traffic/') && !sounding.has(key.replace(/\/high$/,'')))stopMotor(key);
  }
  function roadTires(listener,yaw,cars){
    const active=new Set();
    for(const car of cars){
      if(!car || !audible() || Math.hypot(car.x-listener.x,car.y-listener.y,car.z-listener.z)>32)continue;
      const mix=tireMix(car);
      if(!mix)continue;
      const key='tread/'+(car.id??car.kind??'rover')+'/';
      active.add(key+mix.surface);
      motor('tread/'+mix.surface,car,true,mix.rate,mix.volume,listener,yaw,key+mix.surface);
      if(mix.flat){
        active.add(key+'flat');
        motor('tread/flat',car,true,mix.rate,mix.volume*(1+.18*mix.flat),listener,yaw,key+'flat');
      }
      const screech=tireScreechMix(car),screechKey='screech/'+(car.id??car.kind??'rover');
      if(screech && buffers.has('tire-squeal')){
        active.add(screechKey);
        motor('tire-squeal',car,true,screech.rate,screech.volume,listener,yaw,screechKey);
      }
    }
    for(const key of loops.keys())if((key.startsWith('tread/') || key.startsWith('screech/')) && !active.has(key))stopMotor(key);
  }
  let lastJetRange=null,lastPatrol=null;
  function patrolSiren(listener,yaw,cars=[],dt=1/60){
    let nearest,range=120;
    for(const car of cars){
      if(!signalingCruiser(car))continue;
      const d=Math.hypot(car.x-listener.x,car.y-listener.y,car.z-listener.z);
      if(d<range){range=d;nearest=car;}
    }
    // The shared motor path applies Doppler to the siren like any moving source.
    lastPatrol=nearest?{id:nearest.id,range}:null;
    motor('patrol-siren',nearest,!!nearest,1,.68,listener,yaw);
  }
  function jetEngine(listener,yaw,jets,dt){
    const jet=(Array.isArray(jets)?jets:[jets]).filter(j=>j && !j.wrecked && j.fuel!==0 && Math.abs(j.speed)>=.15)
      .sort((a,b)=>Math.hypot(a.x-listener.x,a.y-listener.y,a.z-listener.z)-Math.hypot(b.x-listener.x,b.y-listener.y,b.z-listener.z))[0];
    const range=jet?Math.hypot(jet.x-listener.x,jet.y-listener.y,jet.z-listener.z):Infinity;
    if(!jet || jet.wrecked || jet.fuel===0 || Math.abs(jet.speed)<.15 || range>225 || !audible()){
      lastJetRange=null;stopMotor('jetFan');stopMotor('jetExhaust');return;
    }
    lastJetRange=range;
    const mix=jetMix(jet,listener,0);
    motor('jetFan',jet,true,mix.fanRate,mix.fanGain,listener,yaw);
    motor('jetExhaust',jet,true,mix.exhaustRate,mix.exhaustGain,listener,yaw);
  }
  function tankEngine(listener,yaw,tank){
    const mix=tankDriveMix(tank,listener);
    motor('tank-engine',tank,!!mix?.engineGain,mix?.engineRate,mix?.engineGain,listener,yaw);
    motor('tank-tracks',tank,!!mix?.trackGain,mix?.trackRate,mix?.trackGain,listener,yaw);
  }
  function yachtEngine(listener,yaw,yacht){
    const active=yacht?.driver!=null && !yacht.wrecked;
    const speed=Math.abs(yacht?.speed??0);
    motor('outboard',yacht,active,.57+speed*.034,.26,listener,yaw,'yacht-diesels');
    motor('wake',yacht,active && speed>.4,.72+speed*.035,Math.min(.24,speed*.042),listener,yaw,'yacht-wake');
  }
  const walking=footstepTracker();
  const seatKinds=['heli','heli2','heli3','heli4','jet','jet2','jet3','rover','rover2','rover3','supercar','tank','yacht'];
  function footsteps(listener,yaw,actors,world){
    if(!audible() || !world || !bank?.has('step/concrete'))return;
    const seated=new Set();
    for(const v of seatKinds.map(kind=>world[kind]).concat(world.traffic??[],world.boats??[],world.patrolCars??[])){
      if(v)for(const id of [v.driver,v.pilot,v.gunner,v.npcDriver])if(id!=null)seated.add(id);
    }
    walking.step(actors,listener,seated,({actor,gain,landing,seed})=>{
      const surface=footstepSurface(actor,acousticSpace(actor,world));
      const name=bank.has('step/'+surface) ? 'step/'+surface : 'step/concrete';
      const foot={x:actor.x,y:actor.y+.05,z:actor.z};
      burst(name,foot,listener,yaw,(landing?1.25:1)*.55*gain,seed*31+String(actor.id).length);
      if(landing)burst(name,foot,listener,yaw,.4*gain,seed*31+7);
    });
  }
  // A supersonic round passing close cracks once, at its nearest point.
  const passing=new Map();
  function flybys(listener,yaw,bullets,localId){
    if(!audible() || !listener)return;
    const live=new Set();
    for(const b of bullets??[]){
      if(b?.id==null || b.shooter===localId)continue;
      live.add(b.id);
      const d=Math.hypot(b.x-listener.x,b.y-(listener.y+1.5),b.z-listener.z);
      const seen=passing.get(b.id);
      if(!seen){passing.set(b.id,{min:d,at:{x:b.x,y:b.y,z:b.z},done:false});continue;}
      if(seen.done)continue;
      if(d<seen.min){seen.min=d;seen.at={x:b.x,y:b.y,z:b.z};continue;}
      if(seen.min<4.5 && d>seen.min+.05){
        seen.done=true;
        burst('bullet-flyby',seen.at,listener,yaw,.75*(1.2-seen.min/6),Number(b.id)||0);
      }
    }
    for(const key of passing.keys())if(!live.has(key))passing.delete(key);
  }
  function toggleMute() {
    settings.muted=!settings.muted;
    save();
  }
  return {unlock,reset,events,footsteps,flybys,melee,spears,engines,trafficEngines,patrolSiren,roadTires,jetEngine,tankEngine,yachtEngine,toggleMute};
}

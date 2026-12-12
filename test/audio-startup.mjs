import assert from 'node:assert/strict';
import {createGameAudio} from '../public/game-audio.js';

// The idle callback may run before or after the first user gesture.
let idle,created=0,resumed=0,suspended=0,connected=0,requests=0;
const destination={},played=[];
const param=()=>({setTargetAtTime(){}});
class Audio {
  constructor(){created++;}
  state='running';sampleRate=8000;destination=destination;
  createBuffer(channels,length){
    const data=Array.from({length:channels},()=>new Float32Array(length));
    return {getChannelData:i=>data[i]};
  }
  currentTime=0;
  async decodeAudioData(url){return {url};}
  createBufferSource(){return {playbackRate:param(),connect(){},start(){if(!this.loop)played.push(this.buffer);}};}
  createStereoPanner(){return {pan:param(),connect(){}};}
  createBiquadFilter(){return {Q:{},frequency:param(),connect(){}};}
  createGain(){return {gain:param(),connect(node){if(node===destination)connected++;}};}
  createDynamicsCompressor(){return {threshold:{},ratio:{},connect(){}};}
  createConvolver(){return {connect(){}};}
  async suspend(){suspended++;this.state='suspended';}
  async resume(){resumed++;this.state='running';}
}
globalThis.window={AudioContext:Audio,requestIdleCallback:cb=>{idle=cb;}};
globalThis.document={hidden:false,addEventListener(){}};
globalThis.fetch=async()=>{requests++;return {ok:false};};
const build=()=>createGameAudio({querySelector:()=>({}),setAttribute(){}},{},{},{});
const game=build();
idle();
assert.equal(created,1);assert.equal(suspended,1);
game.unlock({isTrusted:false});
game.unlock({isTrusted:true,metaKey:true});
assert.equal(connected,0);assert.equal(requests,0);assert.equal(resumed,0);
game.unlock({isTrusted:true});
assert.equal(connected,1);assert(requests>0);assert.equal(resumed,1);
const firstLoad=requests;
game.unlock({isTrusted:true});
assert.equal(requests,firstLoad);assert.equal(created,1);assert.equal(connected,1);

const early=build();
early.unlock({isTrusted:true});
idle();
assert.equal(created,2);assert.equal(connected,2);assert.equal(suspended,1);
document.hidden=true;
build();idle();
assert.equal(created,2);
document.hidden=false;
globalThis.localStorage={getItem:()=>JSON.stringify({muted:true,volume:.7})};
build();idle();
assert.equal(created,2);
delete globalThis.localStorage;
window.AudioContext=class extends Audio {
  constructor(){if(!gesture)throw Error('Gesture required');super();}
};
let gesture=false;
const strict=build();
idle();
assert.equal(created,2);
gesture=true;
strict.unlock({isTrusted:true});
assert.equal(created,3);assert.equal(connected,3);

// A world snapshot can carry both the bank mission and nearby impact events.
// Exercise the actual sound bank before and after the recording arrives.
window.AudioContext=Audio;
globalThis.fetch=async url=>({ok:url.includes('/impacts/bullet-ground-'),arrayBuffer:async()=>url});
const room=build(),listener={x:0,y:1,z:15},world={bank:{phase:'idle',serial:0},simTick:1,npcs:[]};
const impacts=Array.from({length:12},(_,i)=>({id:i+1,hit:true,hitKind:'scenery',to:listener}));
room.events(world,listener,0,impacts);
assert.equal(played.length,0,'events are safe before a gesture');
room.unlock({isTrusted:true});
room.events(world,listener,0,impacts.slice(0,1));
assert.equal(played.length,1);
assert(played[0].getChannelData,'unfinished load uses a synthetic impact');
await new Promise(resolve=>setImmediate(resolve));
room.events(world,listener,0,impacts);
assert.equal(played.length,1+impacts.length);
for(const buffer of played.slice(1))assert.match(buffer.url,/\/impacts\/bullet-ground-/);
room.events({...world,bank:null},listener,0,impacts.slice(0,1));
assert.match(played.at(-1).url,/\/impacts\/bullet-ground-/);
room.toggleMute();
room.events(world,listener,0,impacts);
assert.equal(played.length,2+impacts.length,'muted rooms stay silent');

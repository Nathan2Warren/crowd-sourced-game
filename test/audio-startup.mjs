import assert from 'node:assert/strict';
import {createGameAudio} from '../public/game-audio.js';

// The idle callback may run before or after the first user gesture.
let idle,created=0,resumed=0,suspended=0,connected=0,requests=0;
const destination={};
class Audio {
  constructor(){created++;}
  state='running';sampleRate=8000;destination=destination;
  createBuffer(channels,length){
    const data=Array.from({length:channels},()=>new Float32Array(length));
    return {getChannelData:i=>data[i]};
  }
  createGain(){return {gain:{},connect(node){if(node===destination)connected++;}};}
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

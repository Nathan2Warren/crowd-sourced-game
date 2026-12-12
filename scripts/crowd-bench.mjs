// Loopback only. Compare the same crowd at rest and during synchronized action.
// Use node scripts/crowd-bench.mjs [player count] [active|quiet].
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import WebSocket from 'ws';

const count=Number(process.argv[2]??12),mode=process.argv[3]??'active';
if(!Number.isInteger(count)||count<1||count>16||!['quiet','active'].includes(mode))throw Error('Use 1–16 players and active or quiet');
const server=spawn(process.execPath,['server.js'],{
  cwd:new URL('..',import.meta.url),stdio:['ignore','pipe','inherit'],
  env:{...process.env,HOST:'127.0.0.1',PORT:'0',GOY_THEFT_AUTO_MAP:'brickell',
    GOY_THEFT_AUTO_MODE:'',GAME_REDIRECT_URL:'',DATABASE_URL:''}
});
const peers=[],closed=once(server,'close'),signal=AbortSignal.timeout(30000);
let timer;
try{
  const [line]=await Promise.race([once(server.stdout,'data',{signal}),closed.then(([code])=>{
    throw Error('Game server exited before listening (status '+code+')');
  })]);
  const [,port]=String(line).match(/http:\/\/127\.0\.0\.1:(\d+)/);
  await Promise.all(Array.from({length:count},async()=>{
    const peer=new WebSocket('ws://127.0.0.1:'+port+'/world');
    peers.push(peer);
    await once(peer,'open',{signal});
    peer.send(JSON.stringify({type:'snapshotEncoding',encoding:'shared-deflate'}));
  }));
  const samples=[],observer=peers[0];
  let seq=0,initial;
  observer.send(JSON.stringify({type:'diagnostics',enabled:true}));
  const done=new Promise((resolve,reject)=>{
    for(const peer of peers){
      peer.on('error',reject);
      peer.once('close',()=>reject(Error('A test player disconnected')));
    }
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    observer.on('message',(data,binary)=>{
      // The binary snapshot directly follows its diagnostics on this socket.
      if(binary){
        if(samples.length)samples.at(-1).wireBytes=data.length;
        if(samples.length===180)resolve();
        return;
      }
      const message=JSON.parse(data);
      if(message.type!=='diagnostics')return;
      initial??=message.snapshot;
      if(message.snapshot-initial<45)return;
      samples.push({...message,terrainSamples:message.collision?.terrainSamples??0});
      if(samples.length===180 && count<3)resolve();
    });
  });
  const start=performance.now();
  timer=setInterval(()=>{
    const target=Math.floor((performance.now()-start)*.03);
    while(seq<target){
      const input=JSON.stringify({type:'input',seq:++seq,x:0,z:0,yaw:0,aimYaw:0,aimPitch:.55,weapon:1,fire:mode==='active'});
      for(const peer of peers)peer.send(input);
    }
  },8);
  await done;
  const stats=key=>{
    const values=samples.map(s=>s[key]).sort((a,b)=>a-b);
    return {mean:+(values.reduce((a,b)=>a+b,0)/values.length).toFixed(3),p95:+values[Math.floor(values.length*.95)].toFixed(3)};
  };
  if(mode==='active' && !samples.some(s=>s.rounds>0))throw Error('No activity recorded');
  const last=samples.at(-1);
  const fields=['rounds','roundMs','terrainSamples','maxTickMs','cpuMs','publishMs','publishGapMs','snapshotBytes'];
  if(count>=3)fields.push('wireBytes');
  console.log(JSON.stringify({count,mode,...Object.fromEntries(fields.map(k=>[k,stats(k)])),
    dropped:last.dropped,skipped:last.skipped}));
}finally{
  clearInterval(timer);
  for(const peer of peers)peer.terminate();
  server.kill();await closed;
}

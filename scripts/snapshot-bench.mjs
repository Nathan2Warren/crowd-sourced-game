// Compare native WebSocket compression with browser opt-in on a local,
// idle Brickell server. Each measurement starts its own fresh room.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {inflateSync} from 'node:zlib';
import WebSocket from 'ws';

const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
async function measure(count,shared){
  const server=spawn(process.execPath,['server.js'],{
    cwd:new URL('..',import.meta.url),
    env:{...process.env,HOST:'127.0.0.1',PORT:'0',GOY_THEFT_AUTO_MAP:'brickell',
      GOY_THEFT_AUTO_MODE:'',GAME_REDIRECT_URL:'',DATABASE_URL:''},
    stdio:['ignore','pipe','inherit'],
  });
  const closed=once(server,'close'),clients=[];
  try{
    const [log]=await once(server.stdout,'data');
    const [,port]=String(log).match(/http:\/\/127\.0\.0\.1:(\d+)/);
    for(let i=0;i<count;i++)clients.push(new WebSocket('ws://127.0.0.1:'+port+'/world'));
    await Promise.all(clients.map(c=>once(c,'open')));
    if(shared)for(const c of clients)c.send(JSON.stringify({type:'snapshotEncoding',encoding:'shared-deflate'}));
    const peer=clients[0],cpu=[],gaps=[],publish=[];
    let binaryFrames=0,skipped;
    peer.send(JSON.stringify({type:'diagnostics',enabled:true}));
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Timed out sampling snapshots')),30000);
      peer.on('message',(data,binary)=>{
        const m=JSON.parse(binary?inflateSync(data):data);
        if(m.type==='snapshot' && binary && skipped!=null)binaryFrames++;
        if(m.type!=='diagnostics')return;
        if(m.snapshot<=45){skipped=m.skipped;binaryFrames=0;return;}
        cpu.push(m.cpuMs);
        publish.push(m.publishMs);
        gaps.push(m.publishGapMs);
        if(cpu.length===90){
          clearTimeout(timeout);
          console.log({clients:count,shared,medianCpuMs:median(cpu),medianPublishMs:+median(publish).toFixed(3),
            p95GapMs:+gaps.sort((a,b)=>a-b)[85].toFixed(2),binaryFrames,skipped:m.skipped-skipped});
          resolve();
        }
      });
    });
  }finally{
    clients.forEach(c=>c.terminate());
    server.kill();
    await closed;
  }
}

for(const count of [2,3,6,12]){
  await measure(count,false);
  await measure(count,true);
}

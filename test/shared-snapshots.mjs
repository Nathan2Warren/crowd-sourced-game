import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import WebSocket from 'ws';

const server=spawn(process.execPath,['server.js'],{
  cwd:new URL('..',import.meta.url),
  env:{...process.env,HOST:'127.0.0.1',PORT:'0',GOY_THEFT_AUTO_MAP:'brickell',
    GOY_THEFT_AUTO_MODE:'',GAME_REDIRECT_URL:'',DATABASE_URL:''},
  stdio:['ignore','pipe','inherit'],
});
const closed=once(server,'close'),peers=[];
async function until(condition){
  for(let i=0;i<500;i++){
    if(condition())return;
    await delay(20);
  }
  throw Error('Timed out waiting for snapshot transition');
}

try{
  const [log]=await once(server.stdout,'data');
  const [,port]=String(log).match(/http:\/\/127\.0\.0\.1:(\d+)/);
  async function join(encoding,perMessageDeflate=true){
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/world',{perMessageDeflate});
    const guest={ws,frames:[]};
    peers.push(guest);
    let incoming=Promise.resolve();
    ws.on('message',(data,binary)=>{
      incoming=incoming.then(async()=>{
        // Use the browser's streaming decoder even across text/binary transitions.
        const text=binary ? await new Response(new Blob([data]).stream()
          .pipeThrough(new DecompressionStream('deflate'))).text() : data.toString();
        const m=JSON.parse(text);
        if(m.type==='snapshot'){
          const last=guest.frames.at(-1);
          if(last)assert(m.simTick>=last.tick);
          guest.frames.push({tick:m.simTick,count:m.players.length,binary,text});
        }
      });
    });
    await once(ws,'open');
    if(encoding)ws.send(JSON.stringify({type:'snapshotEncoding',encoding}));
    await until(()=>guest.frames.length>=2);
    return guest;
  }

  const a=await join('shared-deflate'),b=await join('shared-deflate'),legacy=await join();
  assert.equal(a.ws.extensions,'permessage-deflate');
  assert(a.frames.every(f=>!f.binary),'two opted-in players keep native compression');
  const fallback=await join('deflate',false);
  assert.equal(fallback.ws.extensions,'');
  await until(()=>a.frames.some(f=>f.binary && b.frames.some(b=>b.binary && b.text===f.text)
    && legacy.frames.some(l=>!l.binary && l.text===f.text)
    && fallback.frames.some(g=>g.binary && g.text===f.text)));
  fallback.ws.close();
  await until(()=>a.frames.at(-1).count===3 && !a.frames.at(-1).binary);
  const c=await join('shared-deflate');
  await until(()=>c.frames.some(f=>f.binary && a.frames.some(g=>g.binary && g.text===f.text)));
  assert(legacy.frames.every(f=>!f.binary));
  console.log('Shared city snapshots match legacy and fallback clients through joins and departures.');
}finally{
  for(const peer of peers)peer.ws.terminate();
  server.kill();
  await closed;
}

// Requires Playwright supplied externally; it is not a game dependency.
import {writeFile} from 'node:fs/promises';
import WebSocket from 'ws';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const solo=process.env.LAG_SOLO==='1',cpuRate=Number(process.env.LAG_CPU_RATE??1);
if(!Number.isFinite(cpuRate) || cpuRate<1)throw new Error('LAG_CPU_RATE must be a slowdown factor of at least 1');
const browser=await chromium.launch({headless:true,channel:process.env.LAG_BROWSER_CHANNEL??'chrome'});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const origin=process.env.LAG_HTTP??'http://127.0.0.1:4188';
if(!['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname))throw new Error('The fixture runner only accepts loopback servers');
let gunner,timer;
try{
 await page.goto(origin+'/?map=brickell&perf=1',{waitUntil:solo?'domcontentloaded':'networkidle',timeout:120000});
 await page.waitForFunction(()=>window.gameLag?.export().events.some(e=>e.type==='frame'),null,{timeout:60000});
 if(solo){
   // Let geometry and player models settle before starting the same walk.
   await page.waitForTimeout(4300);
 }else{
   gunner=new WebSocket(origin.replace(/^http/,'ws')+'/world?map=brickell');
   await new Promise((resolve,reject)=>{gunner.on('message',data=>{if(JSON.parse(data).type==='welcome')resolve();});gunner.on('error',reject);});
   let seq=0;
   timer=setInterval(()=>gunner.send(JSON.stringify({type:'input',seq:++seq,x:0,z:0,yaw:0,aimYaw:0,aimPitch:.7,fire:process.env.LAG_FIRE==='1'})),1000/30);
 }
 if(cpuRate>1){
   const session=await page.context().newCDPSession(page);
   await session.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
   await page.waitForTimeout(1300);
 }
 await page.locator('canvas').first().focus();
 const started=await page.evaluate(()=>{window.gameLag.mark('measurement-start');return performance.now();});
 for(let i=0;i<(solo?2:6);i++){
   const key=i%2?'s':'w';await page.keyboard.down(key);await page.waitForTimeout(solo?5000:4000);await page.keyboard.up(key);
 }
 const data=await page.evaluate(()=>({...window.gameLag.export(),ended:performance.now()}));
 const file=process.env.LAG_OUTPUT??'output/lag/browser.json';await writeFile(file,JSON.stringify({errors,solo,cpuRate,started,...data}));
 await page.screenshot({path:file.replace('.json','.png')});
 const frames=data.events.filter(e=>e.type==='frame' && e.at>=started);
 if(frames.length<2)throw new Error('Not enough frames rendered during the measurement');
 const stats=(type,key)=>{const a=data.events.filter(e=>e.type===type&&e.at>=started).map(e=>e[key]).filter(Number.isFinite).sort((a,b)=>a-b);return {p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1)};};
 console.log(JSON.stringify({file,errors,solo,cpuRate,frameCount:frames.length,
   fps:1000*(frames.length-1)/(frames.at(-1).at-frames[0].at),frames:stats('frame','delta'),
   cost:stats('frame','cost'),draw:stats('frame','drawMs'),drawCalls:stats('frame','drawCalls'),
   triangles:stats('frame','triangles'),rtt:stats('rtt','ms'),longTasks:stats('longtask','duration')},null,2));
}finally{clearInterval(timer);gunner?.close();await browser.close();}

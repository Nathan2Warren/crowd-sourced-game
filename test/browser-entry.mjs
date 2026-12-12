import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const bundle=new URL('public/play.js',root),source=new URL('public/client.js',root);
// Run after npm run build:client to cover the Docker path as well as live edits.
// A production checkout installed with --omit=dev must also work without a build.
for(const mode of ['development','production']){
  const expected=mode==='production' && existsSync(bundle)?bundle:source;
  const server=spawn(process.execPath,['server.js'],{
    cwd:root,stdio:['ignore','pipe','inherit'],
    env:{...process.env,NODE_ENV:mode,HOST:'127.0.0.1',PORT:'0',DATABASE_URL:'',GAME_REDIRECT_URL:''}
  });
  const closed=once(server,'close');
  try{
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)});
    const url=String(line).match(/http:\/\/127\.0\.0\.1:\d+\//)[0];
    const html=await (await fetch(url)).text();
    assert.match(html,/<script type="module" src="\/play\.js">/);
    const response=await fetch(url+'play.js');
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),/javascript/);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(await readFile(expected)),mode);
  }finally{server.kill();await closed;}
}

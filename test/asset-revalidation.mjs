import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {copyFile,glob,mkdir,mkdtemp,rm,symlink,utimes,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Serve a small private copy so editing a page cannot change the live game or
// race with other tests that fingerprint public/ when they start.
const root=fileURLToPath(new URL('..',import.meta.url));
const dir=await mkdtemp(join(tmpdir(),'game-assets-'));
let server;
try{
  await mkdir(join(dir,'public'));
  for await(const path of glob(['*.js','package*.json','public/*.js'],{cwd:root}))
    await copyFile(join(root,path),join(dir,path));
  await symlink(join(root,'node_modules'),join(dir,'node_modules'),'junction');
  const index=join(dir,'public/index.html');
  await writeFile(index,'first');
  await utimes(index,1000,1000);
  server=spawn(process.execPath,['server.js'],{
    cwd:dir,env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATABASE_URL:'',GAME_REDIRECT_URL:''},
    stdio:['ignore','pipe','inherit'],
  });
  const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
  const base=line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const request=(path,tag,method='GET')=>fetch(base+path,{method,headers:tag?{'If-None-Match':tag}:{}});
  let previous;
  for(const path of ['/','/vendor/three.module.js']){
    const fresh=await request(path);
    assert.equal(fresh.status,200);
    assert.equal(fresh.headers.get('cache-control'),'no-cache');
    const tag=fresh.headers.get('etag');
    assert.match(tag,/^W\/".+"$/);
    const body=await fresh.arrayBuffer();
    assert(body.byteLength>0);
    const head=await request(path,'"different"','HEAD');
    assert.equal(head.status,200);
    assert.equal(head.headers.get('etag'),tag);
    assert.equal(+head.headers.get('content-length'),body.byteLength);
    assert.equal((await head.arrayBuffer()).byteLength,0);
    for(const match of [tag,'"different", '+tag.slice(2),'*']){
      for(const method of ['GET','HEAD']){
        const cached=await request(path,match,method);
        assert.equal(cached.status,304);
        assert.equal(cached.headers.get('etag'),tag);
        assert.equal(cached.headers.get('cache-control'),'no-cache');
        assert.equal((await cached.arrayBuffer()).byteLength,0);
      }
    }
    if(path==='/')previous=tag;
  }
  await writeFile(index,'other'); // same size
  const changed=await request('/',previous);
  assert.equal(changed.status,200);
  assert.notEqual(changed.headers.get('etag'),previous);
  assert.equal(await changed.text(),'other');
  assert.equal((await request('/missing.js','*')).status,404);
  assert.equal((await request('/','*','POST')).status,405);
  assert.equal((await request('/api/account','*')).status,503);
}finally{
  if(server?.kill())await once(server,'exit');
  await rm(dir,{recursive:true});
}

import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {preloadSceneTextures} from '../public/scene.js';

function requests(city){
  const links=[];
  globalThis.document={createElement:tag=>({tag}),head:{append:link=>links.push(link)}};
  try{preloadSceneTextures(city);}finally{delete globalThis.document;}
  const urls=new Set();
  for(const link of links){
    assert.equal(link.tag,'link');
    assert.equal(link.rel,'preload');
    assert.equal(link.as,'image');
    assert.equal(link.crossOrigin,'anonymous','match Three.js image requests');
    assert.equal(link.fetchPriority,'high');
    assert.ok(!urls.has(link.href),'duplicate preload '+link.href);
    urls.add(link.href);
  }
  return urls;
}
const city=requests(true),outpost=requests(false);
for(const file of ['biscayne-sky','avenue-asphalt','brickell-facades']){
  const url='./'+file+'.webp';
  assert.ok(city.has(url) && !outpost.has(url));
}
for(const file of ['outpost-sky','trail-gravel','depot-masonry']){
  const url='./'+file+'.webp';
  assert.ok(outpost.has(url) && !city.has(url));
}
for(const url of new Set([...city,...outpost]))await access(new URL('../public/'+url,import.meta.url));

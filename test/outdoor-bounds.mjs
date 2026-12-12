import assert from 'node:assert/strict';
process.env.GOY_THEFT_AUTO_MAP='brickell';
const {newExpedition}=await import('../public/expedition.js');
const {aboveOpenGround}=await import('../public/outdoor-bounds.js');
const {measureRoundContacts,segmentContact}=await import('../public/rounds.js');
const {coast,harbor,bridges,parapetTop}=await import('../public/brickell-map.js');
const {militaryIsland}=await import('../public/military-island.js');
const {maxLift}=await import('../public/drawbridges.js');
const {groundHeight,MAP}=await import('../public/world.js');

const world=newExpedition();
function sweep(from,d,expectSamples){
  let hit;
  const metrics=measureRoundContacts(()=>{hit=segmentContact(world,from,d,[],new Map());});
  assert.equal(metrics.terrainSamples>0,expectSamples);
  return hit;
}
const street={x:0,y:3,z:15};
assert.equal(sweep(street,{x:0,y:0,z:-3},false).t,Infinity);
const contact=sweep(street,{x:0,y:-3,z:-3},true);
assert.equal(contact.hitKind,'scenery');
assert.ok(Math.abs(3-3*contact.t-.70)<.002);
// A near-parallel sweep can enter a higher floor even when the slab
// intersection treats the tiny X component as zero.
const edge=sweep({x:-50.49999999996,y:4.7,z:-31},{x:-8e-11,y:0,z:1},true);
assert.equal(edge.t,.5);
assert.equal(edge.hitKind,'scenery');
const stationary={x:0,y:0,z:0};
assert.equal(aboveOpenGround({x:-20,y:2,z:22},{x:0,y:0,z:4}),false);
assert.equal(aboveOpenGround({x:0,y:10,z:coast.north+5},{x:0,y:0,z:-10}),false);
assert.equal(aboveOpenGround({x:0,y:1.1,z:-9},stationary),false);

// Guard against newly elevated features invalidating the bounds. Check
// representative points on every fast path against the actual map queries.
function checkArea({west,east,north,south},y,doors){
  let checked=0;
  for(let x=west;x<east;x+=1.25)for(let z=north;z<south;z+=1.25){
    if(!aboveOpenGround({x,y,z},stationary,doors))continue;
    if(MAP.buildings.some(b=>Math.abs(x-b.x)<=b.w/2 && Math.abs(z-b.z)<=b.d/2))continue;
    const surface=Math.max(MAP.waterY,groundHeight(x,z,y,doors),parapetTop(x,z,0,y,doors));
    assert.ok(surface<y,`unexpected elevation ${surface} at ${x},${z}`);
    checked++;
  }
  assert.ok(checked>500);
}
for(const area of [coast,harbor,militaryIsland])checkArea(area,1.10001,world.doors);
for(const bridge of bridges){
  const at={x:0,y:15,z:(bridge.north+bridge.south)/2};
  for(const angle of [0,maxLift]){
    const doors={bridgeLifts:{[bridge.north]:angle}};
    assert.equal(aboveOpenGround(at,stationary,doors),true);
    assert.equal(aboveOpenGround({...at,y:6},stationary,doors),false);
    checkArea({...bridge,west:bridge.walkWest,east:bridge.walkEast},15,doors);
  }
  assert.equal(aboveOpenGround(at,stationary,{bridgeLifts:{[bridge.north]:maxLift+.1}}),false);
}
console.log('PASS outdoor sweep bounds, exact terrain fallback and bridge clearance');

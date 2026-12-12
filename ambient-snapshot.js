// Produce a wire view. Server physics and driven vehicles retain full precision.
// Leave timestamps, identifiers, health, interactions and event cues untouched.
const coordinates=['x','y','z'];
const motion=[...coordinates,'vx','vy','vz'];
const lengths=[...motion,'speed'];
const angles=['yaw','pitch','roll'];
function rounded(actor,fields){
  const copy={...actor};
  for(const key of fields){
    if(typeof actor[key]==='number')copy[key]=Math.round(actor[key]*1000)/1000;
  }
  return copy;
}
function pose(actor){
  const copy=rounded(actor,lengths);
  for(const key of angles){
    if(typeof actor[key]==='number')copy[key]=Math.round(actor[key]*10000)/10000;
  }
  return copy;
}
// Browsers interpolate these effects for rendering and positional audio only.
// Never round the authoritative state or the discrete event stream.
function visualMotion(effect){
  const copy=rounded(effect,motion);
  if(effect.prior)copy.prior=rounded(effect.prior,coordinates);
  return copy;
}
const freeVehicle=v=>v.driver==null && v.gunner==null && v.pilot==null?pose(v):v;

export function compactAmbientView(world){
  return {...world,npcs:world.npcs.map(pose),boats:world.boats.map(freeVehicle),
    traffic:world.traffic.map(freeVehicle),...(world.dogs && {dogs:world.dogs.map(pose)}),
    ...(world.bullets?.length && {bullets:world.bullets.map(visualMotion)})};
}

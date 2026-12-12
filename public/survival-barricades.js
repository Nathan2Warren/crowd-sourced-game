export const barricadeCost=40, repairCost=15, barricadeHP=120, halfSpan=1.55;

// Intersect the path with each finite panel in its own horizontal frame.
// Return the nearest crossing, including when a player is between two panels.
export function barrierBetween(walls, from, to, reach=Infinity){
  if(!walls?.length)return null;
  const dx=to.x-from.x, dz=to.z-from.z;
  let hit=null, nearest=Infinity;
  for(const wall of walls){
    const c=Math.cos(wall.yaw), s=Math.sin(wall.yaw);
    const x=from.x-wall.x, z=from.z-wall.z;
    const along=dx*s-dz*c;
    if(Math.abs(along)<1e-6)continue;
    const t=(z*c-x*s)/along;
    if(t<0 || t>1 || t>=nearest || t*t*(dx*dx+dz*dz)>reach*reach)continue;
    if(Math.abs((x+dx*t)*c+(z+dz*t)*s)>halfSpan+.22)continue;
    if(Math.abs(from.y+(to.y-from.y)*t-wall.y)>1.6)continue;
    nearest=t;
    hit=wall;
  }
  return hit;
}

export function nearbyBarrier(walls, feet, yaw){
  if(!walls?.length || !feet)return null;
  return barrierBetween(walls,feet,{x:feet.x+Math.sin(yaw)*3,y:feet.y,z:feet.z-Math.cos(yaw)*3});
}

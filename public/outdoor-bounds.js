import {coast,harbor,bridges} from './brickell-map.js';
import {militaryIsland} from './military-island.js';
import {resortBounds} from './palma-site.js';
import {leafLength,maxLift} from './drawbridges.js';

// Conservative bounds for sweeps outside building footprints. Only the
// interiors of these convex regions are certified. Leave the shore, resort,
// docks, villa floors and all region crossings to the full height query.
const bridgeCeiling=Math.max(...bridges.map(b=>Math.max(...b.sections.map(s=>s.road))
  +leafLength*Math.sin(maxLift)+b.sidewalkRise+b.parapetHeight))+.01;
export function aboveOpenGround(from,d,doors){
  const bottom=from.y+Math.min(0,d.y);
  // Pavement and shop thresholds are below 1 m. House rubble can reach 1.08.
  if(!(bottom>1.1))return false;
  const west=from.x+Math.min(0,d.x),east=from.x+Math.max(0,d.x);
  const north=from.z+Math.min(0,d.z),south=from.z+Math.max(0,d.z);
  // Inset 4 m for rocks, and 16 m on the island sides for beveled corners.
  if(north>coast.north+4 && south<coast.south-4 && west>coast.west+4 && east<coast.east-4)
    return south<resortBounds.north || west>resortBounds.east; // outside resortGround and the hotel
  if(north>harbor.north+4 && south<harbor.south-4 && west>harbor.west+4 && east<harbor.east-4)return true;
  if(west>militaryIsland.west+16 && east<militaryIsland.east-16 &&
     north>militaryIsland.north+4 && south<militaryIsland.south-4)return true;
  if(bottom<=bridgeCeiling)return false;
  for(const b of bridges){
    if(north>b.north && south<b.south && west>b.walkWest && east<b.walkEast){
      const lift=doors?.bridgeLifts?.[b.north]??0;
      return lift>=0 && lift<=maxLift;
    }
  }
  return false;
}

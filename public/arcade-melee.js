// Arcade distances are in world units; all timing uses 30 Hz simulation ticks.
export const meleeItems={
  7:{name:'Baseball bat',range:1.85,damage:28,windup:5,cooldown:20,halfArc:.95},
  8:{name:'Arcade sword',range:2.05,damage:32,windup:4,cooldown:16,halfArc:.75,posedContact:true},
};
const slots=[1,2,3,4,5,6,...Object.keys(meleeItems).map(Number)];
export const equipmentKeys=slots.map(slot=>'Digit'+slot);
export const validEquipment=slot=>slots.includes(slot);
export const nextEquipment=slot=>slots[(slots.indexOf(slot)+1)%slots.length];

// The touch button cycles all slots. Keyboard Q alternates the last two
// distinct selections, without inventing a second slot at spawn.
export function equipmentSelection(current,previous,action){
  const slot=action==='KeyQ' ? previous : action==='tool' ? nextEquipment(current) : action;
  if(!validEquipment(slot))return null;
  return {current:slot, previous:slot===current ? previous : current};
}

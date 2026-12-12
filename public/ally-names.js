import {slotSide} from './volleyball-court.js';

// Unassigned players in free roam have no team. Volleyball assigns sides
// per court instead of setting a team on each player's network state.
export function allyName(local, player, court) {
  if (typeof player.id !== 'number' || player.id === local.id || player.dead) return null;
  if (court) {
    const slot = court.state.players.indexOf(player.id);
    if (slot === -1 || slotSide(slot) !== court.side) return null;
  } else if (!local.team || player.team !== local.team) return null;
  return player.username || 'Player ' + player.id;
}

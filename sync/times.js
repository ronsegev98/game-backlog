// Play times from IGDB's official time-to-beat data. (HowLongToBeat now blocks automated lookups
// with a bot check. Times it already gave us are kept: those games have an hltb_id.)

import { igdbConfigured, query } from './igdb.js';

const PAGE = 500;
const hours = (seconds) => (seconds > 0 ? Math.round(seconds / 360) / 10 : null);

// IGDB's rushed / normal / complete times line up with main story / main + extras / completionist.
export function toTimes(row) {
  const times = [hours(row.hastily), hours(row.normally), hours(row.completely)];
  const known = times.filter((t) => t != null);
  // Out-of-order times (finishing 100% faster than playing normally) are bad data.
  if (!known.length || known.some((t, i) => i > 0 && t < known[i - 1])) return null;
  return { hltb_main: times[0], hltb_extra: times[1], hltb_complete: times[2] };
}

// Returns a Map of IGDB id -> times for every game that has them.
export async function fetchTimes(igdbIds) {
  const found = new Map();
  if (!igdbConfigured()) return found;
  for (let i = 0; i < igdbIds.length; i += PAGE) {
    const ids = igdbIds.slice(i, i + PAGE).join(',');
    const rows = await query('game_time_to_beats',
      `fields game_id, hastily, normally, completely; where game_id = (${ids}); limit ${PAGE};`);
    for (const row of rows) {
      const times = toTimes(row);
      if (times) found.set(row.game_id, times);
    }
  }
  return found;
}

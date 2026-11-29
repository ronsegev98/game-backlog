// Builds catalog.json: a compact list of known games on your systems, used by the app's
// "Add game" autocomplete (the app can't call IGDB itself: that needs the secret key).
// Kept in your private library repo and refreshed about once a week by the sync job.

import { igdbConfigured, query } from './igdb.js';

// IGDB platform id -> the system name used in the app.
export const CATALOG_PLATFORMS = {
  130: 'Switch', 508: 'Switch 2', 37: '3DS', 20: 'DS', 167: 'PS5', 48: 'PS4', 9: 'PS3',
  6: 'PC', 5: 'Wii', 41: 'Wii U', 49: 'Xbox', 169: 'Xbox',
};

const PLATFORM_IDS = `(${Object.keys(CATALOG_PLATFORMS).join(',')})`;
const MAIN_GAMES = 'game_type = (0,8,9,10,11)'; // main games, remakes, remasters, expanded, ports (no DLC/mods)
const PAGE = 500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchAll(where) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await query('games',
      `fields name, first_release_date, cover.image_id, platforms, total_rating_count; where ${where}; sort id asc; limit ${PAGE}; offset ${offset};`);
    rows.push(...page);
    if (page.length < PAGE) return rows;
    await sleep(260); // IGDB allows ~4 requests/second
  }
}

export async function buildCatalog() {
  if (!igdbConfigured()) return null;
  // Known games (2+ ratings), plus anticipated games that have no ratings yet.
  const rows = [
    ...await fetchAll(`platforms = ${PLATFORM_IDS} & ${MAIN_GAMES} & total_rating_count >= 2`),
    ...await fetchAll(`platforms = ${PLATFORM_IDS} & ${MAIN_GAMES} & (total_rating_count = null | total_rating_count < 2) & hypes >= 3`),
  ];
  const seen = new Set();
  const games = [];
  for (const g of rows) {
    if (seen.has(g.id)) continue;
    seen.add(g.id);
    const systems = [...new Set((g.platforms ?? []).map((p) => CATALOG_PLATFORMS[p]).filter(Boolean))];
    // Compact rows keep the file small: [igdb id, name, year, cover image id, systems, rating count]
    games.push([
      g.id, g.name,
      g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
      g.cover?.image_id ?? null, systems, g.total_rating_count ?? 0,
    ]);
  }
  return { version: 1, built: new Date().toISOString(), games };
}

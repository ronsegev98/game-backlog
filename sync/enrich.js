// Finds cover, ratings and play times for one game. Returns the fields to update.
// Each source is optional: if its keys are missing or it fails, the others still run.

import * as igdb from './igdb.js';
import * as hltb from './hltb.js';
import * as steam from './steam.js';
import { normalize, splitYear } from './text.js';

const PC_PLATFORMS = new Set(['PC', 'Steam']);

// Each source is independent: one failing (or not configured) doesn't block the others.
async function attempt(label, fn) {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[${label}] ${err.message}`);
    return null;
  }
}

// steamAppidTaken(id): true if another game in the library already has that Steam app id.
export async function enrichGame(game, { steamAppidTaken }) {
  const updates = {};

  if (igdb.igdbConfigured()) {
    const info = await attempt('igdb', () =>
      game.igdb_id ? igdb.getGameById(game.igdb_id) : igdb.findBestMatch(game.title, game.platform));
    if (info) {
      const { title, platforms, rating_count, ...rest } = info; // keep the user's own title/platform
      // Skip empty values so a missing IGDB field never wipes data we already have (e.g. a cover).
      for (const [k, v] of Object.entries(rest)) if (v != null) updates[k] = v;
    }
  }

  // Manually added PC games: find them on the Steam store for a cover fallback and reviews.
  let appid = game.steam_appid;
  if (!appid && PC_PLATFORMS.has(game.platform)) {
    const { name } = splitYear(game.title);
    const items = await attempt('steam-search', () => steam.searchStore(name.replace(/[™®©]/g, '')));
    appid = items?.find((i) => normalize(i.name) === normalize(name))?.id ?? null;
    // steam_appid is unique; if you also own it via Steam import, use the id without storing it.
    if (appid && !steamAppidTaken(appid)) updates.steam_appid = appid;
  }
  if (!updates.cover_url && !game.cover_url && appid) {
    updates.cover_url = steam.steamCover(appid);
  }

  Object.assign(updates, await attempt('hltb', () => hltb.findTimes(game.title)));

  if (appid) {
    Object.assign(updates, await attempt('steam', () => steam.getReviewSummary(appid)));
  }

  if (game.cover_locked) delete updates.cover_url;
  updates.enriched_at = new Date().toISOString();
  return updates;
}

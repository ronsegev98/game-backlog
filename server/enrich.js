// Fills in covers, ratings and play times for games, one at a time in the background.
// Sequential + a small pause keeps us under IGDB/HLTB rate limits on big Steam imports.

import { findBySteamAppid, getGame, updateGame } from './db.js';
import * as igdb from './igdb.js';
import * as hltb from './hltb.js';
import * as steam from './steam.js';
import { normalize } from './text.js';

const PC_PLATFORMS = new Set(['PC', 'Steam']);

const queue = [];
let running = false;

export const pendingCount = () => queue.length + (running ? 1 : 0);

export function enqueue(...ids) {
  for (const id of ids) if (!queue.includes(id)) queue.push(id);
  run();
}

async function run() {
  if (running) return;
  running = true;
  while (queue.length) {
    const id = queue.shift();
    try {
      await enrichGame(id);
    } catch (err) {
      console.error(`Enrich failed for game ${id}:`, err.message);
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  running = false;
}

// Each source is independent: one failing (or not configured) doesn't block the others.
async function attempt(label, fn) {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[${label}] ${err.message}`);
    return null;
  }
}

async function enrichGame(id) {
  const game = getGame(id);
  if (!game) return;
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
    const items = await attempt('steam-search', () => steam.searchStore(game.title.replace(/[™®©]/g, '')));
    appid = items?.find((i) => normalize(i.name) === normalize(game.title))?.id ?? null;
    // steam_appid is unique; if you also own it via Steam import, use the id without storing it.
    if (appid && !findBySteamAppid(appid)) updates.steam_appid = appid;
  }
  if (!updates.cover_url && !game.cover_url && appid) {
    updates.cover_url = steam.steamCover(appid);
  }

  Object.assign(updates, await attempt('hltb', () => hltb.findTimes(game.title)));

  if (appid) {
    Object.assign(updates, await attempt('steam', () => steam.getReviewSummary(appid)));
  }

  updates.enriched_at = new Date().toISOString();
  updateGame(id, updates);
}

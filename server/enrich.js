// Fills in covers, ratings and play times for games, one at a time in the background.
// Sequential + a small pause keeps us under IGDB/HLTB rate limits on big Steam imports.

import { getGame, updateGame } from './db.js';
import * as igdb from './igdb.js';
import * as hltb from './hltb.js';
import * as steam from './steam.js';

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
      game.igdb_id ? igdb.getGameById(game.igdb_id) : igdb.findBestMatch(game.title));
    if (info) {
      const { title, platforms, ...rest } = info; // keep the user's own title/platform
      Object.assign(updates, rest);
    }
  }
  if (!updates.cover_url && !game.cover_url && game.steam_appid) {
    updates.cover_url = steam.steamCover(game.steam_appid);
  }

  Object.assign(updates, await attempt('hltb', () => hltb.findTimes(game.title)));

  if (game.steam_appid) {
    Object.assign(updates, await attempt('steam', () => steam.getReviewSummary(game.steam_appid)));
  }

  updates.enriched_at = new Date().toISOString();
  updateGame(id, updates);
}

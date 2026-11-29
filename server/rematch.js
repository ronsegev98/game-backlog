// One-off: re-run IGDB matching for every game and fix the ones that matched the wrong entry
// (older versions picked fan games/ports). Changed games are re-enriched on the next server start.
// Note: this also replaces matches you picked by hand in the Add dialog.

import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { findBestMatch, igdbConfigured } from './igdb.js';

if (!igdbConfigured()) {
  console.error('IGDB keys missing in .env');
  process.exit(1);
}

const db = new DatabaseSync(fileURLToPath(new URL('../data/backlog.db', import.meta.url)));
const games = db.prepare('SELECT id, title, platform, igdb_id FROM games').all();
const reset = db.prepare(`UPDATE games SET
  igdb_id = ?, critic_score = NULL, user_score = NULL, summary = NULL, genres = NULL, release_year = NULL,
  cover_url = CASE WHEN cover_url LIKE '%images.igdb.com%' THEN NULL ELSE cover_url END,
  enriched_at = NULL
  WHERE id = ?`);

let changed = 0;
for (const [i, g] of games.entries()) {
  process.stdout.write(`\r${i + 1}/${games.length}`);
  const match = await findBestMatch(g.title, g.platform).catch(() => undefined);
  if (match && match.igdb_id !== g.igdb_id) {
    reset.run(match.igdb_id, g.id);
    console.log(`\r${g.title}  ->  ${match.title} (${match.release_year ?? '?'})`);
    changed++;
  }
  await new Promise((r) => setTimeout(r, 280)); // IGDB allows ~4 requests/second
}
console.log(`\nFixed ${changed} matches. Restart the server (npm run dev) to fetch their covers & scores.`);

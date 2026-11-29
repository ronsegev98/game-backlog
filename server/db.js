import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(dataDir + 'backlog.db');

db.exec(`CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  platform TEXT NOT NULL,
  ownership TEXT NOT NULL DEFAULT 'digital',  -- 'digital' | 'physical'
  status TEXT NOT NULL DEFAULT 'backlog',     -- 'backlog' | 'playing' | 'beaten' | 'dropped'
  cover_url TEXT,
  summary TEXT,
  genres TEXT,
  release_year INTEGER,
  igdb_id INTEGER,
  steam_appid INTEGER UNIQUE,
  playtime_hours REAL,
  hltb_id INTEGER,
  hltb_main REAL,
  hltb_extra REAL,
  hltb_complete REAL,
  critic_score INTEGER,
  user_score INTEGER,
  steam_review_pct INTEGER,
  steam_review_desc TEXT,
  enriched_at TEXT,
  added_at TEXT NOT NULL DEFAULT (datetime('now'))
)`);

const COLUMNS = new Set([
  'title', 'platform', 'ownership', 'status', 'cover_url', 'summary', 'genres', 'release_year',
  'igdb_id', 'steam_appid', 'playtime_hours', 'hltb_id', 'hltb_main', 'hltb_extra', 'hltb_complete',
  'critic_score', 'user_score', 'steam_review_pct', 'steam_review_desc', 'enriched_at',
]);

// Keep only known columns so request bodies can't write arbitrary SQL identifiers.
function pickColumns(fields) {
  return Object.entries(fields).filter(([k, v]) => COLUMNS.has(k) && v !== undefined);
}

export const listGames = () =>
  db.prepare('SELECT * FROM games ORDER BY platform, title COLLATE NOCASE').all();

export const getGame = (id) => db.prepare('SELECT * FROM games WHERE id = ?').get(id);

export const findBySteamAppid = (appid) =>
  db.prepare('SELECT id FROM games WHERE steam_appid = ?').get(appid);

export const findByTitleAndPlatform = (title, platform) =>
  db.prepare('SELECT id FROM games WHERE lower(title) = lower(?) AND platform = ?').get(title, platform);

export const unenrichedIds = () =>
  db.prepare('SELECT id FROM games WHERE enriched_at IS NULL').all().map((r) => r.id);

export function insertGame(fields) {
  const entries = pickColumns(fields);
  const cols = entries.map(([k]) => k).join(', ');
  const marks = entries.map(() => '?').join(', ');
  const row = db.prepare(`INSERT INTO games (${cols}) VALUES (${marks}) RETURNING id`)
    .get(...entries.map(([, v]) => v));
  return getGame(row.id);
}

export function updateGame(id, fields) {
  const entries = pickColumns(fields);
  if (entries.length) {
    const sets = entries.map(([k]) => `${k} = ?`).join(', ');
    db.prepare(`UPDATE games SET ${sets} WHERE id = ?`).run(...entries.map(([, v]) => v), id);
  }
  return getGame(id);
}

export const deleteGame = (id) => db.prepare('DELETE FROM games WHERE id = ?').run(id);

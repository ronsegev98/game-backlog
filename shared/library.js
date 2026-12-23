// The library is one JSON file: { nextId, games: [...] }.
// Used by both the web app (phone/PC) and the sync job (GitHub Actions), so a game always has the same fields.

export const emptyLibrary = () => ({ nextId: 1, games: [] });

const FIELDS = {
  title: '', platform: '', ownership: 'digital', status: 'backlog',
  cover_url: null, summary: null, genres: null, release_year: null,
  igdb_id: null, steam_appid: null, playtime_hours: null,
  hltb_id: null, hltb_main: null, hltb_extra: null, hltb_complete: null,
  critic_score: null, user_score: null, steam_review_pct: null, steam_review_desc: null,
  enriched_at: null, // null = the sync job still needs to fetch cover/scores/times
  cover_locked: false, // true = you picked the cover yourself; the sync job won't replace it
  times_locked: false, // true = play times were set by hand; the sync job won't replace them
  hidden: false, // true = hidden from the shelf, suggestions and picker (not deleted)
};

// Adds a game to `lib` (giving it the next id) and returns it.
export function addGame(lib, fields) {
  const game = { id: lib.nextId++, ...FIELDS, added_at: new Date().toISOString() };
  for (const key of Object.keys(FIELDS)) if (fields[key] !== undefined) game[key] = fields[key];
  lib.games.push(game);
  return game;
}

export const sameTitle = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

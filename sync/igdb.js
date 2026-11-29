// IGDB (owned by Twitch) gives us covers, ratings, genres and summaries.
// Auth: exchange a Twitch client id + secret for an app access token.

import { normalize, splitYear } from './text.js';

const { IGDB_CLIENT_ID: CLIENT_ID, IGDB_CLIENT_SECRET: CLIENT_SECRET } = process.env;

export const igdbConfigured = () => Boolean(CLIENT_ID && CLIENT_SECRET);

let token = null;
let tokenExpiresAt = 0;

async function getToken() {
  if (token && Date.now() < tokenExpiresAt) return token;
  const params = new URLSearchParams({
    client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: 'client_credentials',
  });
  const res = await fetch(`https://id.twitch.tv/oauth2/token?${params}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Twitch auth failed: ${res.status}`);
  const data = await res.json();
  token = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
  return token;
}

export async function query(endpoint, body) {
  const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
    method: 'POST',
    headers: { 'Client-ID': CLIENT_ID, Authorization: `Bearer ${await getToken()}` },
    body,
  });
  if (!res.ok) throw new Error(`IGDB ${endpoint} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

const FIELDS = 'fields name, cover.image_id, first_release_date, platforms.abbreviation, '
  + 'aggregated_rating, rating, total_rating_count, summary, genres.name;';

const round = (n) => (n == null ? null : Math.round(n));

function toGameInfo(g) {
  return {
    igdb_id: g.id,
    title: g.name,
    cover_url: g.cover
      ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg`
      : null,
    release_year: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
    platforms: (g.platforms ?? []).map((p) => p.abbreviation).filter(Boolean),
    critic_score: round(g.aggregated_rating), // average of critic reviews (Metacritic-style)
    user_score: round(g.rating),              // IGDB user rating
    summary: g.summary ?? null,
    genres: (g.genres ?? []).map((x) => x.name).join(', ') || null,
    rating_count: g.total_rating_count ?? 0,
  };
}

export async function searchGames(q, limit = 10) {
  const escaped = q.replace(/["\\]/g, '');
  return (await query('games', `search "${escaped}"; ${FIELDS} limit ${limit};`)).map(toGameInfo);
}

export async function getGameById(id) {
  const [g] = await query('games', `${FIELDS} where id = ${Number(id)};`);
  return g ? toGameInfo(g) : null;
}

// Our platform names -> IGDB platform abbreviations that count as "your platform".
// Switch and Switch 2 accept each other: Switch 2 plays Switch games, and people say "Switch" loosely.
const IGDB_PLATFORM = {
  Steam: ['PC'], PC: ['PC'], Switch: ['Switch', 'Switch 2'], 'Switch 2': ['Switch 2', 'Switch'],
  '3DS': ['3DS'], DS: ['NDS'], PS5: ['PS5'], PS4: ['PS4'], PS3: ['PS3'], Wii: ['Wii'], 'Wii U': ['WiiU'],
  Xbox: ['XONE', 'Series X|S'],
};

// IGDB search ranks fan games, mods and bundles highly, so rank results ourselves:
// 1. exact name, 2. the year you gave, e.g. "(2026)" for a remake, 3. a likely match (contains
// every word you typed, or IGDB's own #1 result), 4. released on your platform. Among those the
// most-rated wins (real releases have far more ratings than fan games/bundles); otherwise keep
// IGDB's own text relevance order.
export async function findBestMatch(title, platform) {
  const { name, year } = splitYear(title);
  const clean = name.replace(/[™®©]/g, '');
  const target = normalize(clean);
  const targetWords = target.split(' ');
  const wanted = IGDB_PLATFORM[platform] ?? [];
  const results = await searchGames(clean, 20);
  const score = (r, index) => {
    const name = normalize(r.title);
    const words = new Set(name.split(' '));
    const exact = name === target;
    const likely = index === 0 || targetWords.every((w) => words.has(w));
    return (exact ? 1000 : 0)
      + (year && r.release_year === year ? 800 : 0)
      + (likely ? 600 : 0)
      + (r.platforms.some((p) => wanted.includes(p)) ? 500 : 0)
      + (exact || likely ? Math.min(r.rating_count, 499) : -index);
  };
  return results
    .map((r, i) => ({ r, s: score(r, i) }))
    .sort((a, b) => b.s - a.s)[0]?.r ?? null;
}

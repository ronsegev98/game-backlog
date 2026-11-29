// IGDB (owned by Twitch) gives us covers, ratings, genres and summaries.
// Auth: exchange a Twitch client id + secret for an app access token.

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

async function query(endpoint, body) {
  const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
    method: 'POST',
    headers: { 'Client-ID': CLIENT_ID, Authorization: `Bearer ${await getToken()}` },
    body,
  });
  if (!res.ok) throw new Error(`IGDB ${endpoint} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

const FIELDS = 'fields name, cover.image_id, first_release_date, platforms.abbreviation, '
  + 'aggregated_rating, rating, summary, genres.name;';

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

export async function findBestMatch(title) {
  const clean = title.replace(/[™®©]/g, '');
  const results = await searchGames(clean, 5);
  const target = clean.toLowerCase();
  return results.find((r) => r.title.toLowerCase() === target) ?? results[0] ?? null;
}

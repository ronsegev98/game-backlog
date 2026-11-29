const { STEAM_API_KEY, STEAM_ID } = process.env;

export const steamConfigured = () => Boolean(STEAM_API_KEY && STEAM_ID);

export const steamCover = (appid) =>
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`;

export async function getOwnedGames() {
  const params = new URLSearchParams({
    key: STEAM_API_KEY, steamid: STEAM_ID, include_appinfo: '1', include_played_free_games: '1',
  });
  const res = await fetch(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?${params}`);
  if (!res.ok) throw new Error(`Steam GetOwnedGames failed: ${res.status}`);
  const games = (await res.json()).response?.games;
  // An empty response usually means the Steam profile's "Game details" are private.
  if (!games) throw new Error('Steam returned no games. Is your profile\'s "Game details" set to Public?');
  return games.map((g) => ({
    steam_appid: g.appid,
    title: g.name,
    playtime_hours: Math.round((g.playtime_forever / 60) * 10) / 10,
  }));
}

// Public endpoints below, no key needed.
export async function searchStore(title) {
  const params = new URLSearchParams({ term: title, cc: 'us', l: 'en' });
  const res = await fetch(`https://store.steampowered.com/api/storesearch/?${params}`);
  if (!res.ok) throw new Error(`Steam store search failed: ${res.status}`);
  return (await res.json()).items ?? [];
}

// Steam's /appreviews endpoint now redirects to the homepage, so add up the monthly
// thumbs up/down from the review chart instead (same totals Steam shows on the store page).
export async function getReviewSummary(appid) {
  const res = await fetch(`https://store.steampowered.com/appreviewhistogram/${appid}?l=english&review_score_preference=0`);
  if (!res.ok) return null;
  const rollups = (await res.json()).results?.rollups ?? [];
  const up = rollups.reduce((n, r) => n + r.recommendations_up, 0);
  const total = up + rollups.reduce((n, r) => n + r.recommendations_down, 0);
  if (total < 10) return null; // Steam doesn't rate games with fewer than 10 reviews
  const pct = Math.round((up / total) * 100);
  return { steam_review_pct: pct, steam_review_desc: reviewLabel(pct, total) };
}

// Steam's own wording for a score.
export function reviewLabel(pct, total) {
  if (pct >= 80) return total >= 500 && pct >= 95 ? 'Overwhelmingly Positive' : total >= 50 ? 'Very Positive' : 'Positive';
  if (pct >= 70) return 'Mostly Positive';
  if (pct >= 40) return 'Mixed';
  if (pct >= 20) return 'Mostly Negative';
  return total >= 500 ? 'Overwhelmingly Negative' : total >= 50 ? 'Very Negative' : 'Negative';
}

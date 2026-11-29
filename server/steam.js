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

export async function getReviewSummary(appid) {
  const res = await fetch(
    `https://store.steampowered.com/appreviews/${appid}?json=1&language=all&purchase_type=all&num_per_page=0`,
  );
  if (!res.ok) return null;
  const s = (await res.json()).query_summary;
  if (!s?.total_reviews) return null;
  return {
    steam_review_pct: Math.round((s.total_positive / s.total_reviews) * 100),
    steam_review_desc: s.review_score_desc,
  };
}

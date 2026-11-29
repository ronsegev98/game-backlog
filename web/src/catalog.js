// Searches catalog.json (built by the sync job) for the "Add game" autocomplete.

export const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Switch 2 plays Switch games, so the two count as the same family when ranking.
const FAMILY = { Switch: ['Switch', 'Switch 2'], 'Switch 2': ['Switch 2', 'Switch'] };

export function prepareCatalog(catalog) {
  const rows = catalog.games.map(([id, name, year, cover, systems, ratings]) => ({
    id, name, year, cover, systems, ratings, n: norm(name),
  }));
  // Names shared by several real games (e.g. a remake and its original) get their year shown and
  // saved, so they stay distinct. Barely-rated entries (fan games) don't count.
  const counts = new Map();
  for (const r of rows) if (r.ratings >= 10) counts.set(r.n, (counts.get(r.n) ?? 0) + 1);
  for (const r of rows) r.sharedName = (counts.get(r.n) ?? 0) > 1;
  return rows;
}

export function searchCatalog(rows, query, platform, limit = 8) {
  // A trailing "(2026)" is a year hint, e.g. for remakes that share the original's name.
  const yearMatch = /\((\d{4})\)\s*$/.exec(query);
  const year = yearMatch ? Number(yearMatch[1]) : null;
  const q = norm(yearMatch ? query.slice(0, yearMatch.index) : query);
  if (q.length < 2) return [];
  const words = q.split(' ');
  const mine = FAMILY[platform] ?? [platform];
  const hits = [];
  for (const r of rows) {
    if (!words.every((w) => r.n.includes(w))) continue;
    const score = (r.n === q ? 1000 : 0)
      + (year && r.year === year ? 600 : 0)
      + (r.n.startsWith(q) ? 200 : 0)
      + (r.systems.some((s) => mine.includes(s)) ? 300 : 0)
      + Math.log10(1 + r.ratings) * 60; // well-known games first
    hits.push({ r, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit).map((h) => h.r);
}

// The system to file a game under: your choice, unless the game is only on the other half of the
// Switch family (e.g. a Switch 2-only game added to a "Switch" list).
export function systemFor(r, platform) {
  if (r.systems.includes(platform)) return platform;
  return (FAMILY[platform] ?? []).find((s) => r.systems.includes(s)) ?? platform;
}

export const coverUrl = (imageId, size = 'cover_big') =>
  imageId ? `https://images.igdb.com/igdb/image/upload/t_${size}/${imageId}.jpg` : null;

// What gets saved when you pick a catalog result.
export const titleFor = (r) => (r.sharedName && r.year ? `${r.name} (${r.year})` : r.name);

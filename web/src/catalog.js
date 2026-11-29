// Searches catalog.json (built by the sync job) for the "Add game" autocomplete.

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Switch 2 plays Switch games, so the two count as the same family when ranking.
const FAMILY = { Switch: ['Switch', 'Switch 2'], 'Switch 2': ['Switch 2', 'Switch'] };

export function prepareCatalog(catalog) {
  const rows = catalog.games.map(([id, name, year, cover, systems, ratings]) => ({
    id, name, year, cover, systems, ratings, n: norm(name),
  }));
  // Names shared by several games (e.g. a remake) get their year shown and saved, so they stay distinct.
  const counts = new Map();
  for (const r of rows) counts.set(r.n, (counts.get(r.n) ?? 0) + 1);
  for (const r of rows) r.sharedName = counts.get(r.n) > 1;
  return rows;
}

export function searchCatalog(rows, query, platform, limit = 8) {
  const q = norm(query);
  if (q.length < 2) return [];
  const words = q.split(' ');
  const mine = FAMILY[platform] ?? [platform];
  const hits = [];
  for (const r of rows) {
    if (!words.every((w) => r.n.includes(w))) continue;
    const score = (r.n === q ? 1000 : 0)
      + (r.n.startsWith(q) ? 400 : 0)
      + (r.systems.some((s) => mine.includes(s)) ? 300 : 0)
      + Math.log10(1 + r.ratings) * 60; // well-known games first
    hits.push({ r, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit).map((h) => h.r);
}

export const coverUrl = (imageId, size = 'cover_big') =>
  imageId ? `https://images.igdb.com/igdb/image/upload/t_${size}/${imageId}.jpg` : null;

// What gets saved when you pick a catalog result.
export const titleFor = (r) => (r.sharedName && r.year ? `${r.name} (${r.year})` : r.name);

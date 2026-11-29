import express from 'express';
import { createServer as createViteServer } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import * as db from './db.js';
import * as igdb from './igdb.js';
import * as steam from './steam.js';
import * as psn from './psn.js';
import { enqueue, pendingCount } from './enrich.js';

const PORT = Number(process.env.PORT) || 5173;
const app = express();
app.use(express.json());

app.get('/api/games', (req, res) => {
  res.json({
    games: db.listGames(),
    enriching: pendingCount(),
    igdb: igdb.igdbConfigured(),
    steam: steam.steamConfigured(),
    psn: psn.psnConfigured(),
  });
});

app.get('/api/search', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (!q || !igdb.igdbConfigured()) return res.json([]);
  res.json(await igdb.searchGames(q));
});

app.post('/api/games', (req, res) => {
  const { title, platform, ownership, status, igdb_id, cover_url } = req.body;
  if (!title?.trim() || !platform?.trim()) {
    return res.status(400).json({ error: 'title and platform are required' });
  }
  const game = db.insertGame({
    title: title.trim(), platform: platform.trim(), ownership, status, igdb_id, cover_url,
  });
  enqueue(game.id);
  res.status(201).json(game);
});

// Paste a list of titles (e.g. your Switch shelf) and they get matched in the background.
app.post('/api/games/bulk', (req, res) => {
  const { titles, platform, ownership } = req.body;
  if (!Array.isArray(titles) || !platform?.trim()) {
    return res.status(400).json({ error: 'titles (array) and platform are required' });
  }
  const unique = [...new Set(titles.map((t) => String(t).trim()).filter(Boolean))];
  const added = [];
  let skipped = 0;
  for (const title of unique) {
    if (db.findByTitleAndPlatform(title, platform.trim())) {
      skipped++;
      continue;
    }
    added.push(db.insertGame({ title, platform: platform.trim(), ownership }).id);
  }
  enqueue(...added);
  res.status(201).json({ added: added.length, skipped });
});

app.patch('/api/games/:id', (req, res) => {
  const { title, platform, ownership, status } = req.body;
  const game = db.updateGame(Number(req.params.id), { title, platform, ownership, status });
  if (!game) return res.status(404).json({ error: 'not found' });
  res.json(game);
});

app.delete('/api/games/:id', (req, res) => {
  db.deleteGame(Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/games/:id/refresh', (req, res) => {
  enqueue(Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/import/steam', async (req, res) => {
  if (!steam.steamConfigured()) {
    return res.status(400).json({ error: 'Add STEAM_API_KEY and STEAM_ID to your .env file first.' });
  }
  const owned = await steam.getOwnedGames();
  const added = [];
  for (const g of owned) {
    const existing = db.findBySteamAppid(g.steam_appid);
    if (existing) {
      db.updateGame(existing.id, { playtime_hours: g.playtime_hours });
    } else {
      added.push(db.insertGame({ ...g, platform: 'Steam', ownership: 'digital' }).id);
    }
  }
  enqueue(...added);
  res.json({ total: owned.length, added: added.length });
});

app.post('/api/import/psn', async (req, res) => {
  if (!psn.psnConfigured()) {
    return res.status(400).json({ error: 'Add PSN_NPSSO to your .env file first (see .env.example).' });
  }
  const owned = await psn.getLibrary();
  const added = [];
  for (const g of owned) {
    const existing = db.findByTitleAndPlatform(g.title, g.platform);
    if (existing) {
      if (g.playtime_hours != null) db.updateGame(existing.id, { playtime_hours: g.playtime_hours });
    } else {
      added.push(db.insertGame(g).id);
    }
  }
  enqueue(...added);
  res.json({ total: owned.length, added: added.length });
});

app.use('/api', (err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

// Vite serves the React app (with hot reload) from the same server and port.
const vite = await createViteServer({
  configFile: false,
  root: fileURLToPath(new URL('../web', import.meta.url)),
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'spa',
});
app.use(vite.middlewares);

app.listen(PORT, () => {
  console.log(`Backlog shelf running at http://localhost:${PORT}`);
  // Resume enrichment that was interrupted by a restart.
  enqueue(...db.unenrichedIds());
});

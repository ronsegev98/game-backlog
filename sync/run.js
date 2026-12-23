// Runs in GitHub Actions inside your private data repo (see data-repo/.github/workflows/sync.yml).
//   node sync/run.js --library ../data/library.json [--import steam|psn|all]
// 1. Optionally imports your Steam / PlayStation library (new games + updated playtime).
// 2. Fetches cover and scores for every game that doesn't have them yet.
// 3. Fills in play times, including for older games that had none before.
// Changes are committed and pushed in small batches, so covers appear while it's still running.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { addGame, sameTitle } from '../shared/library.js';
import { enrichGame } from './enrich.js';
import { fetchTimes } from './times.js';
import { buildCatalog } from './catalog.js';
import * as steam from './steam.js';
import * as psn from './psn.js';

const { values: args } = parseArgs({
  options: { library: { type: 'string', default: 'library.json' }, import: { type: 'string', default: 'none' } },
});
const file = resolve(args.library);
const repoDir = dirname(file);
const BATCH = 20;

const git = (...a) => execFileSync('git', a, { cwd: repoDir, encoding: 'utf8', stdio: 'pipe' });
const load = () => JSON.parse(readFileSync(file, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// You may edit the library on your phone while this runs. So every save starts from the newest
// version on GitHub, re-applies our change, and retries if your edit landed in between.
function commit(message, apply) {
  commitFile(basename(file), message, () => {
    const lib = load();
    apply(lib);
    return JSON.stringify(lib, null, 2) + '\n';
  });
}

// makeContent() runs after syncing with GitHub, so it always builds on the newest version.
function commitFile(name, message, makeContent) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    git('fetch', '-q', 'origin', 'main');
    git('reset', '-q', '--hard', 'origin/main');
    writeFileSync(join(repoDir, name), makeContent());
    git('add', name);
    try {
      git('diff', '--cached', '--quiet');
      return; // nothing changed
    } catch { /* there are changes to commit */ }
    git('commit', '-q', '-m', message);
    try {
      git('push', '-q', 'origin', 'HEAD:main');
      return;
    } catch {
      console.warn(`Push rejected (library changed meanwhile), retry ${attempt}/5`);
    }
  }
  throw new Error('Could not save the library after 5 attempts');
}

async function importFrom(kind) {
  if (kind === 'steam' && !steam.steamConfigured()) return console.log('Steam: no keys, skipping');
  if (kind === 'psn' && !psn.psnConfigured()) return console.log('PlayStation: no PSN_NPSSO, skipping');
  const owned = kind === 'steam'
    ? (await steam.getOwnedGames()).map((g) => ({ ...g, platform: 'Steam', ownership: 'digital' }))
    : await psn.getLibrary();
  let added = 0;
  commit(`Import ${kind}`, (lib) => {
    added = 0;
    for (const g of owned) {
      const existing = lib.games.find((x) => (kind === 'steam'
        ? x.steam_appid === g.steam_appid
        : x.platform === g.platform && sameTitle(x.title, g.title)));
      if (existing) {
        if (g.playtime_hours != null) existing.playtime_hours = g.playtime_hours;
      } else {
        addGame(lib, g);
        added++;
      }
    }
  });
  console.log(`${kind}: ${owned.length} games found, ${added} new`);
}

async function enrichPending() {
  const lib = load();
  const pending = lib.games.filter((g) => !g.enriched_at);
  console.log(`${pending.length} games need covers/details`);
  for (let i = 0; i < pending.length; i += BATCH) {
    const results = new Map();
    for (const game of pending.slice(i, i + BATCH)) {
      const steamAppidTaken = (id) => lib.games.some((x) => x.steam_appid === id && x.id !== game.id);
      results.set(game.id, await enrichGame(game, { steamAppidTaken }));
      await sleep(700); // stay under IGDB / Steam rate limits
    }
    commit(`Fetch details for ${results.size} games`, (latest) => {
      for (const [id, updates] of results) {
        const game = latest.games.find((g) => g.id === id);
        if (game) Object.assign(game, updates); // skip games you deleted meanwhile
      }
    });
    console.log(`Saved ${Math.min(i + BATCH, pending.length)}/${pending.length}`);
  }
}

// Checked on every run, so a new release gets its times once enough people have finished it.
async function fillTimes() {
  const needsTimes = (g) => g.igdb_id && !g.hltb_id && !g.times_locked;
  const times = await fetchTimes([...new Set(load().games.filter(needsTimes).map((g) => g.igdb_id))]);
  commit('Update play times', (lib) => {
    for (const g of lib.games) if (needsTimes(g) && times.has(g.igdb_id)) Object.assign(g, times.get(g.igdb_id));
  });
  console.log(`Play times found for ${times.size} games`);
}

// The "Add game" autocomplete list; rebuilt when missing or older than a week.
async function refreshCatalog() {
  const path = join(repoDir, 'catalog.json');
  const built = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).built : null;
  if (built && Date.now() - Date.parse(built) < 7 * 24 * 3600 * 1000) return;
  const catalog = await buildCatalog();
  if (!catalog) return console.log('Catalog: no IGDB keys, skipping');
  commitFile('catalog.json', `Refresh game catalog (${catalog.games.length} games)`, () => JSON.stringify(catalog) + '\n');
  console.log(`Catalog: ${catalog.games.length} games`);
}

const kinds = args.import === 'all' ? ['steam', 'psn'] : args.import === 'none' ? [] : [args.import];
for (const kind of kinds) await importFrom(kind);
await enrichPending();
await fillTimes();
await refreshCatalog();

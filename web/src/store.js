// Your library lives in a private GitHub repo as library.json. This file reads and writes it
// through the GitHub API, using a token saved on this device only.

// VITE_GITHUB_API lets local tests point the app at a fake GitHub; normally it's the real one.
const API = import.meta.env.VITE_GITHUB_API || 'https://api.github.com';
const DEFAULT_REPO = 'ronsegev98/game-backlog-data';

// ---- settings saved on this device (localStorage can be unavailable, so never let it throw) ----
function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* not saved; you'll be asked again next time */ }
}

export const getConnection = () => ({ repo: read('backlog.repo') || DEFAULT_REPO, token: read('backlog.token') });
export const saveConnection = ({ repo, token }) => { write('backlog.repo', repo); write('backlog.token', token); };
export const forgetConnection = () => write('backlog.token', null);

// ---- GitHub API ----
async function gh(path, options = {}) {
  const { token } = getConnection();
  const res = await fetch(API + path, {
    ...options,
    cache: 'no-store', // always get the newest version, never a cached copy
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(explain(res.status, body.message));
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res;
}

function explain(status, message = '') {
  if (status === 401) return 'GitHub rejected the token. It may be mistyped or expired: create a new one on GitHub (see the README).';
  if (status === 404) return `Can't find ${getConnection().repo}/library.json. Check the repo name and that the token can access it.`;
  if (status === 403 && /rate limit/i.test(message)) return 'GitHub rate limit reached. Try again in a few minutes.';
  if (status === 403) return "The token doesn't have permission for this. It needs Contents and Actions: read and write.";
  return `GitHub error ${status}: ${message}`;
}

// GitHub sends file contents as base64; these convert to/from text without breaking accents or emoji.
const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
function encode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const contentsPath = () => `/repos/${getConnection().repo}/contents/library.json`;

let current = null; // { lib, sha } as last read from / written to GitHub

async function fetchLibrary() {
  const meta = await (await gh(`${contentsPath()}?ref=main`)).json();
  // Files over 1 MB come without inline content; fetch the raw file instead.
  const text = meta.content
    ? decode(meta.content)
    : await (await gh(`${contentsPath()}?ref=main`, { headers: { Accept: 'application/vnd.github.raw+json' } })).text();
  return { lib: JSON.parse(text), sha: meta.sha };
}

export async function loadLibrary() {
  current = await fetchLibrary();
  return current.lib;
}

// Saves run one after another, so quick taps (e.g. changing two statuses) don't race each other.
let queue = Promise.resolve();
export function mutate(message, change) {
  const run = queue.then(() => save(message, change));
  queue = run.catch(() => {});
  return run;
}

// Apply a change and save it. If the library changed elsewhere meanwhile (your other device,
// or the sync job), GitHub refuses the save; we then reload the newest version and re-apply.
async function save(message, change) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!current) current = await fetchLibrary();
    const lib = structuredClone(current.lib);
    change(lib);
    try {
      const res = await gh(contentsPath(), {
        method: 'PUT',
        body: JSON.stringify({
          message, branch: 'main', sha: current.sha,
          content: encode(JSON.stringify(lib, null, 2) + '\n'),
        }),
      });
      current = { lib, sha: (await res.json()).content.sha };
      return lib;
    } catch (err) {
      if (err.status !== 409) throw err;
      current = null; // out of date: reload and try again
    }
  }
  throw new Error('Your library kept changing while saving. Try again.');
}

// Starts the sync job in the data repo (fetch covers/details, or import Steam/PlayStation).
export async function startSync(importFrom = 'none') {
  await gh(`/repos/${getConnection().repo}/actions/workflows/sync.yml/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: 'main', inputs: { import: importFrom } }),
  });
}

export async function isSyncRunning() {
  const res = await gh(`/repos/${getConnection().repo}/actions/workflows/sync.yml/runs?per_page=3`);
  const { workflow_runs: runs } = await res.json();
  return runs.some((r) => r.status === 'queued' || r.status === 'in_progress' || r.status === 'waiting');
}

// catalog.json: known games for the "Add game" autocomplete. null if the sync job hasn't built it yet.
let catalog;
export async function loadCatalog() {
  if (catalog !== undefined) return catalog;
  try {
    const path = `/repos/${getConnection().repo}/contents/catalog.json?ref=main`;
    catalog = await (await gh(path, { headers: { Accept: 'application/vnd.github.raw+json' } })).json();
  } catch (err) {
    if (err.status !== 404) throw err;
    catalog = null;
  }
  return catalog;
}

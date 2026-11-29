import { siPlaystation, siPlaystation3, siSteam } from 'simple-icons';

// Simple stand-in icons (24x24) where an official logo isn't freely available (Nintendo, Microsoft).
const ICON = {
  switch: 'M9.5 2H6a4 4 0 0 0-4 4v12a4 4 0 0 0 4 4h3.5zM6 8.2a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2zM14.5 2H18a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-3.5zm3.5 16.3a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z',
  clamshell: 'M5 1h14a2 2 0 0 1 2 2v8H3V3a2 2 0 0 1 2-2zm1 3v4h12V4zM3 13h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm3 3v2h2v-2zm9 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0z',
  console: 'M8 1h8a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm1 4v2h6V5z',
  monitor: 'M2 3h20a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-8v3h4v2H6v-2h4v-3H2a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
  pad: 'M7 6h10a5 5 0 0 1 5 5v2a5 5 0 0 1-9 3h-2a5 5 0 0 1-9-3v-2a5 5 0 0 1 5-5zm-1 3v2H4v2h2v2h2v-2h2v-2H8V9zm10 1a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm-2 3a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z',
};

// band: spine colour. height: case height (3DS boxes are short, Wii tall).
// tint: the two colours the glass background glows with when you browse this system.
export const PLATFORMS = {
  Switch: { band: '#e60012', height: 200, tint: ['#e60012', '#ff6b6b'], icon: ICON.switch },
  'Switch 2': { band: '#c4001a', height: 205, tint: ['#e60012', '#3fd0ff'], icon: ICON.switch },
  '3DS':  { band: '#c8102e', height: 160, tint: ['#ce181e', '#ff9db0'], icon: ICON.clamshell },
  DS:     { band: '#6b6f75', height: 160, tint: ['#6b6f75', '#c9ced6'], icon: ICON.clamshell },
  PS5:    { band: '#0070d1', height: 215, tint: ['#0070d1', '#00c2ff'], icon: siPlaystation.path },
  PS4:    { band: '#003791', height: 215, tint: ['#003791', '#4d8dff'], icon: siPlaystation.path },
  PS3:    { band: '#1a1a1a', height: 225, tint: ['#2b2b2b', '#8f9bb3'], icon: siPlaystation3.path },
  Steam:  { band: '#1b2838', height: 230, tint: ['#2a475e', '#66c0f4'], icon: siSteam.path },
  PC:     { band: '#4b4e9a', height: 230, tint: ['#7f77dd', '#5dcaa5'], icon: ICON.monitor },
  Wii:    { band: '#8a8f96', height: 240, tint: ['#8a8f96', '#d9e2ec'], icon: ICON.console },
  'Wii U': { band: '#009ac7', height: 240, tint: ['#009ac7', '#7fdcff'], icon: ICON.console },
  Xbox:   { band: '#107c10', height: 225, tint: ['#107c10', '#7ed957'], icon: ICON.pad },
};

const FALLBACK = { band: '#6b5b95', height: 220, tint: ['#6b5b95', '#c3a6ff'], icon: ICON.pad };

export const platformStyle = (name) => PLATFORMS[name] ?? FALLBACK;

// Display order for systems (chips and shelves): alphabetical, except PS4, which always goes last.
const LAST = ['PS4'];
export const systemOrder = (a, b) => (LAST.includes(a) - LAST.includes(b)) || a.localeCompare(b);

// "Aurora" colours when no single system is selected.
export const ALL_TINT = ['#7c3aed', '#22d3ee', '#a78bfa'];

export const STATUSES = [
  { key: 'backlog', label: 'Backlog' },
  { key: 'playing', label: 'Playing' },
  { key: 'beaten', label: 'Beaten' },
  { key: 'dropped', label: 'Dropped' },
];

// One "how good is it" number for filtering: critic score, else user score, else Steam %.
export const bestScore = (g) => g.critic_score ?? g.user_score ?? g.steam_review_pct ?? null;

// Buckets use HowLongToBeat's main-story time.
export const LENGTH_BUCKETS = [
  { key: 'short', label: 'Under 5h', test: (h) => h < 5 },
  { key: 'medium', label: '5–15h', test: (h) => h >= 5 && h < 15 },
  { key: 'long', label: '15–40h', test: (h) => h >= 15 && h < 40 },
  { key: 'epic', label: '40h+', test: (h) => h >= 40 },
];

export function inLengthBucket(game, key) {
  if (key === 'all') return true;
  if (key === 'unknown') return game.hltb_main == null;
  return game.hltb_main != null && LENGTH_BUCKETS.find((b) => b.key === key).test(game.hltb_main);
}

// Games missing the value always go last, whatever the direction.
const byNumber = (get, dir) => (a, b) => {
  const x = get(a);
  const y = get(b);
  if (x == null || y == null) return (x == null) - (y == null);
  return dir * (x - y);
};

export const SORTS = {
  title: { label: 'Title (A–Z)', compare: (a, b) => a.title.localeCompare(b.title) },
  rating: { label: 'Rating (best first)', compare: byNumber(bestScore, -1) },
  shortest: { label: 'Shortest first', compare: byNumber((g) => g.hltb_main, 1) },
  longest: { label: 'Longest first', compare: byNumber((g) => g.hltb_main, -1) },
};

// "Up next" suggestion lists, all drawn from your backlog.
export const UP_NEXT = {
  quick: {
    label: 'Quick wins',
    hint: 'Well reviewed (75+) and short; skips anything under an hour (usually demos or side modes)',
    pick: (games) => games.filter((g) => g.hltb_main >= 1 && (bestScore(g) ?? 0) >= 75)
      .sort((a, b) => a.hltb_main - b.hltb_main),
  },
  rated: {
    label: 'Top rated',
    hint: 'Best reviews first',
    pick: (games) => games.filter((g) => bestScore(g) != null).sort((a, b) => bestScore(b) - bestScore(a)),
  },
  started: {
    label: 'Already started',
    hint: 'Least time left to finish',
    pick: (games) => games.filter((g) => g.playtime_hours > 0)
      .sort((a, b) => remaining(a) - remaining(b)),
  },
};

// Hours left on the main story (unknown length sorts last).
export const remaining = (g) => (g.hltb_main == null ? Infinity : Math.max(0, g.hltb_main - (g.playtime_hours ?? 0)));

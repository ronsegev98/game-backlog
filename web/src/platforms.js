// Spine band colour and case height (real cases differ: 3DS boxes are short, PS5 tall).
export const PLATFORMS = {
  Steam:    { color: '#1b2838', height: 230 },
  PC:       { color: '#5b6470', height: 230 },
  Switch:   { color: '#e60012', height: 200 },
  '3DS':    { color: '#c8102e', height: 160 },
  PS5:      { color: '#0070d1', height: 215 },
  PS4:      { color: '#003791', height: 215 },
  Wii:      { color: '#8a8f96', height: 240 },
  'Wii U':  { color: '#009ac7', height: 240 },
  Xbox:     { color: '#107c10', height: 225 },
};

const FALLBACK = { color: '#6b5b95', height: 220 };

export const platformStyle = (name) => PLATFORMS[name] ?? FALLBACK;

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

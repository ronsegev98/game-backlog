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

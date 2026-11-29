// HowLongToBeat has no official API. This mimics what their website does:
// 1) GET a short-lived token, 2) POST the search with that token in a header.
// If HLTB changes their site, this file is the only thing that needs fixing.

import { normalize, splitYear } from './text.js';

const BASE = 'https://howlongtobeat.com';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
  Referer: BASE + '/',
  Origin: BASE,
};

let token = null;

async function fetchToken() {
  const res = await fetch(`${BASE}/api/search/site/init?t=${Date.now()}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`HLTB init failed: ${res.status}`);
  token = (await res.json()).token;
}

async function search(title, retried = false) {
  if (!token) await fetchToken();
  const body = {
    searchType: 'games',
    searchTerms: title.split(' '),
    searchPage: 1,
    size: 10,
    searchOptions: {
      games: {
        userId: 0, platform: '', sortCategory: 'popular', rangeCategory: 'main',
        rangeTime: { min: null, max: null },
        gameplay: { perspective: '', flow: '', genre: '', difficulty: '' },
        rangeYear: { min: '', max: '' }, modifier: '',
      },
      users: { sortCategory: 'postcount' },
      lists: { sortCategory: 'follows' },
      filter: '', sort: 0, randomizer: 0,
    },
    useCache: true,
  };
  const res = await fetch(`${BASE}/api/search/site`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json', 'x-auth-token': token },
    body: JSON.stringify(body),
  });
  if (res.status === 403 && !retried) {
    token = null; // token expired
    return search(title, true);
  }
  if (!res.ok) throw new Error(`HLTB search failed: ${res.status}`);
  return (await res.json()).data ?? [];
}

// Results are sorted by popularity, so prefer an exact (normalized) name match, and if you gave a
// year (remakes often share the original's name), the exact match from that year.
export function pickBest(title, results, year = null) {
  const target = normalize(title);
  const exact = results.filter((r) => normalize(r.game_name) === target);
  return exact.find((r) => year && r.release_world === year) ?? exact[0] ?? results[0] ?? null;
}

const hours = (seconds) => (seconds > 0 ? Math.round((seconds / 3600) * 10) / 10 : null);

export async function findTimes(title) {
  const { name, year } = splitYear(title);
  const cleanTitle = name.replace(/[™®©]/g, '');
  const best = pickBest(cleanTitle, await search(cleanTitle), year);
  if (!best) return null;
  return {
    hltb_id: best.game_id,
    hltb_main: hours(best.comp_main),
    hltb_extra: hours(best.comp_plus),
    hltb_complete: hours(best.comp_100),
  };
}

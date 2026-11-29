// PlayStation has no official API; psn-api uses the same endpoints as the PlayStation app.
// Auth: your NPSSO login cookie -> access code -> access token.

import {
  exchangeAccessCodeForAuthTokens, exchangeNpssoForAccessCode, getPurchasedGames, getUserPlayedGames,
} from 'psn-api';
import { normalize } from './text.js';

const { PSN_NPSSO } = process.env;

export const psnConfigured = () => Boolean(PSN_NPSSO);

async function authorize() {
  try {
    return await exchangeAccessCodeForAuthTokens(await exchangeNpssoForAccessCode(PSN_NPSSO));
  } catch (err) {
    throw new Error(
      `PlayStation login failed: your PSN_NPSSO has probably expired (they last ~2 months). `
      + `Get a new one as described in .env.example. (${err.message.replace(/\s+/g, ' ').trim()})`,
    );
  }
}

// "PT228H56M33S" -> 228.9
export function parseDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(iso ?? '');
  if (!m) return null;
  const hours = Number(m[1] ?? 0) + Number(m[2] ?? 0) / 60 + Number(m[3] ?? 0) / 3600;
  return Math.round(hours * 10) / 10;
}

const PLAYED_PLATFORM = { ps5_native_game: 'PS5', ps4_game: 'PS4' };

// Combine "played" and "purchased" into one entry per game (by Sony's concept id, else name).
// A game owned/played on both PS4 and PS5 becomes one PS5 entry.
export function mergeLibrary(played, purchased) {
  const games = new Map();
  const add = (key, game) => {
    const existing = games.get(key);
    if (!existing) {
      games.set(key, game);
      return;
    }
    if (game.platform === 'PS5') existing.platform = 'PS5';
    // Two versions (PS4 + PS5) of one game: add up the time played on each.
    if (game.playtime_hours != null) existing.playtime_hours = (existing.playtime_hours ?? 0) + game.playtime_hours;
  };

  for (const t of played) {
    const platform = PLAYED_PLATFORM[t.category];
    if (!platform) continue; // PC titles / apps
    add(t.concept?.id ? `c${t.concept.id}` : normalize(t.name), {
      title: t.name,
      platform,
      // "none" = played from a disc; "none_purchased" / "ps_plus" = digital.
      ownership: t.service === 'none' ? 'physical' : 'digital',
      playtime_hours: parseDuration(t.playDuration),
      cover_url: t.imageUrl ?? null,
    });
  }

  for (const g of purchased) {
    // Skip pre-orders and unplayed PS Plus monthly games (those can number in the hundreds).
    if (g.isPreOrder || g.membership !== 'NONE') continue;
    if (g.platform !== 'PS5' && g.platform !== 'PS4') continue;
    add(g.conceptId ? `c${g.conceptId}` : normalize(g.name), {
      title: g.name,
      platform: g.platform,
      ownership: 'digital',
      playtime_hours: null,
      cover_url: g.image?.url ?? null,
    });
  }
  return [...games.values()];
}

async function allPlayed(auth) {
  const titles = [];
  let offset = 0;
  while (true) {
    const page = await getUserPlayedGames(auth, 'me', { limit: 200, offset });
    titles.push(...page.titles);
    if (!page.nextOffset || page.nextOffset <= offset || titles.length >= page.totalItemCount) return titles;
    offset = page.nextOffset;
  }
}

async function allPurchased(auth) {
  const games = [];
  const size = 200;
  for (let start = 0; ; start += size) {
    const res = await getPurchasedGames(auth, { platform: ['ps4', 'ps5'], size, start });
    const page = res.data?.purchasedTitlesRetrieve?.games ?? [];
    games.push(...page);
    if (page.length < size) return games;
  }
}

export async function getLibrary() {
  const auth = await authorize();
  const [played, purchased] = await Promise.all([allPlayed(auth), allPurchased(auth)]);
  return mergeLibrary(played, purchased);
}

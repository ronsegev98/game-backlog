# Backlog Shelf

A personal game-backlog manager that looks like a real game shelf. Every game you own,
across Steam, Switch, 3DS, PS5 and the rest, sits on the shelf as a case spine with cover art.

- **Shelf view**: one shelf unit with a divider per platform. Click a spine to pull the case out and see details.
- **Statuses**: Backlog / Playing / Beaten / Dropped. "Playing" games go face-out on the *Now Playing* stand.
- **What should I play?**: filter by platform, available time and review score, then spin the shelf.
- **Auto data**: cover art and critic/user scores from IGDB, play times from HowLongToBeat, and review % from Steam.
- **Steam import**: pulls your whole Steam library, including your playtime.
- **PlayStation import**: PS4/PS5 games you've played (with playtime) plus digital purchases you haven't started.
- **Paste a list**: add a whole pile at once (e.g. your Switch or 3DS shelf), one title per line.
- **Views**: Compact spines, Large spines, or face-out Covers.

## Setup

Requires Node.js 22.13+ (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env   # then fill in the keys you have (see comments in the file)
npm run dev
```

Open http://localhost:5173.

## How it's built

| Part | Where |
| --- | --- |
| API server (Express) + dev server for the UI (Vite) | `server/index.js` |
| Database (a single SQLite file at `data/backlog.db`) | `server/db.js` |
| Background fetching of covers/ratings/times | `server/enrich.js` |
| Data sources | `server/igdb.js`, `server/hltb.js`, `server/steam.js` |
| React UI | `web/src/` |

### Fixing wrong matches

Older versions sometimes matched a game to the wrong IGDB entry (a fan game or port), giving it the wrong cover.
Run this once to re-match everything, then restart `npm run dev`:

```bash
npm run rematch
```

PlayStation also has no official API. The import uses [psn-api](https://github.com/achievements-app/psn-api)
and a login token (`PSN_NPSSO`) that expires every ~2 months; see `.env.example` for how to get a new one.

HowLongToBeat has no official API. `server/hltb.js` mimics their website's own search call.
If play times stop appearing, that file probably needs updating.

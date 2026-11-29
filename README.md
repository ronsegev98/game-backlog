# Backlog Shelf

A personal game-backlog manager that looks like a real game shelf. Every game you own,
across Steam, Switch, 3DS, PS5 and the rest, sits on the shelf as a case spine with cover art.

- **Shelf view**: one shelf per platform. Click a spine to pull the case out and see details.
- **Statuses**: Backlog / Playing / Beaten / Dropped. "Playing" games go face-out on the *Now Playing* stand.
- **What should I play?**: filter by platform, available time and review score, then spin the shelf.
- **Auto data**: cover art and critic/user scores from IGDB, play times from HowLongToBeat, and review % from Steam.
- **Steam import**: pulls your whole Steam library, including your playtime.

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

HowLongToBeat has no official API. `server/hltb.js` mimics their website's own search call.
If play times stop appearing, that file probably needs updating.

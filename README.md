# Backlog Shelf

Your game backlog across Switch, 3DS, PlayStation, Steam and PC, shown as a real shelf of game cases
(or as covers, or as a "Next to play" list). Works on your phone and computer, with your library stored
privately on GitHub.

- **Next to play**: your own ordered lists. Name, add, delete and arrange them; drag games to reorder, add notes; finished games drop out by themselves.
- **Shelf / Covers / Ideas** views; switch any time. Ideas suggests quick wins, top rated, and games you've started.
- **Statuses**: Backlog, Playing, Beaten, Dropped. "Playing" games sit face-out on the *Now Playing* stand.
- **What should I play?**: filter by system, available time and review score, then spin the shelf.
- **Auto details**: cover art, scores and play times from IGDB, review % from Steam.
- **Imports**: Steam and PlayStation libraries, with playtime, refreshed daily.
- **Add by hand**: one game or a pasted list (handy for Switch and 3DS). Wrong match? "Wrong game or cover?" fixes it.

## How it works

```
 Phone / computer                     GitHub
┌──────────────────┐   your token   ┌──────────────────────────────────────────┐
│ Backlog Shelf app│ ─────────────► │ game-backlog-data  (PRIVATE)              │
│ (GitHub Pages)   │  read / save   │   library.json   ← your whole library     │
└──────────────────┘                │   sync job       ← fetches covers, times, │
                                    │                    imports Steam/PSN      │
                                    └──────────────────────────────────────────┘
```

- **game-backlog** (this repo, public): the app's code. Every push publishes it to
  `https://ronsegev98.github.io/game-backlog/`. It contains no personal data.
- **game-backlog-data** (private): your `library.json`, plus a GitHub Actions job (`sync.yml`) that
  uses your keys (stored as GitHub secrets) to fetch details and run imports. Only you can see it.

Changing a status saves straight to the private repo. Adding a game or importing starts the sync job,
and covers appear a minute or two later.

## One-time setup

1. **Create the private library repo.** On GitHub, create a new **private** repository named
   `game-backlog-data`, then upload the two files from this repo's [`data-template/`](data-template)
   folder (`library.json` and `.github/workflows/sync.yml`, keeping that folder path).
2. **Add your keys as secrets** in `game-backlog-data` → Settings → Secrets and variables → Actions →
   *New repository secret*. Add any of these (skipped ones are just ignored):

   | Secret | What it's for | Where to get it |
   | --- | --- | --- |
   | `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` | covers, scores | [dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps): register an app (redirect URL `https://localhost`, category *Application Integration*, type *Confidential*) |
   | `STEAM_API_KEY`, `STEAM_ID` | Steam import | [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey); your 17-digit ID from [steamid.io](https://steamid.io). Set your Steam profile's *Game details* to Public. |
   | `PSN_NPSSO` | PlayStation import | Sign in at playstation.com, then open [ca.account.sony.com/api/v1/ssocookie](https://ca.account.sony.com/api/v1/ssocookie) and copy the `npsso` value. Expires every ~2 months. |

3. **Turn on GitHub Pages** for this repo: Settings → Pages → Source: **GitHub Actions**.
4. **Create a token for the app.** GitHub → Settings → Developer settings → Personal access tokens →
   **Fine-grained tokens** → *Generate new token*:
   - Repository access: **Only select repositories** → `game-backlog-data`
   - Permissions: **Contents: Read and write**, **Actions: Read and write**
   - Expiration: as long as you like (you'll make a new one when it expires)

   Copy the token (starts with `github_pat_`). Treat it like a password.
5. Open the app, paste the token, and you're in. Settings → *Import Steam* / *Import PlayStation* to fill your shelf.

## Install it on your phone

The app installs to your home screen and opens full-screen like a normal app (no App Store needed).

### iPhone (Safari)

1. Open `https://ronsegev98.github.io/game-backlog/` in **Safari** (other browsers can't install it).
2. Tap the **Share** button (square with an arrow), scroll down, and tap **Add to Home Screen**, then **Add**.
3. Open **Backlog** from your home screen and paste your token once.
   iPhone keeps home-screen apps separate from Safari, so you connect again here even if you already did in Safari.

### Android (Chrome)

1. Open `https://ronsegev98.github.io/game-backlog/` in **Chrome**.
2. Tap the **⋮** menu, then **Add to Home screen** (or **Install app**), then **Install**.
3. Open **Backlog** from your home screen or app drawer and paste your token once.

## Sharing with friends

Everyone uses the same app link, but each person connects it to their **own** private library repo, so
nobody sees anyone else's games. A friend follows *One-time setup* with their own GitHub account (their own
`game-backlog-data` repo, keys and token), then types their repo name on the connect screen.

## Renewing tokens

- **App token expired** ("GitHub rejected the token"): create a new one (step 4), then Settings → Disconnect and connect again.
- **PlayStation import says "login failed"**: get a new `npsso` value and update the `PSN_NPSSO` secret.

## Development

```bash
npm install
npm run dev          # the app at http://localhost:5173 (uses your real GitHub library)
npm run build        # what GitHub Pages publishes
npm run sync -- --library path/to/library.json   # run the sync job locally (keys from .env)
```

| Part | Where |
| --- | --- |
| App (React) | `web/src/` (`store.js` talks to GitHub) |
| Sync job: details and imports | `sync/run.js`, `sync/enrich.js` |
| Data sources | `sync/igdb.js`, `sync/times.js`, `sync/steam.js`, `sync/psn.js` |
| Library format shared by both | `shared/library.js` |
| "Next to play" order (`queue` in library.json) | `shared/queue.js` |
| Private repo template | `data-template/` |

PlayStation has no official API: the import uses [psn-api](https://github.com/achievements-app/psn-api),
so `sync/psn.js` is the file to check if it stops working.

Play times come from IGDB's time-to-beat data. Games added before December 2026 may still show times from
HowLongToBeat, which has since blocked automated lookups.

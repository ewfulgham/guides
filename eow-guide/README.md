# Echoes of Wisdom 100% Tracker

A phone-first, offline 100% checklist and walkthrough for **The Legend of Zelda: Echoes of Wisdom** (Switch, Sept 26 2024; the free Switch 2 update v1.1.0 added no content). Plain HTML/CSS/JS, no build step. Served at `/eow-guide/` on the guides site.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `styles.css` | Look and feel (violet, teal and Triforce gold, dark) |
| `app.js` | Checkboxes, progress, filters, search, backup, Home summary |
| `sync.js` | Optional Google sign-in sync through Firebase (`users/<uid>/eow/items`) |
| `data.json` | **All guide data** (edit this to fix or add entries) |
| `sw.js` | Service worker: offline support |
| `manifest.webmanifest`, `favicon.svg`, `*.png` | Home Screen name and icons |
| `firebase-config.js`, `vendor/` | Same Firebase project and SDK files as the OoT guide (see `vendor/FIREBASE-NOTICE.txt`) |

Opening `index.html` from disk won't work (browsers block `data.json` from `file://`). From the repo root run `python3 -m http.server` and open `http://localhost:8000/eow-guide/`.

## Storage keys (kept apart from OoT)

- Progress: `eow-100-v1` in localStorage
- Home page summary: `eow-100-summary` (`{ done, total, pct }`)
- Offline cache: names starting `eow100-`; the worker only deletes its own caches
- Firebase: `users/<uid>/eow/items/<id>` = `{ v: 0|1, t: ms }`, newest wins, a tie keeps the tick

## Updating the guide

1. Edit `data.json` (or any file).
2. In `sw.js`, bump `VERSION` (for example `v1` to `v2`) so installed copies refresh their offline cache.
3. Open the guide twice on the phone: the first launch fetches the update, the second shows it.

Keep ids stable. Progress is stored by id, so renaming an id drops its tick. Ids must match `^[a-z0-9-]{1,60}$` (the Firebase rules check this).

## Data format

- `meta`, `sources` (`{ key: { name, url, short } }`), `areas` (region filter order) and `categories`.
- A category has `id`, `title`, `short` (tab label), `icon` (key into the icon set in `app.js`), `intro`, `src`, and either `walk` (story chapters) or `groups` (`{ id, title, entries }`).
- An entry has `id`, `name`, `area`, `how`, `status`, `src`, plus any of `place`, `needs`, `missable`, `conflict`, `reward`, `giver`, `effect`, `num`, `kind` (echoes: `object` or `monster`), `cost`, `qty`, `ingredients`, `spoiler`.
- `{ "ref": "<id>" }` shows an entry that lives in another section. It is ticked and counted once.
- `"count": false` lists an entry without counting it (amiibo outfits, the failed smoothie).
- `{ "note": true, ... }` is an info line with no checkbox.
- Chapters can list `gets`, `collect` (ids picked up in that chapter) and `regionLinks: true` (adds buttons that jump to that region's lists).
- `status`: `verified` means 2+ sources agree, `unverified` means one source. Settings in the app lists every unverified entry and every "Sources differ" note.

All page text from `data.json` is escaped before it reaches the page. Source links must be `https://`.

Unofficial fan project; not affiliated with Nintendo.

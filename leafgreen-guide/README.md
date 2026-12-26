# Pokemon LeafGreen 100% Tracker

A phone-first, offline 100% checklist and walkthrough for **Pokemon LeafGreen on Nintendo Switch** (Feb 27, 2026; it also runs on Switch 2, and no separate Switch 2 edition was found). Plain HTML/CSS/JS, no build step. Served at `/leafgreen-guide/` on the guides site.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `styles.css` | Look and feel (leaf green, blossom pink and forest green, dark) |
| `app.js` | Checkboxes, progress, filters, search, backup, Home summary |
| `sync.js` | Optional Google sign-in sync through Firebase (`users/<uid>/leafgreen/items`) |
| `data.json` | **All guide data** (edit this to fix or add entries) |
| `sw.js` | Service worker: offline support |
| `manifest.webmanifest`, `favicon.svg`, `*.png` | Home Screen name and icons (original art) |
| `firebase-config.js`, `vendor/` | Same Firebase project and SDK files as the other guides (see `vendor/FIREBASE-NOTICE.txt`) |

Opening `index.html` from disk won't work (browsers block `data.json` from `file://`). From the repo root run `python3 -m http.server` and open `http://localhost:8000/leafgreen-guide/`.

## Storage keys (kept apart from the other guides)

- Progress: `leafgreen-100-v1` in localStorage
- Home page summary: `leafgreen-100-summary` (`{ done, total, pct }`)
- Offline cache: names starting `leafgreen100-`; the worker only deletes its own caches
- Firebase: `users/<uid>/leafgreen/items/<id>` = `{ v: 0|1, t: ms }`, newest wins, a tie keeps the tick

## Updating the guide

1. Edit `data.json` (or any file).
2. In `sw.js`, bump `VERSION` (for example `v1` to `v2`) so installed copies refresh their offline cache.
3. Open the guide twice on the phone: the first launch fetches the update, the second shows it.

Keep ids stable. Progress is stored by id, so renaming an id drops its tick. Ids must match `^[a-z0-9-]{1,60}$` (the Firebase rules check this).

## Shared with the FireRed guide

This guide started from `firered-guide/`. Both games share the same story, items, trainers and Fame Checker, so 785 of the 858 entries are identical. When you correct a shared entry or a bug in `app.js`, `sync.js` or `sw.js`, check whether `firered-guide/` needs the same change.

What differs: 68 Pokedex entries (version exclusives, wild odds, Game Corner prizes, Deoxys), three in-game trades, TM10 and the Kanto Pokedex star.

## Data format

- `meta`, `sources` (`{ key: { name, url, short } }`), `areas` (region filter order) and `categories`.
- A category has `id`, `title`, `short` (tab label), `icon` (key into the icon set in `app.js`), `intro`, `src`, and either `walk` (story chapters) or `groups` (`{ id, title, entries }`).
- An entry has `id`, `name`, `area`, `how`, `status`, `src`, plus any of `place`, `needs`, `missable`, `conflict`, `reward`, `effect`, `num`, `spoiler`.
- Pokedex entries also have `kind` (`wild`, `evolve`, `special` or `trade`) for the filter, and `areas` (a list) when a Pokemon lives in more than one region. Only Pokedex entries carry `kind`.
- `{ "ref": "<id>" }` shows an entry that lives in another section. It is ticked and counted once.
- `"count": false` lists an entry without counting it (Mew, two Trainer Card stars, Celebi in HOME, Game Corner coins).
- `{ "note": true, ... }` is an info line with no checkbox.
- Chapters can list `gets`, `collect` (ids picked up in that chapter) and `regionLinks: true` (adds buttons that jump to that region's lists).
- `status`: `verified` means 2+ sites agree, `unverified` means one site. Settings in the app lists every unverified entry and every "Sources differ" note.

All page text from `data.json` is escaped before it reaches the page. Source links must be `https://`.

Unofficial fan project; not affiliated with Nintendo, Game Freak or The Pokemon Company.

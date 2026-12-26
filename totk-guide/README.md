# Tears of the Kingdom 100% Tracker

A phone-first, offline 100% checklist and walkthrough for **The Legend of Zelda: Tears of the Kingdom** (Switch and Switch 2 share the same content). Plain HTML/CSS/JS, no build step. Served at `/totk-guide/` on the guides site.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `styles.css` | Look and feel (deep green, Zonai green and gold, dark) |
| `app.js` | Checkboxes, progress, filters, search, backup, Home summary |
| `sync.js` | Optional Google sign-in sync through Firebase (`users/<uid>/totk/items`) |
| `data.json` | **All guide data** (edit this to fix or add entries) |
| `sw.js` | Service worker: offline support |
| `manifest.webmanifest`, `favicon.svg`, `*.png` | Home Screen name and icons (original art) |
| `firebase-config.js`, `vendor/` | Same Firebase project and SDK files as the other guides (see `vendor/FIREBASE-NOTICE.txt`) |

Opening `index.html` from disk won't work (browsers block `data.json` from `file://`). From the repo root run `python3 -m http.server` and open `http://localhost:8000/totk-guide/`.

## Storage keys (kept apart from the other guides)

- Progress: `totk-100-v1` in localStorage
- Home page summary: `totk-100-summary` (`{ done, total, pct }`)
- Offline cache: names starting `totk100-`; the worker only deletes its own caches
- Firebase: `users/<uid>/totk/items/<id>` = `{ v: 0|1, t: ms }`, newest wins, a tie keeps the tick

## Updating the guide

1. Edit `data.json` (or any file).
2. In `sw.js`, bump `VERSION` (for example `v1` to `v2`) so installed copies refresh their offline cache.
3. Open the guide twice on the phone: the first launch fetches the update, the second shows it.

Keep ids stable. Progress is stored by id, so renaming an id drops its tick. Ids must match `^[a-z0-9-]{1,60}$` (the Firebase rules check this).

## Data format

- `meta`, `sources` (`{ key: { name, url, short } }`), `areas` (region filter order, one per Skyview Tower plus Great Sky Island) and `categories`.
- `mapUrl`: link to an outside map, with `{x}`, `{z}` and `{layer}` filled in from an entry's `pos` and `layer`.
- `puzzles` (`{ key: { name, how } }`): what each kind of Korok puzzle asks for. A Korok stores only its `puzzle` key and its own hint in `how`.
- A category has `id`, `title`, `short` (tab label), `icon` (key into the icon set in `app.js`), `intro`, `src`, and either `walk` (story chapters) or `groups` (`{ id, title, entries }`).
- An entry has `id`, `name`, `area`, `status`, `src`, plus any of `how`, `place`, `needs`, `giver`, `conflict`, `reward`, `effect`, `num`, `spoiler`, `puzzle`.
- `pos: [x, z, height]` is the spot in game coordinates (north is minus z, height is already the Purah Pad number). It adds the coordinates and the "See on map" link. The app shows it the way the Purah Pad does: `x, -z, height`.
- `layer`: `Sky`, `Surface` or `Depths`. It drives the filter and the map link.
- `map: n` is how many marks the entry fills in on the in-game map. The marks add up to 2,492, which is the game's 100%. A cave with two ways in has `map: 2`, because the game saves one flag for the whole cave.
- `{ "ref": "<id>" }` shows an entry that lives in another section. It is ticked and counted once.
- `"count": false` lists an entry without counting it (amiibo fabrics).
- Chapters can list `gets`, `collect` (ids picked up in that chapter) and `regionLinks: true` (adds buttons that jump to that region's lists).
- `status`: `verified` means 2+ sources agree, `unverified` means one. Settings in the app lists every unverified entry and every "Sources differ" note.

Groups draw their rows only when opened, because some lists are long (900 Koroks, 827 map places).

All page text from `data.json` is escaped before it reaches the page. Source links must be `https://`.

Unofficial fan project; not affiliated with Nintendo.

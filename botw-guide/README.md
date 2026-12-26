# Breath of the Wild 100% Tracker

A phone-first, offline 100% checklist and walkthrough for **The Legend of Zelda: Breath of the Wild** with the Expansion Pass (Switch, Switch 2 and Wii U share the same content). Plain HTML/CSS/JS, no build step. Served at `/botw-guide/` on the guides site.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `styles.css` | Look and feel (night blue, Sheikah blue and shrine orange, dark) |
| `app.js` | Checkboxes, progress, filters, search, backup, Home summary |
| `sync.js` | Optional Google sign-in sync through Firebase (`users/<uid>/botw/items`) |
| `data.json` | **All guide data** (edit this to fix or add entries) |
| `sw.js` | Service worker: offline support |
| `manifest.webmanifest`, `favicon.svg`, `*.png` | Home Screen name and icons (original art) |
| `firebase-config.js`, `vendor/` | Same Firebase project and SDK files as the other guides (see `vendor/FIREBASE-NOTICE.txt`) |

Opening `index.html` from disk won't work (browsers block `data.json` from `file://`). From the repo root run `python3 -m http.server` and open `http://localhost:8000/botw-guide/`.

## Storage keys (kept apart from the other guides)

- Progress: `botw-100-v1` in localStorage
- Home page summary: `botw-100-summary` (`{ done, total, pct }`)
- Offline cache: names starting `botw100-`; the worker only deletes its own caches
- Firebase: `users/<uid>/botw/items/<id>` = `{ v: 0|1, t: ms }`, newest wins, a tie keeps the tick

## Updating the guide

1. Edit `data.json` (or any file).
2. In `sw.js`, bump `VERSION` (for example `v1` to `v2`) so installed copies refresh their offline cache.
3. Open the guide twice on the phone: the first launch fetches the update, the second shows it.

Keep ids stable. Progress is stored by id, so renaming an id drops its tick. Ids must match `^[a-z0-9-]{1,60}$` (the Firebase rules check this).

## Data format

- `meta`, `sources` (`{ key: { name, url, short } }`), `areas` (region filter order, one per Sheikah Tower plus Hyrule Castle) and `categories`.
- `mapUrl`: link to an outside map, with `{x}` and `{z}` filled in from an entry's `pos`.
- `puzzles` (`{ key: { name, how } }`): what each kind of Korok puzzle asks for. A Korok stores only its `puzzle` key and its own hint in `how`.
- A category has `id`, `title`, `short` (tab label), `icon` (key into the icon set in `app.js`), `intro`, `src`, and either `walk` (story chapters) or `groups` (`{ id, title, entries }`).
- An entry has `id`, `name`, `area`, `status`, `src`, plus any of `how`, `place`, `needs`, `giver`, `conflict`, `reward`, `effect`, `num`, `spoiler`, `puzzle`.
- `pos: [x, z]` is the spot in game coordinates (north is minus z). It adds the "See on map" link.
- `map: 1` marks what the in-game map % counts: 1,224 with the Expansion Pass, 1,207 without. The Home tab shows this number.
- `dlc: 1` marks Expansion Pass content. Both flags drive the Show filter.
- `{ "ref": "<id>" }` shows an entry that lives in another section. It is ticked and counted once.
- `"count": false` lists an entry without counting it (amiibo armor, Master Mode monsters).
- Chapters can list `gets`, `collect` (ids picked up in that chapter) and `regionLinks: true` (adds buttons that jump to that region's lists).
- `status`: `verified` means 2+ sources agree, `unverified` means one. Settings in the app lists every unverified entry and every "Sources differ" note.

Groups draw their rows only when opened, because some lists are long (900 Koroks).

All page text from `data.json` is escaped before it reaches the page. Source links must be `https://`.

Unofficial fan project; not affiliated with Nintendo.

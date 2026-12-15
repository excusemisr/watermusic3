# watermusic

A static games portal: a hand-picked catalog, an in-page game viewer and a
drop-in `gamehosting/` folder for your own games. No build step.

Live: <https://watermusic.vercel.app> (Vercel) and
<https://excusemisr.github.io/watermusic3/> (GitHub Pages). The 3kh0 mirror is
served from five Pages repos, `https://excusemisr.github.io/watermusic-games-1/`
through `-5`.

```bash
python -m http.server 8123
# then open http://127.0.0.1:8123/
```

## What the concept changes

**Look**

- **Flat, quiet surfaces.** The aurora canvas, drifting blobs, grid, grain,
  marquee ticker and glow shadows are gone. Background is one solid colour,
  panels are hairline-bordered, and the accent is used only where it means
  something (active nav, primary action, current filter, starred).
- **Labels instead of guesswork.** The top bar buttons now read **Random**,
  **Sort** and **Find** next to their icons (icons only under 780px so the bar
  stays usable on a phone).
- **Sentence case, no fake-terminal type.** Section headings, buttons, card
  metadata, toasts, the palette and the settings sheet all use the body font in
  sentence case; the monospace face is kept only for numbers, counts and key
  hints. No uppercase micro-labels, no gradient text, no `01 / 02` section
  numbers.
- **Floating dock** instead of the full-height sidebar, with a bottom pill bar on
  phones.
- **Hero** is now a wordmark, one line of copy, three buttons and three flat
  stat tiles next to the **rotating featured showcase** (six picks, cross-faded
  covers, progress bar and dots, paused while hovered or while a game is open).
  The showcase's own play button is a labelled "Play" instead of a bare circle.
- **Cards** lost the pointer tilt and the accent glare; hovering lifts the border
  and reveals a small Play pill. Covers fade in without the shimmer sweep.
- Restyled viewer, loader, settings sheet, warning panel and toasts — plus a full
  light-theme pass.

**Welcome screen**

- A first visit opens a full-screen welcome instead of the update log: wordmark,
  one line of copy, **Start playing** / **Surprise me**, live counts, and a slow
  drifting wall of real covers on the right. Skip, or Esc.
- It is once per browser (`wm.welcome.v1`), and a shared link (`?id=`, `?g=`,
  `?local=`) skips it entirely — that visitor wants the game, not the pitch.
- Seeing it also marks the current release as read, so a first-time visitor is
  not handed release notes on their second visit.

**New interaction**

- **⌘K / Ctrl K command palette** — fuzzy search over the whole catalog, covers,
  categories, arrow-key navigation, `↵` to play, `S` to star without leaving the
  palette, Esc to close. Full-screen on mobile.
- The top bar search, shortcuts (`R`, `/`, Esc), starring, recents, sorting,
  filters, caching, prefetching and deep links all still work as before.

**Catalog curation — a short list**

- The shelf is now an **allowlist**: only ids listed in `CATALOG_IDS` (top of
  `app.js`) are let in, so the manifest can grow to 500+ uploads and the site
  still shows a hand-picked set people actually recognise. Everything not on
  the list is dropped before the catalog is built — no card, no search hit, no
  palette row, no recent entry, no featured slot. **Catalog is 325**
  (261 curated CDN ids + 62 3kh0 games + the sample local game, plus the duplicate
  id 1 pair counted twice).
- **The grid is one plain alphabetical list.** Recommended games keep their own
  strip above it instead of being pinned to the top of every sort, so A-Z really
  starts at A.
- Carried over from the notes files: the 16 flagged / broken ids and the slop
  sweep (endless runners, idle / merge / tycoon clones, licensed shovelware,
  the "3D" one-tap wave) are all simply not in the allowlist. Kept on purpose:
  Gunspin, Happy Wheels, Ragdoll Archers & Hit, Jetpack Joyride, Crossy Road,
  Fruit Ninja, Doodle Jump, Snow Rider 3D, Papa's series, Bloons, PvZ, Smash
  Karts, Moto X3M, Plinko and Subway Surfers: San Francisco.
- **Amaze (26), Ragdoll Hit (44), Escape Road (264) and Aquapark.io (448) open in
  their own tab** instead of the in-page viewer, because they only behave there.
  They get a small "new tab" tag on the card.
- To change the shelf, add or remove an id in `CATALOG_IDS`; to change what opens
  in its own tab, edit `FORCE_TAB_IDS`.

**Recommended — `recommended.html`**

- The list lives in **one place**: a JSON block inside `recommended.html`
  (`id` is the number in a `?id=NN` link, plus an optional one-line `why`). Edit
  those entries and both places update — no second copy to keep in sync.
- That page is a real page (`/recommended.html`) with a cover, the name, the
  reason and a Play link per game, linked from the section head and the footer.
- On the main page the same list renders as a **Recommended strip above the
  games list**, and those games **sort to the top of the grid in list order**
  whatever sort is picked — the pin tag on the card reads "Recommended".
- If `recommended.html` can't be fetched (`file://`, offline), `app.js` falls
  back to the built-in `RECOMMENDED_FALLBACK` list, so the strip never vanishes.
- The soundboard (id `179`) is on the list now. An entry with `"href"` instead
  of `"id"` opens any page directly — that is how
  `gamehosting/freqgen` gets a Recommended card without being a CDN game: the
  entry uses `"local": "freqgen"` plus a `cover`, so it pins in the strip and the
  grid like any other card. `"href"` entries still open an outside page and stay
  on the Recommended page only.

**3kh0's games are mirrored onto this server**

- Most of the shelf came from one CDN of single-file uploads and a lot of those
  files were dead, so any game 3kh0 also hosts now opens **their** build — same
  card, name, cover, star and Recommended slot, a version that runs.
- That build used to load from `lite.3kh0.net`, which is blocked on plenty of
  networks. It no longer does: all **112 games (1,039 MB, 5,302 files)** are
  mirrored into `gamehosting/3kh0/<slug>/` and served from this origin, covers
  included. Nothing in a mirrored game reaches `lite.3kh0.net`.
- `scripts/mirror-3kh0.py` does it, from 3kh0's own public repo
  (`github.com/3kh0/3kh0-lite`). It is resumable — running it again only fetches
  files that are missing or the wrong size — and it rewrites absolute
  `/projects/<slug>/` links to local ones on the way through.
  ```bash
  python scripts/mirror-3kh0.py            # fetch anything missing
  python scripts/mirror-3kh0.py --verify   # report gaps, download nothing
  ```
- It also strips 3kh0's shared `/js/main.js`, which injects **their** AdSense and
  analytics and rewrites the page title from `localStorage` — not something worth
  serving from this site.
- `data/3kh0.json` drives the catalog: `slug`, `title`, `cover`, `replaces` (our
  CDN ids the entry takes over) and `add` (true = a card of its own). 112 entries
  — 68 cards of their own and 44 CDN ids replaced. Clicker/idle clones, 2048
  re-skins and joke pages were left out.
- These are `type: 'hosted'` — plain pages, so they skip `play.html` entirely.
  Shared links use `?g=<slug>`, alongside `?id=NN` and `?local=…`.
- Note the size: a full copy of this folder is over a gigabyte, so a host with a
  1 GB site limit (GitHub Pages) cannot hold it along with everything else — see
  the shards below.

**Shards: five Pages repos, not one**

- The mirror is **1,039 MB**, and GitHub Pages stops at 1 GB per site, so it is
  split by size across five repos. `scripts/split-shards.py` does the balancing
  (biggest game first, into the lightest shard) and writes `data/shards.json`,
  which is the only thing the site reads at runtime.

  | shard | repo | games | size |
  | --- | --- | --- | --- |
  | 1 | `watermusic-games-1` | 21 | 208 MB |
  | 2 | `watermusic-games-2` | 21 | 208 MB |
  | 3 | `watermusic-games-3` | 22 | 208 MB |
  | 4 | `watermusic-games-4` | 24 | 208 MB |
  | 5 | `watermusic-games-5` | 24 | 208 MB |

- Every shard is a normal repo root: `.nojekyll`, a small `index.html` listing
  its games, `shard.json`, and the games at `gamehosting/3kh0/<slug>/` — the
  same path they had here, so nothing in the pages changed.
- All five repos are published with Pages on (`main` / root):
  `https://excusemisr.github.io/watermusic-games-1/` … `-5`. The shelf reads them
  through `data/shards.json`. GitHub Pages sends `Access-Control-Allow-Origin: *`,
  so the Vercel build can fetch the same map.
- `gamehosting/3kh0/` and `dist/` are git-ignored: the shelf repo carries the
  code, the shards carry the gigabytes.
- **Local development is unchanged** — on `localhost` the site uses the copy on
  disk, so nothing waits on a shard. Add `?shards=remote` to the URL to force the
  hosted copies and test the split before pushing.
- Rebuilding after a re-mirror:
  ```bash
  python scripts/mirror-3kh0.py     # refresh the folder on disk
  python scripts/split-shards.py    # re-balance and rewrite data/shards.json
  ```
  Then push each `dist/shard-N/` to its repo (each folder is its own repo root,
  remote `https://github.com/excusemisr/watermusic-games-N.git`). Pages is
  already on, so the new files go live on the next build.
- Order matters on a first setup: publish the five shard repos **before** the
  shelf, or the shelf will point at URLs that are still empty.

**FNAF runs on this site, file-by-file from a CDN**

- FNAF 1, 2, 3, 4, World, Sister Location, Pizzeria Simulator and UCN are the
  Clickteam games ported to HTML5 ([irv77/hd_fnaf](https://github.com/irv77/hd_fnaf)).
  They are **2.6 GB**, which this repo (and GitHub Pages' 1 GB site limit) cannot
  hold, so `fnaf.html` runs on our domain and starts the game itself: the tab
  stays on `…/fnaf.html?g=1`, the address bar never leaves the site, and the game
  document is written here so its saves belong to this origin.
- Files stream from `cdn.jsdelivr.net/gh/irv77/hd_fnaf@main` — a host the site
  already uses for covers — with `raw.githack.com` for Sister Location, whose
  19 resource chunks are 36 MB each and over jsDelivr's 20 MB per-file cap.
  `HD_FNAF` at the top of `app.js` maps cdn id → folder (and optional `host`);
  the cdn entries (38–41, 185, 190–192) keep their cards and just load there.
- If both hosts are blocked on a network, `fnaf.html` says so instead of hanging.
- FNAF 4: Halloween Edition (`428`) has no build in that repo, so it still points
  at the cdn.

**Bonus fix found while curating:** the manifest ships two games with `id: 1`
(Bowmasters and OvO), so they shared one catalog key — starring or opening one
hit the other. Duplicate keys are now suffixed (`cdn:1`, `cdn:1-2`).

**The "not hosted by me" warning**

- The accept button is **locked for 3 seconds** every time the notice opens: it
  counts down (`Let me play (3)` → `(2)` → `(1)`), shows a thin progress line and
  the click is ignored until it unlocks, so it can't be tapped straight past.
  "Go back" stays available the whole time.

**Games open in their own tab by default**

- Clicking a card launches the game's own page in a new tab, so the library
  stays where it is and nothing loads inside a frame. Every game type gets the
  same treatment — CDN titles open their real CDN page, local games and the
  soundboard open their own file.
- **Settings → Playback → Launch → "Open games in a new tab"** turns it off.
  Switching it off opens a warning first — *"Turning this off WILL break some
  games"* — and nothing is saved until you press **Turn it off anyway**. With it
  off, games play in the in-page viewer as before.
- Shared links (`?id=NN`, `?local=…`), browser back/forward and the loader's
  retry button always use the in-page viewer: they aren't a click on a card, so
  a popup would be blocked anyway.
- If the browser blocks the tab, the game opens in the page instead and a toast
  says so.

**Public proxy — `proxy.html`**

- `/proxy.html` is open again: no combination, no code, and it is linked from
  the sidebar, the top bar, the hero and the footer. It is the same hub the
  locked page serves — three live tunnel nodes (Opium, Vaultedd, Serum), a
  custom-link field, reload, fullscreen and "open in new tab".
- **Opium is the default tunnel and opens on its own on every visit.** The page
  no longer remembers the last node you picked; `?node=vaultedd` still forces
  one. A node that has not painted in 11 s is marked slow in the rail and the
  hub moves to the next one by itself, so a dead tunnel never leaves a blank
  frame. Only tunnels that answered are listed — Nexora returned 404 and
  Achroma 451 (blocked), so both left the rail on 11 December.
- Layout: a left rail of node tabs that show the letter **and the name**
  (mint on the active one), the link bar above the stage, and a floating pill at the bottom
  of the stage with the node name, the load time and a *next tunnel* button.
  Keys: `1`–`3` tunnels, `/` link, `R` reload, `F` fullscreen, `M` music.
- The Oscar Molloy / Louis Sinclair line now sits in the idle state of the
  stage. Edit it in the `#veil` block of `proxy.html`; the locked build reads
  `_vault/proxy-src.html`, so change both if the gate should say the same thing.

**Music panel — `music.js` + `music.css`**

- The dock has a **Music** button, and `M` opens the same view from the main
  page or the proxy hub. It is **full screen**, like the game viewer.
- It is our own radio player: twelve public stations played straight into an
  `<audio>` element. SomaFM (Groove Salad, Lush, Deep Space One, Fluid, Beat
  Blender, Indie Pop Rocks, Underground 80s), Nightride FM (Nightride), Radio
  France (FIP, FIP Jazz, FIP Groove) and Radio Paradise. No widget, no frame,
  no account, and nothing streams until play is pressed.
- Controls: play/pause, previous/next station, click a station card to switch,
  and a volume slider with mute. Media keys work through the Media Session API
  where the browser supports it.
- The last station, volume, mute and whether it was playing are saved in
  `localStorage` under `wm.radio.v1`. Closing the view pauses the stream; opening
  it again resumes that station.
- To change the list, edit `STATIONS` at the top of `music.js`: `name`, `genre`,
  `blurb`, the stream `url` (HTTPS) and a `tint` colour.
- The same view is used by `proxy.html` (the rail music button). Classes are
  prefixed `wmv-` so they cannot collide with either shell.

**The locked page**

- Nothing on the site links to it: no rail button, no top-bar button, no hero
  button, no settings panel, no footer or palette entry.
- **The code is needed twice.** On the main page the arrow-key combination opens
  the box and the code hands you one of the random addresses. That address shows
  nothing but a plain 404 — the same combination and the same code have to be
  entered again on it before it decrypts. A screenshot of the address bar, a
  photo of the screen or a URL someone read over your shoulder is therefore worth
  nothing on its own: it opens to a 404.
- The page itself is **not stored in plain text**. `_vault/build.js` encrypts
  `_vault/proxy-src.html` with a key derived from the passphrase (PBKDF2-SHA256,
  310k iterations, AES-256-GCM) and writes a shell: without the key it is a plain
  "404 — page could not be found", and the shell is what answers the URL.
  Reading the source, the repo or the dev console gives you ciphertext, and the
  folder name is not referenced anywhere in the site's HTML or JS.
- The page is published at a **pool of eight random addresses**, and every
  unlock sends you to a different one than last time, so the URL in the address
  bar is never the same twice in a row and there is nothing worth memorising.
  Every build throws the old pool away and makes a new one, which kills any URL
  that leaked.
- The key from the second unlock lives in `sessionStorage` for 6 hours, so a
  reload of that tab reopens the page, but the same URL in another tab, browser
  or profile is back to a 404.
- Three wrong codes in a row start a cooldown (30s, then 2m, then 10m); the
  counter lives in `localStorage`, so closing the tab does not reset it.

Rebuild after changing the page or the code:

```bash
node _vault/build.js "new passphrase"
```

`_vault/` is git-ignored, so the plain-text source is never published with the
site. Edit `_vault/proxy-src.html`, run the command, then commit `player.js` and
the address folders it printed — and delete the folders from the previous build
(the script removes the ones it recorded in `_vault/pool.json`, so a rebuild on
the same machine cleans up after itself). Change `POOL` in the script to publish
more or fewer addresses.

**Doki Doki Literature Club (id 883)**

- The card is in `data/zones.json` and `CATALOG_IDS`, with a local cover at
  `gamehosting/ddlc/cover.png`.
- The game is **hosted here**: `gamehosting/ddlc/` holds the Ren'Py web build
  (107 MB — `index.html`, `renpy.js`, `renpy.wasm`, `renpy.data`, `game.zip`,
  the service worker and icons). The card opens it in the page, no redirect.
  The unpacked `game/` folder from the port is not copied: the engine reads
  `game.zip`.
- `ZONES_CACHE_KEY` is now `wm.zones.v3` and the manifest is fetched with
  `?v=3`, so a browser with the old 855-entry copy picks up new games.

**Card fixes**

- A tile is a real **`<button>` covering the card** with the star as a sibling `button` on top, instead of an `article` with `role="button"` wrapping a `button`. The old markup nested interactive controls, which is invalid and unlabelled in screen readers — the star now reads "Star Gunspin", not "Star game". The focus ring moved to `.card:focus-within`.
- The corner **index badge** (`01`, `02`, …) is gone. It numbered whatever the current sort produced, so it usually matched nothing a visitor could see, and pinned cards hid it anyway.
- A cover that fails to load now shows the game's **initials** on the panel (the same fallback `recommended.html` already used) instead of a blank black tile. `gamehosting/demo/` also got the `photo.png` its manifest promised, so the grid no longer 404s on it.
- Rail tooltips are `aria-hidden`, so the dock no longer reads as "Games Library", "Starred Starred".

**Fixes carried in the concept**

- Theme preset swatches were collapsing to 2px wide (Chrome gives `<button>`
  `align-items:flex-start`); they now render.
- The locked page reads `wm.config.v5` (with `wm.config.v3` as a fallback), so
  theme, accent and font carry over from the main app.
- Its node dropdown used to draw **behind** the game iframe: the bar's
  `backdrop-filter` makes it a stacking context, so the menu couldn't escape it
  and the stage painted over it. The bar now carries its own `z-index`.

**Local games, the Trolling shelf, low-power mode**

- `gamehosting/games.json` takes a `file` field now, so a folder's page does not
  have to be called `index.html` — `{"folder": "freqgen", "file":
  "frequency-generator.html"}`. A malformed manifest silently drops **all** local
  games, which is why the frequency generator never reached search; the file is
  valid again and the entry is tagged `troll`.
- Categories come from `CATEGORY_RULES` in `app.js`. **Trolling** is first in the
  list (troll, cat mario, rage game, prank, syobon), and search matches a game's
  tags and author as well as its name.
- `TROLLING_KEYS` overrides that guess by key when a name gives nothing away:
  the soundboard (`cdn:179`), The Impossible Quiz (`cdn:507`), the frequency
  generator (`local:freqgen`) and the 3kh0 joke games (`3kh0:fake-virus`,
  `edgenotfound`, `tv-static`, `bigredbutton`, `gimme-the-airpod`,
  `game-inside`, `there-is-no-game`) all sit on the Trolling shelf.
- The skin is rounder now: pill search bar, chips and buttons, 14px cards with a
  3px hover lift. Those cost compositor frames, so `concept.js` sets
  `html[data-perf="lite"]` on ChromeOS, on anything reporting 4 or fewer cores or
  4 GB or less of memory, and when the OS asks for reduced motion. That sheet
  drops the backdrop blur, hover lifts, card entrance animation and the
  spotlight's image filter, and keeps the layout identical.

## How it is built

```
index.html       the shell (palette, recommended strip, viewer, settings)
recommended.html the recommended picks page + the JSON list that drives it
concept.css      the skin, loaded after app.css
concept.js       card entrance, featured carousel, ⌘K palette
app.js           catalog (CATALOG_IDS allowlist), recommended list reader,
                 viewer, caching, the 3s warning cooldown, window.wm hook
proxy.html       the public proxy hub (open, no gate)
fnaf.html        FNAF loader: runs on this domain, starts the game from a CDN
play.html        game loader: fetches a CDN game page and starts it in the tab
                 (the CDN serves those files as text/plain, so linking straight
                 at them shows source instead of the game)
player.js        the hidden combo + access-code gate (generated by _vault/build.js)
<random>/        eight random folders, each a decoy 404 that decrypts to the
                 hub when the right code was entered in this tab
downloads/       single-file tools (the frequency generator now lives in
                 gamehosting/freqgen)
```

`gamehosting/3kh0/` is the mirrored 3kh0 shelf (see above), one folder per slug;
`scripts/mirror-3kh0.py` refills it from their public repo.
`gamehosting/` holds your own games (`games.json` lists them) and
`soundboard/` is the bundled soundboard game with its 600MB of audio under
`soundboard/media/`.

The update log is the `#updateLog` panel in `index.html`; it opens once per
release and is keyed by `UPDATE_ID` in `app.js` (`wm.updates.seen`), so bump that
string when you add an entry.

## Soundboard (`soundboard/`)

1,801 entries collapse to **1,670 unique files** (the list had duplicates), rendered
a page at a time instead of all at once: 120 tiles per page, a few hundred nodes
instead of roughly 7,000, and about 2 ms per filter change. Search is debounced and multi-word (`vine boom`),
the All / Favorites / Recent chips keep their state in `localStorage`, playing a
sound with overlap off reuses one `<audio>` element, and tiles are real buttons so
Tab + Enter work. Right-click or long-press a tile for favorite, download and copy
name. A sound whose mp3 is not on the server marks itself as missing and says so
instead of failing silently. The TTS panel is the same behaviour with the new skin.

## If you want to fold the skin into `app.css`

Delete `concept.css` / `concept.js` and work the rules back into `app.css`, or
keep the layered approach — the layer is loaded last, so either works.

## Everything is hosted here now (25 November)

The manifest still comes from `gn-math`'s `zones.json` (a copy ships in
`data/zones.json`, so the shelf loads with every CDN blocked), but the pages it
points at are real files: the whole `github.com/gn-math/html` repo was cloned in
and lives in `gamehosting/gnmath/`, 948 single-file pages totalling about 78 MB.
`HTML_URL` is `ROOT + 'gamehosting/gnmath'`, so `{HTML_URL}/41-fix2.html`
resolves to a file on this server and the viewer puts that URL straight into the
iframe — there is no fetch, no `srcdoc`, no `play.html` hop and no other host in
the middle. `play.html?id=NN` still exists for old links: it looks the id up in
`data/zones.json` and redirects to the file.

Because the games now run on this site's own origin, they keep their own saves.
`needsRisk()` never fires for `type: 'hosted'` games with
`hostedBy: 'watermusic'`, since that notice was only ever about files someone
else hosts.

### Accounts

Settings → Account. An account is a named snapshot of `localStorage` (key
`wm.accounts.v1`, which is excluded from its own snapshots) — stars, settings and
every game save move together, and switching accounts swaps the snapshot in and
reloads. The account code is the snapshot as JSON, for moving one to another
computer by hand. XP and the play streak live in `wm.stats`, so they travel with
the snapshot too.

### 3kh0

`withKh0()` no longer swaps a games for 3kh0's build — every id in the manifest
has a local page now. The extras 3kh0 has and gn-math doesn't (the trolling shelf)
are still added from `data/3kh0.json`, but they are served from this site's
mirror and shard repos, never from `lite.3kh0.net`.

## Sign-in gate (25 November)

`#authGate` in `index.html` is a `.risk` card that `showAuthGate()` opens **on
every launch**, not just the first one. Accounts are username + password:

- Register takes a username and a password (4+ characters, usernames unique per
  device, case-insensitive). The password is stored as
  `sha256(salt + ':' + password)` with a random 12-byte salt; `crypto.subtle`
  where it exists, a djb2 fallback on `file://`.
- Log in takes the same two fields and checks the hash; a wrong password keeps
  the card open and says so.
- An already-signed-in browser gets a single **Continue as <name>** button
  instead of the forms. **Skip** at the bottom of the card closes it for that
  page load either way.
- Logging in reloads to apply that account's snapshot; a `wm.auth.signed` flag in
  `sessionStorage` lets that one reload through so the card does not pop back up
  a second later.
- Accounts created before passwords existed still carry a `pin`;
  `passwordMatches()` checks the old `sha256('wm:' + pin)` so they still open.

Settings → Account shows who is signed in (level, plays, streak), lists the
accounts on the device, can create another one (it adopts the current state) and
can log out. There is no account code; switching always needs the password.

## Interface (25 November)

`concept.css` is the whole interface; `app.css` supplies structure and fallbacks.
The layout is full-bleed on purpose — there is no `max-width` on `.shell`:

- **Command bar.** Fixed 66px glass bar, 16px from the edges: brand left, the
  search field centred at up to 700px (44px tall, 15px text), Random / Sort /
  Proxy / Find right. Layered glass: a diagonal white wash over
  `rgba(13,15,20,.58)`, a 1px inner highlight, 34px blur at 180% saturation.
- **Dock.** 66px wide, 22px icons in 52x48 targets, mint marker and mint fill on
  the active view, labels on hover. Becomes a bottom dock under 1024px.
- **Featured banner.** A full-width 340px glass panel: text on the left (46px
  display title, author, mint Play, Surprise me), artwork on the right with a
  gradient that fades it into the panel, dots and timer along the bottom.
- **Rails.** Recommended and Jump back in are full-width horizontal rails of
  196-248px cards with their own scrollbar, not a tiny sidebar.
- **Library.** `repeat(auto-fill, minmax(240px, 1fr))` — 7 columns at 2048
  (253px cards), 5 at 1440, 2 on a phone, 28/22px gutters. No card frames: 16:10
  art, 14.5px name, 10.5px mono metadata; hover lifts, zooms and tints the name.
- **Type scale.** 15px body, 14.5px card names, 13px filters and controls, 16px
  display section headings, 12.5px notes. Nothing under 10px except mono meta.
- **Glass** is limited to the bar, dock, featured panel, settings window, dialogs
  and palette; artwork stays flat. No neon, no glow, no star fields.

## Slop

`CATALOG_IDS` no longer lists 212 (a duplicate Cut the Rope), 543 Jelly Drift,
544 Plinko, 571 Layers Roll, 572 Lazy Jumper, 573 Man Runner 2048,
574 Pottery Master, 577 Steal Brainrot Online, 197 Elastic Man, 257 Google
Baseball or 515 PacMan (Horror). The comment above the list names them all; add
an id back to bring one back. The shelf went from 329 to 318 games.

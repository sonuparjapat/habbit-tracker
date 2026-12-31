# Ajay84sia Studio — games

Every game is a separate Expo app in this folder (`games/<name>/`), published as its own Play Store app with the package `com.ajay84sia.<name>`.
The master plan (roadmap, all game and app ideas, audience analysis): `studio-plan.html`, also kept as a claude.ai page.

**What is done and what is still open for every app: [`CHECKLIST.md`](CHECKLIST.md).** Before moving on to the next app, run `node games/scripts/check-app.mjs <name>`: it runs every automatic check and lists the boxes still open.

| # | Game | Folder | What it is |
|---|---|---|---|
| 1 | Sharbat Sort | `liquid-sort/` | Realistic look 2026-12-31 (real glasses with drinks, ice and straws, painted stalls and streets). Crazy pass 2026-12-28: mystery layers, locked + frozen glasses, move limits, Royal Feast every 10th level, speed rounds. |
| 2 | Gravity Room | `gravity-room/` | Realistic look 2026-12-31: glass marbles, wood, stone, ice, candy and steel rooms. Crazy pass 2026-12-28: gems, portals, crumbling tiles, turn limits, mirror and lights-out rooms, Big Room every 10th level. |
| 3 | Chor Sipahi | `chor-sipahi/` | Built and checked (realistic look 2026-12-31: painted players whose own faces show the mood, chits, carpets; 500+ tables with 8 kinds of special rounds and 4 bosses, every deal checked to be winnable, family mode). |
| 4 | Echo Loop | `echo-loop/` | Built and checked (600 rooms, every par proven by the exact solver, realistic look: a little time robot, see-through echoes, steel rooms; crazy pass: something new every early level (blinking gates, one-way arrows, warp portals, cracked floor, short loops, lights out), a boss room every 10th, daily room, share). |
| 5 | Glow Survivors | `glow-survivors/` | Built and checked (joystick survival roguelite: 600 nights in 50 worlds with 12 night events and 4 kinds of boss, hero glows, endless, daily, shop; realistic look 2026-12-30: lit monsters with faces, 8 painted grounds, floating island menu; browser play-tested). |
| 6 | Hill Rush | `hill-rush/` | Built and checked (hill-climb driving with real physics via planck.js: 8 places, 4 cars, upgrades, obstacles, 9 road events with a rival race, boost pads, missions, flips, fuel, daily drive; browser play-tested). |
| 7 | Lexicon Run | `lexicon-run/` | Built and checked (realistic look 2026-12-31: carved letter tiles, painted relics, guardians and library rooms; word roguelike: 12 floors, 17 relics, 6 guardians, shop, missions, perks, daily run; 125k-word offline dictionary; bot-tested difficulty; browser play-tested upright and sideways; crazy pass: a new twist on every floor from 2 (gold, bomb, frozen and coin tiles, a lucky letter, a clock on every word), a boss with two guardians on floor 12). |
| 8 | Alibi | `alibi/` | Built and checked (realistic look 2026-12-31: 30 painted suspects with the hats of their titles, eight painted places, six desks; logic mystery grid: 600 theft cases in 8 settings, daily case with streak, hints that explain the next step, auto-cross, turn button; every case proven to have one answer reachable by logic alone; browser play-tested upright and sideways; crazy pass: something new every early case (a witness who always lies, a ticking clock, blackout clues, one-shot accusations, no helpers, crowds), a boss case every 10th). |
| 9 | Quiltwork | `quiltwork/` | Built and checked (realistic look 2026-12-31: real fabrics with seams on linen in wooden hoops, a sewing shelf; block puzzle: 600 levels prebuilt and proven solvable by a solver, buttons to collect, crazy pass: something new every early level (scissors that snip a row and column, pinned patches, in-order trays, chunky pieces), a grand quilt every 10th level, spare pieces, shaped hoops, timed levels, endless with rescue, daily quilt; coached training quilt; browser play-tested upright and sideways). |
| 10 | Marblewood | `marblewood/` | Built and checked (realistic look 2026-12-31: real wooden boards, glass marbles, a cabin in the wood; tilt maze: 600 mazes each won by a test robot, holes, keys and doors, mud, loops, daily maze; crazy pass 2026-12-28: gems, ice, boost pads, big marble, upside-down and lights-out boards, Grand Maze every 10th level, something new on every level 3–18; tilt, joystick or buttons; coached first maze; browser play-tested upright and sideways). |
| 11 | Park Pro | `park-pro/` | Built and checked (top-down parking: 600 levels each parked by a robot driver with the real physics, crazy pass: something new every early level (bonus coins, night parking, mirror steering, not-a-scratch), rush-hour boss every 10th level, rows, reverse bays, side bays, parallel parking, planter lanes, garage pillars, vans and lorries, timed and Hard levels, daily lot; wheel, buttons, joystick or tilt; coached first level; browser play-tested upright and sideways). |
| 12 | Leapline | `leapline/` | Built and checked (side-view hurdle runner: 600 tracks in 8 places by day, dusk and night, each run by a test robot with three stars and every coin; hurdles, bars, tall crates, gaps, rolling barrels and carts, birds and flocks, swinging sandbags, springs and walls, plus hop-hop, jump-then-slide and triple-hop combos, with something new on almost every level from 2 to 16; hold for a higher jump, double jump, slide and dive; Hard levels, daily track with streak, endless with a record flag, locker with outfits and trails; two-thumb, buttons or swipe; coached first run; browser play-tested sideways). |
| 13 | Ruin Runner | `ruin-runner/` | Built and checked (three-lane runner seen from behind, in real perspective with 90-degree corners: 600 levels in 60 worlds of 10, eight places by day, dusk and night, a Stone Giant boss every tenth level; something new on every level from 2 to 17 with a live demo on its card; magnet, shield, wings; missions, 10 heroes, trails, daily path, endless with a record flag; swipe, tap or buttons; upright or sideways; a robot finishes every level and a year of dailies with three stars). |
| 14 | Snip | `snip/` | Built and checked (paper folding puzzle: a sheet is folded and punched, work out how it opens; 600 levels on eight tables, something new on every level from 2 to 17 with a live demo on its card; five kinds of question: tap the holes, pick the picture, punch it yourself, paper detective, from memory; an origami boss with a burning fuse every tenth level; daily papers, 60-second rush, free studio, 10 papers and 6 origami beasts to collect; upright or sideways; every puzzle is really folded and opened by the game, and the tests check that exactly one answer is right). |
| 15 | Life Lab | `life-lab/` | Built and checked (living-cell puzzle: plant seeds, press Grow, and the pattern must reach the golden nests on the last day; 600 levels, each solved by trying every planting, and fewer seeds are never enough; faces and buds show tomorrow; something new on every level from 2 to 17 with a live example on its card: rocks, acid, scalpel, crystals, sugar, ice, joined edges, red virus, exact picture, clock, sleeping cells; a virus boss every tenth level; album of 15 creatures, 8 families of cells, dish of the day with streak, free lab; microscope and hints; coached first dish; upright or sideways; browser play-tested). |

We work **one game at a time**: the next game starts only after `check-app.mjs` says READY for the current one. All games still need: an EAS build and Google Play's closed test (12 testers for 14 days).

---

## Definition of done (every game, every box)

### Gameplay and levels
- [ ] The core rule is fun in the first 10 seconds. Level 1 needs no reading.
- [ ] **A worked example, not just text:** the first play is coached. A coach box explains one step at a time, the thing to touch glows or a hand shows the move, and the player does every step themselves (wrong taps get a gentle "tap the glowing square"). It can be skipped, and replayed any time from Home and Settings ("How to play"). A text card alone is never enough: players reported they couldn't understand Alibi from one.
- [ ] **A real challenge from level 3 on.** Only levels 1–2 are easy (they're the tutorial). Every level after that is measurably harder than the last, proven in tests by average solution length per stage. Each level picks the hardest of several candidates.
- [ ] **Variety:** Hard levels on a schedule (for example every 5th), **timed levels** where the game type suits it, and a target (par, score or moves) for 3 stars.
- [ ] **Fair timers:** sized for an ordinary player: about 1.4 × par moves × 2.0–2.6 s, plus 20 s to read, rounded up. Tests check both bounds. The clock starts on the first tap and pauses in the background. **Each time's-up gives +25% time on the next try (up to double)**, so no level can block progress.
- [ ] Hundreds of levels or an endless mode. A new idea or twist is added every 10–20 levels, so the game lasts for weeks.
- [ ] Every generated level is **checked solvable** by code, with automated tests over at least the first 300 levels.
- [ ] Stars or a score per level, a level map, and a **daily challenge** generated from the date (no server).
- [ ] Undo, restart, and a hint where it fits. There's always a way out of "stuck".

### Feel
- [ ] **Realistic light, never flat shapes:** one light from the upper left, round shading on characters and objects, soft shadows on the ground, depth in the background. Copy `games/ruin-runner/src/components/light.ts` (balls, pipes, blocks, soft shadows, glows, haze) into a new game; `fitness/src/trainer/shape.ts` does the same for people. Still pictures (icon, cards, menu scenery) come from the game's own drawing code: `games/ruin-runner/scripts/make-art.mjs`. No blur in moving pictures (too slow on simple phones); a scene that stands still gets its own canvas.
- [ ] Animations on every important action: pick, move, success, win. Haptics on taps and wins.
- [ ] Original sound effects and music made by code (`scripts/make-sounds.mjs`). Music loops seamlessly and pauses when the app is in the background.
- [ ] Settings: music, sound, vibration, plus accessibility (for example symbols for colour-blind players).

### Edge cases
- [ ] The Android back button works on every screen (closes sheets, goes back, then leaves the app).
- [ ] Screen direction: the player turns the game with the phone-icon button (home, in play, Settings → Play sideways); the phone's own auto-rotate is ignored, so tilt controls never spin the screen. Games that need width (side-view driving) are sideways-only. Nothing overlaps upright or sideways (HUD, toasts, cards, notch), tilt is read in screen directions, and turning mid-game keeps the level. Small phones (360 px wide) and tablets both fit.
- [ ] Scenery: a themed backdrop (birds, trees, buildings, mountains, people…) that makes the game feel alive, never behind text or buttons, still with reduced motion and Smooth mode.
- [ ] App killed mid-level: progress isn't lost. Saves from older versions still load (fields merged with defaults).
- [ ] No internet: everything still works.
- [ ] Phone on silent: sounds respect it. Low-end phones: no level takes long to generate (measure the worst case).
- [ ] A crash shows a friendly recovery screen, never a white screen. The splash screen stays until the game is ready.
- [ ] Double taps and taps during animations can't break the game state.

### Privacy and permissions (Play)
- [ ] **No data collected** (unless the game is meant to, and that's declared). Android backup is off, so uninstalling clears everything.
- [ ] `app.json` → `blockedPermissions` covers microphone, foreground services, storage, overlay and AD_ID. Check the final permission list with `npx expo config --type prebuild`.
- [ ] Every audio or plugin option checked for hidden permissions (expo-audio adds a microphone permission unless told not to).
- [ ] **`node games/scripts/check-store.mjs` says OK for the app** (names, texts, pictures, permissions, Android level, live privacy page).
- [ ] A privacy page exists: one entry in `web/src/lib/games.js` → `/games/<slug>/privacy`.
- [ ] Screens never promise "no ads". They read `ADS_ENABLED` (see below), so text stays true either way.

### Store and quality
- [ ] Our own icon (all Android sizes plus monochrome) and splash. No Expo placeholders anywhere.
- [ ] 8 screenshots from the real game (1080×1920), a feature graphic (1024×500), and a 512 icon, in `store-assets/`.
- [ ] `PLAY_STORE.md` with the listing text and every Play Console answer. Every claim in the listing is true.
- [ ] Original name, checked against the Play Store. No copied game names, art, characters or levels.
- [ ] Typecheck, lint of the whole game folder (`npx eslint .`, scripts and tests too), `expo-doctor` 20/20, tests, Android export, and a full play-through in a phone-sized browser with no console errors.
- [ ] That play-through runs on a **development** build (`npx expo export -p web --dev`, or `npx expo start --web` for games that load Skia lazily). A production build deletes React's warnings, so it hid "Cannot update a component while rendering a different component" in Alibi, which then showed as a red error on the phone. Never save or call a store function inside a `setState(prev => …)` updater: React runs updaters while drawing.
- [ ] Skia games: the drawing code lives in a plain `world.ts` and `tests/world.test.mjs` draws every place/level with a **strict fake Skia** that fails on `undefined`, NaN or a missing paint or colour. Native Skia crashes the app on those ("Value is undefined, expected an Object") while the browser silently ignores them, so the browser test alone can't catch it. Pick colours from lists with a wrap-safe index (`-1 % 3` is `-1` in JavaScript).
- [ ] Accessibility labels on every button. Touch targets at least 44 px.
- [ ] `check-app.mjs` says READY: the boxes are ticked, the whole plan page is reread and the memory note is updated.

---

## Adding ads later (one planned change per game)
Ads will be the main income, so every game is built **ads-ready** from day one:
- The game has `src/ads.ts` with `ADS_ENABLED = false`. Screens read it instead of hard-coding "no ads".
- The privacy page reads `ads` from `web/src/lib/games.js`. The AdMob wording is already written.
- Store listings never promise "no ads". Google adds the "Contains ads" label itself.

When a game is ready for ads:
1. Create the AdMob app and ad units: rewarded ("watch to get a hint or extra glass") first, then a small banner on the level map. **Never** show ads during play or on the first launch.
2. `npx expo install react-native-google-mobile-ads`, add its config plugin with the AdMob app ID, and use **test ad IDs** while developing.
3. Show Google's consent form (UMP) on first launch where the law requires it, with a "Privacy choices" button in Settings.
4. Remove `com.google.android.gms.permission.AD_ID` from `blockedPermissions` in `app.json`.
5. Set `ADS_ENABLED = true`.
6. In `web/src/lib/games.js` set `ads: true` and update `updated`, then push the website **before** the release.
7. Play Console: Ads → **Yes**. Data safety → Device or other IDs: collected and shared, for advertising. Approximate location (from IP), if your ad setup uses it. Then release.

---

## Starting the next game
1. `npx create-expo-app@latest <name> --template blank-typescript` inside `games/`.
2. Copy the shared parts from the previous game: `src/store.ts` (saving), `src/sound.ts`, `src/ads.ts`, `src/components/ui.tsx`, `ErrorBoundary.tsx`, `Confetti.tsx`, `SettingsSheet.tsx`, `scripts/make-sounds.mjs`, and the `app.json` permission and plugin setup.
3. New engine in `src/engine/` with tests. Each game's look, name, sounds and icon are its own, never a reskin.

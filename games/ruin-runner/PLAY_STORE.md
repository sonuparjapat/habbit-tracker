# Ruin Runner: Play Console guide

Everything needed to publish **Ruin Runner** (`com.ajay84sia.ruinrunner`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/ruin-runner/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/ruin-runner` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check:
  - first open: tap FIRST RUN. The coach stops the hero before each new move and a big arrow shows the way: left, right, jump, slide, then two on your own. It ends with "YOU DID IT!"
  - **Swipe feel**: the move happens while the finger is still moving. Several swipes without lifting the finger work too
  - **Settings → Controls**: Swipe, Tap zones and Buttons all feel quick
  - **Speed**: the picture is smooth. On an older phone the game switches to a lighter view by itself after a few seconds; Smooth mode in Settings does it at once
  - levels 2–17: each one brings something new with a small live demo: broken floor (2), corners (3), wagons (4), coin magnet (5), boulders (6), the beast (7), wings (8), lights out (9), **the Stone Giant (10)**, sliding blocks (11), launch pads (12), the purple curse (13), train hopping (14), shield (15), crumbling floor (16), rush (17)
  - every 10 levels the place changes, and the last level of each place is a giant
  - turn button on the menu and in Pause: the game turns sideways and back. Phone auto-rotate alone must NOT turn it
  - missions: finish all three, the reward shows on the result card and three new ones appear
  - Heroes: buy one with coins; it runs in the game and on the menu
  - Daily path: finish it, the streak shows on the menu, Share opens the phone's share sheet
  - Endless: a flag stands at your best distance; the place changes every 300 m
  - lock the phone during a run, unlock: the game is paused and nothing moved
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Ruin Runner: Giant Chase` (24 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (74 / 80):**
```
Run, jump and slide through 600 levels. Turn corners and outrun the giant!
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Something woke up in the ruins, and it is faster than you think. Swipe to change lane, jump over broken floor, slide under stone beams, whip around corners and hop across the roofs of old trains!

🗿 GIANT BOSSES
Every tenth level a Stone Giant throws boulders at you. Leave the red circles, grab the glowing orbs and throw them back.

🏃 600 LEVELS, 60 WORLDS
Jungle ruins, rail yards, sand tombs, a frost palace, a lava forge, sky bridges, sunken halls and a neon city, by day, at dusk and at night. A test robot finishes every level with three stars before it ships, so each one is fair.

✨ SOMETHING NEW ALL THE TIME
Corners, ramps and trains, rolling boulders, sliding blocks, launch pads, crumbling floor, a beast on your heels, levels in the dark, and a purple curse that swaps left and right.

🧲 POWERS
Coin magnet, shield, and wings that carry you over everything.

🎯 MISSIONS AND HEROES
Three small goals at a time pay extra coins, even in runs you lose. Spend coins on ten heroes, and open trails with stars.

📅 DAILY PATH AND ENDLESS RUN
A new path every day with a streak to keep, and an endless run through all the worlds with a flag at your best distance.

🎮 PLAY YOUR WAY
Swipe, tap or buttons. Upright or sideways. A coach teaches you in one minute.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone.
```

**Graphics** (in `games/ruin-runner/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 1080×1920) | `screenshots/01-giant.png` … `08-stars.png` (upload in this order) |

**Store settings:** Category **Action** · Tags: running, action, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/ruin-runner/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Action**. Mild cartoon peril: a stone giant and a cartoon beast chase the hero, who only stumbles; no blood, no weapons, nobody is hurt. Answer the fear and violence questions honestly with that in mind. **No** to sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases |
| Target audience | **13–15, 16–17, 18+** |
| Data safety | "Does your app collect or share any of the required user data types?" → **No** |
| Account creation | **My app does not allow users to create an account** |
| Government apps · Financial features · Health · News | No / none |
| Health apps form | **Every app must fill this in.** Choose "My app doesn't provide any health features" |
| Trader status (for the whole account, once) | Play Console → Account details → About you. Declare it **before 1 February 2027**, or updates can be blocked. Read Google's own definition: earning money regularly, also with ads, usually makes you a **trader** (then your contact details are shown, and every app needs a terms link). A hobby without income is usually a non-trader. A false answer can remove all apps, so ask an adviser if you are unsure |

## 5. Release
1. **Internal testing:** upload the `.aab` (release name `1.0.0`), add yourself as a tester, install from the Play link, and play.
2. **Closed testing:** needed for **new personal developer accounts**, with **12+ testers opted in for 14 days**.
3. **Production:** apply for production access after the 14 days, then roll out 20% → 50% → 100%.

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline. No permissions are asked for.
- Original name, heroes, creatures, places, art, icon, sounds and music (all made by our own code). Three-lane running is a common game type; no names, characters, art or levels are copied. **Never mention other running games in the listing.**
- Every level, a year of daily paths and long endless runs are played by the test robot on every test run.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` → upload the new `.aab`.
- Change the level recipe in `src/engine/run.ts` → `node --no-warnings scripts/check-levels.mjs`, then `npm test`.
- **Adding ads** is a planned switch: follow `games/README.md` → "Adding ads later".

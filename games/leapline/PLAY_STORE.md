# Leapline: Play Console guide

Everything needed to publish **Leapline** (`com.ajay84sia.leapline`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/leapline/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/leapline` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check:
  - the game always opens **sideways**, in either direction. With auto-rotate on, turning the phone upright must NOT turn the game
  - first open: tap FIRST RUN. The coach stops the runner before each new thing and the right control glows: jump a hurdle, jump one on your own, slide under a bar, HOLD for tall crates, jump a gap, then a double jump over a wide gap. It ends with "YOU DID IT!"
  - **Jump feel**: a tap gives a short hop, holding gives a higher jump, a second tap in the air gives a double jump. Pressing a moment early or late must still work (the game remembers a press just before landing, and lets you jump just after running off an edge)
  - **Settings → Controls**: try Two thumbs (left half slides, right half jumps), Buttons (corner buttons) and Swipe (tap or swipe up to jump, swipe down to slide). All three must feel quick, with no missed taps when both thumbs press together
  - levels 2–16: each one brings something new and shows a card first: gaps (2), low bars (3), tall crates (4), hop-hop (5), rolling barrels (6), birds (7), jump-then-slide combos (8), wide gaps (9), swinging sandbags (11), springs (12), rolling carts (13), high birds (14), walls (15), the dive (16), then flocks (21) and triple hops (24). Level 10 and 20 are HARD. Every level should feel a little harder than the one before
  - get hit: the runner stumbles, the screen shakes, a heart goes. Lose all hearts: the fail card shows how far you got. Fail twice in a row: the next try gives an extra heart
  - Locker: at 15 stars the win card says "New outfit: Park jogger"; pick it in the Locker and the runner changes in the game and on the menu. Tap a locked outfit or trail to try it on
  - Daily track: finish it, the streak shows on the menu, Share opens the phone's share sheet
  - Endless: run until out of hearts. The run gets faster; on the next run a gold flag marks your best distance
  - lock the phone in the middle of a track, unlock: the game is paused and nothing moved
  - Settings: music, sound, vibration and Smooth mode each switch at once
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Leapline: Hurdle Run` (20 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (78 / 80):**
```
Jump hurdles, slide under bars, leap gaps! 600 runner tracks and a daily race.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Leapline is a fast side-view running game. Your runner never stops: tap to jump the hurdles, slide under the bars and leap the gaps. Time it right and keep your streak going!

🏃 600 TRACKS
Rooftops, park, stadium, forest, beach, canyon, snow and neon city, by day, at dusk and at night. Every track is run by our test robot before it ships, with three stars and every coin, so each one is fair. Every track is a little faster and busier than the one before, with a Hard track every tenth level.

🦘 EASY TO LEARN, HARD TO MASTER
Tap for a hop, hold for a higher jump, tap again in the air for a double jump, and slide under anything low. Something new arrives almost every level: rolling barrels and carts, birds and whole flocks, swinging sandbags to time, springs that throw you high, walls, a dive, and combos like hop-hop, jump-then-slide and the triple hop.

⭐ THREE STARS
Finish with no hits and nearly every coin for three stars. Near misses and long clean streaks are cheered on.

👟 YOUR LOCKER
Stars unlock new outfits (Park jogger, Ocean blue, Sunset, Stealth, Gold medal, Neon, Champion) and trails (sparks, leaves, stars, flames, rainbow).

📅 DAILY TRACK
A new track every day. Keep your streak and share your result.

♾️ ENDLESS RUN
How far can you go? The run speeds up, hearts appear now and then, and a gold flag marks your best.

🎮 PLAY YOUR WAY
Two thumbs (left side slides, right side jumps), big buttons, or swipes. Pick in Settings.

🎓 LEARN IN ONE MINUTE
The first run coaches you, one move at a time. You do every move yourself.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone. Upbeat music and a smooth mode for older phones.
```

**Graphics** (in `games/leapline/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, sideways 16:9, 1920×1080) | `screenshots/01-stadium.png` … `08-levels.png` (upload in this order) |

**Store settings:** Category **Action** · Tags: running, action, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/leapline/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Action**. Answer **No** to violence (the runner only stumbles and gets up), fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+**. "Could your store listing unintentionally appeal to children?" Answer honestly. The app has no ads and collects no data, so it also meets the strict children's rules if Google ever asks |
| Data safety | "Does your app collect or share any of the required user data types?" → **No**. That completes the form: "No data collected" |
| Account creation | **My app does not allow users to create an account** (so no deletion page is needed) |
| Government apps | No |
| Health apps form | **Every app must fill this in.** Choose "My app doesn't provide any health features" |
| Trader status (for the whole account, once) | Play Console → Account details → About you. Declare it **before 1 February 2027**, or updates can be blocked. Read Google's own definition: earning money regularly, also with ads, usually makes you a **trader** (then your contact details are shown, and every app needs a terms link). A hobby without income is usually a non-trader. A false answer can remove all apps, so ask an adviser if you are unsure |
| Financial features | My app doesn't provide any financial features |
| News app | No |

## 5. Release
1. **Internal testing:** upload the `.aab` (release name `1.0.0`), add yourself as a tester, install from the Play link, and play.
2. **Closed testing:** needed for **new personal developer accounts**, with **12+ testers opted in for 14 days**. Add the same `.aab` from the library, send the opt-in link and keep them installed.
3. **Production:** apply for production access after the 14 days, then roll out 20% → 50% → 100%.

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline.
- No permissions are asked for. Microphone, storage, foreground-service, screen-overlay and ad-ID permissions are blocked in `app.json`.
- Original name, runner, art, icon, sounds and music (made by `scripts/make-sounds.mjs` and `scripts/make-art.mjs`). Side-view hurdle runners are a common, generic game type; no names, characters, art or levels are copied from another game.
- Every one of the 600 tracks is run by the test robot on every build (three stars, every coin, and still clear when presses are a little early or late). Difficulty rises and Hard levels are harder.
- Crash-safe screen, progress saved after every track, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- Change the track recipe in `src/engine/run.ts` → `npm test` (the robot runs all 600 tracks again).
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

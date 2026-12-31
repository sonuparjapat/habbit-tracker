# Sharbat Sort: Play Console guide

Everything needed to publish **Sharbat Sort** (`com.ajay84sia.sharbatsort`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/sharbat-sort/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/liquid-sort` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and play about 10 levels, the daily puzzle and settings. Look at the new pictures too: the glasses, coloured drinks, ice, locks and lemon slices must look real and every flavour must be easy to tell apart on all five stalls, pouring must be smooth. Play levels 3–10: each brings a NEW card (mystery, lock, ice, timer, move limit, Royal Feast); check that a locked glass opens when its flavour is served and the ice count goes down with each move. Finish a level and check the win card shows your stars and the next stall unlock; open **My stall** and switch glass and theme (the menu and levels must change with it). Tap the phone-icon button to turn the game sideways and back, in the menu and in the middle of a level: everything must fit and nothing may restart. With auto-rotate on, tilting the phone must NOT turn the screen.
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Sharbat Sort: Color Puzzle` (26 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (76 / 80):**
```
Pour colourful sharbats until every glass holds one flavour. Free & offline.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Sharbat Sort is a colourful pouring puzzle set at a sharbat stall, and it never stays the same for long.

Tap a glass to pick it up, then tap another glass to pour. You can pour onto the same flavour or into an empty glass. Fill every glass with a single flavour to serve the level.

❓ SOMETHING NEW AT EVERY STEP
Mystery layers hide what's under the top of each glass. Locked glasses only open once you serve the flavour on their padlock. Frozen glasses thaw as you play. Move-limit levels make every pour count.

👑 ROYAL FEASTS AND ⚡ SPEED ROUNDS
Every 10th level is a Royal Feast: more flavours, hidden layers, a lock and ice, all at once. Speed rounds give you a small board and a short clock. Serve glasses back to back for combos!

🍹 TOUGHER EVERY LEVEL
500+ levels that keep getting harder, and they never run out: more flavours, trickier mixes and more twists stacked together, up to twelve flavours of rose, mango, mint, kala khatta, lime, blueberry and more. Every level is checked to be solvable with its twists.

⏱ HARD AND TIMED LEVELS
Hard levels add an extra flavour. Timed levels give you a countdown: plan fast, pour faster.

⭐ HIT PAR FOR THREE STARS
Every level has a par. Finish in that many moves, without hints or the extra glass, for a perfect three stars. Stuck? Undo, ask for a hint, or add one extra glass.

🏪 BUILD YOUR OWN STALL
Every star you earn counts. Unlock new glasses (jar, tumbler, crystal, golden) and new stall themes, from a sunny bazaar to a beach shack and a rose palace.

📅 DAILY SHARBAT
A fresh puzzle every day. Keep your streak going.

🎨 MADE FOR EVERYONE
Optional symbols on every flavour help colour-blind players.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Play on the metro, on a flight, anywhere. Your progress stays on your phone.

Calm music, satisfying pours and gentle vibration, and you can switch any of them off.
```

**Graphics** (in `games/liquid-sort/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-levels.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: puzzle, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/sharbat-sort/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle / Casual**. Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Expected rating: Everyone / 3+ |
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

> An **organisation** developer account (registered business with a D-U-N-S number) skips the 12-tester / 14-day rule. On a personal account there is no shortcut.

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline.
- No microphone, location, storage, foreground-service or ad-ID permissions (all blocked in `app.json`).
- Original name, theme, art, icon, sounds and music (sounds made by `scripts/make-sounds.mjs`).
- Every level is checked solvable by the solver (first 500 verified by the automated tests on every build). Crash-safe screen, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". The in-app text, the privacy page and the store listing already work either way. Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

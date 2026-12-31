# Alibi: Play Console guide

Everything needed to publish **Alibi** (`com.ajay84sia.alibi`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/alibi/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/alibi` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check: Look at the new pictures too: the suspects’ faces must be easy to tell apart in the small grid, the photo of the place beside the grid and the desks must look real, and the solved card shows the thief behind bars.
  - solve cases 1–3; on case 3 make a wrong accusation and use a hint (stars drop, hint explains a step)
  - cases 3–20: something new on every case, each with a NEW card the first time: a liar (3, 🤥 clues mean the opposite; a hint on one says what is really true), a clock (4, run it out → "Time is up", Try again gives 25% more time), blackout (5, tap a clue to read it, tap again to cross it off), one shot (6, a wrong accusation loses the case), a crowd of 4 (7), no automatic crosses (9), two lies (13) and a 👑 boss case at 10 and 20; the case list shows twist icons, also on locked cases
  - leave a case half-done, open a different case, close the app, reopen → both cases still have their marks
  - the daily case: solve it, it shows "Solved today" with the streak; Share opens the phone's share sheet
  - Office: after 12 stars the solved card says "New desk unlocked"; pick it in the Office and the background and grid paper change everywhere; tap a locked pen to preview it
  - a 5-suspect case (case 81+ Hard or 201+): every square easy to tap, upright and sideways
  - tap the phone-icon button to turn the game sideways and back, on the menu, in a case and in the case files: nothing may overlap and the marks stay. With auto-rotate on, tilting the phone must NOT turn the screen
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Alibi: Logic Mystery Puzzles` (28 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (73 / 80):**
```
Solve logic mysteries: who took it, where, and with what? 600 cases, free.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Alibi is a logic mystery game. Something precious has vanished, and everyone has a story. Read the clues, fill in the clue grid and name the thief.

🔍 WHO, WHERE AND WITH WHAT?
Every suspect was in a different room and carried a different item. One of them is the thief. Every clue is true, unless it comes from the liar: work out where everyone was, what they had, and who took it.

✓ ✕ THE CLUE GRID
Tap to mark ✕ (no) and ✓ (yes). Combine facts across the grid to rule people out, and cross off clues as you use them.

🧠 PURE LOGIC, NEVER A GUESS
Every case has exactly one answer, and every case can be solved by logic alone. Our solver checks every single one.

🤥 SOMETHING NEW IN EVERY CASE
A witness who always lies (flip their words!), a ticking clock, a blackout where you can read only one clue at a time, one-shot accusations, no automatic crosses and crowded cases with extra suspects. Every 10th case is a boss case with several twists at once.

💡 HINTS THAT TEACH
Stuck? A hint shows the next logical step and the clue it comes from, or points out a wrong mark.

🗂️ 600 CASES IN 8 PLACES
A grand hotel, a museum, a night train, an ocean liner, a castle, a film studio, an observatory and a carnival. Cases grow from 3 suspects to 5, with a Hard case every fifth.

⭐ STARS AND RANKS
Solve with no hints and no wrong accusation for three stars. Climb from Rookie to Chief Inspector.

🕵️ YOUR OFFICE
Stars unlock new desks (Oak study, Rainy night, Green lamp, Noir, Royal court) and pens that change how your marks look.

📅 DAILY CASE
A new mystery every day, the same for everyone, with a tougher one on Sundays. Keep your streak and share your time.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone. Play upright or sideways with one tap.
```

**Graphics** (in `games/alibi/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-office.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: logic, puzzle, mystery, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/alibi/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle**. The cases are thefts (no violence, no weapons). Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+**. "Could your store listing unintentionally appeal to children?" Answer honestly. The app has no ads and collects no data, so it also meets the strict children's rules if Google ever asks |
| Data safety | "Does your app collect or share any of the required user data types?" → **No**. That completes the form: "No data collected". (Share sends only the text the player chooses to share, through the phone's own share sheet.) |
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
- Original name, cases, art, icon, sounds and music (sounds made by `scripts/make-sounds.mjs`). Thefts only, so it suits every age.
- Every case is checked by the tests on every build: all clues true, solvable by logic alone, exactly one answer (brute force), no filler clues, difficulty rising.
- Crash-safe screen, progress saved after every mark, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- Add a place or names → `src/engine/data.ts` → `npm test` (the tests re-check every case).
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". The in-app text, the privacy page and the store listing already work either way. Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

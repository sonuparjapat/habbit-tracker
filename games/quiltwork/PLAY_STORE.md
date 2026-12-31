# Quiltwork: Play Console guide

Everything needed to publish **Quiltwork** (`com.ajay84sia.quiltwork`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/quiltwork/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/quiltwork` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check: Look at the new pictures too: every fabric must look like real cloth and be easy to tell apart in all six sets, the seams, pins, scissors and buttons must be clear, and dragging must be smooth.
  - first open: level 1 offers "Show me how": the training quilt glows the piece and the spot, a wrong drop gets a gentle note, and it ends with "Training complete!"
  - drag pieces smoothly: the piece floats above your finger, the drop spot shows, lines about to be stitched light up
  - something new on every early level, each with its own card the first time: clear the hoop (3), a spare piece (4), ✂️ scissors (5: drop on any square, the row and column light up and get snipped, "Snip!"), shaped hoop (6), 📌 pins (7: the first stitch pops the pin, the patch stays), timed (8), ➡️ in order (9: only the first piece lifts, others say "use the first piece"), 👑 grand quilt (10, ribbon says GRAND QUILT DONE!), chunky pieces (16). Double and triple stitches cheer
  - Undo, Restart and Hint all work, also on scissors, pin and in-order levels; let a timed level run out once (the retry has 25% more time)
  - the level list shows 👑 ✂️ 📌 ➡️ icons, also on locked levels
  - a Hard level after 20 (25, 35, 45…): scissors and pins together, up to 8 pieces in the tray
  - leave a level half-done, close the app, reopen → the level continues where you left it
  - Sewing basket: at 15 stars the win card says "New hoop unlocked: Birch"; pick it in the Basket and the hoop changes everywhere; tap a locked fabric set to preview it
  - Endless: play until stuck, use Rescue once, start a new quilt; the best score stays
  - Daily quilt: finish it, the streak shows, Share opens the phone's share sheet
  - tap the phone-icon button to turn the game sideways and back, on the menu, in a level and in the level list: nothing may overlap and the board stays. With auto-rotate on, tilting the phone must NOT turn the screen
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Quiltwork: Block Puzzle` (23 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (76 / 80):**
```
Fit fabric pieces in the hoop, stitch rows away. 600 cosy block puzzle levels
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Quiltwork is a cosy block puzzle. Drag fabric pieces into a wooden quilting hoop. Fill a row or a column and it gets stitched away, freeing the space for more.

🧵 600 HAND-CHECKED LEVELS
Each level gives you a half-sewn quilt and a set of pieces. Collect every button, or clear the whole hoop. Every level is proven solvable by our solver, and the challenge rises steadily: more pieces, trickier boards, a Hard level every fifth.

🪡 SOMETHING NEW ON EVERY LEVEL
Golden scissors that snip a whole row and column at once. Pinned patches that survive the first stitch. Conveyor trays where pieces must go in order. Chunky pieces, shaped hoops, decoy pieces, timed levels with a fair clock, and hoops you must clear completely.

👑 GRAND QUILTS
Every 10th level is a grand quilt: more pieces, more lines, scissors and pins all at once.

⭐ ENDLESS MODE
Three pieces at a time, as long as you can last. Stitch several lines at once and keep clearing in a row for big combos. Once per game, a rescue saves a stuck board.

🧺 YOUR SEWING BASKET
Stars unlock new fabric sets (Pastel, Autumn, Ocean, Jewel, Candy) and wooden hoops (Birch, Cherry, Sage linen, Ebony, Rose gold).

📅 DAILY QUILT
The same board and pieces for everyone, every day. Keep your streak and share your score.

💡 HINTS AND UNDO
Stuck? A hint shows where a piece goes. Undo any move. Finish with no hints for three stars.

🎓 LEARN IN ONE MINUTE
A guided first quilt shows you exactly what to do, one step at a time.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone. Cosy music, play upright or sideways with one tap.
```

**Graphics** (in `games/quiltwork/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-levels.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: block puzzle, puzzle, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/quiltwork/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle**. Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Expected rating: Everyone / 3+ |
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

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline.
- No microphone, location, storage, foreground-service or ad-ID permissions (all blocked in `app.json`).
- Original name, art, icon, sounds and music (sounds made by `scripts/make-sounds.mjs`). Block puzzles are a common game type; nothing is copied from another game. Chapter names are traditional quilt-block names, centuries old.
- Every level is checked by the tests on every build: the stored answer solves it, no line starts full, difficulty rises, hard levels are harder.
- Crash-safe screen, progress saved after every move, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- Change the level recipe in `src/engine/quilt.ts` → `npm run levels` (rebuilds `src/engine/levels.ts`, takes a few minutes) → `npm test`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

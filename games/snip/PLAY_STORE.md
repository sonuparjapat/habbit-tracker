# Snip: Play Console guide

Everything needed to publish **Snip** (`com.ajay84sia.snip`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/snip/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/snip` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check:
  - first open: tap FIRST PAPER. The first paper glows where the holes go, the second and third are on your own. It ends with "YOU DID IT!"
  - **Look**: the paper folds, gets punched and opens smoothly, with a small crackle and a tap in the hand
  - levels 2–17: each one brings something new with a live demo on its card: pick the picture (2), two folds (3), two punches (4), you hold the punch (5), strips (6), shape punches (7), corner folds (8), the paper turns (9), **boss: the crane (10)**, shapes that flip (11), from memory (12), punch-fold-punch (13), paper detective (14), against the fuse (15), bigger paper (16), three folds (17)
  - tapping squares is easy with a thumb, also on the 6×6 paper from level 16
  - Peek opens one fold for a moment and the level then gives two stars at most
  - fail a boss on purpose: the next try has a slower fuse, and after two fails one more heart
  - Rush: 60 seconds, a right answer adds 8, a wrong one takes 6
  - Studio: fold with the arrows, tap to punch, Unfold
  - Collection: choose another paper; it is used in the levels and on the menu
  - Daily papers: finish them, the streak shows on the menu, Share opens the phone's share sheet
  - turn button on the menu and in Pause: the game turns sideways and back. Phone auto-rotate alone must NOT turn it
  - lock the phone during a boss, unlock: the game is paused and the fuse has not moved
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Snip: Paper Fold Puzzle` (23 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (79 / 80):**
```
Fold paper, punch a hole, and guess how it opens. 600 levels to bend your mind.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
A sheet of paper is folded. Then it gets punched. How will it look when it opens? Work it out in your head, tap your answer, and watch the paper unfold!

📄 SIMPLE TO START, HARD TO PUT DOWN
Level one takes a minute to learn. Then come double folds, strips, corner folds, paper that turns around, and hearts and arrows that flip over with every fold.

✂️ FIVE WAYS TO PLAY WITH PAPER
Tap the holes. Pick the right picture. Punch the folded paper yourself to make a pattern. Find out which folding made a paper. Or keep every step in your memory.

🐉 ORIGAMI BOSSES
Every tenth level a living origami beast waits: five papers against a burning fuse. Tame the crane, the fox, the whale, the butterfly, the frog and the dragon.

🧩 600 LEVELS
Each puzzle is folded and opened by the game itself, so there is always exactly one right answer.

⏱️ RUSH AND DAILY PAPERS
How many papers can you solve before the minute is over? And five new papers every day, with a streak to keep.

🎨 COLLECTION AND STUDIO
Open ten paper designs with your stars. In the studio there are no rules: fold it, punch it, and see what you made.

❤️ FAIR TO EVERYONE
Peek if you are stuck. After a failed try the fuse burns more slowly, and you get more hearts.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Upright or sideways. Your progress stays on your phone.
```

**Graphics** (in `games/snip/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 1080×1920) | `screenshots/01-fold.png` … `08-home.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: puzzle, brain, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/snip/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle**. Paper folding puzzles with friendly paper animals; no violence. **No** to sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases |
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
- Original name, art, animals, icon, sounds and music (all made by our own code). Folding and punching paper is a classic thinking exercise; no puzzles, names or art of other apps are used. **Never mention other games in the listing.**
- Every level, a year of daily papers and long rushes are folded, opened and checked for exactly one right answer on every test run.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` → upload the new `.aab`.
- Change the level recipe in `src/engine/levels.ts` → `npm test`.
- **Adding ads** is a planned switch: follow `games/README.md` → "Adding ads later".

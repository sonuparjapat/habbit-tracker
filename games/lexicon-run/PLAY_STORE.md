# Lexicon Run: Play Console guide

Everything needed to publish **Lexicon Run** (`com.ajay84sia.lexiconrun`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/lexicon-run/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/lexicon-run` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check: Look at the new pictures too: the letter tiles, gold, bomb, coin and frozen tiles, relics and guardians must look real and the letters must be easy to read in all six sets.
  - a full run: spell words, swap, use a hint, buy relics in the shop, sell one, reach a guardian floor (3, 6, 9, 12)
  - floors 2–12: each has something new, with a NEW card the first time: gold tile ×2 (2), guardian (3), bomb with a fuse (4: use it for ×2, or leave it for 3 words → "BOOM!" and points are lost), frozen tiles (5: they melt after your next word), gold + guardian (6), lucky letter ×2 (7), a 35-second clock on every word (8: let it run out → one play is lost), bomb + guardian (9), jackpot with coin tiles (10), ice + bomb (11), 👑 boss with two guardians (12). Bombs and frozen tiles can't be swapped; the shop says what the next floor brings
  - leave in the middle of a floor and in the shop, close the app, reopen → **Continue** must bring back the same tiles
  - the daily run: play it once, it must say "Daily done" until tomorrow; Share opens the phone's share sheet
  - tap the phone-icon button to turn the game sideways and back, on the menu, in a floor and in the shop: everything must fit and nothing may restart. With auto-rotate on, tilting the phone must NOT turn the screen
  - Library: play words and climb floors, then pick a new tile set and room; the tiles and the background must change everywhere. The end-of-run card shows "New in your library" when something opens
  - the first word check after opening the app is instant (the word list is unpacked in the background)
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Lexicon Run: Word Roguelike` (27 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (77 / 80):**
```
Spell words, collect relics and climb the library. A word game with a twist.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Lexicon Run is a word game with a roguelike twist. Spell words from your letter tiles, hit the target score and climb the floors of an ancient library.

🔤 SPELL TO SCORE
Tap tiles to make a word of 3 or more letters. Every letter has points, and longer words multiply them: 5 letters double, 7 letters triple, 10 letters ×6. Rare letters like J, Q, X and Z are worth the most.

🎯 HIT THE TARGET
Every floor has a target and only a few plays. Swap tiles you can't use, or ask for a hint when you're stuck. Finish early to earn bonus coins.

🛒 RELICS THAT BEND THE RULES
Spend coins between floors on relics: vowels that score extra, 3-letter words worth triple, plurals with a bonus and many more. Mix them into a new combo every run. 17 relics to discover.

🗝️ BEAT THE GUARDIANS
Every third floor has a guardian with a twist: vowels worth nothing, no letter E, no swaps… Clear 12 floors to win, then keep climbing for a record.

💣 A NEW TWIST ON EVERY FLOOR
Gold tiles that double your word. Bombs to defuse before the fuse burns down. Frozen tiles, lucky letters, jackpots and a ticking clock. On floor 12 a boss brings two guardians at once.

⭐ MISSIONS, PERKS AND UNLOCKS
Missions earn stars for permanent perks. New relics unlock as you play.

📚 YOUR OWN LIBRARY
Play words to unlock tile sets (Marble, Jade, Ruby, Midnight, Gold leaf) and climb higher to open new reading rooms.

📅 DAILY RUN
The same tiles for everyone each day. One try, keep your streak going and share your score.

📶 PLAY ANYWHERE
125,000 English words built in. No internet needed and no sign-up. Your progress stays on your phone.

Soft library music, satisfying sounds and gentle vibration, and you can switch any of them off. Play upright or sideways with one tap.
```

**Graphics** (in `games/lexicon-run/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-library.png` (upload in this order) |

**Store settings:** Category **Word** · Tags: word, puzzle, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/lexicon-run/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle / Word**. Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Coins and relics are earned in play only and cannot be bought. Expected rating: Everyone / 3+ |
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
- Original name, theme, art, icon, sounds and music (sounds made by `scripts/make-sounds.mjs`).
- The word list is **ENABLE** (public domain), cut to 3–10 letter words with slurs and obscene words removed by `scripts/make-words.mjs`, so the game never accepts, suggests or shows them.
- No real-money items: coins, relics, stars and perks are earned only by playing.
- Crash-safe screen, the run is saved after every move, no placeholder content. Difficulty is bot-tested (`tests/bot.mjs`).
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- Change the word list → edit `scripts/make-words.mjs` → `npm run words` → `npm test`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". The in-app text, the privacy page and the store listing already work either way. Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

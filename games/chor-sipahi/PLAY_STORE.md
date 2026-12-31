# Chor Sipahi: Play Console guide

Everything needed to publish **Chor Sipahi** (`com.ajay84sia.chorsipahi`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/chor-sipahi/privacy`
- [ ] Play Console → **Settings → Developer account**: the **Developer name** is `Ajay84sia Studio` (already set if the other games are up)
- [ ] Link the game to Expo (one time): `cd games/chor-sipahi` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and play tables 1 to 9 (each brings a new special round with a NEW card: double, parrot, heist, mask, two faces, upside-down, wind, lights out; table 6 and 9 are timed), 10 (hard, with the first boss), the daily table, a Family game (4 rounds) and settings. Finish a table and check the result card (podium, stars, next royal-court unlock); open **Royal court** and switch chit design and table cloth (the table and the home chits must change with it). Tap the phone-icon button to turn the game sideways and back, in the menu and in the middle of a level: everything must fit and nothing may restart. With auto-rotate on, tilting the phone must NOT turn the screen. Look at the new pictures too: every player is a painted character whose own face shows the mood (calm, nervous, smug, innocent); the faces must be easy to tell apart, the two-face and mask rounds must be clear, and the game must run smoothly.
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Chor Sipahi: Raja Mantri Game` (29 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (78 / 80):**
```
The Raja Mantri Chor Sipahi family game: play the computer or friends. Offline.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here.

**Full description:**
```
Chor Sipahi is the chit game every Indian family knows, now on your phone.

Four players draw secret chits: Raja (1000 points), Mantri (800), Sipahi (500) and Chor (0). The Raja announces himself and orders: "Mantri, find the Chor!" The Mantri must pick the Chor out of the other two. Guess right and the Mantri keeps 800 points. Guess wrong and the Chor steals them!

🎭 PLAY THE COMPUTER
You against three clever players. When you are the Chor, pick a face to look innocent. When you are the Mantri, read the faces: nervous? smug? Bears, tigers, foxes and owls show it right on their own face. Every player has its own tell, and they learn your habits too, so stay unpredictable. A detective notebook remembers every face for you.

🏆 500+ TABLES, TOUGHER EVERY TIME
Every table is a match of several rounds. Finish in the top two to clear it, first place for two stars, and beat the target score for three. The players get sharper and harder to read as you climb, and the tables never run out.

🦜 SPECIAL ROUNDS
A parrot shouts who the thief is (but sometimes it lies!). A guest hides behind a mask. The candle goes out and you must remember every face. The wind swaps your chit. Big heists, double rounds, upside-down prizes: a new surprise on every early table, and wild mixes later.

👸 BOSS TABLES
Every tenth table a boss sits down with a head start: the Mask Queen, Stone Face, the Candle Thief and the Parrot Baron. Finish above them to move on.

⏱ HARD AND TIMED TABLES
Hard tables bring smarter players and more rounds. Timed tables give you a fair countdown when you must accuse.

👨‍👩‍👧‍👦 FAMILY GAME NIGHT
Four real people, one phone. The phone secretly deals the chits (pass it round, peek, hide), announces the Raja and the Mantri, and keeps the score while you bluff and question each other out loud.

🏰 BUILD YOUR ROYAL COURT
Every star counts. Unlock new chit designs (royal blue, emerald, peacock, gold leaf, midnight) and table cloths, from a palace carpet to a moonlit terrace.

📅 DAILY TABLE
A fresh table every day. Keep your streak going.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone.

Light music, chit-flip sounds and gentle vibration, and you can switch any of them off.
```

**Graphics** (in `games/chor-sipahi/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-family.png` (upload in this order) |

**Store settings:** Category **Card** (or **Puzzle** if Card is not offered for your account) · Tags: card game, family, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/chor-sipahi/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Card / Casual**. Answer **No** to violence, fear, sexuality, language, drugs, **gambling** (no betting and no real or play money: only points), user interaction, sharing location and digital purchases. The "Chor" (thief) is a cartoon chit, nothing is stolen but game points. Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+**. The app has no ads and collects no data |
| Data safety | "Does your app collect or share any of the required user data types?" → **No**. Player names typed for the Family game stay on the phone and are never sent anywhere, so the answer stays "No data collected" |
| Account creation | **My app does not allow users to create an account** |
| Government apps | No |
| Health apps form | **Every app must fill this in.** Choose "My app doesn't provide any health features" |
| Trader status (for the whole account, once) | Play Console → Account details → About you. Declare it **before 1 February 2027**, or updates can be blocked. Read Google's own definition: earning money regularly, also with ads, usually makes you a **trader** (then your contact details are shown, and every app needs a terms link). A hobby without income is usually a non-trader. A false answer can remove all apps, so ask an adviser if you are unsure |
| Financial features | My app doesn't provide any financial features |
| News app | No |

## 5. Release
1. **Internal testing:** upload the `.aab` (release name `1.0.0`), add yourself as a tester, install from the Play link, and play.
2. **Closed testing:** needed for **every new app on a personal developer account**, with **12+ testers opted in for 14 days**. Reuse your tester email list from the other games.
3. **Production:** apply for production access after the 14 days, then roll out 20% → 50% → 100%.

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline.
- No microphone, location, storage, foreground-service or ad-ID permissions (all blocked in `app.json`).
- Not gambling: points only, nothing is wagered, nothing can be bought or won.
- Original name usage: "Chor Sipahi" is a traditional folk game name, and all art, icon, sounds and music are our own (sounds made by `scripts/make-sounds.mjs`).
- Fair deals (you get each role equally often), repeatable tables, 500 tables verified by automated tests. Crash-safe screen, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` → upload the new `.aab`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later".

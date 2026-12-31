# Gravity Room: Play Console guide

Everything needed to publish **Gravity Room** (`com.ajay84sia.gravityroom`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/gravity-room/privacy`
- [ ] Play Console → **Settings → Developer account**: the **Developer name** is `Ajay84sia Studio` (already set if Sharbat Sort is up)
- [ ] Link the game to Expo (one time): `cd games/gravity-room` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and try all three controls (Settings → Controls; tilt only works on a real phone), play levels 3–13: each shows a NEW card (gems, spikes, portals, timer, crumbling tiles, crates, turn limit, Big Room, mirror, lights out); check the marble jumps through portals, crumbled tiles turn to stone and the mirror swaps the buttons, the daily room and settings. Finish a level and check the win card shows the next marble-jar unlock; open **Marble jar** and switch marble and room (the home room, the levels and the sky must change with it). Tap the phone-icon button to turn the game sideways and back, in the menu and in the middle of a level: everything must fit and nothing may restart. With auto-rotate on, tilting the phone must NOT turn the screen. Look at the new pictures too: walls, spikes, gems, portals, crates and the glass marbles must be easy to tell apart in all five rooms, and the room must turn smoothly.
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Gravity Room: Marble Puzzle` (27 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (73 / 80):**
```
Turn the whole room and let gravity roll the marble home. Free & offline.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Gravity Room is a brain-teasing puzzle where you don't move the marble. You turn the whole room.

Tap Turn left or Turn right and the room spins a quarter turn. Gravity always pulls down, so the marble and any wooden crates roll until something stops them. Guide the marble into the hole to clear the room.

💎 NEW SURPRISES ALL THE TIME
Collect every gem before the hole opens. Dive through portals and come out the other side still rolling. Cross crumbling tiles that turn to stone behind you. Survive mirror rooms where the buttons swap, and lights-out rooms where you only see close to the marble.

👑 BIG ROOMS
Every 10th level is a Big Room: a larger room with gems, portals and crumbling tiles all at once.

🧠 TOUGHER EVERY LEVEL
500+ levels that keep getting harder, and they never run out: bigger rooms, longer routes, sharp spikes, heavy crates and more twists stacked together. Every level is checked by a solver to be possible.

⏱ HARD, TIMED AND TURN-LIMIT ROOMS
Hard rooms bring extra spikes and crates. Timed rooms give you a fair countdown that only starts on your first turn. Turn-limit rooms make you plan the whole route.

⭐ HIT PAR FOR THREE STARS
Every room has a par: the fewest turns possible. Reach the hole in par, without a hint, for a perfect three stars. Stuck? Undo or ask for a hint.

⚠️ MIND THE SPIKES
One careless turn and the marble rolls onto spikes. Undo and think again.

🔮 FILL YOUR MARBLE JAR
Every star counts. Unlock glossy marbles (jungle, ember, galaxy, golden, rainbow) and new rooms, from an ice cave to a candy shop and a space station.

📅 DAILY ROOM
A fresh room every day. Keep your streak rolling.

👀 EASY ON THE EYES
Optional bold outlines make walls, spikes and the hole easier to see.

🎮 YOUR CONTROLS
Turn the room with buttons, swipes, or by tilting your phone left and right. Choose in Settings.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Play on the metro, on a flight, anywhere. Your progress stays on your phone.

Calm music, rolling sounds and gentle vibration, and you can switch any of them off.
```

**Graphics** (in `games/gravity-room/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-levels.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: puzzle, brain games, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/gravity-room/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle / Casual**. Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. (Spikes are a cartoon hazard: the marble just stops, with no blood or injury.) Expected rating: Everyone / 3+ |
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
2. **Closed testing:** needed for **every new app on a personal developer account**, with **12+ testers opted in for 14 days**. You can reuse the Sharbat Sort tester list (Play Console → Testers → email list).
3. **Production:** apply for production access after the 14 days, then roll out 20% → 50% → 100%.

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline.
- No microphone, location, storage, foreground-service or ad-ID permissions (all blocked in `app.json`).
- Original name, art, icon, sounds and music (sounds made by `scripts/make-sounds.mjs`).
- Every level is checked solvable by a breadth-first solver, and par is the proven minimum (first 500 levels verified by the automated tests). Crash-safe screen, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later".

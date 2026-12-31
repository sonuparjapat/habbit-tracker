# Echo Loop: Play Console guide

Everything needed to publish **Echo Loop** (`com.ajay84sia.echoloop`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/echo-loop/privacy`
- [ ] Play Console → **Settings → Developer account**: the **Developer name** is `Ajay84sia Studio` (already set if the other games are up)
- [ ] Link the game to Expo (one time): `cd games/echo-loop` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and try all four controls (Settings → Controls: buttons, joystick, swipe, tilt; tilt only works on a real phone), play levels 1, 2 (tutorial), then 3–20: something new on every level, each with a NEW card the first time: blinking gates (3, red/green each tick, "wait a tick for green"), one-way arrows (4), lights out (5: only the squares around you and your echoes show), warp portals (6, "Warp! 🌀"), cracked floor that counts down and caves in (7), a short loop (8), and a 👑 boss room at 10 and 20; walking into a blocked tile says why. The level list shows twist icons (🚦 ▶ 🌑 🌀 💥 ⚡ 👑), also on locked levels. Also play a level past 100, the daily room, hint, undo, restart and settings. Look at the new pictures too: the robot hero, his see-through echoes with their numbers, the steel walls, the doors that sink into the floor and the red light gates must be easy to tell apart, and the game must run smoothly. Finish a level and check the win card shows the next hero-lab unlock; open **Hero lab** and switch hero and room (the menu room, the levels and the sky must change with it). Tap the phone-icon button to turn the game sideways and back, in the menu and in the middle of a level: everything must fit and nothing may restart. With auto-rotate on, tilting the phone must NOT turn the screen.
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Echo Loop: Time Puzzle` (22 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (75 / 80):**
```
Rewind time and team up with your past selves to escape 500+ puzzle rooms.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here.

**Full description:**
```
Every room has a door you cannot open alone. Luckily, you are never alone.

Walk onto a glowing plate and press Rewind. Time jumps back to the start, and your echo replays every step you just took, holding the plate while YOU walk through the open door. Two of you, three, five... all working together, each one just a few seconds in the past.

🔁 ONE SIMPLE IDEA, ENDLESS TWISTS
Each loop lasts a fixed number of ticks. Plates only open their doors while someone stands on them. Plan who holds what, and when, and the impossible becomes easy.

🌀 SOMETHING NEW IN EVERY ROOM
Blinking gates that flash red and green, one-way arrows, warp portals, cracked floors that cave in halfway through the loop, short loops with no time to waste, and pitch-dark rooms where every echo is a torch. Every 10th room is a boss room with several twists at once.

🧠 600 PUZZLE ROOMS, AND COUNTING
Every room is checked by a computer solver, and its par is the proven fewest loops possible. Beat par for three stars. Rooms grow bigger, with more colours and longer chains of echoes, and every fifth room is a Hard room that needs one more echo.

🧪 UNLOCK HEROES AND ROOMS
Every star counts. Your hero is a little time robot: unlock new ones (mint, ember, rose, sun, nova, frost, prism) and new room themes, from a neon city to the deep sea and an ember forge.

📅 DAILY ROOM
A new room every day, the same for everyone in the world. Keep your streak going, and share your result with friends.

💡 HINTS, UNDO, NO PRESSURE
Stuck? A hint shows the next path with gold dots. Undo takes back one step or your last echo. No timers, just you and your thinking.

🎮 YOUR CONTROLS
Play with buttons, a joystick, swipes, or tilt your phone to walk. Choose in Settings.

🎨 COLOUR-BLIND FRIENDLY
Every plate and door also shows a shape (● ▲ ■).

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone.

Calm music, soft sounds and gentle vibration, and you can switch any of them off.
```

**Graphics** (in `games/echo-loop/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-levels.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: puzzle, logic, brain games, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/echo-loop/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle**. Answer **No** to every question (no violence, fear, gambling, user interaction, sharing or purchases). Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+** |
| Data safety | "Does your app collect or share any of the required user data types?" → **No** |
| Account creation | **My app does not allow users to create an account** |
| Government apps / Financial / Health / News | No |
| Health apps form | **Every app must fill this in.** Choose "My app doesn't provide any health features" |
| Trader status (for the whole account, once) | Play Console → Account details → About you. Declare it **before 1 February 2027**, or updates can be blocked. Read Google's own definition: earning money regularly, also with ads, usually makes you a **trader** (then your contact details are shown, and every app needs a terms link). A hobby without income is usually a non-trader. A false answer can remove all apps, so ask an adviser if you are unsure |

## 5. Release
1. **Internal testing:** upload the `.aab` (release name `1.0.0`), add yourself as a tester, install from the Play link, and play.
2. **Closed testing:** needed for **every new app on a personal developer account**, with **12+ testers opted in for 14 days**. Reuse your tester email list from the other games.
3. **Production:** apply for production access after the 14 days, then roll out 20% → 50% → 100%.

## 6. Why this game is low-risk for review
- No ads, no login, no analytics, **no data collected**, and it works fully offline.
- No microphone, location, storage, foreground-service or ad-ID permissions (all blocked in `app.json`).
- All art, icon, sounds and music are our own (sounds made by `scripts/make-sounds.mjs`, rooms by `scripts/make-levels.mjs`).
- Every one of the 600 rooms is replayed and verified by automated tests. Crash-safe screen, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` → upload the new `.aab`.
- More rooms: `node scripts/make-levels.mjs part <from> <to>`, then `node scripts/make-levels.mjs exact <from>` (proves each par with the full solver), then `node scripts/make-levels.mjs merge`, and run `npm test`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later".

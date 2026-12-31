# Marblewood: Play Console guide

Everything needed to publish **Marblewood** (`com.ajay84sia.marblewood`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/marblewood/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/marblewood` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check: Look at the new pictures too: the wooden boards, round walls, holes, ice, mud, keys and the rolling glass marble must be easy to tell apart on all five boards, the light must follow the marble in lights-out mazes, and the game must run smoothly.
  - first open: level 1 is coached. Step 1 asks you to tilt (or drag), step 2 shows a glowing trail to follow, step 3 says you're nearly there. It ends with the win card
  - **Tilt**: hold the phone flat, tip it gently, and the marble rolls that way. It must feel smooth, never jumpy. Tip it the other way and it slows and turns
  - **Settings → Controls**: try Joystick (drag anywhere on the board) and Buttons (the wooden arrows). All three move the marble well
  - levels 1–10, then a level with holes (11+), corner holes (31+), keys and doors (51), mud (71+) and loops (91+). Falling into a hole puts the marble back at the start and counts a fall
  - Restart works; the star times (★★★ 0:20) feel fair. Clear one level fast for three stars
  - Marble bag: at 15 stars the win card says "New marble unlocked: Cat's eye"; pick it in the Marble bag and the marble changes on the board and the menu; tap a locked board to preview it
  - Daily maze: finish it, the streak shows, Share opens the phone's share sheet
  - tap the phone-icon button to turn the game sideways and back, on the menu, in a level and in the level list: nothing may overlap, the maze turns with the screen, and tilting still rolls the marble the way you tip it. With auto-rotate on, tilting the phone must NOT turn the screen
  - lock the phone in the middle of a level, unlock: the clock waited and the marble didn't fly off
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Marblewood: Tilt Maze` (21 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (75 / 80):**
```
Tilt your phone, roll the marble through 600 wooden mazes. Mind the holes!
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Marblewood is a tricky tilt maze full of surprises. Tip your phone and a shiny glass marble rolls across a real-looking wooden board. Guide it past the holes and into the cup.

🌲 600 WOODEN MAZES
Every maze is driven to the cup by our test robot before it ships, so each one can be won. The boards grow bigger and the paths longer as you go, with a Hard maze every fifth level.

💎 SOMETHING NEW ALL THE TIME
Gems that keep the cup shut until you grab them all, slippery ice, boost pads that fling the marble, a giant marble, upside-down boards where tilting left rolls right, and lights-out forests where you only see near the marble. Plus holes, tricky corners, keys and doors, sticky mud and loops.

👑 GRAND MAZES
Every 10th level is a Grand Maze: bigger, with gems, boost pads and holes all at once.

🎮 PLAY YOUR WAY
Tilt the phone, drag anywhere like a joystick, or use arrow buttons. Pick in Settings.

⭐ BEAT THE CLOCK
Each maze has a fair star time. Roll in quickly without falling for three stars.

🔮 YOUR MARBLE BAG
Stars unlock new glass marbles (Cat's eye, Ruby, Sunstone, Galaxy, Pearl, Lava, Rainbow) and wooden boards (Birch, Cherry, Mossy oak, Ebony).

📅 DAILY MAZE
The same maze for everyone, every day. Keep your streak and share your time.

🎓 LEARN IN ONE MINUTE
The first maze coaches you: a glowing trail shows the way, one step at a time.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone. Gentle music, play upright or sideways with one tap.
```

**Graphics** (in `games/marblewood/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-levels.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: maze, puzzle, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/marblewood/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle**. Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+**. "Could your store listing unintentionally appeal to children?" Answer honestly. The app has no ads and collects no data, so it also meets the strict children's rules if Google ever asks |
| Data safety | "Does your app collect or share any of the required user data types?" → **No**. The tilt sensor is read only to roll the marble, on the phone, and is never stored or sent. That completes the form: "No data collected" |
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
- The motion sensor needs no permission and is used only while a maze is on screen. High-rate sensors, microphone, location, storage, foreground-service and ad-ID permissions are all blocked in `app.json`.
- Original name, art, icon, sounds and music (made by `scripts/make-sounds.mjs`). Tilt mazes are a common, generic game type; nothing is copied from another game.
- Every one of the 600 levels is won by the test robot on every build, difficulty rises, and Hard levels are harder.
- Crash-safe screen, progress saved after every level, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- Change the maze recipe in `src/engine/maze.ts` → `npm test` (the robot drives all 600 levels again).
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

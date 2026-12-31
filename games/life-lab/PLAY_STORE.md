# Life Lab: Play Console guide

Everything needed to publish **Life Lab** (`com.ajay84sia.lifelab`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/life-lab/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/life-lab` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check:
  - first open: tap FIRST DISH. One spot glows, plant there, read about the bud and the worried faces, press GROW. It ends with "YOU MADE LIFE!"
  - **Look**: cells wobble and blink softly, new ones pop up, lonely ones fade away; all of it smooth, also in the free lab with many cells
  - levels 2–17: each one brings something new with a live example on its card: two seeds (2), two days (3), rocks (4), acid (5), the scalpel (6), crystals (7), sugar (8), three days (9), **boss: Spikerella (10)**, ice (11), no edges (12), virus on the loose (13), exact picture (14), against the clock (15), bigger dish (16), sleeping cells (17)
  - planting is easy with a thumb, also on the biggest dishes (9×9, from level 200)
  - the microscope shows two days and comes back; it works twice in every level
  - grow a wrong dish on purpose: tap the day dots to look at every day again, then Try again
  - let the clock of level 15 run out: the next try has more time
  - Free lab: Mix, GROW, Stop. A creature that is left alone goes into the Collection
  - Dish of the day: finish it, the streak shows on the menu, Share opens the phone's share sheet
  - turn button on the menu and in a level: the game turns sideways and back. Phone auto-rotate alone must NOT turn it
  - lock the phone during level 15, unlock: the game is paused and the clock has not moved
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Life Lab: Cell Puzzle` (21 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (79 / 80):**
```
Plant a few living cells, press Grow and watch life happen. 600 clever puzzles.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Put a few living cells in a dish. Press GROW. Now watch: some smile and live on, some get lonely and fade, and new ones are born. Can you make them grow into the golden nests?

🌱 LEARN IT IN ONE MINUTE
The cells tell you the rules with their faces. A happy cell lives tomorrow, a worried one does not, and a small bud shows where somebody new is born.

🧠 THINK DAYS AHEAD
You see tomorrow. But what happens the day after, and the day after that? Plant your seeds so that everything falls into place on the last day.

✨ SOMETHING NEW ALL THE TIME
Rocks, acid, crystals, sugar, ice, a scalpel, dishes without edges, sleeping cells and races against the clock.

👾 VIRUS BOSSES
Every tenth level a red virus sits in the dish. It lives forever if you leave it alone. Find its weak spot and wipe it out!

🐣 A CREATURE ALBUM
Some shapes go on living by themselves. Discover all 15, from Cubby, who never moves, to Zippy, who walks across the dish.

🧫 FREE LAB
No goals and no rules: put cells anywhere and see what they become.

🔬 600 LEVELS AND A NEW DISH EVERY DAY
Every dish has been solved by the game itself, so there is always an answer. Hints and a microscope help when you are stuck.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Upright or sideways. Your progress stays on your phone.
```

**Graphics** (in `games/life-lab/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 1080×1920) | `screenshots/01-grow.png` … `08-home.png` (upload in this order) |

**Store settings:** Category **Puzzle** · Tags: puzzle, brain, casual, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/life-lab/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Puzzle**. Puzzles with smiling cartoon cells; cartoon virus cells fade away, no violence. **No** to sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases |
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
- Original name, art, characters, creature names, icon, sounds and music (all made by our own code). The growing rule is a well-known mathematical idea that anybody may use; no levels, names or art of other apps are used. **Never mention other games in the listing.**
- The virus is a cartoon character. The game says nothing about real illness, medicine or health, and the listing must stay that way.
- Every level and a year of daily dishes are solved by the computer on every test run, and it is checked that fewer seeds are never enough.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` → upload the new `.aab`.
- Change the level recipe in `src/engine/levels.ts` → `npm run levels` (finds good dishes again) → `npm test`.
- **Adding ads** is a planned switch: follow `games/README.md` → "Adding ads later".

# Park Pro: Play Console guide

Everything needed to publish **Park Pro** (`com.ajay84sia.parkpro`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/park-pro/privacy`
- [ ] In Play Console → **Settings → Developer account**, set the **Developer name** to `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/park-pro` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check:
  - first open: level 1 is coached. Step 1 asks you to press the accelerator pedal and steer at the same time, step 2 shows a glowing trail to the blue bay, step 3 asks you to stop in the bay until the yellow ring fills. It ends with "Perfectly parked!"
  - **Steering wheel** (the default): turn it with your left thumb while pressing the accelerator or brake pedal with your right thumb. Both thumbs must work at the same time. The front wheels of the car turn with the wheel, and it springs back when you let go
  - the pedals are drawn as an accelerator and a brake (no GO/BACK text). The brake stops the car first and then reverses; the reversing beeper sounds
  - Garage (menu): the car turns on the showroom turntable; locked cars say how to earn them; a win that reaches a star goal shows NEW CAR UNLOCKED with Drive it, and trophy medals appear on the win card; the chosen car (and the cab of vans and lorries) is the one you drive
  - the new look: cars, trees and shadows are sharp, shadows always fall to the lower right (also sideways), and driving stays smooth, above all on a night level (8)
  - a scrape shakes the car park briefly
  - **Settings → Controls**: try Buttons (◀ ▶ + pedals), Joystick (point where to drive, point behind the car to reverse) and Tilt (tilt to steer + pedals). All four must drive well
  - something new on every early level, each with its own card the first time: rows (3), bonus coins (4: drive over all three ⭐, the counter and a pop show), reverse in (5), timed (6), side bays (7), night parking (8: only the headlights and the glowing bay show), parallel (9), RUSH HOUR boss (10), van (11), mirror steering (12: left turns right, joystick too), planter lanes (13), pillars (14), lorry (16), "not a scratch" (17: one touch ends the try, the card says so). Touching anything flashes the car and counts a scratch
  - a timed level (6, every rush hour, and 22, 29, 36…): let the clock run out once; the next try has 25% more time
  - a Hard level (every fifth): three scratches end the try
  - the level list shows a small icon for each twist (🚨 🌙 🪞 🥚 ⭐), also on locked levels
  - Daily lot: park it, the streak shows, Share opens the phone's share sheet
  - tap the phone-icon button to turn the game sideways and back, on the menu, in a level and in the level list: nothing may overlap, the car park turns with the screen, and steering left still turns the car left. Sideways, the wheel sits on the left and the pedals on the right. With auto-rotate on, tilting the phone must NOT turn the screen
  - lock the phone in the middle of a level, unlock: the clock waited and the car did not move
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Park Pro: Car Parking` (21 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (77 / 80):**
```
Steer, reverse and slide into tight bays. 600 top-down car parking levels!
```
> The listing never promises "no ads", so adding ads later needs no rewrite here: Google shows its own "Contains ads" label automatically once you declare ads.

**Full description:**
```
Park Pro is a top-down parking challenge. Turn the wheel, ease on the pedals and slide your car into the blue bay without a scratch.

🅿️ 600 PARKING LEVELS
From an empty car park to tight garages. Every level is parked by our robot test driver before it ships, so each one can be done. The bays get tighter and the manoeuvres trickier as you go, with a Hard level every fifth.

🚗 SOMETHING NEW ON EVERY LEVEL
Rows of parked cars, reversing in, parallel parking along the kerb, planter lanes to zig-zag through, garage pillars, vans and long lorries that swing wide, and timed levels with a fair clock (run out and the next try gets more time).

🌙 CRAZY TWISTS
Park at night with only your headlights. Drive a car with mirror steering, where left turns right. Grab bonus coins on the way to the bay. Park a brand-new car where a single scratch ends the try. And every 10th level is RUSH HOUR: a packed car park against the clock.

🎮 DRIVE YOUR WAY
A real steering wheel with accelerator and brake pedals you work at the same time, simple arrow buttons, a joystick where you just point where to go, or tilt the phone to steer. Pick in Settings.

⭐ THREE STARS
Park without a scratch inside the star time for three stars. Hear the reversing beeper, watch the front wheels turn, and stop until the ring fills.

🏆 GARAGE AND TROPHIES
Earn 15 cars and paint jobs (sports cars, a city cab, an SUV, a pickup, chrome and gold) with your stars and trophies, then drive them in every level. Eight trophies with bronze, silver and gold medals: reverse master, kerb hugger, big rig, nerves of steel and more. Everything is earned by playing.

📅 DAILY LOT
The same car park for everyone, every day. Keep your streak and share your time.

🎓 LEARN IN ONE MINUTE
The first level coaches you: a glowing trail shows the way, one step at a time.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone. A sunny city soundtrack, play upright or sideways with one tap.
```

**Graphics** (in `games/park-pro/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (9:16) | `screenshots/01-…png` onward (upload in this order) |

**Store settings:** Category **Racing** (or **Simulation**) · Tags: parking, driving, car, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/park-pro/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** |
| Content rating | Category **Racing/Simulation** (not a violent game). Answer **No** to violence, fear, sexuality, language, drugs, gambling, user interaction, sharing location and digital purchases. Scratches are a gentle bump with no damage shown. Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+**. "Could your store listing unintentionally appeal to children?" Answer honestly. The app has no ads and collects no data, so it also meets the strict children's rules if Google ever asks |
| Data safety | "Does your app collect or share any of the required user data types?" → **No**. The tilt sensor is read only to steer, on the phone, and is never stored or sent. That completes the form: "No data collected" |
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
- The motion sensor needs no permission and is used only when Tilt steering is chosen and a level is on screen. High-rate sensors, microphone, location, storage, foreground-service and ad-ID permissions are all blocked in `app.json`.
- Original name, art, icon, sounds and music (made by `scripts/make-sounds.mjs`). No real car brands, logos or real places. Parking games are a common, generic game type; nothing is copied from another game.
- Every one of the 600 levels (and every daily lot) is parked by the robot driver in the tests on every build, difficulty rises, and Hard levels are harder.
- Crash-safe screen, progress saved after every level, no placeholder content.
- Honest listing: every feature described above exists in the game.

## 7. Updating later
- Change code → `npx eas-cli@latest build -p android --profile production` (the version code goes up automatically) → upload the new `.aab`.
- Change the lot recipe or the physics in `src/engine/park.ts` → `npm run levels` (rebuilds `src/engine/levels.ts`, takes about an hour) → `npm test`.
- **Adding ads** is a planned switch, not a rewrite. Follow `games/README.md` → "Adding ads later". Only the ad code, `ads: true` in `web/src/lib/games.js`, and the Play Console answers for Ads and Data safety change.

# Hill Rush: Play Console guide

Everything needed to publish **Hill Rush** (`com.ajay84sia.hillrush`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/hill-rush/privacy`
- [ ] Play Console → **Settings → Developer account**: the **Developer name** is `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/hill-rush` → `npx eas-cli@latest init`
- [ ] **Phone test is important for this game** (it was only tested in a desktop browser; it always runs sideways; check it flips the right way up when you turn the phone over with pedals, and that with tilt steering it stays put and tilting right means gas): `npx eas-cli@latest build -p android --profile preview` → install the APK and check: smooth driving (if it stutters, turn on Settings → Smooth mode), the three controls (pedals, slide, tilt; tilt only works on a real phone, so check that tilting right means gas), car feel on hills and in the air, flips, fuel cans, the road events (a glowing gate and a banner about every 100 m; new ones start in slow motion: check that you can read the banner and that it never hides the car; the dark one should show only your headlights), the rival race at about 1000 m, every place, the garage, the daily drive and settings
- [ ] On the phone, also check the new look: the menu (car bouncing on the hill, missions, big Drive button, three tiles all visible sideways), the place postcards (locked ones show a progress bar), the garage showroom (turntable, power/speed/grip bars, drawn cars), the end card (count-up distance, NEW RECORD badge, next-place bar) and both pedals pressed together
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Hill Rush: Climb and Drive` (26 / 30). Don't put another game's name (such as Hill Climb Racing) in the title or description: Play treats that as misleading metadata |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (≤ 80):**
```
Climb wild hills, grab coins and fuel, and fly off ramps in your upgraded car.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here.

**Full description:**
```
How far can you drive? Climb bumpy hills, grab coins and fuel cans, and land your jumps without landing on your head.

🚙 REAL PHYSICS, REAL FUN
Bouncy suspension, steep hills and big ramps. Hold the accelerator pedal to climb, the brake pedal to slow down (both work with two thumbs), and in the air use the pedals to tip your car so you land on your wheels.

⛽ DON'T RUN DRY
Your fuel keeps dropping, so pick up the red fuel cans along the way. Every metre counts. Beat your own distance record!

🔄 FLIPS AND BIG AIR
Backflips and long jumps earn bonus coins. On the moon, low gravity means giant jumps.

🌍 EIGHT WILD PLACES
Green hills, a muddy jungle, a sunny desert, icy snowy peaks, red Mars, a fire volcano, the moon and a comet trail. Each place opens when you reach a distance in the one before, and each one drives differently: mud, ice, low gravity and more.

🌪️ ROAD EVENTS: EXPECT ANYTHING
Every 100 metres something crazy happens. A giant boulder chases you, gravity drops, the lights go out, the ground shakes, a storm blows, coins rain down. Drive on to find all nine, and beat the rival monster truck to the flag!

⛰️ ROCKS, LOGS AND BOOST PADS
Slow down for rocks and logs, or you will pay for it. Hit the green pads for a burst of speed.

🎯 MISSIONS
Three goals are always waiting: fly for two seconds, do a flip, pick up fuel cans... Finish one for bonus coins and a harder one appears.

🔧 UPGRADE EVERYTHING
Spend your coins on a stronger engine, grippier tyres, softer suspension and a bigger fuel tank. Unlock new cars too: a light buggy, a huge monster truck and a four-wheel-drive moon rover.

📅 DAILY DRIVE
A new hill every day, the same for everyone. Keep your streak going!

🎮 YOUR CONTROLS
Play with pedals, slide on the screen, or tilt your phone. Choose in Settings.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone.

Music, sounds and vibration can each be switched off, and Smooth mode keeps older phones running well.
```

**Graphics** (in `games/hill-rush/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 16:9 landscape, 1920×1080) | `screenshots/01-home.png` … `08-volcano.png` (upload in this order) |

**Store settings:** Category **Racing** (or Arcade) · Tags: racing, driving, physics, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/hill-rush/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** (change to Yes when ads are added) |
| Content rating | Category **Racing/Game**. Answer **No** to every question (no violence, fear, gambling, user interaction, sharing or purchases). Expected rating: Everyone / 3+ |
| Target audience | **13–15, 16–17, 18+** |
| Data safety | "Does your app collect or share any of the required user data types?" → **No** |
| Account creation | **My app does not allow users to create an account** |
| Government apps / Financial / Health / News | No |
| Health apps form | **Every app must fill this in.** Choose "My app doesn't provide any health features" |
| Trader status (for the whole account, once) | Play Console → Account details → About you. Declare it **before 1 February 2027**, or updates can be blocked. Read Google's own definition: earning money regularly, also with ads, usually makes you a **trader** (then your contact details are shown, and every app needs a terms link). A hobby without income is usually a non-trader. A false answer can remove all apps, so ask an adviser if you are unsure |

## 5. Release
1. **Internal testing:** upload the `.aab` (release name `1.0.0`), add yourself as a tester and play.
2. **Closed testing:** needed for **every new app on a personal developer account**, with **12+ testers opted in for 14 days**.
3. **Production:** apply after the 14 days, then roll out 20% → 50% → 100%.

## 6. Why this game is low-risk for review
- No login, no analytics, **no data collected**, fully offline.
- No microphone, location, storage, foreground-service or ad-ID permissions (blocked in `app.json`).
- All art, sounds and music are our own (sounds made by `scripts/make-sounds.mjs`). The physics engine (planck.js, MIT licence) is a normal open-source library.
- Honest listing: every feature described above exists in the game. No violence.

## 7. Notes
- This game is endless (distance records, four places, cars and upgrades), so it has no "500 levels" list.
- **Adding ads** later is a planned switch: follow `games/README.md` → "Adding ads later". A good ad place is a "revive once with a full tank" button on the result card.

# Glow Survivors: Play Console guide

Everything needed to publish **Glow Survivors** (`com.ajay84sia.glowsurvivors`) by **Ajay84sia Studio**.

## 1. Before you start
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/glow-survivors/privacy`
- [ ] Play Console → **Settings → Developer account**: the **Developer name** is `Ajay84sia Studio`
- [ ] Link the game to Expo (one time): `cd games/glow-survivors` → `npx eas-cli@latest init`
- [ ] **Phone test is important for this game** (it was only tested in a browser): `npx eas-cli@latest build -p android --profile preview` → install the APK and check: smooth movement (if it stutters, turn on Settings → Smooth mode), the three controls (joystick, buttons, tilt; tilt only works on a real phone, so check the direction feels right), night 1, then nights 2 to 13 (each brings a new event with a NEW card: orbs, gold imp, stampede, meteors, darkness, giants, ice, ring of light, rush, flipped controls, twin bosses, tiny hero), a boss fight, pause, the level-up cards, the shop, the daily run and endless mode. Tap the phone-icon button to turn the game sideways and back, in the menu and in the middle of a level: everything must fit and nothing may restart. With auto-rotate on, tilting the phone must NOT turn the screen.
- [ ] **New realistic look (30 Dec 2026), check on the phone:** monsters with faces, shadows and light, the eight kinds of ground, meteors, lightning and the four bosses; it must feel smooth in a big crowd, upright and sideways
- [ ] Also check the menus on the phone: the menu (the hero on a floating island, world pill, big Play button, five tiles), the night map (arrows between worlds, Hard boss night), Upgrades (hero glows, locked ones show a lock), the HUD (level badge, health number), the result card, and the new direction pad: hold between ▲ and ▶ with ONE thumb and the hero must go diagonally
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Glow Survivors: Neon Arena` (26 / 30) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |
| Declarations | Tick all three |

## 3. Store listing
**Short description (≤ 80):**
```
Steer your glowing hero, dodge the swarm and level up to survive the night.
```
> The listing never promises "no ads", so adding ads later needs no rewrite here.

**Full description:**
```
Night falls and the glow creatures swarm in. Your hero fires on its own. All you have to do is move, dodge and grow stronger.

✨ EASY TO PLAY, HARD TO MASTER
Steer with one thumb. Weapons fire automatically at the nearest enemy. Collect glowing gems to level up, then pick 1 of 3 upgrades. Every run becomes a different build.

⚔️ FOUR WEAPONS, FIVE BOOSTS
Sparks, a ring of orbiting orbs, a shock pulse and chain lightning, plus might, haste, swiftness, vitality and a gem magnet. Mix them and level them up.

🌙 600 NIGHTS IN 50 WORLDS
Every night ends with a boss. Each world has its own colours and climbs to a Hard boss night, with dashers, tanks, splitters and shooters. Clear the night for up to three stars.

🌪️ EVERY NIGHT IS A SURPRISE
Meteor showers, stampedes, icy floors, total darkness, nights where you are a giant, a shrinking ring of light, upside-down controls... The first nights each bring something new, and later nights mix them. Four different bosses charge, spin and call their swarm. Grab power orbs to freeze time or turn unstoppable!

✨ EARN NEW GLOWS
Clear a world to earn its glow colour for your hero.

♾️ ENDLESS MODE AND DAILY RUN
Unlock Endless mode and see how long you can last. Take on a new daily run, the same for everyone, and keep your streak.

💰 GROW STRONGER FOREVER
Spend the coins you earn on permanent upgrades: health, damage, speed, gem magnet and a head start.

🎮 YOUR CONTROLS
Play with a floating joystick, a direction pad, or tilt your phone. Choose in Settings.

📶 PLAY ANYWHERE
No internet needed and no sign-up. Your progress stays on your phone.

Music, sounds and vibration can each be switched off, and Smooth mode keeps older phones running well.
```

**Graphics** (in `games/glow-survivors/store-assets/`):
| Field | File |
|---|---|
| App icon 512×512 | `play-icon-512.png` |
| Feature graphic 1024×500 | `feature-graphic-1024x500.png` |
| Phone screenshots (8, 9:16) | `screenshots/01-home.png` … `08-map.png` (upload in this order) |

**Store settings:** Category **Action** (or Arcade) · Tags: action, survival, roguelike, offline · Email: your support email · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/glow-survivors/privacy` |
| App access | **All functionality is available without special access** |
| Ads | **No, my app does not contain ads** (change to Yes when ads are added) |
| Content rating | Category **Action/Game**. Violence: answer honestly that the game has fantasy violence against small cartoon monsters (no blood, no humans, no realistic imagery). Everything else **No**. Expect Everyone 10+ or similar |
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
- All art, sounds and music are our own (sounds made by `scripts/make-sounds.mjs`).
- Honest listing: every feature described above exists in the game. No blood, no real-world weapons.

## 7. Notes
- 600 nights in 50 worlds of 12 (`toughness()` in `src/engine/glow.ts`): nights 1–12 keep their tuning; after that each world climbs, starts a bit tougher than the last and ends on a Hard boss night. `tests/sim-nights.mjs` prints win rates; the tests check a full-upgrade hero can still win the late Hard nights.
- **Adding ads** later is a planned switch: follow `games/README.md` → "Adding ads later". A good ad place is a "revive once" button on the result card.

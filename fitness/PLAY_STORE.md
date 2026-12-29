# Fitoga: Play Console guide

Everything needed to publish **Fitoga** (`com.ajay84sia.fitoga`) by **Ajay84sia Studio**.

## 1. Before you start
- [x] The name is Fitoga (confirmed). It had no matching app or brand in our web search on 29 December 2026
- [ ] Search it once more in the Play Store and in a trademark register before you publish
- [ ] **Let a real trainer or physiotherapist look at all 133 exercises** (Train → Exercises). The app checks that every position is possible for a body, but only a person can judge good coaching
- [ ] Push the website, so the privacy page is live: `https://web-five-tau-42.vercel.app/games/fitoga/privacy`
- [ ] Link the app to Expo (one time): `cd fitness` → `npx eas-cli@latest init`
- [ ] Phone test: `npx eas-cli@latest build -p android --profile preview` → install the APK and check:
  - first open: Maya greets you, choose a trainer, your level, the safety questions, then the coached first workout. It asks you to turn the trainer, press Start, Pause, Play and +10 s
  - the trainer moves smoothly, also while you turn them with a finger
  - the voice counts, says the next exercise and "Last three!"; the music gets quieter while it speaks
  - play your own music in another app, switch Fitoga's music off: both are heard together
  - lock the phone during a workout, unlock: the workout is paused
  - the turn button turns only the workout. Phone auto-rotate alone must NOT turn it
  - Settings → Daily reminder: the phone asks for permission only now, and the reminder arrives at that time
  - Build my plan: make one, change a day, add an exercise, and start today's training from the Today page
  - tick a habit and write down a test in Progress
  - airplane mode: everything still works
- [ ] Play Store build: `npx eas-cli@latest build -p android --profile production` → download the `.aab`

## 2. Create app
| Field | Value |
|---|---|
| App name | `Fitoga: Home, Gym & Yoga` (24 / 30) |
| Default language | English (United States) |
| App or game | **App** |
| Free or paid | **Free** |

## 3. Store listing
**Short description (74 / 80):**
```
A 3D trainer for home, gym and yoga. Plans, voice counting and food ideas.
```
**Full description:**
```
Meet Maya and Leo, your 3D trainers. They show every exercise, count with you, and tell you when to rest. Turn them with your finger to see the move from every side.

A PLAN MADE FOR YOU
Choose your goal (lose weight, build muscle, get fit, move freely), your days, your time and your equipment. You get a 12-week plan that trains every big muscle at least twice a week and asks a little more every week. Change anything: add, swap, move or remove exercises and days.

133 EXERCISES IN 3D
Squats, push-ups, pull-ups, dumbbell, barbell and cable lifts, moves for many muscles at once, yoga poses and stretches. Every one has three clear steps, the most common mistake, and glowing muscles that show what you train.

30-DAY PLANS
Eight plans for home, gym, yoga and stretching. They start easy, bring new exercises, include recovery days, and end every ten days with a challenge.

MAKE ME A WORKOUT
Choose 5 to 45 minutes, a body part and your equipment. Shuffle until you like it.

A WORKOUT THAT TALKS TO YOU
A voice counts your repetitions and tells you what comes next. There is music for power, for lifting and for calm. You can switch it off and play your own.

EAT WELL, SIMPLY
Ideas for breakfast, lunch, snack and dinner, Indian and worldwide: vegetarian, vegan, with eggs, or everything. Your hand is the measure. No counting.

BREATHE
Three calm breathing rhythms with a circle to follow.

HABITS THAT STAY
Tick small daily habits like water, vegetables, sleep and walking, and watch your weeks fill up.

SEE THE CHANGE
Three short strength tests every four weeks, body numbers if you want them, a muscle map, a calendar, streaks that respect your rest days, levels and 21 badges.

PRIVATE AND OFFLINE
No account and no internet needed. Your data stays on your phone.

Fitoga is not a medical device and does not diagnose, treat, cure, or prevent any medical condition. It gives general fitness and food ideas for healthy adults. Please talk to a doctor or another healthcare professional before you start, above all if you are ill, injured or pregnant. Stop if you feel pain or dizziness.
```
> The listing never promises "no ads" or "free forever", so adding ads later needs no rewrite.
> Never add claims about results, about losing a certain weight, healing or curing: Google Play rejects them.

**Graphics** (in `fitness/store-assets/`): `play-icon-512.png`, `feature-graphic-1024x500.png`, and the 8 pictures in `screenshots/` in their order.

**Store settings:** Category **Health & Fitness** · Tags: workout, yoga, exercise · Website: `https://web-five-tau-42.vercel.app/games`

## 4. App content (Policy)
| Form | Answer |
|---|---|
| Privacy policy | `https://web-five-tau-42.vercel.app/games/fitoga/privacy` |
| App access | All functionality is available without special access |
| Ads | No, my app does not contain ads |
| Content rating | Category "All other app types"; **No** to everything |
| Target audience | **18 and over only** |
| Data safety | Collects or shares user data → **No** |
| Account creation | My app does not allow users to create an account |
| **Health apps** | **Required.** Tick only **Activity and fitness** and **Nutrition and weight management**. Nothing medical |
| Government apps · Financial features · News | No / none |
| Trader status (for the whole account, once) | Play Console → Account details → About you. Declare it **before 1 February 2027**, or updates can be blocked. Read Google's own definition: earning money regularly, also with ads, usually makes you a **trader** (then your contact details are shown, and every app needs a terms link). A hobby without income is usually a non-trader. A false answer can remove all apps, so ask an adviser if you are unsure |

## 5. Permissions
Only notifications (asked when the user switches the reminder on), vibration, and starting again after a reboot so that the reminder survives. No Health Connect, no sensors, no location, no microphone.

## 6. Release
1. **Internal testing** first, then **closed testing** (12+ testers for 14 days on new personal accounts), then production 20% → 50% → 100%.

## 7. Why this app is low-risk for review
- No data collected, no login, no ads, works offline.
- Trainers, rooms, icon, sounds and music are made by our own code; all exercise and meal texts are written by us. No pictures, videos or food databases of others are used.
- Honest listing: every feature above exists. No medical claims, the required "not a medical device" text is in the listing and in the app.

## 8. Updating later
- Exercises: `src/trainer/library.ts`. Workouts and 30-day plans: `src/engine/workouts.ts`. The goal plans: `src/engine/myplan.ts`. Habits and tests: `src/engine/habits.ts`. Meals: `src/engine/food.ts`. Then `npm test`.
- Look at every pose: `node scripts/preview.mjs out.html 0 yoga` and open `out.html`.
- Adding ads later: follow `games/README.md` → "Adding ads later". **Never show an ad during a workout.**

# Checklist for every app and game

Made by `node games/scripts/check-app.mjs` from `checklist.json`. Do not edit by hand.

**The rule:** an app is finished only when `node games/scripts/check-app.mjs <name>` says READY. Only then do we move on to the next one.

## Where every app stands

A date means done and checked on that day. **open** means still to do.

| App | Crazy and fun | Coached start | Realistic look | Nothing overlaps | Played in the browser | Store pictures | Plan and notes | Phone test |
|---|---|---|---|---|---|---|---|---|
| **Sharbat Sort** | 2026-12-28 | 2026-12-28 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Gravity Room** | 2026-12-28 | 2026-12-28 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Chor Sipahi** | 2026-12-29 | 2026-12-29 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Echo Loop** | 2026-12-28 | 2026-12-28 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-31 | 2026-12-31 |
| **Glow Survivors** | 2026-12-29 | 2026-12-29 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-31 | 2026-12-31 |
| **Hill Rush** | 2026-12-29 | 2026-12-29 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 |
| **Lexicon Run** | 2026-12-28 | 2026-12-28 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Alibi** | 2026-12-28 | 2026-12-28 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Quiltwork** | 2026-12-28 | 2026-12-28 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Marblewood** | 2026-12-28 | 2026-12-28 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 |
| **Park Pro** | 2026-12-28 | 2026-12-28 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 |
| **Leapline** | 2026-12-28 | 2026-12-28 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 | 2026-12-30 |
| **Ruin Runner** | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-30 | 2026-12-30 |
| **Snip** | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-30 | 2026-12-30 |
| **Life Lab** | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | 2026-12-31 | **open** |
| **Fitoga** | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-29 | 2026-12-30 | 2026-12-30 |
| **Holdfast** | **open** | **open** | **open** | **open** | **open** | **open** | **open** | **open** |

## What each box means

- **Crazy and fun:** Something new on every early level, boss levels, rewards and a reason to come back tomorrow. For apps: streaks, goals and visible progress.
- **Coached start:** The first play is a guided lesson: the player does each step, a glow or a hand shows what to touch.
- **Realistic look:** Real light and shading on everything, soft shadows, nothing flat. Checked in moving frames, not only still ones.
- **Nothing overlaps:** Every screen looked at on a small and a big phone, upright and sideways: no button covers the player or text, all text is easy to read, nothing is cut off.
- **Played in the browser:** A robot plays the development build after the last change: menus, first lesson, several levels, win and lose cards, settings. No errors.
- **Store pictures:** New icon (all Android kinds), 8 screenshots and a banner from the finished look. No price words like "free" in pictures. Every sentence in PLAY_STORE.md is true.
- **Plan and notes:** The whole studio plan page reread and corrected (numbers, statuses, what is next), README table and memory updated, everything committed and pushed.
- **Phone test:** The owner played it on a real phone after the last big change and said it is fine.

## Checked by the computer every time

- All tests of the app
- Types and lint, with no warnings
- Expo doctor
- The Android build
- The Play Store check of all apps: names, texts, pictures, permissions, Android level, privacy page
- The studio plan page: no broken code, right number of games

The long list with every detail is in `README.md` ("Definition of done").

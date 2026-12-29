/**
 * Skia draws the game. On a phone it is ready at once. (The browser preview uses skia.web.ts,
 * which fetches Skia's engine first.)
 */
export function loadSkia() {
  return Promise.resolve();
}

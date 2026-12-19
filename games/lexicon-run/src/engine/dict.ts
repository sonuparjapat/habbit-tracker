import { WORDS } from './wordlist.ts';

/**
 * The dictionary: 125,000 English words of 3 to 10 letters (ENABLE list, public domain, filtered).
 * It is unpacked the first time it's needed, then kept in memory.
 */
let list: string[] | null = null;
let set: Set<string> | null = null;
let masks: Uint32Array | null = null; // which letters each word uses, as 26 bits (a quick first filter)

const words = () => (list ??= WORDS.split('\n'));

export function isWord(w: string) {
  set ??= new Set(words());
  return set.has(w);
}

export const bit = (ch: string) => 1 << (ch.charCodeAt(0) - 97);

/** Every word, with the bit mask of the letters it uses. */
export function index() {
  const ws = words();
  if (!masks) {
    masks = new Uint32Array(ws.length);
    for (let i = 0; i < ws.length; i++) {
      let m = 0;
      const w = ws[i];
      for (let j = 0; j < w.length; j++) m |= 1 << (w.charCodeAt(j) - 97);
      masks[i] = m;
    }
  }
  return { words: ws, masks };
}

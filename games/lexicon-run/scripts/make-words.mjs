// Builds src/engine/wordlist.ts from data/enable1.txt (the ENABLE word list, public domain).
// Keeps words of 3 to 10 letters (a hand never holds more than 10 tiles) and removes slurs and
// obscene words, so the game never accepts, suggests or shows them.
// Run: npm run words
import { readFileSync, writeFileSync } from 'node:fs';

// Words that contain any of these anywhere are removed.
const ROOTS = ['fuck', 'cunt', 'nigg', 'faggot', 'motherf', 'shit', 'whore', 'bitch', 'bastard', 'wank', 'dildo', 'rapist', 'pedo', 'porn', 'jizz', 'twat', 'slut'];
// Only these exact words are removed (they are inside innocent words too: peacock, spice, title…).
const EXACT = new Set(
  (
    'cock cocks dick dicks dyke dykes kike kikes spic spics chink chinks gook gooks wetback wetbacks coon coons retard retards retarded ' +
    'piss pissed pisses tit tits titty titties cum cums rape raped rapes raping nazi nazis homo homos tranny trannies boob boobs boobies ' +
    'arse arses arsehole asshole assholes crap craps damn damned goddamn hooker hookers pimp pimps pussy pussies sperm horny turd turds ' +
    'skank skanks hussy hussies bimbo bimbos kinky orgy orgies orgasm orgasms penis penises vagina vaginas anus anuses anal nude nudes ' +
    'sexy sexier sexiest semen erotic negro negroes darky darkie darkies jap japs paki pakis wop wops dago dagos gyp gyps gypped'
  ).split(' '),
);

const raw = readFileSync(new URL('../data/enable1.txt', import.meta.url), 'utf8').split(/\r?\n/);
const keep = raw.map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z]{3,10}$/.test(w) && !EXACT.has(w) && !ROOTS.some((r) => w.includes(r)));
const removed = raw.filter((w) => /^[a-z]{3,10}$/.test(w)).length - keep.length;

const out = `// Made by scripts/make-words.mjs from the ENABLE word list (public domain). Do not edit by hand.
// ${keep.length} words of 3 to 10 letters, one per line.
export const WORDS = ${JSON.stringify(keep.join('\n'))};
`;
writeFileSync(new URL('../src/engine/wordlist.ts', import.meta.url), out);
console.log(`kept ${keep.length} words, removed ${removed} unsuitable ones`);

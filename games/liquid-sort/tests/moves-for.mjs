// Prints the solving moves of a level as JSON (used by the browser screenshot script).
// usage: node --no-warnings tests/moves-for.mjs 36
import { levelInfo, solve } from '../src/engine/puzzle.ts';
const n = +(process.argv[2] ?? 1);
console.log(JSON.stringify(solve(levelInfo(n).board, 200000)));

// Run before every update of the studio plan page: node games/scripts/check-plan.mjs
// One unescaped " inside a text breaks the page's whole script, and every list and counter goes empty.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../studio-plan.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
for (const [, code] of scripts) new vm.Script(code, { filename: 'studio-plan.html' }); // throws on a syntax error

// The "games built" number at the top is typed by hand, so compare it with the game folders.
const folders = readdirSync(new URL('..', import.meta.url)).filter((d) => existsSync(new URL(`../${d}/app.json`, import.meta.url)));
const [, shown, names] = html.match(/<b>(\d+)<\/b><span>games built \(([^)]*)\)/);
if (+shown !== folders.length || names.split(', ').length !== folders.length) throw new Error(`The plan says ${shown} games built (${names.split(', ').length} names), but there are ${folders.length} game folders`);
console.log(`${folders.length} games built, same as the page`);
console.log(`Plan page OK (${scripts.length} script checked)`);

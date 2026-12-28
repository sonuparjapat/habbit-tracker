// Run before every update of the studio plan page: node games/scripts/check-plan.mjs
// One unescaped " inside a text breaks the page's whole script, and every list and counter goes empty.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../studio-plan.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
for (const [, code] of scripts) new vm.Script(code, { filename: 'studio-plan.html' }); // throws on a syntax error
console.log(`Plan page OK (${scripts.length} script checked)`);

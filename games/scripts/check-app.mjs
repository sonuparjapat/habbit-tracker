// The checklist for every app and game. Run it before moving on to the next one:
//   node games/scripts/check-app.mjs park-pro         all automatic checks + the boxes ticked by hand
//   node games/scripts/check-app.mjs park-pro --tick look,store     ticks boxes with today's date
//   node games/scripts/check-app.mjs                  only rewrites CHECKLIST.md and shows what is open
// The ticks live in games/checklist.json; CHECKLIST.md is made from it, so never edit that page by hand.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const games = path.resolve(import.meta.dirname, '..');
const file = path.join(games, 'checklist.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const [name, flag, list] = process.argv.slice(2);
const HOLD = data.boxes.map((b) => b.id);

if (name && !data.apps[name]) {
  console.error(`No app called "${name}". Choose one of: ${Object.keys(data.apps).join(', ')}`);
  process.exit(1);
}
if (flag === '--tick') {
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  for (const id of (list ?? '').split(',')) {
    if (!HOLD.includes(id)) throw new Error(`No box called "${id}". Choose from: ${HOLD.join(', ')}`);
    data.apps[name].done[id] = today;
  }
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

// ---------- the page to read ----------
const open = (app) => data.boxes.filter((b) => !app.done[b.id]);
const page = `# Checklist for every app and game

Made by \`node games/scripts/check-app.mjs\` from \`checklist.json\`. Do not edit by hand.

**The rule:** an app is finished only when \`node games/scripts/check-app.mjs <name>\` says READY. Only then do we move on to the next one.

## Where every app stands

A date means done and checked on that day. **open** means still to do.

| App | ${data.boxes.map((b) => b.short).join(' | ')} |
|---|${data.boxes.map(() => '---').join('|')}|
${Object.values(data.apps).map((a) => `| **${a.title}** | ${data.boxes.map((b) => a.done[b.id] || '**open**').join(' | ')} |`).join('\n')}

## What each box means

${data.boxes.map((b) => `- **${b.short}:** ${b.what}`).join('\n')}

## Checked by the computer every time

${data.automatic.map((t) => `- ${t}`).join('\n')}

The long list with every detail is in \`README.md\` ("Definition of done").
`;
writeFileSync(path.join(games, 'CHECKLIST.md'), page);

if (!name || flag === '--tick') {
  for (const [id, a] of Object.entries(data.apps)) console.log(id.padEnd(16), open(a).length ? 'open: ' + open(a).map((b) => b.id).join(', ') : 'all boxes ticked');
  process.exit(0);
}

// ---------- the automatic checks, the light ones together, the heavy one (Android build) alongside ----------
const app = data.apps[name], dir = path.resolve(games, app.folder);
const run = (label, cmd, cwd = dir) =>
  new Promise((done) => {
    const p = spawn(cmd, { cwd, shell: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      console.log(`${code === 0 ? 'OK  ' : 'FAIL'} ${label}`);
      if (code !== 0) console.log(out.split('\n').slice(-25).join('\n'));
      done(code === 0);
    });
  });
if (!existsSync(path.join(dir, 'node_modules'))) {
  console.error(`${name} has no packages yet: run npm install in ${dir} first`);
  process.exit(1);
}
const scripts = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')).scripts ?? {};
const tmp = mkdtempSync(path.join(os.tmpdir(), 'check-app-'));
const results = await Promise.all([
  scripts.test ? run('tests', 'npm test') : true,
  run('types', 'npx tsc --noEmit').then(async (ok) => (await run('lint', 'npx eslint . --max-warnings 0')) && ok),
  run('Expo doctor', 'npx expo-doctor'),
  run('Android build', `npx expo export -p android --output-dir "${tmp}"`),
  run('Play Store check of all apps', 'node scripts/check-store.mjs', games),
  run('studio plan page', 'node scripts/check-plan.mjs', games),
]);
const left = open(app);
for (const b of left) console.log(`OPEN ${b.id}: ${b.what}`);
const mine = left.filter((b) => !b.owner);
if (results.every(Boolean) && !mine.length) console.log(left.length ? `\nREADY for the owner's phone test: ${app.title}` : `\nREADY: ${app.title} is finished`);
else {
  console.log(`\nNOT READY: ${app.title}`);
  process.exit(1);
}

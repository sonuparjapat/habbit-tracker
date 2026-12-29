/**
 * Checks every app against the Google Play list before a release: node games/scripts/check-store.mjs
 * It reads the real files (names, texts, pictures, permissions, links) and opens every live privacy page.
 * Add --offline to skip the web pages. It ends with an error when something is missing.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), offline = process.argv.includes('--offline');
const read = (f) => readFileSync(path.join(root, f), 'utf8').replace(/\r/g, ''), has = (f) => existsSync(path.join(root, f));
const size = (f) => { const b = readFileSync(path.join(root, f)); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
const TARGET = 36; // new apps must aim at this Android level (since 31 August 2026)
const BAD_WORDS = /\bno ads\b|ad-free|free forever|#1\b|number one|top rated|download now|guarantee|\bcure[sd]?\b|burn (belly )?fat|detox/i;
const code = (dir) => (has(dir) ? readdirSync(path.join(root, dir), { recursive: true }).filter((x) => /\.(tsx?|js)$/.test(x)).map((x) => read(path.join(dir, x))).join('\n') : '');
const pages = async (url, name) => { if (offline) return ''; try { const r = await fetch(url), t = await r.text(); return r.ok && t.includes(name) ? '' : `privacy page not right (${r.status})`; } catch { return 'privacy page not reachable'; } };

const apps = [...readdirSync(path.join(root, 'games')).filter((d) => has(`games/${d}/app.json`)).map((d) => ({ d: `games/${d}`, guide: `games/${d}/PLAY_STORE.md` })), { d: 'fitness', guide: 'fitness/PLAY_STORE.md', health: true, app: true }, { d: 'mobile', guide: 'PLAY_STORE.md', app: true, online: true, health: true }];
const packages = new Set();
let wrong = 0;
for (const a of apps) {
  const e = JSON.parse(read(`${a.d}/app.json`)).expo, bad = [], need = (ok, text) => { if (!ok) bad.push(text); };
  const guide = has(a.guide) ? read(a.guide) : '', src = code(`${a.d}/src`), deps = Object.keys(JSON.parse(read(`${a.d}/package.json`)).dependencies);
  need(guide, 'no store guide');
  need(e.android?.package && !packages.has(e.android.package), 'package name missing or used twice');
  packages.add(e.android?.package);
  need((e.android?.blockedPermissions ?? []).some((p) => p.endsWith('AD_ID')), 'advertising ID permission is not blocked');
  need(!deps.some((x) => /ads|analytics|purchases|sentry|location|contacts|camera/.test(x)), 'a package that needs another data safety answer');
  for (const word of ['Content rating', 'Target audience', 'Data safety', 'Privacy policy', 'Health', 'Trader', 'closed test']) need(guide.toLowerCase().includes(word.toLowerCase()), `guide does not explain: ${word}`);
  const gradle = `${a.d}/node_modules/react-native/gradle/libs.versions.toml`;
  if (has(gradle)) need(Number(read(gradle).match(/targetSdk = "(\d+)"/)?.[1]) >= TARGET, `must target Android level ${TARGET}`);
  if (a.app) need(JSON.stringify(e.plugins).includes('enableMinifyInReleaseBuilds'), 'code shrinking is off (needed for apps with more than 10 MB of code)');
  if (!a.online) {
    need(e.android?.allowBackup === false, 'allowBackup must be false');
    const blocks = [...guide.matchAll(/```\n([\s\S]*?)\n```/g)].map((m) => m[1]).filter((x) => !/npx |eas /.test(x)), title = guide.match(/\| App name \| `([^`]*)`/)?.[1] ?? '';
    const full = guide.match(/Full description[^\n]*\n+```\n([\s\S]*?)\n```/)?.[1] ?? blocks[1] ?? '';
    need(title && title.length <= 30, `title has ${title.length} letters (1 to 30)`);
    need(blocks[0] && blocks[0].length <= 80, `short description has ${blocks[0]?.length ?? 0} letters (1 to 80)`);
    need(full && full.length <= 4000, `full description has ${full.length} letters (1 to 4000)`);
    // the safety sentence “does not diagnose, treat, cure, or prevent …” is wanted; “cure” anywhere else is not
    const word = `${title}\n${blocks[0]}\n${full}`.replace(/does not diagnose, treat, cure,? or prevent/i, '').match(BAD_WORDS);
    need(!word, `risky words in the store text: ${word?.[0]}`);
    const s = `${a.d}/store-assets`;
    need(has(`${s}/play-icon-512.png`) && size(`${s}/play-icon-512.png`) === '512x512', 'icon 512x512');
    need(has(`${s}/feature-graphic-1024x500.png`) && size(`${s}/feature-graphic-1024x500.png`) === '1024x500', 'feature graphic 1024x500');
    const shots = has(`${s}/screenshots`) ? readdirSync(path.join(root, s, 'screenshots')).filter((x) => x.endsWith('.png')) : [];
    need(shots.length >= 4 && shots.length <= 8, `${shots.length} screenshots (4 to 8)`);
    need(shots.every((x) => ['1080x1920', '1920x1080'].includes(size(`${s}/screenshots/${x}`))), 'screenshot size');
    const link = guide.match(/https:\/\/[^\s`)]*\/privacy/)?.[0] ?? '';
    need(link && src.includes(link), 'the same privacy link must be in the guide and in the app');
    if (link) { const p = await pages(link, e.name); need(!p, p); }
    if (a.health) for (const t of [guide, src]) need(/not a medical device/i.test(t), '“not a medical device” text');
  } else for (const u of ['privacy', 'terms', 'delete-account']) { const p = await pages(`https://web-five-tau-42.vercel.app/${u}`, e.name); need(!p, `${u}: ${p}`); }
  wrong += bad.length;
  console.log(`${bad.length ? 'FIX ' : 'OK  '}${e.name}${bad.map((b) => `\n      - ${b}`).join('')}`);
}
console.log(wrong ? `${wrong} things to fix` : `All ${apps.length} apps pass the Play Store check`);
process.exitCode = wrong ? 1 : 0;

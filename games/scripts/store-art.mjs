// Makes the Play Store pictures of a game from raw screenshots:
//   node games/scripts/store-art.mjs <game> <folder with raw .png screenshots>
// The words and colours are in <game>/store-assets/slides.json:
//   { "title", "wide": false, "slides": [[raw name, title, line under it, colour 1, colour 2], …], "banner": "html drawn over feature-base.png" }
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [game, raw] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '..', game), out = path.join(root, 'store-assets');
const cfg = JSON.parse(readFileSync(path.join(out, 'slides.json'), 'utf8'));
const png = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
const ICON = png(path.join(root, 'assets/icon.png'));
const font = '<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&display=swap" rel="stylesheet">';
const page = (body, w, h) => `<!doctype html><html><head><meta charset="utf-8">${font}<style>*{margin:0}html,body{width:${w}px;height:${h}px;overflow:hidden;font-family:Fredoka,sans-serif;color:#fff}</style></head><body>${body}</body></html>`;
const PORT = 9391;
const proc = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, `--user-data-dir=${path.join(os.tmpdir(), 'store-' + Date.now())}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let targets = [];
for (let i = 0; i < 40 && !targets.length; i++) { await sleep(250); try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (waiting.has(m.id)) { waiting.get(m.id)(m.result); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise((res) => { waiting.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
await send('Page.enable');
async function render(html, w, h, file) {
  const tmp = path.join(os.tmpdir(), 'store-' + Date.now() + '.html');
  writeFileSync(tmp, html);
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file:///' + tmp.replace(/\\/g, '/') });
  await sleep(1300);
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  writeFileSync(file, Buffer.from(data, 'base64'));
  console.log('saved', path.basename(file));
}
const back = (c1, c2) => `body{background:radial-gradient(900px 700px at 80% 10%,${c2},transparent 70%),linear-gradient(165deg,${c1},${c1} 55%,#0c0a24);position:relative}`;
const brand = `<div class="brand"><img src="${ICON}">${cfg.title}</div>`;
const tall = ([name, title, sub, c1, c2]) => page(`<style>${back(c1, c2)}
.head{position:absolute;top:84px;left:0;right:0;text-align:center;padding:0 50px}
.brand{display:inline-flex;align-items:center;gap:12px;font-weight:600;font-size:32px;padding:10px 24px 10px 12px;border-radius:999px;background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.3);margin-bottom:34px}.brand img{width:48px;height:48px;border-radius:14px}
h1{font-weight:700;font-size:100px;line-height:1.02;letter-spacing:-1px;text-shadow:0 6px 28px rgba(0,0,0,.25)}p{font-weight:600;font-size:38px;margin-top:24px;opacity:.94}
.phone{position:absolute;left:50%;top:545px;width:636px;margin-left:-318px;border-radius:84px;padding:18px;background:linear-gradient(160deg,#3a3470,#14112e);box-shadow:0 0 0 2px rgba(255,255,255,.2) inset,0 50px 120px rgba(0,0,0,.5)}.phone img{display:block;width:100%;border-radius:68px}</style>
<div class="head">${brand}<h1>${title}</h1><p>${sub}</p></div><div class="phone"><img src="${png(path.join(raw, name + '.png'))}"></div>`, 1080, 1920);
const wide = ([name, title, sub, c1, c2]) => page(`<style>${back(c1, c2)}
.head{position:absolute;left:90px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center}
.brand{align-self:flex-start;display:inline-flex;align-items:center;gap:12px;font-weight:600;font-size:30px;padding:10px 24px 10px 12px;border-radius:999px;background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.3);margin-bottom:34px}.brand img{width:46px;height:46px;border-radius:14px}
h1{font-weight:700;font-size:92px;line-height:1.02;letter-spacing:-1px}p{max-width:570px;font-weight:600;font-size:36px;margin-top:24px;opacity:.94;line-height:1.25}
.phone{position:absolute;right:70px;top:50%;width:1080px;margin-top:-262px;border-radius:70px;padding:18px;background:linear-gradient(160deg,#3a3470,#14112e);box-shadow:0 0 0 2px rgba(255,255,255,.2) inset,0 50px 120px rgba(0,0,0,.5)}.phone img{display:block;width:100%;border-radius:54px}</style>
<div class="head">${brand}<h1>${title}</h1><p>${sub}</p></div><div class="phone"><img src="${png(path.join(raw, name + '.png'))}"></div>`, 1920, 1080);
mkdirSync(path.join(out, 'screenshots'), { recursive: true });
for (const [i, s] of cfg.slides.entries()) await render((cfg.wide ? wide : tall)(s), cfg.wide ? 1920 : 1080, cfg.wide ? 1080 : 1920, path.join(out, 'screenshots', `${String(i + 1).padStart(2, '0')}-${s[0].replace(/^\d+-/, '')}.png`));
await render(page(`<style>body{background:url(${png(path.join(out, 'feature-base.png'))}) 0 0/1024px 500px}</style>${cfg.banner}`, 1024, 500), 1024, 500, path.join(out, 'feature-graphic-1024x500.png'));
ws.close();
proc.kill();
process.exit(0);

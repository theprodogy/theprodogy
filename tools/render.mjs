// Draws the README pictures into assets/d/, then: node tools/build-readme.mjs
// Needs playwright-core (PLAYWRIGHT_CORE=file://.../index.mjs or installed), a Chromium (CHROMIUM=path to its exe) and Python with Pillow.
// Look and code from github.com/winchxyz (MIT, tools/site/LICENSE). Data: tools/site/assets/winch.js
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!fs.existsSync(path.join(ROOT, 'tools', 'site', 'assets', 'winch.js'))) throw new Error('needs tools/site/assets/winch.js');
const layout = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'readme.json'), 'utf8'));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const out = path.join(ROOT, 'assets', 'd');
const tmp = path.join(out, '_png');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const errors = [];
const watch = page => {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(`failed: ${r.url()}`));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
};

{ // the widget: the site's own hero, lit and still, on a clear background
  const ctx = await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  watch(page);
  await page.goto(`${ORIGIN}/tools/site/index.html?card=hero`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready, null, { timeout: 15000 });
  await page.locator('.page').screenshot({ path: path.join(tmp, 'hero.png'), omitBackground: true });
  await ctx.close();
  console.log('hero');
}

const ctx = await browser.newContext({ viewport: { width: 1400, height: 1400 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
watch(page);
await page.goto(`${ORIGIN}/tools/tiles.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready, null, { timeout: 15000 });
async function shot(name, spec) {
  await page.evaluate(s => window.render(s), spec);
  await page.locator('#stage > *').screenshot({ path: path.join(tmp, `${name}.png`), omitBackground: true });
}

for (const theme of ['light', 'dark']) await shot(`head-${theme}`, { kind: 'head', theme });
let n = 0;
for (const [id, rows] of Object.entries(layout.sections)) {
  for (const theme of ['light', 'dark']) await shot(`s-${id}-${theme}`, { kind: 'section', id, theme });
  for (const row of rows) {
    for (const [i, pid] of row.entries()) {
      if (id === 'games') await shot(pid, { kind: 'game', id: pid });
      else await shot(pid, { kind: 'card', id: pid, size: row.length === 3 && i === 0 ? 'L' : 'W' });
      n++;
    }
  }
  console.log(id);
}
await browser.close();
server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

execFileSync('python', [path.join(ROOT, 'tools', 'to_webp.py'), tmp, out], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${n} cards and tiles in assets/d/`);

// What a visitor gets: the page is opened in a real browser, served the way GitHub Pages serves it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

let server, browser, origin;
before(async () => {
  server = http.createServer(async (req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, name.endsWith('/') ? name + 'index.html' : name);
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

async function open({ width, height, still = true }) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: still ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  const requests = [];
  page.on('response', (r) => requests.push({ url: r.url(), status: r.status() }));
  await page.goto(origin + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { page, requests, close: () => context.close() };
}

const SHEET = [
  'VIEW A · IDENTITY', 'think first, then do.', 'KAZIM ANIL AYDIN', 'ENGINEER · DEVELOPER · THINKER',
  'FIG. 1 · PROCESS FLOW, ASME CHART SYMBOLS',
  '01', 'THINK', '02', 'DESIGN', '03', 'BUILD', '04', 'SHIP', '05', 'LEARN', 'REPEAT',
  'BILL OF MATERIALS', 'ITEM', 'GROUP', 'PARTS', 'QTY',
  '1', 'Frontend', 'JavaScript, TypeScript, Vue, Nuxt, React', '5',
  '2', 'Backend', 'Node.js, Express, Python, Flask, Go', '5',
  '3', 'Data', 'MySQL, PostgreSQL, MongoDB, R, Jupyter', '5',
  '4', 'Systems', 'macOS, Windows, Linux, Git, Bash', '5',
  '120', '100', 'EAR ×2', 'FIG. 2 · WHITE RABBIT',
  'GENERAL NOTES',
  'FIELD: INDUSTRIAL ENGINEERING.',
  'EDUCATION: ORDU, ONDOKUZ MAYIS, AMASYA AND VILNIUS UNIVERSITIES.',
  'INTERESTS: AI, DATA MINING, ROBOTICS, CRYPTOGRAPHY, ELECTRONICS.',
  'OFF DUTY: RAP AND HIP-HOP, SCI-FI FILMS, TRAVEL, NATURE AND THE SEASIDE.',
  'follow the white rabbit (fig. 2)',
  'TITLE', 'THINK & DO', 'DRAWN BY', 'K. A. AYDIN', 'LOCATION', 'TÜRKİYE',
  'REFERENCES', 'LINKEDIN', 'MEDIUM', 'GITHUB',
  'DWG NO.', 'KAA-01', 'SINCE', '2016', 'SHEET', '1 OF 1', 'REV', 'A',
];

const words = () => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const out = [];
  for (let node; (node = walker.nextNode());) {
    if (node.parentElement.closest('script,style')) continue;
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    if (text) out.push(text);
  }
  return out;
};

test('the page says what the approved sheet says, and nothing else', async () => {
  const { page, close } = await open({ width: 1440, height: 900 });
  assert.deepEqual(await page.evaluate(words), SHEET);
  await close();
});

test('the references open LinkedIn, Medium and GitHub', async () => {
  const { page, close } = await open({ width: 1440, height: 900 });
  const links = await page.$$eval('a', (all) => all.map((a) => [a.textContent.trim(), a.href]));
  assert.deepEqual(links, [
    ['LINKEDIN', 'https://www.linkedin.com/in/kazimanilaydin'],
    ['MEDIUM', 'https://medium.com/@kazimanilaydin'],
    ['GITHUB', 'https://github.com/kazimanilaydin'],
  ]);
  await close();
});

test('in a narrow desktop window the sheet has the size of the approved design, centred on the page', async () => {
  const { page, close } = await open({ width: 1100, height: 900 });
  const box = await page.$eval('.sheet', (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height]; });
  assert.deepEqual(box, [126, 24, 848, 1232]);
  await close();
});

for (const [width, height] of [[1440, 800], [1920, 1000], [1280, 720], [1366, 650], [1536, 730], [2560, 1300], [1200, 620]]) {
  test(`a ${width}x${height} screen is filled by one landscape sheet, with nothing to scroll`, async () => {
    const { page, close } = await open({ width, height });
    const found = await page.evaluate(() => {
      const r = document.querySelector('.sheet').getBoundingClientRect();
      const inside = [...document.querySelectorAll('.identity, .process, .parts, .notes-col, .title-block')].every((v) => { const b = v.getBoundingClientRect(); return b.top >= r.top && b.bottom <= r.bottom && b.left >= r.left && b.right <= r.right; });
      const apart = (a, b) => { const p = document.querySelector(a).getBoundingClientRect(), q = document.querySelector(b).getBoundingClientRect(); return p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top; };
      return { left: Math.round(r.left), right: Math.round(innerWidth - r.right), top: Math.round(r.top), bottom: Math.round(innerHeight - r.bottom),
        scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth, inside,
        apart: apart('.process', '.parts') && apart('.identity', '.parts') && apart('.parts', '.title-block') && apart('.process', '.notes-col') && apart('.notes-col', '.title-block') };
    });
    assert.ok(found.left >= 16 && found.left <= 40 && found.right >= 16 && found.right <= 40, JSON.stringify(found));
    assert.deepEqual([found.top, found.bottom, found.scrolls, found.inside, found.apart], [24, 24, false, true, true], JSON.stringify(found));
    await close();
  });
}

for (const width of [320, 390, 768]) {
  test(`at ${width}px nothing scrolls sideways or leaves the frame`, async () => {
    const { page, close } = await open({ width, height: 800 });
    const found = await page.evaluate(() => {
      const frame = document.querySelector('.frame').getBoundingClientRect();
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode());) {
        if (!node.nodeValue.trim() || node.parentElement.closest('script,style')) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.left < frame.left - 0.5 || r.right > frame.right + 0.5) out.push(node.nodeValue.trim());
      }
      return out;
    });
    assert.deepEqual(found, []);
    await close();
  });
}

const hidden = () => [...document.querySelectorAll('body *')].filter((el) => {
  if (el.closest('script,style,.token,.cross,.coord,.pick') || !el.getClientRects().length) return false;
  const s = getComputedStyle(el);
  return Number(s.opacity) < 1 || (s.clipPath !== 'none' && /100%/.test(s.clipPath)) || /matrix\(0, 0,/.test(s.transform)
    || (s.strokeDasharray === '1px' || s.strokeDasharray === '1') && parseFloat(s.strokeDashoffset) !== 0;
}).map((el) => el.className.baseVal ?? el.className ?? el.tagName);

test('with motion reduced the whole sheet is there at once, and nothing moves', async () => {
  const { page, close } = await open({ width: 1440, height: 900 });
  assert.deepEqual(await page.evaluate(hidden), []);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.equal(await page.$eval('.token', (el) => getComputedStyle(el).display), 'none');
  await close();
});

test('the sheet has drawn itself completely once it has been scrolled through', async () => {
  const { page, close } = await open({ width: 1100, height: 900, still: false });
  await page.waitForTimeout(4000);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(1500);
  assert.deepEqual(await page.evaluate(hidden), []);
  await close();
});

test('the lower views are inked as they scroll into sight', async () => {
  const { page, close } = await open({ width: 1100, height: 500, still: false });
  const drawn = () => page.$eval('.fig2 .ink', (el) => 1 - parseFloat(getComputedStyle(el).strokeDashoffset));
  assert.equal(await drawn(), 0);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  assert.equal(await drawn(), 1);
  await close();
});

test('the pointer carries a crosshair that reads its position and measures what it is over', async () => {
  const { page, close } = await open({ width: 1100, height: 900, still: false });
  await page.waitForTimeout(3500);
  await page.mouse.move(126 + 400, 24 + 300);
  assert.equal(await page.$eval('.coord', (el) => el.textContent), 'X 0400  Y 0300');
  await page.hover('.station:nth-child(2) .box');
  assert.match(await page.$eval('.coord', (el) => el.textContent), /W 84  H 104$/);
  await page.waitForTimeout(300);
  assert.equal(await page.$eval('.pick', (el) => getComputedStyle(el).opacity), '1');
  await close();
});

test('on a scaled landscape sheet the crosshair still reads sheet units under the pointer', async () => {
  const { page, close } = await open({ width: 1920, height: 1000, still: false });
  await page.waitForTimeout(3500);
  const r = await page.$eval('.sheet', (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.width]; });
  const scale = r[2] / 1560;
  await page.mouse.move(r[0] + 400 * scale, r[1] + 300 * scale);
  assert.match(await page.$eval('.coord', (el) => el.textContent), /^X 0400  Y 0300/);
  const line = await page.$eval('.cross.v', (el) => el.getBoundingClientRect().left);
  assert.ok(Math.abs(line - (r[0] + 400 * scale)) < 1.5, String(line));
  await close();
});

test('a step that is clicked calls the token to it', async () => {
  const { page, close } = await open({ width: 1440, height: 900, still: false });
  await page.waitForTimeout(3000);
  await page.click('.station:nth-child(4) .box');
  await page.waitForTimeout(900);
  const [token, step] = await page.evaluate(() => ['.token', '.station:nth-child(4) svg'].map((s) => {
    const r = document.querySelector(s).getBoundingClientRect(); return Math.round(r.left + r.width / 2); }));
  assert.equal(token, step);
  await close();
});

test('the rabbit keeps an eye on the pointer', async () => {
  const { page, close } = await open({ width: 1440, height: 900, still: false });
  await page.mouse.move(400, 400);
  assert.notEqual(await page.$eval('.eye', (el) => getComputedStyle(el).transform), 'none');
  await close();
});

test('on a touch screen there is no crosshair', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(origin + '/', { waitUntil: 'networkidle' });
  assert.equal(await page.$('.cross'), null);
  await context.close();
});

test('the page brings its own fonts and asks nothing of other servers', async () => {
  const { page, requests, close } = await open({ width: 1440, height: 900 });
  assert.deepEqual(requests.filter((r) => !r.url.startsWith(origin) || r.status !== 200), []);
  const faces = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`).sort());
  assert.deepEqual(faces, ['Barlow Condensed 500', 'Barlow Condensed 600', 'Barlow Condensed 700', 'Caveat 700', 'DM Mono 400', 'DM Mono 500']);
  await close();
});

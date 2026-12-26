// Exports one still picture (a "plate") of every chapter, and the picture that a shared link shows.
// Build the site first (npm run build), then: node scripts/plates/export.mjs [ch8 ch9 share ...]
// Without names it makes all of them. Which step stands for a chapter is written in steps.json.
// Result: public/plates/<chapter>.webp (large), public/plates/<chapter>-small.webp, public/share/<chapter>.jpg
// (what a shared link to the chapter shows) and public/share.jpg (what a link to the home page shows)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4391;
const root = new URL('../../', import.meta.url);
const steps = JSON.parse(await readFile(new URL('scripts/plates/steps.json', root), 'utf8'));
const { chapters } = JSON.parse(await readFile(new URL('src/data/aion-core/chapters.json', root), 'utf8'));
const titleFont = await readFile(new URL('assets/fonts/Fraunces-Variable-latin.woff2', root), 'base64');
const textFont = await readFile(new URL('assets/fonts/Aion-Text-Variable-latin.woff2', root), 'base64');
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : [...Object.keys(steps), 'share'];

/** The layout size of a plate. The pages lay the living scene out in the same size, so that both cover each other. */
const PLATE = { width: 640, height: 480 };
/** Name, width in pixels and quality of the two files of a plate. */
const FILES = [
  ['', 1600, 0.82],
  ['-small', 960, 0.8],
];

/** The card of a chapter: its number and title on the left, its plate on the right. */
const CARD = `
  @font-face { font-family: 'Aion Fraunces'; src: url(data:font/woff2;base64,${titleFont}) format('woff2'); font-weight: 100 900; }
  @font-face { font-family: 'Aion Text'; src: url(data:font/woff2;base64,${textFont}) format('woff2'); font-weight: 400 600; }
  body { margin: 0; background: #000; }
  .card { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #000; color: #f4f0e8; }
  .card img { position: absolute; top: 0; right: 0; width: 840px; height: 630px; }
  .card::after { content: ''; position: absolute; top: 0; left: 360px; width: 1px; height: 630px; background: #8f7a3c; }
  .card div { position: absolute; inset: 0 auto 0 0; box-sizing: border-box; width: 360px; padding: 52px 34px 48px 52px; display: flex; flex-direction: column; }
  .card span { color: #d4af37; font: 500 132px/0.9 'Aion Fraunces', 'Instrument Serif', Georgia, serif; }
  .card h1 { margin: 34px 0 0; font: 500 42px/1.14 'Aion Fraunces', 'Instrument Serif', Georgia, serif; letter-spacing: 0; text-wrap: balance; }
  .card p { margin: auto 0 0; color: #cfc8ba; font: 400 27px/1.3 'Aion Text', Georgia, serif; }
`;

/** The cover without its links and controls: large words on the left, the god and his wheel on the right. */
const SHARE = `
  .app-nav, .skip-link, .opening__links, .aion-scene > button, .aion-scene__line, .aion-scene__hint, .aion-scene__caption, .aion-scene__steps { display: none !important; }
  .app-shell { --guided-header: 0px !important; }
  .opening { height: 630px !important; overflow: hidden; }
  .opening__picture { flex: none !important; width: 660px !important; height: 698px !important; }
  .opening__words { flex: 1 1 0 !important; padding: 0 0 14px 64px !important; }
  .opening h1 { font-size: 200px !important; }
  .opening__sentence { max-width: none !important; margin-top: 26px !important; color: #f4f0e8 !important; font-size: 42px !important; line-height: 1.28 !important; }
`;

const server = spawn('node_modules/.bin/vite', ['preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });

async function exportPlate(browser, id) {
  const page = await browser.newPage({ viewport: PLATE, deviceScaleFactor: 2.5, reducedMotion: 'reduce' });
  await page.goto(`http://127.0.0.1:${PORT}/plate/${id}/${steps[id]}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.plate-page[data-state="ready"]');
  await page.waitForTimeout(300);
  const shot = await page.screenshot({ type: 'png' });
  for (const [end, width, quality] of FILES) {
    const webp = await page.evaluate(
      async ([png, wide, good]) => {
        const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: Math.round((wide * picture.height) / picture.width) });
        const pen = canvas.getContext('2d');
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', good).split(',')[1];
      },
      [shot.toString('base64'), width, quality],
    );
    await writeFile(new URL(`public/plates/${id}${end}.webp`, root), Buffer.from(webp, 'base64'));
    console.log(`${id}${end}`, width, Math.round((webp.length * 3) / 4 / 1024), 'KB');
  }
  await page.close();
}

async function exportCard(browser, id) {
  const chapter = chapters.find((one) => one.id === id);
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const plate = await readFile(new URL(`public/plates/${id}.webp`, root), 'base64');
  await page.setContent(`<!doctype html><html lang="en"><head><style>${CARD}</style></head><body><div class="card"><img alt="" src="data:image/webp;base64,${plate}"><div><span>${chapter.order}</span><h1>${chapter.title}</h1><p>Aion,<br>a living picture book</p></div></div></body></html>`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const shot = await page.screenshot({ path: `public/share/${id}.jpg`, type: 'jpeg', quality: 84 });
  console.log(`share/${id}`, 1200, Math.round(shot.length / 1024), 'KB');
  await page.close();
}

async function exportShare(browser) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await page.addInitScript((css) => {
    const add = () => document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    if (document.head) add();
    else document.addEventListener('DOMContentLoaded', add);
  }, SHARE);
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.opening__picture[data-state="ready"]');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  const shot = await page.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log('share', 1200, Math.round(shot.length / 1024), 'KB');
  await page.close();
}

try {
  for (let i = 0; i < 80; i += 1) {
    if (await fetch(`http://127.0.0.1:${PORT}/`).then(() => true, () => false)) break;
    await new Promise((done) => setTimeout(done, 250));
  }
  await mkdir(new URL('public/plates/', root), { recursive: true });
  await mkdir(new URL('public/share/', root), { recursive: true });
  const browser = await chromium.launch();
  for (const id of wanted) {
    if (id === 'share') await exportShare(browser);
    else if (steps[id]) {
      await exportPlate(browser, id);
      await exportCard(browser, id);
    }
    else console.log(id, 'has no step in steps.json');
  }
  await browser.close();
} finally {
  server.kill();
}

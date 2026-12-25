import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { PAGES } from '../route-heads.mjs';
import { checkChapters } from './guided-chapter.mjs';
import { chapterPath, chapters, checkPlates, desktop, openPage, phone, plateSteps, routes, runSuite, visit } from './page-frame.mjs';

const base = '/' + (process.env.PAGES_BASE || 'aion-visualization').replace(/^\/+|\/+$/g, '');
const pages = [
  { route: '/' },
  ...PAGES.map(([route, title, description]) => ({ route, title, description })),
  ...chapters.map(({ id, title, question }) => ({ route: chapterPath(id), id, title, description: question })),
];

async function checkHeads({ browser, failures }) {
  const page = await browser.newPage();
  const titles = new Set();
  const descriptions = new Set();
  for (const { route, id, title, description } of pages) {
    const file = path.join('dist', route, 'index.html');
    const report = (message) => failures.push(file + ' ' + message);
    const html = await readFile(file, 'utf8').catch(() => null);
    if (!html) {
      report('missing built HTML');
      continue;
    }
    // Read what a link preview sees before any scripts run.
    const head = await page.evaluate((html) => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const meta = Object.fromEntries([...doc.head.querySelectorAll('meta')].map((node) =>
        [node.name || node.getAttribute('property'), node.content.trim()]));
      return { ...meta, title: doc.title.trim(), icon: doc.querySelector('link[rel=icon]')?.getAttribute('href') };
    }, html);
    if (!head.title || titles.has(head.title) || (title && head.title !== 'Aion: ' + title)) report('missing, duplicate or wrong title');
    if (!head.description || descriptions.has(head.description) || (description && head.description !== description)) {
      report('missing, duplicate or wrong description');
    }
    titles.add(head.title);
    descriptions.add(head.description);
    if (head.icon !== base + '/icon.svg') report('icon is outside the Pages base: ' + head.icon);
    const picture = id ? '/share/' + id + '.jpg' : '/share.jpg';
    if (head['og:url'] !== 'https://aion-jung.vercel.app' + route) report('incorrect share URL');
    for (const type of ['og', 'twitter']) {
      if (head[type + ':image'] !== 'https://aion-jung.vercel.app' + picture) report(type + ' share picture should be ' + picture);
      if (!head[type + ':title'] || (title && head[type + ':title'] !== head.title)) report(type + ' title is missing or incorrect');
      if (!head[type + ':description'] || (description && head[type + ':description'] !== description)) report(type + ' description is missing or incorrect');
    }
    const image = await stat(path.join('dist', picture)).catch(() => null);
    if (!image?.isFile() || !image.size) report('missing share picture in dist' + picture);
  }
  await page.close();
}

async function checkImages(page, report, baseUrl) {
  const files = Object.keys(plateSteps).flatMap((id) => ['/plates/' + id + '-small.webp', '/plates/' + id + '.webp']);
  const icon = await page.locator('link[rel=icon]').getAttribute('href');
  const failed = await page.evaluate(async (urls) => {
    const loaded = await Promise.all(urls.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode().catch(() => {});
      return image.naturalWidth > 0;
    }));
    return urls.filter((_, i) => !loaded[i]);
  }, [icon, ...files.map((file) => baseUrl + file)]);
  for (const url of failed) report('image did not load under the Pages base: ' + url);
}

// Serve directory indexes for clean URLs, including legacy redirect destinations.
const directories = {
  name: 'pages-directories',
  configurePreviewServer(server) {
    server.middlewares.use((request, response, next) => {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname.startsWith(base + '/') && !path.extname(url.pathname)) {
        request.url = path.posix.join(url.pathname, 'index.html') + url.search;
      }
      next();
    });
  },
};

await runSuite('Pages artifact', process.env.PAGES_ARTIFACT_SMOKE_PORT || 4188, async (site) => {
  await checkHeads(site);
  for (const viewport of [desktop, phone]) {
    await visit(site, routes, viewport, async (page, report, route) => {
      if (route === '/' || route === '/chapters') await checkPlates(page, site.baseUrl, report);
      if (route === '/' && viewport === desktop) await checkImages(page, report, site.baseUrl);
    });
    site.failures.push(...await checkChapters(site.browser, site.baseUrl, viewport));
  }
  await visit(site, '/chapters', desktop, async (page, report) => {
    await openPage(page, site.baseUrl, chapterPath('ch7'), report, '/chapters/chapter-7.html');
    await openPage(page, site.baseUrl, chapterPath('ch8'), report, '/journey/chapter/index.html?id=ch8');
  });
}, base, [directories]);

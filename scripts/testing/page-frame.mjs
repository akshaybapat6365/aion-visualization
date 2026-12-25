import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

export const desktop = { width: 1440, height: 1000 };
export const tablet = { width: 820, height: 1180 };
export const phone = { width: 390, height: 844 };
export const narrow = { width: 320, height: 568 };
export const viewports = [desktop, tablet, phone, narrow];
export const routes = ['/', '/chapters', '/atlas', '/timeline', '/symbols', '/about'];
export const chapterPath = (id) => '/journey/chapter/' + id;
export const plateSteps = JSON.parse(await readFile(new URL('../plates/steps.json', import.meta.url)));
const data = JSON.parse(await readFile(new URL('../../src/data/aion-core/chapters.json', import.meta.url)));
const content = JSON.parse(await readFile(new URL('../../src/data/aion-core/chapter-content.json', import.meta.url)));
export const chapters = data.chapters.sort((a, b) => a.order - b.order).map((chapter) => ({
  ...chapter,
  path: chapterPath(chapter.id),
  question: content.chapters.find(({ id }) => id === chapter.id).question,
}));
export const chapterIds = chapters.map(({ id }) => id);

export function watchPage(page, report) {
  const events = {
    console(message) {
      if (message.type() === 'error') report('console error: ' + message.text());
    },
    pageerror(error) {
      report('page error: ' + error.message);
    },
    response(response) {
      if (response.status() >= 400) report('HTTP ' + response.status() + ' for ' + response.url());
    },
    requestfailed(request) {
      const reason = request.failure()?.errorText;
      if (reason !== 'net::ERR_ABORTED') report(reason + ' for ' + request.url());
    },
  };
  for (const [event, handler] of Object.entries(events)) page.on(event, handler);
  return () => {
    for (const [event, handler] of Object.entries(events)) page.off(event, handler);
  };
}

const titles = new Map();
const pages = routes.map((path) => ({ path }));
const book = chapters.map(({ id, path, title, order, question }) => ({ id, path, title, order, question }));

export async function checkFrame(page, baseUrl, route, report) {
  const chapter = chapters.find(({ id }) => route === chapterPath(id));
  const previous = [...titles].filter(([, path]) => path !== route).map(([title]) => title);
  if (previous.includes(await page.title())) {
    await page.waitForFunction((old) => !old.includes(document.title), previous, { timeout: 1_500 }).catch(() => {});
  }
  const title = (await page.title()).trim();
  if (!title) report('missing document title');
  else if (titles.has(title) && titles.get(title) !== route) report('shares its title with ' + titles.get(title));
  else titles.set(title, route);
  if (chapter && title !== 'Aion: ' + chapter.title) report('wrong chapter title: ' + title);

  const problems = await page.evaluate(({ baseUrl, route, chapter, pages, book }) => {
    const errors = [];
    const find = (selector) => document.querySelector(selector);
    const visible = (node) => Boolean(node?.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      && node.getBoundingClientRect().width && node.getBoundingClientRect().height);
    const path = location.pathname.replace(/\/$/, '');
    if (path !== new URL(baseUrl + route).pathname.replace(/\/$/, '')) errors.push('landed on ' + location.pathname);
    if (!document.documentElement.lang) errors.push('missing document language');
    if (document.querySelectorAll('main, [role=main]').length !== 1 || !visible(find('main#main-content'))) {
      errors.push('expected one visible main landmark');
    }
    if (!find('.skip-link[href="#main-content"]')) errors.push('skip link does not lead to main content');
    if (!chapter) {
      const h1 = find('main h1');
      if (document.querySelectorAll('h1').length !== 1 || !visible(h1) || !h1.textContent.trim()) {
        errors.push('expected exactly one visible h1 with text');
      }
    }
    const header = find('header.app-nav');
    if (!visible(header) || document.querySelectorAll('header.app-nav').length !== 1) {
      errors.push('expected one visible site header');
      return errors;
    }
    const matches = (href, path) => href?.replace(/\/$/, '') === (baseUrl + path).replace(/\/$/, '');
    const brand = header.querySelector('.app-nav__brand');
    if (!visible(brand) || !matches(brand.href, '/')) errors.push('missing link home in header');
    const menu = header.querySelector('button.app-nav__menu[aria-controls="app-nav-links"]');
    const jump = header.querySelector('button.chapter-jump[aria-controls="chapter-list"]');
    const nav = header.querySelector('nav#app-nav-links[aria-label="Pages"]');
    const list = header.querySelector('nav#chapter-list[aria-label="Chapters"]');
    const compact = innerWidth < 896;
    if (!nav || !menu || visible(menu) !== compact || visible(nav) === compact
        || menu.disabled || menu.ariaExpanded !== 'false') errors.push('primary navigation or Menu button is missing or in the wrong state');
    if (!visible(jump) || jump.disabled || jump.ariaExpanded !== 'false' || !list || visible(list)) {
      errors.push('chapter chooser is missing or not closed');
    }
    function links(panel, expected, current, label) {
      const items = [...panel.querySelectorAll('a[href]')];
      if (items.length !== expected.length) errors.push(label + ' has ' + items.length + ' links, expected ' + expected.length);
      expected.forEach(({ path, title }, i) => {
        const item = items[i];
        if (!matches(item?.href, path) || !item.textContent.trim() || (title && !item.textContent.includes(title))) {
          errors.push(label + ' link ' + (i + 1) + ' should lead to ' + path);
        }
        if (item && item.hasAttribute('aria-current') !== (current === path)) errors.push(label + ' marks the wrong page at ' + path);
      });
    }
    if (nav) links(nav, pages, chapter ? '/chapters' : route, 'Pages');
    if (list) links(list, book, chapter ? route : null, 'Chapters');
    const where = header.querySelector('.app-nav__where')?.textContent ?? '';
    const label = chapter ? 'Chapter ' + chapter.order + ' of ' + book.length : nav?.querySelector('[aria-current]')?.textContent;
    if (where !== (route === '/' ? '' : label)) errors.push('header does not identify the current page');
    return errors;
  }, { baseUrl, route, chapter, pages, book });
  problems.forEach(report);
}

export async function openPage(page, baseUrl, route, report, from = route) {
  const response = await page.goto(baseUrl + from, { waitUntil: 'domcontentloaded', timeout: 12_000 });
  if (response?.status() !== 200) report(from + ' returned HTTP ' + response?.status());
  if (from !== route) await page.waitForURL(baseUrl + route, { timeout: 5_000 });
  await page.locator('main#main-content').first().waitFor({ timeout: 6_000 });
  await page.locator('.guided-loading').first().waitFor({ state: 'detached', timeout: 6_000 });
  if (route === '/') {
    await page.locator('.opening .opening__picture[data-state=ready] .aion-scene').waitFor({ timeout: 8_000 });
    await page.locator('.frieze__strip').waitFor();
  }
  await page.evaluate(() => document.fonts.ready);
  await checkFrame(page, baseUrl, route, report);
}

export async function checkWidth(page, report) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const extra = Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - width;
    if (extra > 0) return 'page is ' + extra + 'px too wide';
    // A clipped body can mask a child that sticks out.
    for (const node of document.querySelectorAll('header.app-nav *, main :is(h1,h2,h3,p,a,button,input,select,textarea,img,section,article)')) {
      if (!(node instanceof HTMLElement) || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const box = node.getBoundingClientRect();
      if (box.width <= 1 || (box.left >= -1 && box.right <= width + 1)) continue;
      let parent = node.parentElement;
      while (parent !== document.body && getComputedStyle(parent).overflowX === 'visible') parent = parent.parentElement;
      if (parent === document.body) return node.outerHTML.slice(0, 90) + ' extends outside the window';
    }
    return '';
  });
  if (overflow) report('horizontal overflow: ' + overflow);
}

export async function visit(site, paths, viewport, inspect, options = {}) {
  const { browser, baseUrl, failures } = site;
  const page = await browser.newPage({ viewport, ...options });
  page.setDefaultTimeout(4_000);
  try {
    for (const route of [paths].flat()) {
      const report = (message) => failures.push(route + ' ' + viewport.width + 'x' + viewport.height + ' ' + message);
      const stop = watchPage(page, report);
      try {
        await openPage(page, baseUrl, route, report);
        await checkWidth(page, report);
        await inspect(page, report, route);
      } catch (error) {
        report(error.message);
      } finally {
        stop();
      }
    }
  } finally {
    await page.close();
  }
}

export async function checkAllPages(site, inspect) {
  await Promise.all(viewports.map((viewport) => visit(site, routes, viewport, inspect, { reducedMotion: 'reduce' })));
}

export async function runSuite(name, port, run, base = '', plugins = []) {
  const host = '127.0.0.1';
  const server = await preview({
    configFile: false, plugins, base: base + '/', appType: base ? 'mpa' : 'spa',
    preview: { host, port: Number(port), strictPort: false },
  });
  const failures = [];
  let browser;
  try {
    browser = await chromium.launch();
    const baseUrl = 'http://' + host + ':' + server.httpServer.address().port + base;
    await run({ browser, baseUrl, failures });
  } finally {
    await browser?.close();
    await server.close();
  }
  if (failures.length) {
    console.error([...new Set(failures)].join('\n'));
    process.exitCode = 1;
  } else console.log(name + ' passed.');
}

export async function expectDestination(page, baseUrl, path, report) {
  const arrived = await page.waitForURL(baseUrl + path, { timeout: 2_500 }).then(() => true, () => false);
  if (!arrived) throw new Error('expected ' + path + ', landed on ' + new URL(page.url()).pathname);
  await page.locator('main h1').first().waitFor();
  await page.locator('.guided-loading').first().waitFor({ state: 'detached' });
  await checkFrame(page, baseUrl, path, report);
}

export async function exerciseHeader(site, mode) {
  const keyboard = mode === 'keyboard';
  const touch = mode === 'touch';
  const viewport = touch ? phone : tablet;
  await visit(site, '/', viewport, async (page, fail) => {
    const report = (error) => fail(mode + ' ' + error);
    const press = (key) => page.keyboard.press(key);
    const activate = (target) => touch ? target.tap() : keyboard ? press('Enter') : target.click();
    async function focused(target, message) {
      if (!await target.evaluate((node) => node === document.activeElement)) report(message);
    }
    async function tabTo(target) {
      const count = await page.locator('a[href],button,input,select,[tabindex]').count();
      for (let i = 0; i <= count + 1; i++) {
        if (await target.evaluate((node) => node === document.activeElement)) return;
        await press('Tab');
      }
      throw new Error('Tab could not reach ' + target);
    }

    async function usePanel(name, selector, id, destination) {
      const button = page.locator(selector);
      const panel = page.locator(id);
      const links = panel.getByRole('link');
      const open = async () => {
        if (keyboard) await press('ArrowDown');
        else await activate(button);
        await panel.waitFor();
        if (await button.getAttribute('aria-expanded') !== 'true') report(name + ' did not announce opening');
        await focused(links.first(), name + ' did not focus its first link');
      };
      if (keyboard) await tabTo(button);
      await open();
      if (keyboard) {
        for (const [key, target] of [['End', links.last()], ['Home', links.first()], ['ArrowUp', links.last()], ['ArrowDown', links.first()]]) {
          await press(key);
          await focused(target, name + ' did not move focus with ' + key);
        }
      }
      await press('Escape');
      if (await panel.isVisible() || await button.getAttribute('aria-expanded') !== 'false') report('Escape did not close ' + name);
      await focused(button, 'Escape did not return focus to ' + name);
      await open();
      if (keyboard) {
        await press('ArrowRight');
        await focused(links.nth(1), name + ' did not focus the next link');
      }
      await activate(links.nth(1));
      await expectDestination(page, site.baseUrl, destination, report);
      if (await panel.isVisible()) report(name + ' stayed open after choosing a link');
    }
    await usePanel('Menu', '.app-nav__menu', '#app-nav-links', '/chapters');
    await usePanel('chapter chooser', '.chapter-jump', '#chapter-list', chapterPath('ch2'));
    if (keyboard) {
      await tabTo(page.locator('.chapter-jump'));
      await press('Enter');
      await focused(page.locator('#chapter-list a').nth(1), 'chapter chooser did not focus the current chapter');
      await press('Escape');
    }
  }, { hasTouch: touch, reducedMotion: keyboard ? 'reduce' : 'no-preference' });
}

export async function checkPlates(page, baseUrl, report) {
  const errors = await page.locator('main [data-card]').evaluateAll(async (cards, { book, baseUrl }) => {
    const problems = [];
    if (cards.length !== 14) problems.push('expected fourteen plates, found ' + cards.length);
    for (const [index, card] of cards.entries()) {
      const chapter = book[index];
      if (!chapter) break;
      const { id, title } = chapter;
      const links = card.querySelectorAll('a');
      const link = links[0];
      if (links.length !== 1 || link.href !== baseUrl + chapter.path || link.innerText.trim() !== title || !link.checkVisibility()) {
        problems.push(id + ' needs one correctly titled link to its chapter');
      }
      const question = card.querySelector('p');
      if (!question?.innerText.trim() || !question.checkVisibility()) problems.push(id + ' has no visible question');
      else if (question.textContent.trim() !== chapter.question) problems.push(id + ' shows the wrong question');
      const plate = card.querySelector('.plate');
      const img = plate?.querySelector('img');
      if (!plate?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !plate.offsetWidth || !plate.offsetHeight) {
        problems.push(id + ' plate is missing or hidden');
      } else if (img) {
        img.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        await img.decode().catch(() => {});
        const file = baseUrl + '/plates/' + id;
        if (!img.naturalWidth || !img.checkVisibility() || ![file + '-small.webp', file + '.webp'].includes(img.currentSrc)) {
          problems.push(id + ' plate did not load from ' + file + ' (naturalWidth ' + img.naturalWidth + ')');
        }
      } else {
        problems.push(id + ' shows no picture');
      }
    }
    return problems;
  }, { book, baseUrl });
  errors.forEach(report);
}

export async function checkStill(page, report) {
  const problem = await page.evaluate(async () => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return 'reduced motion was not enabled';
    const active = document.getAnimations().find((a) => a.playState === 'running' && a.effect.getTiming().duration > 1);
    if (active) return 'animation still runs with reduced motion: ' + (active.animationName || active.transitionProperty || active.effect.target.tagName);
    const sample = document.createElement('canvas');
    sample.width = 128;
    sample.height = 80;
    const ctx = sample.getContext('2d');
    function snapshot() {
      const images = Array.from(document.querySelectorAll('canvas'), (canvas) => {
        if (!canvas.width || !canvas.height) return '';
        ctx.clearRect(0, 0, 128, 80);
        ctx.drawImage(canvas, 0, 0, 128, 80);
        return sample.toDataURL();
      });
      const layout = [...document.querySelectorAll('body *')].map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return [x, y, width, height, node.scrollLeft, style.transform, style.opacity, style.backgroundPosition].join(',');
      });
      return [...layout, ...images];
    }
    // Let newly exposed, lazy artwork receive its first paint.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const before = snapshot();
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
    const after = snapshot();
    const changed = before.findIndex((value, index) => value !== after[index]);
    if (changed < 0 && before.length === after.length) return '';
    const nodes = document.querySelectorAll('body *');
    const node = nodes[changed] ?? document.querySelectorAll('canvas')[changed - nodes.length];
    return 'movement with reduced motion enabled on ' + (node?.getAttribute('class') || node?.tagName || 'canvas');
  });
  if (problem) report(problem);
}

// Sample the painted pixels, including transparency, without saving a screenshot.
export async function hasInk(target, rendered = false) {
  const png = rendered ? (await target.screenshot()).toString('base64') : null;
  return target.evaluate(async (node, png) => {
    if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !node.getBoundingClientRect().width) return false;
    if (png) {
      node = new Image();
      node.src = 'data:image/png;base64,' + png;
      await node.decode();
    }
    const sample = document.createElement('canvas');
    sample.width = 160;
    sample.height = 120;
    const ctx = sample.getContext('2d');
    ctx.drawImage(node, 0, 0, 160, 120);
    const pixels = ctx.getImageData(0, 0, 160, 120).data;
    // Edges distinguish linework from a flat fill or a smooth background.
    const tone = (i) => (pixels[i] + pixels[i + 1] + pixels[i + 2]) * pixels[i + 3] / (3 * 255);
    let edges = 0;
    const row = sample.width * 4;
    for (let i = row; i < pixels.length; i += 4) {
      const ink = tone(i);
      if (Math.abs(ink - tone(i - row)) > 18 || (i % row && Math.abs(ink - tone(i - 4)) > 18)) edges++;
    }
    return edges > 45;
  }, png);
}

// Measure each line of rendered text.
export async function readText(page) {
  return page.evaluate(() => {
    // Let the browser resolve color spaces, including color-mix().
    const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const colors = new Map();
    function color(value) {
      if (!colors.has(value)) {
        pixel.clearRect(0, 0, 1, 1);
        pixel.fillStyle = value;
        pixel.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
        colors.set(value, [r, g, b, a / 255]);
      }
      return [...colors.get(value)];
    }
    const blend = (front, back) => back.map((c, i) => front[i] * front[3] + c * (1 - front[3]));
    const backgrounds = new Map();
    function background(node) {
      if (!node) return [255, 255, 255];
      if (!backgrounds.has(node)) {
        const paint = color(getComputedStyle(node).backgroundColor);
        backgrounds.set(node, blend(paint, background(node.parentElement)));
      }
      return backgrounds.get(node);
    }
    function luminance(rgb) {
      const [r, g, b] = rgb.map((value) => value / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const runs = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const text = walker.currentNode;
      const node = text.parentElement;
      const words = text.textContent.trim();
      if (!words || node.closest('script,style,option,svg,select') || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const style = getComputedStyle(node);
      if (node.getBoundingClientRect().width <= 1 || node.closest('.sr-only')) continue;
      range.selectNodeContents(text);
      // Range rectangles include empty space above and below the letters.
      pixel.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      const metrics = pixel.measureText(style.textTransform === 'uppercase' ? words.toUpperCase() : words);
      const boxes = [...range.getClientRects()].map((box) => {
        const scale = box.height / (metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent);
        const baseline = box.top + metrics.fontBoundingBoxAscent * scale;
        const top = baseline - metrics.actualBoundingBoxAscent * scale;
        const bottom = baseline + metrics.actualBoundingBoxDescent * scale;
        return { top, bottom, height: bottom - top, left: box.left, right: box.right };
      });
      const bg = background(node);
      const ink = color(style.color);
      if (!ink[3] && node.closest('[aria-hidden=true]')) continue;
      // A scrollable list's hidden rows cannot overlap the section below it.
      for (let parent = node; parent !== document.body; parent = parent.parentElement) {
        const css = getComputedStyle(parent);
        ink[3] *= Number(css.opacity);
        if (css.overflowX === 'visible' && css.overflowY === 'visible') continue;
        const clip = parent.getBoundingClientRect();
        for (const box of boxes) {
          if (css.overflowX !== 'visible') {
            box.left = Math.max(clip.left, box.left);
            box.right = Math.min(clip.right, box.right);
          }
          if (css.overflowY !== 'visible') {
            box.top = Math.max(clip.top, box.top);
            box.bottom = Math.min(clip.bottom, box.bottom);
          }
        }
      }
      const painted = boxes.filter((box) => box.right - box.left > 1 && box.bottom - box.top > 1);
      const a = luminance(bg) + 0.05;
      const b = luminance(blend(ink, bg)) + 0.05;
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const prose = (node.closest('main p, main blockquote, main dd') || (node.closest('main li') && !node.closest('a')))
        && !node.closest('button, h1, h2, h3, h4, small, figcaption, [class$="__caption"]')
        && style.textTransform !== 'uppercase';
      runs.push({ words: words.slice(0, 55), size, prose: Boolean(prose), boxes: painted,
        contrast: Math.max(a, b) / Math.min(a, b), minimum: large ? 3 : 4.5 });
    }
    return runs;
  });
}

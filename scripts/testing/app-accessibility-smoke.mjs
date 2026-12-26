import { checkChapters } from './guided-chapter.mjs';
import {
  chapterIds, chapterPath, checkAllPages, checkStill, desktop, phone,
  readText, routes, runSuite,
} from './page-frame.mjs';

// A heading can take the focus when the page moves to it. That does not make it a control.
const controls = [
  'a[href]', 'button', 'input:not([type=hidden])', 'select', 'textarea', 'summary', '[onclick]', '[tabindex]:not(h1, h2)',
  '[role=button]', '[role=link]', '[role=checkbox]', '[role=radio]', '[role=switch]', '[role=slider]', '[role=tab]',
].join(',');

// These pictures arrive piece by piece.
const complete = {
  '/atlas': '.ideas-scene.is-ready',
  '/symbols': '.cabinet:not(:has(canvas:not(.is-printed)))',
  '/timeline': '.years__scene.is-printed',
};

async function checkControls(page, report) {
  const problems = await page.locator(controls).evaluateAll((nodes) => {
    const errors = [];
    for (const node of nodes) {
      if (node.matches(':disabled') || node.closest('[inert]') || !node.checkVisibility({ visibilityProperty: true })) continue;
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const label = node.getAttribute('aria-label') || node.innerText?.trim().slice(0, 48) || node.outerHTML.slice(0, 80);
      if (node.tabIndex > 0) errors.push('positive tabindex on ' + label);
      // Tab finds one member of such a group; walkGroups tries the way to the others.
      const member = node.closest('[role=group]')?.querySelector('[tabindex="0"]');
      if (node.tabIndex < 0 && !member && !node.closest('[role=radiogroup],[role=tablist],[role=listbox]')) {
        errors.push('keyboard cannot reach ' + label);
      }
      // A stretched link can make its entire card clickable.
      const stretched = ['::after', '::before'].some((pseudo) => {
        const style = getComputedStyle(node, pseudo);
        return style.content !== 'none' && style.pointerEvents !== 'none' && style.position === 'absolute'
          && parseFloat(style.width) >= 24 && parseFloat(style.height) >= 24;
      });
      if (!stretched && (box.width < 24 || box.height < 24)) {
        errors.push('target below 24px (' + box.width.toFixed(1) + 'x' + box.height.toFixed(1) + ') ' + label);
      }
    }
    return errors;
  });
  problems.forEach(report);
  const roles = ['button', 'link', 'slider', 'switch', 'tab', 'checkbox', 'radio', 'textbox', 'searchbox', 'combobox', 'spinbutton'];
  const unnamed = roles.map((role) => page.getByRole(role, { name: '', exact: true })).reduce((all, role) => all.or(role));
  for (const node of await unnamed.evaluateAll((nodes) => nodes.map((node) => node.outerHTML.slice(0, 100)))) {
    report('control has no accessible name: ' + node);
  }
}

async function walkKeyboard(page, report) {
  // Keep actual elements so identical labels cannot disguise a loop.
  const walk = await page.evaluateHandle((selector) => {
    const stops = [...document.querySelectorAll(selector)].filter((node) =>
      node.tabIndex >= 0 && !node.matches(':disabled') && !node.closest('[inert]')
      && node.checkVisibility({ visibilityProperty: true }) && node.getClientRects().length);
    const name = (node) => node.getAttribute('aria-label') || node.innerText?.trim().slice(0, 45) || node.outerHTML.slice(0, 75);
    // The ring may lie on a part of the control, as on a medal.
    const parts = (node) => [node, ...node.querySelectorAll('*')].flatMap((part) => [null, '::before', '::after'].map((pseudo) => [part, pseudo]));
    const indicator = (node) => parts(node).map(([part, pseudo]) => {
      const style = getComputedStyle(part, pseudo);
      if (pseudo && style.content === 'none') return '';
      const outline = parseFloat(style.outlineWidth) && style.outlineColor !== 'rgba(0, 0, 0, 0)' ? style.outline : '';
      const border = parseFloat(style.borderWidth) ? style.border : '';
      return [outline, style.boxShadow, border, style.textDecorationLine, style.backgroundColor].join(' ');
    }).join('|');
    const initial = new Map(stops.map((node) => [node, indicator(node)]));
    const seen = new Set();
    function current() {
      const node = document.activeElement;
      if (node === document.body) return { end: true };
      if (seen.has(node)) return { end: true, issue: 'keyboard trap at ' + name(node) };
      seen.add(node);
      if (!node.matches(':focus-visible') || !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
          || initial.get(node) === indicator(node)) return { issue: 'no visible focus indicator on ' + name(node) };
      let covering;
      const visible = [...node.getClientRects()].some((box) => {
        const x = (Math.max(0, box.left) + Math.min(innerWidth, box.right)) / 2;
        const y = (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / 2;
        covering = document.elementFromPoint(x, y);
        // A control that ignores the pointer shows what lies behind it.
        return node.contains(covering) || (getComputedStyle(node).pointerEvents === 'none' && covering?.contains(node));
      });
      if (!visible) return { issue: 'focus covered or off screen on ' + name(node).slice(0, 38)
        + (covering ? ' under ' + name(covering.closest('button,a') || covering).slice(0, 38) : '') };
      return {};
    }
    return { current, count: stops.length, missing: () => stops.filter((node) => !seen.has(node)).map(name) };
  }, controls);
  const count = await walk.evaluate((state) => state.count);
  for (let i = 0; i <= count + 1; i++) {
    await page.keyboard.press('Tab');
    const { end, issue } = await walk.evaluate((state) => state.current());
    if (i === 0 && !await page.locator('.skip-link:focus').count()) report('Tab did not start on the skip link');
    if (issue) report(issue);
    if (end) break;
    if (i === count + 1) report('Tab did not leave the page');
  }
  const missed = await walk.evaluate((state) => state.missing());
  if (missed.length) report('Tab missed ' + missed.length + ' controls: ' + missed.slice(0, 3).join(', '));
  await walk.dispose();
}

async function walkGroups(page, report) {
  for (const group of await page.locator('[role=group]:has([tabindex="-1"])').all()) {
    await group.locator('[tabindex="0"]').first().focus();
    const first = await page.evaluateHandle(() => document.activeElement);
    await page.keyboard.press('ArrowRight');
    const moved = await group.evaluate((node, first) => first !== document.activeElement && node.contains(document.activeElement), first);
    if (!moved) report('ArrowRight does not lead on in ' + await group.getAttribute('aria-label'));
  }
}

async function checkReading(page, report) {
  const body = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  if (body < 16) report('body font is below 16px (' + body + 'px)');
  const normal = await readText(page);
  const small = normal.filter(({ prose, size }) => prose && size < 16);
  if (small.length) report('body text below 16px: ' + small.slice(0, 3).map((item) => item.size + 'px ' + item.words).join(' | '));
  await page.emulateMedia({ forcedColors: 'active' });
  try {
    const forced = await readText(page);
    const visible = new Set(forced.map(({ words }) => words));
    for (const { words } of normal) if (!visible.has(words)) report('forced colors hide ' + words);
    for (const { words, contrast, minimum } of forced) {
      if (contrast < minimum) report('forced colors contrast ' + contrast.toFixed(2) + ':1 on ' + words);
    }
  } finally {
    await page.emulateMedia({ forcedColors: 'none' });
  }
}

const destinations = new Map();
async function collectLinks(page, report) {
  const links = await page.locator('a[href]').evaluateAll((links) => links
    .map((link) => new URL(link.getAttribute('href'), document.baseURI))
    .filter((url) => url.origin === location.origin)
    .map(({ pathname, search, hash }) => pathname + search + hash));
  for (const link of links) {
    if (!destinations.has(link)) destinations.set(link, report);
  }
}

// Every plain page and chapter URL is opened directly below. Visit other targets once.
async function checkDestinations(site) {
  const visited = new Set([...routes, ...chapterIds.map(chapterPath)]);
  const page = await site.browser.newPage({ reducedMotion: 'reduce' });
  for (const [link, report] of destinations) {
    if (visited.has(link)) continue;
    const url = new URL(link, site.baseUrl);
    try {
      // A link to another part of the same page brings no response.
      const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 6_000 });
      await page.locator('main h1:visible, [role=dialog]').first().waitFor({ timeout: 3_000 });
      await page.evaluate(() => new Promise(requestAnimationFrame));
      const path = new URL(page.url()).pathname;
      if (response?.ok() === false || path !== url.pathname) report('broken internal link ' + link + ' landed on ' + path);
      else if (url.hash) {
        // A part of the page, an opened idea or a medal in the hand.
        const id = decodeURIComponent(url.hash.slice(1));
        const target = page.locator(`[id="${id}"], .ideas[data-open="${id}"], .symbols:has([role=dialog]) [id="medal-${id}"].is-away`);
        await target.first().waitFor({ state: 'attached', timeout: 1_500 }).catch(() => report('missing link target ' + link));
      }
    } catch (error) {
      report('broken internal link ' + link + ': ' + error.message.split('\n')[0]);
    }
  }
  await page.close();
}

async function checkPage(page, report, route) {
  if (complete[route]) await page.locator(complete[route]).waitFor({ timeout: 8_000 });
  await collectLinks(page, report);
  await checkControls(page, report);
  await checkStill(page, report);
  await checkReading(page, report);
  await walkKeyboard(page, report);
  await walkGroups(page, report);
}

await runSuite('Accessibility', process.env.AION_A11Y_PORT || 4175, async (site) => {
  await checkAllPages(site, checkPage);
  await checkDestinations(site);
  await Promise.all([desktop, phone].map(async (viewport) => {
    site.failures.push(...await checkChapters(site.browser, site.baseUrl, viewport, 'route', checkControls));
  }));
  site.failures.push(...await checkChapters(site.browser, site.baseUrl, desktop, 'keyboard'));
});

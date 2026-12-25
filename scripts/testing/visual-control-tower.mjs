import { checkChapters } from './guided-chapter.mjs';
import { checkAllPages, hasInk, readText, runSuite, viewports } from './page-frame.mjs';

async function checkType(page, report) {
  const runs = await readText(page);
  const lines = [];
  const lowContrast = new Set();
  const overlap = new Set();
  for (const { words, boxes, contrast, minimum } of runs) {
    if (contrast < minimum && boxes.length && /[\p{L}\p{N}]/u.test(words)) lowContrast.add('low text contrast ' + contrast.toFixed(2) + ':1 on ' + words);
    for (const box of boxes) lines.push({ words, ...box });
  }
  lines.sort((a, b) => a.top - b.top);
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i];
    for (let j = i + 1; j < lines.length && lines[j].top < a.bottom; j++) {
      const b = lines[j];
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - b.top;
      // Font boxes can touch at the ascenders and descenders.
      if (across > 3 && down > 0.35 * Math.min(a.height, b.height)) {
        overlap.add('overlapping text: "' + a.words + '" and "' + b.words + '"');
      }
    }
  }
  for (const group of [lowContrast, overlap]) {
    if (!group.size) continue;
    const examples = [...group].slice(0, 2).join(' | ');
    report(examples + (group.size > 2 ? ' (and ' + (group.size - 2) + ' more)' : ''));
  }
}

async function checkPictures(page, report) {
  // Large drawings may need several paints before the browser can capture them.
  page.setDefaultTimeout(12_000);
  const images = page.locator('main img, main canvas, main svg, main [role=img]');
  for (const image of await images.all()) {
    const kind = await image.evaluate((node) => {
      const box = node.getBoundingClientRect();
      if (box.width < 100 || box.height < 80 || node.closest('[inert]')) return null;
      if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
      if (node.matches('img')) return 'img';
      if (node.parentElement.closest('[role=img]')) return null;
      // Look at a layered drawing once, as it appears on screen.
      if (node.matches('canvas,svg') && getComputedStyle(node).position === 'absolute'
          && node.parentElement.querySelector(':scope > :is(canvas,svg)') !== node) return null;
      return 'rendered';
    });
    if (!kind) continue;
    await image.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
    if (kind === 'img') await image.evaluate((node) => node.decode());
    if (!await hasInk(image, kind === 'rendered')) {
      const name = await image.evaluate((node) => node.getAttribute('aria-label') || node.getAttribute('class') || node.localName);
      report('blank picture: ' + name);
    }
  }
}

await runSuite('Visual checks', process.env.AION_VISUAL_QA_PORT || 4187, async (site) => {
  await checkAllPages(site, async (page, report) => {
    await checkType(page, report);
    await checkPictures(page, report);
  });
  await Promise.all(viewports.map(async (size) => {
    site.failures.push(...await checkChapters(site.browser, site.baseUrl, size, 'route', checkType));
  }));
});

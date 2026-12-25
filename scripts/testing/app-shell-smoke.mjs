import { parseArgs } from 'node:util';
import { checkChapters } from './guided-chapter.mjs';
import {
  chapterPath, chapters, checkPlates, checkStill, desktop, exerciseHeader, expectDestination, hasInk, narrow, openPage, phone,
  plateSteps, routes, runSuite, tablet, visit, watchPage,
} from './page-frame.mjs';

const { values } = parseArgs({ options: { shard: { type: 'string' } } });
const shard = values.shard ?? process.env.AION_SMOKE_SHARD ?? 'all';

async function walk(site, viewport, mode) {
  site.failures.push(...await checkChapters(site.browser, site.baseUrl, viewport, mode));
}

async function drag(page, target, from, to, during) {
  const { x, y, width, height } = await target.boundingBox();
  const middle = y + height / 2;
  await page.mouse.move(x + width * from, middle);
  await page.mouse.down();
  try {
    await page.mouse.move(x + width * to, middle, { steps: 10 });
    if (during) await during();
  } finally {
    await page.mouse.up();
  }
}

async function turnWheel(page, report, reduced) {
  const scene = page.locator('.aion-scene');
  const slider = scene.getByRole('slider', { name: 'Wheel of the zodiac' });
  await scene.locator('[role=slider][aria-valuenow="1"]').waitFor();
  for (const part of ['ring', 'body']) {
    if (!await hasInk(scene.locator('canvas.aion-scene__' + part))) report('cover ' + part + ' is blank or hidden');
  }
  if (reduced) await checkStill(page, report);
  const turn = async (label, action, expected) => {
    const before = await scene.evaluate((node) => ({
      line: node.querySelector('.aion-scene__line').innerText.trim(),
      angle: getComputedStyle(node.querySelector('.aion-scene__wheel')).transform,
      value: node.querySelector('[role=slider]').ariaValueNow,
    }));
    await action();
    const changed = await page.waitForFunction(({ before, expected }) => {
      const wheel = document.querySelector('.aion-scene__wheel');
      const slider = document.querySelector('.aion-scene [role=slider]');
      const line = document.querySelector('.aion-scene__line');
      const words = line.innerText.trim();
      return line.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        && words && words !== before.line && slider.ariaValueText === words
        && slider.ariaValueNow !== before.value && (!expected || Number(slider.ariaValueNow) === expected)
        && getComputedStyle(wheel).transform !== before.angle;
    }, { before, expected }, { timeout: 2_500 }).catch(() => false);
    if (!changed) report(label + ' did not turn the wheel and change its line of words');
    if (reduced) await checkStill(page, report);
  };
  const button = (name) => () => scene.getByRole('button', { name }).click();
  await turn('Forward button', button('Turn the wheel on'), 2);
  await turn('Back button', button('Turn the wheel back'), 1);
  await slider.focus();
  await turn('ArrowRight', () => page.keyboard.press('ArrowRight'), 2);
  await turn('ArrowLeft', () => page.keyboard.press('ArrowLeft'), 1);
  await turn('Mouse drag', () => drag(page, slider, 0.5, 0.12));
}

async function pullStrip(page, report, reduced) {
  const strip = page.locator('.frieze__strip');
  const links = strip.getByRole('link');
  await strip.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const position = () => strip.evaluate((node) => ({ left: node.scrollLeft, x: scrollX, y: scrollY }));
  async function move(label, direction, action) {
    const before = await position();
    await action();
    const moved = await page.waitForFunction(({ before, direction }) =>
      (document.querySelector('.frieze__strip').scrollLeft - before.left) * direction > 15,
    { before, direction }, { timeout: 2_000 }).catch(() => false);
    if (!moved) report(label + ' did not move the strip');
    if (reduced) await checkStill(page, report);
    else await strip.evaluate(async (node) => {
      let last = node.scrollLeft;
      let still = 0;
      for (let i = 0; i < 100 && still < 4; i++) {
        await new Promise(requestAnimationFrame);
        still = node.scrollLeft === last ? still + 1 : 0;
        last = node.scrollLeft;
      }
    });
    const after = await position();
    if (before.x !== after.x || before.y !== after.y) report(label + ' moved the page while moving the strip');
  }
  const earlier = page.getByRole('button', { name: 'Earlier plates' });
  const later = page.getByRole('button', { name: 'Later plates' });
  await move('Later plates', 1, () => later.click());
  await move('Earlier plates', -1, () => earlier.click());
  await move('Mouse pull', 1, async () => {
    const before = await position();
    await drag(page, strip, 0.8, 0.25, async () => {
      if ((await position()).left <= before.left + 15) report('the strip did not follow the mouse');
    });
  });
  await page.keyboard.press('Tab');
  await links.first().focus();
  await strip.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  for (const [key, direction, index] of [['End', 1, 13], ['Home', -1, 0], ['ArrowRight', 1, 1], ['ArrowLeft', -1, 0]]) {
    await move(key, direction, () => page.keyboard.press(key));
    const onScreen = await links.nth(index).evaluate((link) => {
      const box = link.getBoundingClientRect();
      return document.activeElement === link && box.left >= 0 && box.right <= innerWidth;
    });
    if (!onScreen) report(key + ' did not bring chapter ' + (index + 1) + ' into focus and view');
  }
}

async function bookPage(site, page, route, report, follow) {
  const home = route === '/';
  if (home) {
    for (const name of ['What the book is about', 'Three other ways in']) {
      if (!await page.getByRole('heading', { name, exact: true }).isVisible()) report('missing section ' + name);
    }
    const ways = await page.locator('.ways a').evaluateAll((links) => links.map((link) => link.pathname));
    if (ways.join() !== '/atlas,/timeline,/symbols') report('the three other ways in do not reach Ideas, Timeline and Symbols');
  } else {
    const parts = await page.locator('main section').evaluateAll((sections) =>
      sections.map((part) => part.querySelector('h2')?.innerText.trim() && part.querySelectorAll('li a').length));
    if (parts.join() !== '5,4,5') report('expected three titled parts with 5, 4 and 5 chapters, found ' + parts.join(', '));
  }
  await checkPlates(page, site.baseUrl, report);
  if (!follow) return;
  const cards = page.locator(home ? '.frieze__strip [data-card]' : 'main section [data-card]');
  for (const [i, { id }] of chapters.entries()) {
    const link = cards.nth(i).getByRole('link');
    await link.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
    await link.click();
    await expectDestination(page, site.baseUrl, chapterPath(id), report);
    await page.goBack();
    await cards.first().waitFor();
  }
  if (home) {
    await page.getByRole('link', { name: 'Start with chapter 1', exact: true }).click();
    await expectDestination(page, site.baseUrl, chapterPath('ch1'), report);
  }
}

// The title and the picture with which a page opens. The drawing may still be on its way.
async function checkOpening(page, report, title, picture) {
  const words = (await page.locator('main h1').innerText()).trim();
  if (words !== title) report('expected the title ' + title + ', found ' + words);
  await picture.waitFor();
  for (let i = 0; i < 20; i++) {
    if (await hasInk(picture, true)) return;
    await page.waitForTimeout(100);
  }
  report('the picture is blank or hidden');
}

async function expectOther(heading, before, action, report) {
  const changed = await heading.filter({ hasNotText: before }).waitFor({ timeout: 2_500 }).then(() => true, () => false);
  if (!changed) report(action + ' did not lead on from ' + before);
}

async function pullYears(page, report) {
  const strip = page.locator('.years__strip');
  await checkOpening(page, report, 'Two thousand years', strip);
  const event = page.locator('.years-event h2');
  const first = await event.innerText();
  await drag(page, strip, 0.8, 0.3, () => expectOther(event, first, 'Pulling the strip', report));
  await page.locator('.years-event:not(.is-moving)').waitFor();
  const later = await event.innerText();
  await page.getByRole('button', { name: 'Later event' }).click();
  await expectOther(event, later, 'Later event', report);
}

async function followAbout(page, report, baseUrl) {
  await checkOpening(page, report, 'About', page.locator('.about__emblem'));
  const link = page.locator('.about__link a').first();
  const [, number] = (await link.innerText()).match(/^Chapter (\d+):/) ?? [];
  await link.click();
  await expectDestination(page, baseUrl, chapterPath('ch' + number), report);
}

async function chooseIdea(page, report) {
  await checkOpening(page, report, 'Ideas', page.locator('.ideas__chart[data-state=ready]'));
  const open = page.locator('#idea-name');
  await page.getByRole('group', { name: 'Star chart of the ideas' }).getByRole('link', { name: 'Shadow', exact: true }).click();
  await open.waitFor();
  if (await open.innerText() !== 'Shadow') report('the star Shadow opened ' + await open.innerText());
  await page.getByRole('combobox', { name: 'Find an idea' }).fill('fish');
  await page.getByRole('option').first().click();
  await expectOther(open, 'Shadow', 'The search', report);
}

async function turnMedal(page, report) {
  await checkOpening(page, report, 'Symbols', page.locator('.cabinet canvas').first());
  await page.locator('.cabinet__medal').first().click();
  const hand = page.getByRole('dialog');
  const side = hand.locator('.hand__side[aria-hidden=false] h3');
  const first = await side.innerText();
  await hand.getByRole('button', { name: 'Turn it over' }).click();
  await expectOther(side, first, 'Turn it over', report);
  await page.keyboard.press('Escape');
  await hand.waitFor({ state: 'detached' });
}

const actions = { '/atlas': chooseIdea, '/timeline': pullYears, '/symbols': turnMedal, '/about': followAbout };

async function checkPages(site, sizes) {
  for (const size of sizes) {
    for (let i = 0; i < routes.length; i += 2) {
      await Promise.all(routes.slice(i, i + 2).map((route) => visit(site, route, size, async (page, report) => {
        if (route === '/' || route === '/chapters') await bookPage(site, page, route, report, size === desktop);
        else if (size === desktop) await actions[route](page, report, site.baseUrl);
      }, { reducedMotion: size === desktop ? 'reduce' : 'no-preference' })));
    }
  }
}

async function checkExport(site) {
  const page = await site.browser.newPage({ viewport: { width: 640, height: 480 }, reducedMotion: 'reduce' });
  let route;
  const report = (message) => site.failures.push(route + ' 640x480 ' + message);
  const stop = watchPage(page, report);
  try {
    for (const [id, step] of Object.entries(plateSteps)) {
      route = '/plate/' + id + '/' + step;
      const response = await page.goto(site.baseUrl + route, { waitUntil: 'domcontentloaded' });
      if (!response.ok()) report('HTTP ' + response.status());
      const picture = page.locator('.plate-page[data-state=ready]');
      await picture.waitFor({ timeout: 5_000 });
      if (!await hasInk(picture, true)) report('exported picture is blank');
      if (page.url() !== site.baseUrl + route || await page.locator('header, nav, button:visible, input:visible').count()
          || await picture.locator(':scope > [data-step="' + step + '"]').count() !== 1) {
        report('expected only the requested picture without navigation or controls');
      }
    }
  } catch (error) {
    report(error.message);
  } finally {
    stop();
    await page.close();
  }
}

async function foundation(site) {
  for (const reduced of [false, true]) {
    await visit(site, '/', desktop, async (page, report) => {
      await turnWheel(page, report, reduced);
      await pullStrip(page, report, reduced);
    }, { reducedMotion: reduced ? 'reduce' : 'no-preference' });
  }
  await Promise.all(['mouse', 'keyboard'].map((mode) => exerciseHeader(site, mode)));
  await checkPages(site, [desktop]);
  await visit(site, '/chapters', desktop, (page, report) =>
    openPage(page, site.baseUrl, chapterPath('ch7'), report, '/chapters/chapter-7.html'));
  await checkExport(site);
}

async function mobile(site) {
  await exerciseHeader(site, 'touch');
  await checkPages(site, [tablet, phone, narrow]);
}

const shards = {
  async foundation(site) {
    await walk(site, desktop, 'motion');
    await foundation(site);
  },
  'chapter-routes': (site) => walk(site, desktop, 'route'),
  async 'scene-controls'(site) {
    await walk(site, desktop, 'controls');
    await walk(site, desktop, 'keyboard');
  },
  async mobile(site) {
    for (const size of [phone, narrow]) await walk(site, size, 'mobile');
    await mobile(site);
  },
};

await runSuite('App shell ' + shard, process.env.AION_SMOKE_PORT || 4174, async (site) => {
  if (shard === 'all') {
    for (const test of Object.values(shards)) await test(site);
  } else if (Object.hasOwn(shards, shard)) await shards[shard](site);
  else throw new Error('Unknown shard: ' + shard);
});

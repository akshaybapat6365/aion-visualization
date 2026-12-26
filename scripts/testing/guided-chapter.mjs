import { chapterIds, chapterPath, openPage, watchPage } from './page-frame.mjs';
export { chapters, chapterIds } from './page-frame.mjs';

// A null grip starts in the middle. Distances are fractions of the SVG frame.
// "rest" shows that a picture which moves by itself has come to its end.
// "pulls" is the drawn line that follows the hand where the words only name what it holds.
const interactions = {
  ch1:  { step: 3, grab: '.lighthouse__grip',  drag: [0, -0.3],     words: '.lighthouse__line',   keys: '.lighthouse__grip', key: 'ArrowUp' },
  ch2:  { step: 4, grab: '.shadow-scene__grip', drag: [-0.2, 0],    words: '.shadow-scene__line', keys: '.shadow-scene__grip', key: 'ArrowLeft' },
  ch3:  { step: 2, grab: '.thread-scene__woman', drag: [0.2, 0],    words: '.thread-scene__line', keys: '.thread-scene__woman' },
  ch4:  { step: 4, grab: '.scales__light',     drag: [0, 0.7],      words: '.scales__line',       keys: '.scales__light' },
  ch5:  { step: 4, grab: '.relief__grip', rest: '.relief[data-low="0.900"]', drag: [0, -0.5], words: '.relief__line', keys: '.relief__grip', key: 'ArrowUp' },
  ch6:  { step: 2, grab: '.fishes__handle',    drag: [-0.05, 0],    words: '.fishes__readout',    keys: 'input[type=range]' },
  ch7:  { step: 4, grab: '.star-clock__handle', drag: [-0.24, -0.3], words: '.star-clock__line',   keys: '.star-clock__handle' },
  ch8:  { step: 5, grab: '.sky-sea__strand', index: 2, drag: [0, 0.12], words: '.sky-sea__line', pulls: '[data-thread-line=virgin]', keys: '.sky-sea__thread' },
  ch9:  { step: 2, grab: null,                 drag: [-0.3, 0],     words: '.leviathan__readout', keys: 'input[type=range]' },
  ch10: { step: 3, grab: '[data-handle=crown]', drag: [0, 0.3],      words: '.medusa__readout',    keys: 'input[type=range]' },
  ch11: { step: 4, grab: '.magnet__handle',    drag: [0.2, 0.25],   words: '.magnet__readout',    keys: 'input[type=range]' },
  ch12: { step: 2, grab: null,                 drag: [-0.4, 0],     words: '.undercurrent__line', keys: '.undercurrent__range' },
  ch13: { step: 2, grab: '.paradise__king',    drag: [-0.45, 0.1],  words: '.paradise__line',     keys: '.paradise__king' },
  ch14: { step: 4, grab: '.crystals__ball',    drag: [0, -0.85],    words: '.crystals__line',     keys: '.crystals__ball' },
};

const image = '.guided__scene-host svg[role="img"]';
const labelLayers = '.guided__scene-host g[data-layer]:not([display="none"]):has(text)';

export async function waitForGuidedPicture(page) {
  await page.locator('.guided__scene[data-state="ready"] svg[role="img"]').waitFor({ timeout: 8_000 });
  await page.evaluate(() => document.fonts.ready);
}

export async function waitForGuidedStep(page, step, previous = []) {
  await page.waitForFunction((number) => {
    const count = document.querySelector('.guided__strip-count');
    const scene = document.querySelector('.guided__scene-host > [data-step]');
    return count?.textContent === `Step ${number} of 6` && scene?.dataset.step === String(number);
  }, step, { timeout: 4_000 });

  // The counter changes before the drawing finishes fading in.
  await page.waitForFunction(({ selector, leaving, number }) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    const numbered = document.querySelectorAll(`.guided__scene-host g[data-layer^="step-${number}"]`);
    if (numbered.length) {
      return Array.from(numbered).some((layer) => !layer.hasAttribute('display') && layer.getAttribute('opacity') === '1');
    }
    const layers = Array.from(document.querySelectorAll(selector));
    return layers.some((layer) => !leaving.includes(layer.dataset.layer) && layer.getAttribute('opacity') === '1');
  }, { selector: labelLayers, leaving: previous, number: step }, { timeout: 4_000 });
}

async function readVisibleLabels(page) {
  return page.locator(image).evaluate((svg) => {
    const frame = svg.getBoundingClientRect();
    const visible = (node) => node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const labels = Array.from(svg.querySelectorAll('text'))
      .filter((node) => {
        const style = getComputedStyle(node);
        return visible(node) && node.textContent.trim() && style.fillOpacity !== '0'
          && style.fill !== 'none' && style.fill !== 'rgba(0, 0, 0, 0)';
      })
      .map((node) => ({ text: node.textContent.trim(), box: node.getBoundingClientRect(), size: parseFloat(getComputedStyle(node).fontSize) }))
      .filter(({ box }) => box.width && box.height);
    const outside = labels.filter(({ box }) =>
      box.left < frame.left - 6 || box.right > frame.right + 6 || box.top < frame.top - 6 || box.bottom > frame.bottom + 6);
    return {
      labels: labels.map(({ text }) => text),
      smallestLabel: labels.length ? Math.min(...labels.map(({ size }) => size)) : 0,
      labelsOutside: outside.map(({ text }) => text),
    };
  });
}

export async function readGuidedPicture(page) {
  const id = await page.locator('.guided').getAttribute('data-chapter');
  const picture = await page.locator(image).evaluate((svg, selectorForWords) => {
    const frame = svg.getBoundingClientRect();
    const visible = (node) => node.checkVisibility({ opacityProperty: true, visibilityProperty: true });

    // The drawing may be SVG alone or several painted layers behind the labels.
    const canvases = document.querySelectorAll('.guided__scene-host canvas');
    function hasDrawing() {
      if (!canvases.length) {
        return Array.from(svg.querySelectorAll('path, circle, ellipse, polygon, line, polyline')).filter((node) => {
          const box = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          return visible(node) && (style.stroke !== 'none' || style.fill !== 'none') && (box.width || box.height)
            && box.right > frame.left && box.left < frame.right && box.top < frame.bottom && box.bottom > frame.top;
        }).length > 8;
      }
      const sample = document.createElement('canvas');
      sample.width = 96;
      sample.height = 64;
      const ctx = sample.getContext('2d');
      for (const canvas of canvases) {
        if (visible(canvas) && canvas.offsetWidth && canvas.offsetHeight) ctx.drawImage(canvas, 0, 0, 96, 64);
      }
      const pixels = ctx.getImageData(0, 0, 96, 64).data;
      let painted = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] > 8 && pixels[i] + pixels[i + 1] + pixels[i + 2] > 60) painted++;
      }
      return painted > 8 && painted < pixels.length / 4;
    }

    const article = document.querySelector('.guided');
    const steps = Array.from(article.querySelectorAll('.guided__step'));
    const current = steps.filter((step) => step.getAttribute('aria-current') === 'step');
    const active = article.querySelector('.guided__step.is-active');
    const body = active?.querySelector('.guided__step-text');
    const figure = article.querySelector('.guided__figure');
    const title = article.querySelector('h1');
    const readout = article.querySelector(selectorForWords);
    const nav = document.querySelector('.app-nav')?.getBoundingClientRect();
    const box = figure.getBoundingClientRect();
    return {
      width: frame.width,
      height: frame.height,
      hasDrawing: visible(svg) && hasDrawing(),
      canvasCount: canvases.length,
      summary: svg.getAttribute('aria-label')?.trim() ?? '',
      bodySize: body && visible(body) && body.textContent.trim() ? parseFloat(getComputedStyle(body).fontSize) : 0,
      stepCount: steps.length,
      activeSteps: current.length,
      currentStep: current[0] === active ? steps.indexOf(active) + 1 : 0,
      stripCount: article.querySelector('.guided__strip-count')?.textContent,
      heading: active?.querySelector('.guided__step-heading')?.textContent,
      stripHeading: article.querySelector('.guided__strip-heading')?.textContent,
      readout: readout && visible(readout) ? readout.innerText.trim() : '',
      scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      figureTop: box.top,
      figureBottom: box.bottom,
      outsideWindow: [box, frame, title?.getBoundingClientRect(), body?.getBoundingClientRect()]
        .some((rect) => rect && (rect.left < -2 || rect.right > innerWidth + 2)),
      activeTop: active?.getBoundingClientRect().top ?? null,
      textTop: article.querySelector('.guided__text')?.getBoundingClientRect().top,
      headerHeight: nav?.height,
      titleClear: title && visible(title) && title.getBoundingClientRect().top >= nav?.bottom + 1,
      namedFigure: title?.textContent.trim() && figure.getAttribute('aria-label')?.includes(title.textContent.trim()),
      headingCount: document.querySelectorAll('main h1').length,
      previousDisabled: article.querySelector('button[aria-label="Previous step"]')?.ariaDisabled === 'true',
      nextDisabled: article.querySelector('button[aria-label="Next step"], button[aria-label="Read step 1"]')?.ariaDisabled === 'true',
    };
  }, interactions[id].words);
  return { ...picture, ...await readVisibleLabels(page) };
}

function checkPicture(picture, step, { width, height }, summaries, labelSets) {
  const problems = [];
  const mobile = width <= 390;
  const names = [...picture.labels].sort().join('|');
  if (picture.stepCount !== 6) problems.push(`found ${picture.stepCount} steps instead of six`);
  if (picture.stripCount !== `Step ${step} of 6` || picture.activeSteps !== 1 || picture.currentStep !== step) {
    problems.push('the counter and current step do not agree');
  }
  if (!picture.heading || picture.heading !== picture.stripHeading) problems.push('the picture heading does not match the text');
  if (picture.previousDisabled !== (step === 1)) problems.push(`Previous step should be ${step === 1 ? 'disabled' : 'enabled'}`);
  if (picture.nextDisabled !== (step === 6)) problems.push(`Next step should be ${step === 6 ? 'disabled' : 'enabled'}`);
  if (!picture.hasDrawing) problems.push('the drawing is blank or hidden');
  if (picture.width < (mobile ? width - 24 : 480) || picture.height < (mobile ? 180 : 300)) {
    problems.push(`the picture is too small (${Math.round(picture.width)}x${Math.round(picture.height)})`);
  }
  if (!picture.readout) problems.push('the picture has no readout');
  if (picture.summary.length < 40) problems.push('the picture has no descriptive text alternative');
  else if (summaries.has(picture.summary)) problems.push('the picture repeats an earlier text alternative');
  if (!names) problems.push('the picture has no visible labels');
  else if (labelSets.has(names)) problems.push('the picture repeats an earlier set of labels');
  summaries.add(picture.summary);
  labelSets.add(names);
  if (names && picture.smallestLabel < 13) problems.push(`a label is only ${picture.smallestLabel}px (minimum 13px)`);
  if (picture.labelsOutside.length) problems.push(`labels leave the frame (${picture.labelsOutside.join(', ')})`);
  if (picture.bodySize < 17) problems.push(`body text is missing or below 17px (${picture.bodySize}px)`);
  if (picture.scrollWidth > width + 2 || picture.outsideWindow) problems.push('content extends sideways beyond the window');
  if (step === 1) {
    if (!picture.titleClear) problems.push('the title is missing or covered by the header');
    if (picture.headingCount !== 1 || !picture.namedFigure) problems.push('the figure must be named after the single chapter title');
    if (mobile && picture.headerHeight > 64) problems.push('the header is taller than one row');
    if (mobile && picture.figureBottom > picture.textTop + 1) problems.push('the picture does not sit above the text');
  } else if (mobile) {
    if (Math.abs(picture.figureTop) > 2) problems.push('the picture has left the top of the window');
    if (picture.figureBottom > height * 0.8) problems.push('the picture leaves too little space for text');
    if (picture.activeTop === null || picture.activeTop < picture.figureBottom - 4 || picture.activeTop > height - 40) {
      problems.push(`the step starts outside the reading area (step at ${Math.round(picture.activeTop)}px, picture ends at ${Math.round(picture.figureBottom)}px)`);
    }
  }
  return problems;
}

async function checkReducedMotion(page) {
  return page.evaluate(async () => {
    const problems = [];
    const moving = Array.from(document.querySelectorAll('.guided, .guided *, .app-nav, .app-nav *')).find((node) => {
      const style = getComputedStyle(node);
      return style.animationName !== 'none' || style.transitionDuration.split(',').some((time) => parseFloat(time) > 0);
    });
    if (moving) problems.push(`reduced motion still allows animation on ${moving.getAttribute('class') || moving.tagName}`);
    const scene = document.querySelector('.guided__scene-host');
    const playback = Array.from(scene.querySelectorAll('button')).some((button) =>
      button.checkVisibility() && /^(play|pause|replay|show the change again)$/i.test(button.innerText.trim()));
    if (playback) problems.push('playback is available with reduced motion');

    // Scripted drawing can move without a CSS animation.
    const sample = document.createElement('canvas');
    sample.width = 128;
    sample.height = 80;
    const ctx = sample.getContext('2d');
    const snapshot = () => {
      ctx.clearRect(0, 0, 128, 80);
      for (const canvas of scene.querySelectorAll('canvas')) ctx.drawImage(canvas, 0, 0, 128, 80);
      return scene.querySelector('svg').outerHTML + sample.toDataURL();
    };
    const before = snapshot();
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
    if (before !== snapshot()) problems.push('the picture moves with reduced motion enabled');
    return problems;
  });
}

async function checkForcedColors(page, words, labelCount) {
  await page.emulateMedia({ forcedColors: 'active' });
  try {
    const failures = await page.evaluate((readout) => {
      const problems = [];
      const selectors = ['#guided-title', '.guided__strip-count', '.guided__strip-heading', '.is-active .guided__step-text', readout];
      for (const selector of selectors) {
        for (const node of document.querySelectorAll(selector)) {
          let background = node;
          while (background && getComputedStyle(background).backgroundColor === 'rgba(0, 0, 0, 0)') {
            background = background.parentElement;
          }
          const color = getComputedStyle(node).color;
          if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
            || color === 'rgba(0, 0, 0, 0)' || (background && color === getComputedStyle(background).backgroundColor)) {
            problems.push(`forced colors make ${selector} unreadable`);
            break;
          }
        }
      }
      return problems;
    }, words);
    const { labels } = await readVisibleLabels(page);
    if (labels.length < labelCount) failures.push('forced colors hide picture labels');
    return failures;
  } finally {
    await page.emulateMedia({ forcedColors: 'none' });
  }
}

async function tabTo(page, target, backwards = false) {
  for (let i = 0; i < 22; i++) {
    if (await target.evaluate((node) => node === document.activeElement, null, { timeout: 1_000 })) return true;
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
  }
  return false;
}

async function checkArrowKeys(page, { keys, key, words }, before) {
  const control = page.locator('.guided__scene-host').locator(keys).first();
  if (!(await control.isVisible()) || !(await tabTo(page, control))) return ['Tab cannot reach the picture control'];
  const slider = await control.evaluate((node) => node.type === 'range' || node.getAttribute('role') === 'slider');
  const named = page.getByRole(slider ? 'slider' : 'button', { name: /\S/ });
  if (!(await control.and(named).count())) return ['the picture control has no accessible name or role'];
  const spoken = await control.getAttribute('aria-valuetext');
  const atEnd = await control.evaluate((node) => node.type === 'range'
    ? node.value === node.max
    : node.hasAttribute('aria-valuemax') && node.getAttribute('aria-valuenow') === node.getAttribute('aria-valuemax'));
  key ??= atEnd ? 'ArrowLeft' : 'ArrowRight';
  // Several ticks can share a description.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(key);
    const after = (await page.locator(words).innerText()).trim();
    if (after && after !== before) {
      const value = await control.getAttribute('aria-valuetext');
      if (slider && (!value || value === spoken)) return ['the slider did not announce its new value'];
      return [];
    }
  }
  return [`${key} did not change the words under the picture`];
}

async function checkDrag(page, { step, grab, index = 0, rest, drag, words, pulls }) {
  if (rest) await page.locator(rest).waitFor({ timeout: 4_000 });
  // A grip can be visible before the drawing has placed it.
  const point = await page.waitForFunction(({ image, grab, index }) => {
    const svg = document.querySelector(image);
    const target = grab ? document.querySelectorAll(grab)[index] : svg;
    if (!target) return false;
    const frame = svg.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (!box.width || !box.height || x <= frame.left || x >= frame.right || y <= frame.top || y >= frame.bottom) return false;
    if (grab && !target.contains(document.elementFromPoint(x, y))) return false;
    return { x, y, width: frame.width, height: frame.height };
  }, { image, grab, index }, { timeout: 2_000 }).catch(() => null);
  if (!point) return ['the pointer cannot reach the drag handle'];
  const { x, y, width, height } = await point.jsonValue();
  const read = (selector) => page.locator(`.guided__scene-host > [data-step="${step}"]`).locator(selector)
    .evaluate((node) => node.getAttribute('d') ?? node.innerText.trim(), null, { timeout: 1_000 });
  const untouched = await read(words);
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Compare while the hand still holds: in some pictures a mere tap changes the words too.
  try {
    if (pulls && await read(words) === untouched) return ['taking hold did not change the words under the picture'];
    const before = await read(pulls ?? words);
    await page.mouse.move(x + drag[0] * width, y + drag[1] * height, { steps: 12 });
    for (let i = 0; i < 15; i++) {
      const after = await read(pulls ?? words);
      if (after && after !== before) return [];
      await page.waitForTimeout(100);
    }
    return [`dragging did not change ${pulls ? 'the drawing' : 'the words under the picture'}`];
  } finally {
    await page.mouse.up();
  }
}

export async function checkChapter(page, baseUrl, id, mode = 'route', inspect) {
  const viewport = page.viewportSize();
  const prefix = `${id} ${viewport.width}x${viewport.height}`;
  const failures = [];
  let step = 0;
  const report = (problem) => failures.push(`${prefix}${step ? ` step ${step}` : ''} ${problem}.`);
  const reduced = ['motion', 'mobile', 'keyboard'].includes(mode);
  const stopWatching = watchPage(page, report);
  let action = 'open the chapter';
  try {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await openPage(page, baseUrl, chapterPath(id), report);
    const interaction = interactions[id];
    if (!interaction) throw new Error('missing interaction row');
    step = 1;
    action = 'find a ready picture with an image role';
    await waitForGuidedPicture(page);
    if (!(await page.locator(`.guided[data-chapter="${id}"]`).count())) report('the wrong chapter opened');
    const first = page.getByRole('button', { name: 'Read step 1', exact: true });
    const next = page.getByRole('button', { name: 'Next step', exact: true });
    const summaries = new Set();
    const labelSets = new Set();
    const keyboard = mode === 'keyboard';
    for (step = 1; step <= (mode === 'route' ? 1 : 6); step++) {
      const previous = step > 1 && !reduced
        ? await page.locator(labelLayers).evaluateAll((layers) => layers.map((layer) => layer.dataset.layer))
        : [];
      if (step > 1) {
        action = 'reach the step using Next step';
        const button = step === 2 ? first : next;
        if (keyboard) {
          if (!(await tabTo(page, button, step === interaction.step + 1))) {
            report('the keyboard cannot reach Next step');
            break;
          }
          await page.keyboard.press(step % 2 ? 'Space' : 'Enter');
        } else await button.click({ timeout: 2_000 });
        // The first press only leads to the words of step 1, which the picture shows from the start.
        if (step === 2) await next.press('Enter', { timeout: 2_000 });
      }
      action = 'show the step and its labels';
      await waitForGuidedStep(page, step, previous);
      const picture = await readGuidedPicture(page);
      checkPicture(picture, step, viewport, summaries, labelSets).forEach(report);
      if (inspect && step === 1) {
        action = 'inspect the chapter';
        await inspect(page, report);
      }
      if (mode === 'motion') (await checkReducedMotion(page)).forEach(report);
      if (mode === 'mobile') (await checkForcedColors(page, interaction.words, picture.labels.length)).forEach(report);
      if (step === interaction.step) {
        action = 'operate the picture';
        if (mode === 'controls') (await checkDrag(page, interaction)).forEach(report);
        if (keyboard) (await checkArrowKeys(page, interaction, picture.readout)).forEach(report);
      }
    }
  } catch (error) {
    const count = await page.locator('.guided__strip-count').allTextContents();
    report(`could not ${action} in ${mode} mode (${count.join(', ') || 'no counter'}, ${error.message.split('\n')[0]})`);
  } finally {
    stopWatching();
  }
  return failures;
}

export async function checkChapters(browser, baseUrl, viewport, mode = 'route', inspect) {
  // Reuse each tab's asset cache across full page loads.
  async function walk(list) {
    const page = await browser.newPage({ viewport });
    const failures = [];
    try {
      for (const id of list) failures.push(...await checkChapter(page, baseUrl, id, mode, inspect));
    } finally {
      await page.close();
    }
    return failures;
  }
  // Accessibility and visual checks already run multiple widths together.
  if (inspect) return walk(chapterIds);
  const results = await Promise.all([0, 1].map((side) => walk(chapterIds.filter((_, index) => index % 2 === side))));
  return results.flat();
}

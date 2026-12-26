// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { GOLD, MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { CHURCH } from '../../src/app/guided/scenes/undercurrent/church';
import { Art, COURSES, FIRST_YEAR, LAMP_STEP, LAST_YEAR, STEP_COUNT, TIME_MARKS, churchLeft, looksOf, nameOfCentury, openingOf, placeOfYear, rungsOf, vesselOf, yearOfPlace } from '../../src/app/guided/scenes/undercurrent/compose';
import type { Plate } from '../../src/app/guided/scenes/undercurrent/engrave';
import { FULL_TILT, HILL, crackAt, frameOf, tilted } from '../../src/app/guided/scenes/undercurrent/land';
import createUndercurrentScene, { notes, wordsOfYear } from '../../src/app/guided/scenes/undercurrent/undercurrentScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch12');

/** Sizes that the page gives the picture: phones upright and on their side, tablets, and the wide layout. */
const PICTURE_SIZES: readonly (readonly [number, number])[] = [
  [320, 255],
  [344, 287],
  [360, 275],
  [390, 319],
  [414, 335],
  [430, 346],
  [494, 371],
  [560, 415],
  [600, 425],
  [640, 440],
  [700, 480],
  [768, 520],
  [820, 554],
  [868, 645],
  [960, 640],
  [1024, 700],
  /* phones on their side */
  [331, 253], [346, 224], [346, 268], [443, 233], [443, 283],
];

/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  { wide: ['the Church and its Creed', 'antiquity', 'today', 'the undercurrent', 'Gnostic systems', 'alchemy', 'natural science'], phone: ['the Church, the Creed', 'undercurrent', 'Gnostic systems', 'alchemy', 'natural science'] },
  { wide: ['2nd century', '18th century', '20th century', 'faith: knows only the inside', 'science: knows only the outside', 'rift between faith and knowledge'], phone: ['2nd century', '18th century', '20th century', 'faith: knows only the inside', 'science: knows only the outside', 'the rift'] },
  { wide: ['nature: no place in the Creed', 'Christian layer: 500 to 1,900 years', 'the much longer pagan past', 'nature studied from outside and from inside'], phone: ['nature: no place in the Creed', 'Christian: up to 1,900 years', 'pagan: far longer', 'nature, from outside and from inside'] },
  { wide: ['the pictures of the Church', 'believed, no longer experienced', 'from dogma to inner experience', 'person of today'], phone: ['the pictures of the Church', 'believed, no longer experienced', 'from dogma to experience', 'person of today'] },
  { wide: ['unconscious', 'conscious', 'symbol: the uniting third', 'doctrine of the Church', 'theoria of the alchemists'], phone: ['unconscious', 'conscious', 'symbol: the uniting third', 'doctrine of the Church', 'theoria of the alchemists'] },
  { wide: ['the unconscious', 'fish', 'stone of the alchemists', 'self: human wholeness', 'Christ of the gospels', 'person of today'], phone: ['the unconscious', 'fish', 'the stone', 'the self', 'Christ of the gospels', 'person of today'] },
];

function setPictureSize(width: number, height: number) {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => height });
}

function clearPictureSize() {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
}

function isShown(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute('display') === 'none') return false;
  }
  return true;
}

function labelBoxes(host: Element) {
  return Array.from(host.querySelectorAll('svg text'))
    .filter(isShown)
    .map((label) => {
      const text = label.textContent ?? '';
      const size = Number(label.getAttribute('font-size'));
      const width = estimateTextWidth(text, size, Number(label.getAttribute('font-weight') ?? 500));
      const x = Number(label.getAttribute('x'));
      const y = Number(label.getAttribute('y'));
      const anchor = label.getAttribute('text-anchor');
      const x0 = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
      return { text, size, x0, x1: x0 + width, y0: y - size * 0.82, y1: y + size * 0.24 };
    });
}

/** All words of the picture in one line, in the order in which they are drawn. */
const wordsOf = (host: Element): string => labelBoxes(host).map(({ text }) => text).join(' ');

const pathOf = (host: Element) => host.querySelector('.undercurrent__path') as HTMLElement;
const rangeOf = (host: Element) => host.querySelector('.undercurrent__range') as HTMLInputElement;
const lineOf = (host: Element): string => host.querySelector('.undercurrent__line')?.textContent ?? '';

/** The lamp as it hangs in the picture: its year, and how far the ground has opened, in percent. */
function lampOf(host: Element) {
  const ring = host.querySelector('circle[data-lamp]');
  return { year: Number(ring?.getAttribute('data-lamp')), open: Number(ring?.getAttribute('data-open')), x: Number(ring?.getAttribute('cx')), y: Number(ring?.getAttribute('cy')) };
}

function point(target: Element, type: string, clientX = 0) {
  // Pointer coordinates can be fractional. The test browser's MouseEvent truncates them to whole pixels.
  target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX }));
}

/** The hand holds the lantern directly over its year. */
function handAt(year: number, width: number): number {
  return placeOfYear(year) * width;
}

function slide(range: HTMLInputElement, year: number) {
  range.value = String(year);
  range.dispatchEvent(new Event('input', { bubbles: true }));
}

/** A clock that only runs when the test says so. */
function handClock() {
  let now = 1000;
  let next = 1;
  const waiting = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    waiting.set(next, run);
    next += 1;
    return next - 1;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => waiting.delete(id));
  return {
    waiting,
    run(ms: number) {
      const end = now + ms;
      while (now < end) {
        now += 16;
        const runs = [...waiting.values()];
        waiting.clear();
        for (const run of runs) run(now);
      }
    },
  };
}

interface Sheet {
  /** Colors that were laid down since the last look. */
  inks: Set<string>;
  /** A short sum of everything that was drawn, to tell two pictures apart. */
  sum: number;
  faults: string[];
}

/** Drawing surfaces that remember what is drawn on them, one for each canvas of the scene. */
function paperSurfaces(): Map<string, Sheet> {
  const sheets = new Map<string, Sheet>();
  class PaperPath {
    sum = 0;
    faults = 0;
    moveTo(x: number, y: number) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) this.faults += 1;
      this.sum += x * 0.31 + y * 0.17;
    }
    lineTo(x: number, y: number) {
      this.moveTo(x, y);
    }
    closePath() {}
  }
  vi.stubGlobal('Path2D', PaperPath);
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(this: HTMLCanvasElement) {
    const sheet: Sheet = { inks: new Set(), sum: 0, faults: [] };
    sheets.set(this.getAttribute('data-canvas') ?? 'print', sheet);
    let state: Record<string, unknown> = { globalAlpha: 1 };
    const kept: Record<string, unknown>[] = [];
    return new Proxy(
      {},
      {
        get: (_, name: string) => {
          if (name in state) return state[name];
          return (...values: unknown[]) => {
            for (const value of values) {
              if (typeof value === 'number') {
                if (!Number.isFinite(value)) sheet.faults.push(`${name}(${values.join(', ')})`);
                else sheet.sum += value * 0.23;
              } else if (value instanceof PaperPath) {
                if (value.faults) sheet.faults.push(`${name}: a path with ${value.faults} lost points`);
                sheet.sum += value.sum;
              }
            }
            if (name === 'save') kept.push({ ...state });
            if (name === 'restore') state = kept.pop() ?? state;
            if (name === 'fill') sheet.inks.add(String(state.fillStyle));
            if (name === 'stroke') sheet.inks.add(String(state.strokeStyle));
          };
        },
        set: (_, name: string, value: unknown) => {
          if (typeof value === 'number' && !Number.isFinite(value)) sheet.faults.push(`${name} = ${value}`);
          state[name] = value;
          return true;
        },
      },
    ) as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement['getContext']);
  return sheets;
}

describe('the picture of chapter 12', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createUndercurrentScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
    return scene;
  };

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    setPictureSize(868, 645);
  });

  afterEach(() => {
    scene?.dispose();
    scene = null;
    host.remove();
    clearPictureSize();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test('has one picture for each step of the text, and the lamp in the step that the text names', () => {
    expect(chapter?.steps).toHaveLength(STEP_COUNT);
    expect(LAMP_STEP).toBe((chapter?.interaction.step ?? 0) - 1);
    for (const [width, height] of PICTURE_SIZES) expect(looksOf(frameOf(width, height))).toHaveLength(STEP_COUNT);
  });

  test('shows the words of every step, wide and on a phone', () => {
    for (const [size, words] of [[[868, 645], 'wide'], [[390, 319], 'phone']] as const) {
      setPictureSize(size[0], size[1]);
      const handle = open();
      WORDS.forEach((step, index) => {
        handle.setStep(index);
        const shown = wordsOf(host);
        for (const word of step[words]) expect(shown, `${words}, step ${index + 1}`).toContain(word);
      });
      handle.dispose();
    }
  });

  test('sets every label in readable type, inside the frame and clear of the others, at every size', () => {
    const problems: string[] = [];
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      const check = (where: string) => {
        const boxes = labelBoxes(host);
        const { x: cx, y: cy } = lampOf(host);
        const lit = Boolean(host.querySelector('circle[data-lamp]')) && isShown(host.querySelector('circle[data-lamp]') as Element);
        const r = lit ? Number(host.querySelector('circle[data-lamp]')?.getAttribute('r')) : 0;
        if (!boxes.length) problems.push(`${where}: no label`);
        if (width < 560 && boxes.length > 9) problems.push(`${where}: ${boxes.length} lines of type`);
        boxes.forEach((a, index) => {
          if (a.size < MIN_LABEL_SIZE) problems.push(`${where}: "${a.text}" is set in ${a.size} px`);
          if (a.x0 < 2 || a.x1 > width - 2 || a.y0 < 1 || a.y1 > height - 1) problems.push(`${where}: "${a.text}" leaves the frame`);
          if (lit && a.x0 < cx + r && cx - r < a.x1 && a.y0 < cy + r && cy - r < a.y1) problems.push(`${where}: "${a.text}" lies on the lamp`);
          for (const b of boxes.slice(index + 1)) {
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) problems.push(`${where}: "${a.text}" meets "${b.text}"`);
          }
        });
      };
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        check(`${width} x ${height}, step ${step + 1}`);
        if (step !== LAMP_STEP) continue;
        for (const year of [100, 700, 1300, 1700, 1750, 1800, 1900]) {
          slide(rangeOf(host), year);
          check(`${width} x ${height}, the year ${year}`);
        }
      }
      handle.dispose();
    }
    expect(problems).toEqual([]);
  });

  test('draws what the description of each step says in quotes', () => {
    const handle = open();
    chapter?.steps.forEach(({ picture }, index) => {
      handle.setStep(index);
      let shown = wordsOf(host);
      if (index === LAMP_STEP) {
        slide(rangeOf(host), 1200);
        shown += ` ${wordsOf(host)}`;
      }
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(2);
      for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words);
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(120);
      expect(lineOf(host).length).toBeGreaterThan(20);
    });
  });

  test('gives every year its own place on the ground', () => {
    let before = 0;
    for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 25) {
      const place = placeOfYear(year);
      expect(place).toBeGreaterThan(before);
      expect(yearOfPlace(place)).toBeCloseTo(year, 3);
      before = place;
    }
    expect(yearOfPlace(0)).toBe(FIRST_YEAR);
    expect(yearOfPlace(1)).toBe(LAST_YEAR);
    expect([100, 101, 1000, 1700, 1701, 1800, 2000].map(nameOfCentury)).toEqual(['2nd century', '2nd century', '10th century', '17th century', '18th century', '18th century', '20th century']);
  });

  test('offers the lamp in step 2 and nowhere else', () => {
    const handle = open();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      expect(pathOf(host).hidden, `step ${step + 1}`).toBe(step !== LAMP_STEP);
      expect(rangeOf(host).hidden, `step ${step + 1}`).toBe(step !== LAMP_STEP);
      const ring = host.querySelector('circle[data-lamp]');
      expect(Boolean(ring && isShown(ring)), `step ${step + 1}`).toBe(step === LAMP_STEP);
    }
  });

  test('keeps the lamp with the first finger and drops it before changing step', () => {
    const scene = open({ initialStep: LAMP_STEP });
    const path = pathOf(host);
    const touch = (type: string, pointerId: number, year: number) =>
      path.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId, clientX: handAt(year, 868) }));
    touch('pointerdown', 1, 300);
    touch('pointerdown', 2, 1800);
    touch('pointermove', 2, 1900);
    touch('pointerup', 2, 1900);
    expect(lampOf(host).year).toBeCloseTo(300, -1);
    touch('pointermove', 1, 900);
    expect(lampOf(host).year).toBeCloseTo(900, -1);
    scene.setStep(LAMP_STEP + 1);
    expect(host.querySelector('.is-carrying')).toBeNull();
    const next = lineOf(host);
    touch('pointermove', 1, 1600);
    expect(lineOf(host)).toBe(next);
  });

  test('keeps church and river together up to the eighteenth century, then splits the ground wider and wider', () => {
    for (const [width, height] of [[868, 645], [390, 319]] as const) {
      setPictureSize(width, height);
      const handle = open({ initialStep: LAMP_STEP });
      const path = pathOf(host);
      point(path, 'pointerdown', handAt(300, width));
      expect(lampOf(host).year).toBeCloseTo(300, -1);
      for (const year of [300, 900, 1400, 1690]) {
        point(path, 'pointermove', handAt(year, width));
        expect(lampOf(host).open, `${width} px, ${year}`).toBe(0);
        expect(wordsOf(host)).toContain('roots join church and river');
        expect(wordsOf(host)).not.toContain('faith');
        expect(wordsOf(host)).toContain(nameOfCentury(lampOf(host).year));
        expect(lineOf(host)).toMatch(/[Rr]oots/);
      }
      let before = 0;
      for (const year of [1740, 1800, 1880, 1990]) {
        point(path, 'pointermove', handAt(year, width));
        const { open: wide } = lampOf(host);
        expect(wide, `${width} px, ${year}`).toBeGreaterThan(before);
        before = wide;
      }
      expect(before).toBeGreaterThan(90);
      expect(wordsOf(host)).toContain('faith: knows only the inside');
      expect(lineOf(host)).toContain('The gap widens.');
      /* whoever goes back closes the ground again */
      point(path, 'pointermove', handAt(1200, width));
      expect(lampOf(host).open).toBe(0);
      expect(wordsOf(host)).toContain('roots join church and river');
      /* the lamp stays where it was put down */
      point(path, 'pointerup', handAt(1200, width));
      point(path, 'pointermove', handAt(1900, width));
      expect(lampOf(host).year).toBeCloseTo(1200, -1);
      handle.dispose();
    }
  });

  test('works with the arrow keys, also after a tap, and tells a screen reader what is seen', () => {
    open({ initialStep: LAMP_STEP });
    const range = rangeOf(host);
    expect(range.type).toBe('range');
    expect([range.min, range.max, range.value].map(Number)).toEqual([FIRST_YEAR, LAST_YEAR, LAST_YEAR]);
    expect(range.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(10);
    const told = new Set<string>();
    for (const year of [100, 1000, 1650, 1750, 2000]) {
      slide(range, year);
      expect(lampOf(host).year).toBe(year);
      expect(lampOf(host).open).toBe(Math.round(openingOf(year) * 100));
      expect(range.getAttribute('aria-valuetext')).toBe(`${nameOfCentury(year)}: ${wordsOfYear(year)}`);
      expect(lineOf(host)).toBe(`${nameOfCentury(year)}. ${wordsOfYear(year)}`);
      told.add(wordsOfYear(year));
    }
    expect(told.size).toBe(5);
    expect(host.querySelector('.undercurrent__line')?.getAttribute('aria-live')).toBe('polite');
    slide(range, 1750);
    expect(wordsOf(host)).toContain('the roots tear');
    range.blur();
    point(pathOf(host), 'pointerdown', handAt(800, 868));
    point(pathOf(host), 'pointerup', handAt(800, 868));
    expect(document.activeElement).toBe(range);
    expect(Number(range.value)).toBe(800);
    /* the mouse events that a phone sends after a tap leave the focus where it is */
    expect(pathOf(host).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(false);
    const root = host.querySelector('.undercurrent') as Element;
    expect(root.classList.contains('is-pointing')).toBe(true);
    range.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(root.classList.contains('is-pointing')).toBe(false);
  });

  test('lets the lamp go through the centuries by itself, and gives it to the hand at once', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    clock.run(2000);
    handle.setStep(LAMP_STEP);
    const seen: string[] = [];
    const opened: number[] = [];
    for (let moment = 0; moment < 190; moment += 1) {
      clock.run(16);
      if (host.querySelector('circle[data-lamp]')) opened.push(lampOf(host).open);
      const [, century] = lineOf(host).match(/^(\w+ century)\./) ?? [];
      if (seen[seen.length - 1] !== century) seen.push(century);
    }
    /* no century is told twice, and the lamp arrives within three seconds */
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeGreaterThan(15);
    expect(seen[0]).toBe('2nd century');
    expect(seen[seen.length - 1]).toBe('20th century');
    expect(opened).toEqual([...opened].sort((a, b) => a - b));
    expect(opened[0]).toBe(0);
    expect(opened[opened.length - 1]).toBe(100);
    /* the ground is seen to open for at least half a second */
    expect(opened.filter((wide) => wide > 0 && wide < 100).length).toBeGreaterThan(31);

    handle.setStep(0);
    clock.run(1500);
    handle.setStep(LAMP_STEP);
    clock.run(1000);
    point(pathOf(host), 'pointerdown', handAt(1500, 868));
    clock.run(700);
    expect(lampOf(host).year).toBeCloseTo(1500, -1);
    expect(wordsOf(host)).toContain('roots join church and river');
    expect(lineOf(host)).toContain(wordsOfYear(1500));
  });

  test('paints the river gray behind the break and all gold before it', () => {
    const sheets = paperSurfaces();
    open({ initialStep: LAMP_STEP });
    const inksIn = (year: number) => {
      const sheet = sheets.get('flow') as Sheet;
      sheet.inks.clear();
      slide(rangeOf(host), year);
      return new Set(sheet.inks);
    };
    const [gold, split] = [inksIn(1000), inksIn(2000)];
    expect(gold.has(GOLD) && split.has(GOLD)).toBe(true);
    expect([...split].filter((ink) => !gold.has(ink)).length).toBeGreaterThan(0);
    for (const [name, sheet] of sheets) expect(sheet.faults, name).toEqual([]);
  });

  test('changes from step to step without mixing the words of two steps', () => {
    const sheets = paperSurfaces();
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    clock.run(2400);
    for (const step of [1, 2, 3, 4, 5, 3, 0]) {
      handle.setStep(step);
      /* the lamp needs two and a half seconds for nineteen centuries, every other change less than two */
      for (let moment = 0; moment < (step === LAMP_STEP ? 165 : 116); moment += 1) {
        clock.run(16);
        const layers = new Set(Array.from(host.querySelectorAll('svg text')).filter(isShown).map((label) => label.parentElement?.getAttribute('data-layer')));
        layers.delete('lamp');
        expect(layers.size, `to step ${step + 1}: ${[...layers].join(' and ')}`).toBeLessThanOrEqual(1);
      }
      const finished = Array.from(host.querySelectorAll('g[data-layer]')).filter(isShown);
      expect(finished.every((layer) => Number(layer.getAttribute('opacity') ?? 1) === 1), `step ${step + 1}`).toBe(true);
      for (const word of WORDS[step].wide) expect(wordsOf(host), `step ${step + 1}`).toContain(word);
    }
    for (const [name, sheet] of sheets) expect(sheet.faults, name).toEqual([]);
  });

  test('stands still and finished at once with reduced motion', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: true });
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      expect(clock.waiting.size).toBe(0);
      for (const word of WORDS[step].wide) expect(wordsOf(host)).toContain(word);
    }
    handle.setStep(LAMP_STEP);
    slide(rangeOf(host), 1000);
    expect(lampOf(host).year).toBe(1000);
    expect(clock.waiting.size).toBe(0);
    handle.setReducedMotion(false);
    expect(clock.waiting.size).toBe(1);
    handle.setStep(5);
    clock.run(200);
    handle.setReducedMotion(true);
    expect(wordsOf(host)).toContain('self: human wholeness');
    clock.run(100);
    expect(clock.waiting.size).toBe(0);
  });

  test('the fish rises first and the three pictures fill the break from the water upwards', () => {
    const { fish, stone, whole } = COURSES[5].parts;
    for (const point of [0, 1]) {
      expect(fish![point]).toBeLessThan(stone![point]);
      expect(stone![point]).toBeLessThan(whole![point]);
    }
    for (const [width, height] of PICTURE_SIZES) {
      const art = new Art(frameOf(width, height));
      const [top, bottom] = art.ladder.gap;
      const slots = rungsOf(art.ladder.gap);
      const [, selfTop, , selfBottom] = art.whole.bounds();
      const [, stoneTop, , stoneBottom] = art.stone.bounds();
      const [, fishTop, , fishBottom] = art.fish.bounds();
      expect(top).toBeLessThan(slots.whole + selfTop);
      expect(slots.whole + selfBottom).toBeLessThan(slots.stone + stoneTop);
      expect(slots.stone + stoneBottom).toBeLessThan(slots.fish + fishTop);
      expect(slots.fish + fishBottom).toBeLessThan(bottom);
    }
  });

  test('every root starts under the church, reaches the river and tears at the rift', () => {
    for (const [width, height] of PICTURE_SIZES) {
      const frame = frameOf(width, height);
      const art = new Art(frame);
      const left = churchLeft(frame);
      expect(art.roots.length).toBeGreaterThan(1);
      for (const { foot, cut, hold, below } of art.roots) {
        expect(foot[0]).toBeGreaterThan(left);
        expect(foot[0]).toBeLessThan(left + CHURCH.wide * frame.k);
        expect(foot[1]).toBe(HILL * height);
        expect(cut[1]).toBeCloseTo(crackAt(frame, cut[0]), 1);
        expect(below.bounds()[3]).toBeGreaterThan(art.river.top(below.bounds()[2]));
        const [x, y] = tilted(frame, cut, FULL_TILT);
        expect(Math.hypot(cut[0] - x, cut[1] - y)).toBeGreaterThan(hold);
      }
    }
  });

  test('the socket has a dashed gray outline and only the river stone carries a gold sprig', () => {
    for (const [width, height] of PICTURE_SIZES) {
      const art = new Art(frameOf(width, height));
      const { cuts } = art.recess;
      expect(cuts.some(({ ink }) => ink === 'accent')).toBe(false);
      const dashes = cuts.filter(({ ink }) => ink === 'line');
      expect(dashes.length).toBeGreaterThan(10);
      expect(dashes.every(({ data }) => data.length === 6)).toBe(true);
      expect(art.looseStone.cuts.filter(({ ink }) => ink === 'accent').length).toBeGreaterThan(8);
    }
  });

  test('keeps the three dates fixed and the lantern directly above its mark below the river', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const art = new Art(frameOf(width, height));
      const handle = open({ initialStep: LAMP_STEP });
      const [left, top, right] = art.bearer.bounds();
      for (const year of TIME_MARKS) {
        const x = handAt(year, width);
        point(pathOf(host), 'pointerdown', x);
        point(pathOf(host), 'pointerup', x);
        const [bx, by] = art.bearerAt(year);
        expect(bx + left).toBeGreaterThan(0);
        expect(bx + right).toBeLessThan(width);
        expect(by + top).toBeGreaterThan(art.walkTop);
        expect(lampOf(host).x).toBeCloseTo(x, 1);
        for (const mark of TIME_MARKS) {
          const label = host.querySelector(`text[data-label="century-${mark}"]`);
          expect(label?.textContent).toBe(nameOfCentury(mark));
          expect(Number(label?.getAttribute('x'))).toBeCloseTo(handAt(mark, width), 1);
          expect(Number(label?.getAttribute('y'))).toBeGreaterThan(by);
        }
      }
      const rift = host.querySelector('text[data-label="rift"]');
      expect(Number(rift?.getAttribute('x'))).toBeCloseTo(handAt(1750, width));
      handle.dispose();
    }
  });

  test('sets doctrine beside the book and theoria above the flask', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const art = new Art(frameOf(width, height));
      const handle = open({ initialStep: 4 });
      const { x, foot } = vesselOf(art.frame);
      const [left, top, right, bottom] = art.vessel.bounds();
      const labels = labelBoxes(host);
      const doctrine = labels.find(({ text }) => text === 'doctrine')!;
      const [spine, bookTop, , bookFoot] = art.wall.book.bounds();
      expect(doctrine.x1).toBeLessThan(spine);
      expect(doctrine.y0).toBeLessThan(bookFoot);
      expect(doctrine.y1).toBeGreaterThan(bookTop);
      const label = labels.find(({ text }) => text.includes('alchemists'))!;
      expect(x).toBeGreaterThan(label.x0);
      expect(x).toBeLessThan(label.x1);
      expect(foot + top).toBeGreaterThan(label.y1);
      expect(foot + bottom).toBeLessThan(height);
      expect(x + left).toBeGreaterThan(0);
      expect(x + right).toBeLessThan(width);
      handle.dispose();
    }
  });

  test('cuts every drawing from real numbers, at the size of a desk and of a phone', () => {
    for (const [width, height] of [[868, 645], [390, 319], [320, 255]] as const) {
      const art = new Art(frameOf(width, height));
      const plates: Record<string, Plate> = {
        sky: art.sky,
        hill: art.hill,
        ground: art.ground,
        relics: art.relics,
        rooms: art.rooms,
        observatory: art.observatory,
        tools: art.tools,
        bearer: art.bearer,
        'wall, back': art.wall.back,
        'wall, front': art.wall.front,
        book: art.wall.book,
        'wall, ground': art.wall.ground,
        ladder: art.ladder.plate,
        stumps: art.ladder.stumps,
        recess: art.recess,
        vessel: art.vessel,
        person: art.person,
        inner: art.inner,
        outer: art.outer,
        sleeper: art.sleeper,
        fish: art.fish,
        stone: art.stone,
        whole: art.whole,
        'loose stone': art.looseStone,
      };
      for (const [name, plate] of Object.entries(plates)) {
        expect(plate.cuts.length, name).toBeGreaterThan(1);
        expect(plate.cuts.every(({ data }) => data.length > 0 && data.every(Number.isFinite)), `${name} at ${width} px`).toBe(true);
      }
    }
  });

  test('explains its sources in the notes', () => {
    expect(notes.length).toBeGreaterThan(1);
    for (const note of notes) {
      expect(note.label.length).toBeGreaterThan(2);
      expect(note.text.length).toBeGreaterThan(40);
    }
  });

  test('gives back the prints of the view that is not needed, and all of them in the end', () => {
    paperSurfaces();
    const clock = handClock();
    const made: HTMLCanvasElement[] = [];
    const create = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((name: string) => {
      const element = create(name);
      if (name === 'canvas') made.push(element as HTMLCanvasElement);
      return element;
    });
    const alive = () => made.filter((canvas) => canvas.width * canvas.height > 0 && !canvas.hasAttribute('data-canvas')).length;
    const handle = open({ reducedMotion: false });
    clock.run(4000);
    const far = alive();
    expect(far).toBeGreaterThan(8);
    handle.setStep(3);
    clock.run(4000);
    const both = alive();
    expect(both).toBeGreaterThan(far);
    handle.setStep(5);
    clock.run(4000);
    expect(alive()).toBeLessThan(both);
    handle.setStep(0);
    clock.run(4000);
    expect(alive()).toBeLessThanOrEqual(far + 1);
    handle.dispose();
    expect(alive()).toBe(0);
  });

  test('leaves nothing behind when it is taken down', () => {
    const clock = handClock();
    const watchers: { disconnect: ReturnType<typeof vi.fn> }[] = [];
    class Watcher {
      observe = vi.fn();
      disconnect = vi.fn();
      constructor() {
        watchers.push(this);
      }
    }
    vi.stubGlobal('ResizeObserver', Watcher);
    vi.stubGlobal('IntersectionObserver', Watcher);
    const added = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    const removed = vi.spyOn(HTMLElement.prototype, 'removeEventListener');
    const handle = open({ reducedMotion: false, initialStep: LAMP_STEP });
    const path = pathOf(host);
    const range = rangeOf(host);
    const canvases = Array.from(host.querySelectorAll('canvas'));
    expect(canvases).toHaveLength(3);
    point(path, 'pointerdown', 300);
    clock.run(100);
    handle.setStep(5);
    clock.run(100);
    expect(clock.waiting.size).toBe(1);
    handle.dispose();
    expect(host.childNodes).toHaveLength(0);
    expect(clock.waiting.size).toBe(0);
    expect(watchers).toHaveLength(2);
    for (const { disconnect } of watchers) expect(disconnect).toHaveBeenCalledTimes(1);
    expect(added.mock.calls.length).toBeGreaterThan(0);
    expect(removed.mock.calls.map(([type]) => type).sort()).toEqual(added.mock.calls.map(([type]) => type).sort());
    for (const canvas of canvases) expect(canvas.width * canvas.height).toBe(0);
    /* late calls and late events do nothing */
    handle.setStep(2);
    handle.setReducedMotion(false);
    handle.dispose();
    point(path, 'pointerdown', 100);
    slide(range, 900);
    expect(clock.waiting.size).toBe(0);
    expect(host.childNodes).toHaveLength(0);
  });

  test('takes its listener off the window where there is no size watcher', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const handle = open();
    const mine = added.mock.calls.filter(([type]) => type === 'resize');
    expect(mine).toHaveLength(1);
    setPictureSize(390, 319);
    window.dispatchEvent(new Event('resize'));
    expect(wordsOf(host)).toContain('the Church, the Creed');
    handle.dispose();
    const gone = removed.mock.calls.filter(([type]) => type === 'resize');
    expect(gone).toHaveLength(1);
    expect(gone[0][1]).toBe(mine[0][1]);
  });
});

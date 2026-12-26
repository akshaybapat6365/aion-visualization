// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { NIGHT_STEP, STEP_COUNT, borderX, cellsOf, flightAt, flightsOf, frameOf, heightOf, landed, looksOf, puffOf, rigOf, sinking, skyAt, skyOf, sunAngle, streamOf, weightOf } from '../../src/app/guided/scenes/scales/compose';
import { palette } from '../../src/app/guided/scenes/scales/engrave';
import createScalesScene, { notes } from '../../src/app/guided/scenes/scales/scalesScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch4');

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
  [331, 235], [346, 224], [346, 250], [386, 253], [443, 233], [443, 283],
];

/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  {
    wide: ['ego: the conscious world', 'self: the whole personality', 'withdrawn projections', 'inflation', 'clear border', 'other people'],
    phone: ['ego: the conscious world', 'self: the whole personality', 'withdrawn projections', 'inflation', 'clear border'],
  },
  {
    wide: ['the ego swallows the self remedy: moral defeat', 'the self swallows the ego remedy: attention, patience', 'balance'],
    phone: ['the ego swallows the self remedy: moral defeat', 'the self swallows the ego remedy: attention, patience', 'balance'],
  },
  {
    wide: ['conflict of duty', 'the decision arrives', 'natural forces', 'will of God', 'how free? nobody can say'],
    phone: ['conflict of duty', 'the decision arrives', 'natural forces', 'will of God', 'how free? nobody can say'],
  },
  { wide: ['ego', 'shadow', 'anima or animus', 'self', 'night', 'the ego by day'], phone: ['ego', 'shadow', 'anima or animus', 'self', 'night', 'the ego by day'] },
  {
    wide: ['disorientation', 'self', 'mandala: symbol of order', 'first a point', 'cannot be told apart from the God-image'],
    phone: ['disorientation', 'self', 'mandala: symbol of order', 'first a point', 'cannot be told apart from the God-image'],
  },
  {
    wide: ['self', 'a mere name', 'the experience', 'dark figure of the underworld: shadow', 'divine couple: anima and animus', 'highest unity: self'],
    phone: ['self', 'a mere name', 'the experience', 'underworld figure: shadow', 'divine couple: anima, animus', 'highest unity: self'],
  },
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

interface LabelBox {
  text: string;
  size: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function labelBoxes(host: Element): LabelBox[] {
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

/** What is wrong with the labels that are shown now. */
function labelFaults(host: Element, width: number, height: number, where: string): string[] {
  const faults: string[] = [];
  const boxes = labelBoxes(host);
  if (!boxes.length) faults.push(`${where}: no label`);
  boxes.forEach((a, index) => {
    if (a.size < MIN_LABEL_SIZE) faults.push(`${where}: "${a.text}" is set in ${a.size} px`);
    if (a.x0 < 2 || a.x1 > width - 2 || a.y0 < 1 || a.y1 > height - 1) faults.push(`${where}: "${a.text}" leaves the frame`);
    for (const b of boxes.slice(index + 1)) {
      if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) faults.push(`${where}: "${a.text}" meets "${b.text}"`);
    }
  });
  return faults;
}

/** All words of the picture in one line, in the order in which they are drawn. */
const wordsOf = (host: Element): string => labelBoxes(host).map(({ text }) => text).join(' ');

const gripOf = (host: Element): HTMLElement => host.querySelector('.scales__light') as HTMLElement;
const lineOf = (host: Element): string => Array.from(host.querySelectorAll('.scales__line > *'), node => node.textContent).join(' ');
const heightOfSun = (host: Element): number => Number(gripOf(host).getAttribute('aria-valuenow'));
const gripPlace = (host: Element): [number, number] => {
  const [, x, y] = gripOf(host).style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/) ?? [];
  return [Number(x), Number(y)];
};

function point(target: Element, type: string, clientX = 0, clientY = 0) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }));
}

function press(target: Element, key: string): boolean {
  return target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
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
    run(ms: number, tick = 16) {
      const end = now + ms;
      while (now < end) {
        now += tick;
        const runs = [...waiting.values()];
        waiting.clear();
        for (const run of runs) run(now);
      }
    },
  };
}

interface Sheet {
  name: string;
  /** Colors that were laid down. */
  inks: Set<string>;
  /** A short sum of everything that was drawn, to tell two pictures apart. */
  sum: number;
  faults: string[];
}

/** Drawing surfaces that remember what is drawn on them: the one of the scene and all prepared drawings. */
function paperSurfaces(): Sheet[] {
  const sheets: Sheet[] = [];
  const known = new Map<HTMLCanvasElement, unknown>();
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
    const before = known.get(this);
    if (before) return before;
    const sheet: Sheet = { name: this.getAttribute('data-canvas') ?? '', inks: new Set(), sum: 0, faults: [] };
    sheets.push(sheet);
    let state: Record<string, unknown> = { globalAlpha: 1 };
    const kept: Record<string, unknown>[] = [];
    const context = new Proxy(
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
    );
    known.set(this, context);
    return context;
  } as unknown as HTMLCanvasElement['getContext']);
  return sheets;
}

describe('the picture of chapter 4', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createScalesScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
    return scene;
  };

  /** Pulls sun or moon along its arch to another hour: 0 is day, 1 is night. */
  const pull = (from: number, to: number, body: 'sun' | 'moon', width = 868, height = 645) => {
    const sky = skyOf(frameOf(width, height));
    const turn = body === 'sun' ? 0 : Math.PI;
    const [x0, y0] = skyAt(sky, sunAngle(from) + turn);
    point(gripOf(host), 'pointerdown', x0, y0);
    for (let part = 1; part <= 8; part += 1) {
      const [x, y] = skyAt(sky, sunAngle(from + ((to - from) * part) / 8) + turn);
      point(gripOf(host), 'pointermove', x, y);
    }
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
    vi.useRealTimers();
  });

  test('has one view for each step of the text and the sun in the step that asks for it', () => {
    expect(chapter?.steps).toHaveLength(STEP_COUNT);
    expect(chapter?.interaction.step).toBe(NIGHT_STEP + 1);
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
    const faults: string[] = [];
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        faults.push(...labelFaults(host, width, height, `${width} x ${height}, step ${step + 1}`));
        if (step !== NIGHT_STEP) continue;
        for (let hour = 1; hour <= 8; hour += 1) {
          press(gripOf(host), 'ArrowUp');
          faults.push(...labelFaults(host, width, height, `${width} x ${height}, hour ${hour} of 8`));
        }
      }
      handle.dispose();
    }
    expect(faults).toEqual([]);
  });

  test('draws what the description of each step says in quotes', () => {
    const handle = open();
    chapter?.steps.forEach(({ picture }, index) => {
      handle.setStep(index);
      let shown = wordsOf(host);
      if (index === NIGHT_STEP) {
        press(gripOf(host), 'End');
        shown += ` ${wordsOf(host)}`;
      }
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(2);
      for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words);
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(60);
      expect(lineOf(host).length).toBeGreaterThan(20);
      if (index === 0) expect(lineOf(host)).toBe('Puffed up. With each mask he takes back he swells, and his pan comes closer to level. It never gets there.');
      else if (index === 2) expect(lineOf(host)).toBe('The decision arrives. It comes from the unconscious and passes under the column. He can still refuse it.');
      else expect(lineOf(host).length, lineOf(host)).toBeLessThan(92);
    });
  });

  test('offers the sun in step 4 and nowhere else, inside the picture and large enough for a finger', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        expect(gripOf(host).hidden, `${width}, step ${step + 1}`).toBe(step !== NIGHT_STEP);
      }
      handle.setStep(NIGHT_STEP);
      for (const key of ['End', 'Home']) {
        press(gripOf(host), key);
        const [x, y] = gripPlace(host);
        expect(x).toBeGreaterThan(22);
        expect(x).toBeLessThan(width - 22);
        expect(y).toBeGreaterThan(22);
        expect(y).toBeLessThan(height / 2);
      }
      handle.dispose();
    }
  });

  test('holds the day for a second, slowly tips into night once and stays there', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: NIGHT_STEP });
    clock.run(960);
    expect(heightOfSun(host)).toBe(100);
    expect(wordsOf(host)).toContain('the self by night');
    clock.run(1300);
    expect(heightOfSun(host)).toBeGreaterThan(35);
    expect(heightOfSun(host)).toBeLessThan(65);
    clock.run(1600);
    expect(heightOfSun(host)).toBe(0);
    expect(wordsOf(host)).toContain('the ego by day');
    clock.run(4000);
    expect(heightOfSun(host)).toBe(0);
    expect(clock.waiting.size).toBe(0);
    pull(1, 0, 'moon');
    point(gripOf(host), 'pointerup');
    clock.run(4000);
    expect(heightOfSun(host)).toBe(100);
    pull(0, 1, 'sun');
    point(gripOf(host), 'pointerup');
    clock.run(4000);
    expect(heightOfSun(host)).toBe(0);
  });

  test('waits for the open step and stops the sunset on a touch outside the grip', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false, initialStep: 2 });
    handle.setStep(NIGHT_STEP);
    clock.run(2100);
    expect(heightOfSun(host)).toBe(100);
    clock.run(900);
    const held = heightOfSun(host);
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan(100);
    point(host.querySelector('canvas')!, 'pointerdown', 7, 10);
    clock.run(4500);
    expect(heightOfSun(host)).toBe(held);
    press(gripOf(host), 'End');
    clock.run(4000);
    expect(heightOfSun(host)).toBe(100);
    handle.setStep(4);
    clock.run(1500);
    handle.setStep(NIGHT_STEP);
    clock.run(6000);
    expect(heightOfSun(host)).toBe(100);
  });

  test('an arrow key during daylight takes over before the sun starts to set', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: NIGHT_STEP });
    press(gripOf(host), 'ArrowDown');
    clock.run(5000);
    expect(heightOfSun(host)).toBe(88);
  });

  test('opens at night on a plate or with reduced motion and settles there if motion is disabled', () => {
    const clock = handClock();
    scene = createScalesScene(host, { initialStep: NIGHT_STEP, plate: true, reducedMotion: false });
    expect(heightOfSun(host)).toBe(0);
    expect(clock.waiting.size).toBe(0);
    scene.dispose();
    const handle = open({ reducedMotion: false, initialStep: NIGHT_STEP });
    clock.run(1600);
    handle.setReducedMotion(true);
    expect(heightOfSun(host)).toBe(0);
    expect(clock.waiting.size).toBe(0);
  });

  test('reverses the weights when the sun is pulled below the horizon, and turns them back with the moon', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: NIGHT_STEP });
    clock.run(200);
    expect(lineOf(host)).toContain('Heaviest first: ego, shadow, anima or animus, self.');
    expect(heightOfSun(host)).toBe(100);
    pull(0, 0.5, 'sun');
    clock.run(900);
    expect(lineOf(host)).toContain('Between day and night.');
    expect(heightOfSun(host)).toBeGreaterThan(40);
    expect(heightOfSun(host)).toBeLessThan(60);
    point(gripOf(host), 'pointerup');
    clock.run(300);
    /* it stays where it was left */
    expect(lineOf(host)).toContain('Between day and night.');
    press(gripOf(host), 'Home');
    clock.run(1800);
    expect(lineOf(host)).toContain('Heaviest first: self, anima or animus, shadow, ego.');
    expect(heightOfSun(host)).toBe(0);
    expect(wordsOf(host)).toContain('the highest in a lowly form');
    expect(gripPlace(host)[0]).toBeLessThan(434);
    pull(1, 0.1, 'moon');
    clock.run(500);
    point(gripOf(host), 'pointerup');
    clock.run(1500);
    expect(heightOfSun(host)).toBe(100);
    expect(lineOf(host)).toContain('Heaviest first: ego');
    expect(gripPlace(host)[0]).toBeGreaterThan(434);
  });

  test('answers a tap and the arrow keys, and leaves other keys to the page', () => {
    open({ initialStep: NIGHT_STEP });
    const grip = gripOf(host);
    const [x, y] = gripPlace(host);
    expect(heightOfSun(host)).toBe(0);
    point(grip, 'pointerdown', x, y);
    point(grip, 'pointerup', x, y);
    expect(heightOfSun(host)).toBe(100);
    expect(press(grip, 'Tab')).toBe(true);
    expect(press(grip, 'ArrowDown')).toBe(false);
    expect(heightOfSun(host)).toBeLessThan(100);
    expect(press(grip, 'ArrowUp')).toBe(false);
    expect(heightOfSun(host)).toBe(100);
    press(grip, 'End');
    expect(heightOfSun(host)).toBe(100);
    for (let count = 0; count < 9; count += 1) press(grip, 'ArrowDown');
    expect(heightOfSun(host)).toBe(0);
    expect(grip.getAttribute('aria-valuetext')).toContain('Night.');
  });

  test('gives the four pieces the order that the text names, and tips the beam to the heavier side', () => {
    const sizes = (night: number) => [0, 1, 2, 3].map((index) => heightOf(weightOf(index, night)));
    const [ego, shadow, anima, self] = sizes(0);
    expect(ego > shadow && shadow > anima && anima > self).toBe(true);
    expect(sizes(1)).toEqual([self, anima, shadow, ego]);
    expect(new Set(sizes(0.5).map((size) => size.toFixed(3))).size).toBe(1);
    const frame = frameOf(868, 645);
    const look = looksOf(frame)[NIGHT_STEP];
    const lower = (night: number) => {
      const { left, right } = rigOf(frame, look, { story: [0, 0, 0, 0, 0, 0], seconds: 0, night });
      return right.y - left.y;
    };
    expect(lower(0)).toBeLessThan(-20);
    expect(lower(0.5)).toBeCloseTo(0);
    expect(lower(1)).toBeGreaterThan(20);
  });

  test('lowers the pan with each mask, stopping short of level with the remaining masks beyond the border', () => {
    expect(puffOf(0)).toBeLessThan(0.3);
    expect(puffOf(99)).toBe(1);
    const steps = Array.from({ length: 40 }, (_, index) => puffOf(index / 15));
    steps.slice(1).forEach((value, index) => expect(value).toBeGreaterThanOrEqual(steps[index]));
    expect(flightsOf(99)).toHaveLength(3);
    const frame = frameOf(868, 645);
    const [look] = looksOf(frame);
    const pans = (story: number) => rigOf(frame, look, { story: [story, 0, 0, 0, 0, 0], seconds: 0, night: 0 });
    for (let i = 1; i < steps.length; i += 1) {
      const before = pans((i - 1) / 15);
      const now = pans(i / 15);
      if (steps[i] > steps[i - 1]) expect(now.left.y).toBeGreaterThan(before.left.y);
      else expect(now.left.y).toBe(before.left.y);
      expect(now.left.y).toBeLessThan(now.right.y);
    }
    expect(pans(99).left.y).toBeGreaterThan(pans(0).left.y + 35);
    expect(pans(99).right.y).toBeGreaterThan(pans(99).left.y + 30);
    for (const flight of flightsOf(99)) expect(flightAt(frame, look, pans(99), flight)[0]).toBeGreaterThan(borderX(pans(99)) + 25);
  });

  test('keeps the errors in reading order and stops the stream on the ground at the fork', () => {
    open({ initialStep: 1 });
    const boxes = labelBoxes(host);
    const left = boxes.find(({ text }) => text === 'the self swallows the ego')!;
    const right = boxes.find(({ text }) => text === 'the ego swallows the self')!;
    expect(left.x1).toBeLessThan(right.x0);
    for (const [w, h] of PICTURE_SIZES) {
      const frame = frameOf(w, h);
      const rig = rigOf(frame, looksOf(frame)[2], { story: [0, 0, 99, 0, 0, 0], seconds: 0, night: 0 });
      const [x, y] = streamOf(frame, rig).at(-1)!;
      expect(Math.abs(x - rig.left.x)).toBeLessThan(25 * rig.q);
      expect(Math.abs(y - rig.left.y)).toBeLessThan(15 * rig.q);
    }
  });

  test('leaves the beam level under the word and lets it sink under the experience', () => {
    const frame = frameOf(868, 645);
    const look = looksOf(frame)[5];
    const slope = (story: number) => rigOf(frame, look, { story: [0, 0, 0, 0, 0, story], seconds: 0, night: 0 }).tilt;
    /* the paper lies on its pan after one second, and nothing has moved */
    for (const story of [0, 0.5, 1, 1.4]) expect(slope(story)).toBe(0);
    expect(landed(1.1)).toBe(0);
    expect(landed(1.6)).toBe(1);
    expect(sinking(99)).toBeCloseTo(1);
    expect(slope(99)).toBeGreaterThan(0.1);
  });

  test('stands still and finished when motion is reduced', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      const before = wordsOf(host);
      const sum = sheets[0].sum;
      expect(before.length).toBeGreaterThan(10);
      expect(clock.waiting.size).toBe(0);
      clock.run(400);
      expect(wordsOf(host)).toBe(before);
      expect(sheets[0].sum).toBe(sum);
    }
  });

  test('draws every step without a lost point and in the three inks', () => {
    for (const [width, height] of [[868, 645], [390, 319], [344, 287]] as const) {
      setPictureSize(width, height);
      const sheets = paperSurfaces();
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) handle.setStep(step);
      handle.setStep(NIGHT_STEP);
      press(gripOf(host), 'End');
      expect(sheets.flatMap(({ faults }) => faults).slice(0, 5)).toEqual([]);
      const inks = new Set(sheets.flatMap((sheet) => [...sheet.inks]));
      expect(inks.has(palette(2).line)).toBe(true);
      expect(inks.has(palette(1).line)).toBe(true);
      handle.dispose();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });

  test('has a form for every drawing that it lists', () => {
    for (const [width, height] of [[868, 645], [344, 287]] as const) {
      for (const [name, cell] of cellsOf(frameOf(width, height), [90, 70])) {
        const { cuts } = cell.make();
        expect(cuts.length, name).toBeGreaterThan(0);
        expect(cuts.every(({ data }) => data.every(Number.isFinite)), name).toBe(true);
      }
    }
  });

  test('changes from step to step in one movement, and the words follow the picture', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ reducedMotion: false });
    clock.run(2600, 50);
    for (const step of [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]) {
      handle.setStep(step);
      const before = sheets[0].sum;
      clock.run(300, 50);
      expect(sheets[0].sum).not.toBe(before);
      expect(labelBoxes(host)).toHaveLength(0);
      clock.run(1400, 50);
      const shown = wordsOf(host);
      if (step === NIGHT_STEP) {
        expect(shown).toContain('the self by night');
        clock.run(3500, 50);
      }
      for (const word of WORDS[step].wide) expect(wordsOf(host), `step ${step + 1}`).toContain(word);
    }
    expect(sheets.flatMap(({ faults }) => faults).slice(0, 5)).toEqual([]);
  });

  test('keeps up with a visitor who turns the pages quickly', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ reducedMotion: false });
    for (const step of [1, 2, 3, 4, 5, 0, 5, 2, 4, 1, 3]) {
      handle.setStep(step);
      clock.run(150);
    }
    clock.run(1600);
    expect(wordsOf(host)).toContain('the self by night');
    expect(gripOf(host).hidden).toBe(false);
    expect(sheets.flatMap(({ faults }) => faults).slice(0, 5)).toEqual([]);
  });

  test('leaves nothing behind when the visitor goes on', () => {
    const clock = handClock();
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const handle = open({ reducedMotion: false, initialStep: NIGHT_STEP });
    clock.run(300);
    pull(0, 0.4, 'sun');
    const grip = gripOf(host);
    handle.dispose();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
    const types = (spy: typeof added) => spy.mock.calls.map(([type]) => type).sort();
    expect(types(removed as unknown as typeof added)).toEqual(types(added));
    /* late calls do no harm */
    handle.dispose();
    handle.setStep(2);
    handle.setReducedMotion(true);
    point(grip, 'pointermove', 10, 10);
    press(grip, 'Home');
    clock.run(200);
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
  });

  test('explains what is in the picture', () => {
    expect(notes.length).toBeGreaterThanOrEqual(3);
    for (const { label, text } of notes) {
      expect(label.length).toBeGreaterThan(3);
      expect(text.length).toBeGreaterThanOrEqual(40);
    }
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import createParadiseScene, { notes } from '../../src/app/guided/scenes/paradise/paradiseScene';
import { palette } from '../../src/app/guided/scenes/paradise/stamps';
import { FLIGHT, Walk, shipAt } from '../../src/app/guided/scenes/paradise/walk';
import { BORDER, CIRCLE, FLOCK, GATE_CIRCLE, HERD, KING_GATE, KING_START, SHIPS, STEP_COUNT, WALK_STEP, familyOf, frameOf, grassOf, groundAt, looksOf, project } from '../../src/app/guided/scenes/paradise/world';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch13');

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
  [331, 253], [346, 268], [443, 233], [443, 283],
];

/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  {
    wide: ['the Heracleian stone, a magnet', 'iron', 'the Son as a serpent Peratics', 'the Logos, light from above Sethians', 'the water of Paradise Naassenes', 'a spark from the dark water', 'the divine part of man', 'each being takes what is its own'],
    phone: ['the magnet', 'iron', 'serpent Peratics', 'the Logos Sethians', 'water Naassenes', 'divine part of man', 'spark'],
  },
  { wide: ['the self, a second center', 'old names: fish, point, paradise', 'ego', 'thinks it is the highest'], phone: ['the self, a second center', 'ego', 'thinks it is highest'] },
  { wide: ['God himself: psychology cannot decide', 'the Father in not-knowing: the unconscious', 'picture of wholeness'], phone: ['God himself: psychology cannot decide', 'the Father in not-knowing: the unconscious', 'picture of wholeness'] },
  {
    wide: ['the Original Man, Adam', 'Eden, the brain', 'Pison, sight', 'Gihon, hearing', 'Tigris, smell', 'Euphrates, mouth', 'prayer goes out', 'food comes in'],
    phone: ['the Original Man, Adam', 'Eden, the brain', 'Pison, sight', 'Gihon, hearing', 'Tigris, smell', 'Euphrates, mouth', 'prayer goes out', 'food comes in'],
  },
  {
    wide: ['the one divides: consciousness begins', 'Moses, husband', 'Zipporah, wife', 'Miriam, sister', 'Jethro, the wise old man', 'man', 'woman', 'marriage quaternio'],
    phone: ['the one divides: consciousness begins', 'Moses', 'Zipporah', 'Miriam', 'Jethro', 'marriage quaternio'],
  },
  { wide: ['the Greek letter iota the whole Man as a point', 'spark of light', 'the soul circles its center (Plotinus)'], phone: ['the Greek letter iota the whole Man as a point', 'spark', 'the soul circles its center (Plotinus)'] },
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

const kingOf = (host: Element): HTMLButtonElement => host.querySelector('.paradise__king') as HTMLButtonElement;
const rootOf = (host: Element): HTMLElement => host.querySelector('.paradise') as HTMLElement;
const lineOf = (host: Element): string => host.querySelector('.paradise__line')?.textContent ?? '';
const placeOf = (host: Element): number[] => (rootOf(host).getAttribute('data-king') ?? '').split(' ').map(Number);
const lookingOf = (host: Element): number => Number(rootOf(host).getAttribute('data-looking'));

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
  name: string;
  /** Colors that were laid down. */
  inks: Set<string>;
  /** A short sum of everything that was drawn, to tell two pictures apart. */
  sum: number;
  faults: string[];
}

/** Drawing surfaces that remember what is drawn on them: the four of the scene and all prints. */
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

describe('the picture of chapter 13', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createParadiseScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
    return scene;
  };

  /** Point of the picture for a place in the garden of step 2. */
  const pixel = (x: number, z: number, width = 868, height = 645): [number, number] => {
    const [px, py] = project(looksOf(frameOf(width, height))[WALK_STEP], x, z);
    return [px, py];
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

  test('has one view for each step of the text and the walk in the step that asks for it', () => {
    expect(chapter?.steps).toHaveLength(STEP_COUNT);
    expect(chapter?.interaction.step).toBe(WALK_STEP + 1);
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
      }
      handle.dispose();
    }
    expect(faults).toEqual([]);
  });

  test('keeps the words off the white circle and the dashed border', () => {
    const faults: string[] = [];
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      const looks = looksOf(frameOf(width, height));
      for (const [step, radius, from, to] of [[2, CIRCLE, 0, 6.283], [2, looks[2].edge * BORDER, -0.98, 0.98], [3, GATE_CIRCLE, 0, 6.283]] as const) {
        handle.setStep(step);
        const boxes = labelBoxes(host);
        for (let part = 0; part <= 720; part += 1) {
          const angle = from + ((to - from) * part) / 720;
          const [x, y] = project(looks[step], Math.sin(angle) * radius, -Math.cos(angle) * radius);
          for (const { text, x0, x1, y0, y1 } of boxes) {
            if (x > x0 && x < x1 && y > y0 && y < y1) faults.push(`${width} x ${height}, step ${step + 1}: a line runs through "${text}"`);
          }
        }
      }
      handle.dispose();
    }
    expect([...new Set(faults)]).toEqual([]);
  });

  test('keeps the four sides of the marriage square equal and clear of the names', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 4 });
      const frame = frameOf(width, height);
      const [moses, zipporah, miriam, jethro] = familyOf(frame, looksOf(frame)[4]);
      const [left, top] = moses.joint;
      const [right, bottom] = jethro.joint;
      expect(zipporah.joint).toEqual([right, top]);
      expect(miriam.joint).toEqual([left, bottom]);
      expect(right - left).toBeCloseTo(bottom - top);
      for (const { text, x0, x1, y0, y1 } of labelBoxes(host)) {
        if (text === 'marriage quaternio') expect(y0).toBeGreaterThan(bottom);
        if (y1 < top || y0 > bottom || x1 < left || x0 > right) continue;
        expect(x0 > left && x1 < right && y0 > top && y1 < bottom, `${width}: ${text}`).toBe(true);
      }
      handle.dispose();
    }
  });

  test('draws what the description of each step says in quotes', () => {
    const handle = open();
    chapter?.steps.forEach(({ picture }, index) => {
      handle.setStep(index);
      const shown = wordsOf(host);
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(0);
      for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words);
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(60);
      expect(lineOf(host).length).toBeGreaterThan(20);
      /* two lines on a small phone */
      expect(lineOf(host).length, lineOf(host)).toBeLessThan(92);
    });
  });

  test('offers the king in step 2 and nowhere else, large enough for a finger', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        expect(kingOf(host).hidden, `${width}, step ${step + 1}`).toBe(step !== WALK_STEP);
      }
      handle.setStep(WALK_STEP);
      const { left, top, width: wide, height: high } = kingOf(host).style;
      expect(Number.parseFloat(wide)).toBeGreaterThanOrEqual(44);
      expect(Number.parseFloat(high)).toBeGreaterThanOrEqual(44);
      expect(Number.parseFloat(left)).toBeGreaterThanOrEqual(0);
      expect(Number.parseFloat(top)).toBeGreaterThanOrEqual(0);
      expect(kingOf(host).textContent).toContain('arrow keys');
      handle.dispose();
    }
  });

  test('leaves the herd below the king clear by setting his opening words above his crown', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open({ initialStep: WALK_STEP });
      const crown = Number.parseFloat(kingOf(host).style.top);
      const words = labelBoxes(host).filter(({ text }) => text === 'ego' || text.startsWith('thinks'));
      expect(words).toHaveLength(2);
      for (const word of words) expect(word.y1, `${width} px: ${word.text}`).toBeLessThan(crown);
      handle.dispose();
    }
  });

  test('finds the place on the ground under a point of the picture', () => {
    for (const look of looksOf(frameOf(868, 645)).slice(0, 5)) {
      for (const [x, z] of [[0, 0], [0.5, -0.6], [-0.7, 0.4], [0.1, 0.8]]) {
        const [px, py] = project(look, x, z);
        const [gx, gz] = groundAt(look, px, py);
        expect(gx).toBeCloseTo(x, 6);
        expect(gz).toBeCloseTo(z, 6);
      }
    }
  });

  test('lets the gold sparks rise in step 1, or shows them at their goal when motion is reduced', () => {
    const clock = handClock();
    const sparks = () => Array.from(host.querySelectorAll('[data-layer="sparks"] path')).filter(isShown).map((path) => path.getAttribute('d'));
    const handle = open({ reducedMotion: false });
    clock.run(100);
    const before = sparks();
    expect(before).toHaveLength(2);
    clock.run(600);
    sparks().forEach((way, index) => expect(way).not.toBe(before[index]));
    handle.setStep(1);
    clock.run(1500);
    expect(sparks()).toHaveLength(0);
    handle.setStep(0);
    clock.run(1500);
    expect(sparks()).toHaveLength(2);
    handle.dispose();
    open();
    const still = sparks();
    expect(still).toHaveLength(1);
    clock.run(600);
    expect(sparks()).toEqual(still);
  });

  test('brings iron to the stone in turn, repeats the pull and settles every piece with reduced motion', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    const pieces = () => Array.from(host.querySelectorAll('[data-iron]')).filter(isShown);
    const positions = () => pieces().map((node) => node.getAttribute('transform'));
    const visible = () => pieces().filter((node) => Number(node.getAttribute('opacity')) > 0.5);
    clock.run(200);
    expect(visible()).toHaveLength(1);
    const start = positions();
    clock.run(2300);
    const settled = positions();
    expect(visible().map((node) => node.getAttribute('data-iron'))).toEqual(['nail', 'ring', 'nail', 'arrowhead', 'nail']);
    settled.forEach((place, i) => expect(place).not.toBe(start[i]));
    clock.run(5900);
    expect(positions()).not.toEqual(settled);
    handle.setReducedMotion(true);
    expect(positions()).toEqual(settled);
    handle.setStep(1);
    expect(pieces()).toHaveLength(0);
    handle.setStep(0);
    expect(positions()).toEqual(settled);
    clock.run(500);
    expect(positions()).toEqual(settled);
  });

  test('brings the king in through the gate, once he has not been led yet', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    handle.setStep(WALK_STEP);
    clock.run(1000);
    expect(placeOf(host)).toEqual([...KING_GATE]);
    clock.run(4000);
    expect(placeOf(host)).toEqual([...KING_START]);
    point(host.querySelector('.paradise__picture') as HTMLElement, 'click', ...pixel(0.5, -0.4));
    clock.run(4000);
    handle.setStep(2);
    clock.run(1500);
    handle.setStep(WALK_STEP);
    clock.run(3000);
    expect(placeOf(host)[0]).toBeCloseTo(0.5, 1);
    expect(placeOf(host)[1]).toBeCloseTo(-0.4, 1);
    handle.dispose();
    open({ initialStep: WALK_STEP });
    expect(placeOf(host)).toEqual([...KING_START]);
  });

  test('keeps the king in hand when the garden changes size', () => {
    open({ initialStep: WALK_STEP });
    const king = kingOf(host);
    const [x, z] = placeOf(host);
    point(king, 'pointerdown', ...pixel(x, z));
    point(king, 'pointermove', ...pixel(0.5, -0.4));
    expect(rootOf(host).getAttribute('data-mood')).toBe('pass');
    setPictureSize(390, 319);
    window.dispatchEvent(new Event('resize'));
    expect(rootOf(host).getAttribute('data-mood')).toBe('pass');
    point(king, 'pointermove', ...pixel(-0.55, -0.3, 390, 319));
    expect(placeOf(host)[0]).toBeCloseTo(-0.55, 1);
    point(king, 'pointerup');
    expect(rootOf(host).getAttribute('data-mood')).toBe('rest');
  });

  test('lets the deer look at the passing king and then turns everything back to the stone', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: WALK_STEP });
    clock.run(4200);
    expect(lineOf(host)).toContain('Lead him through the garden');
    const [kx, kz] = placeOf(host);
    const from = pixel(kx, kz);
    const deer = HERD[2];
    const to = pixel(deer.x + 0.2, deer.z + 0.12);
    point(kingOf(host), 'pointerdown', ...from);
    point(kingOf(host), 'pointermove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 60);
    clock.run(400);
    point(kingOf(host), 'pointermove', ...to);
    clock.run(900);
    expect(rootOf(host).getAttribute('data-mood')).toBe('pass');
    expect(lookingOf(host)).toBeGreaterThan(0);
    expect(lineOf(host)).toMatch(/deer lift their heads/i);
    const [px, pz] = placeOf(host);
    expect(Math.hypot(px - deer.x - 0.2, pz - deer.z - 0.12)).toBeLessThan(0.03);
    point(kingOf(host), 'pointerup', ...to);
    clock.run(600);
    expect(rootOf(host).getAttribute('data-mood')).toBe('pull');
    clock.run(4000);
    expect(rootOf(host).getAttribute('data-mood')).toBe('rest');
    expect(lookingOf(host)).toBe(0);
    expect(placeOf(host)).toEqual([px, pz]);
    expect(lineOf(host)).toContain('point to the gold stone, not to the king');
  });

  test('goes where one taps, also round the stone, and answers the arrow keys', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: WALK_STEP });
    clock.run(4200);
    const picture = host.querySelector('.paradise__picture') as HTMLElement;
    point(picture, 'click', ...pixel(-0.55, -0.3));
    clock.run(6000);
    const [x, z] = placeOf(host);
    expect(Math.hypot(x + 0.55, z + 0.3)).toBeLessThan(0.02);
    expect(press(kingOf(host), 'ArrowRight')).toBe(false);
    clock.run(1500);
    expect(placeOf(host)[0]).toBeGreaterThan(x + 0.1);
    press(kingOf(host), 'ArrowDown');
    clock.run(1500);
    expect(placeOf(host)[1]).toBeGreaterThan(z + 0.1);
    expect(press(kingOf(host), 'a')).toBe(true);
  });

  test('keeps the words of the king clear of the others wherever he stands', () => {
    const faults: string[] = [];
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open({ initialStep: WALK_STEP });
      const picture = host.querySelector('.paradise__picture') as HTMLElement;
      for (let x = -0.9; x <= 0.91; x += 0.3) {
        for (let z = -0.9; z <= 0.91; z += 0.3) {
          point(picture, 'click', ...pixel(x, z, width, height));
          faults.push(...labelFaults(host, width, height, `${width} x ${height}, king at ${placeOf(host).join(', ')}`));
        }
      }
      handle.dispose();
    }
    expect(faults).toEqual([]);
  });

  test('lets the king kneel at the stone', () => {
    open({ initialStep: WALK_STEP });
    point(host.querySelector('.paradise__picture') as HTMLElement, 'click', ...pixel(0.02, 0.01));
    const [x, z] = placeOf(host);
    expect(Math.hypot(x, z)).toBeGreaterThan(0.15);
    expect(Math.hypot(x, z)).toBeLessThan(0.3);
    expect(rootOf(host).getAttribute('data-mood')).toBe('kneel');
    expect(lineOf(host)).toContain('kneels');
    expect(wordsOf(host)).toContain('ego');
    expect(wordsOf(host)).not.toContain('thinks it is the highest');
  });

  test('is drawn to the stone by itself when he comes near, and can leave again', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: WALK_STEP });
    clock.run(4200);
    point(host.querySelector('.paradise__picture') as HTMLElement, 'click', ...pixel(0.24, 0.35));
    clock.run(560);
    expect(Math.hypot(...(placeOf(host) as [number, number]))).toBeGreaterThan(0.37);
    clock.run(3800);
    expect(Math.hypot(...(placeOf(host) as [number, number]))).toBeLessThan(0.3);
    expect(rootOf(host).getAttribute('data-mood')).toBe('kneel');
    const [x, z] = placeOf(host);
    press(kingOf(host), 'ArrowRight');
    clock.run(4500);
    expect(rootOf(host).getAttribute('data-mood')).toBe('rest');
    expect(Math.abs(placeOf(host)[0] - x - 0.15)).toBeLessThan(0.01);
    expect(Math.abs(placeOf(host)[1] - z)).toBeLessThan(0.01);
  });

  test('shows finished pictures at once and stands still when motion is reduced', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      expect(clock.waiting.size, `step ${step + 1}`).toBe(0);
      expect(rootOf(host).getAttribute('data-step')).toBe(String(step + 1));
      expect(wordsOf(host)).toContain(WORDS[step].wide[0]);
    }
    handle.setStep(WALK_STEP);
    press(kingOf(host), 'ArrowLeft');
    expect(clock.waiting.size).toBe(0);
    expect(placeOf(host)[0]).toBeCloseTo(KING_START[0] - 0.15, 2);
    expect(rootOf(host).getAttribute('data-mood')).toBe('rest');
    const drawn = sheets.map(({ sum }) => sum);
    clock.run(500);
    expect(sheets.map(({ sum }) => sum)).toEqual(drawn);
  });

  test('draws every step without lost points and with gold in it', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const sheets = paperSurfaces();
    const gold = palette(2);
    for (const size of [[868, 645], [344, 287]] as const) {
      setPictureSize(size[0], size[1]);
      for (let step = 0; step < STEP_COUNT; step += 1) {
        sheets.length = 0;
        const handle = open({ initialStep: step });
        const where = `${size[0]}, step ${step + 1}`;
        expect(sheets.flatMap(({ faults }) => faults), where).toEqual([]);
        const inks = new Set(sheets.flatMap((sheet) => [...sheet.inks]));
        expect(inks.has(gold.line) || inks.has('#d4af37'), `${where}: gold`).toBe(true);
        expect(inks.size, where).toBeGreaterThan(4);
        handle.dispose();
      }
    }
  });

  test('changes from step to step in one movement and keeps the ocean moving', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ reducedMotion: false });
    clock.run(100);
    const ocean = sheets.find(({ name }) => name === 'ocean') as Sheet;
    const garden = sheets.find(({ name }) => name === 'garden') as Sheet;
    const before = ocean.sum;
    clock.run(200);
    expect(ocean.sum).not.toBe(before);
    for (const step of [1, 2, 3, 4, 5, 4, 0]) {
      const drawn = garden.sum;
      handle.setStep(step);
      expect(rootOf(host).getAttribute('data-step')).toBe(String(step + 1));
      clock.run(300);
      expect(wordsOf(host), `on the way to step ${step + 1}`).not.toContain(WORDS[step].wide[0]);
      expect(garden.sum).not.toBe(drawn);
      clock.run(1400);
      const shown = wordsOf(host);
      for (const word of WORDS[step].wide) expect(shown, `step ${step + 1}`).toContain(word);
    }
    expect(sheets.flatMap(({ faults }) => faults)).toEqual([]);
  });

  test('comes to the right picture when steps follow each other quickly', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    handle.setStep(3);
    clock.run(250);
    handle.setStep(4);
    clock.run(250);
    handle.setStep(1);
    expect(kingOf(host).hidden).toBe(true);
    clock.run(1500);
    expect(kingOf(host).hidden).toBe(false);
    const shown = wordsOf(host);
    expect(shown).toContain('the self, a second center');
    expect(shown).not.toContain('Moses');
    expect(shown).not.toContain('Eden');
  });

  test('leaves nothing behind when it is closed', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const clock = handClock();
    paperSurfaces();
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const handle = open({ reducedMotion: false, initialStep: WALK_STEP });
    const king = kingOf(host);
    clock.run(200);
    handle.setStep(4);
    clock.run(200);
    handle.dispose();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(removed.mock.calls.map(([type]) => type)).toEqual(added.mock.calls.map(([type]) => type));
    /* late calls do nothing */
    handle.dispose();
    handle.setStep(2);
    handle.setReducedMotion(true);
    press(king, 'ArrowRight');
    point(king, 'pointerdown', 10, 10);
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
  });

  test('explains what is free drawing and what comes from the text', () => {
    expect(notes.length).toBeGreaterThan(0);
    for (const { label, text } of notes) {
      expect(label.length).toBeGreaterThan(2);
      expect(text.length).toBeGreaterThan(40);
    }
  });
});

describe('the walk of the king', () => {
  const pass = (walk: Walk, seconds: number, each?: () => void) => {
    for (let time = 0; time < seconds; time += 0.016) {
      walk.advance(0.016);
      each?.();
    }
  };

  test('makes birds fly up, ships turn and grass bend; then all of it points to the stone again', () => {
    const tufts = grassOf(210);
    const walk = new Walk(tufts);
    let flown = 0;
    let turned = 0;
    let bent = 0;
    const watch = () => {
      flown = Math.max(flown, walk.birds.filter(({ air }) => air >= 0).length);
      turned = Math.max(turned, ...walk.ships.map(({ turn }) => turn));
      bent = Math.max(bent, walk.grass.filter(({ a }) => a > 0.8).length);
    };
    for (const [x, z] of [...FLOCK.slice(6, 7), [0.74, 0.5]]) {
      walk.send(x, z);
      pass(walk, 1.4, watch);
    }
    expect(flown).toBeGreaterThan(0);
    expect(turned).toBe(1);
    expect(bent).toBeGreaterThan(3);
    pass(walk, FLIGHT + 4);
    expect(walk.mood).toBe('rest');
    expect(walk.birds.every(({ air }) => air < 0)).toBe(true);
    expect(walk.ships.every(({ turn }) => turn === 0)).toBe(true);
    expect(walk.deer.every(({ lift, back }) => lift === 0 && back === 0)).toBe(true);
    tufts.forEach(({ x, z }, index) => {
      const far = Math.hypot(x, z);
      expect(walk.leans[index].x * x + walk.leans[index].z * z).toBeCloseTo(-far, 5);
      expect(walk.leans[index].glow).toBe(0);
    });
    expect(walk.advance(0.016)).toBe(false);
  });

  test('sends the pull out from the stone: what stands near it turns first', () => {
    const tufts = grassOf(210);
    const walk = new Walk(tufts);
    walk.send(0.5, 0.5);
    pass(walk, 2, () => undefined);
    walk.send(0.45, 0.4);
    const reached: { time: number; far: number }[] = [];
    let time = 0;
    pass(walk, 3, () => {
      time += 0.016;
      walk.leans.forEach(({ glow }, index) => {
        if (glow > 0.9) reached.push({ time, far: Math.hypot(tufts[index].x, tufts[index].z) });
      });
    });
    expect(reached.length).toBeGreaterThan(20);
    const near = reached.filter(({ far }) => far < 0.45).map((each) => each.time);
    const wide = reached.filter(({ far }) => far > 0.75).map((each) => each.time);
    expect(Math.max(...near)).toBeLessThan(Math.max(...wide));
    expect(Math.min(...near)).toBeLessThan(Math.min(...wide));
  });

  test('keeps him in the garden and out of the stone', () => {
    const walk = new Walk([]);
    const wild: [number, number][] = [[4, 0], [-3, 3], [0, -5], [0, 0], [0.05, -0.02], [Number.EPSILON, 0]];
    for (const [x, z] of wild) {
      walk.send(x, z);
      pass(walk, 5);
      const far = Math.hypot(...walk.king);
      expect(far).toBeLessThan(0.97);
      expect(far).toBeGreaterThan(0.18);
    }
    for (const ship of SHIPS) expect(Math.hypot(...shipAt(ship))).toBeGreaterThan(1.1);
  });
});

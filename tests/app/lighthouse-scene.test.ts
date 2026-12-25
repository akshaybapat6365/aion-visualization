// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import {
  BREACH, CHOICE, DRIVEN, FIELD, GROUND_HALF, ISLES, LANDING, LEAP, LEDGES, PULL_STEP, RETURN, STEP_COUNT, WATCHER,
  chestAt, deepOf, frameOf, groundTop, looksOf, mainSpan, onScreen, swimAt, wholeLine,
} from '../../src/app/guided/scenes/lighthouse/compose';
import { inside, palette } from '../../src/app/guided/scenes/lighthouse/engrave';
import createLighthouseScene, { notes } from '../../src/app/guided/scenes/lighthouse/lighthouseScene';
import { FOOT, edgesOf, spanAt } from '../../src/app/guided/scenes/lighthouse/mountain';
import { pulsesOf, stormOf } from '../../src/app/guided/scenes/lighthouse/paint';
import { stockOf } from '../../src/app/guided/scenes/lighthouse/stock';
import { CRANE, LAMP } from '../../src/app/guided/scenes/lighthouse/tower';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch1');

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
];

/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  {
    wide: ['ego', 'field of consciousness', 'a thought', 'a wish', 'threshold of consciousness', 'not conscious'],
    phone: ['ego', 'field of consciousness', 'a thought', 'a wish', 'threshold of consciousness', 'not conscious'],
  },
  {
    wide: ['ego', 'could widen without end', 'unknown outside: the world', 'unknown inside: the unconscious'],
    phone: ['ego', 'could widen without end', 'unknown outside: the world', 'unknown inside: the unconscious'],
  },
  {
    wide: ['body: inner signals', 'mind: contents', '1  recalled at will', '2  breaks in uninvited', '3  never conscious (inferred)'],
    phone: ['body: inner signals', 'mind: contents', '1  recalled at will', '2  breaks in uninvited', '3  never conscious (inferred)'],
  },
  { wide: ['ego: a part', 'the self: the whole person', 'seen only by others'], phone: ['ego: a part', 'the self: the whole person', 'seen only by others'] },
  { wide: ['free choice', 'the self acts on the ego', 'events in the outer world'], phone: ['free choice', 'the self acts on the ego', 'events in the outer world'] },
  {
    wide: ['ego', 'other people', 'personal unconscious: this one life', 'collective unconscious: the same in everyone', 'hypothesis'],
    phone: ['ego', 'other people', 'personal unconscious: this one life', 'collective unconscious: the same in everyone', 'hypothesis'],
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

/** Room for the tests that draw everything, on a machine that is busy with other things. */
const SLOW = 30_000;

const CHEST = 0;
const FISH = 1;
const UNSEEN = 2;

const gripsOf = (host: Element): HTMLButtonElement[] => Array.from(host.querySelectorAll('button.lighthouse__grip'));
const lineOf = (host: Element): string => host.querySelector('.lighthouse__line')?.textContent ?? '';

/** Room of a grip in the picture, with the middle of its number. */
function roomOf(grip: HTMLElement): { x0: number; y0: number; x1: number; y1: number; nx: number; ny: number } {
  const [, x, y] = (grip.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/) ?? []).map(Number);
  const number = grip.querySelector('.lighthouse__number') as HTMLElement;
  const half = grip.clientWidth < 600 ? 11 : 13;
  return { x0: x, y0: y, x1: x + parseFloat(grip.style.width), y1: y + parseFloat(grip.style.height), nx: x + parseFloat(number.style.left) + half, ny: y + parseFloat(number.style.top) + half };
}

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
    arc(x: number, y: number, r: number, from: number, to: number) {
      this.moveTo(x + r, y + from);
      this.moveTo(x - r, y + to);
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

describe('the picture of chapter 1', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createLighthouseScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
    return scene;
  };

  /** Drags one of the three things upward by so many pixels, without letting go. */
  const drag = (find: number, rise: number) => {
    const grip = gripsOf(host)[find];
    const { nx, ny } = roomOf(grip);
    point(grip, 'pointerdown', nx, ny);
    for (let part = 1; part <= 6; part += 1) point(grip, 'pointermove', nx, ny - (rise * part) / 6);
    return { grip, x: nx, y: ny - rise };
  };
  const middle = (find: number): number => {
    const { y0, y1 } = roomOf(gripsOf(host)[find]);
    return (y0 + y1) / 2;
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

  test('has one view for each step of the text and the rope in the step that asks for it', () => {
    expect(chapter?.steps).toHaveLength(STEP_COUNT);
    expect(chapter?.interaction.step).toBe(PULL_STEP + 1);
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

  test('lets the tight rope pass beside the words at every size', () => {
    const faults: string[] = [];
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const frame = frameOf(width, height);
      const look = looksOf(frame)[PULL_STEP];
      const [ax, ay] = onScreen(look, CRANE);
      const [bx, by] = onScreen(look, deepOf(frame).unknown);
      const handle = open({ initialStep: PULL_STEP });
      /* Pull the hook to the cave so the words follow the chest back to its ledge. */
      gripsOf(host)[UNSEEN].click();
      for (const grip of gripsOf(host)) {
        const { nx, ny } = roomOf(grip);
        const gap = Math.abs((nx - ax) * (by - ay) - (ny - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay);
        if (gap <= (frame.narrow ? 11 : 13)) faults.push(`${width} x ${height}: number ${grip.textContent}`);
      }
      for (const { text, x0, y0, x1, y1 } of labelBoxes(host)) {
        for (let part = 0; part <= 200; part += 1) {
          const [x, y] = [ax + ((bx - ax) * part) / 200, ay + ((by - ay) * part) / 200];
          if (x > x0 && x < x1 && y > y0 && y < y1) {
            faults.push(`${width} x ${height}: "${text}"`);
            break;
          }
        }
      }
      handle.dispose();
    }
    expect(faults).toEqual([]);
  });

  test('draws what the description of each step says in quotes, and no other words', () => {
    const handle = open();
    chapter?.steps.forEach(({ picture }, index) => {
      handle.setStep(index);
      const shown = wordsOf(host).replace(/[123] {2}/g, '');
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(2);
      for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words);
      for (const { text } of labelBoxes(host)) expect(quoted.join(' '), `step ${index + 1}`).toContain(text.replace(/^[123] {2}/, ''));
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(60);
    });
  });

  test('says in one short line what is seen, in every step and after every pull', () => {
    const handle = open();
    const lines = new Set<string>();
    const read = () => {
      const line = lineOf(host);
      lines.add(line);
      expect(line.length).toBeGreaterThan(20);
      /* two lines on a small phone */
      expect(line.length, line).toBeLessThan(100);
    };
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      read();
    }
    handle.setStep(PULL_STEP);
    for (const find of [CHEST, CHEST, FISH, UNSEEN]) {
      gripsOf(host)[find].click();
      read();
    }
    expect(lines.size).toBe(STEP_COUNT + 4);
  });

  test('offers the three things in step 3 and nowhere else, inside the picture and large enough for a finger', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        expect(gripsOf(host).map(({ hidden }) => hidden), `${width}, step ${step + 1}`).toEqual(Array(3).fill(step !== PULL_STEP));
      }
      handle.setStep(PULL_STEP);
      gripsOf(host).forEach((grip, index) => {
        const { x0, y0, x1, y1, nx, ny } = roomOf(grip);
        const where = `${width}, thing ${index + 1}`;
        expect(Math.min(x1 - x0, y1 - y0), where).toBeGreaterThanOrEqual(44);
        expect(nx > x0 && nx < x1 && ny > y0 && ny < y1, where).toBe(true);
        expect(nx, where).toBeGreaterThan(12);
        expect(nx, where).toBeLessThan(width - 12);
        expect(ny, where).toBeGreaterThan(12);
        expect(ny, where).toBeLessThan(height - 10);
        expect(grip.textContent).toBe(String(index + 1));
        expect(grip.getAttribute('aria-label')).toContain('pull it up');
      });
      handle.dispose();
    }
  });

  test('lets the chest follow the hand into the light and sink back when it is let go halfway', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: PULL_STEP });
    clock.run(300);
    const deep = middle(CHEST);
    const low = drag(CHEST, 22);
    clock.run(400);
    expect(lineOf(host)).toContain('It follows your hand.');
    const half = middle(CHEST);
    expect(deep - half).toBeGreaterThan(14);
    point(low.grip, 'pointerup', low.x, low.y);
    clock.run(2500);
    expect(lineOf(host)).toContain('Out of mind.');
    expect(middle(CHEST)).toBeCloseTo(deep, 0);

    const high = drag(CHEST, 110);
    clock.run(700);
    point(high.grip, 'pointerup', high.x, high.y);
    clock.run(900);
    expect(lineOf(host)).toContain('Recalled at will.');
    const frame = frameOf(868, 645);
    /* it stands above the water, on the rock beside the tower */
    expect(roomOf(gripsOf(host)[CHEST]).ny).toBeLessThan(onScreen(looksOf(frame)[PULL_STEP], [0, 6])[1]);
    expect(gripsOf(host)[CHEST].getAttribute('aria-label')).toContain('sink back');
  });

  test('brings nothing up with the fish, which then leaps by itself and comes home', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: PULL_STEP });
    clock.run(300);
    const { grip, x, y } = drag(FISH, 60);
    const ledge = roomOf(grip);
    clock.run(100);
    expect(lineOf(host)).toContain('It slips off.');
    point(grip, 'pointerup', x, y);
    clock.run(1200);
    expect(lineOf(host)).toContain('Breaks in uninvited.');
    expect(lineOf(host)).toContain('You got nothing');
    clock.run(600);
    expect(roomOf(grip).ny).toBeLessThan(onScreen(looksOf(frameOf(868, 645))[PULL_STEP], [0, 0])[1]);
    clock.run((LEAP + RETURN) * 1000 + 400);
    expect(roomOf(grip)).toEqual(ledge);
    point(grip, 'pointerdown', x, y);
    point(grip, 'pointermove', x, y - 7);
    expect(lineOf(host)).toContain('The hook holds the old fish.');
  });

  test('keeps the fish number in the light with the fish in the still view', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open({ initialStep: PULL_STEP });
      const [chest, fish] = gripsOf(host);
      const surface = looksOf(frameOf(width, height))[PULL_STEP].y;
      const jumping = roomOf(fish);
      expect(jumping.ny).toBeLessThan(surface);
      chest.click();
      expect(roomOf(fish).ny).toBeGreaterThan(surface);
      fish.click();
      expect(roomOf(fish)).toEqual(jumping);
      handle.dispose();
    }
  });

  test('places the recall label just below the lifted chest or beside its resting place on desktop', () => {
    open({ initialStep: PULL_STEP });
    const [chest, , cave] = gripsOf(host);
    const words = () => labelBoxes(host).find(({ text }) => text === '1  recalled at will')!;
    const up = roomOf(chest);
    expect(words().x0).toBeLessThan(up.nx);
    expect(words().x1).toBeGreaterThan(up.nx);
    expect(words().y0 - up.ny).toBeGreaterThan(13);
    expect(words().y0 - up.ny).toBeLessThan(36);
    cave.click();
    const down = roomOf(chest);
    expect(words().x0 - down.nx).toBeGreaterThan(13);
    expect(words().x0 - down.nx).toBeLessThan(48);
    expect(Math.abs(words().y1 - down.ny)).toBeLessThan(16);
  });

  test('keeps the moving number off the labels throughout the leap and return', () => {
    const faults = new Set<string>();
    for (const [width, height] of PICTURE_SIZES) {
      const clock = handClock();
      setPictureSize(width, height);
      const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
      const [chest, fish] = gripsOf(host);
      fish.click();
      const labels = labelBoxes(host);
      const radius = width < 600 ? 11 : 13;
      for (let t = 0; t < 5500; t += 32) {
        clock.run(32);
        if (Number(fish.querySelector('span')?.style.opacity) < 0.05) continue;
        const { nx, ny } = roomOf(fish);
        const one = roomOf(chest);
        if (Math.hypot(nx - one.nx, ny - one.ny) < 2 * radius) faults.add(`${width} at ${t} ms: chest`);
        for (const box of labels) {
          if (nx + radius > box.x0 && nx - radius < box.x1 && ny + radius > box.y0 && ny - radius < box.y1) {
            faults.add(`${width} at ${t} ms: ${box.text}`);
          }
        }
      }
      handle.dispose();
    }
    expect([...faults]).toEqual([]);
  });

  test('shows the pulses dying away with one faint pulse reaching the waterline', () => {
    const pulses = pulsesOf(0, true);
    expect(pulses.filter(({ at }) => at < 0.75).length).toBeGreaterThan(2);
    expect(pulses.filter(({ at }) => at > 0.85)).toHaveLength(1);
    expect(pulses[pulses.length - 1].strong).toBeLessThan(0.5);
    let arrivals = 0;
    for (let tick = 1; tick <= 600; tick += 1) {
      const arriving = pulsesOf(tick / 60, false).filter(({ at }) => at >= 0.88);
      expect(arriving.length).toBeLessThanOrEqual(1);
      if (arriving.length) {
        arrivals += 1;
        expect(arriving[0].strong).toBeLessThan(0.5);
      }
    }
    expect(arrivals).toBeGreaterThan(0);
  });

  test('pulls at the third thing and gets nothing', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: PULL_STEP });
    clock.run(300);
    const before = roomOf(gripsOf(host)[UNSEEN]);
    const { grip, x, y } = drag(UNSEEN, 140);
    clock.run(900);
    expect(lineOf(host)).toContain('Never conscious.');
    expect(roomOf(gripsOf(host)[UNSEEN])).toEqual(before);
    point(grip, 'pointerup', x, y);
    clock.run(2000);
    expect(roomOf(gripsOf(host)[UNSEEN])).toEqual(before);
    expect(middle(CHEST)).toBeGreaterThan(onScreen(looksOf(frameOf(868, 645))[PULL_STEP], [0, 0])[1]);
  });

  test('lets the fish come uninvited when nobody pulls', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    clock.run(1800);
    handle.setStep(PULL_STEP);
    clock.run(4000);
    expect(lineOf(host)).toContain('Two bases carry the ego.');
    clock.run(6500);
    expect(lineOf(host)).toContain('Nobody pulled.');
  });

  test('answers a tap, Enter and the arrow keys, and leaves other keys to the page', () => {
    const clock = handClock();
    open({ reducedMotion: false, initialStep: PULL_STEP });
    clock.run(300);
    const [chest, fish] = gripsOf(host);
    const { nx, ny } = roomOf(chest);
    point(chest, 'pointerdown', nx, ny);
    point(chest, 'pointerup', nx, ny);
    clock.run(2500);
    expect(lineOf(host)).toContain('Recalled at will.');
    expect(press(chest, 'Tab')).toBe(true);
    expect(press(chest, 'ArrowDown')).toBe(false);
    clock.run(2500);
    expect(lineOf(host)).toContain('Out of mind.');
    expect(press(chest, 'ArrowUp')).toBe(false);
    clock.run(2500);
    expect(lineOf(host)).toContain('Recalled at will.');
    /* Enter and the space bar arrive as a click without a pointer */
    fish.click();
    clock.run(2300);
    expect(lineOf(host)).toContain('Breaks in uninvited.');
  });

  test('keeps the chest where it is pulled and the fish on its own way', () => {
    expect(chestAt(0)).toEqual(LEDGES[0]);
    expect(chestAt(1)).toEqual(LANDING);
    const ways = Array.from({ length: 21 }, (_, index) => chestAt(index / 20));
    /* it rises all the way, and at the very end it is set down on the rock */
    ways.slice(1, 17).forEach(([, y], index) => expect(y).toBeLessThanOrEqual(ways[index][1]));
    const { fish } = deepOf(frameOf(868, 645));
    expect(swimAt(-1, fish).at).toEqual(fish);
    expect(swimAt(LEAP + RETURN, fish).at).toEqual(fish);
    const leap = Array.from({ length: 60 }, (_, index) => swimAt((index / 60) * LEAP, fish).at);
    /* it comes from outside the light, crosses it above the lamp and leaves it again */
    expect(BREACH).toBeGreaterThan(FIELD);
    expect(Math.min(...leap.map(([, y]) => y))).toBeLessThan(LAMP[1]);
    expect(leap[0][0]).toBeGreaterThan(FIELD);
    expect(leap[59][0]).toBeLessThan(-FIELD);
  });

  test('draws the line of the self round lamp and mountain, and leaves the other person outside', () => {
    const { above, below } = wholeLine();
    const round = [...above, ...below];
    expect(inside(round, LAMP[0], LAMP[1])).toBe(true);
    for (let y = 2; y < FOOT; y += 8) {
      const [left, right] = mainSpan(y);
      expect(inside(round, left, y), `left flank at ${y}`).toBe(true);
      expect(inside(round, right, y), `right flank at ${y}`).toBe(true);
    }
    expect(inside(round, WATCHER[0] + 44 * 1.75, WATCHER[1])).toBe(false);
    /* firm above the water, dotted below it */
    expect(Math.max(...above.map(([, y]) => y))).toBeLessThanOrEqual(0);
    expect(Math.min(...below.map(([, y]) => y))).toBeGreaterThan(-20);
  });

  test('turns the light where the keeper wants, and then both forces throw it off', () => {
    const calm = stormOf(1.2, 1);
    expect(calm.aim).toBeCloseTo(CHOICE);
    expect(calm.lean).toBeCloseTo(0);
    const after = stormOf(99, 1);
    expect(after.aim).toBeCloseTo(DRIVEN);
    expect(Math.abs(after.lean)).toBeGreaterThan(0.1);
    expect(Math.cos(calm.aim)).toBeCloseTo(-1);
    expect(Math.cos(after.aim)).toBeGreaterThan(0);
    expect(Math.sin(after.aim)).toBeLessThan(-0.8);
    /* Both limits are visible when the light is deflected. */
    expect(stormOf(1.75, 1).force).toBeGreaterThan(0.9);
    expect(stormOf(1.75, 1).wave).toBeGreaterThan(0.9);
    open({ initialStep: 4 });
    expect(lineOf(host)).toContain('Two limits on the will.');
    expect(chapter?.steps[4].picture).not.toContain('equally strong');
  });

  test('sets every mountain on one ground that runs past both edges', () => {
    for (const [width, height] of PICTURE_SIZES) {
      const look = looksOf(frameOf(width, height))[5];
      expect(onScreen(look, [-GROUND_HALF, 0])[0], `${width}`).toBeLessThan(0);
      expect(onScreen(look, [GROUND_HALF, 0])[0], `${width}`).toBeGreaterThan(width);
      expect(onScreen(look, [0, FOOT])[1], `${width}`).toBeLessThan(height * 0.8);
      for (const { x } of ISLES) {
        const [px] = onScreen(look, [x, 0]);
        expect(px > 24 && px < width - 24, `${width}`).toBe(true);
      }
    }
    for (const { x, peak } of ISLES) {
      const edges = edgesOf(peak);
      const [left, right] = spanAt(edges, FOOT - 20);
      for (const at of [x + left, x, x + right]) expect(groundTop(at)).toBeLessThan(FOOT + 20);
    }
  });

  test('stands still and finished when motion is reduced, and answers every pull at once', () => {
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
    handle.setStep(PULL_STEP);
    const [chest, fish, unseen] = gripsOf(host);
    const answers: readonly [HTMLElement, string][] = [[chest, 'Recalled at will.'], [chest, 'Out of mind.'], [fish, 'Breaks in uninvited.'], [unseen, 'Never conscious.']];
    for (const [grip, answer] of answers) {
      const sum = sheets[0].sum;
      grip.click();
      expect(lineOf(host)).toContain(answer);
      expect(sheets[0].sum).not.toBe(sum);
      expect(clock.waiting.size).toBe(0);
    }
  }, SLOW);

  test('draws every step without a lost point and in its three inks', () => {
    for (const [width, height] of [[868, 645], [390, 319], [344, 287]] as const) {
      setPictureSize(width, height);
      const sheets = paperSurfaces();
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) handle.setStep(step);
      handle.setStep(PULL_STEP);
      for (const grip of gripsOf(host)) grip.click();
      expect(sheets.flatMap(({ faults }) => faults).slice(0, 5)).toEqual([]);
      const inks = new Set(sheets.flatMap((sheet) => [...sheet.inks]));
      for (const tone of [1, 2, 3]) expect(inks.has(palette(tone).line), `tone ${tone}`).toBe(true);
      handle.dispose();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  }, SLOW);

  test('has a form for every drawing that it lists', () => {
    for (const [width, height] of [[868, 645], [344, 287]] as const) {
      const { cells, parts } = stockOf(frameOf(width, height));
      for (const editions of parts.values()) for (const { name } of editions) expect(cells.has(name), name).toBe(true);
      for (const [name, cell] of cells) {
        let plate = cell.make();
        if ('next' in plate) {
          let turn = plate.next();
          while (!turn.done) turn = plate.next();
          plate = turn.value;
        }
        expect(plate.cuts.length, name).toBeGreaterThan(0);
        expect(plate.cuts.every(({ data }) => data.every(Number.isFinite)), name).toBe(true);
      }
    }
  }, SLOW);

  test('changes from step to step in one movement, and the words follow the picture', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ reducedMotion: false });
    clock.run(2600, 50);
    for (const step of [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]) {
      handle.setStep(step);
      const before = sheets[0].sum;
      clock.run(450, 50);
      expect(sheets[0].sum).not.toBe(before);
      expect(labelBoxes(host)).toHaveLength(0);
      clock.run(1400, 50);
      const shown = wordsOf(host);
      for (const word of WORDS[step].wide) expect(shown, `step ${step + 1}`).toContain(word);
    }
    expect(sheets.flatMap(({ faults }) => faults).slice(0, 5)).toEqual([]);
  }, SLOW);

  test('keeps up with a visitor who turns the pages quickly', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ reducedMotion: false });
    for (const step of [1, 2, 3, 4, 5, 0, 5, 3, 4, 1, 2]) {
      handle.setStep(step);
      clock.run(150);
    }
    clock.run(1600);
    expect(wordsOf(host)).toContain('mind: contents');
    expect(gripsOf(host).every(({ hidden }) => !hidden)).toBe(true);
    expect(sheets.flatMap(({ faults }) => faults).slice(0, 5)).toEqual([]);
  }, SLOW);

  test('changes to the finished picture when the visitor asks for less movement on the way', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    clock.run(500);
    handle.setStep(3);
    clock.run(200);
    handle.setReducedMotion(true);
    expect(clock.waiting.size).toBe(0);
    for (const word of WORDS[3].wide) expect(wordsOf(host)).toContain(word);
    handle.setReducedMotion(false);
    expect(clock.waiting.size).toBe(1);
  });

  test('leaves nothing behind when the visitor goes on', () => {
    const clock = handClock();
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
    clock.run(300);
    const { grip, x, y } = drag(FISH, 50);
    clock.run(300);
    handle.dispose();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
    const types = (spy: typeof added) => spy.mock.calls.map(([type]) => type).sort();
    expect(types(removed as unknown as typeof added)).toEqual(types(added));
    /* late calls do no harm */
    handle.dispose();
    handle.setStep(2);
    handle.setReducedMotion(true);
    point(grip, 'pointermove', x, y - 30);
    point(grip, 'pointerup', x, y - 30);
    grip.click();
    press(grip, 'ArrowUp');
    clock.run(600);
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
  });

  test('explains the parts of the picture in plain sentences', () => {
    expect(notes.length).toBeGreaterThanOrEqual(4);
    for (const { label, text } of notes) {
      expect(label.length).toBeGreaterThan(3);
      expect(text.length).toBeGreaterThan(40);
      expect(text).toMatch(/[.!?]$/);
    }
  });
});

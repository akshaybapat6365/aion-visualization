// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { GOLD, INK, MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { angleOf, polar, yearOf } from '../../src/app/guided/scenes/starClock/clockwork';
import { Art, CIRCUIT, DOORS, FIRST_YEAR, GROUPS, LAST_STOP, LAST_YEAR, RIM, SKY, STEP_COUNT, STOPS, TURN_STEP, WHEELS, frameOf, glassAt, greatAt, looksOf, on } from '../../src/app/guided/scenes/starClock/compose';
import { Plate } from '../../src/app/guided/scenes/starClock/engrave';
import { crescent } from '../../src/app/guided/scenes/starClock/signs';
import createStarClockScene, { notes } from '../../src/app/guided/scenes/starClock/starClockScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch7');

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
  {
    wide: ['16th century: the Church splits', 'second fish: movement outward', 'first fish: striving upward', 'next: the Water Carrier', 'spring point'],
    phone: ['the Church splits', 'second fish: outward', 'first fish: upward', 'the Water Carrier', 'spring point'],
  },
  {
    wide: ['1558: letter to Henry II', '1792: the Church attacked, the age renewed', '1792', 'second Antichrist'],
    phone: ['1558: letter to Henry II', '1792: Church attacked, age renewed', '1792', 'second Antichrist'],
  },
  {
    wide: ['1414: d’Ailly', '1558: Nostradamus', '1693: due to meet', 'Cardinal Pierre d’Ailly', '1789', '1792', '3 years', 'Saturn', 'Jupiter'],
    phone: ['1414: d’Ailly', '1558: Nostradamus', '1693: due to meet', 'Cardinal Pierre d’Ailly', '1789', '1792', '3 years', 'Saturn', 'Jupiter'],
  },
  {
    wide: ['11 B.C.: Christ', '289', '589', '889', '1189', '1489', '1789', 'Saturn', 'ten circuits: 300 years'],
    phone: ['Christ', '289', '589', '889', '1189', '1489', '1789', 'Saturn', 'ten circuits: 300 years'],
  },
  {
    wide: ['N', 'E', 'W', 'north wind: the devil', 'Ezekiel’s vision of God'],
    phone: ['N', 'E', 'W', 'north wind: the devil', 'Ezekiel’s vision of God'],
  },
  {
    wide: ['a first Antichrist?', 'Luther', 'Mohammed', 'Nero', 'second Antichrist', 'mouthpiece of the antichristian age'],
    phone: ['a first Antichrist?', 'Luther', 'Mohammed', 'Nero', 'second Antichrist', 'mouthpiece of his age'],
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

/** What is wrong with the type of the picture as it stands now. */
function typeFaults(host: Element, width: number, height: number): string[] {
  const faults: string[] = [];
  const boxes = labelBoxes(host);
  const dots = Array.from(host.querySelectorAll('svg circle'))
    .filter(isShown)
    .map((dot) => ['cx', 'cy', 'r'].map((name) => Number(dot.getAttribute(name))));
  if (!boxes.length) faults.push('no label');
  boxes.forEach((a, index) => {
    if (a.size < MIN_LABEL_SIZE) faults.push(`"${a.text}" is set in ${a.size} px`);
    if (a.x0 < 2 || a.x1 > width - 2 || a.y0 < 1 || a.y1 > height - 1) faults.push(`"${a.text}" leaves the frame`);
    for (const [cx, cy, r] of dots) {
      if (a.x0 < cx + r && cx - r < a.x1 && a.y0 < cy + r && cy - r < a.y1) faults.push(`"${a.text}" lies on the end of a line`);
    }
    for (const b of boxes.slice(index + 1)) {
      if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) faults.push(`"${a.text}" meets "${b.text}"`);
    }
  });
  return faults;
}

/** The test places its finger on whole pixels, and on the small dial a pixel is about six years wide. */
const NEAR = 8;

const saturnOf = (host: Element): HTMLElement => host.querySelector('.star-clock__handle') as HTMLElement;
const lineOf = (host: Element): string => host.querySelector('.star-clock__line')?.textContent ?? '';
const yearIn = (host: Element): number => Number(host.querySelector('.star-clock')?.getAttribute('data-year'));

/** Place of a year on the dial of the fourth step; the picture stands at the corner of the page. */
function placeOf(year: number, reach: number, [width, height]: readonly [number, number] = [868, 645]): [number, number] {
  const [x, y] = on(looksOf(frameOf(width, height))[TURN_STEP], polar(angleOf(year), reach));
  return [x, y];
}

function point(target: Element, type: string, [clientX, clientY]: readonly [number, number] = [0, 0]) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }));
}

function tap(target: Element, place: readonly [number, number]) {
  for (const type of ['pointerdown', 'pointerup', 'click']) point(target, type, place);
}

function press(target: Element, key: string, shiftKey = false): boolean {
  return target.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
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
  vi.spyOn(performance, 'now').mockImplementation(() => now);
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
    sheets.set(this.getAttribute('data-canvas') ?? '', sheet);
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

/** Every engraved plate in a part of the drawing, with its name. */
function platesIn(value: unknown, name: string): [string, Plate][] {
  if (value instanceof Plate) return [[name, value]];
  if (Array.isArray(value)) return value.flatMap((part, index) => platesIn(part, `${name} ${index + 1}`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, part]) => platesIn(part, `${name}, ${key}`));
  return [];
}

describe('the picture of chapter 7', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createStarClockScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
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

  test('has one picture for each step of the text', () => {
    expect(chapter?.steps).toHaveLength(STEP_COUNT);
    expect(chapter?.interaction.step).toBe(TURN_STEP + 1);
    for (const [width, height] of PICTURE_SIZES) expect(looksOf(frameOf(width, height))).toHaveLength(STEP_COUNT);
  });

  test('gives three hundred years to an hour, with 11 B.C. at six and 1789 at twelve', () => {
    const hours = STOPS.map(({ year }) => Math.round((angleOf(year) * 180) / Math.PI));
    expect(hours).toEqual([-180, -150, -120, -90, -60, -30, 0]);
    for (const { year } of STOPS) expect(yearOf(angleOf(year))).toBeCloseTo(year, 6);
    expect(LAST_YEAR - LAST_STOP).toBe(3);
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

  test('points to the spring sun, then sets 1792 beside the arrow on the rim', () => {
    const handle = open();
    const [fish, letter] = looksOf(frameOf(868, 645));
    const [sx, sy] = on(fish, polar(angleOf(fish.handYear), 0.755));
    const dot = host.querySelector('[data-layer="step-1"] circle[fill="' + GOLD + '"]');
    expect(Math.hypot(Number(dot?.getAttribute('cx')) - sx, Number(dot?.getAttribute('cy')) - sy)).toBeLessThan(0.13 * fish.r);
    handle.setStep(1);
    const [x, y] = on(letter, polar(angleOf(LAST_YEAR), RIM));
    const landing = labelBoxes(host).find(({ text }) => text === '1792');
    expect(landing?.x0).toBeGreaterThan(x);
    expect(Math.hypot((landing?.x0 ?? 0) - x, (landing?.y1 ?? 0) - y)).toBeLessThan(20);
    expect(host.querySelector('[data-label="landing"]')?.getAttribute('fill')).toBe(GOLD);
  });

  test('keeps both dates and their three-year interval inside the glass, with room for the handle', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 2 });
      const frame = frameOf(width, height);
      const { radius, plate } = new Art(frame).glass;
      const [x, y] = glassAt(looksOf(frame)[2], radius);
      const dates = labelBoxes(host).filter(({ text }) => ['1789', '1792', '3 years'].includes(text));
      expect(dates).toHaveLength(3);
      for (const date of dates) {
        for (const edge of [date.x0, date.x1]) expect(Math.hypot(edge - x, date.y1 - y)).toBeLessThan(radius * 0.9);
      }
      expect(dates[0].x1).toBeLessThan(x);
      expect(dates[1].x0).toBeGreaterThan(x);
      expect(host.querySelector('[data-label="year-1789"]')?.getAttribute('fill')).toBe(GOLD);
      expect(host.querySelector('[data-label="year-1792"]')?.getAttribute('fill')).toBe(INK);
      for (const { ink, data } of plate.cuts) {
        for (let i = 0; i < data.length; i += ink === 'cover' ? 2 : 3) {
          if (x + data[i] >= width || y + data[i + 1] <= 0) throw new Error(`Glass cut off at ${width} px`);
        }
      }
      handle.dispose();
    }
  });

  test('groups three names under the question and leaves room for the waves on phones', () => {
    for (const [width, height] of PICTURE_SIZES) {
      const frame = frameOf(width, height);
      if (!frame.narrow) continue;
      setPictureSize(width, height);
      const handle = open({ initialStep: 5 });
      const names = labelBoxes(host).filter(({ text }) => ['Luther', 'Mohammed', 'Nero'].includes(text));
      expect(names).toHaveLength(3);
      expect(new Set(names.map(({ x0 }) => x0)).size).toBe(1);
      expect(labelBoxes(host).find(({ text }) => text === 'Antichrist?')?.y1).toBeLessThan(names[0].y0);
      expect(host.querySelector('[data-layer="step-6"] path')).toBeTruthy();
      const mouth = greatAt(frame)[0] + 0.515 * new Art(frame).greatLong;
      expect(width - mouth).toBeGreaterThan(25);
      handle.dispose();
    }
  });

  test('sets every label in readable type, inside the frame and clear of the others, at every size', () => {
    const problems: string[] = [];
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        problems.push(...typeFaults(host, width, height).map((fault) => `${width} x ${height}, step ${step + 1}: ${fault}`));
        if (step !== TURN_STEP) continue;
        for (const year of [...STOPS.slice(1).map((stop) => stop.year), LAST_YEAR]) {
          press(saturnOf(host), 'ArrowRight');
          expect(yearIn(host)).toBe(year);
          problems.push(...typeFaults(host, width, height).map((fault) => `${width} x ${height}, year ${year}: ${fault}`));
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
      const shown = wordsOf(host);
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(0);
      for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words);
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(60);
      expect(lineOf(host).length).toBeGreaterThan(20);
    });
  });

  test('offers the hand of Saturn in step 4 and nowhere else', () => {
    const handle = open();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      expect(saturnOf(host).hidden, `step ${step + 1}`).toBe(step !== TURN_STEP);
    }
    expect(saturnOf(host).getAttribute('role')).toBe('slider');
    expect(saturnOf(host).tabIndex).toBe(0);
  });

  test('keeps Saturn and the banner clear of the hand throughout its sweep', () => {
    const faults: string[] = [];
    for (const size of [[320, 255], [344, 287], [390, 319], [560, 415], [820, 554], [868, 645]] as const) {
      const [width, height] = size;
      setPictureSize(width, height);
      const handle = open({ initialStep: TURN_STEP });
      const hand = saturnOf(host);
      const dial = looksOf(frameOf(width, height))[TURN_STEP];
      for (let year = FIRST_YEAR; year <= LAST_STOP; year += CIRCUIT) {
        if (year !== FIRST_YEAR) press(hand, 'ArrowRight', true);
        const labels = labelBoxes(host);
        const planet = labels.find(({ text }) => text === 'Saturn');
        const caption = host.querySelector('[data-label="caption"]')?.textContent;
        const banner = labels.find(({ text }) => text === caption);
        if (!planet || !banner) throw new Error('Missing planet name or banner');
        faults.push(...typeFaults(host, width, height).map((fault) => `${width} px at ${year}: ${fault}`));
        for (let tick = 0; tick <= 50; tick += 1) {
          const [x, y] = on(dial, polar(angleOf(year), SKY * tick / 50));
          for (const box of [planet, banner]) {
            if (x > box.x0 - 3 && x < box.x1 + 3 && y > box.y0 - 3 && y < box.y1 + 3) {
              faults.push(`${width} px at ${year}: ${box.text} covers the hand`);
              break;
            }
          }
        }
      }
      handle.dispose();
    }
    expect([...new Set(faults)]).toEqual([]);
  });

  test('keeps the second fish’s eight stars connected and leaves its place unoccupied', () => {
    for (const [w, h] of [[390, 319], [868, 645]]) {
      const art = new Art(frameOf(w, h));
      const { first, second } = art.fishes;
      expect(first.empty).toBeNull();
      expect(second.empty?.cuts[0].ink).toBe('cover');
      for (const fish of [second, art.great]) {
        const links = fish.links?.cuts.find(({ ink }) => ink === 'line');
        expect(links?.data.length).toBe(8 * 3);
        // Each of the eight six-pointed stars has three crossing strokes.
        const rays = fish.stars.cuts.filter(({ ink }) => ink === 'line');
        expect(rays).toHaveLength(8 * 3);
        rays.forEach(({ data }, ray) => {
          const vertex = Math.floor(ray / 3) * 3;
          expect(data[6]).toBeCloseTo(links!.data[vertex]);
          expect(data[7]).toBeCloseTo(links!.data[vertex + 1]);
        });
      }
    }
  });

  test('strikes at every stop of the series and says what comes out', () => {
    open({ initialStep: TURN_STEP });
    const saturn = saturnOf(host);
    expect(host.querySelector('.star-clock__line')?.getAttribute('aria-live')).toBe('polite');
    expect(yearIn(host)).toBe(FIRST_YEAR);
    const promised = [
      [289, 'the religion of Mani'],
      [589, 'Islam'],
      [889, 'names no event'],
      [1189, 'Pope Innocent III'],
      [1489, 'a split in the Church'],
      [1789, 'the Antichrist'],
      [1792, 'counts its years from here'],
    ] as const;
    for (const [year, words] of promised) {
      expect(press(saturn, 'ArrowRight')).toBe(false);
      expect(yearIn(host)).toBe(year);
      expect(lineOf(host)).toContain(String(year));
      expect(lineOf(host)).toContain(words);
      expect(saturn.getAttribute('aria-valuenow')).toBe(String(year));
      expect(saturn.getAttribute('aria-valuetext')).toContain(words);
      if (year <= LAST_STOP) expect(wordsOf(host)).toContain(`${year}: ${STOPS.find((stop) => stop.year === year)?.name}`);
      else expect(wordsOf(host)).toContain('1792: the new calendar');
    }
    /* the series ends here */
    press(saturn, 'ArrowRight');
    expect(yearIn(host)).toBe(LAST_YEAR);
    press(saturn, 'ArrowLeft');
    expect(yearIn(host)).toBe(LAST_STOP);
    expect(wordsOf(host)).not.toContain('1792');
  });

  test('leaves the room of 889 empty and shows Islam by a crescent', () => {
    open({ initialStep: TURN_STEP });
    for (const door of host.querySelectorAll('[data-label^="door-"]')) {
      expect(door.getAttribute('fill') === INK).toBe(door.textContent !== '889');
    }
    expect(STOPS.filter(({ figure }) => !figure).map(({ year }) => year)).toEqual([889]);
    expect(STOPS.find(({ year }) => year === 589)?.figure).toBe(crescent);
    const art = new Art(frameOf(868, 645));
    STOPS.forEach(({ figure }, index) => {
      expect(Boolean(art.figure(index))).toBe(Boolean(figure));
    });
  });

  test('works with Home, End, the page keys and single circuits of Saturn', () => {
    open({ initialStep: TURN_STEP });
    const saturn = saturnOf(host);
    press(saturn, 'End');
    expect(yearIn(host)).toBe(LAST_YEAR);
    press(saturn, 'Home');
    expect(yearIn(host)).toBe(FIRST_YEAR);
    press(saturn, 'PageUp');
    expect(yearIn(host)).toBe(FIRST_YEAR + 100);
    press(saturn, 'PageDown');
    for (let circuit = 1; circuit <= 3; circuit += 1) {
      press(saturn, 'ArrowUp', true);
      expect(yearIn(host)).toBe(FIRST_YEAR + circuit * 30);
      expect(lineOf(host)).toContain(`${circuit} of 10 times`);
    }
    expect(lineOf(host)).toContain('289');
    for (let circuit = 4; circuit <= 10; circuit += 1) press(saturn, 'ArrowUp', true);
    expect(yearIn(host)).toBe(289);
    expect(lineOf(host)).toContain('the religion of Mani');
    /* other keys stay with the page */
    expect(press(saturn, 'Tab')).toBe(true);
  });

  test('follows a finger round the dial and settles on a near stop', () => {
    for (const reducedMotion of [true, false]) {
      for (const size of [[868, 645], [390, 319]] as const) {
        setPictureSize(size[0], size[1]);
        const clock = handClock();
        const handle = open({ reducedMotion, initialStep: TURN_STEP });
        const saturn = saturnOf(host);
        const move = (year: number) => {
          point(saturn, 'pointermove', placeOf(year, 0.9, size));
          clock.run(32);
          return yearIn(host);
        };
        point(saturn, 'pointerdown', placeOf(FIRST_YEAR, 0.755, size));
        expect(document.activeElement).toBe(saturn);
        for (const year of [100, 200, 420, 760]) expect(Math.abs(move(year) - year)).toBeLessThanOrEqual(NEAR);
        expect(host.querySelector('.star-clock')?.classList.contains('is-turning')).toBe(true);
        expect(move(1165)).toBeLessThan(1189);
        point(saturn, 'pointerup', placeOf(1165, 0.9, size));
        point(saturn, 'click', placeOf(1165, 0.9, size));
        clock.run(1200);
        expect(yearIn(host)).toBe(1189);
        expect(lineOf(host)).toContain('Pope Innocent III');
        expect(host.querySelector('.star-clock')?.classList.contains('is-turning')).toBe(false);
        /* what is let go of no longer follows */
        point(saturn, 'pointermove', placeOf(400, 0.9, size));
        clock.run(100);
        expect(yearIn(host)).toBe(1189);
        handle.dispose();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
      }
    }
  });

  test('holds at 1789, gives way to 1792 a little further on, and does not jump across the empty hours', () => {
    open({ initialStep: TURN_STEP });
    const saturn = saturnOf(host);
    point(saturn, 'pointerdown', placeOf(FIRST_YEAR, 0.755));
    /* from six o'clock the wrong way round */
    point(saturn, 'pointermove', placeOf(2900, 0.8));
    expect(yearIn(host)).toBe(FIRST_YEAR);
    for (const year of [300, 700, 1200, 1700]) point(saturn, 'pointermove', placeOf(year, 0.8));
    point(saturn, 'pointermove', placeOf(1820, 0.8));
    expect(yearIn(host)).toBe(LAST_STOP);
    expect(lineOf(host)).toContain('the Antichrist');
    point(saturn, 'pointermove', placeOf(1900, 0.8));
    expect(yearIn(host)).toBe(LAST_YEAR);
    expect(wordsOf(host)).toContain('1792: the new calendar');
    point(saturn, 'pointerup', placeOf(1900, 0.8));
    expect(yearIn(host)).toBe(LAST_YEAR);
  });

  test('answers a tap on a door, on the ring and on Saturn, but not a finger that scrolls the page', () => {
    open({ initialStep: TURN_STEP });
    const picture = host.querySelector('.star-clock__picture') as HTMLElement;
    for (const { year } of [STOPS[4], STOPS[1], STOPS[6], STOPS[0], STOPS[3]]) {
      tap(picture, placeOf(year, DOORS));
      expect(yearIn(host)).toBe(year);
      expect(document.activeElement).toBe(saturnOf(host));
    }
    tap(picture, placeOf(700, 0.9));
    expect(Math.abs(yearIn(host) - 700)).toBeLessThanOrEqual(NEAR);
    /* the middle of the dial is no place of the series */
    tap(picture, placeOf(1500, 0.2));
    expect(Math.abs(yearIn(host) - 700)).toBeLessThanOrEqual(NEAR);
    point(picture, 'pointerdown', placeOf(1489, DOORS));
    point(picture, 'pointermove', placeOf(1189, DOORS));
    point(picture, 'pointercancel', placeOf(1189, DOORS));
    expect(Math.abs(yearIn(host) - 700)).toBeLessThanOrEqual(NEAR);
    for (const year of [889, 1189, 1489, 1789, 1792, 1792]) {
      tap(saturnOf(host), placeOf(yearIn(host), 0.755));
      expect(yearIn(host)).toBe(year);
    }
  });

  test('shows another picture at every stop, in gold', () => {
    const sheets = paperSurfaces();
    const figure = vi.spyOn(Art.prototype, 'figure');
    open({ initialStep: TURN_STEP });
    const works = sheets.get('works') as Sheet;
    const pictures = new Set<string>();
    for (let stop = 0; stop <= STOPS.length; stop += 1) {
      Object.assign(works, { sum: 0, inks: new Set() });
      figure.mockClear();
      press(saturnOf(host), stop ? 'ArrowRight' : 'Home');
      pictures.add(works.sum.toFixed(4));
      expect([...works.inks], `stop ${stop + 1}`).toContain(GOLD);
      /* A figure leaves its door entirely when it appears on the stage. */
      expect(figure.mock.calls).toEqual([[Math.min(stop, STOPS.length - 1)]]);
    }
    expect(pictures.size).toBe(STOPS.length + 1);
    expect(works.faults).toEqual([]);
  });

  test('hides Saturn and ignores keys and taps until the hand is in place', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false, initialStep: TURN_STEP - 1 });
    handle.setStep(TURN_STEP);
    clock.run(800);
    const saturn = saturnOf(host);
    expect(saturn.hidden).toBe(true);
    expect(press(saturn, 'ArrowRight')).toBe(true);
    tap(saturn, placeOf(FIRST_YEAR, 0.755));
    clock.run(800);
    expect(yearIn(host)).toBe(FIRST_YEAR);
    expect(saturn.hidden).toBe(false);
    expect(saturn.style.left).not.toBe('');
    expect(press(saturn, 'ArrowRight')).toBe(false);
  });

  test('keeps the year when the visitor leaves the step and comes back', () => {
    const handle = open({ initialStep: TURN_STEP });
    press(saturnOf(host), 'ArrowRight');
    press(saturnOf(host), 'ArrowRight');
    handle.setStep(4);
    press(saturnOf(host), 'Escape');
    handle.setStep(TURN_STEP);
    expect(yearIn(host)).toBe(589);
    expect(wordsOf(host)).toContain('589: Islam');
  });

  test('changes from step to step in about a second, without mixing the words of two steps', () => {
    const sheets = paperSurfaces();
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    clock.run(2800);
    for (const step of [1, 2, 3, 4, 5, 3, 0]) {
      handle.setStep(step);
      for (let moment = 0; moment < 80; moment += 1) {
        clock.run(16);
        const layers = new Set(Array.from(host.querySelectorAll('svg text')).filter(isShown).map((label) => label.parentElement?.getAttribute('data-layer')));
        expect(layers.size, `to step ${step + 1}: ${[...layers].join(' and ')}`).toBeLessThanOrEqual(1);
      }
      const moved = wordsOf(host);
      const finished = Array.from(host.querySelectorAll('g[data-layer]')).filter(isShown);
      expect(finished.every((layer) => Number(layer.getAttribute('opacity') ?? 1) === 1), `step ${step + 1}`).toBe(true);
      for (const word of WORDS[step].wide) expect(moved, `step ${step + 1}`).toContain(word);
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
      if (step !== TURN_STEP) continue;
      press(saturnOf(host), 'ArrowRight');
      expect(yearIn(host)).toBe(289);
      expect(clock.waiting.size).toBe(0);
      press(saturnOf(host), 'Home');
    }
    handle.setReducedMotion(false);
    expect(clock.waiting.size).toBe(1);
    handle.setStep(1);
    clock.run(200);
    handle.setReducedMotion(true);
    expect(wordsOf(host)).toContain('second Antichrist');
    clock.run(100);
    expect(clock.waiting.size).toBe(0);
  });

  test('cuts every drawing from real numbers, at the size of a desk and of a phone', () => {
    const parts = Object.entries(Object.getOwnPropertyDescriptors(Art.prototype)).filter(([, { get }]) => get).map(([name]) => name);
    expect(parts.length).toBeGreaterThan(10);
    for (const [width, height] of [[868, 645], [390, 319], [320, 255]] as const) {
      const art = new Art(frameOf(width, height));
      const plates = parts.flatMap((name) => platesIn((art as unknown as Record<string, unknown>)[name], name));
      WHEELS.forEach(({ key }) => plates.push([`wheel ${key}`, art.wheel(key)]));
      STOPS.forEach(({ name }, index) => {
        plates.push(...platesIn(art.figure(index), name));
      });
      expect(plates.length).toBeGreaterThan(30);
      for (const [name, plate] of plates) {
        expect(plate.cuts.length, name).toBeGreaterThan(0);
        expect(plate.cuts.every(({ data }) => data.length > 0 && data.every(Number.isFinite)), `${name} at ${width} px`).toBe(true);
      }
    }
    expect(new Set(GROUPS).size).toBe(GROUPS.length);
  });

  test('explains its sources in the notes', () => {
    expect(notes.length).toBeGreaterThan(1);
    for (const note of notes) {
      expect(note.label.length).toBeGreaterThan(2);
      expect(note.text.length).toBeGreaterThan(40);
    }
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
    const handle = open({ reducedMotion: false, initialStep: TURN_STEP });
    const saturn = saturnOf(host);
    const canvases = Array.from(host.querySelectorAll('canvas'));
    clock.run(100);
    press(saturn, 'End');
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
    press(saturn, 'Home');
    tap(saturn, [10, 10]);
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
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 390 319');
    handle.dispose();
    expect(removed.mock.calls.filter(([type, listener]) => type === 'resize' && listener === mine[0][1])).toHaveLength(1);
  });
});

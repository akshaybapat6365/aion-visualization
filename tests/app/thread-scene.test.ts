// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { BLACK, GOLD, INK, MIN_LABEL_SIZE, SOFT, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { CARRIERS, CARRIER_PLACES, LONG, cast, frameOf, holding, onSag, sag, threads } from '../../src/app/guided/scenes/thread/compose';
import { copyOf, drawn, running } from '../../src/app/guided/scenes/thread/strand';
import type { Strand } from '../../src/app/guided/scenes/thread/strand';
import createThreadScene from '../../src/app/guided/scenes/thread/threadScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch3');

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
  [331, 235], [346, 250], [386, 253], [443, 233], [443, 283],
];


/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  { wide: ['the son', 'the real mother', 'mother-imago: his inner picture', 'projection', 'real life', 'Spinning Woman (Maya): spins illusion', 'unconscious'], phone: ['the son', 'the real mother', 'mother-imago: his inner picture', 'projection', 'real life', 'Spinning Woman: spins illusion', 'unconscious'] },
  { wide: ['anima: image of woman in a man', 'goddess', 'beloved', 'sister', 'daughter', 'mother: first carrier', 'first love', 'later love', 'one image, many carriers', 'unconscious'], phone: ['anima: image of woman in a man', 'mother', 'first love', 'later love', 'one image, many carriers', 'unconscious'] },
  { wide: ['man', 'woman', 'anima, Eros: relating', 'animus, Logos: knowing', 'father: first carrier', 'animosity', 'way to the unconscious'], phone: ['man', 'woman', 'anima Eros', 'animus Logos', 'father: first carrier', 'animosity', 'way to the unconscious'] },
  { wide: ['“I am right”', 'her animus', 'his anima', 'cause seems outside', 'the father he pictures', 'the real father'], phone: ['“I am right”', 'her animus', 'his anima', 'cause seems outside', 'the father he pictures', 'the real father'] },
  { wide: ['a mood', 'an opinion', 'integrated', 'syzygy: divine pair', 'archetypes: act on their own', 'like Hermes and Aphrodite', 'Christ and the Church'], phone: ['a mood', 'an opinion', 'integrated', 'syzygy: divine pair', 'archetypes: act on their own', 'like Hermes and Aphrodite', 'Christ and the Church'] },
  { wide: ['man', 'woman', 'in the world', 'beyond consciousness', 'marriage quaternio: a pattern for the self', 'anima', 'Wise Old Man'], phone: ['man', 'woman', 'in the world', 'beyond consciousness', 'marriage quaternio: a pattern for the self', 'anima', 'Wise Old Man'] },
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

function point(target: Element, type: string, clientX = 0) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX }));
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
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
        now += 48;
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

const carriers = (host: Element): HTMLButtonElement[] => Array.from(host.querySelectorAll<HTMLButtonElement>('.thread-scene__woman'));
const fours = (host: Element): HTMLButtonElement[] => Array.from(host.querySelectorAll<HTMLButtonElement>('.thread-scene__switch button'));
const chosen = (host: Element): number => carriers(host).findIndex((button) => button.getAttribute('aria-pressed') === 'true');
const sentence = (host: Element): string => host.querySelector('[aria-live]')?.textContent ?? '';

describe('scene of the gold thread', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { step?: number; still?: boolean; size?: readonly [number, number] } = {}): GuidedSceneHandle => {
    const [width, height] = options.size ?? [868, 645];
    setPictureSize(width, height);
    scene = createThreadScene(host, { reducedMotion: options.still ?? true, initialStep: options.step ?? 0 });
    return scene;
  };

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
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

  test.each([['wide', [868, 645]], ['phone', [390, 319]], ['phone', [344, 287]]] as const)('shows the words of every step (%s, %j)', (kind, size) => {
    const handle = open({ size });
    WORDS.forEach((words, step) => {
      handle.setStep(step);
      const shown = wordsOf(host);
      for (const word of words[kind]) expect(shown, `step ${step + 1}`).toContain(word);
    });
  });

  test('keeps every label readable, inside the picture and apart from the others at all sizes', () => {
    for (const size of PICTURE_SIZES) {
      const handle = open({ size });
      for (let step = 0; step < 6; step += 1) {
        handle.setStep(step);
        for (const woman of step === 5 ? [false, true] : [false]) {
          if (woman) fours(host)[1].click();
          const boxes = labelBoxes(host);
          const where = `step ${step + 1} at ${size.join(' x ')}`;
          boxes.forEach((box, index) => {
            expect(box.size, where).toBeGreaterThanOrEqual(MIN_LABEL_SIZE);
            expect(box.x0, `${where}: ${box.text}`).toBeGreaterThanOrEqual(-0.5);
            expect(box.x1, `${where}: ${box.text}`).toBeLessThanOrEqual(size[0] + 0.5);
            expect(box.y0, `${where}: ${box.text}`).toBeGreaterThanOrEqual(-0.5);
            expect(box.y1, `${where}: ${box.text}`).toBeLessThanOrEqual(size[1] + 0.5);
            for (const other of boxes.slice(index + 1)) {
              const wide = Math.min(box.x1, other.x1) - Math.max(box.x0, other.x0);
              const high = Math.min(box.y1, other.y1) - Math.max(box.y0, other.y0);
              expect(wide > 0.5 && high > 0.5, `${where}: "${box.text}" lies on "${other.text}"`).toBe(false);
            }
          });
        }
        for (const label of Array.from(host.querySelectorAll('svg text')).filter(isShown)) expect([INK, GOLD, SOFT]).toContain(label.getAttribute('fill'));
        if (step === 5) {
          /* the switch is 40 px high, with a line round it, and stands free between the words and the ground */
          const middle = Number.parseFloat(host.querySelector<HTMLElement>('.thread-scene__switch')!.style.top);
          const words = Math.max(...labelBoxes(host).filter(({ text }) => /quaternio|pattern/.test(text)).map(({ y1 }) => y1));
          expect(middle - 21, `the switch at ${size.join(' x ')}`).toBeGreaterThan(words + 4);
          expect(middle + 21, `the switch at ${size.join(' x ')}`).toBeLessThan(frameOf(...size).ground - 4);
        }
      }
      handle.dispose();
    }
  });

  test('draws what the description of each step says in quotes, and says what the visitor can do', () => {
    const handle = open();
    chapter?.steps.forEach(({ picture }, step) => {
      handle.setStep(step);
      let shown = wordsOf(host).replace(/[“”]/g, '');
      if (step === 5) {
        fours(host)[1].click();
        shown += ` ${wordsOf(host)}`;
      }
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${step + 1}`).toBeGreaterThan(3);
      for (const words of quoted) expect(shown, `step ${step + 1}`).toContain(words);
    });
    const prompt = (chapter?.interaction as { prompt?: string }).prompt ?? '';
    expect(prompt).toMatch(/three women/);
    expect(prompt).toMatch(/same gold figure/);
  });

  test.each([[868, 645], [820, 554], [390, 319], [344, 287]])('keeps the road, robe and stair labels beside their subjects at %i by %i', (width, height) => {
    const handle = open({ size: [width, height] });
    const road = labelBoxes(host).find(({ text }) => text === 'real life');
    expect(road?.x1).toBeLessThan(width * 0.17);
    expect(road?.y0).toBeGreaterThan(height * 0.42);
    expect(road?.y1).toBeLessThan(height * 0.56);

    handle.setStep(1);
    const faces = ['goddess', 'beloved', 'sister', 'daughter'];
    const labels = labelBoxes(host).filter(({ text }) => faces.includes(text));
    expect(labels.map(({ text }) => text)).toEqual(width >= 700 ? faces : []);
    labels.forEach((label, i) => {
      expect(label.x1).toBeLessThan(0.175 * width);
      if (i) expect(label.y0).toBeGreaterThan(labels[i - 1].y1);
    });
    handle.setStep(2);
    const frame = frameOf(width, height);
    expect(threads(frame, 2, 0, false).lead).toEqual([null, null]);
    expect(sentence(host)).toMatch(/stairs/i);
    expect(wordsOf(host)).toContain('father: first carrier');
    expect(host.querySelector('[data-label="way"]')?.getAttribute('fill')).toBe(INK);
    const { father } = cast(frame, 2, 0);
    expect(father.x + 1.6 * father.size * frame.person / 7.5).toBeLessThan(width - 5);
  });

  test('both white knots hang a short distance below the hands', () => {
    for (const [width, height] of PICTURE_SIZES) {
      const frame = frameOf(width, height);
      for (const side of [1, -1] as const) {
        const [hx, hy] = holding(frame, side);
        const [x, y] = onSag(sag(frame, side), 1);
        expect(y - hy).toBeGreaterThan(frame.gold * 0.5);
        expect(y - hy).toBeLessThan(frame.gold);
        expect(Math.abs(x - hx)).toBeLessThan(frame.gold * 0.25);
      }
    }
  });

  test('lays the same figure on every woman and leaves the rest of the thread where it is', () => {
    for (const [width, height] of [[868, 645], [820, 554], [390, 319], [344, 287]] as const) {
      const frame = frameOf(width, height);
      const courses = CARRIERS.map((_, choice) => threads(frame, 1, choice, false));
      const [first] = courses;
      const steady = Math.floor(first.fixed * (LONG - 1)) - 1;
      const body = Math.floor(LONG * 0.75);
      courses.forEach(({ his, fixed }, choice) => {
        expect(fixed).toBeCloseTo(first.fixed, 6);
        expect(Math.max(...his.x)).toBeLessThan(width - frame.thread);
        expect(Math.min(...his.x)).toBeGreaterThan(frame.thread);
        for (let index = 0; index < steady; index += 25) {
          expect(his.x[index]).toBeCloseTo(first.his.x[index], 2);
          expect(his.y[index]).toBeCloseTo(first.his.y[index], 2);
        }
        const shift = (CARRIER_PLACES[choice] - CARRIER_PLACES[0]) * width;
        for (let index = body; index < LONG; index += 15) {
          expect(his.x[index] - shift).toBeCloseTo(first.his.x[index], 1);
          expect(his.y[index]).toBeCloseTo(first.his.y[index], 1);
        }
        /* only the woman under the gold is gray */
        const people = cast(frame, 1, choice);
        expect(CARRIERS.map((role) => people[role].tone)).toEqual(CARRIERS.map((_, index) => (index === choice ? 0 : 1)));
      });
      /* the figure is taller than any of the three */
      const top = Math.min(...first.his.y.slice(body));
      expect(frame.ground - top).toBeGreaterThan(frame.person * 1.1);
    }
  });

  test('runs as one unbroken thread from one shape to the next', () => {
    const frame = frameOf(868, 645);
    const courses = [0, 1, 2, 3, 4, 5].map((step) => threads(frame, step, 0, false));
    const longest = ({ x, y }: Strand): number => {
      let most = 0;
      for (let index = 1; index < x.length; index += 1) most = Math.max(most, Math.hypot(x[index] - x[index - 1], y[index] - y[index - 1]));
      return most;
    };
    for (let step = 0; step < 5; step += 1) {
      const [a, b] = [courses[step].his, courses[step + 1].his];
      const out = copyOf(a);
      running(a, b, 0, out);
      expect(Array.from(out.x)).toEqual(Array.from(a.x));
      running(a, b, 1, out);
      out.x.forEach((x, index) => expect(Math.abs(x - b.x[index])).toBeLessThan(0.01));
      for (const t of [0.2, 0.5, 0.8]) {
        running(a, b, t, out, { lift: 30 });
        expect(out.x.every(Number.isFinite) && out.y.every(Number.isFinite)).toBe(true);
        expect(longest(out), `from step ${step + 1}, at ${t}`).toBeLessThan(36);
      }
      drawn(b, 0.4, out);
      expect(longest(out)).toBeLessThanOrEqual(longest(b) + 0.01);
    }
    /* the square is closed: both halves meet above and below */
    const [his, hers] = [courses[5].his, courses[5].hers as Strand];
    for (const end of [0, LONG - 1]) {
      /* his half comes from the left and hers from the right, and they lie on one another */
      expect(his.x[end]).toBeGreaterThan(hers.x[end] + 4);
      expect(his.x[end]).toBeLessThan(hers.x[end] + 14);
      expect(his.y[end]).toBeCloseTo(hers.y[end], 1);
    }
  });

  test('a tap dresses the chosen woman, and the sentence names who stands there', () => {
    const handle = open({ step: 1 });
    expect(chosen(host)).toBe(0);
    expect(sentence(host)).toMatch(/gold image.*mother.*shawl.*basket/);
    carriers(host)[1].click();
    expect(chosen(host)).toBe(1);
    expect(sentence(host)).toMatch(/same gold image.*first love.*braids/);
    expect(host.querySelector('[data-label="carrier-1"]')?.getAttribute('fill')).toBe(GOLD);
    expect(host.querySelector('[data-label="carrier-0"]')?.getAttribute('fill')).toBe(INK);
    expect(host.querySelector('[data-ring="carrier-1"]')?.getAttribute('fill')).toBe(GOLD);
    expect(host.querySelector('[data-ring="carrier-0"]')?.getAttribute('fill')).toBe(BLACK);
    carriers(host)[2].click();
    expect(sentence(host)).toMatch(/same gold image.*later love.*hair in a knot/);
    /* the women can be chosen in their own step only */
    handle.setStep(2);
    expect(host.querySelector<HTMLElement>('.thread-scene__women')?.hidden).toBe(true);
    handle.setStep(1);
    expect(chosen(host)).toBe(2);
  });

  test('arrow keys, Home and End move the gold figure', () => {
    open({ step: 1 });
    const [one, two, three] = carriers(host);
    one.focus();
    press(one, 'ArrowRight');
    expect(chosen(host)).toBe(1);
    expect(document.activeElement).toBe(two);
    expect([one, two, three].map(({ tabIndex }) => tabIndex)).toEqual([-1, 0, -1]);
    press(two, 'End');
    expect(document.activeElement).toBe(three);
    press(three, 'ArrowRight');
    expect(chosen(host)).toBe(2);
    press(three, 'Home');
    expect(chosen(host)).toBe(0);
    press(one, 'a');
    expect(chosen(host)).toBe(0);
  });

  test('pulls the thread with the pointer and lets it finish on the nearest woman', () => {
    const clock = handClock();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 868, height: 645, right: 868, bottom: 645, x: 0, y: 0, toJSON: () => ({}) });
    open({ step: 1, still: false });
    clock.run(2400);
    const [one, two] = carriers(host);
    const at = (share: number): number => (CARRIER_PLACES[0] + (CARRIER_PLACES[1] - CARRIER_PLACES[0]) * share) * 868;
    point(one, 'pointerdown', at(0));
    point(one, 'pointermove', at(0.3));
    clock.run(300);
    expect(chosen(host)).toBe(0);
    point(one, 'pointermove', at(0.7));
    expect(chosen(host)).toBe(1);
    expect(sentence(host)).toMatch(/first love/);
    point(one, 'pointerup', at(0.7));
    /* the click that ends the pull chooses nobody */
    one.click();
    clock.run(1500);
    expect(chosen(host)).toBe(1);
    /* a pull that is not long enough goes back */
    point(two, 'pointerdown', at(1));
    point(two, 'pointermove', at(0.8));
    point(two, 'pointerup', at(0.8));
    clock.run(1500);
    expect(chosen(host)).toBe(1);
  });

  test('can be pulled without motion too, and a change of step takes the thread out of the hand', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 868, height: 645, right: 868, bottom: 645, x: 0, y: 0, toJSON: () => ({}) });
    const handle = open({ step: 1 });
    const [one] = carriers(host);
    point(one, 'pointerdown', CARRIER_PLACES[0] * 868);
    point(one, 'pointermove', (CARRIER_PLACES[1] - 0.03) * 868);
    expect(chosen(host)).toBe(1);
    point(one, 'pointermove', CARRIER_PLACES[2] * 868);
    expect(chosen(host)).toBe(2);
    expect(sentence(host)).toMatch(/later love/);
    expect(host.querySelector('.is-pulling')).not.toBeNull();
    handle.setStep(2);
    expect(host.querySelector('.is-pulling')).toBeNull();
    handle.setStep(1);
    point(one, 'pointermove', CARRIER_PLACES[0] * 868);
    expect(chosen(host)).toBe(2);
  });

  test('the switch of the last step turns the two gold figures into the pair of the woman', () => {
    open({ step: 5 });
    const [man, woman] = fours(host);
    expect(man.getAttribute('aria-pressed')).toBe('true');
    expect(sentence(host)).toMatch(/for a man.*anima.*Wise Old Man/);
    woman.click();
    expect(woman.getAttribute('aria-pressed')).toBe('true');
    expect(wordsOf(host)).toContain('Chthonic Mother');
    expect(wordsOf(host)).toContain('animus');
    expect(wordsOf(host)).not.toContain('Wise Old Man');
    expect(sentence(host)).toMatch(/for a woman.*animus.*Chthonic Mother/);
    man.click();
    expect(wordsOf(host)).toContain('Wise Old Man');
  });

  test('changes from step to step without mixing the words of two pictures, and rests in the finished one', () => {
    const clock = handClock();
    const handle = open({ still: false });
    clock.run(2300);
    for (const step of [1, 2, 3, 4, 5, 2, 0]) {
      handle.setStep(step);
      for (let part = 0; part < 14; part += 1) {
        clock.run(100);
        const layers = Array.from(host.querySelectorAll('svg > [data-layer^="step-"]')).filter(isShown);
        expect(layers.length, `step ${step + 1}`).toBeLessThanOrEqual(1);
      }
      for (const word of WORDS[step].wide) expect(wordsOf(host)).toContain(word);
      expect(host.querySelector(`[data-layer="step-${step + 1}"]`)?.getAttribute('opacity')).toBe('1');
    }
    /* a visitor who hurries gets the last step */
    for (const step of [1, 4, 3, 5]) {
      handle.setStep(step);
      clock.run(200);
    }
    clock.run(1500);
    expect(wordsOf(host)).toContain('marriage quaternio');
  });

  test('draws only places that exist, on the way between two steps as well', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ still: false, size: [390, 319] });
    clock.run(500);
    for (const step of [1, 2, 3, 4, 5, 0]) {
      handle.setStep(step);
      clock.run(700);
    }
    clock.run(900);
    expect([...sheets.keys()]).toEqual(expect.arrayContaining(['hills', 'road', 'earth', 'rear', 'cast', 'front', 'live']));
    for (const [name, { faults, sum }] of sheets) {
      expect(faults, name).toEqual([]);
      expect(sum, name).not.toBe(0);
    }
  });

  test('stands still with reduced motion and shows every step finished at once', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ still: true });
    for (let step = 0; step < 6; step += 1) {
      handle.setStep(step);
      expect(clock.waiting.size).toBe(0);
      expect(host.querySelector(`[data-layer="step-${step + 1}"]`)?.getAttribute('opacity')).toBe('1');
      for (const { faults } of sheets.values()) expect(faults).toEqual([]);
    }
    handle.setReducedMotion(false);
    expect(clock.waiting.size).toBe(1);
    clock.run(200);
    handle.setReducedMotion(true);
    expect(clock.waiting.size).toBe(0);
  });

  test('follows the size of the window without a resize observer', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    open({ size: [868, 645] });
    expect(wordsOf(host)).toContain('Spinning Woman (Maya):');
    setPictureSize(390, 319);
    window.dispatchEvent(new Event('resize'));
    expect(wordsOf(host)).toContain('Spinning Woman:');
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 390 319');
  });

  test('names the picture and its controls for people who do not see it', () => {
    const handle = open();
    const summaries = new Set<string>();
    for (let step = 0; step < 6; step += 1) {
      handle.setStep(step);
      const svg = host.querySelector('svg');
      expect(svg?.getAttribute('role')).toBe('img');
      summaries.add(svg?.getAttribute('aria-label') ?? '');
      expect(sentence(host).length).toBeGreaterThan(30);
      expect(sentence(host).length, 'two lines on a phone').toBeLessThan(108);
    }
    expect(summaries.size).toBe(6);
    expect(carriers(host).map((button) => button.getAttribute('aria-label'))).toEqual(['mother', 'first love', 'later love']);
    for (const group of host.querySelectorAll('[role="group"]')) expect(group.getAttribute('aria-label')).toBeTruthy();
  });

  test('dispose leaves nothing behind', () => {
    vi.useFakeTimers();
    const clock = handClock();
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const handle = open({ step: 1, still: false });
    clock.run(300);
    const button = carriers(host)[2];
    handle.dispose();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    for (const [type, listener] of added.mock.calls) expect(removed).toHaveBeenCalledWith(type, listener);
    expect(() => {
      handle.setStep(3);
      handle.setReducedMotion(true);
      button.click();
      handle.dispose();
    }).not.toThrow();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
  });
});

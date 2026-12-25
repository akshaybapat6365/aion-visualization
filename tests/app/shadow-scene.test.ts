// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { GOLD, INK, MIN_LABEL_SIZE, SOFT, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { GAP, LEVEL, PLACE, cameras, frameOf, manAt } from '../../src/app/guided/scenes/shadow/compose';
import type { Frame } from '../../src/app/guided/scenes/shadow/compose';
import { inside } from '../../src/app/guided/scenes/shadow/engrave';
import type { Pt } from '../../src/app/guided/scenes/shadow/engrave';
import { floor } from '../../src/app/guided/scenes/shadow/house';
import { seen } from '../../src/app/guided/scenes/shadow/labels';
import { CENTER, headAt } from '../../src/app/guided/scenes/shadow/patch';
import { NECK, POSES, man, palmOf } from '../../src/app/guided/scenes/shadow/people';
import createShadowScene, { notes } from '../../src/app/guided/scenes/shadow/shadowScene';
import { ACCENT } from '../../src/app/guided/scenes/shadow/stage';
import { WALKERS } from '../../src/app/guided/scenes/shadow/street';
import { goldRoot, lookOf, roots, shell } from '../../src/app/guided/scenes/shadow/web';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch2');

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
    wide: ['ego: what I know of myself', 'shadow: what I do not want to be', 'consciousness', 'personal unconscious', 'collective unconscious: archetypes', 'anima', 'animus'],
    phone: ['ego: what I know of myself', 'shadow: what I do not want to be', 'consciousness', 'personal unconscious', 'collective unconscious: archetypes', 'anima', 'animus'],
  },
  { wide: ['shadow: real, and mine', 'ego', 'moral effort', 'resistance'], phone: ['shadow: real, and mine', 'ego', 'moral effort', 'resistance'] },
  { wide: ['affect: it happens to me', 'shadow', 'ego', 'where I cope worst', 'lower level of personality'], phone: ['affect: it happens to me', 'shadow', 'ego', 'where I cope worst', 'lower level of personality'] },
  {
    wide: ['my trait, seen there', 'shadow', 'ego', 'the other person', '“the fault lies with you”', 'taking it back', 'the unconscious projects'],
    phone: ['my trait, seen there', 'shadow', 'ego', 'the other person', '“the fault lies with you”', 'taking it back', 'the unconscious projects'],
  },
  {
    wide: ['ego', 'shadow', 'cocoon of illusions', 'real contact lost', 'the others', 'isolation blame more isolation'],
    phone: ['ego', 'shadow', 'cocoon of illusions', 'real contact lost', 'the others', 'isolation blame more isolation'],
  },
  {
    wide: ['shadow: same sex, personal, can be seen through', 'ego', 'the deepest projections', 'anima: opposite sex', 'animus, in a woman', 'personal unconscious', 'shadow as archetype: absolute evil', 'collective unconscious'],
    phone: ['shadow: same sex, personal, can be seen through', 'ego', 'the deepest projections', 'anima: opposite sex', 'animus, in a woman', 'personal unconscious', 'shadow as archetype: absolute evil', 'collective unconscious'],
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

function point(target: Element, type: string, [clientX, clientY]: readonly [number, number] = [0, 0]) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }));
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

/** One stroke, form or rectangle, as it was laid down. */
interface Act {
  kind: string;
  color: string;
  alpha: number;
  /** It takes color away instead of laying it down. */
  erases: boolean;
  dashed: boolean;
  values: number[];
}

interface Sheet {
  /** Colors that were laid down since the last look. */
  inks: Set<string>;
  /** Everything that was laid down since the sheet was wiped the last time. */
  acts: Act[];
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
    const name = this.getAttribute('data-canvas') ?? 'bitmap';
    const sheet: Sheet = sheets.get(name) ?? { inks: new Set(), acts: [], sum: 0, faults: [] };
    sheets.set(name, sheet);
    let state: Record<string, unknown> = { globalAlpha: 1, canvas: this };
    let dashed = false;
    const kept: Record<string, unknown>[] = [];
    return new Proxy(
      {},
      {
        get: (_, key: string) => {
          if (key in state) return state[key];
          return (...values: unknown[]) => {
            for (const value of values) {
              if (typeof value === 'number') {
                if (!Number.isFinite(value)) sheet.faults.push(`${key}(${values.join(', ')})`);
                else sheet.sum += value * 0.23;
              } else if (value instanceof PaperPath) {
                if (value.faults) sheet.faults.push(`${key}: a path with ${value.faults} lost points`);
                sheet.sum += value.sum;
              }
            }
            if (key === 'save') kept.push({ ...state });
            if (key === 'restore') state = kept.pop() ?? state;
            if (key === 'fill') sheet.inks.add(String(state.fillStyle));
            if (key === 'stroke') sheet.inks.add(String(state.strokeStyle));
            if (key === 'clearRect') sheet.acts.length = 0;
            if (key === 'setLineDash') dashed = (values[0] as number[]).length > 0;
            if (key === 'fill' || key === 'stroke' || key === 'fillRect') {
              const color = String(key === 'stroke' ? state.strokeStyle : state.fillStyle);
              const numbers = values.filter((value): value is number => typeof value === 'number');
              sheet.acts.push({ kind: key, color, alpha: Number(state.globalAlpha), erases: state.globalCompositeOperation === 'destination-out', dashed: key === 'stroke' && dashed, values: numbers });
            }
          };
        },
        set: (_, key: string, value: unknown) => {
          if (typeof value === 'number' && !Number.isFinite(value)) sheet.faults.push(`${key} = ${value}`);
          state[key] = value;
          return true;
        },
      },
    ) as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement['getContext']);
  return sheets;
}

const RETURN = 3;
const gripOf = (host: Element): HTMLButtonElement => host.querySelector<HTMLButtonElement>('.shadow-scene__grip')!;
const sentence = (host: Element): string => host.querySelector('[aria-live]')?.textContent ?? '';
/** 100 on the other face, 0 on the wall. */
const valueOf = (host: Element): number => Number(gripOf(host).getAttribute('aria-valuenow'));

/** The grip as the visitor sees it: its middle and its size. */
function gripBox(host: Element): { middle: [number, number]; width: number; height: number } {
  const { width, height, transform } = gripOf(host).style;
  const [x, y] = Array.from(transform.matchAll(/(-?[\d.]+)px/g), (match) => Number(match[1]));
  const [w, h] = [Number.parseFloat(width), Number.parseFloat(height)];
  return { middle: [x + w / 2, y + h / 2], width: w, height: h };
}

/** The black forms of his shadow on the wall, as it stands when he is calm. */
function blackOf(frame: Frame): Pt[][] {
  const [x, y] = [PLACE.shadow * frame.width, LEVEL.store * frame.height];
  return man(frame.shade, 1, POSES.calm, { headless: true, silhouette: true }).forms().map((form) => form.map(([px, py]) => [px + x, py + y] as Pt));
}

/** The middle of the gap on the wall, on the screen. */
function gapOnScreen(size: readonly [number, number]): [number, number] {
  const frame = frameOf(...size);
  const { width, height, shadeHead } = frame;
  const place: Pt = [PLACE.shadow * width + (NECK[0] + CENTER[0]) * shadeHead, LEVEL.store * height + (NECK[1] + CENTER[1]) * shadeHead];
  return seen(frame, cameras(frame)[2])(place) as [number, number];
}

describe('scene of the shadow', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { step?: number; still?: boolean; size?: readonly [number, number]; plate?: boolean } = {}): GuidedSceneHandle => {
    const [width, height] = options.size ?? [868, 645];
    setPictureSize(width, height);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) });
    scene = createShadowScene(host, { reducedMotion: options.still ?? true, initialStep: options.step ?? 0, plate: options.plate });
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
        for (const home of step === RETURN ? [false, true] : [false]) {
          if (home) press(gripOf(host), 'Home');
          const boxes = labelBoxes(host);
          const where = `step ${step + 1}${home ? ', taken back,' : ''} at ${size.join(' x ')}`;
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
      }
      handle.dispose();
    }
  });

  test('draws what the description of each step says in quotes, and says what the visitor can do', () => {
    const handle = open();
    chapter?.steps.forEach(({ picture }, step) => {
      handle.setStep(step);
      const shown = wordsOf(host).replace(/[“”]/g, '');
      const quoted = quotedWords(picture);
      expect(quoted.length, `step ${step + 1}`).toBeGreaterThan(2);
      for (const words of quoted) expect(shown, `step ${step + 1}`).toContain(words);
    });
    const prompt = (chapter?.interaction as { prompt?: string }).prompt ?? '';
    expect(chapter?.interaction.step).toBe(RETURN + 1);
    expect(prompt).toMatch(/black patch.*gap on the wall/);
    expect(prompt).toMatch(/too early/);
    for (const { label, text } of notes) {
      expect(label).toBeTruthy();
      expect(text.length).toBeGreaterThan(40);
    }
  });

  test('cuts the shadow from the man himself, and the patch is exactly the piece that is missing', () => {
    const size = 750;
    const head = size / 7.5;
    const outline = (options: { headless?: boolean }): Pt[][] => man(size, 1, POSES.calm, { ...options, silhouette: true }).forms();
    const [whole, without] = [outline({}), outline({ headless: true })];
    const covers = (forms: Pt[][], [x, y]: Pt): boolean => forms.some((form) => inside(form, x, y));
    const neck: Pt = [NECK[0] * head, NECK[1] * head];
    const piece = headAt(neck, head, POSES.calm.head.turn);
    const middle: Pt = [neck[0] + CENTER[0] * head, neck[1] + CENTER[1] * head];
    expect(covers(whole, middle)).toBe(true);
    expect(covers(without, middle)).toBe(false);
    /* just inside its edge the shadow is black, just outside the wall is bright */
    let [black, bright] = [0, 0];
    const above = piece.filter(([, y]) => y < neck[1] - 0.45 * head);
    for (const [x, y] of above) {
      const step = (k: number): Pt => [middle[0] + (x - middle[0]) * k, middle[1] + (y - middle[1]) * k];
      if (covers(whole, step(0.96))) black += 1;
      if (!covers(whole, step(1.04))) bright += 1;
    }
    expect(above.length).toBeGreaterThan(100);
    expect(black / above.length).toBeGreaterThan(0.95);
    expect(bright / above.length).toBeGreaterThan(0.95);
    /* on the face it is the same shape, only smaller */
    const small = headAt([0, 0], 20);
    const large = headAt([0, 0], 64);
    small.forEach(([x, y], index) => {
      expect(x * 3.2).toBeCloseTo(large[index][0], 6);
      expect(y * 3.2).toBeCloseTo(large[index][1], 6);
    });
  });

  test.each([['wide', [868, 645]], ['phone', [390, 319]]] as const)('carries the patch from the other face to the wall (%s)', (_, size) => {
    const clock = handClock();
    open({ step: RETURN, still: false, size });
    clock.run(2400);
    const grip = gripOf(host);
    const from = gripBox(host);
    const goal = gapOnScreen(size);
    expect(grip.hidden).toBe(false);
    expect(valueOf(host)).toBe(100);
    expect(wordsOf(host)).toContain('my trait, seen there');
    expect(from.middle[0]).toBeGreaterThan(size[0] * 0.75);
    expect(goal[0]).toBeLessThan(size[0] * 0.25);

    const at = (share: number): [number, number] => [from.middle[0] + (goal[0] - from.middle[0]) * share, from.middle[1] + (goal[1] - from.middle[1]) * share];
    point(grip, 'pointerdown', at(0));
    let [value, height] = [100, from.height];
    for (const share of [0.2, 0.4, 0.6, 0.8]) {
      point(grip, 'pointermove', at(share));
      clock.run(60);
      expect(valueOf(host)).toBeLessThan(value);
      expect(gripBox(host).height).toBeGreaterThanOrEqual(height);
      [value, height] = [valueOf(host), gripBox(host).height];
      expect(sentence(host)).toMatch(/grows.*friendly face/);
    }
    /* the patch has grown with the shadow; on a phone the grip is at first larger than the patch, so that a finger finds it */
    expect(height).toBeGreaterThan(from.height * (size[0] > 560 ? 1.6 : 1.02));
    expect(from.width).toBeGreaterThanOrEqual(44);
    expect(from.height).toBeGreaterThanOrEqual(44);
    expect(host.querySelector('.is-carrying')).not.toBeNull();
    point(grip, 'pointermove', at(0.98));
    clock.run(900);
    point(grip, 'pointerup', at(0.98));
    clock.run(300);
    expect(valueOf(host)).toBe(0);
    expect(gripBox(host).middle[0]).toBeCloseTo(goal[0], 0);
    expect(gripBox(host).middle[1]).toBeCloseTo(goal[1], 0);
    expect(host.querySelector('.is-carrying')).toBeNull();
    expect(sentence(host)).toMatch(/shadow has its head again.*neighbor who brings bread/);
    expect(wordsOf(host)).toContain('shadow: real, and mine');
    expect(wordsOf(host)).toContain('a neighbor');
    expect(wordsOf(host)).not.toContain('my trait');
    expect(wordsOf(host)).not.toContain('the fault');
  });

  test('the patch flies back onto the other face when it is let go too early', () => {
    const clock = handClock();
    open({ step: RETURN, still: false });
    clock.run(2400);
    const grip = gripOf(host);
    const from = gripBox(host);
    const goal = gapOnScreen([868, 645]);
    point(grip, 'pointerdown', from.middle);
    point(grip, 'pointermove', [(from.middle[0] + goal[0]) / 2, goal[1]]);
    clock.run(60);
    expect(valueOf(host)).toBeLessThan(70);
    point(grip, 'pointerup', [(from.middle[0] + goal[0]) / 2, goal[1]]);
    clock.run(96);
    expect(valueOf(host)).toBeLessThan(100);
    clock.run(1500);
    expect(valueOf(host)).toBe(100);
    expect(gripBox(host).middle).toEqual(from.middle);
    expect(sentence(host)).toMatch(/too early.*all the way/);
    expect(wordsOf(host)).toContain('my trait, seen there');
  });

  test('a tap or the Enter key carries the patch the whole way, and once more takes it back to the face', () => {
    const clock = handClock();
    open({ step: RETURN, still: false });
    clock.run(2400);
    const grip = gripOf(host);
    const { middle } = gripBox(host);
    /* a tap: down and up at the same place; the click that follows it must not count twice */
    point(grip, 'pointerdown', middle);
    point(grip, 'pointerup', middle);
    grip.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    clock.run(400);
    expect(valueOf(host)).toBeGreaterThan(0);
    expect(valueOf(host)).toBeLessThan(100);
    clock.run(1600);
    expect(valueOf(host)).toBe(0);
    expect(sentence(host)).toMatch(/Taken back/);
    /* Enter and Space on a button arrive as a click without a pointer */
    grip.click();
    clock.run(2000);
    expect(valueOf(host)).toBe(100);
    expect(sentence(host)).toMatch(/Carry it back to the wall/);
    grip.click();
    clock.run(2000);
    expect(valueOf(host)).toBe(0);
  });

  test('works with the keys: left goes to the wall as in the picture, right goes back', () => {
    open({ step: RETURN });
    const grip = gripOf(host);
    expect(grip.getAttribute('aria-valuetext')).toMatch(/other person/);
    const values = [valueOf(host)];
    for (let turn = 0; turn < 5; turn += 1) {
      press(grip, 'ArrowLeft');
      values.push(valueOf(host));
    }
    for (let index = 1; index < values.length; index += 1) expect(values[index]).toBeLessThan(values[index - 1]);
    expect(values[values.length - 1]).toBe(0);
    expect(grip.getAttribute('aria-valuetext')).toMatch(/back on the shadow/);
    press(grip, 'ArrowRight');
    expect(valueOf(host)).toBeGreaterThan(0);
    expect(sentence(host)).toMatch(/On the way/);
    press(grip, 'End');
    expect(valueOf(host)).toBe(100);
    press(grip, 'Home');
    expect(valueOf(host)).toBe(0);
    press(grip, 'a');
    expect(valueOf(host)).toBe(0);
  });

  test('whoever leaves the patch on its way lets it fly back', () => {
    open({ step: RETURN });
    const grip = gripOf(host);
    grip.focus();
    press(grip, 'ArrowLeft');
    press(grip, 'ArrowLeft');
    expect(valueOf(host)).toBeLessThan(80);
    grip.blur();
    expect(valueOf(host)).toBe(100);
    expect(sentence(host)).toMatch(/too early/);
  });

  test('can be carried without motion too, only in its own step, and begins anew after another step', () => {
    const handle = open({ step: RETURN });
    const grip = gripOf(host);
    const from = gripBox(host).middle;
    const goal = gapOnScreen([868, 645]);
    point(grip, 'pointerdown', from);
    point(grip, 'pointermove', [goal[0] + 6, goal[1] + 4]);
    expect(valueOf(host)).toBe(0);
    expect(wordsOf(host)).toContain('shadow: real, and mine');
    point(grip, 'pointerup', goal);
    for (const step of [0, 1, 2, 4, 5]) {
      handle.setStep(step);
      expect(grip.hidden, `step ${step + 1}`).toBe(true);
      press(grip, 'Home');
      grip.click();
      expect(sentence(host)).not.toMatch(/Taken back/);
    }
    handle.setStep(RETURN);
    expect(grip.hidden).toBe(false);
    expect(valueOf(host)).toBe(100);
    /* a change of step takes the patch out of the hand */
    point(grip, 'pointerdown', from);
    point(grip, 'pointermove', [from[0] - 200, from[1]]);
    expect(host.querySelector('.is-carrying')).not.toBeNull();
    handle.setStep(4);
    expect(host.querySelector('.is-carrying')).toBeNull();
    point(grip, 'pointermove', goal);
    expect(sentence(host)).toMatch(/black shape on every face/);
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
      clock.run(200);
      for (const word of WORDS[step].wide) expect(wordsOf(host)).toContain(word);
      expect(host.querySelector(`[data-layer="step-${step + 1}"]`)?.getAttribute('opacity')).toBe('1');
    }
    /* a visitor who hurries gets the last step */
    for (const step of [1, 4, 3, 5]) {
      handle.setStep(step);
      clock.run(200);
    }
    clock.run(1600);
    expect(wordsOf(host)).toContain('shadow as archetype: absolute evil');
  });

  test('draws only places that exist, on the way between two steps and with the patch in the hand as well', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    const handle = open({ still: false, size: [390, 319] });
    clock.run(500);
    for (const step of [1, 2, 3]) {
      handle.setStep(step);
      clock.run(700);
    }
    clock.run(900);
    press(gripOf(host), 'Home');
    clock.run(500);
    for (const step of [4, 5, 0]) {
      handle.setStep(step);
      clock.run(700);
    }
    clock.run(900);
    expect([...sheets.keys()]).toEqual(expect.arrayContaining(['house', 'shade', 'cast', 'front', 'live']));
    for (const [name, { faults, sum }] of sheets) {
      expect(faults, name).toEqual([]);
      expect(sum, name).not.toBe(0);
    }
  });

  test('draws the shadow in nothing but black', () => {
    const sheets = paperSurfaces();
    const handle = open();
    for (const step of [0, 1, 2, 3, 4]) {
      handle.setStep(step);
      expect([...(sheets.get('shade')?.inks ?? [])], `step ${step + 1}`).toEqual(['#000000']);
    }
  });

  test.each(PICTURE_SIZES)('leads the look against his own palm and round the fingers to the face of the shadow (%i x %i)', (...size) => {
    const frame = frameOf(...size);
    const { width, height, head, shadeHead } = frame;
    const line = lookOf(frame);
    const [palm, up] = palmOf(POSES.ward);
    const [x, y]: Pt = [manAt(frame, 1) + palm[0] * head, LEVEL.stand * height + palm[1] * head];
    /** A place in the measure of the hand: beside the middle of the palm, and up along the fingers. */
    const byHand = ([px, py]: Pt): Pt => [((px - x) * -Math.sin(up) + (py - y) * Math.cos(up)) / head, ((px - x) * Math.cos(up) + (py - y) * Math.sin(up)) / head];
    /* from his eye, on the side of the lamp, it runs at the height of the palm against the hand */
    const [eye, ...way] = line.map(byHand);
    expect(eye[0]).toBeGreaterThan(1.2);
    const stop = way.findIndex(([side]) => side < 0.6);
    expect(Math.abs(way[stop][1])).toBeLessThan(0.4);
    /* it goes over the tips of the fingers and lies on none of them */
    expect(Math.max(...way.filter(([side]) => Math.abs(side) < 0.3).map(([, along]) => along))).toBeGreaterThan(0.6);
    for (const [side, along] of way) expect(Math.abs(side) < 0.28 && along > -0.3 && along < 0.5, `${side}, ${along}`).toBe(false);
    /* and it ends before the face of the shadow */
    const [ex, ey] = line[line.length - 1];
    const face: Pt = [PLACE.shadow * width + (NECK[0] + CENTER[0]) * shadeHead, LEVEL.store * height + (NECK[1] + CENTER[1]) * shadeHead];
    expect(ex).toBeGreaterThan(face[0]);
    expect(Math.hypot(ex - face[0], ey - face[1])).toBeLessThan(1.1 * shadeHead);
  });

  test.each(PICTURE_SIZES)('leads the thin threads from the shell to the foot of his shadow and never over its black (%i x %i)', (...size) => {
    const frame = frameOf(...size);
    const { width, height, head, shadeHead } = frame;
    const [x, y] = [PLACE.man * width, LEVEL.stand * height];
    const black = blackOf(frame);
    const covers = ([px, py]: Pt): boolean => black.some((form) => inside(form, px, py));
    const shellForm = shell(head).outline().map(([px, py]) => [px + x, py + y] as Pt);
    const threads = roots(frame, x, PLACE.shadow * width);
    expect(threads.length).toBe(frame.narrow ? 4 : 6);
    threads.forEach((line, index) => {
      expect(inside(shellForm, line[0][0], line[0][1])).toBe(true);
      const last = line[line.length - 1];
      for (const point of line) if (Math.hypot(point[0] - last[0], point[1] - last[1]) > 0.12 * shadeHead) expect(covers(point), `thread ${index + 1} at ${point.join(', ')}`).toBe(false);
      /* the shoe that points to him: its tip lies a good head beside the middle of the shadow */
      expect(last[0] - PLACE.shadow * width).toBeGreaterThan(0.55 * shadeHead);
      expect(last[0] - PLACE.shadow * width).toBeLessThan(1.15 * shadeHead);
      expect(LEVEL.store * height - last[1]).toBeLessThan(0.45 * shadeHead);
      /* none crosses the next one: at every height of the fall it stays on the same side */
      const next = threads[index + 1];
      if (next) {
        const at = (points: readonly Pt[], level: number): number => points.filter(([, py]) => py > LEVEL.under * height).reduce((best, point) => (Math.abs(point[1] - level) < Math.abs(best[1] - level) ? point : best))[0];
        for (const share of [0.64, 0.68, 0.72, 0.76]) expect(at(line, share * height)).toBeLessThan(at(next, share * height));
      }
    });
    /* the gold cord has nothing to do with this shadow: it goes straight down and ends in the hand of the woman */
    const hand: Pt = [0.593 * width, 1.107 * height];
    const cord = goldRoot(frame, x, hand);
    expect(cord[cord.length - 1]).toEqual(hand);
    for (const [px, py] of cord) if (py > LEVEL.front * height) expect(px).toBeGreaterThan(x - 0.02 * width);
  });

  test('lets the stones shine through his own shadow in the last step only, and never through the second one', () => {
    const sheets = paperSurfaces();
    const handle = open();
    const { height } = frameOf(868, 645);
    for (let step = 0; step < 6; step += 1) {
      handle.setStep(step);
      const acts = sheets.get('shade')!.acts;
      const [edge, ...more] = acts.filter(({ erases }) => erases);
      /* in every step the edge of the floor goes on through the legs, and nothing but this edge */
      const [, top, , high] = edge.values;
      expect(edge.alpha).toBeGreaterThan(0.3);
      expect(top).toBeGreaterThan((LEVEL.front - 0.01) * height);
      expect(top + high).toBeLessThan((LEVEL.under + 0.01) * height);
      expect(more.length, `step ${step + 1}`).toBe(step === 5 ? 1 : 0);
      if (step < 5) continue;
      expect(more[0].alpha).toBeGreaterThan(0.15);
      expect(more[0].alpha).toBeLessThan(0.45);
      /* the giant is laid down after that and keeps its full black */
      const giant = acts.slice(acts.lastIndexOf(more[0]) + 1).find(({ kind }) => kind === 'fill');
      expect(giant).toMatchObject({ color: '#000000', alpha: 1, erases: false });
    }
  });

  test('gives every face in the street the gold edge, and keeps the dashed edge of the missing head', () => {
    const sheets = paperSurfaces();
    const handle = open();
    const gold = (name: string, dashed: boolean): Act[] => sheets.get(name)!.acts.filter(({ kind, color, dashed: broken }) => kind === 'stroke' && color === ACCENT && broken === dashed);
    handle.setStep(RETURN);
    const [loud] = gold('front', true);
    expect(gold('front', true).length, 'the edge of the gap and the way back').toBe(2);
    handle.setStep(4);
    expect(gold('cast', false).length).toBe(WALKERS.length);
    const [quiet, ...others] = gold('front', true);
    expect(others).toEqual([]);
    expect(quiet.alpha).toBeLessThan(loud.alpha);
    expect(quiet.alpha).toBeGreaterThan(0.5);
    handle.setStep(5);
    expect(gold('front', true)).toEqual([]);
  });

  test.each<[number, number]>([[868, 645], [390, 319]])('draws one level line across both lower legs, with its name at the end (%i x %i)', (...size) => {
    open({ size, step: 2 });
    const line = host.querySelector('[data-layer="step-3"] line[stroke-dasharray]');
    const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((name) => Number(line?.getAttribute(name)));
    expect(y1).toBe(y2);
    const frame = frameOf(...size);
    const look = seen(frame, cameras(frame)[1]);
    const legs = POSES.thrown.legs.map((joints) => look([manAt(frame, 2) + joints[2][0] * frame.head, LEVEL.stand * frame.height + joints[2][1] * frame.head]));
    for (const [x, y] of legs) {
      expect(x).toBeGreaterThan(x1 + 3);
      expect(x).toBeLessThan(x2 - 3);
      expect(y).toBeGreaterThan(y1);
    }
    const name = labelBoxes(host).filter(({ text }) => /level|personality/.test(text));
    expect(name.length).toBe(2);
    for (const box of name) {
      expect(box.x1).toBeLessThan(x1);
      expect(x1 - box.x1).toBeLessThan(16);
    }
    expect((name[0].y0 + name[1].y1) / 2).toBeCloseTo(y1, -1);
  });

  test('carries the edge of the floor on over the gap in the boards', () => {
    const { width, height } = frameOf(868, 645);
    const edges = floor(frameOf(868, 645)).cuts.filter(({ ink, form, data }) => {
      if (form || ink === 'cover') return false;
      const xs = Array.from({ length: data.length / 3 }, (_, index) => data[index * 3]);
      const ys = Array.from({ length: data.length / 3 }, (_, index) => data[index * 3 + 1]);
      return Math.min(...xs) <= GAP[0] * width && Math.max(...xs) >= GAP[1] * width && ys.every((y) => Math.abs(y - LEVEL.front * height) < 3);
    });
    expect(edges.length).toBeGreaterThan(0);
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

  test('gives a finished picture at once when it is drawn as a plate', () => {
    const clock = handClock();
    const sheets = paperSurfaces();
    open({ still: true, plate: true, step: RETURN });
    expect(clock.waiting.size).toBe(0);
    for (const name of ['house', 'shade', 'cast', 'front']) expect(sheets.get(name)?.sum, name).not.toBe(0);
    expect(host.querySelector('[data-layer="step-4"]')?.getAttribute('opacity')).toBe('1');
  });

  test('follows the size of the window without a resize observer', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    open({ size: [868, 645] });
    expect(host.querySelector('[data-label="ego"]')?.textContent).toBe('ego:');
    setPictureSize(390, 319);
    window.dispatchEvent(new Event('resize'));
    expect(host.querySelector('[data-label="ego"]')?.textContent).toBe('ego: what I');
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 390 319');
  });

  test('names the picture and its grip for people who do not see it', () => {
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
    const grip = gripOf(host);
    expect(grip.getAttribute('role')).toBe('slider');
    expect(grip.getAttribute('aria-label')).toMatch(/black patch/);
    for (const name of ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']) expect(grip.getAttribute(name), name).toBeTruthy();
    for (const canvas of host.querySelectorAll('canvas')) expect(canvas.getAttribute('aria-hidden')).toBe('true');
  });

  test('dispose leaves nothing behind', () => {
    vi.useFakeTimers();
    const clock = handClock();
    paperSurfaces();
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const handle = open({ step: RETURN, still: false });
    clock.run(300);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    const grip = gripOf(host);
    const ended = vi.spyOn(grip, 'removeEventListener');
    handle.dispose();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(ended.mock.calls.map(([type]) => type).sort()).toEqual(['blur', 'click', 'keydown', 'lostpointercapture', 'pointercancel', 'pointerdown', 'pointermove', 'pointerup']);
    for (const [type, listener] of added.mock.calls) expect(removed).toHaveBeenCalledWith(type, listener);
    expect(() => {
      handle.setStep(3);
      handle.setReducedMotion(true);
      grip.click();
      handle.dispose();
    }).not.toThrow();
    expect(host.childElementCount).toBe(0);
    expect(clock.waiting.size).toBe(0);
  });
});

// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { BLACK, GOLD, INK, MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { Art, GROUPS, STEP_COUNT, THREADS, frameOf, looksOf, posed, rimAt } from '../../src/app/guided/scenes/skyAndSea/compose';
import type { Plate, Pt } from '../../src/app/guided/scenes/skyAndSea/engrave';
import createSkyAndSeaScene, { notes } from '../../src/app/guided/scenes/skyAndSea/skyAndSeaScene';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch8');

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
  [331, 235], [346, 250], [386, 253], [443, 233], [443, 283],
];

/** Phones on their side, where the page is as high as the window. */
const LOW_SIZES: readonly (readonly [number, number])[] = [
  [346, 224],
  [346, 250],
  [352, 235],
  [366, 268],
  [366, 250],
  [418, 583],
  [444, 283],
  [464, 283],
  [464, 238],
  [563, 367],
];

/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  { wide: ['Age of the Ram', 'Age of the Fishes', 'first century', 'Attis', 'Christ', 'both with staff, ram and fish'], phone: ['the Ram', 'the Fishes', 'first century', 'Attis', 'Christ'] },
  { wide: ['the lamb that is sacrificed', 'its shadow: the warlike lamb', 'seven horns'], phone: ['the sacrificed lamb', 'the warlike lamb', 'seven horns'] },
  { wide: ['son of Joseph, dies', 'son of David, wins', 'later tradition: two Messiahs', 'older legend: the child hidden in the sea'], phone: ['son of Joseph, dies', 'son of David, wins', 'later: two Messiahs', 'older: the hidden child'] },
  { wide: ['mother: Atargatis', 'son: Ichthys', 'once one fish', 'heals blind Tobit, saves Manu', 'greedy, lustful'], phone: ['mother: Atargatis', 'son: Ichthys', 'once one fish', 'heals, saves', 'greedy, lustful'] },
  { wide: ['cross', 'Christ and Antichrist', 'son of a virgin', 'mother and son', 'danger at birth', 'healer', 'no old text makes these links'], phone: ['1 cross', '2 Christ and Antichrist', '3 son of a virgin', '4 mother and son', '5 danger at birth', '6 healer', 'no old text makes these links'] },
  { wide: ['cup of blessing, placed in graves', 'the devout, as a shoal', 'Leviathan, food of the faithful', 'weighs more', 'six thin threads, no old text'], phone: ['cup of blessing', 'the devout', 'Leviathan', 'weighs more', 'six thin threads, no old text'] },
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

const buttonsOf = (host: Element): HTMLButtonElement[] => Array.from(host.querySelectorAll<HTMLButtonElement>('.sky-sea__thread'));

/** The threads themselves, which can be tapped and pulled. */
const strandsOf = (host: Element): HTMLElement[] => Array.from(host.querySelectorAll<HTMLElement>('.sky-sea__strand'));

/** Where a control lies in the picture. */
function areaOf({ style }: HTMLElement) {
  const [x0, y0, wide, high] = [style.left, style.top, style.width, style.height].map((value) => Number.parseFloat(value));
  return { x0, y0, wide, high, x1: x0 + wide, y1: y0 + high };
}

const gapOf = (host: Element, key: string): number => Number(host.querySelector(`[data-thread-line="${key}"]`)?.getAttribute('data-gap'));

type Area = Record<'x0' | 'x1' | 'y0' | 'y1', number>;
const meet = (a: Area, b: Area): boolean => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0;

/** Every cut of the Christian fish, as it hangs in a step. */
function fishPoints(width: number, height: number, step: number): Pt[] {
  const art = new Art(frameOf(width, height));
  const look = looksOf(art.frame)[step];
  const pose = { x: look.heroX, y: look.heroY, scale: look.heroSize / (0.53 * art.unit), turn: look.heroTurn, mirror: false };
  return art.hero(true).plate.cuts.flatMap(({ ink, data }) => {
    const stride = ink === 'cover' ? 2 : 3;
    return Array.from({ length: data.length / stride }, (_, index) => posed([data[index * stride], data[index * stride + 1]], 0.265 * art.unit, pose));
  });
}

/** Distance from the threads and their rings to the nearest line of the fish. */
function freeRoom(host: Element, fish: readonly Pt[]): number {
  let least = Number.POSITIVE_INFINITY;
  const measure = (x: number, y: number, around: number) => {
    for (const [fx, fy] of fish) least = Math.min(least, Math.hypot(fx - x, fy - y) - around);
  };
  for (const line of host.querySelectorAll('[data-thread-line]')) {
    for (const [, x, y] of (line.getAttribute('d') ?? '').matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) measure(Number(x), Number(y), 1);
  }
  for (const ring of host.querySelectorAll('[data-layer="threads"] circle')) {
    if (isShown(ring)) measure(Number(ring.getAttribute('cx')), Number(ring.getAttribute('cy')), Number(ring.getAttribute('r')) + 1);
  }
  return least;
}

/** The numbers stay outside the fish, including the sloping edge of the dorsal fin. */
function numberRoom(host: Element, fish: readonly Pt[]): number {
  let least = Number.POSITIVE_INFINITY;
  for (const box of labelBoxes(host).filter(({ text }) => /^[1-6]$/.test(text))) {
    for (const [x, y] of fish) {
      const dx = Math.max(0, box.x0 - x, x - box.x1);
      const dy = Math.max(0, box.y0 - y, y - box.y1);
      least = Math.min(least, Math.hypot(dx, dy));
    }
  }
  return least;
}

function point(target: Element, type: string, clientY = 0, pointerId = 1) {
  target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }), { pointerId }));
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

describe('the picture of chapter 8', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createSkyAndSeaScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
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
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        const boxes = labelBoxes(host);
        const where = `${width} x ${height}, step ${step + 1}`;
        const rings = Array.from(host.querySelectorAll('svg circle'))
          .filter(isShown)
          .map((ring) => ['cx', 'cy', 'r'].map((name) => Number(ring.getAttribute(name))));
        if (!boxes.length) problems.push(`${where}: no label`);
        /* Six numbers, six names and three short lines for the shared caption. */
        if (width < 560 && boxes.length > (step === 4 ? 15 : 8)) problems.push(`${where}: ${boxes.length} lines of type`);
        boxes.forEach((a, index) => {
          if (a.size < MIN_LABEL_SIZE) problems.push(`${where}: "${a.text}" is set in ${a.size} px`);
          if (a.x0 < 2 || a.x1 > width - 2 || a.y0 < 1 || a.y1 > height - 1) problems.push(`${where}: "${a.text}" leaves the frame`);
          for (const [cx, cy, r] of rings) {
            if (a.x0 < cx + r && cx - r < a.x1 && a.y0 < cy + r && cy - r < a.y1) problems.push(`${where}: "${a.text}" lies on the end of a thread`);
          }
          for (const b of boxes.slice(index + 1)) {
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) problems.push(`${where}: "${a.text}" meets "${b.text}"`);
          }
        });
      }
      handle.dispose();
    }
    expect(problems).toEqual([]);
  });

  test('draws what the description of each step says in quotes', () => {
    const handle = open();
    const plain = (text: string): string => text.replaceAll('’', "'");
    chapter?.steps.forEach(({ picture }, index) => {
      handle.setStep(index);
      const shown = plain(wordsOf(host));
      const quoted = quotedWords(plain(picture));
      expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(0);
      for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words);
      expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(60);
      expect(host.querySelector('.sky-sea__line')?.textContent?.length ?? 0).toBeGreaterThan(20);
    });
  });

  test('offers the six threads in step 5 and nowhere else', () => {
    const handle = open();
    for (let step = 0; step < STEP_COUNT; step += 1) {
      handle.setStep(step);
      const free = buttonsOf(host).filter((button) => !button.hidden);
      expect(free, `step ${step + 1}`).toHaveLength(step === (chapter?.interaction.step ?? 0) - 1 ? 6 : 0);
    }
  });

  test('gives every thread room for a finger on the smallest phone', () => {
    setPictureSize(320, 255);
    open({ initialStep: 4 });
    const areas = strandsOf(host).map(areaOf);
    expect(areas).toHaveLength(6);
    areas.forEach(({ x0, wide, high }, index) => {
      expect(wide).toBeGreaterThanOrEqual(28);
      expect(high).toBeGreaterThanOrEqual(80);
      if (index) expect(x0).toBeGreaterThanOrEqual(areas[index - 1].x1 - 1);
    });
  });

  test('makes every name a control with room for a finger, and no two of them share a place on a phone', () => {
    for (const [width, height] of [...PICTURE_SIZES, ...LOW_SIZES]) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 4 });
      const fish = fishPoints(width, height, 4);
      const areas = buttonsOf(host).map(areaOf);
      const words = THREADS.map(({ name }) => labelBoxes(host).find(({ text }) => text.replace(/^\d /, '').replace('&', 'and') === name)!);
      areas.forEach((area, index) => {
        const where = `${width} x ${height}: ${words[index].text}`;
        expect(Math.min(area.wide, area.high), where).toBeGreaterThanOrEqual(40);
        expect(Math.min(words[index].x0 - area.x0, words[index].y0 - area.y0, area.x1 - words[index].x1, area.y1 - words[index].y1), where).toBeGreaterThanOrEqual(0);
        expect(area.x0, where).toBeGreaterThanOrEqual(0);
        expect(area.x1, where).toBeLessThanOrEqual(width);
        /* the lower row may reach over the edge, into the free space above the caption */
        expect(area.y1, where).toBeLessThanOrEqual(height + 12);
        areas.forEach((other, i) => {
          if (i === index || !meet(area, other)) return;
          /* only in the wide picture the lowest name on each side lies on the field beside it, which keeps room enough of its own */
          expect(width, `${where} and ${words[i].text}`).toBeGreaterThanOrEqual(740);
          expect(['01', '10', '45', '54']).toContain(`${index}${i}`);
          if (index !== 0 && index !== 5) return;
          expect(meet(area, words[i]), `${where} on ${words[i].text}`).toBe(false);
          expect(index ? area.x0 - other.x0 : other.x1 - area.x1, where).toBeGreaterThanOrEqual(40);
        });
      });
      /* the key leaves the fish and the sea their room, and the note stays under the sky */
      if (width < 740) expect(Math.max(...fish.map(([, y]) => y)), `${width} x ${height}`).toBeLessThan(height - 49);
      const note = labelBoxes(host).find(({ text }) => text === 'no old text')!;
      expect(note.y0, `${width} x ${height}`).toBeGreaterThan(rimAt(frameOf(width, height), note.x1, looksOf(frameOf(width, height))[4].rise) + 2);
      handle.dispose();
    }
    /* the last button lies on the one before it by itself, the first one needs a rule */
    expect(readFileSync('src/app/guided/scenes/skyAndSea/skyAndSea.css', 'utf8')).toMatch(/\.sky-sea__thread:first-of-type \{\s*z-index: 1;/);
  });

  test('chooses the name that is clicked, and shows it', () => {
    for (const [width, height] of [[390, 319], [868, 645]]) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 4 });
      const buttons = buttonsOf(host);
      for (const index of [3, 0, 5, 1]) {
        /* a click of the mouse or of a finger has detail 1 */
        buttons[index].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        expect(host.querySelector('.sky-sea')?.getAttribute('data-thread')).toBe(THREADS[index].key);
        expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(THREADS.map((_, i) => String(i === index)));
        const words = THREADS.map(({ key }) => host.querySelector(`[data-label="${width < 740 ? 'key' : 'name'}-${key}"]`)!.getAttribute('fill'));
        expect(words).toEqual(THREADS.map((_, i) => i === index ? GOLD : INK));
      }
      handle.dispose();
    }
  });

  test('pairs each number with a ring and a name in the two-row key, in gold only when chosen', () => {
    for (const [width, height] of [[320, 255], [344, 287], [390, 319], [444, 295], [600, 425], [700, 480]]) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 4 });
      const fish = fishPoints(width, height, 4);
      const rings = host.querySelectorAll('[data-layer="threads"] circle');
      const labels = (part: string) => THREADS.map(({ key }) => host.querySelector(`[data-label="${part}-${key}"]`)!);
      const numbers = labels('number');
      const names = labels('key');
      const rows = names.map((label) => Number(label.getAttribute('y')));
      expect(rows).toEqual([rows[0], rows[0], rows[0], rows[3], rows[3], rows[3]]);
      expect(rows[3] - rows[0]).toBeGreaterThan(MIN_LABEL_SIZE);
      expect(rows[0]).toBeGreaterThan(0.86 * height);
      THREADS.forEach(({ name }, index) => {
        expect(numbers[index].textContent).toBe(String(index + 1));
        expect(names[index].textContent?.replace('&', 'and')).toBe(`${index + 1} ${name}`);
        const dx = Number(numbers[index].getAttribute('x')) - Number(rings[index].getAttribute('cx'));
        const dy = Number(numbers[index].getAttribute('y')) - Number(rings[index].getAttribute('cy'));
        expect(Math.hypot(dx, dy)).toBeLessThan(20);
      });
      expect(numberRoom(host, fish), `${width} px`).toBeGreaterThan(4);
      buttonsOf(host).forEach((button, chosen) => {
        const strand = strandsOf(host)[chosen];
        expect(button.textContent).toBe(`${chosen + 1} ${THREADS[chosen].name}`);
        point(strand, 'pointerdown', 100);
        point(strand, 'pointermove', 900);
        expect(numberRoom(host, fish), `${width} px, pulling ${button.textContent}`).toBeGreaterThan(2);
        point(strand, 'pointerup', 900);
        for (const set of [numbers, names]) {
          expect(set.map((label) => label.getAttribute('fill'))).toEqual(THREADS.map((_, i) => i === chosen ? GOLD : INK));
        }
      });
      handle.setStep(5);
      expect([...numbers, ...names].some(isShown)).toBe(false);
      handle.dispose();
    }
  });

  test('leaves black space across the dashed thread above and below every wide name', () => {
    for (const [width, height] of [[768, 520], [820, 554], [868, 645]]) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 4 });
      const labels = labelBoxes(host);
      for (const { key, name } of THREADS) {
        const label = labels.find((each) => each.text === name)!;
        const before = host.querySelector(`[data-label="name-${key}"]`)!.previousElementSibling!;
        /* between the words of a name lies a bar of its own */
        const blank = name.includes(' ') ? before.previousElementSibling! : before;
        const attr = (field: string) => Number(blank.getAttribute(field));
        expect(blank.tagName).toBe('rect');
        expect(blank.getAttribute('fill')).toBe(BLACK);
        expect(attr('x')).toBeLessThan(label.x0 - 3);
        expect(attr('x') + attr('width')).toBeGreaterThan(label.x1 + 3);
        expect(attr('y')).toBeLessThan(label.y0 - 2);
        expect(attr('y') + attr('height')).toBeGreaterThan(label.y1 + 2);
      }
      handle.dispose();
    }
  });

  test('leaves all six rings open and equally far above the same line, even after trying them all', () => {
    for (const [width, height] of [[344, 287], [390, 319], [820, 554], [868, 645]]) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 4 });
      const rule = host.querySelector('[data-layer="thread-names"] path')!;
      const points = Array.from(rule.getAttribute('d')!.matchAll(/[ML]([\d.]+) ([\d.]+)/g), ([, x, y]) => [Number(x), Number(y)]);
      const rings = Array.from(host.querySelectorAll('[data-layer="threads"] circle'));
      expect(rings).toHaveLength(6);
      const gaps = rings.map((ring) => {
        const x = Number(ring.getAttribute('cx'));
        const mark = points.find(([px]) => Math.abs(px - x) < 0.1)!;
        return mark[1] - Number(ring.getAttribute('cy')) - Number(ring.getAttribute('r'));
      });
      expect(Math.min(...gaps)).toBeGreaterThan(5);
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.2);
      buttonsOf(host).forEach((button, chosen) => {
        button.click();
        rings.forEach((ring, index) => {
          expect(ring.getAttribute('fill')).toBe(BLACK);
          expect(ring.getAttribute('r')).toBe(rings[0].getAttribute('r'));
          expect(ring.getAttribute('stroke') === GOLD).toBe(index === chosen);
        });
      });
      handle.dispose();
    }
  });

  test('centres the two shared captions between the thread ends and below the fish in step 6', () => {
    for (const [width, height] of PICTURE_SIZES) {
      setPictureSize(width, height);
      const handle = open({ initialStep: 5 });
      const look = looksOf(frameOf(width, height))[5];
      const labels = labelBoxes(host);
      const upper = labels.find(({ text }) => text === 'six thin threads, no old text')!;
      const lower = labels.find(({ text }) => text === 'weighs more')!;
      const rings = Array.from(host.querySelectorAll('[data-layer="threads"] circle'), (ring) => Number(ring.getAttribute('cx')));
      expect(rings.filter((x) => x < upper.x0)).toHaveLength(3);
      expect(rings.filter((x) => x > upper.x1)).toHaveLength(3);
      expect(upper.y1).toBeLessThan(look.heroY - 0.187 * look.heroSize);
      expect(lower.y0).toBeGreaterThan(look.heroY + 0.187 * look.heroSize);
      expect(lower.y1).toBeLessThan(look.horizon);
      expect(Math.abs((lower.x0 + lower.x1) / 2 - look.heroX)).toBeLessThan(width * 0.03);
      handle.dispose();
    }
  });

  test('answers a tap on each thread, and no thread reaches the fish', () => {
    open({ initialStep: 4 });
    const line = host.querySelector('.sky-sea__line') as HTMLElement;
    const told = new Set<string>();
    expect(line.getAttribute('aria-live')).toBe('polite');
    const [first] = THREADS;
    expect(line.textContent).toContain(first.text);
    expect(host.querySelector('.sky-sea')?.getAttribute('data-thread')).toBe(first.key);
    /* the first thread is lit from the start, so the fifth tap completes the six */
    for (const index of [1, 2, 3, 4, 5]) {
      const button = buttonsOf(host)[index];
      const { key, name } = THREADS[index];
      button.click();
      expect(host.querySelector('.sky-sea')?.getAttribute('data-thread')).toBe(key);
      expect(buttonsOf(host).map((each) => each.getAttribute('aria-pressed'))).toEqual(THREADS.map((_, each) => String(each === index)));
      expect(line.textContent?.toLowerCase().startsWith(`${name.toLowerCase()}.`), line.textContent ?? '').toBe(true);
      if (index < 5) expect(line.textContent).toMatch(/Above, .+ Below, /);
      told.add(line.textContent ?? '');
      for (const thread of THREADS) expect(gapOf(host, thread.key), thread.key).toBeGreaterThan(10);
    }
    expect(told.size).toBe(THREADS.length - 1);
    expect(line.textContent).toContain('No thread arrives.');
  });

  test('keeps all six threads clear of the fish, even when somebody pulls as hard as possible', () => {
    for (const [width, height] of [[320, 255], [344, 287], [390, 319], [820, 554], [868, 645]] as const) {
      setPictureSize(width, height);
      const least = width < 560 ? 2 : 5;
      const handle = open({ initialStep: 5 });
      expect(freeRoom(host, fishPoints(width, height, 5)), `${width} px, step 6`).toBeGreaterThan(least);
      handle.setStep(4);
      const fish = fishPoints(width, height, 4);
      expect(freeRoom(host, fish), `${width} px, step 5`).toBeGreaterThan(least * 2);
      for (const button of buttonsOf(host)) {
        point(button, 'pointerdown', 100);
        point(button, 'pointermove', 900);
        expect(freeRoom(host, fish), `${width} px, pulling ${button.textContent}`).toBeGreaterThan(least);
        point(button, 'pointerup', 900);
      }
      handle.dispose();
    }
  });

  test('lights another feature in the sky and another story in the fish for each thread', () => {
    const sheets = paperSurfaces();
    open({ initialStep: 4 });
    const pictures = { sky: new Set<string>(), front: new Set<string>() };
    for (const button of buttonsOf(host)) {
      for (const name of ['sky', 'front'] as const) Object.assign(sheets.get(name) as Sheet, { sum: 0, inks: new Set() });
      button.click();
      for (const name of ['sky', 'front'] as const) {
        const sheet = sheets.get(name) as Sheet;
        pictures[name].add(`${Math.round(sheet.sum)} ${[...sheet.inks].sort().join(' ')}`);
        expect([...sheet.inks].some((ink) => ink === GOLD || ink === 'rgb(218,181,62)'), `${button.textContent}, ${name}`).toBe(true);
        expect(sheet.faults).toEqual([]);
      }
    }
    expect(pictures.sky.size).toBe(THREADS.length);
    expect(pictures.front.size).toBe(THREADS.length);
  });

  test('works with the arrow keys, Home and End', () => {
    open({ initialStep: 4 });
    const buttons = buttonsOf(host);
    const chosen = () => host.querySelector('.sky-sea')?.getAttribute('data-thread');
    expect(buttons.filter((button) => button.tabIndex === 0)).toHaveLength(1);
    press(buttons[0], 'ArrowRight');
    expect(chosen()).toBe('against');
    expect(document.activeElement).toBe(buttons[1]);
    press(buttons[1], 'ArrowLeft');
    press(buttons[0], 'ArrowLeft');
    expect(chosen()).toBe('healer');
    press(buttons[5], 'ArrowRight');
    expect(chosen()).toBe('cross');
    press(buttons[0], 'End');
    expect(chosen()).toBe('healer');
    press(buttons[5], 'Home');
    expect(chosen()).toBe('cross');
    expect(buttons.filter((button) => button.tabIndex === 0)).toEqual([buttons[0]]);
    /* a drag that ends elsewhere does not swallow the next press of the Enter key */
    const strands = strandsOf(host);
    point(strands[2], 'pointerdown', 100);
    point(strands[2], 'pointerup', 180);
    expect(chosen()).toBe('virgin');
    /* the browser gives the focus to the thread that is pressed; it goes on to the name, where the arrow keys work */
    strands[2].focus();
    expect(document.activeElement).toBe(buttons[2]);
    expect(strands.every((strand) => strand.tabIndex === -1 && strand.getAttribute('aria-hidden') === 'true')).toBe(true);
    buttons[4].click();
    expect(chosen()).toBe('danger');
  });

  test('hides the threads and ignores presses and keys until they are in place', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false, initialStep: 3 });
    handle.setStep(4);
    clock.run(800);
    const buttons = buttonsOf(host);
    expect(buttons.every((button) => button.hidden)).toBe(true);
    point(strandsOf(host)[2], 'pointerdown');
    buttons[3].click();
    press(buttons[0], 'End');
    clock.run(600);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons.every((button) => !button.hidden && button.style.left)).toBe(true);
  });

  test('ignores a second finger on another thread and lets go when motion is reduced', () => {
    const clock = handClock();
    const handle = open({ reducedMotion: false, initialStep: 4 });
    const [one, two] = strandsOf(host);
    const free = gapOf(host, 'cross');
    point(one, 'pointerdown', 100);
    point(two, 'pointerdown', 200, 2);
    point(two, 'pointerup', 200, 2);
    point(one, 'pointermove', 300);
    clock.run(1600);
    expect(gapOf(host, 'cross')).toBeLessThan(free);
    handle.setReducedMotion(true);
    point(one, 'pointermove', 400);
    clock.run(100);
    expect(host.querySelector('.is-pulling')).toBeNull();
    expect(gapOf(host, 'cross')).toBe(free);
    expect(clock.waiting.size).toBe(0);
  });

  test('remembers the selected thread but leaves the following step alone', () => {
    const handle = open({ initialStep: 4 });
    const button = buttonsOf(host)[3];
    const strand = strandsOf(host)[3];
    const key = THREADS[3].key;
    point(strand, 'pointerdown', 100);
    point(strand, 'pointermove', 240);
    handle.setStep(5);
    const free = gapOf(host, key);
    point(strand, 'pointermove', 400);
    point(strand, 'pointerup', 400);
    expect(gapOf(host, key)).toBe(free);
    expect(host.querySelector('.is-pulling')).toBeNull();
    handle.setStep(4);
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  test('lets a thread be pulled toward the fish, but never lets it arrive', () => {
    for (const reducedMotion of [true, false]) {
      for (const [width, height] of [[868, 645], [390, 319]] as const) {
        setPictureSize(width, height);
        const clock = handClock();
        const handle = open({ reducedMotion, initialStep: 4 });
        const strand = strandsOf(host)[3];
        const { key } = THREADS[3];
        const free = gapOf(host, key);
        point(strand, 'pointerdown', 100);
        clock.run(1500);
        const gaps = [110, 130, 180, 400].map((clientY) => {
          point(strand, 'pointermove', clientY);
          clock.run(32);
          return gapOf(host, key);
        });
        expect(gaps[0]).toBeLessThan(free);
        expect(gaps[2]).toBeLessThan(gaps[0]);
        /* the ring at the end of the thread needs 6 px on a phone and 9 px elsewhere */
        expect(gaps[3]).toBeGreaterThan(width < 560 ? 7 : 11);
        point(strand, 'pointerup', 400);
        point(strand, 'click', 400);
        clock.run(1500);
        expect(gapOf(host, key)).toBe(free);
        expect(host.querySelector('.sky-sea')?.getAttribute('data-thread')).toBe(key);
        handle.dispose();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
      }
    }
  });

  test('changes from step to step in about a second, without mixing the words of two steps', () => {
    const sheets = paperSurfaces();
    const clock = handClock();
    const handle = open({ reducedMotion: false });
    clock.run(2400);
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
    }
    handle.setReducedMotion(false);
    expect(clock.waiting.size).toBe(1);
    handle.setStep(1);
    clock.run(200);
    handle.setReducedMotion(true);
    expect(wordsOf(host)).toContain('seven horns');
    clock.run(100);
    expect(clock.waiting.size).toBe(0);
  });

  test('cuts every drawing from real numbers, at the size of a desk and of a phone', () => {
    for (const [width, height] of [[868, 645], [390, 319], [320, 255]] as const) {
      const art = new Art(frameOf(width, height));
      const last = looksOf(art.frame)[STEP_COUNT - 1];
      const pose = { x: last.heroX, y: last.heroY, scale: last.heroSize / (0.53 * art.unit), turn: 0, mirror: false };
      const plates: Record<string, Plate> = {
        ring: art.ring,
        ram: art.ram,
        mother: art.mother.plate,
        son: art.son.plate,
        hero: art.hero(true).plate,
        small: art.hero(false).plate,
        once: art.once,
        dragon: art.dragon,
        island: art.island,
        attis: art.shepherds.attis,
        christ: art.shepherds.christ,
        flock: art.shepherds.flock,
        lamb: art.lamb,
        light: art.light,
        shadow: art.shadow,
        fallen: art.kings.fallen,
        victor: art.kings.victor,
        wave: art.kings.wave,
        cup: art.cup,
        shoal: art.shoal.plate,
        leviathan: art.leviathan.plate,
      };
      THREADS.forEach(({ key }, index) => {
        plates[key] = art.story(index);
      });
      art.ropes(pose).forEach((plate, index) => {
        plates[`rope ${index + 1}`] = plate;
      });
      for (const [name, plate] of Object.entries(plates)) {
        expect(plate.cuts.length, name).toBeGreaterThan(1);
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
    const handle = open({ reducedMotion: false, initialStep: 4 });
    const [button] = buttonsOf(host);
    const canvases = Array.from(host.querySelectorAll('canvas'));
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
    button.click();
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

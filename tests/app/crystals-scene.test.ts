// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { GOLD, INK, MIN_LABEL_SIZE, estimateTextWidth } from '../../src/app/guided/sceneKit';
import { CLOSED, LINKS, Necklace, STRAIGHT, linkFor, pointsOf, turnsOf } from '../../src/app/guided/scenes/crystals/chain';
import { AGES, Art, FAMILY, GROUPS, PULL_STEP, ROUNDS, STEP_COUNT, SWAY, ageSpot, axesSpot, chainOf, frameOf, looksOf, postOf, riverOf, solidsOf, strandOf } from '../../src/app/guided/scenes/crystals/compose';
import type { Frame, Look } from '../../src/app/guided/scenes/crystals/compose';
import createCrystalsScene, { notes } from '../../src/app/guided/scenes/crystals/crystalsScene';
import type { Plate, Pt } from '../../src/app/guided/scenes/crystals/engrave';
import { cornerOf } from '../../src/app/guided/scenes/crystals/solid';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import rawContent from '../../src/data/aion-core/chapter-content.json';
import { quotedWords } from './quotedWords';

const chapter = rawContent.chapters.find(({ id }) => id === 'ch14');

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
  [331, 235], [346, 250], [386, 253], [443, 283],
];

/** The words that every step must show, wide and on a phone. */
const WORDS: readonly { wide: string[]; phone: string[] }[] = [
  { wide: ['Anthropos, the higher Adam', 'Moses', 'Zipporah, wife of Moses', 'Jethro, father of Zipporah', 'Miriam, sister of Moses', 'man, the lower Adam'], phone: ['Anthropos', 'Moses', 'Zipporah', 'Jethro', 'Miriam', 'man'] },
  { wide: ['man, the lower Adam', 'Moses as her husband', 'the Ethiopian woman', 'the lower Jethro, heathen priest', 'the negative Miriam, the leper', 'serpent'], phone: ['man', 'Moses', 'Ethiopian woman', 'the lower Jethro', 'leprous Miriam', 'serpent'] },
  { wide: ['Anthropos', 'man', 'serpent', 'stone', 'rotundum', 'Christ', 'devil', 'four rivers', 'four elements'], phone: ['Anthropos', 'man', 'serpent', 'stone', 'rotundum', 'Christ', 'devil', 'four rivers', 'four elements'] },
  { wide: ['Anthropos and rotundum', 'man', 'serpent', 'stone', 'descent into nature', 'ascent to spirit'], phone: ['Anthropos and rotundum', 'man', 'serpent', 'stone', 'descent into nature', 'ascent to spirit'] },
  { wide: ['1 Gnostics and early Christians', '2 eleventh century', '3 alchemists, first science', '4 materialism', 'space', 'time'], phone: ['1 Gnostics and early Christians', '2 eleventh century', '3 alchemists, first science', '4 materialism', 'space', 'time'] },
  { wide: ['A: Anthropos', 'B: shadow', 'C: serpent', 'D: stone', 'conscious wholeness'], phone: ['A: Anthropos', 'B: shadow', 'C: serpent', 'D: stone', 'conscious wholeness'] },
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
    if (node.getAttribute('display') === 'none' || node.getAttribute('opacity') === '0') return false;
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

/** All words of the picture in one line, in the order in which they are drawn. */
const wordsOf = (host: Element): string => labelBoxes(host).map(({ text }) => text).join(' ');

/** What is wrong with the labels that are shown now: type, frame, and labels on labels. */
function labelFaults(host: Element, width: number, height: number, where: string): string[] {
  const boxes = labelBoxes(host);
  const faults: string[] = [];
  if (!boxes.length) faults.push(`${where}: no label`);
  if (width < 560 && boxes.length > 9) faults.push(`${where}: ${boxes.length} lines of type`);
  boxes.forEach((a, index) => {
    if (a.size < MIN_LABEL_SIZE) faults.push(`${where}: "${a.text}" is set in ${a.size} px`);
    if (a.x0 < 2 || a.x1 > width - 2 || a.y0 < 1 || a.y1 > height - 1) faults.push(`${where}: "${a.text}" leaves the frame`);
    for (const b of boxes.slice(index + 1)) {
      if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) faults.push(`${where}: "${a.text}" meets "${b.text}"`);
    }
  });
  return faults;
}

interface Drawn {
  name: string;
  points: Pt[];
}

/** Every point of a plate as it stands in the picture. */
function inkOf(name: string, plate: Plate, [x, y]: Pt, scale = 1, flip = 1, mirror = 1): Drawn {
  const points = plate.cuts.flatMap(({ ink, data }) => {
    const stride = ink === 'cover' ? 2 : 3;
    return Array.from({ length: data.length / stride }, (_, index) => [x + data[index * stride] * scale * mirror, y + data[index * stride + 1] * scale * flip] as Pt);
  });
  return { name, points };
}

const lineOf = (name: string, [ax, ay]: Pt, [bx, by]: Pt): Drawn => {
  const parts = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
  return { name, points: Array.from({ length: parts + 1 }, (_, index) => [ax + ((bx - ax) * index) / parts, ay + ((by - ay) * index) / parts] as Pt) };
};

/** Figures, arms and crystal edges of the first three steps, for a given turn of the crystals. */
function hanging(art: Art, look: Look, sway: number): { figures: Drawn[]; lines: Drawn[] } {
  const { frame } = art;
  const points = chainOf(look);
  const solids = solidsOf(frame, look, points, [0, 1, 2, 3].map(() => look.yaw + sway));
  const shown = [look.people, look.shades * look.g1, look.rivers * look.g2, look.elements * look.g3];
  const grown = [1, look.g1, look.g2, look.g3];
  const figures: Drawn[] = [];
  const lines: Drawn[] = [];
  solids.forEach((solid, level) => {
    if (!grown[level]) return;
    FAMILY.forEach((member, index) => {
      const corner = cornerOf(solid, index).at;
      for (const end of [solid.from, solid.to]) lines.push(lineOf(`an edge of crystal ${level + 1}`, corner, end));
      if (!shown[level]) return;
      const { stand, scale } = postOf(solid, index, look.reach, look.g2);
      lines.push(lineOf(`the arm of ${member} on crystal ${level + 1}`, corner, stand.at));
      if (level < 2) {
        const flip = level ? -1 : 1;
        const foot: Pt = [stand.at[0], stand.at[1] - flip];
        figures.push(inkOf(`${member} on crystal ${level + 1}`, art.member(member, look.peopleSize), foot, scale * look.peopleSize / Math.round(look.peopleSize), flip));
      }
      if (level === 3) figures.push(inkOf(`element ${index + 1}`, art.thing(index, look.thingSize), stand.at));
      if (level === 2) {
        const bed = riverOf(frame, index, stand.at);
        for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) {
          lines.push({ name: `river ${index + 1}`, points: strandOf(frame, bed, k) });
        }
      }
    });
  });
  if (look.coil) {
    const coil = art.coil(look.coilSize);
    for (const plate of [coil.back, coil.front]) figures.push(inkOf('the serpent', plate, [points[2][0], points[2][1] - 0.1 * look.coilSize]));
  }
  if (look.god) figures.push(inkOf('the Anthropos', art.god.plate, [points[0][0], points[0][1] + 2]));
  if (look.man) figures.push(inkOf('the ordinary man', art.man.plate, [points[1][0], points[1][1] + art.man.size], 1, 1, -1));
  return { figures, lines };
}

/** The four ages, the axes and the closed ring of the fifth step. */
function history(art: Art, look: Look): { figures: Drawn[]; lines: Drawn[] } {
  const figures = AGES.map(({ name }, index) => inkOf(name, art.age(index).plate, ageSpot(art, index), 1, 1, index < 2 ? -1 : 1));
  figures.push(inkOf('the axes', art.axes.plate, axesSpot(art)));
  return { figures, lines: [ringOf(art, look)] };
}

/** The outer side of the great snake. */
function ringOf(art: Art, look: Look): Drawn {
  const [cx, cy] = art.frame.middle;
  const r = look.ringSize + art.ring(look.ringSize).half * 2.1;
  return { name: 'the snake', points: Array.from({ length: 360 }, (_, index) => [cx + Math.sin((index * Math.PI) / 180) * r, cy - Math.cos((index * Math.PI) / 180) * r] as Pt) };
}

/** Labels that lie on something that is drawn. */
function covered(boxes: readonly LabelBox[], drawn: readonly Drawn[], where: string): string[] {
  const faults = new Set<string>();
  for (const { name, points } of drawn) {
    for (const { text, x0, x1, y0, y1 } of boxes) {
      if (points.some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1)) faults.add(`${where}: "${text}" lies on ${name}`);
    }
  }
  return [...faults];
}

/** Figures that are cut off by the edge of the picture. */
function cutOff(figures: readonly Drawn[], frame: Frame, where: string): string[] {
  return figures.flatMap(({ name, points }) => {
    const over = Math.max(...points.map(([x, y]) => Math.max(-x, -y, x - frame.width, y - frame.height)));
    return over > 0 ? [`${where}: ${name} is cut off by ${over.toFixed(1)} px`] : [];
  });
}

/** Points of the lines that the scene draws in its vector layers. */
const pathPoints = (host: Element, selector: string): Drawn[] =>
  Array.from(host.querySelectorAll(selector))
    .filter(isShown)
    .map((path) => ({ name: 'a line', points: [...(path.getAttribute('d') ?? '').matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as Pt) }));

const rootOf = (host: Element): HTMLElement => host.querySelector('.crystals') as HTMLElement;
const ballOf = (host: Element): HTMLElement => host.querySelector('.crystals__ball') as HTMLElement;
const lineText = (host: Element): string => host.querySelector('.crystals__line')?.textContent ?? '';
const ringState = (host: Element): string | null => rootOf(host).getAttribute('data-ring');

function ballAt(host: Element): Pt {
  const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(ballOf(host).style.transform) ?? [];
  return [Number(x), Number(y)];
}

function point(target: Element, type: string, [clientX, clientY]: Pt = [0, 0], pointerId = 1) {
  target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }), { pointerId }));
}

function press(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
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

/** Drawing surfaces that note every value that is not a number, the colors that were laid down, and where ready drawings were set. */
function paperSurfaces() {
  const sheet = { faults: [] as string[], inks: new Set<string>(), places: [] as Pt[], beads: [] as Pt[], figures: 0 };
  class PaperPath {
    faults = 0;
    moveTo(x: number, y: number) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) this.faults += 1;
    }
    lineTo(x: number, y: number) {
      this.moveTo(x, y);
    }
    closePath() {}
  }
  vi.stubGlobal('Path2D', PaperPath);
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(this: HTMLCanvasElement) {
    const name = this.getAttribute('data-canvas') ?? 'figure';
    if (name === 'figure') sheet.figures += 1;
    let state: Record<string, unknown> = { globalAlpha: 1 };
    const kept: Record<string, unknown>[] = [];
    return new Proxy(
      {},
      {
        get: (_, call: string) => {
          if (call in state) return state[call];
          return (...values: unknown[]) => {
            for (const value of values.flat()) {
              if (typeof value === 'number') {
                if (!Number.isFinite(value)) sheet.faults.push(`${name}: ${call}(${values.join(', ')})`);
              } else if (value instanceof PaperPath && value.faults) sheet.faults.push(`${name}: ${call} with ${value.faults} lost points`);
            }
            if (call === 'translate') sheet.places.push(values as unknown as Pt);
            if (call === 'arc' && name === 'solid') sheet.beads.push([Number(values[0]), Number(values[1])]);
            if (call === 'save') kept.push({ ...state });
            if (call === 'restore') state = kept.pop() ?? state;
            if (call === 'fill') sheet.inks.add(String(state.fillStyle));
            if (call === 'stroke') sheet.inks.add(String(state.strokeStyle));
          };
        },
        set: (_, call: string, value: unknown) => {
          if (typeof value === 'number' && !Number.isFinite(value)) sheet.faults.push(`${name}: ${call} = ${value}`);
          state[call] = value;
          return true;
        },
      },
    ) as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement['getContext']);
  return sheet;
}

describe('the picture of chapter 14', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = (options: { reducedMotion?: boolean; initialStep?: number } = {}) => {
    scene = createCrystalsScene(host, { reducedMotion: options.reducedMotion ?? true, initialStep: options.initialStep, currentYear: 2026 });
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

  describe('labels', () => {
    test('has one picture for each step of the text, and pulls in the step that the text names', () => {
      expect(chapter?.steps).toHaveLength(STEP_COUNT);
      expect(chapter?.interaction.step).toBe(PULL_STEP + 1);
      expect(chapter?.interaction.prompt?.length ?? 0).toBeGreaterThan(40);
      for (const [width, height] of PICTURE_SIZES) expect(looksOf(frameOf(width, height))).toHaveLength(STEP_COUNT);
    });

    test('shows the words of every step, wide and on a phone', () => {
      for (const [size, words] of [[[868, 645], 'wide'], [[390, 319], 'phone']] as const) {
        setPictureSize(size[0], size[1]);
        const handle = open();
        WORDS.forEach((step, index) => {
          handle.setStep(index);
          if (index === PULL_STEP) press(ballOf(host), 'End');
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
          problems.push(...labelFaults(host, width, height, `${width} x ${height}, step ${step + 1}`));
        }
        handle.dispose();
      }
      expect(problems).toEqual([]);
    });

    test('lets no label lie on a figure, an arm or a crystal, and cuts no figure off, at every size', () => {
      const problems = new Set<string>();
      for (const [width, height] of PICTURE_SIZES) {
        setPictureSize(width, height);
        const handle = open();
        const art = new Art(frameOf(width, height));
        const looks = looksOf(art.frame);
        for (let step = 0; step < STEP_COUNT; step += 1) {
          handle.setStep(step);
          if (step === PULL_STEP) press(ballOf(host), 'End');
          const where = `${width} x ${height}, step ${step + 1}`;
          const boxes = labelBoxes(host);
          /* the crystals of the first steps sway a little to both sides */
          const scenes = step < 3 ? [-SWAY, 0, SWAY].map((sway) => hanging(art, looks[step], sway)) : step === 4 ? [history(art, looks[step])] : [{ figures: [], lines: [ringOf(art, looks[step])] }];
          for (const { figures, lines } of scenes) {
            for (const fault of [...covered(boxes, [...figures, ...lines], where), ...cutOff(figures, art.frame, where)]) problems.add(fault);
          }
          for (const fault of covered(boxes, pathPoints(host, '[data-layer="lines"] path'), where)) problems.add(fault);
        }
        handle.dispose();
      }
      expect([...problems]).toEqual([]);
    });

    test('draws what the description of each step says in quotes', () => {
      const clock = handClock();
      const handle = open({ reducedMotion: false });
      chapter?.steps.forEach(({ picture }, index) => {
        handle.setReducedMotion(false);
        handle.setStep(index);
        clock.run(1700);
        let shown = wordsOf(host);
        /* See both the open chain and the closed ring in step 4. */
        handle.setReducedMotion(true);
        if (index === PULL_STEP) press(ballOf(host), 'End');
        shown += ` ${wordsOf(host)}`;
        const quoted = quotedWords(picture);
        expect(quoted.length, `step ${index + 1}`).toBeGreaterThan(0);
        for (const words of quoted) expect(shown, `step ${index + 1}`).toContain(words === 'A' ? 'A:' : words);
        expect(host.querySelector('svg')?.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(60);
        expect(lineText(host).length).toBeGreaterThan(20);
      });
    });
  });

  describe('the four ages', () => {
    test('stand in one ordered list for a screen reader, with the words that the line shows one after the other', () => {
      const clock = handClock();
      const handle = open({ reducedMotion: false, initialStep: 4 });
      const list = host.querySelector('ol') as HTMLOListElement;
      const line = host.querySelector('.crystals__line') as HTMLElement;
      const shown: string[] = [];
      for (let moment = 0; moment < 600; moment += 1) {
        clock.run(48);
        if (!shown.includes(lineText(host))) shown.push(lineText(host));
      }
      expect(shown.slice(-4)).toHaveLength(4);
      expect(Array.from(list.children, (item) => item.textContent)).toEqual(shown.slice(-4));
      expect(list.className).toBe('sr-only');
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        expect(list.hidden, `step ${step + 1}`).toBe(step !== 4);
        expect(line.getAttribute('aria-hidden'), `step ${step + 1}`).toBe(String(step === 4));
      }
    });
  });

  describe('the chain', () => {
    test('places the lower point on the crown of the standing man', () => {
      for (const [w, h] of PICTURE_SIZES) {
        const art = new Art(frameOf(w, h));
        const [top, tip] = chainOf(looksOf(art.frame)[0]);
        const feet = tip[1] + art.man.size;
        const { points } = inkOf('man', art.man.plate, [tip[0], feet]);
        const crown = points.reduce((highest, point) => point[1] < highest[1] ? point : highest);
        expect(Math.abs(crown[0] - top[0])).toBeLessThan(0.5);
        expect(crown[1] - tip[1]).toBeLessThanOrEqual(art.jointRadius + 0.1);
        expect(crown[1]).toBeGreaterThan(tip[1]);
        expect(feet).toBeLessThan(h);
      }
    });

    test('retains all four upright figures and their reflections, with the rivers inside and clear of the elements', () => {
      for (const [w, h] of PICTURE_SIZES) {
        const art = new Art(frameOf(w, h));
        const look = looksOf(art.frame)[2];
        const [, man, snake] = chainOf(look);
        for (const sway of [-SWAY, 0, SWAY]) {
          const { figures, lines } = hanging(art, look, sway);
          for (const member of FAMILY) {
            const pair = figures.filter(({ name }) => name.startsWith(member));
            expect(pair).toHaveLength(2);
            const [above, below] = pair.map(({ points }) => points.map(([, y]) => y));
            expect(Math.max(...above)).toBeLessThan(man[1]);
            expect(Math.min(...below)).toBeGreaterThan(man[1]);
            expect(Math.max(...below)).toBeLessThan(snake[1]);
            expect(Math.abs(Math.max(...above) + Math.min(...below) - 2 * man[1])).toBeLessThan(0.01);
          }
          const rivers = lines.filter(({ name }) => name.startsWith('river'));
          expect(new Set(rivers.map(({ name }) => name)).size).toBe(4);
          const water = rivers.flatMap(({ points }) => points);
          expect(water.every(([x, y]) => x > 0.04 * w && x < 0.96 * w && y > snake[1] && y < 0.87 * h)).toBe(true);
          for (const { name, points } of figures.filter(({ name }) => name.startsWith('element'))) {
            const xs = points.map(([x]) => x);
            const ys = points.map(([, y]) => y);
            const bounds = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
            expect(covered([{ ...bounds, text: name, size: 0 }], rivers, `${w} x ${h}`)).toEqual([]);
          }
        }
      }
    });

    test('is laid out from a straight line to a closed ring', () => {
      const straight = pointsOf([0, 0], 1, STRAIGHT);
      const closed = pointsOf([0, 0], 1, CLOSED);
      expect(straight).toHaveLength(LINKS + 1);
      expect(straight[LINKS][1]).toBeCloseTo(LINKS);
      expect(Math.hypot(...closed[LINKS])).toBeCloseTo(0);
      turnsOf(closed, CLOSED).forEach((turn, index) => expect(turn).toBeCloseTo(CLOSED[index]));
      /* hanging straight or pulled up halfway, the chain fits into the same room */
      for (const drop of [0, 100, 300, 500]) expect((4 * linkFor(500, drop) + drop) / 2).toBeCloseTo(500);
    });

    test('keeps its links whole and hangs from its top point, however wildly somebody pulls', () => {
      const rope = new Necklace();
      const places: Pt[] = [[-2, 1], [0, 0.4], [-3.4, 1.8], [0, 0.1], [-1, 3.6], [-0.4, 0.2], [0, 3.9], [0, 0]];
      let worst = 0;
      let highest = 0;
      for (const place of places) {
        rope.hold = place;
        for (let moment = 0; moment < 14; moment += 1) {
          rope.run(0.016);
          for (const [, y] of rope.at.slice(1, LINKS)) highest = Math.min(highest, y);
        }
        for (let moment = 0; moment < 60; moment += 1) rope.run(0.016);
        for (let link = 0; link < LINKS; link += 1) {
          const [a, b] = [rope.at[link], rope.at[link + 1]];
          worst = Math.max(worst, Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - 1));
        }
      }
      expect(highest).toBeGreaterThanOrEqual(0);
      expect(worst).toBeLessThan(0.06);
      rope.hold = null;
      for (let moment = 0; moment < 900; moment += 1) rope.run(0.016);
      expect(rope.speed).toBeLessThan(0.5);
      expect(rope.end[0]).toBeCloseTo(0, 1);
      expect(rope.end[1]).toBeCloseTo(LINKS, 1);
    });
  });

  describe('pulling the ball', () => {
    const PEAK = (width: number, height: number): Pt => frameOf(width, height).peak;

    test('offers the ball in step 4 and nowhere else', () => {
      const handle = open();
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        expect(ballOf(host).hidden, `step ${step + 1}`).toBe(step !== PULL_STEP);
      }
      expect(ballOf(host).getAttribute('role')).toBe('slider');
      expect(ballOf(host).getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(10);
      expect(host.querySelector('.crystals__line')?.getAttribute('aria-live')).toBe('polite');
    });

    test('closes the ring when the lowest point reaches the highest, and opens it again', () => {
      for (const [width, height] of [[868, 645], [390, 319]] as const) {
        setPictureSize(width, height);
        const clock = handClock();
        const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
        clock.run(300);
        expect(ringState(host)).toBe('open');
        expect(wordsOf(host)).toContain('rotundum,');
        expect(wordsOf(host)).toContain('Anthropos, the highest');
        const start = ballAt(host);
        const peak = PEAK(width, height);
        point(ballOf(host), 'pointerdown', start);
        const told: string[] = [];
        for (let part = 1; part <= 20; part += 1) {
          /* a finger does not go straight: it swings out to the left */
          const t = part / 20;
          point(ballOf(host), 'pointermove', [start[0] + (peak[0] - start[0]) * t - Math.sin(Math.PI * t) * width * 0.1, start[1] + (peak[1] - start[1]) * t]);
          clock.run(48);
          told.push(lineText(host));
        }
        expect(told.some((words) => words.startsWith('It bends.'))).toBe(true);
        clock.run(400);
        point(ballOf(host), 'pointerup', peak);
        clock.run(1600);
        expect(ringState(host), `${width} px`).toBe('closed');
        expect(lineText(host)).toContain('The ring is closed.');
        expect(ballOf(host).getAttribute('aria-valuenow')).toBe('100');
        for (const word of WORDS[PULL_STEP].wide) expect(wordsOf(host)).toContain(word);
        expect(wordsOf(host)).not.toContain('the lowest');

        /* the ball lies on the top point now; pulling it down opens the ring */
        const joined = ballAt(host);
        point(ballOf(host), 'pointerdown', joined);
        for (let part = 1; part <= 12; part += 1) {
          point(ballOf(host), 'pointermove', [joined[0] - part * width * 0.02, joined[1] + part * height * 0.04]);
          clock.run(48);
        }
        expect(ringState(host)).toBe('open');
        point(ballOf(host), 'pointerup');
        handle.dispose();
        vi.unstubAllGlobals();
      }
    });

    test('falls straight again when somebody lets go too early, and can be pulled anew', () => {
      const clock = handClock();
      open({ reducedMotion: false, initialStep: PULL_STEP });
      clock.run(200);
      const [x, y] = ballAt(host);
      const [px, py] = PEAK(868, 645);
      point(ballOf(host), 'pointerdown', [x, y]);
      for (let part = 1; part <= 10; part += 1) {
        point(ballOf(host), 'pointermove', [x, y - part * 22]);
        clock.run(32);
      }
      const raised = Number(ballOf(host).getAttribute('aria-valuenow'));
      expect(raised).toBeGreaterThan(50);
      point(ballOf(host), 'pointerup', [x, y - 220]);
      expect(lineText(host)).toContain('Let go too early.');
      clock.run(2800);
      expect(ringState(host)).toBe('open');
      const [fx, fy] = ballAt(host);
      expect(Math.abs(fx - px)).toBeLessThan(30);
      expect(fy - py).toBeGreaterThan(0.8 * 645);
      expect(Number(ballOf(host).getAttribute('aria-valuenow'))).toBeLessThan(4);
      /* after a while it lifts its end and waits for another pull */
      clock.run(6000);
      expect(lineText(host)).toContain('An open chain.');
      expect(ballAt(host)[1]).toBeLessThan(fy - 40);
      const again = ballAt(host);
      point(ballOf(host), 'pointerdown', again);
      for (let part = 1; part <= 20; part += 1) {
        point(ballOf(host), 'pointermove', [again[0] + ((px - again[0]) * part) / 20, again[1] + ((py - again[1]) * part) / 20]);
        clock.run(48);
      }
      clock.run(600);
      expect(ringState(host)).toBe('closed');
    });

    test('works with the keys, slowly and as fast as somebody can press', () => {
      for (const wait of [160, 16]) {
        const clock = handClock();
        const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
        clock.run(200);
        const ball = ballOf(host);
        const before = Number(ball.getAttribute('aria-valuenow'));
        expect(press(ball, 'ArrowUp').defaultPrevented).toBe(true);
        clock.run(500);
        expect(Number(ball.getAttribute('aria-valuenow'))).toBeGreaterThan(before);
        expect(lineText(host)).toContain('It bends.');
        for (let count = 0; count < 9; count += 1) {
          press(ball, 'ArrowUp');
          clock.run(wait);
        }
        clock.run(2600);
        expect(ringState(host), `${wait} ms`).toBe('closed');
        press(ball, 'ArrowDown');
        clock.run(700);
        expect(ringState(host)).toBe('open');
        press(ball, 'Home');
        clock.run(2500);
        expect(Number(ball.getAttribute('aria-valuenow'))).toBeLessThan(5);
        press(ball, 'End');
        clock.run(2500);
        expect(ringState(host)).toBe('closed');
        /* other keys are left to the page */
        expect(press(ball, 'Tab').defaultPrevented).toBe(false);
        handle.dispose();
        vi.unstubAllGlobals();
      }
    });

    test('never hides the ball while the ring closes, so that the keys can open it again', () => {
      const clock = handClock();
      open({ reducedMotion: false, initialStep: PULL_STEP });
      clock.run(200);
      const ball = ballOf(host);
      ball.focus();
      press(ball, 'End');
      for (let moment = 0; moment < 150; moment += 1) {
        clock.run(16);
        expect(ball.hidden, `after ${moment * 16} ms`).toBe(false);
        /* a key that comes too early does not move the page either */
        if (moment === 60) expect(press(ball, 'ArrowDown').defaultPrevented).toBe(true);
      }
      expect(ringState(host)).toBe('closed');
      expect(document.activeElement).toBe(ball);
      press(ball, 'Home');
      clock.run(2500);
      expect(ringState(host)).toBe('open');
      expect(document.activeElement).toBe(ball);
    });

    test('keeps the names and the dashed path clear of each other while the chain waits, falls and hangs', () => {
      const problems: string[] = [];
      for (const [width, height] of PICTURE_SIZES) {
        setPictureSize(width, height);
        const clock = handClock();
        const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
        const look = (where: string) => {
          problems.push(...labelFaults(host, width, height, `${width} x ${height}, ${where}`));
          problems.push(...covered(labelBoxes(host), pathPoints(host, '[data-layer="pull"] path'), `${width} x ${height}, ${where}`));
        };
        clock.run(400);
        look('waiting');
        const gaps = Array.from({ length: 30 }, () => {
          clock.run(64);
          return Number(host.querySelector('[data-label="lowest-1"]')?.getAttribute('x')) - ballAt(host)[0];
        });
        if (Math.max(...gaps) - Math.min(...gaps) > 0.2) problems.push(`${width} x ${height}: the name of the ball trembles`);
        press(ballOf(host), 'Home');
        clock.run(3000);
        expect(wordsOf(host)).toContain('rotundum,');
        look('hanging');
        const at = ballAt(host);
        point(ballOf(host), 'pointerdown', at);
        for (let part = 1; part <= 8; part += 1) {
          point(ballOf(host), 'pointermove', [at[0] - part * width * 0.03, at[1] - part * height * 0.05]);
          clock.run(48);
        }
        point(ballOf(host), 'pointerup');
        for (let moment = 0; moment < 12; moment += 1) {
          clock.run(240);
          look(`falling ${moment}`);
        }
        handle.dispose();
        vi.unstubAllGlobals();
      }
      expect(problems).toEqual([]);
    });

    test('keeps the first hold and freezes the open chain in place when motion is reduced', () => {
      const clock = handClock();
      const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
      clock.run(200);
      const ball = ballOf(host);
      const [x, y] = ballAt(host);
      point(ball, 'pointerdown', [x, y]);
      point(ball, 'pointerdown', [x, y + 60], 2);
      point(ball, 'pointerup', [x, y + 60], 2);
      point(ball, 'pointermove', [x, y - 100]);
      clock.run(350);
      const raised = ballAt(host);
      expect(raised[1]).toBeLessThan(y - 50);
      handle.setReducedMotion(true);
      point(ball, 'pointermove', PEAK(868, 645));
      expect(ballAt(host)).toEqual(raised);
      expect(ringState(host)).toBe('open');
      expect(clock.waiting.size).toBe(0);
    });

    test('after release, the chain falls the same way with or without a passing mouse', () => {
      const clock = handClock();
      const fall = (hover: boolean) => {
        const scene = open({ reducedMotion: false, initialStep: PULL_STEP });
        clock.run(300);
        const ball = ballOf(host);
        const [x, y] = ballAt(host);
        point(ball, 'pointerdown', [x, y]);
        point(ball, 'pointermove', [x, y - 100]);
        clock.run(160);
        point(ball, 'pointerup', [x, y - 100]);
        const path = [];
        for (let frame = 0; frame < 10; frame += 1) {
          if (hover) point(ball, 'pointermove', [x + frame * 30, y - 250]);
          clock.run(80);
          path.push(ballAt(host));
        }
        scene.dispose();
        return path;
      };
      const alone = fall(false);
      expect(alone[0]).not.toEqual(alone[9]);
      expect(fall(true)).toEqual(alone);
    });

    test('a late move cannot pull the ball back into the next step', () => {
      const clock = handClock();
      const sheet = paperSurfaces();
      const next = (held: boolean) => {
        const scene = open({ reducedMotion: false, initialStep: PULL_STEP });
        const ball = ballOf(host);
        if (held) {
          point(ball, 'pointerdown', ballAt(host));
          point(ball, 'pointermove', [200, 300]);
        }
        clock.run(250);
        scene.setStep(PULL_STEP + 1);
        if (held) point(ball, 'pointermove', [100, 600]);
        sheet.beads.length = 0;
        scene.setReducedMotion(true);
        if (held) point(ball, 'pointerup');
        expect(ball.hidden).toBe(true);
        expect(ringState(host)).toBe('closed');
        expect(rootOf(host).classList.contains('is-pulling')).toBe(false);
        expect(wordsOf(host)).toContain(WORDS[PULL_STEP + 1].wide[0]);
        const picture = { words: wordsOf(host), beads: [...sheet.beads] };
        scene.dispose();
        return picture;
      };
      expect(next(true)).toEqual(next(false));
    });

    test('ignores a mouse returning without a button after the ball was released outside', () => {
      open({ reducedMotion: true, initialStep: PULL_STEP });
      const ball = ballOf(host);
      press(ball, 'End');
      const at = ballAt(host);
      point(ball, 'pointerdown', at);
      point(ball, 'pointermove', [at[0] + 2, at[1] + 1]);
      const move = new MouseEvent('pointermove', { clientX: 20, clientY: 500, buttons: 0 });
      ball.dispatchEvent(Object.assign(move, { pointerId: 1, pointerType: 'mouse' }));
      expect(host.querySelector('.is-pulling')).toBeNull();
      expect(ringState(host)).toBe('closed');
      expect(ballAt(host)).toEqual(at);
    });

    test('needs no movement: with reduced motion the chain hangs open too, closes and opens at once', () => {
      const clock = handClock();
      const handle = open({ reducedMotion: true, initialStep: PULL_STEP });
      const ball = ballOf(host);
      const raised = () => Number(ball.getAttribute('aria-valuenow'));
      expect(ringState(host)).toBe('open');
      expect(wordsOf(host)).toContain('rotundum, the lowest point');
      expect(ballAt(host)[1]).toBeGreaterThan(0.6 * 645);
      /* the same after the step before */
      handle.setStep(PULL_STEP - 1);
      handle.setStep(PULL_STEP);
      expect(ringState(host)).toBe('open');
      const start = raised();
      press(ball, 'ArrowUp');
      expect(raised()).toBeGreaterThan(start);
      press(ball, 'Home');
      expect(raised()).toBe(0);
      press(ball, 'End');
      expect(ringState(host)).toBe('closed');
      press(ball, 'ArrowDown');
      expect(ringState(host)).toBe('open');
      const half = raised();
      press(ball, 'ArrowDown');
      expect(raised()).toBeLessThan(half);
      const low = ballAt(host);
      point(ball, 'pointerdown', low);
      point(ball, 'pointermove', PEAK(868, 645));
      expect(ringState(host)).toBe('closed');
      point(ball, 'pointerup', PEAK(868, 645));
      const top = ballAt(host);
      point(ball, 'pointerdown', top);
      point(ball, 'pointermove', [top[0] - 200, top[1] + 240]);
      expect(ringState(host)).toBe('open');
      point(ball, 'pointerup', [top[0] - 200, top[1] + 240]);
      expect(lineText(host)).toContain('Let go too early.');
      expect(Number(ball.getAttribute('aria-valuenow'))).toBe(0);
      expect(clock.waiting.size).toBe(0);
    });
  });

  describe('movement', () => {
    test('prepares the shadow figures before the joint travels straight up on a phone', () => {
      setPictureSize(390, 319);
      const clock = handClock();
      const sheet = paperSurfaces();
      const handle = open({ reducedMotion: false });
      const first = sheet.figures;
      for (let i = 0; i < 12; i += 1) {
        const count = sheet.figures;
        clock.run(16);
        expect(sheet.figures - count).toBeLessThanOrEqual(1);
      }
      expect(sheet.figures - first).toBeGreaterThanOrEqual(2 * FAMILY.length);
      clock.run(1800);
      const ready = sheet.figures;
      const [family, shadow] = looksOf(frameOf(390, 319));
      let y = chainOf(family)[1][1];
      handle.setStep(1);
      for (let i = 0; i < 78; i += 1) {
        sheet.beads.length = 0;
        clock.run(16);
        const joint = sheet.beads.find(([, py]) => py > 0.4 * 319);
        if (!joint && i > 75) continue;
        expect(joint?.[0]).toBeCloseTo(195);
        expect(joint?.[1]).toBeLessThanOrEqual(y + 0.001);
        expect(y - joint![1]).toBeLessThan(4);
        y = joint![1];
      }
      expect(y).toBeCloseTo(chainOf(shadow)[1][1]);
      expect(sheet.figures).toBe(ready);
    });

    test('lights the four ages one after the other', () => {
      const clock = handClock();
      open({ reducedMotion: false, initialStep: PULL_STEP }).setStep(4);
      const lit: string[] = [];
      const told = new Map<string, string>();
      expect(host.querySelector('.crystals__line')?.getAttribute('aria-live')).toBe('off');
      for (let moment = 0; moment < 220; moment += 1) {
        clock.run(100);
        const bright = AGES.filter(({ key }) => host.querySelector(`[data-label="${key}"]`)?.getAttribute('fill') === INK).map(({ key }) => key);
        expect(bright.length).toBeLessThanOrEqual(1);
        if (bright.length && lit[lit.length - 1] !== bright[0]) lit.push(bright[0]);
        if (bright.length) told.set(bright[0], lineText(host));
        else expect(lineText(host).length).toBeLessThan(120);
      }
      expect(lit.slice(0, 5)).toEqual([...AGES.map(({ key }) => key), AGES[0].key]);
      /* the line under the picture says what the lit age stands for, and fits two lines on a phone */
      const names = ['Gnostics and early Christians.', 'Eleventh century.', 'Alchemists.', 'Materialism.'];
      AGES.forEach(({ key }, index) => {
        expect(told.get(key)?.startsWith(names[index]), told.get(key)).toBe(true);
        expect(told.get(key)?.length ?? 0).toBeLessThan(88);
      });
    });

    test('makes the wholeness conscious after the rounds of the light, not before', () => {
      const clock = handClock();
      open({ reducedMotion: false, initialStep: 4 }).setStep(5);
      clock.run(1500);
      const told = new Set<string>([lineText(host)]);
      expect(wordsOf(host)).toContain('unconscious wholeness');
      let long = 0;
      while (wordsOf(host).includes('unconscious') && long < 60_000) {
        clock.run(200);
        long += 200;
        told.add(lineText(host));
      }
      expect(long).toBeLessThan(30_000);
      expect(told.size).toBe(ROUNDS + 1);
      expect(wordsOf(host)).toContain('conscious wholeness');
      expect(lineText(host)).toContain('Conscious wholeness.');
      clock.run(8000);
      expect(lineText(host)).toContain('Conscious wholeness.');
    });

    test('changes from step to step in about a second, without mixing the words of two steps', () => {
      const sheet = paperSurfaces();
      const clock = handClock();
      const handle = open({ reducedMotion: false });
      clock.run(2000);
      const problems = new Set<string>();
      for (const step of [1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 5, 0, 3]) {
        handle.setStep(step);
        for (let moment = 0; moment < 84; moment += 1) {
          clock.run(16);
          const layers = new Set(
            Array.from(host.querySelectorAll('svg text'))
              .filter(isShown)
              .map((label) => label.parentElement?.getAttribute('data-layer') ?? ''),
          );
          /* the pull layer belongs to the open chain, the caption to the last ring */
          for (const [part, whole] of [['pull', 'open'], ['caption', 'round']]) if (layers.has(whole)) layers.delete(part);
          if (layers.size > 1) problems.add(`to step ${step + 1}: ${[...layers].join(' and ')}`);
        }
        const moved = wordsOf(host);
        const view = step === PULL_STEP && ringState(host) === 'open' ? ['Anthropos, the highest point', 'rotundum,'] : WORDS[step].wide;
        if (step !== 4) for (const word of view) expect(moved, `step ${step + 1}`).toContain(word);
        expect(rootOf(host).getAttribute('data-step')).toBe(String(step + 1));
      }
      expect([...problems]).toEqual([]);
      expect(sheet.faults).toEqual([]);
      expect(sheet.inks.has('rgb(218,181,62)') || sheet.inks.has(GOLD)).toBe(true);
    });

    test('brings every figure back to its name after the crystals have turned in the ring', () => {
      for (const reducedMotion of [false, true]) {
        const sheet = paperSurfaces();
        const clock = handClock();
        const handle = open({ reducedMotion: false, initialStep: 4 });
        clock.run(9000);
        handle.setReducedMotion(reducedMotion);
        const { frame, looks } = { frame: frameOf(868, 645), looks: looksOf(frameOf(868, 645)) };
        for (const step of [1, 0, 2]) {
          handle.setStep(4);
          clock.run(3000);
          sheet.places.length = 0;
          handle.setStep(step);
          clock.run(1500);
          if (!reducedMotion) sheet.places.length = 0;
          clock.run(48);
          const look = looks[step];
          const solids = solidsOf(frame, look, chainOf(look), [0, 1, 2, 3].map(() => look.yaw));
          FAMILY.forEach((member, index) => {
            const [x, y] = postOf(solids[0], index, look.reach, look.g2).stand.at;
            const near = Math.min(...sheet.places.map(([px, py]) => Math.hypot(px - x, py - y)));
            /* the crystal sways, and with it whoever stands on its arms */
            expect(near, `${member}, step ${step + 1}, ${reducedMotion ? 'without' : 'with'} motion`).toBeLessThan(reducedMotion ? 2 : 24);
          });
        }
        handle.dispose();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
      }
    });

    test('stands still and finished at once with reduced motion', () => {
      const clock = handClock();
      const handle = open({ reducedMotion: true });
      for (let step = 0; step < STEP_COUNT; step += 1) {
        handle.setStep(step);
        expect(clock.waiting.size).toBe(0);
        for (const label of Array.from(host.querySelectorAll('svg text')).filter(isShown)) expect(Number(label.getAttribute('opacity') ?? 1)).toBe(1);
        if (step === PULL_STEP) press(ballOf(host), 'End');
        for (const word of WORDS[step].wide) expect(wordsOf(host)).toContain(word);
      }
      handle.setReducedMotion(false);
      expect(clock.waiting.size).toBe(1);
      handle.setStep(1);
      clock.run(200);
      handle.setReducedMotion(true);
      expect(wordsOf(host)).toContain('the Ethiopian woman');
      clock.run(100);
      expect(clock.waiting.size).toBe(0);
    });
  });

  describe('drawing', () => {
    test('numbers the four ages in gold and points clockwise between them with the first age lit at rest', () => {
      for (const [w, h] of [[868, 645], [390, 319], [344, 287]] as const) {
        setPictureSize(w, h);
        const handle = open({ initialStep: 4 });
        const [cx, cy] = frameOf(w, h).middle;
        AGES.forEach(({ key }, i) => {
          const name = host.querySelector(`[data-label="${key}"]`);
          const number = name?.querySelector('tspan');
          expect(number?.textContent).toBe(String(i + 1));
          expect(number?.getAttribute('fill')).toBe(GOLD);
          expect(name?.getAttribute('fill') === INK).toBe(i === 0);
          expect(Number(name?.getAttribute('x')) > cx).toBe(i < 2);
          expect(Number(name?.getAttribute('y')) > cy).toBe(i === 1 || i === 2);
        });
        const arrows = pathPoints(host, '[data-layer="lines"] path');
        const arcs = arrows.filter(({ points }) => points.length > 3);
        expect(arcs).toHaveLength(3);
        expect(arrows.filter(({ points }) => points.length === 3)).toHaveLength(3);
        for (const { points } of arcs) {
          const [ax, ay] = points[0];
          const [bx, by] = points[points.length - 1];
          expect((ax - cx) * (by - cy) - (ay - cy) * (bx - cx)).toBeGreaterThan(0);
        }
        handle.dispose();
      }
    });

    test('reserves the gold in the four figures for the gridded ball at eye level', () => {
      for (const [w, h] of PICTURE_SIZES) {
        const art = new Art(frameOf(w, h));
        for (const i of [0, 1, 2]) expect(art.age(i).plate.cuts.some(({ ink }) => ink === 'accent')).toBe(false);
        const { plate, size } = art.age(3);
        const grid = plate.cuts.filter(({ ink }) => ink === 'accent');
        expect(grid.length).toBeGreaterThanOrEqual(5);
        const rim = grid[grid.length - 1].data;
        const ys = Array.from(rim).filter((_, i) => i % 3 === 1);
        expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeLessThan(-0.9 * size);
      }
    });

    test('keeps stands under people only, with the rock clear of its corner', () => {
      const sheet = paperSurfaces();
      const frame = frameOf(868, 645);
      const look = looksOf(frame)[2];
      const solids = solidsOf(frame, look, chainOf(look), FAMILY.map(() => look.yaw));
      open({ initialStep: 2 });
      solids.forEach((solid, level) => {
        FAMILY.forEach((_, i) => {
          const [x, y] = postOf(solid, i, look.reach, look.g2).stand.at;
          const stamps = sheet.places.filter(([px, py]) => Math.hypot(px - x, py - y) < 0.01);
          expect(stamps).toHaveLength(level === 2 ? 0 : 1);
          if (i === 0 && level === 3) expect(x - cornerOf(solid, i).at[0]).toBeGreaterThan(look.thingSize);
        });
      });
    });

    test('draws three distinct spatial axes from one origin and a separate arrow of time', () => {
      for (const [w, h] of PICTURE_SIZES) {
        const art = new Art(frameOf(w, h));
        const { plate, size } = art.axes;
        const shafts = plate.cuts.filter(({ data }) => Math.hypot(data[3] - data[0], data[4] - data[1]) > size * 0.75);
        expect(plate.cuts.every(({ ink }) => ink === 'line')).toBe(true);
        const axes = shafts.filter(({ data }) => data[0] === 0);
        expect(axes).toHaveLength(3);
        for (const [i, { data: a }] of axes.entries()) {
          expect(Math.hypot(a[0], a[1])).toBe(0);
          for (const { data: b } of axes.slice(i + 1)) expect(Math.abs(a[3] * b[4] - a[4] * b[3])).toBeGreaterThan(0.5 * size * size);
        }
        const time = shafts.filter(({ data }) => data[0] !== 0);
        expect(time).toHaveLength(1);
        expect(time[0].data[0]).toBeGreaterThan(size);
      }
    });

    test('cuts every plate from real numbers, at the size of a desk and of a phone', () => {
      for (const [width, height] of [[868, 645], [390, 319], [320, 255]] as const) {
        const art = new Art(frameOf(width, height));
        const looks = looksOf(art.frame);
        const plates: Record<string, Plate> = { god: art.god.plate, man: art.man.plate, board: art.board.plate, ground: art.ground, ball: art.ball.plate, axes: art.axes.plate, self: art.self.plate };
        for (const look of looks.slice(0, 3)) for (const member of FAMILY) plates[`${member} ${Math.round(look.peopleSize)}`] = art.member(member, look.peopleSize);
        for (const look of looks.slice(1, 3)) Object.entries(art.coil(look.coilSize)).forEach(([side, plate]) => (plates[`coil ${side} ${Math.round(look.coilSize)}`] = plate));
        for (let index = 0; index < 4; index += 1) {
          plates[`age ${index + 1}`] = art.age(index).plate;
          plates[`element ${index + 1}`] = art.thing(index, looks[2].thingSize);
          plates[`round ${index + 1}`] = art.dawn(index + 1);
        }
        for (const look of [looks[3], looks[4]]) {
          const ring = art.ring(look.ringSize);
          plates[`snake ${Math.round(look.ringSize)}`] = ring.body;
          plates[`head ${Math.round(look.ringSize)}`] = ring.head;
        }
        for (const [name, plate] of Object.entries(plates)) {
          expect(plate.cuts.length, name).toBeGreaterThan(1);
          expect(plate.cuts.every(({ data }) => data.length > 0 && data.every(Number.isFinite)), `${name} at ${width} px`).toBe(true);
        }
      }
      expect(new Set(GROUPS).size).toBe(GROUPS.length);
    });

    test('keeps the closed ring and its snake inside the frame at every size', () => {
      for (const [width, height] of PICTURE_SIZES) {
        const art = new Art(frameOf(width, height));
        for (const look of looksOf(art.frame).slice(3)) {
          const { points } = ringOf(art, look);
          for (const [x, y] of points) {
            expect(x).toBeGreaterThan(0);
            expect(x).toBeLessThan(width);
            expect(y).toBeGreaterThan(0);
            expect(y).toBeLessThan(height);
          }
          const chain = chainOf(look);
          expect(Math.hypot(chain[4][0] - chain[0][0], chain[4][1] - chain[0][1])).toBeLessThan(0.01);
        }
      }
    });

    test('explains its sources in the notes, and uses ivory for all but one name of the ring', () => {
      expect(notes.length).toBeGreaterThan(1);
      for (const note of notes) {
        expect(note.label.length).toBeGreaterThan(2);
        expect(note.text.length).toBeGreaterThan(40);
      }
      for (const [width, height] of [[868, 645], [390, 319]] as const) {
        setPictureSize(width, height);
        const handle = open({ initialStep: 5 });
        const gold = Array.from(host.querySelectorAll('[data-layer="round"] text')).filter((label) => label.getAttribute('fill') !== INK);
        expect(gold.map((label) => label.textContent)).toEqual(['A: Anthropos']);
        handle.dispose();
      }
    });
  });

  describe('end', () => {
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
      const handle = open({ reducedMotion: false, initialStep: PULL_STEP });
      const ball = ballOf(host);
      const canvases = Array.from(host.querySelectorAll('canvas'));
      clock.run(100);
      point(ball, 'pointerdown', ballAt(host));
      clock.run(100);
      expect(clock.waiting.size).toBe(1);
      handle.dispose();
      expect(host.childNodes).toHaveLength(0);
      expect(clock.waiting.size).toBe(0);
      expect(watchers).toHaveLength(2);
      for (const { disconnect } of watchers) expect(disconnect).toHaveBeenCalledTimes(1);
      expect(added.mock.calls.length).toBeGreaterThan(0);
      expect(removed.mock.calls.map(([type]) => type).sort()).toEqual(added.mock.calls.map(([type]) => type).sort());
      expect(canvases).toHaveLength(2);
      for (const canvas of canvases) expect(canvas.width * canvas.height).toBe(0);
      /* late calls and late events do nothing */
      handle.setStep(2);
      handle.setReducedMotion(false);
      handle.dispose();
      press(ball, 'ArrowUp');
      point(ball, 'pointermove', [10, 10]);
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

    test('keeps its state when the size of the picture changes', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      const clock = handClock();
      open({ reducedMotion: false, initialStep: PULL_STEP });
      clock.run(100);
      press(ballOf(host), 'End');
      clock.run(4000);
      expect(ringState(host)).toBe('closed');
      setPictureSize(820, 554);
      window.dispatchEvent(new Event('resize'));
      expect(ringState(host)).toBe('closed');
      expect(wordsOf(host)).toContain('Anthropos and rotundum');
      expect(labelFaults(host, 820, 554, 'after a change of size')).toEqual([]);
    });
  });
});

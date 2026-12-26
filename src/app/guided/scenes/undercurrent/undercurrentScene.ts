import './undercurrent.css';

import { BLACK, GOLD, GRAY, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, followPointer } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import {
  Art,
  BREAK_YEAR,
  COURSES,
  FIRST_YEAR,
  LAMP_STEP,
  LAST_YEAR,
  STEP_COUNT,
  TIME_MARKS,
  centuryOf,
  grownOf,
  holeOf,
  looksOf,
  nameOfCentury,
  openingOf,
  placeOfYear,
  rungsOf,
  tiltOf,
  vesselOf,
  windowOf,
  yearOfPlace,
} from './compose';
import type { Look } from './compose';
import { clamp, curve, lerp, mixPt, smooth } from './engrave';
import type { Body, Palette, Plate, Pt } from './engrave';
import { labelsOf } from './labels';
import { HILL, RIVER, frameOf, hingeOf, tilted } from './land';
import type { Frame } from './land';
import { EYELETS, EYELET_X, HEADS, LAMP, eyeletSide } from './people';
import { drawRiver, drawStrip, drawWater, strip } from './things';

const OPENING_MS = 1500;

const READOUTS: readonly (readonly [string, string])[] = [
  ['The undercurrent.', 'From the Gnostic systems through alchemy to natural science.'],
  ['', ''],
  ['A stone is missing.', 'Nature has no place in the Creed. The stone lies in the river of alchemy.'],
  ['The way is broken.', 'The pictures are still there. The rungs that led to them are gone.'],
  ['Two halves, one ribbon.', 'A symbol belongs to both sides and draws them together.'],
  ['The way is open again.', 'Fish, stone and self lie where the rungs were lost.'],
];

/** What the visitor sees while the lamp goes through the centuries. */
export function wordsOfYear(year: number): string {
  if (year <= 400) return 'Gnostic teachers seek one view of everything. Roots join church and river.';
  if (year <= 1500) return 'Alchemy works below the Church. Roots join church and river.';
  if (year <= BREAK_YEAR) return 'Modern science grows out of alchemy. The roots still hold.';
  if (year <= 1800) return 'The ground splits. One root after the other tears.';
  return 'The gap widens. Faith lacks experience, science overlooks the soul.';
}

const SUMMARIES: readonly string[] = [
  'A cut through a landscape, from antiquity on the left to today on the right. Thick roots branch from the church foundations down to a gold river, the undercurrent. It springs from a rock with Gnostic signs, runs through the vaulted workshop of an alchemist and comes out beside an observatory with a telescope, natural science.',
  'A hooded figure carries a gold lantern along a time line from the second to the twentieth century. Up to the eighteenth century roots join the church to the river below. Then the ground splits and the roots tear. The church tilts up, for faith that knows only the inside, and the observatory stays below by the gray river, for science that knows only the outside.',
  'The church stands on a thin Christian layer of 500 to 1,900 years. Under it lies the much longer pagan past, a very thick dark layer with old gods and graves. In the church wall a stone is missing: nature, which has no place in the Creed. A dashed line leads down to it, a gold stone in the river of alchemy.',
  'In a high window of the church stands Christ, and a ladder leads up to him, the way from doctrine to inner experience. Its middle rungs are broken away. A person of today stands at its foot, holds the rail and looks up.',
  'The person stands large in the picture, split into two halves. The conscious half is dressed and has an open eye. The unconscious half is filled with dark water in which a fish swims, and its eye is closed. A woven gold ribbon, the symbol, laces the two together. It runs from the book in the church window to the glass flask of the alchemists.',
  'Dark water, the unconscious, has risen to the foot of the ladder. A gold fish rises first and lies lowest in the gap. The alchemists’ stone rises above it, then the self, a human figure in a circle, takes the highest place. The way from the person of today to Christ in the window is open again.',
];

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Time',
    text: 'The lantern goes from the second to the twentieth century. The time after 1700 has more room on the time line than the time before, so that the break can be seen.',
  },
  {
    label: 'Signs on the rock',
    text: 'The seven circles follow the ancient reports that Gnostic teachers counted seven heavens. The letters are the divine name Iao, which stands on many late ancient amulets.',
  },
  {
    label: 'Old things in the ground',
    text: 'The stone tomb, the god with antlers, the sun wheel, the marble goddess and the painted bull stand for the long time before Christianity. Jung names none of them in this chapter.',
  },
];

type Rgb = readonly [number, number, number];
const TONES: readonly { line: Rgb; shade: Rgb }[] = [
  { line: [138, 133, 123], shade: [102, 98, 90] },
  { line: [244, 240, 232], shade: [190, 184, 171] },
  { line: [218, 181, 62], shade: [164, 135, 45] },
];

function palette(tone: number): Palette {
  const level = clamp(tone, 0, 2);
  const index = Math.min(1, Math.floor(level));
  const mix = (part: 'line' | 'shade'): string => {
    const a = TONES[index][part];
    const b = TONES[index + 1][part];
    return `rgb(${a.map((value, spot) => Math.round(lerp(value, b[spot], level - index))).join(',')})`;
  };
  return { line: mix('line'), shade: mix('shade'), accent: level < 0.5 ? mix('line') : GOLD, cover: BLACK };
}

/** A plate printed on a small canvas of its own, so that it can move without being drawn anew. */
class Print {
  private readonly sheets = new Map<number, HTMLCanvasElement | null>();
  private readonly box: readonly [number, number, number, number];

  constructor(readonly plate: Plate, private readonly pixels: number) {
    const [x0, y0, x1, y1] = plate.bounds();
    this.box = [Math.floor(x0) - 3, Math.floor(y0) - 3, Math.ceil(x1) + 3, Math.ceil(y1) + 3];
  }

  sheet(tone: number): HTMLCanvasElement | null {
    const kept = this.sheets.get(tone);
    if (kept !== undefined) return kept;
    const [x0, y0, x1, y1] = this.box;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((x1 - x0) * this.pixels);
    canvas.height = Math.ceil((y1 - y0) * this.pixels);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(this.pixels, 0, 0, this.pixels, -x0 * this.pixels, -y0 * this.pixels);
      this.plate.draw(ctx, palette(tone));
    }
    this.sheets.set(tone, ctx ? canvas : null);
    return ctx ? canvas : null;
  }

  draw(ctx: CanvasRenderingContext2D, tone: number): void {
    const [x0, y0, x1, y1] = this.box;
    const low = Math.floor(tone);
    const alpha = ctx.globalAlpha;
    for (const [level, share] of [[low, 1], [low + 1, tone - low]] as const) {
      if (share <= 0.01) continue;
      const sheet = this.sheet(level);
      ctx.globalAlpha = alpha * share;
      if (sheet) ctx.drawImage(sheet, x0, y0, x1 - x0, y1 - y0);
    }
    ctx.globalAlpha = alpha;
  }

  free(): void {
    for (const sheet of this.sheets.values()) if (sheet) sheet.width = 0;
    this.sheets.clear();
  }
}

const createUndercurrentScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let frame: Frame = frameOf(640, 460);
  let art = new Art(frame);
  let looks = looksOf(frame);
  let look: Look = { ...looks[step] };
  let tween: { from: Look; to: Look; start: number; long: number; parts: (typeof COURSES)[number]['parts'] } | null = null;
  let labelShare = 1;
  let leaving = { step: -1, from: 0, share: 0 };
  /** The year to which the lamp is being carried. */
  let goal = LAST_YEAR;
  /** The lamp was put down: the resting picture must be cut fresh once. */
  let stale = false;
  let prints = new Map<Plate, Print>();

  let raf = 0;
  let last = 0;
  let seconds = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'undercurrent';
  const picture = document.createElement('div');
  picture.className = 'undercurrent__picture';
  const canvases = ['back', 'front', 'flow'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'undercurrent__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-canvas', name);
    picture.appendChild(canvas);
    return canvas;
  });
  const path = document.createElement('div');
  path.className = 'undercurrent__path';
  const range = document.createElement('input');
  range.type = 'range';
  range.className = 'undercurrent__range';
  range.min = String(FIRST_YEAR);
  range.max = String(LAST_YEAR);
  range.step = '50';
  range.setAttribute('aria-label', 'Carry the lantern through the centuries');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'undercurrent__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.append(path, range, svg);
  const lampLayer = new Layer(svg, 'lamp');
  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const line = document.createElement('p');
  line.className = 'undercurrent__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the lamp and the sentence still work. */
  const contexts = canvases.map((canvas) => (typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d')));

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    art = new Art(frame);
    looks = looksOf(frame);
    for (const print of prints.values()) print.free();
    prints = new Map();
    printed.fill(false);
    prepare();
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    for (const canvas of canvases) {
      canvas.width = Math.round(width * pixels);
      canvas.height = Math.round(height * pixels);
    }
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    stepLayers.forEach((_, index) => index !== LAMP_STEP && drawLabels(index, looks[index]));
  }

  const labelSize = (): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);

  /* ---------- painting ---------- */

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  const printOf = (plate: Plate): Print => {
    let print = prints.get(plate);
    if (!print) {
      print = new Print(plate, Math.min(2, pixels));
      prints.set(plate, print);
    }
    return print;
  };

  /** The two views, the steps in which each may be needed next, and the tones in which its plates move. */
  const views: readonly { first: number; last: number; plates: readonly (readonly [() => Plate, readonly number[]])[] }[] = [
    { first: 0, last: 3, plates: [[() => art.hill, [0, 1]], [() => art.ground, [0, 1]], [() => art.rooms, [0, 1]], [() => art.observatory, [0, 1]], [() => art.tools, [0, 1]], [() => art.sky, [0]], [() => art.bearer, [1]], [() => art.recess, [0, 1]], [() => art.relics, [0, 1]]] },
    { first: 2, last: STEP_COUNT - 1, plates: [[() => art.wall.front, [0, 1]], [() => art.wall.back, [0]], [() => art.wall.book, [1]], [() => art.wall.ground, [0, 1]], [() => art.ladder.plate, [0, 1]], [() => art.ladder.stumps, [0, 1]], [() => art.vessel, [2]], [() => art.person, [1]], [() => art.inner, [0, 1]], [() => art.outer, [1]], [() => art.sleeper, [0, 1]], [() => art.fish, [2]], [() => art.stone, [2]], [() => art.whole, [2]]] },
  ];
  const printed = views.map(() => false);
  let waiting: (() => void)[] = [];

  /** While the picture rests, the prints for the next changes are made one by one, so that no change has to wait. The others are given back. */
  function prepare(): void {
    waiting = [];
    views.forEach(({ first, last: end, plates }, index) => {
      if (step >= first && step <= end) {
        printed[index] = true;
        for (const [plate, tones] of plates) for (const tone of tones) waiting.push(() => printOf(plate()).sheet(tone));
      } else if (printed[index]) {
        printed[index] = false;
        for (const [plate] of plates) {
          prints.get(plate())?.free();
          prints.delete(plate());
        }
      }
    });
  }
  const warm = (): void => waiting.shift()?.();

  /** Lays a plate down: cut fresh when the picture stands, from its print while it moves. */
  function put(ctx: CanvasRenderingContext2D, plate: Plate, tone: number, alpha = 1, x = 0, y = 0, scale = 1, turn = 0): void {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    if (x || y) ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    if (scale !== 1) ctx.scale(scale, scale);
    if (moving()) printOf(plate).draw(ctx, clamp(tone, 0, 2));
    else plate.draw(ctx, palette(tone));
    ctx.restore();
  }

  const moving = (): boolean => Boolean(tween) || !!hand.held || away() > 0 || (step === 4 && !reducedMotion);
  /** How far, in pixels, the lamp still is from the place to which it is being carried. */
  const away = (): number => (step === LAMP_STEP && !tween ? Math.abs(placeOfYear(goal) - placeOfYear(look.year)) * frame.width : 0);
  /** On the way from one year to another the lamp moves evenly over the ground, not over the years. */
  const between = (from: number, to: number, t: number): number => (t >= 1 ? to : yearOfPlace(lerp(placeOfYear(from), placeOfYear(to), t)));

  const farView = (ctx: CanvasRenderingContext2D): void => {
    if (look.lamp) ctx.scale(1, art.landscapeScale(look.lamp));
    ctx.translate(look.shiftX, look.shiftY);
    ctx.scale(look.zoom, look.zoom);
  };

  /** The near view shrinks into the window of the far church, so that one grows out of the other. */
  const nearView = (ctx: CanvasRenderingContext2D): void => {
    const full = looks[STEP_COUNT - 1];
    const [wx, wy] = windowOf(frame);
    const scale = look.zoom / full.zoom;
    ctx.translate(wx * look.zoom + look.shiftX, wy * look.zoom + look.shiftY);
    ctx.scale(scale, scale);
    ctx.translate(-(wx * full.zoom + full.shiftX), -(wy * full.zoom + full.shiftY));
  };

  const farShare = (): number => look.far * (1 - smooth(0.4, 0.85, look.near));

  function paintBack(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const share = farShare();
    if (share <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = share;
    farView(ctx);
    put(ctx, art.sky, 0, 0.8);
    put(ctx, art.ground, 0.12);
    put(ctx, art.relics, 0.42, look.relics);
    put(ctx, art.rooms, look.rooms);
    put(ctx, art.observatory, Math.max(look.rooms, 1 - look.tools));
    put(ctx, art.tools, look.rooms, look.tools);
    ctx.restore();
  }

  function paintFront(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const share = farShare();
    if (share > 0.01) {
      ctx.save();
      ctx.globalAlpha = share;
      farView(ctx);
      const turn = tiltOf(look);
      const [hx, hy] = hingeOf(frame);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-turn);
      ctx.translate(-hx, -hy);
      put(ctx, art.hill, look.hill);
      if (look.hole > 0.01) put(ctx, art.recess, 0.34, look.hole, ...holeOf(frame));
      ctx.restore();
      if (look.roots > 0.01) paintRoots(ctx, turn);
      ctx.restore();
    }
    const close = smooth(0.35, 0.78, look.near);
    if (close > 0.01) {
      ctx.save();
      ctx.globalAlpha = close;
      nearView(ctx);
      paintNear(ctx);
      ctx.restore();
    }
  }

  const stroke = (ctx: CanvasRenderingContext2D, points: readonly Pt[]): void => {
    ctx.beginPath();
    points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };

  /** Roots hold church and river together. Where the ground opens too far they tear. */
  function paintRoots(ctx: CanvasRenderingContext2D, turn: number): void {
    const { weight, k, width } = frame;
    const here = placeOfYear(look.year) * width;
    const [hx, hy] = hingeOf(frame);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, look.roots * 1.6);
    ctx.lineCap = 'round';
    for (const root of art.roots) {
      const b = root.cut;
      const a = tilted(frame, b, turn);
      const open = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const holds = open < root.hold;
      const lit = holds ? look.lamp * smooth(0.17 * width, 0.05 * width, Math.abs(root.foot[0] - here)) : 0;
      const colors = palette(lerp(look.roots > 0.9 ? 0.72 : 0.35, 2, lit));
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-turn);
      ctx.translate(-hx, -hy);
      // Let the flared ends meet the underside of the foundation along a clean edge.
      ctx.beginPath();
      ctx.rect(0, HILL * frame.height + weight, width, frame.height);
      ctx.clip();
      root.above.draw(ctx, colors);
      ctx.restore();
      root.below.draw(ctx, colors);
      if (!turn) continue;
      if (holds) {
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = root.thick;
        stroke(ctx, [a, b]);
        ctx.strokeStyle = BLACK;
        ctx.lineWidth = Math.max(0.5, root.thick - 2.5 * weight);
        stroke(ctx, [a, b]);
      } else {
        /* Splinters curl away from each of the two torn faces. */
        ctx.strokeStyle = colors.line;
        for (const [end, way] of [[a, 1], [b, -1]] as const) {
          for (const lean of [-0.65, -0.12, 0.7]) {
            const long = Math.min(open * 0.36, (way > 0 ? 14 : 10) * k) * (1 - Math.abs(lean) * 0.45);
            const x = end[0] + lean * root.thick * 0.55;
            ctx.lineWidth = weight * (lean < 0 ? 1.45 : 1);
            stroke(ctx, curve([[x, end[1] - way * k], [x + lean * long * 0.26, end[1] + way * long * 0.62], [x + lean * long, end[1] + way * long]], false, 4));
          }
        }
      }
    }
    ctx.restore();
  }

  function paintNear(ctx: CanvasRenderingContext2D): void {
    const { back, front, ground } = art.wall;
    const quiet = lerp(0.34, 1, look.wall);
    put(ctx, back, 0, quiet);
    put(ctx, front, look.wall, quiet);
    put(ctx, ground, 0.1 + 0.3 * look.wall, quiet);
    put(ctx, art.ladder.plate, look.wall, quiet);
    put(ctx, art.ladder.stumps, look.wall, quiet * (1 - smooth(0, 0.8, look.fish)));
    if (look.way > 0.01) {
      /* gold runs up the rails from the person to the window */
      const { axis, rail, ground: foot, sill, n } = art.near;
      const top = lerp(foot, sill - 24 * n, ease(clamp(look.way)));
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = frame.weight * 2;
      for (const side of [-1, 1]) stroke(ctx, [[axis + side * rail, foot], [axis + side * rail, top]]);
      ctx.restore();
    }
    if (look.fish > 0.01) paintRungs(ctx);
    const [px, py] = art.personAt;
    put(ctx, art.person, 1, look.person, px, py);
    if (look.grown > 0.01) paintGrown(ctx);
  }

  /** Fish, stone and circle rise from the water, one after the other, and take the places of the lost rungs. */
  function paintRungs(ctx: CanvasRenderingContext2D): void {
    const { axis, n } = art.near;
    const slots = rungsOf(art.ladder.gap);
    const low = frame.height + 60 * n;
    const along = (from: Pt, by: Pt, to: Pt, t: number): Pt => mixPt(mixPt(from, by, t), mixPt(by, to, t), t);
    const swim = ease(clamp(look.fish));
    const [fx, fy] = along([axis + 40 * n, low], [axis - 250 * n, lerp(slots.fish, low, 0.35)], [art.fishCentre, slots.fish], swim);
    const turn = 1.35 * (1 - smooth(0.45, 1, swim));
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(turn);
    put(ctx, art.fish, 2, 1, -art.fishSize / 2, 0);
    ctx.restore();
    for (const [plate, share, y, side] of [[art.stone, look.stone, slots.stone, 1], [art.whole, look.whole, slots.whole, -1]] as const) {
      if (share <= 0.01) continue;
      const t = ease(clamp(share));
      const [x, spot] = along([axis + side * 60 * n, low], [axis + side * 120 * n, y + 60 * n], [axis, y], t);
      put(ctx, plate, 2, 1, x, spot, 1, side * 0.9 * (1 - t));
    }
  }

  /* ---------- the large person ---------- */

  function paintGrown(ctx: CanvasRenderingContext2D): void {
    const grown = grownOf(frame);
    const t = ease(clamp(look.grown));
    const [px, py] = art.personAt;
    const scale = lerp(art.personSize / grown.size, 1, t);
    const x = lerp(px, grown.x, t);
    const y = lerp(py, grown.y, t);
    const s = (grown.size / HEADS) * scale;
    const tied = smooth(0.35, 1, look.band);
    const breath = reducedMotion ? 0 : 0.035 * Math.sin(seconds * 1.1) * look.band;
    const gap = look.apart * (lerp(1.05, 0.26, tied) + breath) * s;
    const lean = 0.035 * look.apart * (1 - tied);
    const alpha = smooth(0.02, 0.4, look.grown);
    const strips = bandOf(x, y, s, gap, lean);
    const lengths = strips.map((body) => body.length);
    const total = lengths.reduce((sum, long) => sum + long, 0);
    let walked = 0;
    const shares = lengths.map((long) => {
      const share = clamp((look.band * total - walked) / long);
      walked += long;
      return share;
    });
    ctx.save();
    ctx.globalAlpha *= alpha;
    put(ctx, art.wall.book, 1, smooth(0, 0.16, look.band) * 0.94);
    for (const [plate, side] of [[art.inner, -1], [art.outer, 1]] as const) {
      ctx.save();
      ctx.translate(x + (side * gap) / 2, y);
      ctx.rotate(side * lean);
      put(ctx, plate, side < 0 ? 0.72 : 1, 1, 0, 0, scale);
      if (side < 0) put(ctx, art.sleeper, 0.85, 1, -0.7 * s, -4.86 * s, scale, 1.5);
      ctx.restore();
    }
    const gold = palette(2);
    strips.forEach((item, index) => drawStrip(ctx, item, shares[index], frame.weight, GOLD, gold.shade));
    const flask = vesselOf(frame);
    put(ctx, art.vessel, 2, smooth(0.58, 0.88, look.band), flask.x, flask.foot);
    ctx.restore();
  }

  /** Follow a single ribbon from the book, alternately turning in the left and right eyelets. */
  function bandOf(x: number, y: number, s: number, gap: number, lean: number): Body[] {
    const half = 0.071 * s;
    const holes = EYELETS.map((height, index): Pt => {
      const side = eyeletSide(index);
      const [dx, dy, turn] = [side * EYELET_X * s, height * s, side * lean];
      return [x + side * gap / 2 + dx * Math.cos(turn) - dy * Math.sin(turn), y + dx * Math.sin(turn) + dy * Math.cos(turn)];
    });
    const from = art.near.bookEdge;
    const first = holes[0];
    const out = [strip([from, [lerp(from[0], first[0], 0.32), from[1] + 0.08 * s],
      [lerp(from[0], first[0], 0.69), first[1] - 0.23 * s], first], half, true)];
    for (let i = 1; i < holes.length; i += 1) {
      const a = holes[i - 1];
      const b = holes[i];
      const [mx, my] = mixPt(a, b, 0.5);
      out.push(strip([a, [mx, my + 0.016 * s], b], half));
    }
    const end = holes[holes.length - 1];
    const flask = vesselOf(frame);
    const lip = flask.foot - 0.97 * flask.height;
    out.push(strip([end, [end[0] + 0.62 * s, end[1] + 0.18 * s], [lerp(end[0], flask.x, 0.63), lip - 0.02 * s],
      [flask.x - 0.38 * s, lip - 0.28 * s], [flask.x - 0.09 * s, lip - 0.22 * s], [flask.x, lip + 0.02 * s]], half, true));
    return out;
  }

  /* ---------- water ---------- */

  function paintFlow(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const share = farShare();
    if (share > 0.01) {
      ctx.save();
      ctx.globalAlpha = share;
      farView(ctx);
      const { river } = art;
      const gray = palette(lerp(2, 0.35, smooth(0.05, 0.5, openingOf(look.year) * look.rift))).line;
      drawRiver(ctx, river, frame, seconds, { from: GOLD, deep: 'rgb(150,123,40)', to: gray, bed: palette(0).line, turn: 0.685 * frame.width });
      if (look.hole > 0.01) paintStone(ctx);
      ctx.restore();
      if (look.lamp > 0.01) {
        ctx.save();
        ctx.globalAlpha = share * look.lamp;
        ctx.fillStyle = BLACK;
        ctx.fillRect(0, art.walkTop, frame.width, frame.height - art.walkTop);
        put(ctx, art.bearer, 1, 1, ...art.bearerAt(look.year));
        ctx.restore();
      }
    }
    if (look.water > 0.01) {
      const colors = palette(0.75);
      drawWater(ctx, frame, lerp(frame.height + 8, 0.852 * frame.height, ease(clamp(look.water))), seconds, { line: colors.line, shade: palette(0.1).line });
    }
  }

  /** The stone slips out of the wall, falls past the layers and lies in the river. */
  function paintStone(ctx: CanvasRenderingContext2D): void {
    const [x, y] = holeOf(frame);
    const low = RIVER * frame.height - 3 * frame.k;
    const t = clamp(look.drop);
    const fall = t < 0.86 ? (t / 0.86) ** 2 : 1 - 0.03 * Math.sin(((t - 0.86) / 0.14) * Math.PI);
    const bob = t >= 1 && !reducedMotion ? 0.8 * Math.sin(seconds * 1.3) : 0;
    ctx.save();
    ctx.globalAlpha *= look.hole;
    ctx.translate(x, lerp(y, low, fall) + bob);
    ctx.rotate(0.5 * Math.sin(Math.PI * t) * (1 - t));
    art.looseStone.draw(ctx, palette(2));
    ctx.restore();
  }

  /* ---------- labels ---------- */

  function text(layer: Layer, key: string, entry: LabelLine, spot: Spot, size: number): void {
    const node = layer.shape(`label-${key}`, 'text', {
      x: spot.x,
      y: spot.y,
      fill: entry.color ?? INK,
      'font-size': size,
      'font-weight': entry.weight ?? 500,
      'text-anchor': spot.anchor,
      stroke: BLACK,
      'stroke-width': frame.narrow ? 4.5 : 6,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'data-label': key,
    });
    if (node.textContent !== entry.text) node.textContent = entry.text;
  }

  const pathOf = (points: readonly Pt[]): string => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

  function drawLabels(index: number, state: Look): void {
    const layer = stepLayers[index];
    const size = labelSize();
    const field = new LabelField();
    field.reset(frame.width, frame.height, frame.narrow ? 4 : 8);
    layer.begin();
    if (index === 2) {
      /* the way of the stone, from the hole in the wall to the river */
      const [hx, hy] = holeOf(frame);
      const high = art.stoneSize[1];
      const top = hy + state.shiftY;
      const d = pathOf([[hx, top + high / 2 + 4], [hx, RIVER * frame.height + state.shiftY - high * 0.75]]);
      layer.shape('fall-bed', 'path', { d, fill: 'none', stroke: BLACK, 'stroke-width': frame.weight * 3.6 });
      layer.shape('fall', 'path', { d, fill: 'none', stroke: SOFT, 'stroke-width': frame.weight * 1.5, 'stroke-dasharray': frame.narrow ? '3 4' : '6 6' });
    }
    for (const spec of labelsOf(index, art, state, size)) {
      let best = spec.spots[0];
      let least = Number.POSITIVE_INFINITY;
      spec.spots.forEach((spot, order) => {
        const cost = field.cost(field.boxOf(spec.lines, size, size + 3, spot)) + order * 0.01;
        if (cost < least) {
          least = cost;
          best = spot;
        }
      });
      best = field.clamp(field.boxOf(spec.lines, size, size + 3, best), best);
      const box = field.boxOf(spec.lines, size, size + 3, best);
      if (index === 2 && spec.key === 'place') drawLead(layer, state, [box.x0 - (frame.narrow ? 4 : 9), best.y - size * 0.34]);
      if (index === 4 && spec.key === 'doctrine') {
        const [x, y] = art.near.bookEdge;
        const head = art.near.figureHeight / HEADS;
        const end: Pt = [x - 0.71 * head, y + 0.41 * head];
        const start: Pt = [box.x1 + 5, end[1] + 0.24 * head];
        layer.shape('book-lead', 'path', { d: pathOf([start, [art.near.axis - 0.82 * head, start[1]], end]), stroke: GOLD, 'stroke-width': frame.weight, fill: 'none' });
      }
      field.block({ x0: box.x0 - 6, y0: box.y0 - 1, x1: box.x1 + 6, y1: box.y1 + 1 });
      spec.lines.forEach((entry, row) => text(layer, row ? `${spec.key}-${row + 1}` : spec.key, entry, { ...best, y: best.y + row * (size + 3) }, size));
    }
    layer.end();
  }

  /** The line from the hole in the wall to its name. It crosses the drawing of the church, so it runs in a black bed. */
  function drawLead(layer: Layer, state: Look, end: Pt): void {
    const [hx, hy] = holeOf(frame);
    const start: Pt = [hx + art.stoneSize[0] / 2 + (frame.narrow ? 4 : 6), hy + state.shiftY];
    const way = pathOf(curve([start, [lerp(start[0], end[0], 0.55), lerp(start[1], end[1], 0.4)], end], false, 10));
    for (const [name, color, wide] of [['lead-bed', BLACK, 6], ['lead', INK, 1.5]] as const) layer.shape(name, 'path', { d: way, fill: 'none', stroke: color, 'stroke-width': wide });
    layer.shape('lead-end', 'circle', { cx: start[0], cy: start[1], r: frame.narrow ? 2.2 : 3, fill: INK });
  }

  /** Three fixed dates below the rule. The moving lantern and its focus ring stay above them. */
  function drawLamp(): void {
    const share = step === LAMP_STEP ? look.lamp : Math.min(look.lamp, shareOf(LAMP_STEP));
    lampLayer.show(share);
    const live = step === LAMP_STEP;
    path.hidden = !live;
    range.hidden = !live;
    if (share <= 0.01) return;
    const { width: w, height: h, narrow } = frame;
    lampLayer.begin();
    const size = labelSize();
    const y = art.trackY;
    const s = art.bearerSize / HEADS;
    const x = placeOfYear(look.year) * w;
    const top = y + LAMP[1] * s;
    const r = 2.22 * s + 1;
    const arc = Math.PI * r / 4;
    const inset = narrow ? 11 : 24;
    lampLayer.shape('track', 'path', { d: `M${inset} ${y}H${w - inset}`, stroke: GRAY, 'stroke-width': 1.2 });
    const current = centuryOf(look.year);
    for (const year of TIME_MARKS) {
      const at = placeOfYear(year) * w;
      const active = centuryOf(year) === current;
      const color = active ? GOLD : SOFT;
      const tick = narrow ? 5 : 7;
      lampLayer.shape(`mark-${year}`, 'path', { d: `M${at} ${y}v${tick}`, stroke: color, 'stroke-width': 1.7 });
      text(lampLayer, `century-${year}`, { text: nameOfCentury(year), color, weight: 600 }, { x: at, y: h - (narrow ? 6 : 10), anchor: 'middle' }, size);
    }
    if (!TIME_MARKS.some((year) => centuryOf(year) === current)) {
      const right = x < w * 0.55;
      text(lampLayer, 'century', { text: nameOfCentury(look.year), color: GOLD, weight: 600 },
        { x: x + (right ? r + 7 : -5.1 * s - 7), y: y - 0.46 * art.bearerSize + size * 0.35, anchor: right ? 'start' : 'end' }, size);
    }
    /* The folded brass foot rides on the line. Short engraved ridges mark the grip. */
    lampLayer.shape('grip', 'path', { d: `M${x - 1.35 * s} ${y}h${2.7 * s}M${x - s} ${y - 0.29 * s}h${2 * s}`, stroke: GOLD, 'stroke-width': 1.9, 'stroke-linecap': 'round' });
    /* A single double-headed arrow belongs to the handle, well above the dates. */
    const mid = y - 6.35 * s;
    const arm = 1.65 * s;
    const barb = 0.63 * s;
    const pull = [-1, 1].map((side) => {
      const tip = x + side * arm;
      return pathOf([[tip - side * barb, mid - barb], [tip, mid], [tip - side * barb, mid + barb]]);
    }).join('');
    lampLayer.shape('pull', 'path', { d: pathOf([[x - arm, mid], [x + arm, mid]]) + pull,
      fill: 'none', stroke: GOLD, 'stroke-width': frame.weight * 1.55, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    lampLayer.shape('focus', 'circle', { cx: x, cy: top - 0.42 * s, r, fill: 'none', stroke: '#ffe39c', 'stroke-width': 2, 'stroke-dasharray': arc, 'stroke-dashoffset': -arc / 2, class: 'undercurrent__focus', 'data-lamp': Math.round(look.year), 'data-open': Math.round(openingOf(look.year) * 100) });
    lampLayer.end();
    drawLabels(LAMP_STEP, look);
  }

  const shareOf = (index: number): number => (index === step ? labelShare : index === leaving.step ? leaving.share : 0);

  /* ---------- words ---------- */

  function updateWords(): void {
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    const walking = step === LAMP_STEP && Boolean(tween);
    const year = walking ? look.year : goal;
    /* while the lamp walks by itself only the end of its way is read out */
    line.setAttribute('aria-live', walking && year <= 1800 ? 'off' : 'polite');
    const [name, words] = step === LAMP_STEP ? [`${nameOfCentury(year)}.`, wordsOfYear(year)] : READOUTS[step];
    if (lineName.textContent !== name) lineName.textContent = name;
    if (lineText.textContent !== words) lineText.textContent = words;
    range.value = String(Math.round(goal / 50) * 50);
    const spoken = `${nameOfCentury(goal)}: ${wordsOfYear(goal)}`;
    if (range.getAttribute('aria-valuetext') !== spoken) range.setAttribute('aria-valuetext', spoken);
  }

  /* ---------- time ---------- */

  function paint(): void {
    const [back, front, flow] = contexts;
    if (back) paintBack(back);
    if (front) paintFront(front);
    if (flow) paintFlow(flow);
    drawLamp();
    stepLayers.forEach((layer, index) => layer.show(shareOf(index)));
  }

  function advance(now: number): boolean {
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / tween.long);
      const { from, to, parts } = tween;
      for (const key of Object.keys(to) as (keyof Look)[]) {
        const [a, b] = parts[key] ?? [0, 1];
        const k = clamp((t - a) / (b - a));
        const course = key === 'band' || key === 'fish' || key === 'stone' || key === 'whole' || key === 'drop' ? k : ease(k);
        /* a scale changes evenly when its logarithm does */
        look[key] = key === 'year' ? between(from.year, to.year, k * (0.86 + 0.14 * k)) : key === 'zoom' ? Math.exp(lerp(Math.log(from.zoom), Math.log(to.zoom), course)) : lerp(from[key], to[key], course);
      }
      if (from.zoom !== to.zoom) {
        /* the shift follows the scale, so that the view runs straight to the window */
        const k = (look.zoom - from.zoom) / (to.zoom - from.zoom);
        look.shiftX = lerp(from.shiftX, to.shiftX, k);
        look.shiftY = lerp(from.shiftY, to.shiftY, k);
      }
      labelShare = smooth(0.68, 0.94, t);
      leaving.share = leaving.from * clamp(1 - t / 0.14);
      if (t >= 1) {
        tween = null;
        look = { ...to };
        labelShare = 1;
        prepare();
      }
      if (step === LAMP_STEP) updateWords();
      return true;
    }
    if (away() > 0) {
      /* the lamp follows the hand with a little weight */
      look.year = between(look.year, goal, hand.held ? 0.32 : 0.16);
      if (away() < 0.4) look.year = goal;
      return true;
    }
    if (stale) {
      stale = false;
      return true;
    }
    return false;
  }

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    const busy = advance(now);
    const idle = !reducedMotion && now - last >= 33;
    if (busy || idle) {
      if (!reducedMotion) seconds += last ? Math.min(0.08, (now - last) / 1000) : 0;
      last = now;
      if (busy || step === 4) paint();
      else if (contexts[2]) {
        paintFlow(contexts[2]);
        warm();
      }
    }
    if (busy || (!reducedMotion && visible)) request();
  }

  function request(): void {
    if (raf || disposed || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  function rest(): void {
    tween = null;
    look = { ...looks[step] };
    if (step === LAMP_STEP) look.year = goal;
    labelShare = 1;
    leaving = { step: -1, from: 0, share: 0 };
  }

  function goTo(index: number): void {
    const before = step;
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    if (step === LAMP_STEP) goal = LAST_YEAR;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      updateWords();
      paint();
      return;
    }
    leaving = { step: before, from: labelShare, share: labelShare };
    labelShare = 0;
    const from = { ...look };
    const to = { ...looks[step] };
    if (step === LAMP_STEP) from.year = FIRST_YEAR;
    else if (before === LAMP_STEP) {
      /* the ground closes where it was open; the lamp stays where it was */
      to.year = from.year;
    }
    tween = { from, to, start: -1, ...COURSES[step] };
    if (step === LAMP_STEP) look.year = FIRST_YEAR;
    updateWords();
    request();
  }

  function carry(year: number): void {
    if (step !== LAMP_STEP) return;
    if (tween) {
      /* whoever takes the lamp while it still walks by itself has it at once */
      const { year: now } = look;
      tween = null;
      look = { ...looks[step], year: now };
      labelShare = 1;
      leaving = { step: -1, from: 0, share: 0 };
    }
    goal = clamp(year, FIRST_YEAR, LAST_YEAR);
    updateWords();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      look.year = goal;
      paint();
    } else request();
  }

  /* ---------- events ---------- */

  function yearUnder(event: PointerEvent): number {
    const box = path.getBoundingClientRect();
    return yearOfPlace((event.clientX - box.left) / (box.width || frame.width));
  }

  const hand = followPointer(path, {
    press(event) {
      if (step !== LAMP_STEP) return null;
      root.classList.add('is-carrying', 'is-pointing');
      carry(yearUnder(event));
      return true;
    },
    move(event) {
      carry(yearUnder(event));
    },
    release(_, up) {
      root.classList.remove('is-carrying');
      if (disposed) return;
      /* from here on the arrow keys move the lamp too */
      if (up) range.focus({ preventScroll: true });
      if (reducedMotion) paint();
      else {
        stale = true;
        request();
      }
    },
  });

  /** The browser would take the focus away from the control when somebody taps the picture. */
  const onPress = (event: Event): void => event.preventDefault();

  /** Whoever uses the keys sees the ring of the keyboard round the lamp. */
  const onKey = (): void => root.classList.remove('is-pointing');

  function onInput(): void {
    carry(Number(range.value));
  }

  path.addEventListener('mousedown', onPress);
  range.addEventListener('input', onInput);
  range.addEventListener('keydown', onKey);

  function onResize(): void {
    if (disposed) return;
    layout();
    rest();
    paint();
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      if (picture.clientWidth === frame.width && picture.clientHeight === frame.height) return;
      onResize();
    });
    observer.observe(picture);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  /** The river rests while the picture is out of sight. */
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) request();
    });
    sight.observe(picture);
  }

  layout();
  look = { ...looks[step] };
  updateWords();
  if (step === 0 && !reducedMotion && typeof requestAnimationFrame === 'function') {
    /* at the start the hill still covers the rooms below; then the view opens downward */
    look = { ...look, shiftY: 0.3 * frame.height, rooms: 0, roots: 0 };
    labelShare = 0;
    tween = { from: { ...look }, to: looks[0], start: -1, long: OPENING_MS, parts: {} };
  }
  paint();
  if (!reducedMotion) request();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goTo(index);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed) return;
      reducedMotion = flag;
      if (flag) {
        seconds = 0;
        hand.drop();
        rest();
        paint();
      } else request();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tween = null;
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      hand.dispose();
      path.removeEventListener('mousedown', onPress);
      range.removeEventListener('input', onInput);
      range.removeEventListener('keydown', onKey);
      waiting = [];
      for (const print of prints.values()) print.free();
      prints.clear();
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createUndercurrentScene;

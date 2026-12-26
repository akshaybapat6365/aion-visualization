import './relief.css';

import { BLACK, GOLD, INK, LABEL_FONT, Layer, SVG_NS, ease, followPointer, holdTouch } from '../../sceneKit';
import type { LabelLine } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { bar } from './bars';
import { EGO_SIZE, GOD_FOOT, GOD_SIZE, HALF_TALL, LAST_TALL, MARK_STEP, STEP_COUNT, TURN, WHOLE_TALL, barOf, casing, figureAt, frameOf, halfIcon, icon, labelSizeOf, markAt, nameBlock, paving, rowOf, upOf } from './compose';
import type { Frame, Look } from './compose';
import { Plate, chance, clamp, lerp, mixPt, smooth } from './engrave';
import type { Palette, Pt } from './engrave';
import { SENTENCES, SUMMARIES, bodyAt, labelsOf, lowAt, markSentence, ringsOf, roomsOf, tiesOf } from './labels';
import type { LabelSpec, Words } from './labels';
import { landOf, seasonOf } from './land';
import type { Season } from './land';
import { HEADS, HEART, hanging, visitor } from './people';
import { breakLine, brokenFace, field, rim, side, signAt } from './stone';
import type { Sign } from './signs';
import { seated } from './throne';
import { wall } from './wall';

const TWEEN_MS = 1150;
const GLIDE_MS = 1500;
/** Seconds in which one season passes into the next. */
const SEASON_TIME = 0.35;
/** Where the marker comes to rest by itself: low enough for two different answers. */
const REST = 0.9;
const RIM_SLICES = 8;

/** The ornament of the rim (accent) is quieter than its mouldings, so that the figures lead. */
const STONE: Palette = { line: '#e2ddd1', shade: '#918c80', shadow: '#7b7569', accent: '#b7b1a4', cover: BLACK };
const IVORY: Palette = { line: INK, shade: '#beb8ab', shadow: '#837e74', accent: GOLD, cover: BLACK };
const GILT: Palette = { line: '#dab53e', shade: '#ac8d30', shadow: '#8a7128', accent: GOLD, cover: BLACK };
const GRAY: Palette = { line: '#aca79c', shade: '#807b71', shadow: '#6a655b', accent: '#aca79c', cover: BLACK };
/** The wall waits behind everything. */
const WALL: Palette = { line: '#534e44', shade: '#3d3a32', shadow: '#474338', accent: '#534e44', cover: BLACK };
const DOOR: Palette = { ...WALL, line: STONE.shadow, shade: WALL.line };
const SOLID: Palette = { line: BLACK, shade: '#3d3a32', shadow: BLACK, accent: INK, cover: GRAY.line };
const BARS: Palette = { line: GOLD, shade: '#a8a398', shadow: '#837e74', accent: GOLD, cover: BLACK };

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'The stone',
    text: 'The relief is a type and does not copy one monument. Christ on a throne in a pointed oval, with angel, lion, ox and eagle around him, is a common picture over the church doors of the twelfth century.',
  },
  {
    label: 'The gray figure',
    text: 'It is the same drawing as the gold Christ, turned upside down like the second picture on a playing card. Jung speaks of a figure that imitates the life of Christ step by step.',
  },
  {
    label: 'Down to the winter',
    text: 'The Arctic winter that is still called warm is Jung’s own comparison. The meadow and the bare field are added here, so that the way down can be seen.',
  },
  {
    label: 'The four poles',
    text: 'Jung names the four poles: good and evil, spiritual and material. Here good stands above and evil below, spiritual on the left and material on the right.',
  },
];

/** When in a change each number moves: the first pair for growing values, the second for falling ones. */
const WHEN: Partial<Record<keyof Look, readonly [number, number, number, number]>> = {
  crack: [0, 0.34, 0.72, 0.95],
  gap: [0.3, 1, 0, 0.62],
  rise: [0.3, 1, 0.05, 0.8],
  person: [0.55, 1, 0, 0.36],
  floor: [0.5, 1, 0, 0.4],
  body: [0.3, 1, 0.4, 1],
  bar: [0.3, 1, 0, 0.45],
  twin: [0.35, 0.95, 0, 0.42],
  view: [0.4, 1, 0, 0.4],
  mark: [0.8, 1, 0, 0.12],
  pair: [0.2, 0.65, 0.34, 0.72],
  god: [0.42, 0.95, 0.08, 0.5],
  signs: [0.72, 0.95, 0, 0.34],
  axes: [0.5, 1, 0, 0.35],
  ego: [0.62, 1, 0, 0.3],
  spin: [0.15, 1, 0.15, 1],
  lean: [0.15, 1, 0.15, 1],
};

interface Sprite {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Place of the upper left corner. */
  x: number;
  y: number;
  /** The turn in which it is drawn already, so that it is sharp where it comes to rest. */
  turn: number;
}

interface Task {
  steps: readonly number[];
  run: () => void;
}

const createReliefScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  const plain = Boolean(options.plate);
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let frame: Frame = frameOf(640, 460);
  let look: Look = { ...frame.looks[step] };
  let tween: { from: Look; to: Look; start: number; hop: boolean } | null = null;
  let low = REST;
  /** How much of autumn and of winter lies over the summer in the window. */
  const air = { autumn: 1, winter: 1 };
  /** The marker comes down by itself the first time, so that the visitor sees what it does. */
  let glide: { start: number } | null = null;
  let shownOnce = false;

  let labelShare = 1;
  let leaving: { step: number; from: number; share: number } | null = null;
  let labelsKey = '';
  let told = '';

  let seconds = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;
  let stale = true;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'relief';
  const picture = document.createElement('div');
  picture.className = 'relief__picture';
  const canvases = ['stone', 'live'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'relief__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-canvas', name);
    picture.appendChild(canvas);
    return canvas;
  });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'relief__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const layers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  /* This ring passes in front of the Antichrist pointer, so the line stays whole. */
  const ring = new Layer(svg, 'whole-wheel');
  const handle = document.createElement('div');
  handle.className = 'relief__grip';
  handle.tabIndex = 0;
  handle.setAttribute('role', 'slider');
  handle.setAttribute('aria-label', 'Marker through both bars');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-valuemin', '0');
  handle.setAttribute('aria-valuemax', '100');
  picture.appendChild(handle);
  const line = document.createElement('p');
  line.className = 'relief__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the marker and the sentence still work. */
  const contexts = canvases.map((canvas) => (typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d')));

  /* ---------- finished drawings, kept as pictures ---------- */

  const sprites = new Map<string, Sprite>();
  /** The gray figure is drawn line by line while its body changes. */
  const grays = new Map<string, { plate: Plate; tall: number }>();
  let tasks: Task[] = [];

  function open(name: string, x0: number, y0: number, x1: number, y1: number, turn = 0): CanvasRenderingContext2D | null {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const x = Math.floor(x0 * pixels) / pixels;
    const y = Math.floor(y0 * pixels) / pixels;
    canvas.width = Math.max(1, Math.ceil((x1 - x) * pixels));
    canvas.height = Math.max(1, Math.ceil((y1 - y) * pixels));
    ctx.setTransform(pixels, 0, 0, pixels, -x * pixels, -y * pixels);
    sprites.set(name, { canvas, ctx, x, y, turn });
    return ctx;
  }

  function keep(name: string, parts: readonly (readonly [Plate, Palette, number?, number?])[], turn = 0): void {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [plate, , dx = 0, dy = 0] of parts) {
      for (const { ink, data } of plate.cuts) {
        const stride = ink === 'cover' ? 2 : 3;
        for (let index = 0; index < data.length; index += stride) {
          const [px, py] = [data[index] + dx, data[index + 1] + dy];
          const [x, y] = [px * cos - py * sin, px * sin + py * cos];
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
    }
    const ctx = open(name, x0 - 3, y0 - 3, x1 + 3, y1 + 3, turn);
    if (!ctx) return;
    ctx.rotate(turn);
    for (const [plate, palette, dx = 0, dy = 0] of parts) {
      ctx.save();
      ctx.translate(dx, dy);
      plate.draw(ctx, palette);
      ctx.restore();
    }
  }

  /** All drawings in the order in which they are needed, in portions that fit between two frames. */
  function plan(): Task[] {
    const { big, small, fine, thin, looks, narrow, person } = frame;
    const list: Task[] = [];
    const add = (steps: readonly number[], run: () => void): void => {
      list.push({ steps, run });
    };
    const on = (name: string, plate: () => Plate, palette = STONE): (() => void) => () => {
      const sprite = sprites.get(name);
      if (sprite) plate().draw(sprite.ctx, palette);
    };
    const wheel = (name: string, r: number, weight: number, steps: readonly number[], turned = 0): void => {
      add(steps, () => {
        open(name, -r * 1.05, -r * 1.05, r * 1.05, r * 1.05, turned * Math.PI * 2);
        if (!turned) on(name, () => side(r, weight))();
        on(name, () => field(r, weight))();
      });
      for (let slice = 0; slice < RIM_SLICES; slice += 1) add(steps, on(name, () => rim(r, weight, slice / RIM_SLICES, (slice + 1) / RIM_SLICES, turned)));
    };
    const figure = (name: string, tall: number, weight: number, steps: readonly number[], gray: boolean): void => {
      add(steps, () => {
        const pair = name === 'half' || name === 'small' ? halfIcon(tall, weight) : null;
        const plate = pair?.plate ?? icon(tall, weight);
        if (pair && name === 'small') keep('solid', [[pair.person, SOLID]], Math.PI);
        keep(`gold ${name}`, [[plate, GILT]]);
        if (!gray) return;
        grays.set(name, { plate, tall });
        keep(`gray ${name}`, [[plate, GRAY]], Math.PI);
      });
    };

    add([0, 1, 2, 3, 4, 5], () => {
      const ctx = open('wall', 0, 0, frame.width, frame.height);
      if (ctx) wall(frame.width, frame.height, fine).draw(ctx, WALL);
    });
    wheel('stone big', big, fine, [0, 1, 4]);
    add([0], () => { open('signs', -big, -big, big, big); });
    for (const sign of ['angel', 'eagle', 'lion', 'ox'] as Sign[]) add([0], on('signs', () => signAt(sign, big, fine), IVORY));
    figure('whole', WHOLE_TALL * big, fine * 1.18, [0, 1], false);
    add([0], () => {
      const s = person.size / HEADS;
      keep('person', [[visitor(person.size, narrow ? 0.92 : 1.18), IVORY]]);
      const ctx = sprites.get('person')?.ctx;
      if (!ctx) return;
      ctx.save();
      ctx.translate(HEART[0] * s, HEART[1] * s);
      crackedCopy(ctx, 1.12 * s, narrow ? 0.68 : 0.9);
      ctx.restore();
    });
    add([0], () => keep('floor', [[paving(frame, looks[0], fine), STONE]]));
    figure('half', HALF_TALL * big, fine * (narrow ? 0.95 : 1.02), [1, 2], true);
    add([1, 2, 3], () => {
      faces.set('big', [brokenFace(big, faceOf(big), fine, 1), brokenFace(big, faceOf(big), fine, -1)]);
      faces.set('small', [brokenFace(small, faceOf(small), thin, 1), brokenFace(small, faceOf(small), thin, -1)]);
    });
    wheel('stone small', small, thin, [2, 3]);
    figure('small', HALF_TALL * small, thin * (narrow ? 0.98 : 1.04), [2, 3], true);
    for (const season of ['winter', 'summer', 'autumn'] as Season[]) {
      const { w, h } = frame.window;
      add([3], () => {
        const ctx = open(season, 0, 0, w, h);
        if (!ctx) return;
        landOf(season, w, h, narrow ? 0.78 : 0.98).draw(ctx, IVORY);
      });
    }
    add([3], () => keep('casing', [[casing(frame.window.w, frame.window.h, narrow ? 0.9 : 1.1), IVORY]]));
    add([4], () => {
      const { back, body, right, left } = seated(GOD_SIZE * big, fine * 1.2, true);
      keep('god', [[nameBlock(big, fine), IVORY, 0, -GOD_FOOT * big], [back, IVORY], [body, IVORY], [right, GILT], [left, GRAY]]);
    });
    wheel('stone turned', looks[5].r, fine, [5], TURN / (Math.PI * 2));
    figure('last', LAST_TALL * looks[5].r, fine * (narrow ? 0.86 : 0.98), [5], true);
    add([5], () => keep('ego', [[hanging(EGO_SIZE * looks[5].r, narrow ? 0.85 : 1.05), IVORY]]));
    return list;
  }

  /** Makes everything that a step shows, at once if it is not there yet. */
  function ensure(index: number): void {
    if (!contexts[0]) return;
    tasks = tasks.filter((task) => {
      if (!task.steps.includes(index)) return true;
      task.run();
      return false;
    });
  }

  const faceOf = (r: number): number => clamp(r * 0.046, 5, 12);
  const faces = new Map<string, readonly [Plate, Plate]>();

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    for (const canvas of canvases) {
      canvas.width = Math.round(width * pixels);
      canvas.height = Math.round(height * pixels);
    }
    dropSprites();
    tasks = contexts[0] ? plan() : [];
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    labelsKey = '';
    stale = true;
  }

  function dropSprites(): void {
    for (const { canvas } of sprites.values()) {
      canvas.width = 0;
      canvas.height = 0;
    }
    sprites.clear();
    grays.clear();
    faces.clear();
    tasks = [];
  }

  /* ---------- drawing ---------- */

  function stamp(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, scale = 1, turn = 0, alpha = 1): void {
    const sprite = sprites.get(name);
    if (!sprite || alpha <= 0.01) return;
    const rest_ = Math.atan2(Math.sin(turn - sprite.turn), Math.cos(turn - sprite.turn));
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    const still = Math.abs(scale - 1) < 0.002 && Math.abs(rest_) < 0.0005;
    if (still) {
      /* at rest every dot of the drawing falls on a dot of the screen */
      ctx.translate(Math.round((x + sprite.x) * pixels) / pixels, Math.round((y + sprite.y) * pixels) / pixels);
      ctx.drawImage(sprite.canvas, 0, 0, sprite.canvas.width / pixels, sprite.canvas.height / pixels);
    } else {
      ctx.translate(x, y);
      ctx.rotate(rest_);
      ctx.scale(scale, scale);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite.canvas, sprite.x, sprite.y, sprite.canvas.width / pixels, sprite.canvas.height / pixels);
    }
    ctx.restore();
  }

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  /** The stone at the present size; two finished drawings pass into each other on the way. */
  function wheelAt(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const { r, spin, signs } = look;
    const { big, small } = frame;
    const near = clamp((r - small) / Math.max(1, big - small));
    const turned = smooth(0.8, 1, spin / TURN);
    if (turned < 1) {
      if (near < 0.98) stamp(ctx, 'stone small', x, y, r / small, spin);
      if (near > 0.02) stamp(ctx, 'stone big', x, y, r / big, spin, smooth(0.2, 0.8, near));
    }
    stamp(ctx, 'stone turned', x, y, r / frame.looks[5].r, spin, turned);
    stamp(ctx, 'signs', x, y, r / big, spin, signs);
  }

  function trace(ctx: CanvasRenderingContext2D, points: readonly Pt[], share = 1): void {
    const count = Math.max(2, Math.ceil(points.length * share));
    ctx.beginPath();
    points.slice(0, count).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  }

  function stroke(ctx: CanvasRenderingContext2D, color: string, width: number, casing_ = 0): void {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    if (casing_) {
      ctx.strokeStyle = BLACK;
      ctx.lineWidth = casing_;
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  /** Cut the small copy in two along one fault. The right shard has slipped down. */
  function crackedCopy(ctx: CanvasRenderingContext2D, tall: number, weight: number): void {
    const copy = icon(tall, weight);
    const fault: Pt[] = [[-0.56, -1.2], [-0.44, -0.66], [0.015, -0.24], [-0.20, -0.14], [0.16, 0.13], [-0.09, 0.21], [0.39, 0.72], [0.55, 1.2]];
    const edge = (way: number): Pt[] => fault.map(([x, y]) => [(x + way * (0.108 + 0.035 * Math.abs(y))) * tall, y * tall]);
    trace(ctx, [...edge(-1).slice(1, -1), ...edge(1).slice(1, -1).reverse()]);
    ctx.fillStyle = BLACK;
    ctx.fill();
    for (const way of [-1, 1]) {
      const lip = edge(way);
      ctx.save();
      trace(ctx, [...lip, [way * tall, 1.3 * tall], [way * tall, -1.3 * tall]]);
      ctx.closePath();
      ctx.clip();
      ctx.save();
      ctx.translate(way * 0.04 * tall, way * 0.064 * tall);
      copy.draw(ctx, GILT);
      ctx.restore();
      trace(ctx, lip.slice(2, -2));
      stroke(ctx, GILT.line, weight * 1.45);
      ctx.restore();
    }
  }

  function paintStone(ctx: CanvasRenderingContext2D): void {
    const { x, y, r, gap, spin, crack } = look;
    if (gap < 0.5) {
      wheelAt(ctx, x, y);
      if (crack > 0.01) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(spin);
        trace(ctx, breakLine(r), crack);
        stroke(ctx, INK, 1.6, 4.2);
        ctx.restore();
      }
      return;
    }
    const [ux, uy] = upOf(spin);
    const small = r < (frame.big + frame.small) / 2;
    const pair = faces.get(small ? 'small' : 'big');
    const base = small ? frame.small : frame.big;
    const wide = clamp(gap / (faceOf(base) * 2.6));
    for (const way of [1, -1] as const) {
      const [px, py] = [x + (ux * gap * way) / 2, y + (uy * gap * way) / 2];
      if (pair) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(spin);
        ctx.scale(r / base, (r / base) * wide);
        pair[way > 0 ? 0 : 1].draw(ctx, STONE);
        ctx.restore();
      }
    }
    const edge = breakLine(r);
    for (const way of [1, -1] as const) {
      const [px, py] = [x + (ux * gap * way) / 2, y + (uy * gap * way) / 2];
      const far = -way * r * 1.1;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(spin);
      ctx.beginPath();
      ctx.moveTo(-r * 1.1, far);
      ctx.lineTo(-r * 1.1, edge[0][1]);
      for (const [ex, ey] of edge) ctx.lineTo(ex, ey);
      ctx.lineTo(r * 1.1, edge[edge.length - 1][1]);
      ctx.lineTo(r * 1.1, far);
      ctx.closePath();
      ctx.clip();
      ctx.rotate(-spin);
      ctx.translate(-px, -py);
      wheelAt(ctx, px, py);
      ctx.restore();
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(spin);
      trace(ctx, edge);
      stroke(ctx, STONE.line, 1.5);
      ctx.restore();
    }
  }

  const FIGURES = ['last', 'small', 'half', 'whole'] as const;
  const tallOf = (name: string): number => ({ whole: WHOLE_TALL * frame.big, half: HALF_TALL * frame.big, small: HALF_TALL * frame.small, last: LAST_TALL * frame.looks[5].r })[name] ?? 1;

  function paintFigures(ctx: CanvasRenderingContext2D): void {
    if (look.pair <= 0.01) return;
    const known = FIGURES.filter((name) => sprites.has(`gold ${name}`)).sort((a, b) => tallOf(a) - tallOf(b));
    if (!known.length) return;
    for (const way of [-1, 1] as const) {
      const { x, y, tall, turn } = figureAt(look, way);
      const names = way > 0 ? known : known.filter((name) => grays.has(name));
      const alpha = way > 0 ? look.pair : look.pair * smooth(0.2, 0.75, look.rise);
      if (!names.length || alpha <= 0.01) continue;
      let above = names.findIndex((name) => tallOf(name) >= tall - 0.01);
      if (above < 0) above = names.length - 1;
      const under = Math.max(0, above - 1);
      const [a, b] = [names[under], names[above]];
      const k = a === b ? 1 : smooth(0.2, 0.8, (tall - tallOf(a)) / (tallOf(b) - tallOf(a)));
      if (way < 0 && look.body < 0.995) {
        const { plate, tall: size } = grays.get(k > 0.5 ? b : a) as { plate: Plate; tall: number };
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(turn);
        ctx.scale(tall / size, tall / size);
        plate.draw(ctx, GRAY, look.body);
        ctx.restore();
        continue;
      }
      const color = way > 0 ? 'gold' : 'gray';
      if (k < 1) stamp(ctx, `${color} ${a}`, x, y, tall / tallOf(a), turn, alpha);
      stamp(ctx, `${color} ${b}`, x, y, tall / tallOf(b), turn, k < 1 ? alpha * k : alpha);
    }
    if (look.mark > 0 && look.body > 0) {
      const { x, y, tall, turn } = figureAt(look, -1);
      stamp(ctx, 'solid', x, y, tall / tallOf('small'), turn, look.mark * look.body);
    }
  }

  /** The two axes, the slanting line, and the two rings: gold round the one half, ivory round the whole. */
  function paintAxes(ctx: CanvasRenderingContext2D): void {
    const share = look.axes;
    const turn = smooth(0.2, 1, share);
    ring.show(turn > 0.04 ? 1 : 0);
    if (share <= 0.01) return;
    const { x, y, r, spin } = look;
    const { narrow, tight } = frame;
    const [near, far] = ringsOf(look, tight);
    const grown = smooth(0, 0.8, share);
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(spin);
    trace(ctx, breakLine(r), smooth(0, 0.5, share));
    stroke(ctx, INK, narrow ? 1.5 : 1.9, narrow ? 4.5 : 6);
    ctx.restore();
    /* every arm of the cross is a carved band with a full line in the middle */
    const tip = r - (narrow ? 2 : 3);
    const poles = [[0, -1, GILT], [-1, 0, GILT], [0, 1, GRAY], [1, 0, GRAY]] as const;
    const aside = narrow ? 2.9 : 4.4;
    const reach = tip * grown;
    for (const [dx, dy, tone] of poles) {
      trace(ctx, [[0, 0], [dx * reach, dy * reach]]);
      stroke(ctx, tone.line, narrow ? 1.8 : 2.4, aside * 2 + (narrow ? 3 : 4));
      for (const way of [-1, 1]) {
        trace(ctx, [[dy * way * aside, dx * way * aside], [dx * reach + dy * way * aside, dy * reach + dx * way * aside]]);
        stroke(ctx, tone.shade, narrow ? 0.7 : 0.9);
      }
    }
    if (turn > 0.04) {
      const half = Math.PI / 2;
      const circle = {
        cx: x, cy: y, r: near, fill: 'none', pathLength: 1,
        'stroke-dasharray': turn < 1 ? `${turn} 1` : 'none',
        transform: `rotate(${-90 - 180 * turn} ${x} ${y})`,
      };
      ring.shape('case', 'circle', { ...circle, stroke: BLACK, 'stroke-width': narrow ? 5 : 7 });
      ring.shape('self', 'circle', { ...circle, stroke: INK, 'stroke-width': narrow ? 2.2 : 3 });
      ctx.beginPath();
      ctx.arc(0, 0, far, Math.PI * 1.25 - half * turn, Math.PI * 1.25 + half * turn);
      stroke(ctx, GOLD, narrow ? 1.9 : 2.8);
    }
    /* the four poles */
    for (const [dx, dy, tone] of poles) {
      ctx.beginPath();
      ctx.arc(dx * tip, dy * tip, (narrow ? 2.8 : 4.4) * smooth(0.6, 1, share), 0, Math.PI * 2);
      ctx.fillStyle = tone.line;
      ctx.fill();
      ctx.strokeStyle = BLACK;
      ctx.lineWidth = narrow ? 1.2 : 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  function paintBars(ctx: CanvasRenderingContext2D): void {
    const weight = frame.narrow ? 0.85 : 1.15;
    const stone = look.god > 0.01;
    if (look.twin > 0.02) bar(barOf(look, true, weight), stone ? 'stone' : 'both').draw(ctx, stone ? DOOR : BARS);
    if (look.bar > 0.02) bar(barOf(look, false, weight), stone ? 'stone' : 'good').draw(ctx, stone ? DOOR : BARS);
  }

  function paintWindow(ctx: CanvasRenderingContext2D): void {
    if (look.view <= 0.01) return;
    const { x, y, h } = frame.window;
    const sunk = (1 - look.view) * (h + 40);
    const { autumn, winter } = air;
    stamp(ctx, 'casing', x, y + sunk);
    if (winter < 1) {
      if (autumn < 1) stamp(ctx, 'summer', x, y + sunk);
      stamp(ctx, 'autumn', x, y + sunk, 1, 0, autumn);
    }
    stamp(ctx, 'winter', x, y + sunk, 1, 0, winter);
  }

  /** No joint of the wall and no edge of the paving runs through a word. */
  function clearRooms(ctx: CanvasRenderingContext2D, index: number, share: number): void {
    if (share <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = share;
    ctx.fillStyle = BLACK;
    for (const { x, y, w, h } of roomsOf(index, frame, low)) ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  /** The stone stands a little before the wall: its shadow, and black in the gap between the halves. */
  function paintShadow(ctx: CanvasRenderingContext2D): void {
    const { x, y, r, gap, spin } = look;
    const [ux, uy] = upOf(spin);
    ctx.fillStyle = BLACK;
    for (const way of gap < 0.5 ? [0] : [1, -1]) {
      const [px, py] = [x + (ux * gap * way) / 2, y + (uy * gap * way) / 2];
      ctx.beginPath();
      ctx.arc(px + 0.055 * r, py + 0.075 * r, r * 1.02, 0, Math.PI * 2);
      ctx.fill();
    }
    if (gap < 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.fillRect(-r * 1.04, -gap / 2 - 0.05 * r, r * 2.08, gap + 0.1 * r);
    ctx.restore();
  }

  function paintBack(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    stamp(ctx, 'wall', 0, 0);
    stamp(ctx, 'floor', 0, (1 - look.floor) * frame.height * 0.2, 1, 0, look.floor);
    if (!plain) clearRooms(ctx, step, labelShare);
    if (leaving) clearRooms(ctx, leaving.step, leaving.share);
    paintShadow(ctx);
    paintStone(ctx);
    paintFigures(ctx);
    if (look.god > 0.01) stamp(ctx, 'god', look.x, look.y + GOD_FOOT * look.r, look.r / frame.big, 0, look.god);
    paintAxes(ctx);
    if (look.person > 0.01) stamp(ctx, 'person', frame.person.x - (1 - look.person) * frame.width * 0.3, frame.person.y, 1, 0, look.person);
    paintWindow(ctx);
    paintBars(ctx);
    if (plain && step === 0) paintTie(ctx);
  }

  /** The line from the copy to the figure in the stone. In the chapter it comes and goes with the words. */
  function paintTie(ctx: CanvasRenderingContext2D): void {
    const [{ from, to, color }] = tiesOf(0, frame);
    trace(ctx, [from, to]);
    stroke(ctx, color, 1.2, 4.6);
  }

  /* ---------- what moves by itself ---------- */

  const crumbs = (() => {
    const random = chance(13);
    return Array.from({ length: 11 }, () => ({ x: random() * 1.7 - 0.85, wait: random() * 9, size: 0.9 + 1.3 * random(), pace: 0.9 + 0.5 * random() }));
  })();
  const flakes = (() => {
    const random = chance(21);
    return Array.from({ length: 46 }, () => ({ x: random(), y: random(), size: 0.7 + 0.9 * random(), pace: 0.05 + 0.05 * random(), sway: random() * 6 }));
  })();

  /** Small pieces of stone trickle from the broken edge. */
  function paintCrumbs(ctx: CanvasRenderingContext2D): void {
    if ((step !== 1 && step !== 2) || look.gap < 8 || look.crack < 1) return;
    const edge = breakLine(look.r);
    ctx.fillStyle = STONE.line;
    for (const { x, wait, size, pace } of crumbs) {
      const t = reducedMotion ? 9 : ((seconds + wait) % 9) / pace;
      const spot = edge[Math.round(((x + 1) / 2) * (edge.length - 1))];
      const fall = 60 * t * t;
      if (fall > look.gap - size) continue;
      ctx.save();
      ctx.translate(look.x + x * look.r, look.y + spot[1] - look.gap / 2 + fall);
      ctx.rotate(t * 3);
      ctx.fillRect(-size / 2, -size / 2, size, size * 0.8);
      ctx.restore();
    }
  }

  function paintWeather(ctx: CanvasRenderingContext2D): void {
    if (look.view < 0.98) return;
    const { x, y, w, h } = frame.window;
    const { autumn, winter } = air;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (winter > 0.05) {
      ctx.fillStyle = INK;
      ctx.globalAlpha = winter * 0.92;
      const many = frame.narrow ? 26 : flakes.length;
      for (const { x: fx, y: fy, size, pace, sway } of flakes.slice(0, many)) {
        const t = (fy + seconds * pace) % 1;
        const px = x + ((fx + 0.012 * Math.sin(sway + seconds * 0.8) + seconds * 0.006) % 1) * w;
        ctx.beginPath();
        ctx.arc(px, y + t * h, size * (frame.narrow ? 0.75 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const bare = autumn * (1 - winter);
    if (bare > 0.05) {
      ctx.globalAlpha = bare;
      ctx.fillStyle = IVORY.shade;
      for (const { x: fx, y: fy, pace, sway } of flakes.slice(0, 7)) {
        const t = (fy + seconds * pace * 0.8) % 1;
        const px = x + (0.1 + 0.34 * fx + 0.05 * Math.sin(sway + seconds) + 0.1 * t) * w;
        ctx.save();
        ctx.translate(px, y + (0.34 + 0.56 * t) * h);
        ctx.rotate(sway + seconds * 1.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, frame.narrow ? 2 : 3.2, frame.narrow ? 1 : 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** One marker for both bars: a ring round each, a rod between them, and a tab to take hold of. */
  function paintMarker(ctx: CanvasRenderingContext2D): void {
    if (look.mark <= 0.01 || plain) return;
    const { narrow } = frame;
    const y = markAt(look, low);
    const wide = look.half * 1.28;
    const high = narrow ? 3.6 : 5.6;
    const { barX, twinX } = look;
    ctx.save();
    ctx.globalAlpha = look.mark;
    const rod = narrow ? 1.7 : 2.3;
    ctx.fillStyle = BLACK;
    ctx.fillRect(barX, y - rod - 1.5, twinX - barX, rod * 2 + 3);
    ctx.fillStyle = INK;
    ctx.fillRect(barX, y - rod / 2, twinX - barX, rod);
    /* the tab hangs under the rod */
    const mid = (barX + twinX) / 2;
    const [tw, th] = narrow ? [11, 15] : [14, 20];
    ctx.beginPath();
    ctx.moveTo(mid - tw, y);
    ctx.lineTo(mid + tw, y);
    ctx.lineTo(mid + tw, y + th - 4);
    ctx.quadraticCurveTo(mid + tw, y + th, mid + tw - 4, y + th);
    ctx.lineTo(mid - tw + 4, y + th);
    ctx.quadraticCurveTo(mid - tw, y + th, mid - tw, y + th - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = narrow ? 1.6 : 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const c = narrow ? 3.4 : 4.6;
    for (const way of [-1, 1]) {
      const cy = y + th / 2 + way * c * 0.62;
      ctx.beginPath();
      ctx.moveTo(mid - c, cy);
      ctx.lineTo(mid, cy + way * c * 0.8);
      ctx.lineTo(mid + c, cy);
      ctx.stroke();
    }
    for (const x of [barX, twinX]) {
      ctx.beginPath();
      ctx.moveTo(x - wide, y - high);
      ctx.quadraticCurveTo(x, y - high + wide * 0.34, x + wide, y - high);
      ctx.lineTo(x + wide, y + high);
      ctx.quadraticCurveTo(x, y + high + wide * 0.34, x - wide, y + high);
      ctx.closePath();
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.strokeStyle = BLACK;
      ctx.lineWidth = narrow ? 1.4 : 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - wide * 0.86, y);
      ctx.quadraticCurveTo(x, y + wide * 0.34, x + wide * 0.86, y);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** A point of light goes from the figure in the stone to its copy in the breast. */
  function paintSpark(ctx: CanvasRenderingContext2D): void {
    if (step !== 0 || tween || reducedMotion) return;
    const [tie] = tiesOf(0, frame);
    const t = (seconds % 4.4) / 2.6;
    if (t > 1) return;
    const [x, y] = mixPt(tie.to, tie.from, ease(t));
    ctx.fillStyle = '#ffe39c';
    ctx.beginPath();
    ctx.arc(x, y, (frame.narrow ? 2 : 2.8) * Math.min(1, 6 * Math.min(t, 1 - t)), 0, Math.PI * 2);
    ctx.fill();
  }

  function paintLive(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    paintCrumbs(ctx);
    paintWeather(ctx);
    paintMarker(ctx);
    paintSpark(ctx);
    if (look.ego > 0.01) {
      const size = EGO_SIZE * frame.looks[5].r;
      const sway = reducedMotion || tween ? 0 : 0.03 * Math.sin(seconds * 0.9);
      const drop = (1 - look.ego) * -0.25 * size;
      /* the arms lie along the one axis, the body hangs along the other */
      ctx.save();
      ctx.translate(look.x, look.y + drop);
      ctx.rotate(sway);
      stamp(ctx, 'ego', 0, (6.02 / HEADS) * size, 1, 0, look.ego);
      ctx.restore();
    }
  }

  /* ---------- labels ---------- */

  const round = (value: number): number => Math.round(value * 10) / 10;

  function thread(layer: Layer, key: string, points: readonly Pt[], color: string, dot: boolean, shown = 1): void {
    const path = points.map(([x, y], index) => `${index ? 'L' : 'M'}${round(x)} ${round(y)}`).join('');
    layer.shape(`${key}-case`, 'path', { d: path, fill: 'none', stroke: BLACK, 'stroke-width': frame.narrow ? 3.6 : 4.6, opacity: shown });
    layer.shape(key, 'path', { d: path, fill: 'none', stroke: color, 'stroke-width': frame.narrow ? 1 : 1.2, opacity: shown });
    if (dot) {
      const [x, y] = points[points.length - 1];
      layer.shape(`${key}-dot`, 'circle', { cx: x, cy: y, r: frame.narrow ? 1.9 : 2.5, fill: color, stroke: BLACK, 'stroke-width': 1.4, opacity: shown });
    }
  }

  function words(layer: Layer, key: string, entry: LabelLine, spec: LabelSpec, row: number, size: number): void {
    const attributes = {
      fill: entry.color ?? INK,
      'font-size': size,
      'font-weight': entry.weight ?? 500,
      stroke: BLACK,
      'stroke-width': frame.narrow ? 4 : 5,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'data-label': key,
      opacity: spec.shown ?? 1,
    };
    if (!spec.arc) {
      const node = layer.shape(`label-${key}`, 'text', { ...attributes, x: spec.x, y: spec.y + row * rowOf(size), 'text-anchor': spec.anchor });
      if (node.textContent !== entry.text) node.textContent = entry.text;
      return;
    }
    /* the words run along the rim: every letter stands upright on the ring */
    const { r, angle } = spec.arc;
    const node = layer.shape(`label-${key}`, 'text', { ...attributes, 'text-anchor': 'middle', 'letter-spacing': frame.tight ? 0 : '0.02em' });
    const name = `relief-${key}-${Math.round(r * 10)}`;
    const from: Pt = [spec.x + Math.cos(angle - 0.8) * r, spec.y + Math.sin(angle - 0.8) * r];
    const to: Pt = [spec.x + Math.cos(angle + 0.8) * r, spec.y + Math.sin(angle + 0.8) * r];
    layer.shape(`path-${key}`, 'path', { id: name, d: `M${round(from[0])} ${round(from[1])}A${round(r)} ${round(r)} 0 0 1 ${round(to[0])} ${round(to[1])}`, fill: 'none' });
    let run = node.querySelector('textPath');
    if (!run) {
      run = document.createElementNS(SVG_NS, 'textPath');
      run.setAttribute('startOffset', '50%');
      node.appendChild(run);
    }
    run.setAttribute('href', `#${name}`);
    if (run.textContent !== entry.text) run.textContent = entry.text;
  }

  function drawLabels(index: number): void {
    const layer = layers[index];
    const size = labelSizeOf(frame);
    layer.begin();
    const specs = labelsOf(index, frame, low).filter(({ shown = 1 }) => shown > 0.02);
    for (const { key, from, to, color } of tiesOf(index, frame)) thread(layer, key, [from, to], color, index === 0);
    for (const spec of specs) {
      if (spec.leader) thread(layer, `leader-${spec.key}`, spec.leader, spec.lines[0].color ?? INK, true, spec.shown);
    }
    for (const spec of specs) spec.lines.forEach((entry, row) => words(layer, row ? `${spec.key}-${row + 1}` : spec.key, entry, spec, row, size));
    layer.end();
  }

  function showLabels(): void {
    const key = `${step} ${step === MARK_STEP ? low.toFixed(4) : ''} ${frame.width} ${frame.height}`;
    if (key !== labelsKey) {
      labelsKey = key;
      drawLabels(step);
    }
    layers.forEach((layer, index) => layer.show(index === step ? labelShare : leaving?.step === index ? leaving.share : 0));
  }

  /* ---------- sentence and marker ---------- */

  function say([name, sentence]: Words): void {
    if (told === name + sentence) return;
    told = name + sentence;
    lineName.textContent = name;
    lineText.textContent = sentence;
  }

  function updateWords(): void {
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    const answers = markSentence(low);
    /* while the marker comes down by itself, a screen reader waits for the last sentence */
    line.setAttribute('aria-live', glide ? 'off' : 'polite');
    say(step === MARK_STEP ? answers : SENTENCES[step]);
    const active = step === MARK_STEP;
    handle.toggleAttribute('hidden', !active);
    if (!active) return;
    const to = frame.looks[MARK_STEP];
    const reach = to.half * 2.1;
    handle.style.left = `${round(to.barX - reach)}px`;
    handle.style.width = `${round(to.twinX - to.barX + 2 * reach)}px`;
    handle.style.top = `${round(markAt(to, low))}px`;
    handle.setAttribute('aria-valuenow', String(Math.round((1 - low) * 100)));
    handle.setAttribute('aria-valuetext', answers.join(' '));
    root.setAttribute('data-low', low.toFixed(3));
    root.setAttribute('data-body', bodyAt(low).toFixed(3));
  }

  /** The window goes toward the season at the marker and never rests between two of them. */
  function turnSeason(by: number): void {
    const season = seasonOf(low);
    const to = { autumn: season === 'summer' ? 0 : 1, winter: season === 'winter' ? 1 : 0 };
    for (const key of ['autumn', 'winter'] as const) {
      const left = to[key] - air[key];
      if (!left) continue;
      air[key] = Math.abs(left) <= by ? to[key] : air[key] + Math.sign(left) * by;
      stale = true;
    }
    root.setAttribute('data-window', air.autumn === to.autumn && air.winter === to.winter ? season : 'turning');
  }

  function setLow(value: number): void {
    low = clamp(value);
    look.body = tween ? look.body : bodyAt(low);
    stale = true;
    updateWords();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      turnSeason(1);
      paint();
    } else request();
  }

  /* ---------- the course of time ---------- */

  function paint(): void {
    const [back, live] = contexts;
    if (back && stale) paintBack(back);
    stale = false;
    if (live) paintLive(live);
    showLabels();
  }

  /** The numbers of a step; the gray figure follows the marker. */
  function targetOf(index: number): Look {
    const to = { ...frame.looks[index] };
    if (index === MARK_STEP) to.body = bodyAt(low);
    return to;
  }

  function advance(now: number, delta: number): void {
    seconds += delta;
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / TWEEN_MS);
      const { from, to, hop } = tween;
      for (const key of Object.keys(to) as (keyof Look)[]) {
        const [in0, in1, out0, out1] = WHEN[key] ?? [0, 0.92, 0, 0.92];
        const grows = to[key] > from[key];
        look[key] = lerp(from[key], to[key], ease(clamp((t - (grows ? in0 : out0)) / (grows ? in1 - in0 : out1 - out0))));
      }
      if (hop) {
        /* the bars sink into the ground and rise again at their new place */
        const side = t < 0.45 ? from : to;
        for (const key of ['barX', 'twinX', 'top', 'foot', 'half'] as const) look[key] = side[key];
        const up = t < 0.45 ? 1 - smooth(0, 0.42, t) : smooth(0.48, 1, t);
        look.bar = side.bar * up;
        look.twin = side.twin * up;
      }
      labelShare = smooth(0.7, 1, t);
      if (leaving) leaving.share = leaving.from * clamp(1 - t / 0.2);
      stale = true;
      if (t >= 1) {
        look = targetOf(step);
        tween = null;
        labelShare = 1;
        leaving = null;
      }
    } else if (labelShare < 1) labelShare = Math.min(1, labelShare + delta / 0.4);
    if (glide && !tween) {
      if (glide.start < 0) glide.start = now;
      const t = clamp((now - glide.start) / GLIDE_MS);
      low = REST * (t < 1 ? ease(t) : 1);
      look.body = bodyAt(low);
      stale = true;
      if (t >= 1) glide = null;
      updateWords();
    }
    /* as long as the window is not to be seen, it changes at once */
    turnSeason(look.view <= 0.01 ? 1 : delta / SEASON_TIME);
  }

  /** Does anything move by itself in this step? */
  const lively = (): boolean => step !== 4 || Boolean(tween) || labelShare < 1;

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    /* after a pause the first picture follows at once */
    const gap = last ? (now - last) / 1000 : 0.034;
    const calm = !tween && !glide && !hand.held && !stale && labelShare >= 1;
    /* at rest thirty pictures a second are enough */
    if (!calm || gap >= 0.03) {
      last = now;
      advance(now, Math.min(0.05, gap));
      paint();
    }
    if (tasks.length && !tween && !glide && !hand.held) carve();
    if (visible && (lively() || tasks.length || stale)) request();
    else last = 0;
  }

  /** Makes the next drawings while nothing else is going on. The first ones may be seen as they are cut. */
  function carve(): void {
    const clock = typeof performance !== 'undefined' ? performance : Date;
    const start = clock.now();
    const opening = tasks[0].steps.includes(step);
    do {
      tasks.shift()?.run();
    } while (tasks.length && clock.now() - start < (opening ? 12 : 3));
    if (opening) stale = true;
  }

  function request(): void {
    if (raf || disposed || reducedMotion || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  /** The finished state of the step, without the way there. */
  function rest(): void {
    tween = null;
    glide = null;
    leaving = null;
    labelShare = 1;
    turnSeason(1);
    ensure(step);
    if (plain) tasks = [];
    look = targetOf(step);
    if (reducedMotion) seconds = 0;
    stale = true;
    updateWords();
  }

  function goTo(index: number): void {
    const before = step;
    const from: Look = { ...look };
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    /* whoever leaves while the marker is still coming down sees the whole way the next time */
    if (glide) shownOnce = false;
    glide = null;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    ensure(before);
    ensure(step);
    if (step === MARK_STEP && !shownOnce) {
      if (before < MARK_STEP) {
        shownOnce = true;
        low = 0;
        glide = { start: -1 };
      } else low = REST;
    }
    leaving = { step: before, from: labelShare, share: labelShare };
    labelShare = 0;
    look = { ...from };
    const to = targetOf(step);
    /* a wheel without figures has no way to come from, so they appear where they belong */
    if (from.pair < 0.01) Object.assign(from, { far: to.far, tall: to.tall, rise: to.rise, body: to.body, lean: to.lean });
    if (to.pair < 0.01) Object.assign(to, { far: from.far, tall: from.tall, rise: from.rise, body: from.body, lean: from.lean });
    if (from.bar < 0.01) Object.assign(from, { barX: to.barX, half: to.half, top: to.top, foot: to.foot });
    if (to.bar < 0.01) Object.assign(to, { barX: from.barX, half: from.half, top: from.top, foot: from.foot });
    if (from.twin < 0.01) from.twinX = to.twinX;
    if (to.twin < 0.01) to.twinX = from.twinX;
    const far = from.bar > 0.5 && to.bar > 0.5 && Math.abs(from.barX - to.barX) > frame.width * 0.3;
    tween = { from, to, start: -1, hop: far };
    updateWords();
    request();
  }

  /* ---------- events ---------- */

  const heightOf = (event: MouseEvent): number => event.clientY - picture.getBoundingClientRect().top;

  /** From here on the arrow keys move the marker too. The frame round the tab waits until they are used. */
  function takeKeys(): void {
    root.classList.add('is-by-hand');
    handle.focus({ preventScroll: true });
  }

  const onBlur = (): void => root.classList.remove('is-by-hand');

  function onBars(event: MouseEvent): boolean {
    const to = frame.looks[MARK_STEP];
    const x = event.clientX - picture.getBoundingClientRect().left;
    const y = heightOf(event);
    return x >= to.barX - to.half * 2 && x <= to.twinX + to.half * 2 && y >= to.top && y <= to.foot;
  }

  const releaseTouch = holdTouch(picture, '.relief__grip, .relief.is-pulling');
  const hand = followPointer(picture, {
    press(event) {
      if (step !== MARK_STEP) return null;
      /* Catch a descending marker on its track if it moved before the finger landed. */
      const missed = event.target !== handle;
      const at = markAt(frame.looks[MARK_STEP], low);
      if (missed && (!glide || tween || heightOf(event) > at || !onBars(event))) return null;
      glide = null;
      root.classList.add('is-pulling');
      takeKeys();
      if (missed) setLow(lowAt(frame.looks[MARK_STEP], heightOf(event)));
      return { dy: markAt(frame.looks[MARK_STEP], low) - heightOf(event) };
    },
    move(event, grip) {
      setLow(lowAt(frame.looks[MARK_STEP], heightOf(event) + grip.dy));
    },
    release() {
      root.classList.remove('is-pulling');
    },
  });

  /** A tap on one of the bars calls the marker to that height. */
  function onTap(event: MouseEvent): void {
    if (step !== MARK_STEP || tween || hand.held || event.target === handle || !onBars(event)) return;
    glide = null;
    takeKeys();
    setLow(lowAt(frame.looks[MARK_STEP], heightOf(event)));
  }

  function onKey(event: KeyboardEvent): void {
    if (step !== MARK_STEP) return;
    const way = { ArrowDown: 0.05, ArrowRight: 0.05, ArrowUp: -0.05, ArrowLeft: -0.05, PageDown: 0.2, PageUp: -0.2, End: 1, Home: -1 }[event.key];
    if (way === undefined) return;
    event.preventDefault();
    root.classList.remove('is-by-hand');
    glide = null;
    setLow(low + way);
  }

  handle.addEventListener('keydown', onKey);
  handle.addEventListener('blur', onBlur);
  picture.addEventListener('click', onTap);

  function onResize(): void {
    if (disposed) return;
    layout();
    rest();
    paint();
    request();
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      if (picture.clientWidth === frame.width && picture.clientHeight === frame.height) return;
      onResize();
    });
    observer.observe(picture);
  } else if (typeof window !== 'undefined') window.addEventListener('resize', onResize);

  /** Everything rests while the picture is out of sight. */
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      last = 0;
      if (visible) request();
    });
    sight.observe(picture);
  }

  layout();
  if (step === 0 && !reducedMotion && typeof requestAnimationFrame === 'function') {
    /* the first picture appears as it is cut: field, rim, signs, figure */
    look = targetOf(0);
    labelShare = 0;
    updateWords();
  } else rest();
  paint();
  request();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goTo(index);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      if (flag) {
        hand.drop();
        if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
        raf = 0;
        if (glide) low = REST;
        rest();
        paint();
      } else request();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tween = null;
      glide = null;
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      releaseTouch();
      hand.dispose();
      handle.removeEventListener('keydown', onKey);
      handle.removeEventListener('blur', onBlur);
      picture.removeEventListener('click', onTap);
      dropSprites();
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createReliefScene;

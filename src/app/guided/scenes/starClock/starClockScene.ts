import './starClock.css';

import { BLACK, GOLD, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, estimateTextWidth, followPointer } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { DEG, angleOf, polar, yearOf } from './clockwork';
import {
  Art, CIRCUIT, DOOR, DOORS, FIRST_YEAR, GROUPS, HUB, LAST_STOP, LAST_YEAR, RAY, RIM, SKY, STEP_COUNT, STOPS, TURN_STEP, WHEELS, cardinalAt, frameOf, glassAt, greatAt, leapOfPen, leapOver, looksOf, on, turnsOf, writerAt,
} from './compose';
import type { Frame, Group, Look } from './compose';
import { TAU, clamp, lerp, smooth } from './engrave';
import type { Palette, Plate, Pt } from './engrave';
import { crownColumn, labelsOf, leadsOf, saturnLabel } from './labels';
import { drawSmoke } from './signs';

const TWEEN_MS = 1200;
const OPENING_MS = 2600;
const DOOR_MS = 420;
const COME_MS = 680;
const RING_MS = 900;

const READOUTS: readonly (readonly [string, string])[] = [
  ['One hour, 300 years.', 'In the sixteenth century the hand leaves the first fish for the second.'],
  ['1558 to 1792.', 'Nostradamus writes. A far year lights up, and a dark king rises behind it.'],
  ['The works.', 'The meeting of 1693 and the year 1789 were reckoned long before Nostradamus.'],
  ['', ''],
  ['Due north.', 'The hand is a needle now. From the north come the devil and, in his smoke, God.'],
  ['Inside the current.', 'The second fish carries Nostradamus along, and he speaks for it.'],
];

const SUMMARIES: readonly string[] = [
  'A great clock shows the years since Christ, three hundred to an hour. On its ring of stars the first fish stands upright on the left, striving upward, and the second lies level across the top, moving outward. A gold hand with a small sun points to the place between them: the sixteenth century, when the Church splits. Twelve round double doors stand around the dial.',
  'At the foot of the clock Nostradamus sits at a desk and writes in 1558. A gold arrow leaps from his pen to the year 1792 at the top of the dial, when the Church is to be attacked. Behind the clock rises a dark king, the second Antichrist.',
  'Cardinal Pierre d’Ailly turns the wheels of the open dial. Saturn and Jupiter touch in the middle, and a gold ray runs from there to 1693. Under a magnifying glass, d’Ailly’s gold arc runs from 1414 to 1789, his likely year for the Antichrist. The ivory arc of Nostradamus runs from 1558 to 1792, just three years later.',
  'The gold hand carries Saturn around the dial. Every ten circuits, or three hundred years, a round door swings open and a figure or sign comes out. The first is Christ in 11 B.C. at the bottom. Mani, Islam, Pope Innocent III and a broken church follow, and in 1789, at the top, the Antichrist. The gray door of 889 opens on nobody.',
  'The dial has become a compass rose with North at the top. Above it the head of a dragon breathes three streams of dark smoke. The north wind signifies the devil. In the middle stream Ezekiel’s vision of God appears as flames before a wheel within a wheel.',
  'Behind the clock stands the dark king, the second Antichrist. Under the question “a first Antichrist?” are the names Luther, Mohammed and Nero, each with a gray crown. The second fish swims large and gold in front of the clock. Inside it Nostradamus sits and writes, and three gold waves leave its mouth: he speaks for the antichristian age.',
];

export const notes: readonly GuidedSceneNote[] = [
  { label: 'The clock', text: 'Jung describes no clock. The picture borrows the great astronomical clocks of cathedrals such as Strasbourg. Its dial has twelve hours of three hundred years each, so that 11 B.C. stands at six and 1789 at twelve.' },
  { label: 'Series of years', text: 'The six years and their events are those of Pierre d’Ailly in ¶156. The year 889 follows from the same reckoning; Jung names no event for it, so its door stays empty.' },
  { label: 'Wheels', text: 'Saturn needs about 29.5 years for one circuit of the zodiac and Jupiter about 11.9. The wheels show the idea of a reckoning that can be run ahead. Their teeth are not cut to these figures.' },
];

type Rgb = readonly [number, number, number];
/** Very dark gray, gray, ivory, gold. */
const TONES: readonly { line: Rgb; shade: Rgb }[] = [
  { line: [84, 81, 74], shade: [62, 59, 54] },
  { line: [142, 137, 127], shade: [106, 102, 94] },
  { line: [244, 240, 232], shade: [190, 184, 171] },
  { line: [218, 181, 62], shade: [164, 135, 45] },
];

function palette(tone: number, accent = true): Palette {
  const level = clamp(tone + 1, 0, 3);
  const index = Math.min(2, Math.floor(level));
  const mix = (part: 'line' | 'shade'): string => {
    const a = TONES[index][part];
    const b = TONES[index + 1][part];
    return `rgb(${a.map((value, spot) => Math.round(lerp(value, b[spot], level - index))).join(',')})`;
  };
  const line = mix('line');
  return { line, shade: mix('shade'), accent: accent ? GOLD : line, cover: BLACK };
}

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : 0);

const createStarClockScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let frame: Frame = frameOf(640, 460);
  let art = new Art(frame);
  let looks = looksOf(frame);
  let look: Look = { ...looks[step] };
  let coming = new Set<Group>();
  let tween: { from: Look; to: Look; start: number; long: number } | null = null;
  let labelShare = 1;
  let leaving = { step: -1, from: 0, share: 0 };

  /* the turn of Saturn */
  let year: number = FIRST_YEAR;
  let travel: { from: number; to: number; start: number; long: number } | null = null;
  let letGo = false;
  let handled = false;
  let current = 0;
  let before = -1;
  let came = -1;
  const open: number[] = STOPS.map((_, index) => (index === 0 ? 1 : 0));
  let rings: { index: number; start: number }[] = [];

  let raf = 0;
  let last = 0;
  let lastDrawn = 0;
  let seconds = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'star-clock';
  const picture = document.createElement('div');
  picture.className = 'star-clock__picture';
  const canvases = ['back', 'clock', 'works', 'front'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'star-clock__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-canvas', name);
    picture.appendChild(canvas);
    return canvas;
  });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'star-clock__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const handle = document.createElement('div');
  handle.className = 'star-clock__handle';
  handle.tabIndex = 0;
  handle.setAttribute('role', 'slider');
  handle.setAttribute('aria-label', 'Hand of Saturn, year');
  handle.setAttribute('aria-valuemin', String(FIRST_YEAR));
  handle.setAttribute('aria-valuemax', String(LAST_YEAR));
  picture.appendChild(handle);
  const line = document.createElement('p');
  line.className = 'star-clock__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the hand and the sentence still work. */
  const contexts = canvases.map((canvas) => (typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d')));

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    art = new Art(frame);
    looks = looksOf(frame);
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    for (const canvas of canvases) {
      canvas.width = Math.round(width * pixels);
      canvas.height = Math.round(height * pixels);
    }
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    drawLabels();
  }

  const labelSize = (): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);

  /* ---------- painting ---------- */

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  interface Put {
    scale?: number;
    scaleX?: number;
    turn?: number;
    alpha?: number;
    reveal?: number;
  }

  function put(ctx: CanvasRenderingContext2D, plate: Plate, [x, y]: Pt, colors: Palette, { scale = 1, scaleX = 1, turn = 0, alpha = 1, reveal = 1 }: Put = {}): void {
    if (alpha <= 0.01 || reveal <= 0) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    ctx.scale(scale * scaleX, scale);
    plate.draw(ctx, colors, reveal);
    ctx.restore();
  }

  function stroke(ctx: CanvasRenderingContext2D, points: readonly Pt[], share: number, wide: number, color: string, halo = 0): void {
    const count = Math.max(2, Math.ceil(points.length * clamp(share)));
    for (const [width, tone] of halo ? [[wide + halo, BLACK] as const, [wide, color] as const] : [[wide, color] as const]) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.slice(0, count).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  }

  const middle = (): Pt => [look.x, look.y];
  const zoom = (): number => look.r / frame.radius;
  const at = (angle: number, r: number): Pt => on(look, polar(angle, r));

  /** Strength and drawn part of a group in this moment. */
  function group(name: Group): { alpha: number; reveal: number } {
    const value = look[name];
    return coming.has(name) ? { alpha: Math.min(1, value * 4), reveal: value } : { alpha: value, reveal: 1 };
  }

  function paintBack(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    if (look.king > 0.01) {
      const share = look.king;
      const edge = look.y - 1.6 * look.r;
      const { king, dusk } = art.king;
      put(ctx, dusk, [look.x, edge + 4], palette(-0.25), { alpha: share });
      /* he rises, and breathes slowly while he waits */
      const breath = reducedMotion ? 0 : 0.006 * Math.sin(seconds * 1.1);
      const hidden = (1 - ease(share)) * art.kingSize * 1.05;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, frame.width, edge + 0.075 * art.kingSize);
      ctx.clip();
      put(ctx, king, [look.x, edge + hidden], palette(0.72), { scale: 1 + breath, alpha: Math.min(1, share * 3) });
      ctx.restore();
    }
    const smoke = group('smoke');
    if (smoke.alpha > 0.01) {
      const { plumes, light } = art.north;
      ctx.save();
      ctx.globalAlpha = smoke.alpha;
      const colors = palette(0.12);
      drawSmoke(ctx, plumes, reducedMotion ? 0 : seconds, coming.has('smoke') ? smoke.reveal : 1, colors.line, palette(-0.5).line, frame.weight);
      ctx.restore();
      const flicker = reducedMotion ? 1 : 1 + 0.05 * Math.sin(seconds * 2.3) + 0.03 * Math.sin(seconds * 5.1);
      const scale = smooth(0.6, 1, smoke.reveal);
      const alpha = smooth(0.6, 0.8, smoke.reveal) * smoke.alpha;
      put(ctx, art.small.light.wheels, light, palette(2), { scale, alpha });
      put(ctx, art.small.light.fire, light, palette(2), { scale: flicker * scale, alpha });
    }
    const dragon = group('dragon');
    put(ctx, art.dragon.plate, art.north.at, palette(1), dragon);
  }

  function doorPalette(index: number, tone: number): Palette {
    return palette(STOPS[index]?.figure === null ? lerp(tone, -1, look.stage) : tone);
  }

  function paintClock(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const scale = zoom();
    put(ctx, art.case, middle(), palette(look.caseTone), { scale, alpha: look.case });
    if (look.doors > 0.01) for (let hour = 0; hour < 12; hour += 1) put(ctx, art.door.frame, at(hour * 30 * DEG, DOORS), doorPalette((hour + 6) % 12, look.caseTone + 0.2), { scale, alpha: look.doors });
    const { sky, years, jar } = art.dial;
    put(ctx, sky, middle(), palette(0), { scale, alpha: look.sky });
    put(ctx, jar, middle(), palette(0), { scale, alpha: look.jar });
    const { first, second } = art.fishes;
    for (const [fish, tone] of [[first, look.first], [second, look.second]] as const) {
      const alpha = clamp(tone + 1);
      put(ctx, fish.plate, middle(), palette(Math.max(0, tone)), { scale, alpha });
      if (fish.links && tone > 0) put(ctx, fish.links, middle(), palette(1), { scale, alpha: tone });
      put(ctx, fish.stars, middle(), palette(Math.max(0.6, tone)), { scale, alpha });
    }
    if (second.empty && look.great > 0.01) put(ctx, second.empty, middle(), palette(0.86), { scale, alpha: look.great });
    put(ctx, years, middle(), palette(look.yearsTone), { scale, alpha: look.years });
    /* a gold line marks the place where one fish ends and the other begins */
    const turn = look.first * clamp(look.first);
    if (turn > 0.01) {
      ctx.save();
      ctx.globalAlpha = turn;
      ctx.lineCap = 'round';
      stroke(ctx, [at(angleOf(1500), HUB + 0.01), at(angleOf(1500), RIM + 0.03)], 1, frame.weight * 1.5, GOLD);
      ctx.restore();
    }
  }

  /** The turn of the great wheel: the planets still apart, the years of the visitor, and a small tick of the works. */
  function wheelTurn(): number {
    const tick = reducedMotion ? 0 : 0.009 * Math.sin(seconds * 2.6);
    return look.apart + tick + (look.stage * (year - FIRST_YEAR) * TAU) / 600;
  }

  function paintWorks(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const { r } = look;
    const scale = zoom();
    const { weight, narrow } = frame;
    if (look.works > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(look.x, look.y, lerp(HUB - 0.012, SKY - 0.004, look.meet) * r, 0, TAU);
      ctx.clip();
      const turns = turnsOf(wheelTurn());
      for (const back of [true, false]) {
        for (const wheel of WHEELS) {
          if (Boolean(wheel.back) !== back) continue;
          put(ctx, art.wheel(wheel.key), on(look, [wheel.x, wheel.y]), palette(look.worksTone - (back ? 0.85 : 0)), { scale, turn: turns.get(wheel.key), alpha: look.works });
        }
      }
      if (look.meet > 0.01) {
        const [left, right] = WHEELS;
        const a = (turns.get('saturn') ?? 0) + Math.PI / 2;
        const b = (turns.get('jupiter') ?? 0) - (turnsOf(0).get('jupiter') ?? 0) - Math.PI / 2;
        const size = 1.35 * scale;
        const mark = (wheel: (typeof WHEELS)[number], angle: number, reach: number): Pt => on(look, [wheel.x + Math.sin(angle) * reach, wheel.y - Math.cos(angle) * reach]);
        const [sx, sy] = mark(left, a, 0.385);
        const [jx, jy] = mark(right, b, 0.222);
        put(ctx, art.small.saturn, [sx, sy], palette(2), { scale: size, alpha: look.meet });
        put(ctx, art.small.jupiter, [jx, jy], palette(2), { scale: size, alpha: look.meet });
      }
      ctx.restore();
    }
    if (look.shut > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(look.x, look.y, HUB * r, 0, TAU);
      ctx.clip();
      art.dial.leaves.forEach((leaf, index) => put(ctx, leaf, [look.x + (index ? 1 : -1) * (1 - look.shut) * HUB * r, look.y], palette(-0.2), { scale }));
      ctx.restore();
    }
    paintDoors(ctx);
    if (look.stage > 0.01) paintPips(ctx, look.stage);
    if (look.rose > 0.01) {
      const rose = group('rose');
      put(ctx, art.rose, middle(), palette(1), { scale: scale * lerp(0.3, 1, ease(clamp(look.rose))), turn: (1 - ease(clamp(look.rose))) * -0.8, alpha: rose.alpha });
    }
    paintLeaps(ctx);
    if (look.stage > 0.01) paintStage(ctx, look.stage);
    if (look.hand > 0.01) {
      const own = step === TURN_STEP && !tween ? year : look.handYear;
      const angle = angleOf(own);
      const colors = look.writer > 0 ? palette(2 * (1 - look.writer), false) : palette(2);
      put(ctx, look.stage > 0.5 ? art.planetHand : art.hand, middle(), colors, { scale, turn: angle, alpha: look.hand });
      put(ctx, art.small.boss, middle(), colors, { scale, alpha: look.hand });
      if (look.sun > 0.01) put(ctx, art.small.sun, at(angle, 0.755), colors, { scale: Math.max(scale, 0.85), turn: reducedMotion ? 0 : seconds * 0.22, alpha: look.sun * look.hand });
    }
    if (look.planet > 0.01) {
      const own = step === TURN_STEP && !tween ? year : look.handYear;
      const next = STOPS[current + 1];
      if (next && own >= STOPS[current].year && own < next.year - 80) {
        /* Follow the rim, turning the tip outward as it reaches the next door. */
        const start = angleOf(own) + 0.008;
        const end = angleOf(next.year);
        const bend = 0.073;
        const reach = Array.from({ length: 25 }, (_, i) => {
          const t = i / 24;
          return at(lerp(start, end - bend, t), 0.965 - 0.05 * (1 - t) ** 4);
        });
        for (let i = 1; i <= 8; i += 1) {
          const a = i * Math.PI / 16;
          reach.push(at(end - bend * (1 - Math.sin(a)), 0.965 + bend * (1 - Math.cos(a))));
        }
        const tip = reach[reach.length - 1];
        const way = end - Math.PI / 2 - 0.22;
        const barb = narrow ? 6 : 10;
        ctx.save();
        ctx.globalAlpha = look.planet * smooth(80, 148, next.year - own);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        stroke(ctx, reach, 1, weight * 1.6, GOLD, 3);
        stroke(ctx, [-1, 0, 1].map((side) => (side ? [tip[0] - Math.cos(way + side * 0.47) * barb, tip[1] - Math.sin(way + side * 0.47) * barb] as Pt : tip)), 1, weight * 1.7, GOLD, 3);
        ctx.restore();
      }
      put(ctx, art.small.saturn, at(angleOf(own), 0.755), palette(2), { scale: narrow ? 1.12 : 1.1, alpha: look.planet });
    }
    const crowns = group('crowns');
    if (crowns.alpha > 0.01) {
      for (const [index, when] of [60, 622, 1520].entries()) {
        const own = coming.has('crowns') ? smooth(index * 0.2, index * 0.2 + 0.5, crowns.reveal) : crowns.alpha;
        const [x, y] = at(angleOf(when), 0.98);
        put(ctx, art.small.crown, [x, y - (1 - own) * 14], palette(0.6, false), { alpha: own });
      }
    }
  }

  /** Both leaves swing past edge-on. The black opening is left empty when its figure comes out. */
  function paintDoors(ctx: CanvasRenderingContext2D): void {
    if (look.doors <= 0.01) return;
    const scale = zoom();
    const r = DOOR * look.r;
    const near = scale > 0.85;
    const leaf = near ? art.door.leaf : art.door.distant;
    for (let hour = 0; hour < 12; hour += 1) {
      const place = at(hour * 30 * DEG, DOORS);
      const index = (hour + 6) % 12;
      const share = index < STOPS.length ? open[index] * look.stage : 0;
      ctx.save();
      ctx.globalAlpha = look.doors;
      if (index === STOPS.length - 1 && look.stage > 0) {
        ctx.save();
        ctx.globalAlpha *= look.stage;
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = frame.weight * 1.7;
        ctx.beginPath();
        ctx.arc(place[0], place[1], 1.13 * r, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      const swing = Math.cos(ease(share) * 2.02);
      for (const side of [-1, 1]) {
        const hinge = place[0] + side * r * (0.85 + 0.15 * swing);
        put(ctx, leaf, [hinge, place[1]], doorPalette(index, look.caseTone + (near ? 0.33 : -0.1)), { scale, scaleX: -side * swing });
      }
      ctx.restore();
    }
    for (const ring of rings) {
      const t = clamp((lastDrawn - ring.start) / RING_MS);
      const place = at(angleOf(STOPS[ring.index].year), DOORS);
      for (const [lag, wide] of [[0, 2], [0.22, 1.2]] as const) {
        const k = clamp((t - lag) / (1 - lag));
        if (k <= 0 || k >= 1) continue;
        ctx.save();
        ctx.globalAlpha = (1 - k) * look.stage;
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = frame.weight * wide;
        ctx.beginPath();
        ctx.arc(place[0], place[1], r * lerp(1.16, 2.1, 1 - (1 - k) ** 2), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const circuits = (): number => {
    const since = STOPS[current].year;
    return clamp((Math.min(year, LAST_STOP) - since) / CIRCUIT, 0, 10);
  };

  /** Keep all ten circuit marks on the half of the dial swept by Saturn, clear of the raised stage. */
  function paintPips(ctx: CanvasRenderingContext2D, alpha: number): void {
    const done = circuits();
    const r = 0.485;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let pip = 0; pip < 10; pip += 1) {
      const a = (pip * 18 - 176) * DEG;
      const b = (pip * 18 - 164) * DEG;
      const full = done >= pip + 1;
      const part = clamp(done - pip);
      const curve = (from: number, to: number): Pt[] => Array.from({ length: 9 }, (_, index) => at(lerp(from, to, index / 8), r));
      ctx.lineCap = 'butt';
      stroke(ctx, curve(a, b), 1, frame.weight * (frame.narrow ? 2.2 : 3), palette(-0.4).line, 3);
      if (part > 0.02) stroke(ctx, curve(a, lerp(a, b, part)), 1, frame.weight * (frame.narrow ? 3 : 4.4), full ? GOLD : palette(1.8).line);
    }
    ctx.restore();
  }

  /** The stage sits high and just right of the axle, outside the entire sweep of the hand. */
  function scrollAt(dial: Look) {
    const stop = STOPS[current];
    const left = (current === 0 ? 0.07 : current === 1 ? -0.035 : -0.28) * dial.r;
    const right = 0.8 * dial.r;
    const wing = Math.min(8, 0.05 * dial.r);
    const padding = frame.narrow ? 5 : 7;
    const room = right - left - 2 * (wing + padding);
    const full = `${stop.mark}: ${stop.name}`;
    const choices = frame.narrow ? [] : [full, `${stop.mark}: ${stop.short}`];
    const words = choices.find((name) => estimateTextWidth(name, 13) <= room) ?? stop.short;
    const size = clamp(Math.floor(room / estimateTextWidth(words, 1)), 13, labelSize());
    const lift = Math.max(0.095 * dial.r, size * 1.03);
    const half = estimateTextWidth(words, size) / 2 + padding;
    const offset = clamp(0.32 * dial.r, left + half + wing, right - half - wing);
    return { cx: dial.x + offset, cy: dial.y + 0.155 * dial.r + lift, half, wing, words, size };
  }

  function paintStage(ctx: CanvasRenderingContext2D, alpha: number): void {
    const t = came < 0 ? 1 : clamp((lastDrawn - came) / COME_MS);
    const scale = zoom();
    const foot: Pt = on(look, [0.33, 0.155]);
    const small = art.smallSize / art.stageSize;
    const show = (index: number, share: number): void => {
      if (index < 0 || share <= 0.02) return;
      const plate = art.figure(index);
      if (!plate) return;
      const [x, y] = at(angleOf(STOPS[index].year), DOORS);
      const k = ease(share);
      put(ctx, plate, [lerp(x, foot[0], k), lerp(y + 0.8 * DOOR * look.r, foot[1], k)], palette(index === STOPS.length - 1 ? 0.95 : 1), { scale: scale * lerp(small, 1, k), alpha: alpha * smooth(0, 0.25, share) });
    };
    if (t < 1 && before >= 0) {
      const previous = art.figure(before);
      if (previous) put(ctx, previous, foot, palette(1), { scale, alpha: alpha * (1 - smooth(0, 0.4, t)) });
    }
    show(current, smooth(before < 0 ? 0 : 0.15, 1, t));
    /* a scroll for the name */
    const { cx, cy, half, wing, size } = scrollAt(look);
    const high = size * 0.82;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = BLACK;
    ctx.strokeStyle = palette(1.75).line;
    ctx.lineWidth = frame.weight * 1.2;
    ctx.lineJoin = 'round';
    for (const side of [-1, 1]) {
      const x = cx + side * half;
      ctx.beginPath();
      ctx.moveTo(x - side * 4, cy - high + 4);
      ctx.lineTo(x + side * wing, cy - high + 4);
      ctx.lineTo(x + side * wing * 0.35, cy + 4);
      ctx.lineTo(x + side * wing, cy + high + 4);
      ctx.lineTo(x - side * 4, cy + high + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.rect(cx - half, cy - high, half * 2, high * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function paintLeaps(ctx: CanvasRenderingContext2D): void {
    const { weight } = frame;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const land = (points: readonly Pt[], share: number, color: string): void => {
      if (share < 0.98) return;
      const [x, y] = points[points.length - 1];
      const [px, py] = points[points.length - 4];
      const way = Math.atan2(y - py, x - px);
      const barb = frame.narrow ? 8 : 13;
      const wing = (side: number): Pt => [x - Math.cos(way + side * 0.53) * barb, y - Math.sin(way + side * 0.53) * barb];
      stroke(ctx, [wing(-1), [x, y], wing(1)], 1, weight * 2.15, color, 2);
    };
    const tick = (when: number, color: string, low = SKY + 0.005, high = RIM + 0.03): void => stroke(ctx, [at(angleOf(when), low), at(angleOf(when), high)], 1, weight * 2.2, color, 2);
    if (look.older > 0.01) {
      const { alpha, reveal } = group('older');
      ctx.globalAlpha = alpha;
      /* the ninety-seven years on the ring itself */
      const span = Array.from({ length: 17 }, (_, index) => at(lerp(angleOf(1693), angleOf(LAST_STOP), index / 16), RIM - 0.045));
      ctx.lineCap = 'butt';
      stroke(ctx, span, reveal, look.r * 0.055, GOLD);
      ctx.lineCap = 'round';
      for (const when of [1414, 1693, LAST_STOP]) tick(when, GOLD);
      /* from the meeting of the planets a ray runs to its year and on to the name of the year */
      stroke(ctx, [at(angleOf(1693), 0.14), at(angleOf(1693), lerp(0.14, RAY, reveal))], 1, weight * 1.9, GOLD, 4);
      const points = leapOver(look, 1414, LAST_STOP, 0.27);
      stroke(ctx, points, reveal, weight * 1.9, GOLD, 3);
      land(points, reveal, GOLD);
    }
    if (look.leap > 0.01) {
      const { alpha, reveal } = group('leap');
      ctx.globalAlpha = alpha;
      const own = look.meet;
      if (own < 0.99) {
        ctx.globalAlpha = alpha * (1 - own);
        const [wx, wy] = writerAt(art);
        const [qx, qy] = art.writer.quill;
        const points = leapOfPen(look, [wx + qx, wy + qy]);
        stroke(ctx, points, reveal, weight * 1.9, GOLD, 4);
        const angle = angleOf(LAST_YEAR);
        const top = at(angle, RIM + 0.03);
        const foot = at(angle, SKY - 0.02);
        ctx.lineCap = 'butt';
        stroke(ctx, [top, foot], 1, weight * 5, GOLD, 4);
        const diamond: Pt[] = [[0, -4], [4, 0], [0, 6], [-4, 0], [0, -4]].map(([x, y]) => [foot[0] + weight * x, foot[1] + weight * y]);
        stroke(ctx, diamond, 1, weight * 2, GOLD, 3);
        ctx.lineCap = 'round';
        land(points, reveal, GOLD);
      }
      if (own > 0.01) {
        ctx.globalAlpha = alpha * own;
        tick(1558, INK);
        const points = leapOver(look, 1558, LAST_YEAR, 0.11);
        stroke(ctx, points, own, weight * 1.6, INK, 3);
      }
    }
    ctx.restore();
  }

  function paintFront(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const share = group('writer');
    if (share.alpha > 0.01 && look.great <= 0.01) put(ctx, art.writer.plate, writerAt(art), palette(1), share);
    const crank = group('cardinal');
    if (crank.alpha > 0.01) put(ctx, art.cardinal.plate, cardinalAt(art), palette(1), crank);
    if (look.older > 0.01) {
      const { plate, radius } = art.glass;
      put(ctx, plate, glassAt(look, radius), palette(1), { alpha: smooth(0.4, 0.84, look.older) });
    }
    if (look.great > 0.01) paintGreat(ctx);
  }

  /** The second fish leaves the ring and grows; the current runs round it. */
  function paintGreat(ctx: CanvasRenderingContext2D): void {
    const grown = ease(clamp(look.great * 1.25));
    const long = art.greatLong;
    const half = long * 0.19;
    const [gx, gy] = greatAt(frame);
    const [rx, ry] = at(angleOf(1830), 0.755);
    const small = (0.84 * look.r) / long;
    const scale = lerp(small, 1, grown);
    const fading = coming.has('great') || look.great >= 1 ? smooth(0, 0.15, look.great) : look.great;
    const sway = reducedMotion ? 0 : 0.012 * half * Math.sin(seconds * 0.9);
    const x = lerp(rx, gx, grown);
    const y = lerp(ry, gy, grown) + sway;
    const water = smooth(0.55, 1, look.great) * fading;
    if (water > 0.01) {
      ctx.save();
      ctx.lineCap = 'round';
      const count = frame.narrow ? 2 : 3;
      for (const side of [-1, 1]) {
        for (let row = 0; row < count; row += 1) {
          const off = half * (1.16 + row * 0.17);
          const from = x - long * (0.12 - row * 0.05) + (side < 0 ? 0.08 * long : 0);
          const to = x + long * (0.62 - row * 0.05);
          const points: Pt[] = Array.from({ length: 61 }, (_, index) => {
            const t = index / 60;
            const px = lerp(from, to, t);
            const u = clamp((x + long / 2 - px) / (long * 0.8));
            const round = Math.sin(Math.PI * u ** 0.72);
            const drift = reducedMotion ? 0 : seconds * 1.4;
            return [px, y + side * (half * 0.22 * (row + 1) + (off - half * 0.22 * (row + 1)) * round) + 1.6 * Math.sin(px * 0.045 - drift + row * 1.9)] as Pt;
          });
          ctx.globalAlpha = water * (1 - row * 0.12);
          const cut = Math.floor(points.length * (0.12 + 0.05 * ((row * 5) % 3)));
          stroke(ctx, points.slice(cut, points.length - Math.floor(cut * 0.6)), 1, frame.weight * (1.1 - row * 0.12), palette(0.2 - row * 0.15).line, 5);
        }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = fading;
    ctx.translate(x, y);
    ctx.scale(-scale, scale);
    ctx.translate(-long / 2, 0);
    art.great.plate.draw(ctx, palette(lerp(0.3, 2, grown)));
    art.great.links.draw(ctx, palette(1));
    art.great.stars.draw(ctx, palette(1));
    ctx.restore();
    const guest = smooth(0.6, 1, look.great) * fading;
    const { plate, size } = art.guest;
    put(ctx, plate, [x + 0.076 * long - 0.27 * size, y + 0.64 * half], palette(1), { alpha: guest, scale });
    /* his words leave through the mouth of the fish */
    if (guest > 0.01) {
      ctx.save();
      ctx.globalAlpha = guest;
      ctx.lineCap = 'round';
      for (let row = -1; row <= 1; row += 1) {
        const start = x + long * 0.515;
        const reach = Math.min(frame.width - start - 6, long * 0.15) * (row ? 0.82 : 1);
        const points: Pt[] = Array.from({ length: 25 }, (_, index) => {
          const t = index / 24;
          return [start + reach * t, y + half * 0.08 + row * half * lerp(0.05, 0.26, t) + half * 0.045 * Math.sin(t * 13 - (reducedMotion ? 0 : seconds * 2) + row)] as Pt;
        });
        if (reach > 8) stroke(ctx, points, 1, frame.weight * 1.7, GOLD, 3);
      }
      ctx.restore();
    }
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
      'stroke-width': frame.narrow ? 4 : 5,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'data-label': key,
    });
    if (node.textContent !== entry.text) node.textContent = entry.text;
  }

  /** The labels of a step belong to its finished picture, so they are set once for each size. */
  function drawLabels(): void {
    const normal = labelSize();
    const field = new LabelField();
    stepLayers.forEach((layer, index) => {
      if (index === TURN_STEP) return;
      field.reset(frame.width, frame.height, frame.narrow ? 4 : 8);
      layer.begin();
      if (index === 5) {
        const { bracket } = crownColumn(frame, looks[index], normal);
        layer.shape('bracket', 'path', { d: bracket, fill: 'none', stroke: SOFT, 'stroke-width': 1 });
      }
      for (const lead of leadsOf(index, frame, looks[index], normal, art)) {
        const line2 = { x1: lead.from[0], y1: lead.from[1], x2: lead.to[0], y2: lead.to[1] };
        layer.shape(`lead-back-${lead.key}`, 'line', { ...line2, stroke: BLACK, 'stroke-width': 4 });
        layer.shape(`lead-${lead.key}`, 'line', { ...line2, stroke: lead.color, 'stroke-width': 1.1 });
        layer.shape(`lead-end-${lead.key}`, 'circle', { cx: lead.to[0], cy: lead.to[1], r: frame.narrow ? 1.8 : 2.4, fill: lead.color });
      }
      for (const spec of labelsOf(index, frame, looks[index], art, normal)) {
        const size = spec.size ?? normal;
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
        field.block({ x0: box.x0 - 6, y0: box.y0 - 1, x1: box.x1 + 6, y1: box.y1 + 1 });
        spec.lines.forEach((entry, row) => text(layer, row ? `${spec.key}-${row + 1}` : spec.key, entry, { ...best, y: best.y + row * (size + 3) }, size));
      }
      layer.end();
    });
    drawTurnLabels();
  }

  /** Put each year just outside the door so it leaves the seam and both handles clear. */
  function drawTurnLabels(): void {
    const layer = stepLayers[TURN_STEP];
    const goal = looks[TURN_STEP];
    const size = labelSize();
    const roomy = !frame.narrow && frame.width >= 700;
    layer.begin();
    STOPS.forEach((stop, index) => {
      const [x, y] = on(goal, polar(angleOf(stop.year), DOORS));
      const passed = year >= stop.year - 0.5;
      const color = stop.figure ? INK : palette(0.21).line;
      if (!passed || (roomy && index !== current) || stop.year === LAST_STOP) {
        const side = DOOR * (passed ? 1.32 : 1.16) * goal.r + (frame.narrow ? 4 : 8);
        const words = passed && index !== current ? `${stop.mark}: ${stop.short}` : stop.mark;
        const offset = index === 0 ? 0.133 : index === STOPS.length - 1 ? -0.1 : 0;
        const width = estimateTextWidth(words, size);
        if (passed && width + 4 > x - side && index !== current) {
          const spot = { x: x - side, y: y - size * 0.25, anchor: 'end' } as const;
          text(layer, `door-${index}`, { text: stop.mark, color }, spot, size);
          text(layer, `name-${index}`, { text: stop.short, color }, { ...spot, y: spot.y + size + 3 }, size);
        } else {
          const spot: Spot = !passed && !stop.figure && !frame.narrow
            ? { x, y: y - side, anchor: 'middle' }
            : { x: Math.max(x - side, width + 3), y: y + offset * goal.r + size * 0.36, anchor: 'end' };
          text(layer, `door-${index}`, { text: words, color }, spot, size);
        }
      }
    });
    const scroll = scrollAt(goal);
    text(layer, 'caption', { text: scroll.words, color: INK }, { x: scroll.cx, y: scroll.cy + scroll.size * 0.35, anchor: 'middle' }, scroll.size);
    text(layer, 'planet', { text: 'Saturn', color: GOLD }, saturnLabel(goal, year, size), size);
    const count = frame.narrow ? ['ten circuits:', '300 years'] : ['ten circuits: 300 years'];
    const edge = frame.narrow ? frame.width - 7 : goal.x + 1.38 * goal.r;
    count.forEach((word, row) => text(layer, `period-${row}`, { text: word, color: SOFT }, {
      x: edge, y: frame.height - (frame.narrow ? 9 : 16) - (count.length - 1 - row) * (size + 3), anchor: 'end',
    }, size));
    if (year >= LAST_YEAR - 0.5) {
      const [x, y] = on(goal, polar(0, DOORS));
      /* above the door at one o'clock, on a phone in the corner beside it */
      const words = frame.narrow ? ['1792:', 'new calendar'] : ['1792: the new calendar'];
      const place: Spot = frame.narrow ? { x: frame.width - 6, y: size + 4, anchor: 'end' } : { x: x + DOOR * 1.16 * goal.r + 10, y: Math.max(size + 3, y - 0.105 * goal.r), anchor: 'start' };
      words.forEach((word, row) => text(layer, `new-${row}`, { text: word, color: GOLD }, { ...place, y: place.y + row * (size + 3) }, size));
      const [tx, ty] = on(goal, polar(angleOf(LAST_YEAR), RIM));
      layer.shape('new-tick', 'path', { d: `M${tx.toFixed(1)} ${(ty + 0.12 * goal.r).toFixed(1)}V${ty.toFixed(1)}`, stroke: GOLD, 'stroke-width': 2, fill: 'none' });
    }
    layer.end();
  }

  const shareOf = (index: number): number => (index === step ? labelShare : index === leaving.step ? leaving.share : 0);

  function showLabels(): void {
    stepLayers.forEach((layer, index) => layer.show(shareOf(index)));
    const live = step === TURN_STEP && !tween;
    handle.hidden = !live;
    if (live) {
      const [x, y] = at(angleOf(year), 0.755);
      handle.style.left = `${Math.round(x)}px`;
      handle.style.top = `${Math.round(y)}px`;
    }
  }

  /* ---------- words ---------- */

  function sayYear(): [string, string] {
    const whole = Math.round(year);
    if (whole >= LAST_YEAR) return ['Sept. 22, 1792.', 'The Revolution counts its years from here, three years after the last stroke.'];
    const stop = STOPS[current];
    if (Math.abs(whole - stop.year) <= 1) return [stop.date.endsWith('.') ? stop.date : `${stop.date}.`, stop.text];
    const next = STOPS[Math.min(STOPS.length - 1, current + 1)];
    const done = Math.floor(circuits() + 0.001);
    const date = whole < 0 ? `${-whole} B.C.` : `A.D. ${Math.max(1, whole)}`;
    return [date.endsWith('.') ? date : `${date}.`, `Saturn has gone around ${done} of 10 times. The next stroke falls in ${next.year}.`];
  }

  function updateWords(): void {
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    root.classList.toggle('is-turnable', step === TURN_STEP);
    const [name, words] = step === TURN_STEP ? sayYear() : READOUTS[step];
    if (lineName.textContent !== name) lineName.textContent = name;
    if (lineText.textContent !== words) lineText.textContent = words;
    handle.setAttribute('aria-valuenow', String(Math.round(year)));
    handle.setAttribute('aria-valuetext', `${name} ${words}`);
    if (step === TURN_STEP) root.setAttribute('data-year', String(Math.round(year)));
    else root.removeAttribute('data-year');
  }

  /* ---------- turning Saturn ---------- */

  function setYear(value: number): void {
    const next = clamp(value, FIRST_YEAR, LAST_YEAR);
    const forward = next > year;
    year = next;
    let reached = 0;
    STOPS.forEach((stop, index) => {
      if (year >= stop.year - 0.5) reached = index;
    });
    if (reached !== current) {
      before = current;
      if (forward && !reducedMotion) {
        for (let index = current + 1; index <= reached; index += 1) rings.push({ index, start: lastDrawn || now() });
      }
      current = reached;
      came = reducedMotion ? -1 : lastDrawn || now();
    }
    if (reducedMotion) settleDoors();
    drawTurnLabels();
    updateWords();
  }

  function settleDoors(): void {
    STOPS.forEach((stop, index) => {
      open[index] = year >= stop.year - 0.5 ? 1 : 0;
    });
    rings = [];
    came = -1;
  }

  function travelTo(value: number): void {
    handled = true;
    const goal = clamp(value, FIRST_YEAR, LAST_YEAR);
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      travel = null;
      setYear(goal);
      paint();
      return;
    }
    const long = Math.abs(goal - year) < 10 ? 260 : clamp(Math.abs(goal - year) * 1.9, 420, 1700);
    travel = { from: year, to: goal, start: -1, long };
    request();
  }

  /** The next place of the series before or after a year. */
  function placeFrom(value: number, way: number): number {
    const places = [...STOPS.map((stop) => stop.year), LAST_YEAR];
    return (way > 0 ? places.find((place) => place > value + 0.5) : places.reverse().find((place) => place < value - 0.5)) ?? value;
  }

  const stopNear = (value: number): number | null => STOPS.find((stop) => Math.abs(stop.year - value) <= 32)?.year ?? null;

  /** The year under a finger; beyond twelve o'clock the hand holds at 1789 and then gives way to 1792. */
  function yearAt(event: MouseEvent): { value: number; reach: number; empty?: boolean } {
    const box = picture.getBoundingClientRect();
    const dx = event.clientX - box.left - look.x;
    const dy = event.clientY - box.top - look.y;
    let angle = Math.atan2(dx, -dy);
    if (angle > Math.PI / 2) angle -= TAU;
    const reach = Math.hypot(dx, dy) / look.r;
    if (angle < -Math.PI) return { value: FIRST_YEAR, reach, empty: true };
    if (angle > 6 * DEG) return { value: LAST_YEAR, reach, empty: true };
    if (angle > -1.5 * DEG) return { value: LAST_STOP, reach };
    return { value: yearOf(angle), reach };
  }

  /* ---------- time ---------- */

  function paint(only?: 'quiet'): void {
    const [back, clock, works, front] = contexts;
    lastDrawn = lastDrawn || now();
    if (only === 'quiet') {
      if (works && (step === 0 || step === 2 || step === TURN_STEP)) paintWorks(works);
      if (back && (step === 1 || step === 4 || step === 5)) paintBack(back);
      if (front && step === 5) paintFront(front);
      return;
    }
    if (back) paintBack(back);
    if (clock) paintClock(clock);
    if (works) paintWorks(works);
    if (front) paintFront(front);
    showLabels();
  }

  function advance(time: number): 'all' | 'works' | null {
    let busy: 'all' | 'works' | null = null;
    if (tween) {
      if (tween.start < 0) tween.start = time;
      const t = clamp((time - tween.start) / tween.long);
      const { from, to } = tween;
      const k = ease(t);
      for (const key of Object.keys(to) as (keyof Look)[]) look[key] = lerp(from[key], to[key], k);
      const arriving = clamp((t - 0.2) / 0.8);
      const going = clamp(1 - t / 0.36);
      for (const name of GROUPS) {
        if (to[name] > from[name]) look[name] = arriving;
        else if (to[name] < from[name]) look[name] = from[name] * going;
      }
      labelShare = smooth(0.66, 1, t);
      leaving.share = leaving.from * clamp(1 - t / 0.2);
      if (t >= 1) {
        tween = null;
        coming.clear();
        look = { ...to };
        labelShare = 1;
      }
      busy = 'all';
    }
    if (travel) {
      if (travel.start < 0) travel.start = time;
      const t = clamp((time - travel.start) / travel.long);
      const goal = travel;
      setYear(t >= 1 ? goal.to : lerp(goal.from, goal.to, smooth(0, 1, t)));
      if (t >= 1) travel = null;
      busy = busy ?? 'works';
    }
    if (step === TURN_STEP) {
      const pace = (last ? Math.min(60, time - last) : 16) / DOOR_MS;
      STOPS.forEach((stop, index) => {
        const goal = year >= stop.year - 0.5 ? 1 : 0;
        if (open[index] === goal) return;
        open[index] = goal > open[index] ? Math.min(goal, open[index] + pace) : Math.max(goal, open[index] - pace);
        busy = busy ?? 'works';
      });
      if (came >= 0) {
        if (time - came > COME_MS) came = -1;
        busy = busy ?? 'works';
      }
      if (rings.length) {
        rings = rings.filter((ring) => time - ring.start < RING_MS);
        busy = busy ?? 'works';
      }
    }
    return busy;
  }

  function onFrame(time: number): void {
    raf = 0;
    if (disposed) return;
    const busy = advance(time);
    const passed = last ? Math.min(80, time - last) : 0;
    if (busy || (hand.held && !reducedMotion)) {
      seconds += passed / 1000;
      last = time;
      lastDrawn = time;
      if (busy === 'all') paint();
      else {
        const works = contexts[2];
        if (works) paintWorks(works);
        showLabels();
      }
    } else if (!reducedMotion && time - last >= 32) {
      seconds += passed / 1000;
      last = time;
      lastDrawn = time;
      paint('quiet');
    }
    if (busy || (!reducedMotion && (hand.held || visible))) request();
    else last = 0;
  }

  function request(): void {
    if (raf || disposed || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  function rest(): void {
    tween = null;
    travel = null;
    coming.clear();
    look = { ...looks[step] };
    labelShare = 1;
    leaving = { step: -1, from: 0, share: 0 };
    settleDoors();
  }

  function goTo(index: number): void {
    const from = step;
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    travel = null;
    if (step === TURN_STEP && !handled) {
      year = FIRST_YEAR;
      current = 0;
      before = -1;
    }
    drawTurnLabels();
    updateWords();
    looks[TURN_STEP].handYear = year;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    coming = new Set(GROUPS.filter((name) => looks[step][name] > look[name]));
    leaving = { step: from, from: labelShare, share: labelShare };
    labelShare = 0;
    tween = { from: { ...look }, to: looks[step], start: -1, long: TWEEN_MS };
    request();
  }

  /* ---------- events ---------- */

  /** A tap on a door or on the ring calls the hand to that place. Only a whole tap counts: a finger that scrolls the page turns nothing. */
  function onTap(event: MouseEvent): void {
    if (letGo) {
      /* the end of a drag is no tap */
      letGo = false;
      return;
    }
    if (hand.held || event.target === handle || handle.hidden || tween) return;
    const { value, reach } = yearAt(event);
    if (reach < 0.5 || reach > 1.5) return;
    const door = reach > RIM ? STOPS.reduce((best, stop) => (Math.abs(stop.year - value) < Math.abs(best.year - value) ? stop : best)).year : value;
    travelTo(value === LAST_YEAR && reach > RIM && event.clientX - picture.getBoundingClientRect().left - look.x < 0.3 * look.r ? LAST_STOP : door);
    takeFocus();
  }

  /** The keys work at once after a tap; the ring that marks the focus waits for the first key. */
  function takeFocus(): void {
    root.classList.add('by-pointer');
    handle.focus({ preventScroll: true });
  }

  const hand = followPointer(picture, {
    press(event) {
      letGo = false;
      if (event.target !== handle || handle.hidden || tween) return null;
      handled = true;
      travel = null;
      root.classList.add('is-turning');
      takeFocus();
      if (!reducedMotion) request();
      return { x: event.clientX, y: event.clientY, moved: false };
    },
    move(event, grip) {
      if (!grip.moved && Math.hypot(event.clientX - grip.x, event.clientY - grip.y) < 5) return;
      grip.moved = true;
      const { value, empty } = yearAt(event);
      /* a finger that crosses the empty half of the dial does not throw the hand from one end to the other */
      if (empty && Math.abs(value - year) > 1000) return;
      const near = value > LAST_STOP ? undefined : STOPS.find((stop) => Math.abs(stop.year - value) <= 7);
      setYear(near ? near.year : value);
      if (reducedMotion) paint();
      else request();
    },
    release(grip, up) {
      root.classList.remove('is-turning');
      if (!up) return;
      letGo = true;
      if (!grip.moved) {
        /* a tap on Saturn itself lets him run on to the next stroke */
        travelTo(placeFrom(year, 1));
        return;
      }
      const near = year > LAST_STOP + 0.5 ? null : stopNear(year);
      if (near !== null && near !== year) travelTo(near);
      else if (reducedMotion) paint();
      else request();
    },
  });

  function onKey(event: KeyboardEvent): void {
    if (handle.hidden || tween) return;
    root.classList.remove('by-pointer');
    const ahead = travel ? travel.to : year;
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    let next: number | null = null;
    if (way && event.shiftKey) next = ahead + way * CIRCUIT;
    else if (way) next = placeFrom(ahead, way);
    else if (event.key === 'PageUp') next = ahead + 100;
    else if (event.key === 'PageDown') next = ahead - 100;
    else if (event.key === 'Home') next = FIRST_YEAR;
    else if (event.key === 'End') next = LAST_YEAR;
    if (next === null) return;
    event.preventDefault();
    travelTo(next);
  }

  picture.addEventListener('click', onTap);
  handle.addEventListener('keydown', onKey);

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
  } else if (typeof window !== 'undefined') window.addEventListener('resize', onResize);

  /** The clock rests while the picture is out of sight. */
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
    /* at the start the hand still stands at the birth of Christ */
    look = { ...look, handYear: 1 };
    labelShare = 0;
    tween = { from: { ...look }, to: looks[0], start: -1, long: OPENING_MS };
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
        hand.drop();
        rest();
        paint();
      } else request();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tween = null;
      travel = null;
      hand.dispose();
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      picture.removeEventListener('click', onTap);
      handle.removeEventListener('keydown', onKey);
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createStarClockScene;

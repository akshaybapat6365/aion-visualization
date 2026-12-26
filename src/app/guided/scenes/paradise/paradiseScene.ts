import './paradise.css';

import { BLACK, GOLD, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, estimateTextWidth, followPointer } from '../../sceneKit';
import type { Box, LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { bird, boat, deer, poseAt } from './beasts';
import { Plate, TAU, clamp, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { bush, cypress, greatTree, hill, palm, roundTree } from './flora';
import type { GreatTree } from './flora';
import { labelsOf } from './labels';
import { circleOf, drawCross, drawGrass, drawOcean, drawPool, drawRay, drawRiver, drawTies, drawWall, goldPath, star, starPath, tower, wayLine } from './paint';
import type { Glint } from './paint';
import { halves, jethro, king, kneelingKing, miriam, moses, seeker, zipporah } from './people';
import { drawIron, father, filings, gate, iota, stone } from './signs';
import type { Sense, Stone } from './signs';
import { Chest, Stamp, palette } from './stamps';
import { FLIGHT, Walk, shipAt } from './walk';
import { BORDER, CIRCLE, DRAWS_STEPS, FLOCK, GARDEN_FLOCK, GARDEN_HERD, GATE_CIRCLE, GROUPS, HERD, KING_GATE, KING_START, MAN_PLACE, POOL_PLACE, SHIPS, SPARKS, STEP_COUNT, TREE_PLACE, WALK_STEP, circlePoint, familyOf, frameOf, grassOf, groundAt, looksOf, plantsOf, project } from './world';
import type { Blade, Frame, Group, Look, Plant } from './world';

const TWEEN_MS = 1150;
const LAST_TWEEN_MS = 1500;

/** Short enough for two lines on a small phone, so that the page does not move from step to step. */
const READOUTS: readonly (readonly [string, string])[] = [
  ['One magnet, three forms.', 'Water, serpent and light each draw what belongs to them.'],
  ['', ''],
  ['Enclosed.', 'The sleeping Father is the dark ocean around the garden.'],
  ['Four rivers.', 'Three of them are eye, ear and nose. The fourth, in gold, is the mouth.'],
  ['The one divides.', 'The stone opens into man and woman, and four people stand around them.'],
  ['One small stroke.', 'The garden is now one gold point. The soul, a light, circles around it.'],
];

const SUMMARIES: readonly string[] = [
  'A gold stone, a magnet, draws iron nails and a ring. Three sects gave it three forms. A doe and a stag drink the water of Paradise. A serpent, the Son, draws the divine part of a man to itself, and light, the Logos, draws a spark up out of a dark pool.',
  'A small king, the ego, walks in the walled garden and thinks he is the highest. The nearest doe and birds turn their backs on him. Deer, birds and even the ships on the ocean face the gold stone in the middle, the self.',
  'The garden from above, with a circle and a cross, a picture of wholeness. The dark ocean around it is a sleeping face, the unconscious. Above a dashed line is nothing: psychology cannot decide about God.',
  'From Eden, the brain, four rivers run to four gates in the wall. These show an eye, an ear, a nose and, in gold, a mouth for food and prayer. Together they are the Original Man.',
  'The stone splits, and a man and a woman rise from it in gold: the one divides, and consciousness begins. A square around them joins Moses, his wife Zipporah, his sister Miriam and the wise old man Jethro.',
  'In the dark ocean a single fine gold stroke, the Greek letter iota, stands for the whole Man as a point. A white light, the soul, leaves a fading trail as it circles its center. Small gold sparks lie in the water.',
];

const SENSES: readonly (readonly [Sense, number, number])[] = [['eye', 0, -1.03], ['ear', -1.03, 0], ['nose', 1.03, 0], ['mouth', 0, 0.97]];
const FAMILY = [['moses', moses], ['zipporah', zipporah], ['miriam', miriam], ['jethro', jethro]] as const;
const ORBIT = 0.285;
const SOUL_START = 0.62;
/** Seconds the light needs for one way round. */
const ROUND = 17;

const createParadiseScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let frame: Frame = frameOf(640, 460);
  let looks = looksOf(frame);
  let look: Look = { ...looks[step] };
  /** Groups that are being drawn; all others only change their strength. */
  let coming = new Set<Group>();
  let tween: { from: Look; to: Look; start: number; long: number } | null = null;
  let labelShare = 1;
  let leaving = { step: -1, from: 0, share: 0 };

  let plants: Plant[] = [];
  let tufts: Blade[] = [];
  let clearings: Box[] = [];
  let walk = new Walk([]);
  let shownWords = '';

  let raf = 0;
  let last = 0;
  let seconds = 0;
  let ironStart = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;
  let warming: ReturnType<typeof setTimeout> | null = null;

  const chest = new Chest();
  let trees = new Map<string, { tree: GreatTree; stamps: Stamp[] }>();
  let stones = new Map<string, { stone: Stone; stamps: Stamp[]; size: number }>();
  let sleeper: { plate: Plate; stamp: Stamp } | null = null;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'paradise';
  const picture = document.createElement('div');
  picture.className = 'paradise__picture';
  const canvases = ['ocean', 'land', 'water', 'garden'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'paradise__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-canvas', name);
    picture.appendChild(canvas);
    return canvas;
  });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'paradise__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const sparkLayer = new Layer(svg, 'sparks');
  const ironLayer = new Layer(svg, 'iron');
  const handleLayer = new Layer(svg, 'handle');
  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const kingLayer = new Layer(svg, 'king');
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'paradise__king';
  handle.textContent = 'The small king, the ego. Move him with the arrow keys.';
  picture.appendChild(handle);
  const line = document.createElement('p');
  line.className = 'paradise__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the king and the sentence still work. */
  const contexts = canvases.map((canvas) => (typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d')));

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    looks = looksOf(frame);
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    for (const canvas of canvases) {
      canvas.width = Math.round(width * pixels);
      canvas.height = Math.round(height * pixels);
    }
    plants = plantsOf(!frame.narrow);
    tufts = grassOf(frame.narrow ? 120 : 210);
    const garden = looks[WALK_STEP];
    clearings = HERD.map(({ x, z, kind, size }) => {
      const [px, py, scale] = project(garden, x, z);
      const long = size * scale;
      return { x0: px - long * (x > 0 ? 1.37 : 0.78), x1: px + long * (x > 0 ? 0.78 : 1.37), y0: py - long * (kind === 'stag' ? 2.2 : 1.58), y1: py + long * 0.13 };
    });
    for (const [x, z] of FLOCK) {
      const [px, py, scale] = project(garden, x, z);
      clearings.push({ x0: px - 0.08 * scale, x1: px + 0.08 * scale, y0: py - 0.06 * scale, y1: py + 0.012 * scale });
    }
    const before = walk;
    walk = new Walk(tufts);
    walk.king = before.king;
    walk.goal = before.goal;
    walk.walked = before.walked;
    walk.held = before.held;
    walk.facing = before.facing;
    chest.empty();
    trees = new Map();
    stones = new Map();
    sleeper = null;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    drawLabels();
  }

  const labelSize = (): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);

  /* ---------- things ---------- */

  const makers: Record<Plant['kind'], (size: number, seed: number, weight: number) => Plate> = { round: roundTree, cypress, palm, bush, hill };

  /** Plants grow paler with distance. */
  const toneOf = ({ z }: Plant): number => (z < -0.45 ? 0.2 : z < 0.15 ? 0.32 : 0.42);

  function plantStamp(plant: Plant, size: number, tone: number): { stamp: Stamp; scale: number } {
    return chest.take(`${plant.kind}-${plant.seed}`, size, tone, (px) => makers[plant.kind](px, plant.seed, frame.weight * (px < 40 ? 0.86 : 1)));
  }

  function treeStamps(size: number, serpent: boolean): { stamps: Stamp[]; scale: number; mouth: Pt } {
    const large = size > 0.3 * frame.unit;
    const nominal = large ? looks[0].tree : size > 0.12 * frame.unit ? looks[1].tree : looks[2].tree;
    const key = `${Math.round(nominal)}-${serpent}`;
    let entry = trees.get(key);
    if (!entry) {
      const tree = greatTree(nominal, frame.weight, serpent);
      entry = { tree, stamps: [new Stamp(tree.behind, 1), new Stamp(tree.tree, large ? 0.86 : 0.62), new Stamp(tree.serpent, 1)] };
      trees.set(key, entry);
    }
    return { stamps: entry.stamps, scale: size / nominal, mouth: entry.tree.mouth };
  }

  function stoneStamps(size: number): { stamps: Stamp[]; scale: number } {
    const sizes = looks.slice(0, 5).map((each) => each.stone);
    let nominal = sizes[0];
    for (const each of sizes) if (Math.abs(Math.log(each / size)) < Math.abs(Math.log(nominal / size))) nominal = each;
    const key = String(Math.round(nominal));
    let entry = stones.get(key);
    if (!entry) {
      const made = stone(nominal, frame.weight);
      entry = { stone: made, stamps: [new Stamp(made.left, 2), new Stamp(made.right, 2), new Stamp(made.water, 1), new Stamp(made.left, 0), new Stamp(made.right, 0)], size: nominal };
      stones.set(key, entry);
    }
    return { stamps: entry.stamps, scale: size / entry.size };
  }

  function sleeperOf(): { plate: Plate; stamp: Stamp } {
    if (!sleeper) {
      const goal = looks[2];
      const [, top] = project(goal, 0, -goal.edge);
      const [, low] = project(goal, 0, -1);
      const size = (low - top) / 2.42;
      const middle = top + 1.34 * size;
      const plate = father(size, frame.weight, (angle, out) => {
        const r = lerp(1.1, goal.edge * 0.985, out);
        const [x, y] = project(goal, Math.sin(angle) * r, -Math.cos(angle) * r);
        return [x - goal.cx, y - middle];
      });
      const moved = new Plate();
      moved.add(plate, 0, middle - goal.cy);
      sleeper = { plate: moved, stamp: new Stamp(moved, 0.74) };
    }
    return sleeper;
  }

  /* ---------- painting ---------- */

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  /** Strength and drawn part of a group in this moment. */
  function group(name: Group): [alpha: number, reveal: number] {
    const value = look[name];
    return coming.has(name) ? [Math.min(1, value * 4), value] : [value, 1];
  }

  /** Room that the words of each step take, and that of the words above the king. */
  const wordBoxes: Box[][] = Array.from({ length: STEP_COUNT }, () => []);
  let kingBoxes: Box[] = [];

  const shareOf = (index: number): number => (index === step ? labelShare : index === leaving.step ? leaving.share : 0);

  /** How free a thing stands: 1, or less when words lie over it. What is behind words steps back. */
  function clearOf(x0: number, y0: number, x1: number, y1: number): number {
    let most = 0;
    const under = (boxes: readonly Box[], share: number): void => {
      if (share <= 0.01) return;
      for (const box of boxes) {
        const deep = Math.min(Math.min(x1, box.x1) - Math.max(x0, box.x0), Math.min(y1, box.y1) - Math.max(y0, box.y0));
        if (deep > 0) most = Math.max(most, share * smooth(0, frame.narrow ? 5 : 9, deep));
      }
    };
    wordBoxes.forEach((boxes, index) => under(boxes, shareOf(index)));
    if (kingBoxes.length) under(kingBoxes, shareOf(WALK_STEP) * wordsShare);
    return 1 - most;
  }

  /** Strength of an upright thing with its foot at x, y; large ones only step back a little. */
  const standing = (x: number, y: number, tall: number, half: number): number => lerp(tall > 0.2 * frame.unit ? 0.7 : 0.16, 1, clearOf(x - half, y - tall, x + half, y));

  /** Thin the undergrowth in the picture plane, including branches that
   * would reach across a head from a tree much nearer the viewer. */
  function groundInk(x: number, y: number, tall: number, half: number): number {
    if (!look.king) return 1;
    let overlap = 0;
    for (const box of clearings) {
      const across = Math.min(x + half - box.x0, box.x1 - x + half);
      const down = Math.min(y - box.y0, box.y1 - y + tall);
      overlap = Math.max(overlap, Math.min(across / (half * 1.4), down / (tall * 0.72)));
    }
    return lerp(1, lerp(0.85, 0.19, smooth(0, 1, overlap)), look.king);
  }

  const soulAngle = (): number => SOUL_START + (reducedMotion ? 0 : (seconds * TAU) / ROUND);

  /** The light on its way round the middle: point, size and whether it is in front of the letter. */
  function soulAt(): { x: number; y: number; near: number; front: boolean } {
    const angle = soulAngle();
    const r = (ORBIT * frame.unit) / looks[5].scale;
    const [x, y, size] = project(looks[5], Math.sin(angle) * r, Math.cos(angle) * r);
    return { x, y, near: size / looks[5].scale, front: Math.cos(angle) > 0 };
  }

  function paintOcean(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    let light: Glint | null = null;
    if (look.soul > 0.5) {
      const { x, y } = soulAt();
      light = { x, y, reach: 0.06 * frame.unit * smooth(0.5, 1, look.soul) };
    }
    drawOcean(ctx, frame, look, reducedMotion ? 0 : seconds, light);
    const [alpha, reveal] = group('father');
    if (alpha > 0.01) {
      const { plate, stamp } = sleeperOf();
      const scale = look.scale / looks[2].scale;
      if (reveal < 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(look.cx, look.cy);
        ctx.scale(scale, scale);
        plate.draw(ctx, palette(0.74), reveal);
        ctx.restore();
      } else stamp.draw(ctx, look.cx, look.cy, scale, pixels, !tween, { alpha });
    }
  }

  function paintLand(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    if (look.scale < 24) return;
    /* the ground covers the ocean */
    ctx.fillStyle = BLACK;
    ctx.beginPath();
    circleOf(look, 1.03, 0, TAU, 80).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
    drawWall(ctx, frame, look, false, look.world);
    const calm = look.king < 0.5 ? walk.leans.map(({ x, z }) => ({ x, z, glow: 0 })) : walk.leans;
    drawGrass(ctx, frame, look, tufts, calm, look.world * lerp(0.75, 1, look.king), (x, y, tall) => clearOf(x - tall * 0.4, y - tall, x + tall * 0.4, y) * groundInk(x, y, tall, tall * 0.5));
  }

  function basin(): { x: number; y: number; rx: number; ry: number } {
    const rx = look.stone * 1.02;
    return { x: look.cx, y: look.cy + look.stone * 0.1, rx, ry: rx * lerp(0.3, 0.62, Math.sin(look.pitch)) };
  }

  function paintWater(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    if (look.scale < 24) return;
    const time = reducedMotion ? 0 : seconds;
    const [forms] = group('forms');
    if (forms > 0.01) {
      const [px, py, size] = project(look, POOL_PLACE[0], POOL_PLACE[1]);
      drawPool(ctx, frame, px, py, 0.1 * size, 0.1 * size * 0.36, 0.8, time, forms, true);
    }
    const { x, y, rx, ry } = basin();
    const strength = Math.max(look.world, 0.6);
    const quiet = lerp(1, 0.45, look.family);
    drawPool(ctx, frame, x, y, rx, ry, 0.85 * quiet, time, strength, false);
    const ivory = mixColor([244, 240, 232], quiet);
    const soft = mixColor([176, 170, 157], quiet);
    for (const way of [[0, -1], [-1, 0], [1, 0]] as const) drawRiver(ctx, frame, look, way, look.streams, ivory, soft, time);
    const golden = look.gold;
    drawRiver(ctx, frame, look, [0, 1], 1, blend([244, 240, 232], [218, 181, 62], golden, quiet), blend([176, 170, 157], [164, 135, 45], golden, quiet), time);
  }

  const mixColor = (color: readonly [number, number, number], k: number): string => `rgb(${color.map((value) => Math.round(value * k)).join(',')})`;
  const blend = (a: readonly [number, number, number], b: readonly [number, number, number], t: number, k: number): string => mixColor([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], k);

  /** What grows in front of the king lets him be seen. */
  function beforeKing(z: number, x: number, y: number, tall: number): number {
    if (look.king <= 0.01 || z <= walk.king[1]) return 1;
    const [kx, ky] = project(look, walk.king[0], walk.king[1]);
    const high = kingTall();
    const deep = Math.min(Math.min(x + tall * 0.34, kx + high * 0.3) - Math.max(x - tall * 0.34, kx - high * 0.3), ky - Math.max(y - tall, ky - high));
    return 1 - 0.72 * look.king * smooth(0, 0.14 * high, deep);
  }

  /** What belongs to each form is on its way to it: from the breast of the man to the serpent, from the dark pool into the light. */
  function waysHome(): { from: Pt; to: Pt; bow: number }[] {
    const { unit: u } = frame;
    const [mx, my] = project(look, MAN_PLACE[0], MAN_PLACE[1]);
    const [tx, ty] = project(look, TREE_PLACE[0], TREE_PLACE[1]);
    const [px, py] = project(look, POOL_PLACE[0], POOL_PLACE[1]);
    const { mouth, scale } = treeStamps(look.tree, true);
    return [
      { from: [mx - 0.004 * u, my - manTall() * 0.7], to: [tx + mouth[0] * scale, ty + mouth[1] * scale], bow: 0.21 },
      { from: [px + 0.004 * u, py + 0.008 * u], to: [px + 0.055 * u, py - 0.19 * u], bow: 0.035 },
    ];
  }

  const manTall = (): number => 0.172 * frame.unit * (look.scale / looks[0].scale);

  /** The sparks rise slowly on their ways, again and again. When motion is reduced, one of them stands at its goal. */
  function drawSparks(): void {
    const share = Math.min(shareOf(0), look.forms);
    sparkLayer.show(share);
    ironLayer.show(share);
    if (share <= 0.01) return;
    drawIron(ironLayer, look.cx, look.cy + look.stone * 0.13, look.stone, seconds - ironStart, still());
    const { unit: u, weight } = frame;
    sparkLayer.begin();
    waysHome().forEach(({ from, to, bow }, index) => {
      if (still() && index === 0) return;
      const turn = still() ? 0.8 : (seconds / 5.6 + 0.3 + index * 0.45) % 1;
      const way = wayLine(from, to, bow);
      const place = smooth(0, 0.8, turn) * (way.length - 1);
      const part = Math.min(way.length - 2, Math.floor(place));
      const x = lerp(way[part][0], way[part + 1][0], place - part);
      const y = lerp(way[part][1], way[part + 1][1], place - part);
      const r = (index ? 0.017 : 0.0135) * u * (frame.narrow ? 1.15 : 1);
      const alpha = still() ? 1 : smooth(0, 0.14, turn) * smooth(1, 0.88, turn);
      sparkLayer.shape(`spark-${index}`, 'path', { d: starPath(x, y, r), fill: GOLD, stroke: GOLD, 'stroke-width': weight * 1.4, 'stroke-linecap': 'round', opacity: alpha });
    });
    sparkLayer.end();
  }

  function paintGarden(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const sharp = !tween;
    const items: { z: number; draw: () => void }[] = [];
    const add = (z: number, draw: () => void): void => void items.push({ z, draw });
    const { unit: u, weight, height: h, width: w } = frame;
    const [forms, formsShown] = group('forms');

    if (look.world > 0.01 && look.scale > 24) {
      for (const plant of plants) {
        const alpha = look.world * (plant.z > 0.1 ? look.fore : 1);
        if (alpha <= 0.01) continue;
        const [x, y, size] = project(look, plant.x, plant.z);
        const tall = plant.size * size;
        if (x < -tall || x > w + tall || y < -4 || y - tall > h || tall < 4) continue;
        const { stamp, scale } = plantStamp(plant, tall, toneOf(plant));
        const half = tall * (plant.kind === 'cypress' ? 0.16 : plant.kind === 'hill' ? 0.5 : 0.36);
        const free = standing(x, y, tall, half) * beforeKing(plant.z, x, y, tall) * groundInk(x, y, tall, half);
        const depth = plant.kind === 'hill' ? plant.z - 0.12 : plant.z;
        add(depth - look.king * 2, () => stamp.draw(ctx, x, y, scale, pixels, sharp, { alpha: alpha * free }));
      }
      for (let index = 0; index < 16; index += 1) {
        const gated = index % 4 === 0;
        const angle = (TAU * index) / 16;
        const [x, y, size] = project(look, Math.sin(angle), Math.cos(angle));
        const tall = (gated ? 0.135 : 0.112) * size;
        if (tall < 5 || y - tall > h || x < -tall || x > w + tall) continue;
        const { stamp, scale } = chest.take(gated ? 'gate' : 'tower', tall, 0.4, (px) => tower(px, weight * 0.95, gated));
        const free = standing(x, y, tall, tall * (gated ? 0.66 : 0.24));
        add(Math.cos(angle) + 0.004, () => stamp.draw(ctx, x, y + 0.006 * size, scale, pixels, sharp, { alpha: look.world * free }));
      }
      add(0.998, () => drawWall(ctx, frame, look, true, look.world));
    }

    if (look.herd > 0.01) {
      GARDEN_HERD.forEach((each, index) => {
        const walking = HERD[index];
        const dx = lerp(each.x, walking.x, look.king);
        const dz = lerp(each.z, walking.z, look.king);
        const [x, y, size] = project(look, dx, dz);
        const long = lerp(each.size, walking.size, look.king) * size;
        /* near the spring only the two that drink are in the picture */
        const alpha = look.herd * (index < 2 ? 1 : 1 - look.forms);
        if (alpha <= 0.01 || long < 7 || x < -long || x > w + long || y - long * 2 > h) return;
        const { lift, back } = walk.deer[index];
        /* beside the spring the two in front bend down and drink */
        const rest = index < 2 ? lerp(each.rest, 0, look.forms) : each.rest;
        const grade = Math.round((lift * 0.5 + back * 0.5) * 12);
        const pose = poseAt((grade / 12) * 2, back > 0 || (lift > 0 && walk.deer[index].awake && (walk.king[0] - dx) * Math.sign(dx) > 0.02), Math.round(rest * 4) / 4);
        /* Nearer heads tip up to the stone, those beyond it look down. */
        const gaze = step === WALK_STEP && look.king > 0 ? clamp(-walking.z * 0.85, -0.46, 0.38) : undefined;
        const name = `deer-${each.kind}-${pose.lift.toFixed(2)}-${pose.back.toFixed(2)}-${gaze ?? 'level'}`;
        const tone = step <= 1 ? 1 : 0.62;
        const { stamp, scale } = chest.take(name, long, tone, (px) => deer(px, weight * (step === WALK_STEP ? 1.14 : px < 34 ? 0.88 : 1), each.kind, pose, gaze));
        const free = lerp(0.3, 1, clearOf(x - long * 0.5, y - long * 0.95, x + long * 0.5, y));
        add(dz, () => stamp.draw(ctx, x, y, scale, pixels, sharp, { alpha: alpha * free, mirror: dx > 0 }));
      });
      GARDEN_FLOCK.forEach(([startX, startZ], index) => {
        if (look.forms > 0.5) return;
        const bx = lerp(startX, FLOCK[index][0], look.king);
        const bz = lerp(startZ, FLOCK[index][1], look.king);
        const { air } = walk.birds[index];
        let [x, y] = project(look, bx, bz);
        const size = lerp(0.062, 0.074, look.king) * project(look, bx, bz)[2];
        if (size < 5) return;
        let mirror = bx > 0;
        let flap: number | undefined;
        if (air >= 0) {
          const t = clamp(air / (FLIGHT + (index % 3) * 0.12));
          const turn = t * TAU * (index % 2 ? 1 : -1);
          const rise = Math.sin(Math.PI * Math.min(1, t * 1.04)) ** 0.8;
          x += Math.sin(turn) * 0.085 * u * (0.8 + 0.12 * (index % 3));
          y -= rise * (0.085 + 0.016 * (index % 4)) * u;
          mirror = Math.cos(turn) * (index % 2 ? 1 : -1) < 0;
          flap = Math.round(Math.sin(air * 24 + index) * 4) / 4;
        }
        const resting = step === WALK_STEP ? `perched-${index}` : 'rest';
        const { stamp, scale } = chest.take(`bird-${flap ?? resting}`, size, step <= 1 ? 1 : 0.6, (px) => bird(px, weight * (step === WALK_STEP ? 1.1 : 0.9), flap, step === WALK_STEP));
        const free = air >= 0 ? 1 : standing(x, y, size * 0.6, size * 0.5);
        add(air >= 0 ? 0.9 : bz, () => stamp.draw(ctx, x, y, scale, pixels, sharp, { alpha: look.herd * free, mirror }));
      });
      SHIPS.forEach((ship, index) => {
        const [sx, sz] = shipAt(ship);
        const [x, y, size] = project(look, sx, sz);
        const long = 0.145 * size;
        /* no ship sails in the hair of the Father */
        const alpha = look.herd * (sz < 0.25 ? 1 - look.father : 1) * (index === 0 ? 1 - look.gates : 1);
        if (alpha <= 0.01 || long < 8 || x < -long || x > w + long || y < 0 || y - long > h) return;
        const { turn } = walk.ships[index];
        const { stamp, scale } = chest.take('ship', long, step <= 1 ? 1 : 0.6, (px) => boat(px, weight * (step === WALK_STEP ? 1.2 : px < 34 ? 0.86 : 1), step === WALK_STEP));
        /* the bow points to the middle; turning, the ship shows its narrow side */
        const yaw = Math.cos(Math.PI * smooth(0, 1, turn));
        const rock = reducedMotion ? 0 : 0.02 * Math.sin(seconds * 1.1 + index * 2);
        const free = standing(x, y, long * 0.9, long * 0.5);
        add(sz, () => stamp.draw(ctx, x, y, scale, pixels, sharp, { alpha: alpha * free, mirror: sx > 0 !== yaw < 0, squash: Math.max(0.12, Math.abs(yaw)), turn: rock }));
      });
    }

    if (look.tree > 0.02 * u) {
      const [x, y] = project(look, TREE_PLACE[0], TREE_PLACE[1]);
      const { stamps, scale } = treeStamps(look.tree, true);
      const fade = clamp(look.tree / (0.06 * u)) * (1 - look.king * 0.43);
      add(TREE_PLACE[1], () => {
        if (forms > 0.01) stamps[0].draw(ctx, x, y, scale, pixels, sharp, { alpha: forms });
        stamps[1].draw(ctx, x, y, scale, pixels, sharp, { alpha: fade });
        if (forms > 0.01) stamps[2].draw(ctx, x, y, scale, pixels, sharp, { alpha: forms });
      });
    }

    if (forms > 0.01) {
      const [mx, my] = project(look, MAN_PLACE[0], MAN_PLACE[1]);
      const tall = manTall();
      const { stamp, scale } = chest.take('man', tall, 1, (px) => seeker(px, weight));
      add(MAN_PLACE[1], () => stamp.draw(ctx, mx, my, scale, pixels, sharp, { alpha: forms }));
      const [px, py, size] = project(look, POOL_PLACE[0], POOL_PLACE[1]);
      add(-0.03, () => {
        ctx.save();
        ctx.globalAlpha = forms;
        drawRay(ctx, frame, px, py, 0.1 * size, 0.036 * size, formsShown);
        ctx.restore();
      });
      add(2, () => {
        ctx.save();
        ctx.globalAlpha = forms;
        const ways = waysHome();
        for (const { from, to, bow } of ways) goldPath(ctx, from, to, bow, formsShown, weight);
        const [hx, hy] = ways[0].from;
        star(ctx, hx, hy, 0.0125 * u, GOLD, weight * 1.4);
        ctx.restore();
      });
    }

    if (look.stone > 0.012 * u) addStone(ctx, add, sharp);

    if (look.king > 0.01) {
      const [alpha] = group('king');
      const [x, y] = project(look, walk.king[0], walk.king[1]);
      const tall = kingTall();
      const swing = walk.moving ? Math.sin(walk.gone * 46) : 0.35;
      const grade = Math.round((swing * 0.5 + 0.5) * 3) / 3;
      const upright = chest.take(`king-${grade.toFixed(1)}`, tall, 1, (px) => king(px, weight * (px < 60 ? 0.86 : 1), grade));
      const kneeling = chest.take('king-kneels', tall, 1, (px) => kneelingKing(px, weight * (px < 60 ? 0.86 : 1)));
      const hop = walk.moving ? Math.abs(Math.sin(walk.gone * 46)) * 0.02 * tall : 0;
      add(walk.king[1], () => {
        if (walk.bow < 0.6) upright.stamp.draw(ctx, x, y - hop, upright.scale, pixels, sharp, { alpha, mirror: walk.facing < 0, turn: walk.moving ? 0.03 * Math.sin(walk.gone * 23) : walk.facing * walk.bow * 0.3 });
        else kneeling.stamp.draw(ctx, x, y, kneeling.scale, pixels, sharp, { alpha, mirror: walk.facing < 0 });
      });
    }

    if (look.family > 0.01) {
      const [alpha, shown] = group('family');
      const people = familyOf(frame, look);
      /* The whole square sits above the garden but behind the opening stone. */
      add(1.01, () => drawTies(ctx, frame, people.map(({ joint }) => joint), alpha, shown));
      FAMILY.forEach(([name, make], index) => {
        const { x, y, size, scale } = people[index];
        const mine = smooth(0.1 + index * 0.12, 0.6 + index * 0.12, shown);
        const print = chest.take(name, size, 1, (px) => make(px, weight));
        add(1.03, () => print.stamp.draw(ctx, x, y + (1 - mine) * 0.03 * u, print.scale * scale, pixels, sharp, { alpha: alpha * (coming.has('family') ? mine : 1) }));
      });
    }

    items.sort((a, b) => a.z - b.z);
    for (const { draw } of items) draw();

    if (walk.pull >= 0 && look.king > 0.5) {
      /* the ring of the pull */
      const r = walk.pull * 1.25;
      if (r > 0.12 && r < 1.02) {
        ctx.save();
        ctx.globalAlpha = 0.85 * (1 - smooth(0.6, 1.02, r));
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = weight * 1.3;
        ctx.setLineDash([0.02 * u, 0.012 * u]);
        ctx.beginPath();
        circleOf(look, r).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.restore();
      }
    }
    if (look.cross > 0.01) {
      const [alpha, shown] = group('cross');
      ctx.save();
      ctx.globalAlpha = alpha;
      drawCross(ctx, frame, look, shown, CIRCLE, 1, (look.stone * 0.75) / look.scale, true);
      ctx.restore();
    }
    if (look.gates > 0.01) paintGates(ctx);
    if (look.iota > 0.01) paintIota(ctx);
  }

  const kingTall = (): number => (frame.narrow ? 0.128 : 0.112) * frame.unit * (look.scale / looks[WALK_STEP].scale);

  function addStone(ctx: CanvasRenderingContext2D, add: (z: number, draw: () => void) => void, sharp: boolean): void {
    const { stamps, scale } = stoneStamps(look.stone);
    const x = look.cx;
    const y = look.cy + look.stone * 0.13;
    const apart = look.open * look.stone * 0.26;
    const lean = look.open * 0.27;
    add(look.family > 0.01 ? 1.02 : 0.001, () => {
      /* The cleft sinks behind the two robes as the figures rise. */
      const foot = y + look.open * look.stone * 0.46;
      const rock = scale * (1 - look.open * 0.12);
      const alpha = 1 - look.open;
      if (look.open > 0.01) {
        stamps[3].draw(ctx, x - apart, foot, rock, pixels, sharp, { turn: -lean });
        stamps[4].draw(ctx, x + apart, foot, rock, pixels, sharp, { turn: lean });
      }
      stamps[0].draw(ctx, x - apart, foot, rock, pixels, sharp, { turn: -lean, alpha });
      stamps[1].draw(ctx, x + apart, foot, rock, pixels, sharp, { turn: lean, alpha });
      if (look.open < 0.99) stamps[2].draw(ctx, x, y, scale, pixels, sharp, { alpha: 1 - look.open });
      if (look.open > 0.01) {
        const tall = look.stone * 2.0;
        const { stamp, scale: k } = chest.take('halves', tall, 2, (px) => halves(px, frame.weight));
        const up = smooth(0.12, 1, look.open);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, frame.width, foot);
        ctx.clip();
        stamp.draw(ctx, x, y + look.stone * 0.12 + (1 - up) * tall * 0.62, k * lerp(0.6, 1, up), pixels, sharp, { alpha: clamp(look.open * 3) });
        ctx.restore();
      }
      if (look.forms > 0.01) {
        const iron = chest.take('filings', look.stone, 1, (px) => filings(px, frame.weight));
        iron.stamp.draw(ctx, x, y, iron.scale, pixels, sharp, { alpha: look.forms });
      }
    });
  }

  function paintGates(ctx: CanvasRenderingContext2D): void {
    const [alpha, shown] = group('gates');
    const { unit: u, weight, narrow } = frame;
    /* one circle joins them: together they are the one Man */
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const [color, wide] of [[BLACK, 6], [INK, 1.7]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = weight * wide;
      ctx.beginPath();
      circleOf(look, GATE_CIRCLE, 0, TAU * clamp(shown * 1.3)).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();
    SENSES.forEach(([kind, gx, gz], index) => {
      const [x, y] = project(look, gx, gz);
      const r = (narrow ? 0.07 : 0.066) * u * (look.scale / looks[3].scale) * (kind === 'mouth' ? 1.14 : 1);
      const mine = smooth(0.12 + index * 0.13, 0.62 + index * 0.13, shown);
      if (mine <= 0) return;
      const tone = kind === 'mouth' ? 2 : 1;
      const { stamp, scale } = chest.take(`gate-${kind}`, r, tone, (px) => gate(kind, px, weight));
      if (mine < 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        stamp.plate.draw(ctx, palette(tone), mine);
        ctx.restore();
      } else stamp.draw(ctx, x, y, scale, pixels, !tween, { alpha });
    });
  }

  function paintIota(ctx: CanvasRenderingContext2D): void {
    const goal = looks[5];
    const { unit: u, weight, narrow } = frame;
    const [alpha, shown] = group('iota');
    const ring = (ORBIT * u) / goal.scale;
    ctx.save();
    ctx.globalAlpha = alpha * 0.8;
    const lower = narrow ? 0.24 * ring : groundAt(goal, goal.cx, wordBoxes[5][0].y1 + 8)[1];
    drawCross(ctx, frame, goal, shown, ring, 0.34, 0.24 * ring, true, lower);
    ctx.restore();
    /* sparks held in the dark water; they answer when the light passes */
    const soul = soulAt();
    SPARKS.forEach(([angle, out], index) => {
      const r = (out * u) / goal.scale;
      const [x, y, size] = project(goal, Math.sin(angle) * r, Math.cos(angle) * r);
      const lit = look.soul > 0.9 ? smooth(0.2 * u, 0.05 * u, Math.hypot(x - soul.x, (y - soul.y) * 1.4)) : 0;
      star(ctx, x, y, (0.0095 + 0.006 * lit) * u * (size / goal.scale) * smooth(0.3 + index * 0.06, 0.6 + index * 0.06, shown) * (narrow ? 1.25 : 1), GOLD, weight * 1.25, 8, index);
    });
    /* the garden has become a point, and on it stands the stroke */
    const tall = (narrow ? 0.041 : 0.037) * u;
    const letter = (): void => {
      const grown = smooth(0.35, 1, shown);
      const { stamp, scale } = chest.take('iota', tall, 2, (px) => iota(px, weight));
      ctx.save();
      ctx.translate(goal.cx, goal.cy + 0.5 * tall * grown);
      ctx.scale(scale * grown, scale * grown);
      ctx.globalAlpha = alpha;
      stamp.plate.draw(ctx, { ...palette(2), line: '#ffda57' });
      ctx.restore();
    };
    const [soulAlpha, soulShown] = group('soul');
    const light = (): void => {
      if (soulAlpha <= 0.01) return;
      const now = soulAngle();
      const parts = 54;
      ctx.save();
      ctx.lineCap = 'round';
      /* The leader meets the light at rest. In motion a fine ivory line
       * follows the same ring, so the words can stay still. */
      const caption = wordBoxes[5][2];
      const [lx, ly] = project(goal, Math.sin(SOUL_START) * ring, Math.cos(SOUL_START) * ring);
      ctx.globalAlpha = soulAlpha * shareOf(5);
      ctx.beginPath();
      ctx.moveTo((caption.x0 + caption.x1) / 2, caption.y0 - 5);
      ctx.lineTo(lx, ly);
      for (const [ink, width] of [[BLACK, 5], [INK, 1.25]] as const) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = weight * width;
        ctx.stroke();
      }
      const traveled = (now - SOUL_START) % TAU;
      if (traveled > 0) {
        ctx.globalAlpha *= smooth(TAU, TAU - 0.6, traveled);
        ctx.beginPath();
        circleOf(goal, ring, Math.PI - SOUL_START, Math.PI - SOUL_START - traveled).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.stroke();
      }
      /* The wake follows the projected arc, tapering to a hairline. */
      const arc = circleOf(goal, ring, Math.PI - now, Math.PI - now + 1.68 * soulShown, parts);
      ctx.globalAlpha = soulAlpha;
      for (let part = parts - 1; part >= 0; part -= 1) {
        const t = part / parts;
        ctx.strokeStyle = blend([244, 240, 232], [111, 107, 102], smooth(0.08, 1, t), 1);
        ctx.lineWidth = weight * lerp(narrow ? 4.3 : 5.1, 0.45, t);
        ctx.beginPath();
        ctx.moveTo(...arc[part]);
        ctx.lineTo(...arc[part + 1]);
        ctx.stroke();
      }
      ctx.globalAlpha = soulAlpha;
      const radius = (narrow ? 0.05 : 0.036) * u * soul.near * smooth(0.4, 1, soulShown);
      star(ctx, soul.x, soul.y, radius, BLACK, weight * 4, 16);
      star(ctx, soul.x, soul.y, radius, INK, weight * 1.5, 16);
      ctx.restore();
    };
    if (!soul.front) light();
    letter();
    if (soul.front) light();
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
      'stroke-width': frame.narrow ? 5 : 7,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'data-label': key,
    });
    if (node.textContent !== entry.text) node.textContent = entry.text;
  }

  const pathOf = (points: readonly Pt[]): string => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

  /** Room that the words around the stone take in the step of the king. */
  let stoneWords = new LabelField();

  /** The labels of a step belong to its finished picture, so they are set once for each size. */
  function drawLabels(): void {
    const size = labelSize();
    const { unit: u, narrow, weight } = frame;
    stepLayers.forEach((layer, index) => {
      const field = new LabelField();
      field.reset(frame.width, frame.height, narrow ? 4 : 8);
      layer.begin();
      wordBoxes[index] = [];
      for (const spec of labelsOf(index, frame, looks[index], size)) {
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
        wordBoxes[index].push(box);
        if (spec.key === 'eden') {
          const { cx, cy, stone: h } = looks[index];
          const source: Pt = [cx - 0.012 * h, cy - 0.73 * h];
          const end: Pt = [box.x0 - 5, source[1]];
          const d = pathOf([source, end]);
          layer.shape('lead-eden-back', 'path', { d, stroke: BLACK, 'stroke-width': weight * 4 });
          layer.shape('lead-eden', 'path', { d, stroke: GOLD, 'stroke-width': weight * 1.45 });
          layer.shape('lead-eden-end', 'circle', { cx: source[0], cy: source[1], r: narrow ? 2 : 3, fill: GOLD, stroke: BLACK, 'stroke-width': weight });
        }
        spec.lines.forEach((entry, row) => text(layer, row ? `${spec.key}-${row + 1}` : spec.key, entry, { ...best, y: best.y + row * (size + 3) }, size));
      }
      const goal = looks[index];
      if (index === WALK_STEP) {
        stoneWords = field;
        field.block({ x0: goal.cx - goal.stone * 0.74, y0: goal.cy - goal.stone, x1: goal.cx + goal.stone * 0.74, y1: goal.cy + goal.stone * 0.24 });
        /* Keep the king's words off the animals and ships as he moves. */
        for (const each of HERD) {
          const [x, y, scale] = project(goal, each.x, each.z);
          for (const side of [-0.3, 0, 0.3]) field.avoid(x + side * each.size * scale, y - each.size * scale * 0.5, 1.4);
          for (const side of [0.8, 1.18]) field.avoid(x - Math.sign(each.x) * side * each.size * scale, y - each.size * scale * each.rest * 1.25, 4);
        }
        for (const [bx, bz] of FLOCK) {
          const [x, y, scale] = project(goal, bx, bz);
          field.avoid(x, y - 0.022 * scale, 3);
        }
        for (const ship of SHIPS) {
          const [x, y, scale] = project(goal, ...shipAt(ship));
          for (const offset of [0.01, 0.08, 0.15]) field.avoid(x, y - offset * scale, 5);
        }
        for (let z = 0.3; z < 0.95; z += 0.05) {
          const [x, y] = project(goal, 0, z);
          field.avoid(x, y, 1.2);
        }
        circleOf(goal, 1, 0, TAU, 90).forEach(([x, y]) => field.avoid(x, y - (y > goal.cy ? 0.03 * goal.scale : 0), 0.8));
      }
      if (index === 2) {
        /* the border of what psychology can say */
        layer.shape('border', 'path', { d: pathOf(circleOf(goal, goal.edge * BORDER, -0.98, 0.98, 48)), fill: 'none', stroke: INK, 'stroke-width': weight * 1.7, 'stroke-dasharray': narrow ? '7 5' : '11 8' });
      }
      if (index === 2) {
        /* the words hang on the circle */
        const [rx, ry] = circlePoint(frame, goal);
        layer.shape('lead-whole', 'path', { d: `M${rx + (narrow ? 2 : 4)} ${ry}h${narrow ? 6 : 22}`, fill: 'none', stroke: INK, 'stroke-width': weight * 1.1 });
        layer.shape('lead-whole-end', 'circle', { cx: rx, cy: ry, r: narrow ? 2 : 3, fill: INK });
      }
      if (index === 3) {
        /* two small arrows at the mouth */
        const [mx, my] = project(goal, 0, 0.97);
        const r = 0.076 * u * 1.2;
        const y = Math.min(frame.height - (narrow ? 24 : 19), my + r * 0.62);
        const arrow = (key: string, from: number, to: number): void => {
          const way = Math.sign(to - from);
          const barb = narrow ? 4.5 : 7;
          layer.shape(key, 'path', { d: `M${from} ${y}L${to} ${y}M${to - way * barb} ${y - barb * 0.8}L${to} ${y}L${to - way * barb} ${y + barb * 0.8}`, fill: 'none', stroke: GOLD, 'stroke-width': weight * 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        };
        /* the words for the whole figure hang on the circle that joins the four gates */
        const [lx, ly] = project(goal, Math.sin(narrow ? -0.62 : -0.56) * GATE_CIRCLE, -Math.cos(narrow ? -0.62 : -0.56) * GATE_CIRCLE);
        const tail: Pt = narrow ? [estimateTextWidth('Man, Adam', size) + 9, 30] : [estimateTextWidth('the Original Man, Adam', size) + 20, 25];
        layer.shape('lead-adam', 'path', { d: pathOf([tail, [lx, ly]]), fill: 'none', stroke: INK, 'stroke-width': weight * 1.1 });
        layer.shape('lead-end', 'circle', { cx: lx, cy: ly, r: narrow ? 2 : 3, fill: INK });
        arrow('arrow-out', mx - r * 1.02, mx - 0.148 * u);
        arrow('arrow-in', mx + 0.148 * u, mx + r * 1.02);
      }
      layer.end();
    });
  }

  /** Which of the places round the king his words have now; -1 as long as they have none. */
  let kingSpot = -1;
  /** When the words change sides, they go out at the old place and come back at the new one. */
  let wordsShare = 1;
  let wordsMove = false;

  /** The words that go with the king, and the ring at his feet by which he can be taken. */
  function drawKing(): void {
    const share = step === WALK_STEP ? labelShare : leaving.step === WALK_STEP ? leaving.share : 0;
    kingLayer.show(share);
    handleLayer.show(share);
    const live = step === WALK_STEP && !tween;
    handle.hidden = !live;
    root.classList.toggle('is-walking', live);
    if (share <= 0.01) {
      kingBoxes = [];
      kingSpot = -1;
      wordsMove = false;
      return;
    }
    const { narrow, weight, width: w, height: h } = frame;
    const [x, y] = project(look, walk.king[0], walk.king[1]);
    const tall = kingTall();
    const reach = walk.bow > 0.6 ? 0.72 * tall : 1.34 * tall;
    root.setAttribute('data-looking', String(walk.deer.filter(({ lift }) => lift > 0.5).length));
    root.setAttribute('data-king', `${walk.king[0].toFixed(3)} ${walk.king[1].toFixed(3)}`);
    const rx = 0.42 * tall;
    const ry = rx * lerp(0.42, 0.62, Math.sin(look.pitch));
    handleLayer.begin();
    handleLayer.shape('ring', 'ellipse', { cx: x, cy: y - 1, rx, ry, fill: 'none', stroke: INK, 'stroke-width': weight * 1.3, 'stroke-dasharray': narrow ? '3 3' : '5 4' });
    if (!walk.walked) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const b = narrow ? 4 : 6;
        const px = x + dx * (rx + b * 1.9);
        const py = y - 1 + dy * (ry + b * 1.7);
        handleLayer.shape(`way${dx}${dy}`, 'path', { d: `M${px - dx * b - dy * b * 0.8} ${py - dy * b - dx * b * 0.8}L${px} ${py}L${px - dx * b + dy * b * 0.8} ${py - dy * b + dx * b * 0.8}`, fill: 'none', stroke: INK, 'stroke-width': weight * 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      }
    }
    handleLayer.end();
    const type = labelSize();
    const words: LabelLine[] = walk.bow > 0.6 ? [{ text: 'ego', color: INK, weight: 600 }] : [{ text: 'ego', color: INK, weight: 600 }, { text: narrow ? 'thinks it is highest' : 'thinks it is the highest', color: SOFT }];
    const boxAt = (spot: Spot): Box => stoneWords.boxOf(words, type, type + 3, spot);
    /* The first line is just “ego”. Leave the spaces to either side of it
     * free for the distant deer on a small screen. */
    const linesAt = (spot: Spot): Box[] => words.map((line, i) => stoneWords.boxOf([line], type, type + 3, { ...spot, y: spot.y + i * (type + 3) }));
    const rows = (words.length - 1) * (type + 3);
    const beside = 0.46 * tall;
    /* above him, at his sides, under his feet */
    const spots: Spot[] = [
      { x, y: y - reach - (narrow ? 6 : 10) - rows, anchor: 'middle' },
      { x: x + beside, y: y - reach * 0.62, anchor: 'start' },
      { x: x - beside, y: y - reach * 0.62, anchor: 'end' },
      { x, y: y + ry + type + (narrow ? 5 : 9), anchor: 'middle' },
      { x: x + beside, y: y + type * 0.5, anchor: 'start' },
      { x: x - beside, y: y + type * 0.5, anchor: 'end' },
      { x: x + 1.3 * tall, y: y - reach * 0.3, anchor: 'start' },
      { x: x - 1.3 * tall, y: y - reach * 0.3, anchor: 'end' },
      { x: x + 0.65 * tall, y: y + ry + type + 6, anchor: 'middle' },
      { x: x - 0.65 * tall, y: y + ry + type + 6, anchor: 'middle' },
    ];
    /* inside the frame; a place that has to move for that, or that covers him, is a poor one */
    const inside = spots.map((spot) => stoneWords.clamp(boxAt(spot), spot));
    /* while he walks, the words only change sides when they must */
    const keep = walk.moving ? 60 : 0.8;
    let best = 0;
    let least = Number.POSITIVE_INFINITY;
    inside.forEach((spot, order) => {
      const box = boxAt(spot);
      const over = Math.min(box.x1, x + 0.24 * tall) - Math.max(box.x0, x - 0.24 * tall);
      const down = Math.min(box.y1, y) - Math.max(box.y0, y - reach);
      const ink = linesAt(spot).reduce((sum, line) => sum + stoneWords.cost(line) + 4 * stoneWords.collision(line), 0);
      const cost = ink + order * 0.9 - (order === kingSpot ? keep : 0) + (over > 0 && down > 2 ? 400 : 0) + Math.hypot(spot.x - spots[order].x, spot.y - spots[order].y) * 0.05;
      if (cost < least) {
        least = cost;
        best = order;
      }
    });
    if (kingSpot < 0 || still() || share < 1) {
      kingSpot = best;
      wordsShare = 1;
    } else if (best !== kingSpot) {
      wordsShare -= 0.2;
      if (wordsShare <= 0) {
        kingSpot = best;
        wordsShare = 0;
      }
    } else wordsShare = Math.min(1, wordsShare + 0.14);
    wordsMove = best !== kingSpot || wordsShare < 1;
    const place = inside[kingSpot];
    kingBoxes = linesAt(place);
    kingLayer.show(share * wordsShare);
    kingLayer.begin();
    words.forEach((entry, row) => text(kingLayer, row ? 'king-2' : 'king', entry, { ...place, y: place.y + row * (type + 3) }, type));
    kingLayer.end();
    const wide = Math.max(46, tall * 1.08);
    const high = Math.max(56, reach + ry);
    handle.style.left = `${Math.round(clamp(x - wide / 2, 0, w - wide))}px`;
    handle.style.top = `${Math.round(clamp(y - high + ry, 0, h - high))}px`;
    handle.style.width = `${Math.round(wide)}px`;
    handle.style.height = `${Math.round(high)}px`;
  }

  /* ---------- words ---------- */

  function updateWords(): void {
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    const [name, sentence] = step === WALK_STEP ? walk.words() : READOUTS[step];
    if (step === WALK_STEP) root.setAttribute('data-mood', walk.mood);
    else root.removeAttribute('data-mood');
    if (`${name}${sentence}` === shownWords) return;
    shownWords = `${name}${sentence}`;
    lineName.textContent = name;
    lineText.textContent = sentence;
  }

  /* ---------- time ---------- */

  let count = 0;

  /** `walking`: the slow water is drawn on every other frame only. */
  function paint(waterOnly = false, walking = false): void {
    const [ocean, land, water, garden] = contexts;
    count += 1;
    const calm = walking && count % 2 === 1;
    /* the words come first: what stands behind them steps back */
    if (!waterOnly) drawKing();
    if (ocean && !calm) paintOcean(ocean);
    if (water && !calm) paintWater(water);
    /* in the last step the light itself moves */
    if (garden && (!waterOnly || look.soul > 0.01)) paintGarden(garden);
    drawSparks();
    if (waterOnly) return;
    if (land) paintLand(land);
    stepLayers.forEach((layer, index) => layer.show(shareOf(index)));
  }

  function advance(now: number): boolean {
    if (!tween) return false;
    if (tween.start < 0) tween.start = now;
    const t = clamp((now - tween.start) / tween.long);
    const { from, to } = tween;
    const k = ease(t);
    for (const key of Object.keys(to) as (keyof Look)[]) look[key] = lerp(from[key], to[key], k);
    /* a view that comes nearer or goes away does so evenly to the eye */
    for (const key of ['scale', 'far', 'edge'] as const) look[key] = from[key] * (to[key] / from[key]) ** k;
    look.stone = from.stone * (to.stone / from.stone) ** k;
    const arriving = clamp((t - 0.3) / 0.7);
    const going = clamp(1 - t / 0.4);
    for (const name of GROUPS) {
      if (to[name] > from[name]) look[name] = arriving;
      else if (to[name] < from[name]) look[name] = from[name] * going;
    }
    labelShare = smooth(0.7, 1, t);
    leaving.share = leaving.from * clamp(1 - t / 0.2);
    if (t >= 1) {
      tween = null;
      coming.clear();
      look = { ...to };
      labelShare = 1;
      if (step === WALK_STEP) enter();
    }
    return true;
  }

  /** As long as nobody has led him, the king comes in through the gate by himself, so that one sees what the garden does. */
  function waitAtGate(): void {
    if (still() || step !== WALK_STEP || walk.walked) return;
    walk.king = [...KING_GATE];
    walk.goal = [...KING_GATE];
    walk.facing = -1;
  }

  function enter(): void {
    if (!still() && !walk.walked) walk.goal = [...KING_START];
  }

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    const pause = last ? Math.min(0.05, (now - last) / 1000) : 0;
    const changed = advance(now);
    let busy = changed;
    if (step === WALK_STEP && !tween && !busy) {
      if (walk.advance(pause) || wordsMove) busy = true;
      updateWords();
    }
    if (busy || (walk.held && !reducedMotion)) {
      seconds += pause;
      last = now;
      paint(false, !tween && !changed);
    } else if (!reducedMotion && now - last >= 32) {
      seconds += last ? Math.min(0.08, (now - last) / 1000) : 0;
      last = now;
      paint(true);
    }
    if (busy || (!reducedMotion && (walk.held || visible))) request();
  }

  function request(): void {
    if (raf || disposed || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  function rest(): void {
    tween = null;
    coming.clear();
    look = { ...looks[step] };
    labelShare = 1;
    leaving = { step: -1, from: 0, share: 0 };
    if (!walk.walked && !walk.held) walk.goal = [...KING_START];
    walk.settle();
  }

  const still = (): boolean => reducedMotion || typeof requestAnimationFrame !== 'function';

  function goTo(index: number): void {
    const before = step;
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    walk.settle();
    if (still()) {
      rest();
      updateWords();
      paint();
      return;
    }
    waitAtGate();
    updateWords();
    coming = new Set(GROUPS.filter((name) => looks[step][name] > look[name]));
    leaving = { step: before, from: labelShare, share: labelShare };
    labelShare = 0;
    tween = { from: { ...look }, to: looks[step], start: -1, long: step === STEP_COUNT - 1 || before === STEP_COUNT - 1 ? LAST_TWEEN_MS : TWEEN_MS };
    if (step === 0) ironStart = seconds + (0.7 * tween.long) / 1000;
    request();
  }

  /** Prints the things of the other steps in small portions, so that they are ready when their step comes. */
  function warm(): void {
    if (!contexts[3] || typeof setTimeout !== 'function') return;
    if (warming) clearTimeout(warming);
    const jobs: (() => void)[] = [];
    looks.slice(1, 5).forEach((goal, index) => {
      for (const plant of plants) {
        jobs.push(() => {
          const [, , size] = project(goal, plant.x, plant.z);
          const { stamp, scale } = plantStamp(plant, plant.size * size, toneOf(plant));
          stamp.ready(scale, pixels);
        });
      }
      jobs.push(() => void stoneStamps(goal.stone));
      if (index < 3) jobs.push(() => void treeStamps(goal.tree, true));
      if (index === 1) jobs.push(() => void sleeperOf());
    });
    const portion = (): void => {
      warming = null;
      const end = Date.now() + 9;
      while (jobs.length && Date.now() < end) if (!tween) (jobs.shift() as () => void)();
        else break;
      if (jobs.length && !disposed) warming = setTimeout(portion, 24);
    };
    warming = setTimeout(portion, 700);
  }

  /* ---------- events ---------- */

  function pointOf(event: MouseEvent): Pt {
    const box = picture.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  function send(x: number, z: number, reach?: number): void {
    walk.send(x, z, reach);
    if (still()) walk.settle();
    updateWords();
    if (still()) paint();
    else request();
  }

  const hand = followPointer(handle, {
    press(event) {
      if (step !== WALK_STEP || tween) return null;
      const [px, py] = pointOf(event);
      const [x, y] = project(look, walk.king[0], walk.king[1]);
      walk.held = true;
      walk.goal = [...walk.king];
      root.classList.add('is-leading');
      if (!still()) request();
      return { dx: x - px, dy: y - py };
    },
    move(event, grip) {
      const [px, py] = pointOf(event);
      const [x, z] = groundAt(look, clamp(px + grip.dx, 0, frame.width), clamp(py + grip.dy, 0, frame.height));
      send(x, z);
    },
    release() {
      walk.held = false;
      root.classList.remove('is-leading');
      if (disposed) return;
      if (still()) {
        walk.settle();
        updateWords();
        paint();
      } else request();
    },
  });

  /** A tap on the ground sends the king there. */
  function onTap(event: MouseEvent): void {
    if (step !== WALK_STEP || tween || walk.held || event.target === handle) return;
    const [px, py] = pointOf(event);
    const [x, z] = groundAt(look, px, py);
    send(x, z);
  }

  function onKey(event: KeyboardEvent): void {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    if (!way || step !== WALK_STEP || tween) return;
    event.preventDefault();
    const [x, z] = Math.hypot(walk.goal[0] - walk.king[0], walk.goal[1] - walk.king[1]) > 0.3 ? walk.king : walk.goal;
    send(x + way[0] * 0.15, z + way[1] * 0.15, DRAWS_STEPS);
  }

  handle.addEventListener('keydown', onKey);
  picture.addEventListener('click', onTap);

  function onResize(): void {
    if (disposed) return;
    layout();
    rest();
    updateWords();
    paint();
    warm();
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

  /** The water rests while the picture is out of sight. */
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
  waitAtGate();
  updateWords();
  paint();
  warm();
  if (step === WALK_STEP) enter();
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
        updateWords();
        paint();
      } else request();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tween = null;
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (warming) clearTimeout(warming);
      warming = null;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      hand.dispose();
      handle.removeEventListener('keydown', onKey);
      picture.removeEventListener('click', onTap);
      chest.empty();
      for (const { stamps } of [...trees.values(), ...stones.values()]) for (const stamp of stamps) stamp.forget();
      sleeper?.stamp.forget();
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createParadiseScene;

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Garden',
    text: 'The picture is a free drawing in the manner of old maps of Paradise. Stone, spring, four rivers and the sleeping Father follow the passages that Jung quotes; the plants, animals and ships are there to show the pull.',
  },
  {
    label: 'Senses',
    text: 'Eye, ear, nose and mouth stand at the ends of the rivers because the Naassenes, in the report that Jung cites in ¶311, read the four rivers as sight, hearing, smell and mouth.',
  },
];

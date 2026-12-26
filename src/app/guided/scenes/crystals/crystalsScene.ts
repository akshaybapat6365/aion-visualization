import './crystals.css';

import { BLACK, GOLD, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, estimateTextWidth, followPointer } from '../../sceneKit';
import type { Box, LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { CLOSED, Necklace, STRAIGHT, linkFor, turnsOf } from './chain';
import { AGES, AGES_STEP, Art, FAMILY, GROUPS, LIGHT_STEP, PULL_STEP, ROUNDS, STEP_COUNT, SWAY, ageSpot, axesSpot, chainOf, frameOf, labelSizeOf, looksOf, postOf, riverOf, rowOf, solidsOf, standOf, strandOf } from './compose';
import type { Frame, Look } from './compose';
import { TAU, clamp, lerp, mixPt, smooth } from './engrave';
import type { Palette, Plate, Pt } from './engrave';
import { VIEWS, VIEW_STEP, labelsOf } from './labels';
import type { LabelSpec, View } from './labels';
import { onRing } from './snake';
import { Burin, cornerOf, drawSolid } from './solid';
import type { Colors, Solid } from './solid';

const TWEEN_MS = 1200;
const OPENING_MS = 1700;
const CLOSING_MS = 1150;
/** Seconds that the light needs for one crystal. */
const PASSAGE = 1.3;
/** Seconds that each age stays lit, and the rest before each round of the four. */
const AGE_SECONDS = 3.4;
const AGE_REST = 2.8;

type Words = readonly [string, string];

const READOUTS: readonly Words[] = [
  ['Four between two.', 'The family of Moses stands between the heavenly man above and the ordinary man below.'],
  ['The dark mirror.', 'Below the ordinary man hang the shadows of the same four, and at the end the serpent.'],
  ['Down into matter.', 'Four crystals on one axis: the family, its shadow, the rivers of Paradise, the four elements.'],
  ['', ''],
  ['Four ages.', 'Clockwise from the upper right: each crystal of the ring is a period of Western thought.'],
  ['', ''],
];

/** What each age stands for, while its crystal is lit. */
const AGE_WORDS: readonly Words[] = [
  ['Gnostics and early Christians.', 'They look up to the Anthropos, the heavenly man.'],
  ['Eleventh century.', 'Many see an evil power as the maker of the world.'],
  ['Alchemists.', 'With them and early scientists comes the step to the stone.'],
  ['Materialism.', 'It holds that only matter is real, and so makes a god of it.'],
];

const OPEN: Words = ['An open chain.', 'Pull the gold ball, the lowest point, up to the highest.'];
const RISING: Words = ['It bends.', 'Link by link the chain follows. Keep pulling, up to the top point.'];
const NEARLY: Words = ['Almost closed.', 'The lowest point is close to the highest.'];
const FALLEN: Words = ['Let go too early.', 'The chain falls and hangs straight again.'];
const RING: Words = ['The ring is closed.', 'The lowest point is the highest, and the snake bites its own tail.'];

const ROUND_WORDS: readonly Words[] = [
  ['Unconscious wholeness.', 'The light starts at A. In every crystal it splits into four and becomes one again.'],
  ['One round.', 'The light is back at A, and the figure in the middle is a little brighter.'],
  ['Two rounds.', 'The same way again, and the middle is brighter still.'],
  ['Three rounds.', 'Nothing was added to the ring. It is only seen more clearly.'],
  ['Conscious wholeness.', 'The whole is the same as at the start, and now it is known. The light goes on.'],
];

const SUMMARIES: Record<View, string> = {
  family:
    'A crystal, a double pyramid, hangs between two men. On its top stands the higher Adam, a heavenly man with rays around his head. Its lower point touches the head of the lower Adam, the ordinary man. At its four corners stand Moses with staff and tablets, his wife Zipporah with a jar, his sister Miriam with a timbrel and his wife’s father Jethro with a censer.',
  shadow:
    'Under the ordinary man hangs a second, darker crystal, his shadow. The same four people hang from its corners, gray and head down, each as his or her own dark side. A serpent is coiled around its lowest point.',
  chain:
    'Four crystals hang on one axis, point to point: the family of Moses, its gray shadows, the rivers of Paradise and the four elements as rock, wave, wind and flame. At the points between them are man, serpent and stone, and at the bottom a gold ball, the round original substance. Two lines pull at the serpent, one toward Christ, one toward the devil.',
  open: 'The chain of four crystals hangs from a hook. A gold ball, its lowest point, can be pulled up to the top.',
  closed: 'The four crystals form a ring: the lowest point is now the highest. Around them a great snake bites its own tail.',
  ages:
    'Clockwise from the upper right, the four crystals are now four ages: the Gnostics and early Christians, the eleventh century, the alchemists and early science, and materialism. A man in a top hat gazes at the gold ball he holds up, the same ball that crowns the ring: he makes a god of matter. Three axes mark space and a separate arrow marks time.',
  round:
    'A gold light runs clockwise from A, the Anthropos, to B, his shadow, C, the serpent, D, the stone, and back to A. In every crystal it splits into four and becomes one again. Each round brightens the human figure in the middle: the whole becomes conscious.',
};

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'The crystals',
    text: 'Jung prints the quaternios as flat diagrams and describes each as a double pyramid. Here they are drawn as solid bodies. The order of the four names at the corners follows the family ties that he explains in ¶360 and ¶361.',
  },
  {
    label: 'Figures',
    text: 'Moses carries his staff and tablets, Zipporah a jar from the well of Exodus 2, Miriam the timbrel of Exodus 15, and Jethro, priest of Midian, a censer on a short chain. The shadows below are the same drawings, turned over.',
  },
  {
    label: 'Four ages',
    text: 'The four figures are types, not portraits: a praying Christian as in the catacombs, a monk, an alchemist and a man of science of the nineteenth century. The periods are those of ¶367 to 368 and ¶392 to 406.',
  },
  {
    label: 'Rounds of the light',
    text: 'Four rounds are a choice of this picture. Jung’s formula needs only one. The figure in the middle is the Anthropos of the first step.',
  },
];

type Rgb = readonly [number, number, number];
const TONES: readonly { line: Rgb; shade: Rgb }[] = [
  { line: [142, 137, 127], shade: [106, 102, 94] },
  { line: [244, 240, 232], shade: [190, 184, 171] },
  { line: [218, 181, 62], shade: [172, 141, 48] },
];

function palette(tone: number): Palette {
  const level = clamp(tone, 0, 2);
  const index = Math.min(1, Math.floor(level));
  const mix = (part: 'line' | 'shade'): string => {
    const a = TONES[index][part];
    const b = TONES[index + 1][part];
    return `rgb(${a.map((value, spot) => Math.round(lerp(value, b[spot], level - index))).join(',')})`;
  };
  return { line: mix('line'), shade: mix('shade'), shadow: `rgb(${TONES[0].line.join(',')})`, accent: GOLD, cover: BLACK };
}

const colorsOf = (tone: number): Colors => {
  const { line, shade } = palette(tone);
  return { line, shade, hidden: palette(tone * 0.5).shade, accent: GOLD };
};

/** Way of the lower end from hanging (0) to closed (1), in links from the top point. */
function wayOf(share: number): Pt {
  const k = clamp(share);
  return [-1.12 * Math.sin(Math.PI * k) ** 0.9, 3.985 * (1 - k)];
}
/** Where the end waits for the visitor. */
const WAITING = 0.44;

const createCrystalsScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let frame: Frame = frameOf(640, 460);
  let art = new Art(frame);
  let looks = looksOf(frame);
  let look: Look = { ...looks[step] };
  let tween: { from: Look; to: Look; start: number; long: number; spring: boolean; spin: number } | null = null;
  let viewShare = 1;
  let view: View = 'family';
  let leaving: { view: View; from: number; share: number } | null = null;

  /* the chain in the hand of the visitor; only the plate starts with the finished ring */
  const rope = new Necklace();
  const asPlate = Boolean(options.plate);
  let closed = step > PULL_STEP || (step === PULL_STEP && asPlate);
  /** Who holds the lower end: nobody, the picture itself, a finger or the keys. */
  let holder: 'none' | 'picture' | 'finger' | 'keys' = 'none';
  let lift = 0;
  let goal: Pt = [0, 4];
  let freeFor = 0;
  let flash = 0;
  /** Side of the ball on which its name stands (-1 left, 1 right), and how much of it and of the dashed path is seen. */
  let nameSide: -1 | 1 = -1;
  let named = 1;

  let seconds = 0;
  let turned = 0;
  let sinceStep = 0;
  /** Place of the light on the ring in crystals, and the rounds that are done. */
  let light = 0;
  let rounds = 0;
  let dawn = 0;
  let told = '';

  let raf = 0;
  let last = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;
  let backKey = '';

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'crystals';
  const picture = document.createElement('div');
  picture.className = 'crystals__picture';
  const canvases = ['back', 'solid'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'crystals__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-canvas', name);
    picture.appendChild(canvas);
    return canvas;
  });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'crystals__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const lineLayer = new Layer(svg, 'lines');
  const pullLayer = new Layer(svg, 'pull');
  const viewLayers = new Map<View, Layer>(VIEWS.map((name) => [name, new Layer(svg, name)]));
  const captionLayer = new Layer(svg, 'caption');
  const handle = document.createElement('div');
  handle.className = 'crystals__ball';
  handle.tabIndex = 0;
  handle.setAttribute('role', 'slider');
  handle.setAttribute('aria-label', 'Lowest point of the chain, the rotundum');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-valuemin', '0');
  handle.setAttribute('aria-valuemax', '100');
  picture.appendChild(handle);
  const line = document.createElement('p');
  line.className = 'crystals__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  /* The line under the ages changes by itself. A screen reader finds all four in this list instead. */
  const fourAges = document.createElement('ol');
  fourAges.className = 'sr-only';
  fourAges.append(...AGE_WORDS.map((words) => Object.assign(document.createElement('li'), { textContent: words.join(' ') })));
  root.append(picture, line, fourAges);
  host.appendChild(root);

  /** Without a drawing surface the labels, the ball and the sentence still work. */
  const contexts = canvases.map((canvas) => (typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d')));

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    art = new Art(frame);
    looks = looksOf(frame);
    sprites.clear();
    warmShadow = contexts[1] ? shadowTasks() : [];
    backKey = '';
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

  const labelSize = (): number => labelSizeOf(frame);

  /* ---------- plates as ready pictures ---------- */

  interface Sprite {
    canvas: HTMLCanvasElement;
    x: number;
    y: number;
    dense: number;
  }
  const sprites = new Map<string, Sprite | null>();
  let warmShadow: (() => void)[] = [];

  function memberSprite(index: number, size: number, inverted: boolean, front: boolean): Sprite | null {
    const member = FAMILY[index];
    return spriteOf(`${member}-${Math.round(size)}`, art.member(member, size), inverted ? 0.12 : front ? 1 : 0.86);
  }

  /** The two sets of figures and the coils used to be traced together halfway through the change. */
  function shadowTasks(): (() => void)[] {
    const { peopleSize, yaw, coilSize } = looks[1];
    return [
      ...FAMILY.map((_, index) => () => memberSprite(index, peopleSize, false, Math.cos(yaw + index * TAU / 4) > 0)),
      ...FAMILY.map((_, index) => () => memberSprite(index, peopleSize, true, false)),
      () => spriteOf('board', art.board.plate, 0.1),
      () => art.coil(coilSize).back.prepare(),
      () => art.coil(coilSize).front.prepare(),
    ];
  }

  /** Figures ride on turning arms, so each is drawn once and then only moved. */
  function spriteOf(key: string, plate: Plate, tone: number): Sprite | null {
    const name = `${key} ${tone}`;
    const known = sprites.get(name);
    if (known !== undefined) return known;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const { ink, data } of plate.cuts) {
      const stride = ink === 'cover' ? 2 : 3;
      for (let index = 0; index < data.length; index += stride) {
        x0 = Math.min(x0, data[index]);
        x1 = Math.max(x1, data[index]);
        y0 = Math.min(y0, data[index + 1]);
        y1 = Math.max(y1, data[index + 1]);
      }
    }
    const canvas = document.createElement('canvas');
    const ctx = typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d');
    if (!ctx) {
      sprites.set(name, null);
      return null;
    }
    const dense = pixels < 2 ? pixels * 2 : pixels;
    const x = Math.floor(x0 - 3);
    const y = Math.floor(y0 - 3);
    canvas.width = Math.ceil((x1 - x + 3) * dense);
    canvas.height = Math.ceil((y1 - y + 3) * dense);
    ctx.setTransform(dense, 0, 0, dense, -x * dense, -y * dense);
    plate.draw(ctx, palette(tone));
    const made = { canvas, x, y, dense };
    sprites.set(name, made);
    return made;
  }

  function stamp(ctx: CanvasRenderingContext2D, sprite: Sprite | null, x: number, y: number, scale: number, alpha: number, flip = false, mirror = false): void {
    if (!sprite || alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    ctx.translate(x, y);
    ctx.scale(mirror ? -scale : scale, flip ? -scale : scale);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite.canvas, sprite.x, sprite.y, sprite.canvas.width / sprite.dense, sprite.canvas.height / sprite.dense);
    ctx.restore();
  }

  function put(ctx: CanvasRenderingContext2D, plate: Plate, x: number, y: number, tone: number, alpha = 1, options: { scale?: number; turn?: number; reveal?: number; mirror?: boolean } = {}): void {
    if (alpha <= 0.01) return;
    const { scale = 1, turn = 0, reveal = 1, mirror = false } = options;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(mirror ? -scale : scale, scale);
    plate.draw(ctx, palette(tone), reveal);
    ctx.restore();
  }

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  /* ---------- the chain in this moment ---------- */

  const pulling = (): boolean => step === PULL_STEP && !closed && !tween;

  function pointsNow(): Pt[] {
    if (!pulling() || holder === 'none' && freeFor <= 0) return chainOf(look);
    return rope.at.map(([x, y]) => [look.x + x * look.len, look.y + y * look.len] as Pt);
  }

  /** Each crystal turns slowly; where names stand beside the corners it only sways. */
  function yawNow(): number[] {
    const sway = look.yaw + SWAY * Math.sin(seconds * 0.42) * clamp(1 - look.snake);
    const yaw = [0, 1, 2, 3].map((index) => sway + turned * (index % 2 ? -1 : 1) + look.snake * index * 0.21);
    /* In the still view, show all four paths to B in clear relief. */
    if (reducedMotion && step === LIGHT_STEP) yaw[0] = Math.PI / 12;
    return yaw;
  }

  /* ---------- painting ---------- */

  function arms(ctx: CanvasRenderingContext2D, solid: Solid, level: number, front: boolean): void {
    const { weight, narrow } = frame;
    const show = level === 0 ? look.people : level === 1 ? look.shades * look.g1 : level === 2 ? look.rivers * look.g2 : look.elements * look.g3;
    if (show <= 0.01) return;
    const reach = lerp(1, look.reach, level === 1 && look.g1 < 1 ? look.g1 : show);
    const tone = [1, 0.1, 0.8, 0.8][level];
    const colors = palette(tone);
    const order = [0, 1, 2, 3].sort((a, b) => cornerOf(solid, a).near - cornerOf(solid, b).near);
    const spread = look.g2 * show;
    const flanking = level < 2 && spread > 0.65;
    ctx.save();
    ctx.globalAlpha = Math.min(1, show * 1.4);
    for (const index of order) {
      const corner = cornerOf(solid, index);
      if (corner.near > 0 !== front) continue;
      const { stand } = postOf(solid, index, reach, spread);
      const burin = new Burin(ctx);
      const gap = narrow ? 1.6 : 2.6;
      for (const side of [-gap / 2, gap / 2]) burin.wedge(corner.at[0], corner.at[1] + side, stand.at[0], stand.at[1] + side, weight * 1.1, weight * 1.1);
      burin.ink(front ? colors.line : colors.shade);
    }
    /* When the perches flank the glass, all four silhouettes must cover the arms. */
    for (const index of order) {
      const { stand, scale: sized } = postOf(solid, index, reach, spread);
      const near = stand.near > 0;
      if ((flanking || near) !== front) continue;
      const [x, y] = stand.at;
      if (level < 2) {
        const small = look.peopleSize < 0.13 * frame.height;
        const plateScale = (small ? 0.5 : 1) * lerp(0.94, 1, stand.near);
        stamp(ctx, spriteOf('board', art.board.plate, tone), x, y, plateScale, 1, level === 1);
        const goalSize = [looks[0], looks[1], looks[2]].reduce((best, each) => (Math.abs(each.peopleSize - look.peopleSize) < Math.abs(best - look.peopleSize) ? each.peopleSize : best), looks[0].peopleSize);
        const scale = (look.peopleSize / Math.round(goalSize)) * sized;
        stamp(ctx, memberSprite(index, goalSize, level === 1, near), x, y + (level ? 1 : -1), scale, 1, level === 1);
      } else if (level === 3) {
        stamp(ctx, spriteOf(`thing-${index}`, art.thing(index, looks[2].thingSize), 1), x, y, look.thingSize / Math.round(looks[2].thingSize), 1);
      }
    }
    ctx.restore();
  }

  /** Four streams that pour from the arms of the third crystal. */
  function streams(ctx: CanvasRenderingContext2D, solid: Solid, front: boolean): void {
    const show = look.rivers * look.g2;
    if (show <= 0.01) return;
    const { weight, narrow } = frame;
    const colors = palette(0.9);
    ctx.save();
    for (let index = 0; index < 4; index += 1) {
      const stand = standOf(solid, index, lerp(1, look.reach, show));
      if (stand.near > 0 !== front) continue;
      const bed = riverOf(frame, index, stand.at);
      const strands = narrow ? 4 : 5;
      const end = Math.floor((bed.length - 1) * clamp(show * 1.2));
      const flow = seconds * 1.7 + index;
      for (let strand = 0; strand < strands; strand += 1) {
        const k = strand / (strands - 1) - 0.5;
        const path = strandOf(frame, bed, k);
        const outer = strand === 0 || strand === strands - 1;
        const cut = new Burin(ctx);
        const limit = Math.min(end, path.length - 1 - (strand * 5) % 8);
        const lineWidth = (i: number): number => {
          const t = i / (path.length - 1);
          const swell = outer ? 0.96 + 0.19 * Math.cos(t * 16) : 0.78 * smooth(-0.6, 0.35, Math.cos(t * (18 + strand * 3) - flow + strand * 3));
          return weight * swell * (1 - smooth(limit - 10, limit, i));
        };
        let width = lineWidth(0);
        for (let i = 1; i <= limit; i += 1) {
          const next = lineWidth(i);
          cut.wedge(...path[i - 1], ...path[i], width, next);
          width = next;
        }
        ctx.globalAlpha = show * (front ? 1 : 0.75);
        cut.ink(outer ? colors.line : colors.shade);
      }
      if (end === bed.length - 1) {
        const [x, y] = bed[end];
        const h = frame.height;
        const side = index < 2 ? 1 : -1;
        const ripples = new Burin(ctx);
        for (const [u, v, span] of [[-0.01, 0, 0.032], [-0.046, 0.013, 0.048], [0.006, 0.021, 0.029]]) {
          const sx = x + (u + 0.004 * Math.sin(flow + v * 90)) * h * side;
          const sy = y + v * h;
          ripples.wedge(sx, sy, sx + span * h * side, sy, weight, 0.08);
        }
        ripples.ink(colors.shade);
      }
    }
    ctx.restore();
  }

  function paintSolid(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const points = pointsNow();
    const yaw = yawNow();
    const solids = solidsOf(frame, look, points, yaw);
    const { height: h } = frame;
    const tones = [look.tone0, look.tone1, look.tone2, look.tone3];

    solids.forEach((solid, level) => arms(ctx, solid, level, false));
    streams(ctx, solids[2], false);
    const [cx, cy] = points[2];
    const joint = look.coil * look.g1;
    const coil = joint > 0.01 ? art.coil(looks[look.coilSize > 0.17 * h ? 1 : 2].coilSize) : null;
    const coilScale = look.coilSize / Math.round(looks[look.coilSize > 0.17 * h ? 1 : 2].coilSize);
    if (coil) put(ctx, coil.back, cx, cy - 0.1 * look.coilSize, 0.7, joint, { scale: coilScale });
    solids.forEach((solid, index) => {
      const station = step === AGES_STEP ? ageLight(index) : 0;
      drawSolid(ctx, solid, colorsOf(tones[index]), {
        crown: index === 0 ? look.crown * 1.15 : 0,
        lit: station,
        phase: seconds * 1.3,
      });
    });
    if (coil) put(ctx, coil.front, cx, cy - 0.1 * look.coilSize, 1, joint, { scale: coilScale });
    if (look.tension > 0.01) paintTension(ctx, points[2]);
    if (look.god > 0.01) {
      const { plate } = art.god;
      const sprite = spriteOf('god', plate, 2);
      stamp(ctx, sprite, points[0][0], points[0][1] + 2, 1, look.god);
    }
    if (look.man > 0.01) {
      const { plate, size } = art.man;
      const scale = 1 - look.g1;
      stamp(ctx, spriteOf('man', plate, 1), points[1][0], points[1][1] + scale * size, scale, look.man, false, true);
    }
    solids.forEach((solid, level) => arms(ctx, solid, level, true));
    streams(ctx, solids[2], true);
    beads(ctx, points);
    if (step === LIGHT_STEP) paintLight(ctx, solids);
    if (flash > 0.01) paintFlash(ctx, points[0]);
  }

  /** Two ropes pull the serpent, one toward each side of the picture. */
  function paintTension(ctx: CanvasRenderingContext2D, [x, y]: Pt): void {
    const { width: w, narrow, weight } = frame;
    const edge = narrow ? 5 : 12;
    const barb = narrow ? 5 : 8;
    for (const [side, color] of [[-1, INK], [1, '#a7a29a']] as const) {
      const burin = new Burin(ctx);
      const from = x + side * look.coilSize * (side < 0 ? 0.62 : 0.54);
      const to = lerp(from, side < 0 ? edge : w - edge, look.tension);
      burin.wedge(from, y, to, y, weight * 1.8, weight * 1.8);
      for (const way of [-1, 1]) burin.wedge(to, y, to - side * barb, y + way * barb * 0.6, weight * 1.8, weight * 1.2);
      burin.ink(color);
    }
  }

  /** The points of the chain, and the gold ball at its end. */
  function beads(ctx: CanvasRenderingContext2D, points: readonly Pt[]): void {
    const r = art.jointRadius;
    const grown = [1, 1, look.g1, look.g2, look.g3];
    ctx.save();
    points.forEach(([x, y], index) => {
      if (index === 4 || grown[index] < 0.99) return;
      if (index === 0 && look.god > 0.4) return;
      if (index === 2 && look.coil > 0.4) return;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = index === 0 || (index === 1 && step < 2) ? GOLD : INK;
      ctx.fill();
      ctx.lineWidth = frame.weight * 1.6 * (index === 1 ? 1 - 0.95 * look.man : 1);
      ctx.strokeStyle = BLACK;
      ctx.stroke();
    });
    ctx.restore();
    if (look.ball > 0.01) {
      const [x, y] = points[4];
      const { plate } = art.ball;
      const small = lerp(1, frame.narrow ? 0.66 : 0.62, look.snake);
      stamp(ctx, spriteOf('ball', plate, 2), x, y, small, look.ball);
    }
  }

  /** Lines that spring from the place where the two ends meet. */
  function paintFlash(ctx: CanvasRenderingContext2D, [x, y]: Pt): void {
    const burin = new Burin(ctx);
    const reach = (frame.narrow ? 60 : 130) * (1 - flash * flash);
    for (let ray = 0; ray < 26; ray += 1) {
      const angle = (ray / 26) * TAU + 0.1;
      const inner = reach * lerp(0.42, 0.95, 1 - flash) * (ray % 2 ? 0.82 : 1);
      const outer = reach * (ray % 2 ? 0.8 : 1) + 6;
      if (outer > inner) burin.wedge(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner, x + Math.cos(angle) * outer, y + Math.sin(angle) * outer, frame.weight * 2.4 * flash, frame.weight * 0.6 * flash);
    }
    burin.ink(GOLD);
  }

  /** A notched point with a black edge to separate it from the fine hatching. */
  function lightArrow(ctx: CanvasRenderingContext2D, [x, y]: Pt, turn: number, length: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(length * 0.58, 0);
    ctx.lineTo(-length * 0.52, -length * 0.42);
    ctx.lineTo(-length * 0.27, 0);
    ctx.lineTo(-length * 0.52, length * 0.42);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = frame.weight * 2.4;
    ctx.strokeStyle = BLACK;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.restore();
  }

  /** The light: one at every point, four on the way between two points. */
  function paintLight(ctx: CanvasRenderingContext2D, solids: readonly Solid[]): void {
    const show = clamp(look.self * 1.5 - 0.5);
    if (show <= 0) return;
    const burin = new Burin(ctx);
    const { weight, narrow } = frame;
    const trail = 0.92;
    ctx.save();
    ctx.globalAlpha = show;
    const spots: { at: Pt; r: number }[] = [];
    /* close to a point the four lights go out and one lights up in their place */
    const apart = Math.min(light % 1, 1 - (light % 1));
    const four = smooth(0.045, 0.15, apart);
    const place = (solid: Solid, corner: Pt, t: number): Pt => (t < 0.5 ? mixPt(solid.from, corner, t * 2) : mixPt(corner, solid.to, t * 2 - 1));
    /* Keep the full way through the current crystal legible between pulses. */
    const active = solids[Math.floor(light) % 4];
    const corners = [0, 1, 2, 3].map((index) => cornerOf(active, index));
    for (const { at: corner } of corners) {
      burin.wedge(...active.from, ...corner, weight * 1.3, weight * 1.8);
      burin.wedge(...corner, ...active.to, weight * 1.8, weight * 1.3);
    }
    for (const back of [1, 0]) {
      const at = light - back;
      const index = ((Math.floor(at) % 4) + 4) % 4;
      const solid = solids[index];
      const now = at - Math.floor(at) + back;
      const start = Math.max(0, now - trail);
      const end = Math.min(1, now);
      if (end <= start || light < back) continue;
      for (let corner = 0; corner < 4; corner += 1) {
        const { at: where, near } = cornerOf(solid, corner);
        const parts = 18;
        for (let part = 0; part < parts; part += 1) {
          const t0 = lerp(start, end, part / parts);
          const t1 = lerp(start, end, (part + 1) / parts);
          const w0 = 1 - (now - t0) / trail;
          const w1 = 1 - (now - t1) / trail;
          const a = place(solid, where, t0);
          const b = place(solid, where, t1);
          const strong = weight * (near > -0.2 ? 4.2 : 2.2);
          burin.wedge(a[0], a[1], b[0], b[1], strong * w0, strong * w1);
        }
        if (!back) spots.push({ at: place(solid, where, end), r: (narrow ? 3.1 : 5) * (near > -0.2 ? 1 : 0.7) * four });
      }
      if (!back) spots.push({ at: now < 0.5 ? solid.from : solid.to, r: (narrow ? 5 : 8.5) * (1 - smooth(0.02, 0.11, apart)) });
    }
    burin.ink(GOLD);
    ctx.fillStyle = '#ffe39c';
    for (const { at, r } of spots) {
      if (r < 0.3) continue;
      ctx.beginPath();
      ctx.arc(at[0], at[1], r, 0, TAU);
      ctx.fill();
    }
    const [cx, cy] = frame.middle;
    const radius = look.ringSize + art.ring(looks[LIGHT_STEP].ringSize).half;
    /* Stagger the barbs in depth where the turning facets pass one another. */
    corners.forEach(({ at: corner, near }, i) => {
      const toward = Math.atan2(active.to[1] - corner[1], active.to[0] - corner[0]);
      lightArrow(ctx, mixPt(corner, active.to, 0.34 + near * 0.075), toward, narrow ? 8 : 13);
      const angle = (i + 1 / 3) * TAU / 4;
      const [x, y] = onRing(angle, radius);
      lightArrow(ctx, [cx + x, cy + y], angle, narrow ? 11 : 18);
    });
    ctx.restore();
  }

  /** Below zero the opening caption stays up with the first crystal lit. */
  function ageNow(): number {
    if (reducedMotion || step !== AGES_STEP) return -1;
    return ((sinceStep % (AGE_REST + 4 * AGE_SECONDS)) - AGE_REST) / AGE_SECONDS;
  }
  /** How strongly an age is lit in this moment. */
  function ageLight(index: number): number {
    const age = ageNow();
    if (index === 0 && age < 0.1) return 1;
    const off = age - index;
    return smooth(0, 0.1, off) * (1 - smooth(0.92, 1, off));
  }
  const ageShown = (index: number): number => (reducedMotion ? 1 : clamp((sinceStep - 0.5 - index * 0.36) / 0.8)) * look.ages;

  function paintBack(ctx: CanvasRenderingContext2D): void {
    const stations = [0, 1, 2, 3].map((index) => (look.ages > 0 ? `${ageShown(index).toFixed(2)}/${ageLight(index).toFixed(1)}` : ''));
    const key = [look.snake, look.ringSize, look.x, look.y, look.len, look.self, look.man, look.g1, dawn, rounds, look.ages, ...stations].map((value) => (typeof value === 'number' ? value.toFixed(3) : value)).join(' ');
    if (key === backKey) return;
    backKey = key;
    clear(ctx);
    const { middle, narrow } = frame;

    const ground = clamp(1 - Math.abs(look.g2)) * (1 - 0.35 * look.g1);
    if (ground > 0.01) {
      const y = look.y + look.len + lerp(art.man.size, narrow ? 1 : 2, look.g1);
      put(ctx, art.ground, frame.width / 2, y, 0.35, ground);
      if (look.man > 0.01) {
        const span = art.man.size * (1 - look.g1) * 0.26;
        const base = new Burin(ctx);
        base.wedge(look.x - span, y, look.x + span, y, frame.weight, frame.weight);
        base.ink(palette(0.35).line);
      }
    }

    if (look.self > 0.01) {
      for (let round = 1; round <= ROUNDS; round += 1) {
        const share = clamp(dawn - round + 1);
        if (share > 0.01) put(ctx, art.dawn(round, round === ROUNDS ? wordBoxes() : []), middle[0], middle[1], 1, look.self * (round === ROUNDS ? 0.8 : 0.9), { reveal: 1, scale: lerp(round === ROUNDS ? 0.93 : 0.86, 1, share), turn: 0 });
      }
      const { plate, size } = art.self;
      const bright = dawn / ROUNDS;
      put(ctx, plate, middle[0], middle[1] + size * 0.51, lerp(-0.1, 1, bright), look.self * lerp(0.5, 1, bright));
    }

    if (look.snake > 0.01) paintSnake(ctx);

    if (look.ages > 0.01) {
      for (let index = 0; index < 4; index += 1) {
        const { plate } = art.age(index);
        const [x, y] = ageSpot(art, index);
        const shown = ageShown(index);
        const lit = ageLight(index);
        put(ctx, plate, x, y, reducedMotion ? 1 : lerp(0.55, 1, lit), Math.min(1, shown * 4), { reveal: shown, mirror: index < 2 });
      }
      const [x, y] = axesSpot(art);
      put(ctx, art.axes.plate, x, y, 1, ageShown(3), { reveal: ageShown(3) });
    }
  }

  /** Room of the words of the last step, counted from the middle of the ring. */
  function wordBoxes(): Box[] {
    const size = labelSize();
    const field = new LabelField();
    const [cx, cy] = frame.middle;
    const state: LabelSpec = { key: 'state', lines: [{ text: 'unconscious' }, { text: 'wholeness' }], spots: [statePlace(size)] };
    return [...labelsOf('round', frame, looks[LIGHT_STEP], art, size), state].map(({ lines, spots }) => {
      const box = field.boxOf(lines, size, rowOf(size), spots[0]);
      const pad = frame.narrow ? 5 : 9;
      return { x0: box.x0 - cx - pad, y0: box.y0 - cy - pad, x1: box.x1 - cx + pad, y1: box.y1 - cy + pad };
    });
  }
  const statePlace = (size: number): Spot => ({ x: frame.width - (frame.narrow ? 5 : 14), y: frame.height - (frame.narrow ? 6 : 14) - rowOf(size), anchor: 'end' });

  /** The snake grows from the lowest point of the ring up both sides, until its mouth finds its tail. */
  function paintSnake(ctx: CanvasRenderingContext2D): void {
    const size = look.ringSize;
    const nominal = [looks[3], looks[4]].reduce((best, each) => (Math.abs(each.ringSize - size) < Math.abs(best - size) ? each.ringSize : best), looks[3].ringSize);
    const ring = art.ring(nominal);
    const [cx, cy] = frame.middle;
    const scale = size / nominal;
    const share = look.snake;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    if (share < 0.999) {
      const far = ring.radius * 2;
      const open = share * Math.PI;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let part = 0; part <= 24; part += 1) {
        const [x, y] = onRing(Math.PI - open + (2 * open * part) / 24, far);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ring.body.draw(ctx, palette(1));
      ctx.restore();
    } else ring.body.draw(ctx, palette(1));
    const reach = TAU - ring.neck;
    const neck = lerp(Math.PI + 0.1, TAU, share) - reach * share;
    const [x, y] = onRing(neck, ring.radius);
    if (share > 0.05) {
      ctx.translate(x, y);
      ctx.rotate(neck + reach * 0.32);
      ring.head.draw(ctx, palette(1));
    }
    ctx.restore();
  }

  /* ---------- lines, ball and hint ---------- */

  const pathOf = (points: readonly Pt[]): string => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

  function drawLines(): void {
    const { narrow, weight } = frame;
    lineLayer.begin();
    if (view === 'closed' || view === 'ages') {
      const [cx, cy] = frame.middle;
      const ages = view === 'ages';
      const gap = ages ? (narrow ? 8 : 14) : (narrow ? 5 : 11);
      const r = look.ringSize + art.ring(looks[3].ringSize).half * 2.1 + gap;
      const arrows: [string, number, number][] = ages
        ? [1, 2, 3].map((i) => [`age-${i}`, i * TAU / 4 - 0.46, i * TAU / 4 + 0.46])
        : [['descent', 0.3, 1.18], ['ascent', TAU - 1.18, TAU - 0.3]];
      for (const [key, from, to] of arrows) {
        const share = viewShare;
        const arc = Array.from({ length: 24 }, (_, index) => {
          const [x, y] = onRing(lerp(from, lerp(from, to, share), index / 23), r);
          return [cx + x, cy + y] as Pt;
        });
        lineLayer.shape(`arc-${key}`, 'path', { d: pathOf(arc), fill: 'none', stroke: SOFT, 'stroke-width': weight * 1.4 });
        const [ax, ay] = arc[23];
        const [bx, by] = arc[20];
        const turn = Math.atan2(ay - by, ax - bx);
        const barb = (narrow ? 6 : 10) * (ages ? 1.35 : 1);
        lineLayer.shape(`tip-${key}`, 'path', { d: pathOf([[ax - Math.cos(turn - 0.5) * barb, ay - Math.sin(turn - 0.5) * barb], [ax, ay], [ax - Math.cos(turn + 0.5) * barb, ay - Math.sin(turn + 0.5) * barb]]), fill: 'none', stroke: SOFT, 'stroke-width': weight * 1.4 });
      }
      lineLayer.group.setAttribute('opacity', String(viewShare));
    } else lineLayer.group.setAttribute('opacity', '1');
    lineLayer.end();
  }

  /** The ring round the ball, the way it wants to go, and its name. */
  function drawPull(): void {
    /* it stays while the ring closes, so that the keyboard does not lose it */
    const live = step === PULL_STEP && (!tween || closed);
    handle.hidden = !live;
    const [x, y] = pointsNow()[4];
    if (live) {
      handle.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      handle.setAttribute('aria-valuenow', String(closed ? 100 : Math.round(clamp(lift) * 100)));
      handle.setAttribute('aria-valuetext', closed ? 'closed into a ring' : lift < 0.05 ? 'hanging straight down' : `raised ${Math.round(clamp(lift) * 100)} percent`);
    }
    const show = live && !closed ? viewShare : 0;
    pullLayer.show(show);
    pullLayer.begin();
    if (show > 0.01) {
      const { narrow, weight } = frame;
      const [px, py] = frame.peak;
      /* the ring breathes a little; the name beside it stands still */
      const rim = art.ball.r + (narrow ? 4 : 6);
      const r = rim + (reducedMotion || holder === 'finger' ? 0 : 1.6 * Math.sin(seconds * 3));
      pullLayer.shape('halo', 'circle', { cx: x, cy: y, r, fill: 'none', stroke: GOLD, 'stroke-width': weight * 1.5 });
      const far = Math.hypot(x - px, y - py);
      if (far > (narrow ? 60 : 110) && named > 0.01) {
        /* a dashed path leads from the ball to the top point, in a wide arc when the chain hangs in between */
        const hangs = nameSide > 0 ? 1 - smooth(0.04, 0.3, lift) : 0;
        const left = Math.min(x, px);
        const [ux, uy] = [lerp(left - far * 0.2, x - far * 0.42, hangs), lerp(y - far * 0.44, y - far * 0.2, hangs)];
        const [vx, vy] = [lerp(left - far * 0.12, px - far * 0.42, hangs), lerp(py + far * 0.26, py + far * 0.14, hangs)];
        const from = art.ball.r + (narrow ? 8 : 12);
        const path = Array.from({ length: 41 }, (_, index) => {
          const t = index / 40;
          const s = 1 - t;
          const along = (a: number, b: number, c: number, d: number): number => s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
          return [along(x, ux, vx, px), along(y, uy, vy, py)] as Pt;
        }).filter((point) => Math.hypot(point[0] - x, point[1] - y) > from && Math.hypot(point[0] - px, point[1] - py) > (narrow ? 12 : 18));
        pullLayer.shape('way', 'path', { d: pathOf(path), fill: 'none', stroke: GOLD, 'stroke-width': weight * 1.5, 'stroke-dasharray': narrow ? '3 5' : '5 7', opacity: named });
        const [ax, ay] = path[path.length - 1];
        const [bx, by] = path[path.length - 3];
        const turn = Math.atan2(ay - by, ax - bx);
        const barb = narrow ? 7 : 11;
        pullLayer.shape('tip', 'path', { d: pathOf([[ax - Math.cos(turn - 0.5) * barb, ay - Math.sin(turn - 0.5) * barb], [ax, ay], [ax - Math.cos(turn + 0.5) * barb, ay - Math.sin(turn + 0.5) * barb]]), fill: 'none', stroke: GOLD, 'stroke-width': weight * 1.8, 'stroke-linejoin': 'round', opacity: named });
      }
      const size = labelSize();
      /* the name keeps to the side of the ball that is away from the chain */
      const words = ['rotundum,', narrow ? 'the lowest' : 'the lowest point'];
      const long = Math.max(...words.map((word) => estimateTextWidth(word, size, 600)));
      const off = rim + (narrow ? 7 : 10);
      const free = nameSide < 0 ? x - off - long > 5 : x + off + long < frame.width - 5;
      const below = y + rim + size + rowOf(size) + 4 < frame.height;
      words.forEach((word, index) => {
        const spot: Spot = free
          ? { x: x + nameSide * off, y: Math.min(y, frame.height - rowOf(size) - 1) + size * 0.35 + (index - 0.5) * rowOf(size), anchor: nameSide < 0 ? 'end' : 'start' }
          : { x: clamp(x, long / 2 + 5, frame.width - long / 2 - 5), y: (below ? y + rim + size + 3 : y - rim - rowOf(size) - 5) + index * rowOf(size), anchor: 'middle' };
        text(pullLayer, `lowest-${index + 1}`, { text: word, color: GOLD, weight: index ? 500 : 600 }, spot, size).setAttribute('opacity', named.toFixed(2));
      });
    }
    pullLayer.end();
  }

  /* ---------- labels ---------- */

  function text(layer: Layer, key: string, entry: LabelLine, spot: Spot, size: number): SVGElement {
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
    return node;
  }

  /** The labels of a view belong to its finished picture, so they are set once for each size. */
  function drawLabels(): void {
    const size = labelSize();
    const field = new LabelField();
    for (const name of VIEWS) {
      const layer = viewLayers.get(name) as Layer;
      field.reset(frame.width, frame.height, frame.narrow ? 4 : 8);
      layer.begin();
      for (const spec of labelsOf(name, frame, looks[VIEW_STEP[name]], art, size)) {
        let best = spec.spots[0];
        let least = Number.POSITIVE_INFINITY;
        spec.spots.forEach((spot, order) => {
          const cost = field.cost(field.boxOf(spec.lines, size, rowOf(size), spot)) + order * 0.01;
          if (cost < least) {
            least = cost;
            best = spot;
          }
        });
        best = field.clamp(field.boxOf(spec.lines, size, rowOf(size), best), best);
        const box = field.boxOf(spec.lines, size, rowOf(size), best);
        field.block({ x0: box.x0 - 6, y0: box.y0 - 1, x1: box.x1 + 6, y1: box.y1 + 1 });
        spec.lines.forEach((entry, row) => {
          const node = text(layer, row ? `${spec.key}-${row + 1}` : spec.key, entry, { ...best, y: best.y + row * rowOf(size) }, size);
          if (name === 'ages' && row === 0) {
            const number = document.createElementNS(SVG_NS, 'tspan');
            number.setAttribute('fill', GOLD);
            number.setAttribute('font-weight', '700');
            number.textContent = entry.text[0];
            node.replaceChildren(number, entry.text.slice(1));
          }
        });
      }
      if (name === 'ages') {
        const [cx, cy] = axesSpot(art);
        const { size: length, apart } = art.axes;
        const y = cy - length - 7;
        text(layer, 'space', { text: 'space', color: INK }, { x: cx, y, anchor: 'middle' }, size);
        text(layer, 'time', { text: 'time', color: INK }, { x: cx + apart, y, anchor: 'middle' }, size);
      }
      layer.end();
    }
  }

  function showLabels(): void {
    for (const [name, layer] of viewLayers) {
      const share = name === view ? viewShare : leaving?.view === name ? leaving.share : 0;
      layer.show(share);
    }
    const ages = viewLayers.get('ages') as Layer;
    if (view === 'ages') {
      AGES.forEach(({ key }, index) => {
        for (const node of ages.group.querySelectorAll(`[data-label^="${key}"]`)) {
          node.setAttribute('opacity', String(Math.round(ageShown(index) * 100) / 100));
          node.setAttribute('fill', ageLight(index) > 0.5 ? INK : SOFT);
        }
      });
      for (const key of ['space', 'time']) ages.group.querySelector(`[data-label="${key}"]`)?.setAttribute('opacity', String(Math.round(ageShown(3) * 100) / 100));
    }
    /* what the figure in the middle stands for */
    const show = view === 'round' ? viewShare : 0;
    captionLayer.show(show);
    captionLayer.begin();
    if (show > 0.01) {
      const size = labelSize();
      const done = rounds >= ROUNDS;
      const { x, y } = statePlace(size);
      text(captionLayer, 'state', { text: done ? 'conscious' : 'unconscious', color: done ? GOLD : SOFT }, { x, y, anchor: 'end' }, size);
      text(captionLayer, 'state-2', { text: 'wholeness', color: done ? GOLD : SOFT }, { x, y: y + rowOf(size), anchor: 'end' }, size);
    }
    captionLayer.end();
  }

  /* ---------- words ---------- */

  function say([name, words]: Words): void {
    if (told === name + words) return;
    told = name + words;
    lineName.textContent = name;
    lineText.textContent = words;
  }

  function updateWords(): void {
    svg.setAttribute('aria-label', SUMMARIES[view]);
    root.setAttribute('data-step', String(step + 1));
    /* the round of the ages goes on for ever, so it is not read aloud again and again */
    line.setAttribute('aria-live', step === AGES_STEP ? 'off' : 'polite');
    line.setAttribute('aria-hidden', String(step === AGES_STEP));
    fourAges.hidden = step !== AGES_STEP;
    root.setAttribute('data-ring', closed || step > PULL_STEP ? 'closed' : 'open');
    if (step === PULL_STEP) {
      if (closed) say(RING);
      else if (holder === 'finger' || holder === 'keys') say(lift > 0.8 ? NEARLY : lift > 0.04 ? RISING : OPEN);
      else if (freeFor > 0) say(FALLEN);
      else say(OPEN);
    } else if (step === AGES_STEP && ageNow() >= 0) say(AGE_WORDS[Math.min(3, Math.floor(ageNow()))]);
    else if (step === LIGHT_STEP) say(ROUND_WORDS[Math.min(ROUNDS, rounds)]);
    else say(READOUTS[step]);
  }

  /* ---------- pulling ---------- */

  /** Takes the chain as it hangs in this moment into the hand. */
  function takeRope(): void {
    rope.take(pointsNow(), look.len);
    lift = clamp(1 - rope.end[1] / 4);
  }

  /** The nearer the end comes to the top, the closer one looks. */
  function fitRope(): void {
    const target = looks[PULL_STEP];
    const depth = clamp(rope.end[1], 0, 4);
    look.x = frame.peak[0];
    look.y = frame.peak[1];
    look.len = (2 * frame.span) / (4 + depth);
    lift = clamp(1 - rope.end[1] / 4);
    look.slim = lerp(looks[2].slim, target.slim + 0.03, smooth(0, 0.75, lift));
  }

  function close(): void {
    const points = pointsNow();
    const target = looks[PULL_STEP];
    const [t0, t1, t2, t3] = turnsOf(points, CLOSED);
    look = { ...look, t0, t1, t2, t3, snake: 0 };
    closed = true;
    holder = 'none';
    hand.drop();
    freeFor = 0;
    lift = 1;
    enter('closed');
    updateWords();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    flash = 1;
    tween = { from: { ...look }, to: target, start: -1, long: CLOSING_MS, spring: true, spin: turned };
    request();
  }

  /** Opens the ring again at its highest point. */
  function open(): void {
    closed = false;
    /* the snake lets go and slips away while the chain opens */
    look = { ...look, t0: CLOSED[0], t1: CLOSED[1], t2: CLOSED[2], t3: CLOSED[3] };
    if (reducedMotion) look = { ...look, snake: 0, coil: 1, crown: 1 };
    rope.take(chainOf(look), look.len);
    enter('open');
  }

  const nearEnough = (): number => (frame.narrow ? 30 : 46);

  function releaseRope(): void {
    holder = 'none';
    rope.hold = null;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rope.take(STRAIGHT.map((_, index) => [0, index] as Pt).concat([[0, 4]]), 1);
      freeFor = 0.01;
      fitRope();
      placeName(0);
      updateWords();
      paint();
      return;
    }
    freeFor = 0.01;
    updateWords();
    request();
  }

  function moveRope(seconds_: number): void {
    if (holder === 'none') {
      freeFor += seconds_;
      rope.hold = null;
      rope.run(seconds_);
      fitRope();
      if (freeFor > 3.4 && rope.speed < 0.5) {
        /* after a while the chain lifts its end again and waits */
        holder = 'picture';
        goal = [rope.end[0], rope.end[1]];
        freeFor = 0;
        updateWords();
      }
      return;
    }
    if (holder === 'picture') {
      const share = WAITING + 0.03 * Math.sin(seconds * 0.9);
      const [x, y] = wayOf(share);
      const k = 1 - Math.exp(-seconds_ * 1.9);
      goal = [lerp(goal[0], x, k), lerp(goal[1], y, k)];
      rope.hold = goal;
    } else {
      const now = rope.hold ?? rope.end;
      const k = holder === 'finger' ? 1 - Math.exp(-seconds_ * 30) : 1 - Math.exp(-seconds_ * 7);
      rope.hold = [lerp(now[0], goal[0], k), lerp(now[1], goal[1], k)];
    }
    rope.run(seconds_);
    fitRope();
    if (holder !== 'picture') {
      const [x, y] = rope.end;
      updateWords();
      if (Math.hypot(x, y) * look.len < nearEnough() || (holder === 'keys' && lift > 0.965)) close();
    }
  }

  /** The name of the ball changes its side when the last crystal swings over, and fades for that moment. */
  function placeName(delta: number): void {
    const points = pointsNow();
    const lean = (points[3][0] - points[4][0]) / look.len;
    const side = lean > 0.28 ? -1 : lean < 0.14 ? 1 : nameSide;
    const falling = holder === 'none' && freeFor > 0 && rope.speed > 1.2;
    if (delta <= 0) {
      nameSide = side;
      named = 1;
    } else if (side !== nameSide || falling) {
      named = Math.max(0, named - delta / 0.14);
      if (named <= 0) nameSide = side;
    } else named = Math.min(1, named + delta / 0.25);
  }

  /** Brings the chain to its place at once, for visitors who want no movement. */
  function settleRope(): void {
    rope.hold = goal;
    rope.settle();
    fitRope();
    placeName(0);
    updateWords();
    if (Math.hypot(...rope.end) * look.len < nearEnough()) close();
    else paint();
  }

  /** A place in the picture as a place of the lower end, in links from the top point. */
  function reachTo(px: number, py: number): Pt {
    const drop = py - frame.peak[1];
    const len = linkFor(frame.span, drop);
    let x = (px - frame.peak[0]) / len;
    let y = drop / len;
    x = Math.min(x, 0.02);
    y = Math.max(y, -0.05);
    const far = Math.hypot(x, y);
    if (far > 3.98) {
      x *= 3.98 / far;
      y *= 3.98 / far;
    }
    return [x, y];
  }

  /* ---------- time ---------- */

  function paint(): void {
    const [back, solid] = contexts;
    if (back) paintBack(back);
    if (solid) paintSolid(solid);
    drawLines();
    drawPull();
    showLabels();
  }

  /** Brings in the words of a view; those of the last one go first. */
  function enter(next: View): void {
    if (next === view) return;
    leaving = { view, from: viewShare, share: viewShare };
    view = next;
    viewShare = reducedMotion ? 1 : 0;
    if (reducedMotion) leaving = null;
    updateWords();
  }

  const viewOf = (index: number): View => VIEWS.find((name) => VIEW_STEP[name] === index && (index !== PULL_STEP || name === (closed ? 'closed' : 'open'))) as View;

  function advance(now: number, delta: number): void {
    seconds += delta;
    sinceStep += delta;
    turned += delta * 0.1 * look.snake;
    if (flash > 0) flash = Math.max(0, flash - delta / 0.75);
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / tween.long);
      const { from, to, spring, spin } = tween;
      const k = spring ? 1 - Math.exp(-6.5 * t) * Math.cos(9.5 * t) * (1 - t) : ease(t);
      for (const key of Object.keys(to) as (keyof Look)[]) look[key] = lerp(from[key], to[key], k);
      /* in front of the names and figures of the first steps each crystal shows the side that belongs to them */
      if (to.snake < 0.5) turned = spin * (1 - k);
      const bends = (to.snake < 0.5) !== (from.snake < 0.5);
      if (bends) {
        /* while the chain rolls up or unrolls it moves over, so that its end stays in the picture */
        const least = Math.min(...chainOf(look).map(([x]) => x));
        look.x += Math.max(0, 0.09 * frame.width - least);
      }
      /* The joint slides up the axis. Give the second crystal room to open
         before its four figures and the serpent come into view. */
      const unfolding = !from.g1 && to === looks[1];
      const folding = from.g1 > 0 && !from.g2 && to === looks[0];
      if (unfolding) look.g1 = smooth(0.32, 0.85, t);
      if (folding) look.g1 = from.g1 * (1 - smooth(0.1, 0.5, t));
      const arriving = smooth(bends ? 0.72 : 0.42, 1, t);
      const going = clamp(1 - t / 0.38);
      for (const name of GROUPS) {
        if (unfolding && (name === 'god' || name === 'man')) look[name] = from[name] * (1 - smooth(0, 0.3, t));
        else if (folding && name === 'god') look.god = lerp(from.god, 1, smooth(0.72, 1, t));
        else if (unfolding && (name === 'shades' || name === 'coil')) look[name] = smooth(0.65, 0.96, t);
        else if (folding && (name === 'shades' || name === 'coil')) look[name] = from[name] * (1 - smooth(0, 0.24, t));
        else if (to[name] > from[name]) look[name] = lerp(from[name], to[name], arriving);
        else if (to[name] < from[name]) look[name] = lerp(to[name], from[name], going);
      }
      if (to.snake > from.snake) look.snake = lerp(from.snake, 1, smooth(spring ? 0.06 : 0.55, 1, t));
      else if (to.snake < from.snake) look.snake = lerp(to.snake, from.snake, clamp(1 - t / 0.4));
      viewShare = smooth(0.72, 1, t);
      if (leaving) leaving.share = leaving.from * clamp(1 - t / 0.2);
      if (t >= 1) {
        look = { ...to };
        tween = null;
        viewShare = 1;
        leaving = null;
        if (step === PULL_STEP && !closed) {
          takeRope();
          holder = 'picture';
          goal = [rope.end[0], rope.end[1]];
          placeName(0);
        }
      }
    } else if (viewShare < 1) {
      viewShare = Math.min(1, viewShare + delta / 0.35);
      if (leaving) leaving.share = Math.max(0, leaving.share - delta / 0.16);
      if (viewShare >= 1) leaving = null;
    }
    if (pulling() && look.snake > 0) look.snake = Math.max(0, look.snake - delta / 0.28);
    else if (pulling() && look.coil < 1) {
      /* it winds round the middle point again */
      look.coil = Math.min(1, look.coil + delta / 0.4);
      look.crown = look.coil;
    }
    if (step === AGES_STEP && !tween) updateWords();
    if (pulling() && (holder !== 'none' || freeFor > 0)) moveRope(delta);
    if (pulling()) placeName(delta);
    if (step === LIGHT_STEP && !tween) {
      light += delta / PASSAGE;
      const done = Math.floor(light / 4);
      if (done !== rounds) {
        rounds = done;
        if (rounds <= ROUNDS) updateWords();
      }
      dawn = Math.min(ROUNDS, dawn + clamp(Math.min(ROUNDS, rounds) - dawn, 0, delta / 1.1));
    }
  }

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    const gap = last ? (now - last) / 1000 : 0.034;
    const calm = !tween && !hand.held && holder !== 'keys' && freeFor <= 0 && flash <= 0 && step !== LIGHT_STEP;
    /* at rest thirty pictures a second are enough */
    if (!calm || gap >= 0.03) {
      last = now;
      advance(now, Math.min(0.05, gap));
      paint();
    }
    /* Use the existing clock, one drawing per frame while the neighbouring step is visible. */
    if (visible && warmShadow.length && (step === 0 || step === 2 || (step === 1 && tween))) warmShadow.shift()?.();
    if (!reducedMotion && visible) request();
  }

  function request(): void {
    if (raf || disposed || reducedMotion || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  /** The finished state of the step, without the way there. */
  function rest(): void {
    tween = null;
    flash = 0;
    leaving = null;
    holder = 'none';
    freeFor = 0;
    look = { ...looks[step] };
    view = viewOf(step);
    viewShare = 1;
    if (step === LIGHT_STEP && reducedMotion) {
      rounds = ROUNDS;
      dawn = ROUNDS;
      light = ROUNDS * 4 + 0.5;
    }
    if (step === PULL_STEP && !closed) {
      look = openLook();
      rope.take(chainOf(look), look.len);
      const [x, y] = wayOf(WAITING);
      goal = [x, y];
      rope.hold = goal;
      rope.settle();
      holder = 'picture';
      fitRope();
      placeName(0);
    }
    if (reducedMotion) {
      turned = 0;
      seconds = 0;
    }
    sinceStep = 99;
    updateWords();
  }

  /** The chain of the third step without its load, ready to be pulled. */
  function openLook(): Look {
    return { ...looks[2], x: frame.peak[0], y: frame.peak[1], len: frame.span / 4, people: 0, shades: 0, rivers: 0, elements: 0, tension: 0, reach: 1 };
  }

  function goTo(index: number): void {
    const before = step;
    const from: Look = { ...look };
    if (before === PULL_STEP && !closed) {
      const [t0, t1, t2, t3] = turnsOf(pointsNow(), index > PULL_STEP ? CLOSED : STRAIGHT);
      Object.assign(from, { t0, t1, t2, t3 });
    }
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    holder = 'none';
    hand.drop();
    freeFor = 0;
    if (step === PULL_STEP) closed = before > PULL_STEP || asPlate;
    else closed = step > PULL_STEP;
    light = 0;
    rounds = 0;
    dawn = 0;
    sinceStep = 0;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    leaving = { view, from: viewShare, share: viewShare };
    view = viewOf(step);
    viewShare = 0;
    /* Keep a fixed starting pose for the lift and return of the first joint.
       The other changes retain their existing frame-to-frame easing. */
    look = before < 2 && step < 2 ? { ...from } : from;
    const to = step === PULL_STEP && !closed ? openLook() : looks[step];
    /* the four sides of a crystal are alike, so a quarter turn more or less is not seen */
    const quarter = Math.PI / 2;
    turned -= quarter * Math.round(turned / quarter);
    tween = { from, to, start: -1, long: TWEEN_MS, spring: false, spin: turned };
    updateWords();
    request();
  }

  /* ---------- events ---------- */

  function placeOf(event: PointerEvent): Pt {
    const box = picture.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  const hand = followPointer(handle, {
    press(event) {
      if (step !== PULL_STEP || tween) return null;
      const [px, py] = placeOf(event);
      const [x, y] = pointsNow()[4];
      root.classList.add('is-pulling');
      if (!closed) {
        if (holder === 'none' && freeFor <= 0) takeRope();
        holder = 'finger';
        freeFor = 0;
        goal = reachTo(x, y);
        updateWords();
      }
      request();
      return { dx: x - px, dy: y - py, x: px, y: py };
    },
    move(event, grip) {
      const [px, py] = placeOf(event);
      if (closed) {
        if (Math.hypot(px - grip.x, py - grip.y) < nearEnough() * 1.7) return;
        open();
        holder = 'finger';
      }
      /* the ball moves under the finger while it is being pulled */
      grip.dx *= 0.9;
      grip.dy *= 0.9;
      goal = reachTo(px + grip.dx, py + grip.dy);
      if (reducedMotion) settleRope();
      else request();
    },
    release() {
      root.classList.remove('is-pulling');
      if (!disposed && holder === 'finger') releaseRope();
    },
  });

  function onKey(event: KeyboardEvent): void {
    if (step !== PULL_STEP) return;
    const way = { ArrowUp: 1, ArrowRight: 1, PageUp: 2, ArrowDown: -1, ArrowLeft: -1, PageDown: -2, Home: -99, End: 99, Enter: 99, ' ': 99 }[event.key];
    if (way === undefined) return;
    event.preventDefault();
    if (tween || (closed && way > 0)) return;
    let share = 1;
    if (closed) open();
    else {
      if (holder === 'none' && freeFor <= 0) takeRope();
      share = holder === 'keys' ? clamp(1 - goal[1] / 3.985) : lift;
    }
    share = clamp(share + way * 0.1);
    freeFor = 0;
    holder = 'keys';
    goal = wayOf(share);
    if (reducedMotion) settleRope();
    else request();
  }

  handle.addEventListener('keydown', onKey);

  function onResize(): void {
    if (disposed) return;
    hand.drop();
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

  /** The crystals rest while the picture is out of sight. */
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
  rest();
  if (step === 0 && !reducedMotion && typeof requestAnimationFrame === 'function') {
    /* at the start the crystal turns into its place while the figures step on to its arms */
    look = { ...look, yaw: look.yaw - 1.9, people: 0, god: 0, man: 0, crown: 0, reach: 1 };
    viewShare = 0;
    tween = { from: { ...look }, to: looks[0], start: -1, long: OPENING_MS, spring: false, spin: 0 };
  }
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
        if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
        raf = 0;
        /* Leave an open chain exactly where the visitor brought it. */
        if (pulling()) {
          if (holder === 'finger') holder = 'picture';
          goal = [...rope.end];
          viewShare = 1;
          leaving = null;
          placeName(0);
          updateWords();
        } else rest();
        hand.drop();
        paint();
      } else request();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      warmShadow = [];
      tween = null;
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      hand.dispose();
      handle.removeEventListener('keydown', onKey);
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      for (const sprite of sprites.values()) {
        if (sprite) sprite.canvas.width = 0;
      }
      sprites.clear();
      root.remove();
    },
  };
};

export default createCrystalsScene;

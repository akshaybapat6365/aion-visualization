/*
 * Chapter 3. One gold thread. Under the ground an old woman spins it; above the
 * ground it draws the figures that people take for a mother, a love, a god.
 * People are engraved and solid, the inner images are nothing but thread.
 *
 * Land, people and thread lie on canvases of their own. At rest only the
 * spindle turns and a few bright places run along the thread; they have a
 * canvas to themselves, so that nothing else has to be drawn again. Words are
 * SVG, everything that can be chosen is an HTML button.
 */

import { BLACK, GOLD, INK, LABEL_FONT, LabelField, Layer, SVG_NS, ease, followPointer } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory } from '../../types';
import { CARRIERS, CARRIER_PLACES, LONG, ROLES, SHORT, cast, frameOf, innerX, locketAt, onSag, relief, sag, square, threads, yoked } from './compose';
import type { Frame, Role, Stand, Threads } from './compose';
import { TAU, clamp, lerp, smooth } from './engrave';
import type { Palette, Plate, Pt } from './engrave';
import { PORTRAITS } from './figures';
import { CARRIER_NAMES, cornersOf, labelSizeOf, labelsOf, ringOf, rowOf } from './labels';
import type { LabelSpec } from './labels';
import { earth, hills, road, stairs } from './land';
import { POSES, begin, father, girl, head, lady, limb, man, mixPose, mother, profileHead, son } from './people';
import type { PoseName } from './people';
import { copyOf, drawn, lay, running } from './strand';
import type { Strand } from './strand';
import { SPINNER_HEADS, VISAGES, handKnot, knot, locket, restingSpindle, shrine, spindle, spinner, visage, yoke } from './things';
import './thread.css';

const STEPS = 6;
const CHOICE_STEP = 1;
const RELIEF_STEP = 4;
const SQUARE_STEP = 5;

/** Length of a change from step to step, of the thread that changes its bearer, and of the first picture, in seconds. */
const CHANGE = 1.25;
const DRESS = 1.05;
const OPENING = 2;

type Sentence = readonly [string, string];
const SENTENCES: readonly Sentence[] = [
  ['A mother of thread', 'She is larger than the real mother, and the son looks only at her.'],
  ['', ''],
  ['Two images', 'Their threads catch in a jagged knot. Stairs lead down to the unconscious.'],
  ['Two nets', 'His gaze stops at the anima. Hers stops at the animus.'],
  ['What the hand can take', 'A mood and an opinion turn white below their hands. The gold pair stays.'],
  ['', ''],
];
/** What he sees and who stands there, for each of the three women. */
const SEEN: readonly Sentence[] = [
  ['He sees the gold image.', 'Under it stands his mother, with a shawl and a basket.'],
  ['He sees the same gold image.', 'Under it stands his first love, a girl with braids and a flower.'],
  ['He sees the same gold image.', 'Under it stands a later love, a woman with her hair in a knot.'],
];
const FOURS: readonly Sentence[] = [
  ['Four for a man', 'He himself, the woman, the anima and the Wise Old Man, all on one thread.'],
  ['Four for a woman', 'She herself, the man, the animus and the Chthonic Mother, all on one thread.'],
];

const SUMMARIES: readonly string[] = [
  'A young man looks up at a tall woman drawn with one gold thread, his inner picture of his mother. The thread comes from an old woman in a cave under his feet, the Spinning Woman, who spins illusion. His real mother stands beyond the gold figure, with a basket. He turns his back on the road to a village, real life.',
  'Behind the young man stands the anima in faint gold, the image of woman in him. In her robe are a goddess with a crown of rays, a beloved with a flower, a sister with a braid and a little daughter with pigtails. In front of him stand his mother, his first love and a later love. Choose one of them, and she carries the bright gold image.',
  'A grown man and a woman face each other. Behind the man stands the anima, who relates, behind the woman the animus, who knows, both drawn with gold thread. Between the raised hands of these two the threads catch in a jagged knot, animosity. The father, the first carrier, stands beside the animus. Stairs lead down to the unconscious.',
  'The woman’s animus lies like a gold net over the man, the man’s anima like a gold net over the woman. Each gaze stops at the net, and each points at the other, sure of being right. In the cave an open locket shows the father a man pictures, in gold thread, and the real father, half hidden by a veil.',
  'Anima and animus stand as a divine pair under a carved yoke between two pillars. A mood and an opinion slide down the threads as knots and turn white below the hands of the man and the woman. The gold pair stays.',
  'One closed gold thread draws a square, a pattern for the self. The man and the woman hold its sides. From its upper corners rise two gold figures, for a man the anima and the Wise Old Man.',
];

/* ---------- colors ---------- */

type Rgb = readonly [number, number, number];
/** Gray, ivory and gold, each as a line and as a lighter hatching. */
const TONES: readonly { line: Rgb; shade: Rgb }[] = [
  { line: [146, 141, 131], shade: [108, 104, 96] },
  { line: [244, 240, 232], shade: [190, 184, 171] },
  { line: [218, 181, 62], shade: [172, 141, 48] },
];
const THREAD = 'rgb(222 184 64)';
const SHINE = 'rgb(250 232 170)';
const HALO = 'rgb(0 0 0 / 0.72)';

const palettes = new Map<number, Palette>();
function palette(tone: number): Palette {
  const key = Math.round(clamp(tone, 0, 2) * 24);
  let found = palettes.get(key);
  if (!found) {
    const low = Math.min(1, Math.floor(key / 24));
    const t = key / 24 - low;
    const mix = (part: 'line' | 'shade'): string => `rgb(${TONES[low][part].map((value, index) => Math.round(lerp(value, TONES[low + 1][part][index], t))).join(' ')})`;
    found = { line: mix('line'), shade: mix('shade'), shadow: mix('shade'), accent: THREAD, cover: BLACK };
    palettes.set(key, found);
  }
  return found;
}

/* ---------- what is in the picture at one moment ---------- */

interface Figure {
  x: number;
  size: number;
  tone: number;
  /** How much of the person is engraved, and whether they come or go. */
  shown: number;
  comes: boolean;
  turn: number;
  from: PoseName;
  to: PoseName;
  bend: number;
}

/** Shares from 0 to 1 of everything that is neither a person nor a thread. */
const PROPS = ['road', 'hills', 'faces', 'relief', 'locket', 'sight', 'stairs', 'rest'] as const;
type Prop = (typeof PROPS)[number];
type Props = Record<Prop, number>;

const propsOf = (step: number): Props => ({
  road: step === 0 ? 1 : 0,
  hills: step === 0 ? 0.9 : step === RELIEF_STEP ? 0.42 : 0.62,
  faces: step === CHOICE_STEP ? 1 : 0,
  relief: step === RELIEF_STEP ? 1 : 0,
  locket: step === 3 ? 1 : 0,
  sight: step === 3 ? 1 : 0,
  stairs: step === 2 ? 1 : 0,
  rest: step === SQUARE_STEP ? 1 : 0,
});

type Line = 'his' | 'hers' | 'leadHis' | 'leadHers';
const LINES: readonly Line[] = ['his', 'hers', 'leadHis', 'leadHers'];
/** The order in which they lie on one another. */
const DRAWN: readonly Line[] = ['leadHis', 'leadHers', 'hers', 'his'];
const lineOf = (course: Threads, name: Line): Strand | null => (name === 'his' ? course.his : name === 'hers' ? course.hers : course.lead[name === 'leadHis' ? 0 : 1]);

interface Yarn {
  strand: Strand;
  /** Share that has been drawn out of the spindle. */
  out: number;
}

interface Room {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface View {
  people: Record<Role, Figure>;
  props: Props;
  yarn: Record<Line, Yarn>;
}

/** A finished drawing, kept as an image. Its place is counted from the origin of the drawing. */
interface Sprite {
  image: HTMLCanvasElement;
  x: number;
  y: number;
  width: number;
  height: number;
}

const HAT = { son: { wear: 'hair' }, man: { wear: 'hair', beard: 'short' }, lady: { wear: 'bun' } } as const;
const SIZE: Record<Role, number> = { son: 0.96, man: 1, mother: 1, girl: 0.84, lady: 0.98, father: 1 };
const BUILD: Record<Role, (size: number, weight: number) => Plate> = { son, man, mother, girl, lady, father };
const moves = (role: Role): role is keyof typeof HAT => role in HAT;

const now = (): number => (typeof performance === 'undefined' ? Date.now() : performance.now());

const createThreadScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  const plain = Boolean(options.plate);
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEPS - 1);
  let choice = 0;
  let hers = false;
  let disposed = false;

  /* ---------- elements ---------- */

  const root = document.createElement('div');
  root.className = 'thread-scene';
  const picture = document.createElement('div');
  picture.className = 'thread-scene__picture';
  const canvas = (name: string): HTMLCanvasElement => {
    const node = document.createElement('canvas');
    node.className = 'thread-scene__canvas';
    node.setAttribute('aria-hidden', 'true');
    node.dataset.canvas = name;
    picture.appendChild(node);
    return node;
  };
  const canvases = { hills: canvas('hills'), road: canvas('road'), earth: canvas('earth'), rear: canvas('rear'), cast: canvas('cast'), front: canvas('front'), live: canvas('live') };
  type Paper = keyof typeof canvases;
  const papers = Object.keys(canvases) as Paper[];
  const contexts = {} as Record<Paper, CanvasRenderingContext2D | null>;
  for (const name of papers) contexts[name] = typeof CanvasRenderingContext2D === 'undefined' ? null : canvases[name].getContext('2d');

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'thread-scene__svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const stepLayers = Array.from({ length: STEPS }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const cornerLayers = [new Layer(svg, 'corners-man'), new Layer(svg, 'corners-woman')];

  /* the three women can be tapped, and the gold image can be dragged from one to the next */
  const women = document.createElement('div');
  women.className = 'thread-scene__women';
  women.setAttribute('role', 'group');
  women.setAttribute('aria-label', 'Who carries the gold image');
  const buttons = CARRIER_NAMES.map((name, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'thread-scene__woman';
    button.setAttribute('aria-label', name);
    button.dataset.index = String(index);
    women.appendChild(button);
    return button;
  });
  picture.appendChild(women);

  const four = document.createElement('div');
  four.className = 'thread-scene__switch';
  four.setAttribute('role', 'group');
  four.setAttribute('aria-label', 'Whose four figures');
  const fours = ['for a man', 'for a woman'].map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    four.appendChild(button);
    return button;
  });
  picture.appendChild(four);

  const line = document.createElement('p');
  line.className = 'thread-scene__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, lineText);
  root.append(picture, line);
  host.appendChild(root);

  /* ---------- measures and prepared drawings ---------- */

  let frame: Frame = frameOf(640, 460);
  let pixels = 1;
  let courses = new Map<string, Threads>();
  let plates = new Map<string, Plate>();
  let sprites = new Map<string, Sprite | null>();
  let landDrawn = false;

  const courseOf = (index: number, who = choice, woman = hers): Threads => {
    const key = index === CHOICE_STEP ? `${index}-${who}` : index === SQUARE_STEP ? `${index}-${woman}` : String(index);
    let course = courses.get(key);
    if (!course) {
      course = threads(frame, index, who, woman);
      courses.set(key, course);
    }
    return course;
  };

  const plateOf = (key: string, make: () => Plate): Plate => {
    let plate = plates.get(key);
    if (!plate) {
      plate = make();
      plates.set(key, plate);
    }
    return plate;
  };

  /** The image of a drawing in one tone. */
  function spriteOf(key: string, make: () => Plate, tone: number): Sprite | null {
    const id = `${key}@${tone}`;
    let sprite = sprites.get(id);
    if (sprite !== undefined) return sprite;
    const plate = plateOf(key, make);
    const [left, top, x1, y1] = plate.extent();
    /* whole pixels, so that a drawing keeps its fine lines */
    const [x0, y0] = [Math.floor(left), Math.floor(top)];
    const image = document.createElement('canvas');
    const ctx = contexts.cast ? image.getContext('2d') : null;
    sprite = null;
    if (ctx) {
      const edge = 2;
      const [width, height] = [Math.ceil(x1 - x0 + 2 * edge), Math.ceil(y1 - y0 + 2 * edge)];
      image.width = Math.round(width * pixels);
      image.height = Math.round(height * pixels);
      ctx.setTransform(pixels, 0, 0, pixels, (edge - x0) * pixels, (edge - y0) * pixels);
      plate.draw(ctx, palette(tone));
      sprite = { image, x: x0 - edge, y: y0 - edge, width, height };
    }
    sprites.set(id, sprite);
    return sprite;
  }

  /** Puts a drawing where the canvas stands now: its lines when all is still, its image while things move. */
  function stamp(ctx: CanvasRenderingContext2D, key: string, make: () => Plate, tone: number): void {
    if (!tween && !pull) {
      plateOf(key, make).draw(ctx, palette(tone));
      return;
    }
    /* tones between gray and ivory are mixed from the two */
    const low = spriteOf(key, make, tone < 0.999 ? 0 : 1);
    if (low) ctx.drawImage(low.image, low.x, low.y, low.width, low.height);
    if (tone <= 0.001 || tone >= 0.999) return;
    const high = spriteOf(key, make, 1);
    if (!high) return;
    ctx.globalAlpha = tone;
    ctx.drawImage(high.image, high.x, high.y, high.width, high.height);
    ctx.globalAlpha = 1;
  }

  const bodyOf = (role: Role) => (): Plate => BUILD[role](frame.person * SIZE[role], frame.weight);
  const wayOf = (role: Role): 1 | -1 => (role === 'lady' ? -1 : 1);

  /** The two arms and the head of somebody who can move. */
  function partsOf(role: keyof typeof HAT, from: PoseName, to: PoseName, bend: number, turn: number): [() => Plate, () => Plate, () => Plate] {
    const size = frame.person * SIZE[role];
    const way = wayOf(role);
    const pose = mixPose(POSES[from], POSES[to], bend);
    const make = (draw: (hand: ReturnType<typeof begin>) => void) => (): Plate => {
      const hand = begin(size, frame.weight);
      draw(hand);
      return hand.plate;
    };
    return [
      make((hand) => limb(hand, pose.far, way)),
      make((hand) => limb(hand, pose.near, way, { grip: pose.grip, point: pose.point })),
      make((hand) => {
        const name = bend < 0.5 ? from : to;
        if (name === 'reach' || name === 'point' || (role !== 'son' && name === 'calm' && view.people.man.shown > 0.5)) {
          profileHead(hand, way, turn, HAT[role].wear, role === 'man');
        } else head(hand, { x: 0, y: -6.3, look: way, turn: turn * way, ...HAT[role] });
      }),
    ];
  }

  const spinnerOf = (): Plate => spinner(frame.spin * SPINNER_HEADS, frame.weight);
  const stairsOf = (): Plate => {
    const { man, lady } = cast(frame, 2, 0);
    return stairs(frame, man.x, lady.x);
  };
  const TURNS = 9;
  const spindleOf = (turn: number): Plate => plateOf(`spindle-${turn}`, () => spindle(frame.spin * 1.05, frame.weight, (turn / TURNS) * (TAU / 3)));
  const faceOf = (index: number): Plate => plateOf(`face-${index}`, () => visage(VISAGES[index], 0.72 * frame.gold, frame.weight));
  const shrineOf = (): Plate => {
    const { half, thick, beam } = relief(frame);
    return shrine(half, frame.ground - beam, thick, frame.weight);
  };
  const yokeOf = (): Plate => {
    const { half, thick, rise } = relief(frame);
    return yoke(half + thick * 0.8, yoked(frame), rise, thick, frame.weight);
  };
  const locketOf = (): Plate => {
    const { rx, ry } = locketAt(frame);
    return locket(rx, ry, frame.weight * 0.9);
  };
  const knotOf = (): Plate => plateOf('knot', () => knot(0.13 * frame.gold + 1.4, frame.weight));
  const heldRadius = (): number => Math.max(8, 0.305 * frame.gold);
  const heldKnot = (): Plate => plateOf('held-knot', () => handKnot(heldRadius(), frame.weight));

  /* ---------- the picture now ---------- */

  function figureOf(stand: Stand): Figure {
    return { x: stand.x, size: stand.size, tone: stand.tone, shown: stand.shown, comes: true, turn: stand.turn, from: stand.pose, to: stand.pose, bend: 1 };
  }

  function yarnOf(strand: Strand | null, count: number): Yarn {
    return strand ? { strand: copyOf(strand), out: 1 } : { strand: { x: new Float32Array(count), y: new Float32Array(count), w: new Float32Array(count), behind: 1 }, out: 0 };
  }

  function finished(index: number): View {
    const course = courseOf(index);
    const stands = cast(frame, index, choice);
    const people = {} as Record<Role, Figure>;
    for (const role of ROLES) people[role] = figureOf(stands[role]);
    const yarn = {} as Record<Line, Yarn>;
    for (const name of LINES) yarn[name] = yarnOf(lineOf(course, name), name === 'his' || name === 'hers' ? LONG : SHORT);
    return { people, props: propsOf(index), yarn };
  }

  const copyView = ({ people, props, yarn }: View): View => ({
    people: Object.fromEntries(ROLES.map((role) => [role, { ...people[role] }])) as Record<Role, Figure>,
    props: { ...props },
    yarn: Object.fromEntries(LINES.map((name) => [name, { strand: copyOf(yarn[name].strand), out: yarn[name].out }])) as Record<Line, Yarn>,
  });

  let view: View;
  /** The change under way: the picture before it, the time it has run, its length, and the share of his thread that moves. */
  let tween: { before: View; time: number; length: number; from: number; labels: boolean } | null = null;
  /** The thread between two of the women, while the visitor pulls it or it runs on by itself. */
  let pull: { from: number; to: number; t: number; goal: number } | null = null;
  let seconds = 0;
  let labelShare = 1;
  let leaving = -1;

  /* ---------- painting ---------- */

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  /** The nearest full pixel of the screen. */
  const whole = (value: number): number => Math.round(value * pixels) / pixels;

  function put(ctx: CanvasRenderingContext2D, plate: Plate, x: number, y: number, tone: number, scale = 1): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    plate.draw(ctx, palette(tone));
    ctx.restore();
  }

  function paintLand(): void {
    for (const [name, make] of [['hills', hills], ['road', road], ['earth', earth]] as const) {
      const ctx = contexts[name];
      if (!ctx) continue;
      clear(ctx);
      make(frame).draw(ctx, palette(0));
    }
    landDrawn = true;
  }

  /** Somebody who comes is engraved from the feet upward, somebody who goes is lost the same way. */
  function paintPerson(ctx: CanvasRenderingContext2D, role: Role): void {
    const { x, size, tone, shown, comes, turn, from, to, bend } = view.people[role];
    if (shown <= 0.001) return;
    ctx.save();
    ctx.translate(whole(x), whole(frame.ground));
    ctx.scale(size, size);
    if (shown < 0.999) {
      const reach = frame.person * 1.2;
      const wide = frame.person * 0.7;
      const slant = frame.person * 0.14;
      const front = -reach * (comes ? shown : 1 - shown) - slant * 0.5 + slant * (comes ? shown : 1 - shown);
      ctx.beginPath();
      ctx.moveTo(-wide, front + slant);
      ctx.lineTo(wide, front - slant);
      ctx.lineTo(wide, comes ? reach : -2 * reach);
      ctx.lineTo(-wide, comes ? reach : -2 * reach);
      ctx.closePath();
      ctx.clip();
    }
    if (moves(role)) {
      const [far, near, face] = partsOf(role, from, to, bend, turn);
      const colors = palette(tone);
      /* a pose that is held is an image; on the way between two poses the arms are drawn afresh */
      const still = bend === 0 || bend === 1;
      const name = bend < 0.5 ? from : to;
      if (still) stamp(ctx, `${role}-far-${name}`, far, tone);
      else far().draw(ctx, colors);
      if (role === 'son' && name === 'reach') {
        stamp(ctx, 'son-turned', () => son(frame.person * SIZE.son, frame.weight, true), tone);
      } else stamp(ctx, role, bodyOf(role), tone);
      if (still) stamp(ctx, `${role}-near-${name}`, near, tone);
      else near().draw(ctx, colors);
      face().draw(ctx, view.props.sight ? palette(lerp(tone, 1, view.props.sight)) : colors);
    } else stamp(ctx, role, bodyOf(role), tone);
    ctx.restore();
  }

  /** An image at a place, in one tone and with its own scale. */
  function set(ctx: CanvasRenderingContext2D, key: string, make: () => Plate, x: number, y: number, tone: number, scaleX = 1): void {
    ctx.save();
    ctx.translate(whole(x), whole(y));
    ctx.scale(scaleX, 1);
    stamp(ctx, key, make, tone);
    ctx.restore();
  }

  function paintCast(): void {
    const ctx = contexts.cast;
    if (!ctx) return;
    clear(ctx);
    const { relief: stone, locket: open, rest } = view.props;
    const middle = frame.width / 2;
    if (stone > 0.001) {
      const { thick, beam } = relief(frame);
      /* the pillars rise from the ground, the yoke comes down on them */
      const up = smooth(0, 0.8, stone);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, lerp(frame.ground, 0, up), frame.width, frame.height);
      ctx.clip();
      set(ctx, 'shrine', shrineOf, middle, frame.ground, 0.5);
      ctx.restore();
      set(ctx, 'yoke', yokeOf, middle, beam - (1 - smooth(0.3, 1, stone)) * (beam + thick * 2), 1);
    }
    if (open > 0.02) {
      const { x, y } = locketAt(frame);
      set(ctx, 'locket', locketOf, x, y, 0.9, open);
    }
    /* Only the loose spindle remains in the last picture. */
    if (rest < 1) {
      ctx.globalAlpha = 1 - rest;
      set(ctx, 'spinner', spinnerOf, frame.seat, frame.floor, 0.12, -1);
      ctx.globalAlpha = 1;
    }
    for (const role of ROLES) paintPerson(ctx, role);
  }

  /** One thread, or the part of it that lies on this side of the people. */
  function layYarn(ctx: CanvasRenderingContext2D, { strand, out }: Yarn, front: boolean): void {
    if (out <= 0.001) return;
    const from = front ? strand.behind : 0;
    const to = front ? 1 : strand.behind;
    if (to - from < 0.002) return;
    ctx.strokeStyle = HALO;
    /* the dark edge stops short of both ends, so that two threads can meet without a gap */
    lay(ctx, strand, frame.thread, from + 0.005, to - 0.005, frame.narrow ? 2 : 3);
    const veil = front ? 0 : view.props.faces;
    ctx.globalAlpha = 1 - veil * 0.39;
    ctx.strokeStyle = THREAD;
    lay(ctx, strand, frame.thread * (1 + (front ? 0.23 * view.props.faces : -0.32 * veil)), from, to);
    ctx.globalAlpha = 1;
  }

  /** Each look starts at a visible eye and stops short of the opposite net. */
  function paintSight(ctx: CanvasRenderingContext2D, share: number): void {
    const { ground, person, net, narrow } = frame;
    ctx.save();
    ctx.globalAlpha = share;
    ctx.lineCap = 'round';
    ctx.strokeStyle = palette(0.86).line;
    ctx.lineWidth = narrow ? 1.16 : 1.65;
    for (const [role, other, way] of [['man', 'lady', 1], ['lady', 'man', -1]] as const) {
      const s = person * SIZE[role] / 7.5;
      const from = view.people[role].x + way * 0.35 * s;
      const eye = ground - 7.15 * s;
      /* His look stops before her outstretched hand, hers before his sleeve.
         Two different heights keep the broken lines from forming a cross. */
      const to = view.people[other].x - way * (way === 1 ? 2.57 : 2.14) * net;
      const end = ground - (way === 1 ? 5.64 : 4.79) * net;
      const count = Math.max(2, Math.round(Math.abs(to - from) / (narrow ? 8 : 14)));
      ctx.beginPath();
      for (let i = 0; i < count; i += 1) {
        const a = i / count;
        const b = (i + 0.55) / count;
        ctx.moveTo(lerp(from, to, a), lerp(eye, end, a));
        ctx.lineTo(lerp(from, to, b), lerp(eye, end, b));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The grip follows the bright image, never the one behind the son. */
  function paintGrip(ctx: CanvasRenderingContext2D): void {
    const x = CARRIER_PLACES[choice] * frame.width;
    const y = frame.ground - frame.copy * 6.37;
    const wing = frame.narrow ? 5 : 7;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = frame.narrow ? 1.9 : 2.4;
    ctx.strokeStyle = THREAD;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const tip = x + side * (frame.copy * 0.94 + wing * 1.9);
      ctx.moveTo(tip - side * wing, y - wing);
      ctx.lineTo(tip, y);
      ctx.lineTo(tip - side * wing, y + wing);
    }
    ctx.stroke();
    ctx.restore();
  }

  function paintThreads(): void {
    const { rear, front } = contexts;
    if (!rear || !front) return;
    clear(rear);
    clear(front);
    const { faces, sight } = view.props;
    for (const name of DRAWN) layYarn(rear, view.yarn[name], false);
    if (view.props.stairs > 0) {
      rear.globalAlpha = view.props.stairs;
      plateOf('stairs', stairsOf).draw(rear, palette(0.72));
      rear.globalAlpha = 1;
    }
    if (faces > 0.02) {
      PORTRAITS.forEach(([x, y], index) => {
        const grown = smooth(index * 0.15, 0.55 + index * 0.15, faces);
        if (grown > 0.02) {
          rear.globalAlpha = 0.82;
          put(rear, faceOf(index), innerX(frame) + x * frame.gold, frame.ground + y * frame.gold, 2, grown);
          rear.globalAlpha = 1;
        }
      });
    }
    if (sight > 0.01) paintSight(front, sight);
    for (const name of DRAWN) layYarn(front, view.yarn[name], true);
    if (step === CHOICE_STEP && !pull && !tween && !plain) paintGrip(front);
  }

  /** Rooms on the canvas of the moving things that have to be wiped before the next picture. */
  let used: Room[] = [];

  /** What moves at rest: the spindle, bright places that run along the thread away from it, and the knots. */
  function paintLive(): void {
    const ctx = contexts.live;
    if (!ctx) return;
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    for (const { x, y, width, height } of used) ctx.clearRect(x, y, width, height);
    used = [];
    const { rest } = view.props;
    const turn = reducedMotion || rest > 0 ? 3 : Math.floor((seconds * 1.1 * TURNS) % TURNS);
    const { spin, hang, floor, width } = frame;
    if (rest < 1) {
      ctx.globalAlpha = 1 - rest;
      put(ctx, spindleOf(turn), hang[0], hang[1], 0.3);
      used.push({ x: hang[0] - 0.7 * spin, y: hang[1] - 3, width: 1.4 * spin, height: 1.8 * spin + 6 });
    }
    if (rest > 0) {
      ctx.globalAlpha = rest;
      put(ctx, plateOf('resting', () => restingSpindle(spin, frame.weight)), width / 2, floor - spin * 0.36, 0.32);
      used.push({ x: width / 2 - 4 * spin, y: floor - 2 * spin, width: 7 * spin, height: 2.2 * spin });
    }
    ctx.globalAlpha = 1;
    if (tween || pull) return;
    if (step === RELIEF_STEP) paintKnots(ctx);
    if (!reducedMotion) paintGleams(ctx);
  }

  function paintGleams(ctx: CanvasRenderingContext2D): void {
    const wide = frame.thread * 0.6;
    const { seat, spin, floor } = frame;
    ctx.strokeStyle = SHINE;
    for (const name of ['his', 'hers'] as const) {
      const { strand, out } = view.yarn[name];
      if (out < 1) continue;
      for (let gleam = 0; gleam < 4; gleam += 1) {
        const from = (seconds * 0.04 + gleam / 4 + (name === 'hers' ? 0.12 : 0)) % 1;
        if (step === CHOICE_STEP && from < strand.behind) continue;
        const to = Math.min(1, from + 0.02);
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let index = Math.floor(from * (LONG - 1)); index <= Math.ceil(to * (LONG - 1)); index += 1) {
          x0 = Math.min(x0, strand.x[index]);
          x1 = Math.max(x1, strand.x[index]);
          y0 = Math.min(y0, strand.y[index]);
          y1 = Math.max(y1, strand.y[index]);
        }
        /* nothing shines through the spinner, behind whom the second thread passes */
        if (x1 > seat - 1.9 * spin && x0 < seat + 2 * spin && y1 > floor - 6 * spin) continue;
        if (step === 2 && y1 > frame.ground) continue;
        lay(ctx, strand, wide, from, to);
        used.push({ x: x0 - 4, y: y0 - 4, width: x1 - x0 + 8, height: y1 - y0 + 8 });
      }
    }
  }

  /** Knots that slide down the two threads and hang in ivory below the hands. */
  function paintKnots(ctx: CanvasRenderingContext2D): void {
    const since = seconds - relieved;
    /* a plate shows them already when it begins to move */
    const grown = reducedMotion || plain ? 1 : smooth(0, 0.5, since);
    const at = (course: (typeof sags)[number], t: number, tone: number, size: number): void => {
      const [x, y] = onSag(course, t);
      const r = heldRadius() + 5;
      put(ctx, t === 1 ? heldKnot() : knotOf(), x, y, tone, size * grown);
      used.push({ x: x - r, y: y - r, width: 2 * r, height: 2 * r });
    };
    sags.forEach((course, side) => {
      for (let index = 0; index < 2; index += 1) {
        const t = (0.17 + index * 0.5 + (reducedMotion ? 0 : since * 0.07) + side * 0.02) % 1;
        at(course, t, 2 - smooth(0.9, 1, t), smooth(0, 0.08, t));
      }
      at(course, 1, 1, 1);
    });
  }
  let sags: [ReturnType<typeof sag>, ReturnType<typeof sag>] = [sag(frame, 1), sag(frame, -1)];
  /** When the picture came to rest; the knots start from there. */
  let relieved = 0;

  /** Whether people and threads have changed since they were last drawn. */
  let changed = true;
  function paint(): void {
    if (!landDrawn) paintLand();
    if (changed) {
      canvases.hills.style.opacity = String(Math.round(view.props.hills * 100) / 100);
      canvases.road.style.opacity = String(Math.round(view.props.road * 100) / 100);
      paintCast();
      paintThreads();
    }
    changed = false;
    paintLive();
  }

  /* ---------- words ---------- */

  function text(layer: Layer, key: string, entry: LabelLine, at: Spot, size: number): void {
    const node = layer.shape(`label-${key}`, 'text', {
      x: at.x,
      y: at.y,
      fill: entry.color ?? INK,
      'font-size': size,
      'font-weight': entry.weight ?? 500,
      'text-anchor': at.anchor,
      stroke: BLACK,
      'stroke-width': frame.narrow ? 4 : 5,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'data-label': key,
    });
    if (node.textContent !== entry.text) node.textContent = entry.text;
  }

  /** Every label takes the first of its places that no thread and no other label needs. */
  function setLabels(layer: Layer, specs: readonly LabelSpec[], courses_: readonly Threads[], before: readonly LabelSpec[] = []): void {
    const size = labelSizeOf(frame);
    const row = rowOf(size);
    const field = new LabelField();
    field.reset(frame.width, frame.height, frame.narrow ? 3 : 6);
    for (const course of courses_) {
      for (const strand of [course.his, course.hers, ...course.lead]) {
        if (!strand) continue;
        for (let index = 0; index < strand.x.length; index += 4) field.avoid(strand.x[index], strand.y[index], 6);
      }
    }
    const settle = (spec: LabelSpec): Spot => {
      let best = spec.spots[0];
      let least = Number.POSITIVE_INFINITY;
      spec.spots.forEach((spot, order) => {
        const cost = field.cost(field.boxOf(spec.lines, size, row, spot)) + order * 0.5;
        if (cost < least) [least, best] = [cost, spot];
      });
      best = field.clamp(field.boxOf(spec.lines, size, row, best), best);
      const box = field.boxOf(spec.lines, size, row, best);
      field.block({ x0: box.x0 - 5, y0: box.y0 - 1, x1: box.x1 + 5, y1: box.y1 + 1 });
      return best;
    };
    before.forEach(settle);
    layer.begin();
    for (const spec of specs) {
      const at = settle(spec);
      if (spec.lead) {
        /* from the end of the words to the thing they name */
        const box = field.boxOf(spec.lines, size, row, at);
        const right = spec.lead[0] > (box.x0 + box.x1) / 2;
        const from: Pt = spec.lead[1] > box.y1 && spec.lead[0] >= box.x0 && spec.lead[0] <= box.x1
          ? [spec.lead[0], box.y1 + 3]
          : [right ? box.x1 + 3 : box.x0 - 3, at.y - size * 0.3];
        const long = Math.hypot(spec.lead[0] - from[0], spec.lead[1] - from[1]) || 1;
        const end = 1 - (frame.thread + 1.5) / long;
        layer.shape(`lead-${spec.key}`, 'line', { x1: from[0], y1: from[1], x2: lerp(from[0], spec.lead[0], end), y2: lerp(from[1], spec.lead[1], end), stroke: spec.lines[0].color ?? INK, 'stroke-width': 1, 'stroke-opacity': 0.75 });
      }
      spec.lines.forEach((entry, index) => text(layer, index ? `${spec.key}-${index + 1}` : spec.key, entry, { ...at, y: at.y + index * row }, size));
      if (spec.key.startsWith('carrier-')) {
        const box = field.boxOf(spec.lines, size, row, at);
        const { r, room } = ringOf(frame.narrow);
        layer.shape(`ring-${spec.key}`, 'circle', { cx: box.x0 - room + r + 1, cy: at.y - size * 0.34, r, stroke: GOLD, 'stroke-width': frame.narrow ? 1.3 : 1.6, fill: BLACK, 'data-ring': spec.key });
      }
    }
    layer.end();
  }

  function drawLabels(): void {
    for (let index = 0; index < STEPS; index += 1) {
      const all = index === CHOICE_STEP ? CARRIERS.map((_, who) => courseOf(index, who)) : index === SQUARE_STEP ? [courseOf(index, 0, false), courseOf(index, 0, true)] : [courseOf(index)];
      setLabels(stepLayers[index], labelsOf(index, frame, all[0], labelSizeOf(frame)), all);
    }
    cornerLayers.forEach((layer, index) => setLabels(layer, cornersOf(frame, index === 1), [courseOf(SQUARE_STEP, 0, index === 1)], labelsOf(SQUARE_STEP, frame, courseOf(SQUARE_STEP), labelSizeOf(frame))));
  }

  function showLabels(): void {
    stepLayers.forEach((layer, index) => layer.show(index === step ? labelShare : index === leaving ? 1 - leavingGone : 0));
    const square_ = step === SQUARE_STEP ? labelShare : 0;
    cornerLayers.forEach((layer, index) => layer.show(square_ > 0 && (index === 1) === hers ? Math.min(square_, cornerShare) : 0));
    /* the name of the one who carries the gold is gold too */
    CARRIERS.forEach((_, index) => {
      const on = index === carrierNow();
      const layer = stepLayers[CHOICE_STEP].group;
      layer.querySelector(`[data-label="carrier-${index}"]`)?.setAttribute('fill', on ? GOLD : INK);
      layer.querySelector(`[data-ring="carrier-${index}"]`)?.setAttribute('fill', on ? GOLD : BLACK);
      buttons[index].setAttribute('aria-pressed', String(on));
      buttons[index].tabIndex = on ? 0 : -1;
    });
  }
  let leavingGone = 0;
  let cornerShare = 1;

  function say([name, words]: Sentence): void {
    if (lineName.textContent !== name) lineName.textContent = name;
    if (lineText.textContent !== words) lineText.textContent = words;
  }

  const carrierNow = (): number => (pull ? (pull.t > 0.5 ? pull.to : pull.from) : choice);

  function updateWords(): void {
    say(step === CHOICE_STEP ? SEEN[carrierNow()] : step === SQUARE_STEP ? FOURS[hers ? 1 : 0] : SENTENCES[step]);
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.dataset.step = String(step + 1);
    women.hidden = step !== CHOICE_STEP;
    four.hidden = step !== SQUARE_STEP;
    fours.forEach((button, index) => button.setAttribute('aria-pressed', String((index === 1) === hers)));
  }

  /* ---------- changes ---------- */

  function mixPeople(before: View, t: number): void {
    const stands = cast(frame, step, choice);
    for (const role of ROLES) {
      const a = before.people[role];
      const b = stands[role];
      const figure = view.people[role];
      const k = ease(clamp(t / 0.8));
      figure.x = lerp(a.x, b.x, k);
      figure.size = lerp(a.size, b.size, k);
      figure.turn = lerp(a.turn, b.turn, k);
      figure.tone = lerp(a.tone, b.tone, smooth(0.35, 0.95, t));
      figure.comes = b.shown === 1;
      figure.shown = lerp(a.shown, b.shown, smooth(0.04, 0.72, t));
      figure.from = a.bend > 0.5 ? a.to : a.from;
      figure.to = b.pose;
      figure.bend = figure.from === figure.to ? 1 : k;
    }
  }

  function mixYarn(before: View, t: number, from: number): void {
    const goal = courseOf(step);
    const k = clamp(t / 0.94);
    const run = 0.45 * k + 0.55 * ease(k);
    for (const name of LINES) {
      const old = before.yarn[name];
      const next = lineOf(goal, name);
      const yarn = view.yarn[name];
      if (next && old.out > 0.02) {
        running(old.strand, next, run, yarn.strand, { from: name === 'his' ? from : 0, lift: 0.05 * frame.height });
        yarn.out = 1;
      } else if (next) {
        drawn(next, run, yarn.strand);
        yarn.out = run;
      } else {
        /* what is no longer needed is wound up on the spindle again */
        yarn.out = old.out * (1 - Math.min(1, run * 1.5));
        if (yarn.out > 0.001) drawn(old.strand, yarn.out, yarn.strand);
      }
    }
  }

  function mixProps(before: View, t: number): void {
    const goal = propsOf(step);
    for (const name of PROPS) {
      const comes = goal[name] > before.props[name];
      const window: readonly [number, number] = name === 'hills' || name === 'road' ? [0, 0.6] : comes ? [name === 'relief' ? 0.15 : 0.5, 0.98] : [0, name === 'relief' ? 0.6 : 0.3];
      view.props[name] = lerp(before.props[name], goal[name], smooth(window[0], window[1], t));
    }
  }

  /** The picture at a share of the change under way. */
  function apply(t: number): void {
    if (!tween) return;
    mixPeople(tween.before, t);
    mixYarn(tween.before, t, tween.from);
    mixProps(tween.before, t);
    if (tween.labels) {
      leavingGone = smooth(0, 0.16, t);
      labelShare = smooth(0.66, 0.96, t);
    }
    cornerShare = smooth(0.66, 0.96, t);
    changed = true;
  }

  /** The finished picture of the step, without any way there. */
  function rest(): void {
    tween = null;
    pull = null;
    view = finished(step);
    labelShare = 1;
    leavingGone = 1;
    cornerShare = 1;
    leaving = -1;
    changed = true;
    relieved = seconds;
  }

  function begins(length: number, from = 0, labels = true): void {
    tween = { before: copyView(view), time: 0, length, from, labels };
    apply(0);
  }

  /** The thread on its way from one woman to another. */
  function dress(): void {
    if (!pull) return;
    const [a, b] = [courseOf(CHOICE_STEP, pull.from), courseOf(CHOICE_STEP, pull.to)];
    running(a.his, b.his, pull.t, view.yarn.his.strand, { from: a.fixed, lift: 0.05 * frame.height });
    const [one, two] = [cast(frame, CHOICE_STEP, pull.from), cast(frame, CHOICE_STEP, pull.to)];
    for (const role of CARRIERS) {
      const goes = one[role].tone < two[role].tone;
      view.people[role].tone = lerp(one[role].tone, two[role].tone, goes ? smooth(0.3, 0.75, pull.t) : smooth(0.55, 0.98, pull.t));
    }
    view.people.son.turn = lerp(one.son.turn, two.son.turn, ease(pull.t));
    changed = true;
  }

  function choose(index: number): void {
    const next = clamp(index, 0, CARRIERS.length - 1);
    if (disposed || step !== CHOICE_STEP) return;
    if (tween) rest();
    if (reducedMotion) {
      choice = next;
      rest();
      paint();
    } else if (pull && pull.to === next) {
      pull.goal = 1;
    } else if (pull && pull.from === next) {
      pull.goal = 0;
    } else if (next !== carrierNow() || pull) {
      pull = { from: carrierNow(), to: next, t: 0, goal: 1 };
    }
    updateWords();
    showLabels();
    request();
  }

  function pickFour(woman: boolean): void {
    if (disposed || step !== SQUARE_STEP || hers === woman) return;
    if (tween) rest();
    const before = view;
    hers = woman;
    if (reducedMotion) {
      rest();
      paint();
    } else {
      view = before;
      begins(DRESS, 0, false);
    }
    updateWords();
    showLabels();
    request();
  }

  function goTo(index: number): void {
    const next = clamp(Math.round(index), 0, STEPS - 1);
    if (disposed || next === step) return;
    if (pull) {
      choice = carrierNow();
      pull = null;
    }
    hand.drop();
    leaving = tween && labelShare < 0.5 ? -1 : step;
    step = next;
    if (reducedMotion) {
      rest();
      paint();
    } else {
      begins(CHANGE);
    }
    updateWords();
    showLabels();
    request();
  }

  /* ---------- time ---------- */

  let frameId = 0;
  let last = 0;
  let painted = 0;
  let onScreen = true;

  function advance(delta: number): void {
    seconds += delta;
    if (tween) {
      tween.time += delta;
      const t = clamp(tween.time / tween.length);
      apply(t);
      if (t >= 1) rest();
      showLabels();
    } else if (pull && !hand.held?.moved) {
      const way = Math.sign(pull.goal - pull.t);
      pull.t = way > 0 ? Math.min(1, pull.t + delta / DRESS) : Math.max(0, pull.t - delta / DRESS);
      dress();
      if (pull.t === pull.goal) {
        choice = pull.goal ? pull.to : pull.from;
        rest();
      }
      updateWords();
      showLabels();
    }
  }

  function onFrame(time: number): void {
    frameId = 0;
    if (disposed || reducedMotion || !onScreen) return;
    const delta = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    const busy = Boolean(tween || pull);
    /* at rest thirty pictures a second are enough */
    waited += delta;
    if (busy || time - painted > 30) {
      advance(waited);
      waited = 0;
      painted = time;
      paint();
    }
    request();
  }
  let waited = 0;

  function request(): void {
    if (disposed || reducedMotion || !onScreen || frameId || typeof requestAnimationFrame === 'undefined') return;
    if (!last) last = now();
    frameId = requestAnimationFrame(onFrame);
  }

  function halt(): void {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    last = 0;
  }

  /* What a later step needs is prepared in small portions while nothing moves. */
  let chores: (() => void)[] = [];
  let choreId: ReturnType<typeof setTimeout> | 0 = 0;
  function prepareAll(): void {
    if (plain) return;
    const drawable = Boolean(contexts.cast);
    const path = (make: () => Plate) => (): void => {
      const plate = make();
      if (drawable) plate.prepare();
    };
    const image = (key: string, make: () => Plate, ...tones: number[]) => tones.map((tone) => (): void => { spriteOf(key, make, tone); });
    const arms = ([['son', ['reach', 'calm']], ['man', ['calm', 'point', 'hold']], ['lady', ['calm', 'point', 'hold']]] as const)
      .flatMap(([role, poses]) => poses.flatMap((pose) => {
        const [far, near] = partsOf(role, pose, pose, 1, 0);
        const tone = pose === 'point' ? 0 : 1;
        return [...image(`${role}-far-${pose}`, far, tone), ...image(`${role}-near-${pose}`, near, tone)];
      }));
    chores = [
      ...ROLES.flatMap((role) => image(role, bodyOf(role), 1, 0)),
      ...arms,
      ...VISAGES.map((_, index) => path(() => faceOf(index))),
      ...CARRIERS.map((_, who) => () => { courseOf(CHOICE_STEP, who); }),
      ...[2, 3, 4].map((index) => () => { courseOf(index); }),
      () => { courseOf(SQUARE_STEP, 0, false); },
      () => { courseOf(SQUARE_STEP, 0, true); },
      ...image('shrine', shrineOf, 0, 1), ...image('yoke', yokeOf, 1), ...image('locket', locketOf, 0, 1), ...image('spinner', spinnerOf, 0, 1),
      path(knotOf),
      ...Array.from({ length: TURNS }, (_, turn) => path(() => spindleOf(turn))),
    ];
    nextChore();
  }
  function nextChore(): void {
    if (choreId) clearTimeout(choreId);
    choreId = 0;
    if (disposed || !chores.length) return;
    choreId = setTimeout(() => {
      choreId = 0;
      if (!tween && !pull) chores.shift()?.();
      nextChore();
    }, tween || pull ? 120 : 24);
  }

  /* ---------- the hand of the visitor ---------- */

  let swallow = false;
  const hand = followPointer(women, {
    press(event) {
      if (step !== CHOICE_STEP || !buttons.includes(event.target as HTMLButtonElement)) return null;
      swallow = false;
      return { x: event.clientX, moved: false };
    },
    move(event, held) {
      if (!held.moved && Math.abs(event.clientX - held.x) < 7) return;
      if (!held.moved) {
        held.moved = true;
        if (tween) rest();
        root.classList.add('is-pulling');
      }
      const box = picture.getBoundingClientRect();
      const x = ((event.clientX - box.left) / (box.width || 1));
      const place = clamp(x, CARRIER_PLACES[0], CARRIER_PLACES[2]);
      const from = place < CARRIER_PLACES[1] ? 0 : 1;
      const t = clamp((place - CARRIER_PLACES[from]) / (CARRIER_PLACES[from + 1] - CARRIER_PLACES[from]));
      if (reducedMotion) {
        /* without motion the figure stands on the nearest woman at once */
        const nearest = t > 0.5 ? from + 1 : from;
        if (nearest !== choice) choose(nearest);
        return;
      }
      pull = { from, to: from + 1, t, goal: t > 0.5 ? 1 : 0 };
      dress();
      updateWords();
      showLabels();
      request();
    },
    release(held, up) {
      swallow = !!up && held.moved;
      root.classList.remove('is-pulling');
      if (pull) pull.goal = pull.t > 0.5 ? 1 : 0;
      request();
    },
  });

  function onClick(event: MouseEvent): void {
    if (hand.held) return;
    if (swallow) {
      swallow = false;
      return;
    }
    choose(Number((event.currentTarget as HTMLElement).dataset.index));
  }

  function onKey(event: KeyboardEvent): void {
    const from = pull ? (pull.goal ? pull.to : pull.from) : choice;
    const next = { ArrowRight: from + 1, ArrowUp: from + 1, ArrowLeft: from - 1, ArrowDown: from - 1, Home: 0, End: 2 }[event.key];
    if (next === undefined || step !== CHOICE_STEP) return;
    event.preventDefault();
    const index = clamp(next, 0, 2);
    choose(index);
    buttons[index].focus({ preventScroll: true });
  }

  const pickHis = (): void => pickFour(false);
  const pickHers = (): void => pickFour(true);

  for (const button of buttons) button.addEventListener('click', onClick);
  women.addEventListener('keydown', onKey);
  fours[0].addEventListener('click', pickHis);
  fours[1].addEventListener('click', pickHers);

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
    for (const name of papers) {
      canvases[name].width = Math.round(width * pixels);
      canvases[name].height = Math.round(height * pixels);
    }
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    courses = new Map();
    plates = new Map();
    sprites = new Map();
    used = [];
    landDrawn = false;
    sags = [sag(frame, 1), sag(frame, -1)];
    if (pull) choice = carrierNow();
    hand.drop();
    drawLabels();
    rest();
    const size = labelSizeOf(frame);
    const top = 0.13 * height;
    const low = Math.min(height, frame.ground + size * 1.9);
    const wide = (CARRIER_PLACES[1] - CARRIER_PLACES[0]) * width;
    buttons.forEach((button, index) => {
      const x = CARRIER_PLACES[index] * width;
      const right = Math.min(width - 2, x + wide / 2);
      Object.assign(button.style, { left: `${x - wide / 2}px`, top: `${top}px`, width: `${right - x + wide / 2}px`, height: `${low - top}px` });
    });
    const { top: upper } = square(frame);
    four.style.top = `${lerp(upper, frame.ground, frame.narrow ? 0.66 : 0.6)}px`;
    prepareAll();
    updateWords();
    showLabels();
    paint();
  }

  let lastSize = '';
  function onResize(): void {
    if (disposed) return;
    const size = `${picture.clientWidth}x${picture.clientHeight}`;
    if (size === lastSize) return;
    lastSize = size;
    layout();
    request();
  }

  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
  if (sizes) sizes.observe(picture);
  else window.addEventListener('resize', onResize);
  const sight = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
    if (onScreen) request();
    else halt();
  });
  sight?.observe(root);

  lastSize = `${picture.clientWidth}x${picture.clientHeight}`;
  view = finished(step);
  layout();
  if (!reducedMotion) {
    /* the first picture is drawn before the eyes of the visitor: the thread comes out of the spindle */
    const empty = finished(step);
    for (const name of LINES) empty.yarn[name].out = 0;
    empty.props.faces = 0;
    empty.props.relief = 0;
    empty.props.locket = 0;
    empty.props.sight = 0;
    empty.props.stairs = 0;
    view = empty;
    tween = { before: copyView(empty), time: 0, length: OPENING, from: 0, labels: true };
    leaving = -1;
    apply(0);
    showLabels();
    paint();
    request();
  }

  return {
    setStep: goTo,
    setReducedMotion(flag) {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      if (pull) choice = carrierNow();
      hand.drop();
      if (flag) halt();
      rest();
      updateWords();
      showLabels();
      paint();
      request();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      halt();
      if (choreId) clearTimeout(choreId);
      choreId = 0;
      chores = [];
      sizes?.disconnect();
      sight?.disconnect();
      window.removeEventListener('resize', onResize);
      hand.dispose();
      for (const button of buttons) button.removeEventListener('click', onClick);
      women.removeEventListener('keydown', onKey);
      fours[0].removeEventListener('click', pickHis);
      fours[1].removeEventListener('click', pickHers);
      for (const name of papers) {
        canvases[name].width = 0;
        canvases[name].height = 0;
      }
      courses.clear();
      plates.clear();
      sprites.clear();
      root.remove();
    },
  };
};

export default createThreadScene;

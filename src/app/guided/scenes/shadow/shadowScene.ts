/*
 * Chapter 2. A house cut open: a lit room, a store cellar and an old cave. The
 * wall of the room is engraved stone by stone; the shadow of the man who stands
 * before it is the only thing in the house that nobody has drawn.
 *
 * The house, the black shapes, the people and the lines lie on canvases of their
 * own. At rest only the flame moves, and with it, hardly to be seen, the shadow.
 * Words are SVG; the black patch that can be carried back is an HTML button.
 */

import { BLACK, GOLD, INK, LABEL_FONT, LabelField, Layer, SVG_NS, ease, estimateTextWidth, followPointer } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { FACE_OF, FACE_OF_NEIGHBOR, HAND_OF_ANIMA, anima, animus, mirrored, neighbor, passer } from './cast';
import { brink, giant, rubble, vault } from './cave';
import { EDGE, FORWARD, GAP, LEDGE, LEVEL, PLACE, VIEW_OF_STEP, cameras, frameOf, manAt, mixCamera } from './compose';
import type { Camera, Frame } from './compose';
import { Plate, clamp, curve, lerp, mixPt, smooth } from './engrave';
import type { Palette, Pt } from './engrave';
import { CIRCLE, RETURN_STEP, labelSizeOf, labelsOf, levelOf, rowOf, seen } from './labels';
import type { LabelSpec } from './labels';
import { CENTER, headAt } from './patch';
import { NECK, POSES, SPARKS, WOUND, leaning, man, mixPose } from './people';
import type { PoseName } from './people';
import { ACCENT, House, colorsOf } from './stage';
import { RETREAT, WALKERS, footOf, openings, street } from './street';
import { chair, door, doorway, flame, jug, lamp, spill, table } from './things';
import { bolt, goldCord, jagged, lookOf, overGold, projectionLine, roots, sagging, shell, stroke, tip, wayBack, windings } from './web';
import './shadow.css';

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'House',
    text: 'In Memories, Dreams, Reflections Jung tells of a dream in which he goes down through his house, floor by floor, into an old cellar and from there into a cave in the rock. The house in the picture follows this dream. Aion itself does not mention it.',
  },
  {
    label: 'Shadow',
    text: 'In ¶13 to 19 Jung describes the shadow and gives no picture of it. The wall, the missing head and the neighbor with the bread were chosen to show what he says there.',
  },
];

const STEPS = 6;

/** Length of a change from step to step and of the first picture, in seconds. */
const CHANGE = 1.3;
const OPENING = 1.7;
/** How long the patch flies the whole way, and how long it takes to fall into the gap. */
const FLIGHT = 1.05;
const SNAP = 0.16;
/** How much of the edge of the floor, and in the last picture of all the stones, shines through the shadow. */
const FLOOR_THROUGH = 0.52;
const STONES_THROUGH = 0.3;
/** The dashed edge of the missing head in the fifth picture, against the fourth. */
const QUIET = 0.86;

type Sentence = readonly [string, string];
const SENTENCES: readonly Sentence[] = [
  ['The shadow', 'It stands large on the wall behind him. He looks into the lamp and does not see it.'],
  ['He looks back', 'The look costs effort, and his own hand is raised against it.'],
  ['An outburst', 'The shadow lifts its arm, and his arm flies up after it.'],
  ['On another face', 'The head of his shadow sits on the other person. Carry it back to the wall.'],
  ['A shell of threads', 'He sees the same black shape on every face, and each one sends him a thread.'],
  ['Down to the roots', 'Thin threads come from his own shadow, the gold one from the anima far below.'],
];
const ON_THE_WAY: Sentence = ['On the way', 'The shape grows, and behind it a friendly face appears.'];
const TOO_EARLY: Sentence = ['Let go too early', 'It has flown back to the other face. Carry it all the way to the gap on the wall.'];
const AT_HOME: Sentence = ['Taken back', 'The shadow has its head again. The other person is a neighbor who brings bread.'];

const SUMMARIES: readonly string[] = [
  'A house cut open. In a lit room a man, the ego, looks into a lamp, his consciousness. His shadow, what he does not want to be, stands large and black on the wall behind him and reaches down into the store cellar, the personal unconscious. In a cave below, the collective unconscious, stand two dim figures, anima and animus.',
  'The man turns his head and looks at his shadow. A gold line, his moral effort, runs from his eye toward its face. It meets his raised hand, his resistance, and has to bend around the fingers.',
  'The shadow stretches out its arm, and the man’s arm flies up under it. A jagged gold line, the outburst, runs through him and breaks out where his coat is torn, where he copes worst. The chair falls and the jug spills. A dashed line across his legs marks the lower level of personality.',
  'Another person has come in through the door. A black patch, the head of the man’s own shadow, covers the face, and the man points at it and blames the other. The shadow on the wall has no head, and a gold dashed line shows how the patch can be taken back to it. A dotted line under the floor shows that the unconscious projects.',
  'The wall opens to a street, and everybody there wears the same black patch on the face. A thread runs from every patch to the man and winds around him until he stands in a cocoon of illusions. The straight line from him to the nearest person has snapped: real contact is lost. Isolation leads to blame, and blame to more isolation.',
  'Down in the cellar, thin white threads of the cocoon end at the foot of his own shadow, which can be seen through. A thicker gold cord, the deepest projections, leads far down to a gold woman in the cave, his anima. Behind her stands a small dim man, the animus, who takes this place in a woman. A second shadow, many times as tall as a man, fills the side of the cave: absolute evil.',
];

/* ---------- what is in the picture at one moment ---------- */

/** Shares from 0 to 1 of everything that comes and goes, each with the part of a change in which it comes and in which it goes. */
const PROPS = {
  cast: [[0, 0.8], [0, 0]],
  /** The two dim figures in the cave. */
  ledge: [[0.3, 0.9], [0, 0.3]],
  door: [[0, 0.22], [0.3, 0.6]],
  guest: [[0.12, 0.6], [0, 0.3]],
  back: [[0.05, 0.55], [0.05, 0.55]],
  street: [[0.02, 0.62], [0.08, 0.5]],
  crowd: [[0.3, 0.66], [0, 0.25]],
  fall: [[0.4, 0.86], [0, 0.35]],
  look: [[0.42, 0.95], [0, 0.16]],
  affect: [[0.34, 0.86], [0, 0.14]],
  /** How far the head of the shadow has gone from the wall. */
  taken: [[0.06, 0.42], [0.15, 0.5]],
  source: [[0.4, 0.8], [0, 0.15]],
  patch: [[0.74, 0.92], [0, 0.18]],
  way: [[0.84, 1], [0, 0.12]],
  /** The dashed edge of the place where the head is missing. */
  gap: [[0.6, 0.86], [0, 0.12]],
  threads: [[0.44, 0.84], [0, 0.25]],
  cocoon: [[0.52, 1], [0, 0.3]],
  contact: [[0.6, 0.95], [0, 0.15]],
  roots: [[0.34, 0.86], [0, 0.18]],
  gold: [[0.66, 0.98], [0, 0.25]],
  giant: [[0.24, 0.96], [0, 0.4]],
} satisfies Record<string, readonly [readonly [number, number], readonly [number, number]]>;
type Prop = keyof typeof PROPS;
type Props = Record<Prop, number>;
const NAMES = Object.keys(PROPS) as Prop[];

const SHOWN: readonly (readonly Prop[])[] = [
  ['cast', 'ledge'],
  ['cast', 'look'],
  ['cast', 'fall', 'affect'],
  ['cast', 'door', 'guest', 'taken', 'gap', 'source', 'patch', 'way'],
  ['cast', 'door', 'guest', 'back', 'street', 'crowd', 'taken', 'gap', 'patch', 'threads', 'cocoon', 'contact'],
  ['cast', 'ledge', 'cocoon', 'roots', 'gold', 'giant'],
];
const propsOf = (step: number): Props => Object.fromEntries(NAMES.map((name) => [name, SHOWN[step].includes(name) ? 1 : 0])) as Props;

const POSE_OF: readonly PoseName[] = ['calm', 'ward', 'thrown', 'point', 'sunk', 'sunk'];

interface Bearing {
  from: PoseName;
  to: PoseName;
  bend: number;
}

interface View {
  camera: Camera;
  man: Bearing & { x: number };
  shade: Bearing;
  props: Props;
}

const heldPose = ({ from, to, bend }: Bearing): PoseName => (bend > 0.5 ? to : from);
const copyView = ({ camera, man: figure, shade, props }: View): View => ({ camera, man: { ...figure }, shade: { ...shade }, props: { ...props } });

const now = (): number => (typeof performance === 'undefined' ? Date.now() : performance.now());

const createShadowScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  const plain = Boolean(options.plate);
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEPS - 1);
  let disposed = false;

  /* ---------- elements ---------- */

  const root = document.createElement('div');
  root.className = 'shadow-scene';
  const picture = document.createElement('div');
  picture.className = 'shadow-scene__picture';
  const canvas = (name: string): HTMLCanvasElement => {
    const node = document.createElement('canvas');
    node.className = 'shadow-scene__canvas';
    node.setAttribute('aria-hidden', 'true');
    node.dataset.canvas = name;
    picture.appendChild(node);
    return node;
  };
  const canvases = { house: canvas('house'), shade: canvas('shade'), cast: canvas('cast'), front: canvas('front'), live: canvas('live') };
  type Paper = keyof typeof canvases;
  const papers = Object.keys(canvases) as Paper[];
  const contexts = {} as Record<Paper, CanvasRenderingContext2D | null>;
  for (const name of papers) contexts[name] = typeof CanvasRenderingContext2D === 'undefined' ? null : canvases[name].getContext('2d');

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'shadow-scene__svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const stepLayers = Array.from({ length: STEPS }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const homeLayer = new Layer(svg, 'step-4-home');

  const grip = document.createElement('button');
  grip.type = 'button';
  grip.className = 'shadow-scene__grip';
  grip.setAttribute('role', 'slider');
  grip.setAttribute('aria-label', 'The black patch, between the wall and the other face');
  grip.setAttribute('aria-valuemin', '0');
  grip.setAttribute('aria-valuemax', '100');
  picture.appendChild(grip);

  const line = document.createElement('p');
  line.className = 'shadow-scene__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /* ---------- measures and prepared drawings ---------- */

  let frame: Frame = frameOf(640, 460);
  let views: Camera[] = cameras(frame);
  let pixels = 1;
  let house: House | null = null;
  let plates = new Map<string, Plate>();
  let paths = new Map<string, Path2D>();
  let lines = new Map<string, Pt[]>();
  let webs = new Map<string, Pt[][]>();
  let bands: Plate[] = [];
  let stones: ReturnType<typeof openings> = [];

  const memo = <T>(store: Map<string, T>, key: string, make: () => T): T => {
    let found = store.get(key);
    if (found === undefined) {
      found = make();
      store.set(key, found);
    }
    return found;
  };
  const plateOf = (key: string, make: () => Plate): Plate => memo(plates, key, make);
  const lineOf = (key: string, make: () => Pt[]): Pt[] => memo(lines, key, make);

  const trace = (path: Path2D, form: readonly Pt[]): void => {
    form.forEach(([x, y], index) => (index ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
  };
  const pathOf = (forms: readonly (readonly Pt[])[]): Path2D => {
    const path = new Path2D();
    for (const form of forms) trace(path, form);
    return path;
  };

  const manPlate = (pose: PoseName): Plate => plateOf(`man-${pose}`, () => man(frame.man, frame.weight, POSES[pose], { torn: pose === 'thrown' ? 1 : 0 }));
  const shadePath = (pose: PoseName): Path2D => memo(paths, `shade-${pose}`, () => pathOf(man(frame.shade, 1, POSES[pose], { headless: true, silhouette: true }).forms()));

  /* ---------- places ---------- */

  const shadeFoot = (): Pt => [PLACE.shadow * frame.width, LEVEL.store * frame.height];
  /** The gap on the wall and the other face: the pit of the neck for the piece that fits there, and its size. */
  const gapAt = (): Pt => {
    const [x, y] = shadeFoot();
    return [x + NECK[0] * frame.shadeHead, y + NECK[1] * frame.shadeHead];
  };
  const TILT = POSES.calm.head.turn;
  /** The patch covers a face and leaves hat, ear and collar free. It sits there a little askew, like something stuck on. */
  const OVER = 0.9;
  const FEW = 0.8;
  const ASKEW = -0.12;
  const patchSize = (person: number, over = OVER): number => (person * over) / 7.5;
  /** The place of the patch on somebody whose face has this place, in heads. */
  const patchOn = (x: number, foot: number, size: number, [fx, fy]: Pt, over = OVER): Pt => {
    const s = size / 7.5;
    return [x - fx * s - CENTER[0] * s * over, foot + (fy - 0.545) * s - CENTER[1] * s * over];
  };
  const GUEST = 0.342;
  const guest = (): { x: number; foot: number; size: number } => {
    const { guest: come, back } = view.props;
    const size = lerp(GUEST, RETREAT.size, back);
    const x = lerp(lerp(0.955, PLACE.other, smooth(0, 1, come)), RETREAT.x, back);
    return { x: x * frame.width, foot: lerp(LEVEL.stand * frame.height, footOf(frame, RETREAT.size), back), size: size * frame.height };
  };
  const faceAt = (): Pt => patchOn(PLACE.other * frame.width, LEVEL.stand * frame.height, GUEST * frame.height, FACE_OF_NEIGHBOR);

  /* ---------- the picture now ---------- */

  const finished = (index: number): View => {
    const [pose, x] = [POSE_OF[index], manAt(frame, index)];
    const shade: PoseName = index === 2 ? 'thrown' : 'calm';
    return { camera: views[VIEW_OF_STEP[index]], man: { x, from: pose, to: pose, bend: 1 }, shade: { from: shade, to: shade, bend: 1 }, props: propsOf(index) };
  };

  let view: View;
  /** The change under way: the picture before it, the time it has run and its length. */
  let tween: { before: View; time: number; length: number } | null = null;
  let seconds = 0;
  let labelShare = 1;
  let leaving = -1;
  let leavingGone = 1;

  /** Where the patch is: on the other face, held by the visitor, on its way by itself, or back in its place. */
  let patch: { at: Pt; state: 'face' | 'hand' | 'flight' | 'home' } = { at: [0, 0], state: 'face' };
  let flight: { points: Pt[]; time: number; length: number; goal: 'face' | 'home' | 'hand' } | null = null;
  /** When the piece fell into its place; the shadow shakes for a moment. */
  let jolt = -9;
  let early = false;

  /** Share of the way from the other face to the wall. */
  const progress = (): number => {
    if (patch.state === 'home') return 1;
    if (patch.state === 'face') return 0;
    const [from, to] = [faceAt(), gapAt()];
    return clamp((from[0] - patch.at[0]) / (from[0] - to[0]));
  };

  /* ---------- painting ---------- */

  type Dirty = Record<Exclude<Paper, 'live'>, boolean>;
  const dirty: Dirty = { house: true, shade: true, cast: true, front: true };
  const soil = (...names: (keyof Dirty)[]): void => { for (const name of names) dirty[name] = true; };

  /** Wipes a canvas and turns it to the place from which one looks at the house. */
  function open(ctx: CanvasRenderingContext2D): void {
    const { x, y, zoom } = view.camera;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const k = pixels * zoom;
    ctx.setTransform(k, 0, 0, k, -x * frame.width * k, -y * frame.height * k);
  }

  interface Put {
    x: number;
    y: number;
    colors: Palette;
    scale?: number;
    turn?: number;
    alpha?: number;
    /** Width of the dark edge that keeps a figure apart from what lies behind it. */
    halo?: number;
  }

  function put(ctx: CanvasRenderingContext2D, key: string, plate: Plate, { x, y, colors, scale = 1, turn = 0, alpha = 1, halo = 2.6 }: Put): void {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    if (scale !== 1) ctx.scale(scale, scale);
    if (alpha < 0.99) ctx.globalAlpha = alpha;
    if (halo) {
      const edge = key ? memo(paths, `edge-${key}`, () => pathOf(plate.forms())) : pathOf(plate.forms());
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2 * halo;
      ctx.strokeStyle = BLACK;
      ctx.stroke(edge);
    }
    plate.draw(ctx, colors);
    ctx.restore();
  }

  function paintHouse(): void {
    const ctx = contexts.house;
    if (!ctx || !house) return;
    if (tween && tween.before.camera !== views[VIEW_OF_STEP[step]]) {
      open(ctx);
      house.passing(ctx);
    } else house.still(ctx, VIEW_OF_STEP[step]);
  }

  /** The breath of the flame, from -1 to 1. */
  const sway = (): number => (reducedMotion ? 0.3 : 0.6 * Math.sin(seconds * 2.3) + 0.3 * Math.sin(seconds * 5.9 + 1) + 0.1 * Math.sin(seconds * 13));

  /** Black over the boards from his feet to the gap: so that everybody sees whose shadow this is. */
  function strip(ctx: CanvasRenderingContext2D, share: number): void {
    const { width: w, height: h, head: s, shadeHead } = frame;
    const x = view.man.x;
    const stand = LEVEL.stand * h;
    const goal = lerp(x, PLACE.shadow * w + 0.5 * shadeHead, share);
    ctx.beginPath();
    ctx.moveTo(x + 0.5 * s, stand + 0.004 * h);
    ctx.quadraticCurveTo(lerp(x, goal, 0.4), stand - 0.022 * h, goal, LEVEL.wall * h + 1);
    ctx.lineTo(goal, LEVEL.front * h - 1);
    ctx.quadraticCurveTo(lerp(x, goal, 0.45), stand + 0.02 * h, x + 0.9 * s, stand + 0.009 * h);
    ctx.closePath();
    ctx.fill();
  }

  /** Takes a part of the black away between two heights, so that what lies behind it shines through. */
  function thin(ctx: CanvasRenderingContext2D, share: number, [x0, y0, x1, y1]: readonly [number, number, number, number]): void {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = share;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function paintShade(): void {
    const ctx = contexts.shade;
    if (!ctx) return;
    open(ctx);
    ctx.fillStyle = BLACK;
    const { cast, taken, giant: deep } = view.props;
    const [fx, fy] = shadeFoot();
    strip(ctx, smooth(0, 0.7, cast));
    /* on a plate little else moves, so the shadow breathes deeper there */
    const breath = sway() * (plain ? 4 : 1);
    const since = seconds - jolt;
    const shake = since < 0.7 ? 0.02 * Math.sin(since * 34) * Math.exp(-since * 7) : 0;
    const size = lerp(frame.man / frame.shade, 1, ease(cast));
    ctx.save();
    /* at first it lies at his feet, small like himself; then it rises on the wall */
    ctx.translate(lerp(view.man.x - 0.6 * frame.head, fx, ease(cast)), lerp(LEVEL.stand * frame.height, fy, ease(cast)));
    ctx.transform(size, 0, 0.0016 * breath + shake, size * (1 + 0.0014 * breath + shake * 0.6), 0, 0);
    const { from, to, bend } = view.shade;
    const still = bend <= 0 || bend >= 1;
    const pose = mixPose(POSES[from], POSES[to], bend);
    ctx.fill(still ? shadePath(bend >= 1 ? to : from) : pathOf(man(frame.shade, 1, pose, { headless: true, silhouette: true }).forms()));
    if (taken < 0.99) {
      /* the head sinks into the black of the body, and the stones behind it are whole again */
      const [nx, ny] = leaning(pose)(NECK);
      const s = frame.shadeHead;
      ctx.fill(pathOf([headAt([nx * s, (ny + 1.75 * ease(taken)) * s], s * (1 - 0.18 * taken), pose.head.turn + pose.lean)]));
    }
    ctx.restore();
    const { width: w, height: h } = frame;
    /* the shadow only falls over the edge of the floor: one sees it go on through the legs */
    thin(ctx, FLOOR_THROUGH, [(GAP[0] - 0.05) * w, LEVEL.front * h - 2, (GAP[1] + 0.05) * w, LEVEL.under * h + 1.2]);
    if (deep <= 0.01) return;
    /* his own shadow can be seen through, the second one cannot */
    thin(ctx, STONES_THROUGH * smooth(0, 0.8, deep), [EDGE.left * w, EDGE.top * h, EDGE.right * w, LEVEL.rock * h]);
    paintGiant(ctx, deep);
  }

  /** The second shadow rises behind the stones that lie on the floor of the cave. */
  function paintGiant(ctx: CanvasRenderingContext2D, share: number): void {
    const { width: w, height: h } = frame;
    const hall = memo(paths, 'hall', () => pathOf([[...vault(frame), [EDGE.right * w, EDGE.low * h], [EDGE.left * w, EDGE.low * h]]]));
    ctx.save();
    ctx.clip(hall);
    ctx.translate(0, (1 - ease(share)) * 0.52 * h);
    ctx.fill(memo(paths, 'giant', () => pathOf(giant(frame))), 'nonzero');
    ctx.restore();
    put(ctx, 'rubble', plateOf('rubble', () => rubble(frame)), { x: 0, y: (1 - smooth(0, 0.5, share)) * 0.06 * h, colors: colorsOf('low'), alpha: smooth(0, 0.4, share), halo: 0 });
  }

  function paintCast(): void {
    const ctx = contexts.cast;
    if (!ctx) return;
    open(ctx);
    const { width: w, height: h, weight } = frame;
    const { door: ajar, guest: come, back, street: wide, crowd, fall, gold, ledge } = view.props;
    const edge = edgeOfPatch();
    const stand = LEVEL.stand * h;
    /* two dim figures on the ledge; the woman comes forward in the last picture */
    const small = LEDGE.size * h;
    put(ctx, 'brink', plateOf('brink', () => brink(frame)), { x: 0, y: 0, colors: colorsOf('deep'), alpha: 1 - smooth(0, 0.6, gold), halo: 0 });
    put(ctx, 'animus', plateOf('animus', () => mirrored(animus(small, weight * 0.72))), { x: PLACE.animus * w, y: LEDGE.foot * h, colors: colorsOf('dim'), alpha: ledge });
    put(ctx, 'anima-far', plateOf('anima-far', () => anima(small, weight * 0.72, false)), { x: PLACE.anima * w, y: LEDGE.foot * h, colors: colorsOf('dim'), alpha: ledge * (1 - smooth(0, 0.6, gold)) });

    const shut = 1 - smooth(0.3, 0.75, wide);
    if (shut > 0) {
      const name = ajar > 0.5 ? 'door-open' : 'door';
      put(ctx, name, plateOf(name, () => door(frame, ajar > 0.5)), { x: 0, y: 0, colors: colorsOf('wall'), halo: 1 });
    }
    if (wide > 0.01) {
      ctx.save();
      ctx.beginPath();
      if (wide > 0.04) doorway(frame, 0.42 * frame.head + 1).forEach(([x, y], index) => (index ? ctx.lineTo(Math.min(w, x), y) : ctx.moveTo(Math.min(w, x), y)));
      for (const { box: [x0, y0, x1, y1], at } of stones) {
        const open_ = clamp((wide - at * 0.86) / 0.14);
        if (open_ <= 0) continue;
        const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
        const [hw, hh] = [((x1 - x0) / 2) * open_, ((y1 - y0) / 2) * open_];
        ctx.rect(mx - hw, my - hh, Math.min(w, mx + hw) - mx + hw, 2 * hh);
      }
      ctx.clip();
      plateOf('street', () => street(frame)).draw(ctx, colorsOf('dim'));
      ctx.restore();
      for (const { kind, x, size } of WALKERS) {
        const [px, foot, high] = [x * w, footOf(frame, size), size * h];
        put(ctx, `walker-${kind}`, plateOf(`walker-${kind}`, () => mirrored(passer(kind, high, weight * 0.86))), { x: px, y: foot, colors: colorsOf('things', 'ivory', 0.55), alpha: crowd });
        if (crowd > 0.3) black(ctx, patchOn(px, foot, high, FACE_OF[kind], FEW), patchSize(high, FEW), smooth(0.3, 0.9, crowd), ACCENT, edge[1]);
      }
    }
    if (come > 0.01) {
      const { x, foot, size } = guest();
      put(ctx, 'neighbor', plateOf('neighbor', () => mirrored(neighbor(GUEST * h, weight))), { x, y: foot, scale: size / (GUEST * h), colors: colorsOf('ivory', 'things', 0.3 * back), alpha: smooth(0, 0.35, come) });
    }

    /* the table and what stands on it */
    const ivory = colorsOf('ivory');
    const tipped = clamp(fall * 1.1);
    const down = tipped * tipped;
    put(ctx, 'chair', plateOf('chair', () => chair(frame)), {
      x: lerp(PLACE.chair * w, PLACE.chair * w - 0.35 * frame.head, down), y: stand - 0.12 * frame.head * down, turn: -1.36 * down, colors: ivory,
    });
    put(ctx, 'table', plateOf('table', () => table(frame)), { x: 0, y: 0, colors: ivory, halo: 2 });
    put(ctx, 'lamp', plateOf('lamp', () => lamp(frame)), { x: 0, y: 0, colors: ivory, halo: 3 });
    const top = frame.table - 0.05 * frame.head;
    const roll = smooth(0.25, 0.8, fall);
    if (fall > 0.6) put(ctx, 'spill', plateOf('spill', () => spill(frame)), { x: PLACE.jug * w - 0.62 * frame.head, y: top, colors: ivory, alpha: smooth(0.6, 0.95, fall), halo: 1.6 });
    put(ctx, 'jug', plateOf('jug', () => jug(frame)), { x: PLACE.jug * w + 0.42 * frame.head * roll, y: top - 0.42 * frame.head * roll, turn: -1.72 * roll, colors: ivory, halo: 2 });
  }

  /** The fine gold edge of the patch: on the other face near by, and on the faces in the street. */
  const edgeOfPatch = (): readonly [number, number] => (frame.narrow ? [1.4, 1.2] : [1.8, 1.5]);

  /** A black patch in the shape of the head of the shadow. */
  function black(ctx: CanvasRenderingContext2D, at: Pt, size: number, share: number, edge: string, width: number, turn = ASKEW): void {
    if (share <= 0.02) return;
    const middle: Pt = [at[0] + CENTER[0] * size, at[1] + CENTER[1] * size];
    const s = size * share;
    const path = pathOf([headAt([middle[0] - CENTER[0] * s, middle[1] - CENTER[1] * s], s, turn)]);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2 * width;
    ctx.stroke(path);
    ctx.fillStyle = BLACK;
    ctx.fill(path);
  }

  function paintMan(ctx: CanvasRenderingContext2D): void {
    const { x, from, to, bend } = view.man;
    const y = LEVEL.stand * frame.height;
    const colors = colorsOf('ivory');
    const still = bend <= 0 || bend >= 1;
    const name = bend >= 1 ? to : from;
    const plate = still ? manPlate(name) : man(frame.man, frame.weight, mixPose(POSES[from], POSES[to], bend), { torn: to === 'thrown' ? smooth(0.5, 1, bend) : 0 });
    put(ctx, still ? `man-${name}` : '', plate, { x, y, colors, halo: 3 });
  }

  function paintCocoon(ctx: CanvasRenderingContext2D, share: number): void {
    const { x } = view.man;
    const y = LEVEL.stand * frame.height;
    const count = bands.length;
    ctx.save();
    ctx.translate(x, y);
    /* the man grows dim behind the threads */
    ctx.globalAlpha = 0.5 * smooth(0, 1, share);
    ctx.fillStyle = BLACK;
    ctx.fill(memo(paths, 'shell', () => pathOf([shell(frame.head).outline(0, 1, 40)])));
    ctx.globalAlpha = 1;
    bands.forEach((band, index) => {
      const grown = clamp(share * count * 1.12 - index);
      if (grown <= 0) return;
      ctx.globalAlpha = grown;
      band.draw(ctx, colorsOf('ivory'));
    });
    ctx.restore();
  }

  /** The two pieces of the straight line between his eyes and the nearest face. */
  function paintContact(ctx: CanvasRenderingContext2D, share: number): void {
    const { width: w, height: h, head: s } = frame;
    const y = (LEVEL.stand - (6.93 * s) / h) * h;
    const left = view.man.x + 1.62 * s;
    const right = RETREAT.x * w - 0.62 * s;
    const middle = 0.64 * w;
    const gap = 0.05 * w;
    const width = frame.narrow ? 2 : 2.8;
    const torn = smooth(0.72, 1, share);
    for (const [from, to, way, long] of [[left, middle - gap, 1, 1], [right, middle + gap, -1, 0.8]] as const) {
      const end = lerp(from, to, smooth(0, 0.75, share));
      /* it has snapped like a cord, and its ends hang down */
      const hang = curve([[end, y], [end + way * 0.34 * s, y + 0.1 * s * torn], [end + way * 0.6 * s, y + 0.5 * long * s * torn], [end + way * 0.5 * s, y + 0.95 * long * s * torn], [end + way * 0.66 * s, y + 1.3 * long * s * torn]], false, 8);
      stroke(ctx, [[from, y], ...hang], { color: ACCENT, width, halo: 2 });
    }
  }

  function paintLook(ctx: CanvasRenderingContext2D, share: number): void {
    const points = lineOf('look', () => lookOf(frame));
    stroke(ctx, points, { color: ACCENT, width: frame.narrow ? 2 : 2.6, halo: 2.2, to: share });
    if (share > 0.97) tip(ctx, points, frame.narrow ? 7 : 11, ACCENT);
  }

  /** The outburst: out of the shadow, into his back, and out again where the coat is torn. */
  function paintAffect(ctx: CanvasRenderingContext2D, share: number, before: boolean): void {
    const { width: w, height: h, head: s, shadeHead, narrow } = frame;
    const x = view.man.x;
    const y = LEVEL.stand * h;
    const [wx, wy] = leaning(POSES.thrown)(WOUND);
    const wide = narrow ? 5 : 8;
    const plate = new Plate();
    if (before) bolt(plate, jagged([PLACE.shadow * w + 0.86 * shadeHead, LEVEL.store * h - 5.35 * shadeHead], [x + 0.2 * s, y - 4.9 * s], 0.42 * s, 9, 7), wide, smooth(0, 0.55, share));
    else {
      const grown = smooth(0.55, 1, share);
      const from: Pt = [x + wx * s, y + wy * s];
      if (grown > 0.02) {
        SPARKS.forEach(([turn, long], index) => {
          bolt(plate, jagged(from, [from[0] + Math.cos(turn) * long * s, from[1] + Math.sin(turn) * long * s], 0.17 * s, 5, 31 + index), wide * 0.5, grown);
        });
      }
    }
    plate.draw(ctx, colorsOf('gold'));
  }

  /** The dashed edge of the gap on the wall: here a head is missing. It grows finer while the piece sits on all the other faces. */
  function paintGap(ctx: CanvasRenderingContext2D, share: number, quiet: number): void {
    const width = (frame.narrow ? 1.5 : 1.9) * lerp(1, 0.72, quiet);
    ctx.globalAlpha = share;
    ctx.beginPath();
    headAt(gapAt(), frame.shadeHead, TILT).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = width + 3.4;
    ctx.stroke();
    ctx.setLineDash(frame.narrow ? [4, 3] : [7, 5]);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** The way on which the patch is taken back. */
  function paintWay(ctx: CanvasRenderingContext2D, share: number): void {
    const [face, gap] = [faceAt(), gapAt()];
    const [small, large] = [patchSize(GUEST * frame.height), frame.shadeHead];
    ctx.globalAlpha = share;
    const points = lineOf('way', () => wayBack([face[0] - 0.42 * small, face[1] - 1.15 * small], [gap[0] + 0.7 * large, gap[1] - 0.85 * large], frame));
    stroke(ctx, points, { color: ACCENT, width: frame.narrow ? 1.5 : 1.9, halo: 1.8, dash: frame.narrow ? [4, 4] : [7, 6] });
    tip(ctx, points, frame.narrow ? 7 : 11, ACCENT);
    ctx.globalAlpha = 1;
  }

  /** The gold cord between the shell and the hand of the woman in the cave. */
  const cord = (share: number): Plate => {
    const { width: w, height: h } = frame;
    const hand: Pt = [FORWARD.x * w - (HAND_OF_ANIMA[0] * FORWARD.size * h) / 7.5, (FORWARD.foot + (HAND_OF_ANIMA[1] * FORWARD.size) / 7.5) * h];
    return goldCord(frame, PLACE.man * w, hand, share);
  };

  /** The thin threads end at the foot of his own shadow. The gold cord is wound into the shell with them, but it comes from farther down. */
  function paintRoots(ctx: CanvasRenderingContext2D, share: number): void {
    const { width: w, height: h, narrow } = frame;
    const x = PLACE.man * w;
    memo(webs, 'roots', () => roots(frame, x, PLACE.shadow * w)).forEach((points, index) => stroke(ctx, points, { color: INK, width: narrow ? 1 : 1.25, halo: 0.9, to: clamp(share * 1.3 - index * 0.05) }));
    (share < 1 ? cord(share) : plateOf('cord', () => cord(1))).draw(ctx, colorsOf('gold'));
    put(ctx, 'over', plateOf('over', () => overGold(frame)), { x, y: LEVEL.stand * h, colors: colorsOf('ivory'), alpha: smooth(0.1, 0.5, share), halo: 0 });
  }

  function paintFront(): void {
    const ctx = contexts.front;
    if (!ctx) return;
    open(ctx);
    const edge = edgeOfPatch();
    const { width: w, height: h, head: s, narrow } = frame;
    const { look, affect, source, patch: on, way, gap, threads, cocoon, contact, roots: deep, gold, back } = view.props;
    const p = step === RETURN_STEP && !tween ? progress() : 0;
    if (source > 0.01) {
      const small = patchSize(GUEST * h);
      const points = lineOf('source', () => projectionLine(frame, PLACE.shadow * w, [faceAt()[0] + 0.66 * small, faceAt()[1] - 0.56 * small]));
      const grown = source * (1 - smooth(0, 0.8, p));
      stroke(ctx, points, { color: INK, width: narrow ? 2.2 : 2.8, halo: 2, dash: narrow ? [2.2, 4.4] : [2.8, 5.6], to: grown * 0.985 });
      if (grown > 0.98) tip(ctx, points, narrow ? 6 : 9, INK);
    }
    if (gap > 0.01 && p < 1) paintGap(ctx, gap * (1 - smooth(0.6, 0.98, p)) * lerp(1, QUIET, back), back);
    if (way > 0.01 && p < 1) paintWay(ctx, way * (1 - smooth(0.6, 0.98, p)));
    if (affect > 0.01) paintAffect(ctx, affect, true);
    if (threads > 0.01) {
      const right = view.man.x + 1.55 * s;
      const faces: [Pt, number][] = WALKERS.map(({ kind, x, size }) => [patchOn(x * w, footOf(frame, size), size * h, FACE_OF[kind], FEW), patchSize(size * h, FEW)]);
      faces.push([patchOn(RETREAT.x * w, footOf(frame, RETREAT.size), RETREAT.size * h, FACE_OF_NEIGHBOR), patchSize(RETREAT.size * h)]);
      /* whoever stands farthest to the right sends the lowest thread: so none crosses another, and none a face */
      faces.sort(([p], [q]) => q[0] - p[0]);
      faces.forEach(([at, size], index) => {
        const goal: Pt = [right + (0.16 - 0.11 * Math.abs(index - 2.2)) * s, (0.475 - 0.034 * index) * h];
        stroke(ctx, lineOf(`thread-${index}`, () => sagging([at[0] - 0.36 * size, at[1] - 0.42 * size], goal, (0.012 + 0.004 * (4 - index)) * h)), { color: INK, width: narrow ? 1.1 : 1.4, halo: 1.4, to: threads });
      });
    }
    paintMan(ctx);
    if (cocoon > 0.01) paintCocoon(ctx, cocoon);
    if (affect > 0.5) paintAffect(ctx, affect, false);
    if (look > 0.01) paintLook(ctx, look);
    if (contact > 0.01) paintContact(ctx, contact);
    if (deep > 0.01) paintRoots(ctx, deep);
    if (gold > 0.01) {
      const high = FORWARD.size * h;
      const near = ease(gold);
      put(ctx, 'anima', plateOf('anima', () => mirrored(anima(high, frame.weight, true))), {
        x: lerp(PLACE.anima, FORWARD.x, near) * w, y: lerp(LEDGE.foot, FORWARD.foot, near) * h, scale: lerp(LEDGE.size / FORWARD.size, 1, near), colors: colorsOf('dim', 'gold', near), alpha: smooth(0, 0.3, gold),
      });
    }
    if (on > 0.01 && patch.state !== 'home') {
      if (step === RETURN_STEP && patch.state !== 'face') black(ctx, patch.at, lerp(patchSize(GUEST * h), frame.shadeHead, smooth(0, 1, p)), 1, ACCENT, edge[0], lerp(ASKEW, TILT, smooth(0, 0.8, p)));
      else {
        const { x, foot, size } = guest();
        black(ctx, patchOn(x, foot, size, FACE_OF_NEIGHBOR), patchSize(size), on, ACCENT, lerp(edge[0], edge[1], back));
      }
    }
  }

  function paintLive(): void {
    const ctx = contexts.live;
    if (!ctx) return;
    open(ctx);
    const breath = sway();
    ctx.fillStyle = plain ? ACCENT : 'rgb(255 247 222)';
    const path = pathOf([flame(frame, breath, 1 + 0.12 * breath)]);
    ctx.fill(path);
  }

  let breathed = 0;
  function paint(): void {
    if (dirty.house) paintHouse();
    /* the shadow breathes with the flame, a dozen times a second */
    if (dirty.shade || (!reducedMotion && seconds - breathed > 0.075)) {
      paintShade();
      breathed = seconds;
      paintLive();
    }
    if (dirty.cast) paintCast();
    if (dirty.front) paintFront();
    dirty.house = dirty.shade = dirty.cast = dirty.front = false;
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

  /** Every label takes the first of its places that no other label needs. */
  function setLabels(layer: Layer, specs: readonly LabelSpec[], more?: (field: LabelField, size: number) => void): void {
    const common = labelSizeOf(frame);
    const field = new LabelField();
    field.reset(frame.width, frame.height, frame.narrow ? 3 : 6);
    layer.begin();
    for (const spec of specs) {
      const size = spec.size ?? common;
      const row = rowOf(size);
      let best = spec.spots[0];
      let least = Number.POSITIVE_INFINITY;
      spec.spots.forEach((spot, order) => {
        const cost = field.cost(field.boxOf(spec.lines, size, row, spot)) + order * 0.5;
        if (cost < least) [least, best] = [cost, spot];
      });
      best = field.clamp(field.boxOf(spec.lines, size, row, best), best);
      const box = field.boxOf(spec.lines, size, row, best);
      field.block({ x0: box.x0 - 5, y0: box.y0 - 1, x1: box.x1 + 5, y1: box.y1 + 1 });
      if (spec.lead) {
        /* from the edge of the words to the thing they name */
        const right = spec.lead[0] > (box.x0 + box.x1) / 2;
        const from: Pt = [right ? box.x1 + 3 : box.x0 - 3, lerp(box.y0, box.y1, 0.62)];
        layer.shape(`lead-${spec.key}`, 'line', { x1: from[0], y1: from[1], x2: spec.lead[0], y2: spec.lead[1], stroke: spec.lines[0].color ?? INK, 'stroke-width': 1.2 });
      }
      spec.lines.forEach((entry, index) => text(layer, index ? `${spec.key}-${index + 1}` : spec.key, entry, { ...best, y: best.y + index * row }, size));
    }
    more?.(field, common);
    layer.end();
  }

  /** A calm level line across his lower legs; its name stands at its end. */
  function levelLine(): void {
    const look = seen(frame, views[VIEW_OF_STEP[2]]);
    const [from, to, y] = levelOf(frame);
    const [a, b] = [look([from, y]), look([to, y])];
    const place = { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
    const { narrow } = frame;
    stepLayers[2].shape('level-edge', 'line', { ...place, stroke: BLACK, 'stroke-width': narrow ? 4.6 : 6 });
    stepLayers[2].shape('level', 'line', { ...place, stroke: INK, 'stroke-width': narrow ? 1.5 : 1.8, 'stroke-dasharray': narrow ? '5 3.5' : '8 5' });
  }

  /** The circle under the cocoon: three words, arrows between them and one that leads back to the first. */
  function circle(size: number): void {
    const look = seen(frame, views[VIEW_OF_STEP[4]]);
    const { narrow } = frame;
    const layer = stepLayers[4];
    const y = Math.min(frame.height - size * 1.5, look([0, 0.882 * frame.height])[1] + size * 0.4);
    const gap = narrow ? 24 : 44;
    const wide = CIRCLE.map((word) => estimateTextWidth(word, size));
    let x = frame.width / 2 - (wide.reduce((sum, part) => sum + part, 0) + gap * 2) / 2;
    const arrow = (key: string, d: string): void => {
      layer.shape(`${key}-edge`, 'path', { d, stroke: BLACK, 'stroke-width': 6, fill: 'none', 'stroke-linejoin': 'round' });
      layer.shape(key, 'path', { d, stroke: GOLD, 'stroke-width': 1.6, fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    };
    const middle = y - size * 0.34;
    const [first, last] = [x + wide[0] / 2, x + wide[0] + wide[1] + wide[2] / 2 + 2 * gap];
    CIRCLE.forEach((word, index) => {
      text(layer, `circle-${index}`, { text: word, color: INK }, { x, y, anchor: 'start' }, size);
      x += wide[index];
      if (index < 2) arrow(`arrow-${index}`, `M${x + 5} ${middle} H${x + gap - 6} m-5 -4 l5 4 l-5 4`);
      x += gap;
    });
    const low = y + size * 0.95;
    arrow('arrow-back', `M${last} ${y + size * 0.42} V${low} H${first} V${y + size * 0.42} m-4 5 l4 -5 l4 5`);
  }

  function drawLabels(): void {
    const size = labelSizeOf(frame);
    for (let index = 0; index < STEPS; index += 1) {
      setLabels(stepLayers[index], labelsOf(index, frame, views[VIEW_OF_STEP[index]], size), index === 2 ? () => levelLine() : index === 4 ? () => circle(size) : undefined);
    }
    setLabels(homeLayer, labelsOf(RETURN_STEP, frame, views[VIEW_OF_STEP[RETURN_STEP]], size, true));
  }

  function showLabels(): void {
    const settled = step === RETURN_STEP && !tween;
    const p = settled ? progress() : 0;
    const home = settled && patch.state === 'home' ? (reducedMotion ? 1 : smooth(0.05, 0.5, seconds - jolt)) : 0;
    stepLayers.forEach((layer, index) => {
      const share = index === step ? labelShare * (settled ? 1 - smooth(0.04, 0.3, p) : 1) : index === leaving ? 1 - leavingGone : 0;
      layer.show(share);
    });
    homeLayer.show(home);
  }

  function say([name, words]: Sentence): void {
    if (lineName.textContent !== name) lineName.textContent = name;
    if (lineText.textContent !== words) lineText.textContent = words;
  }

  /** The grip lies over the patch and says where it is. */
  function setGrip(): void {
    const on = step === RETURN_STEP;
    grip.hidden = !on;
    if (!on) return;
    const p = progress();
    const size = lerp(patchSize(GUEST * frame.height), frame.shadeHead, smooth(0, 1, p));
    const at = patch.state === 'home' ? gapAt() : patch.state === 'face' ? faceAt() : patch.at;
    const [x, y] = seen(frame, views[VIEW_OF_STEP[RETURN_STEP]])([at[0] + CENTER[0] * size, at[1] + CENTER[1] * size]);
    const [wide, high] = [Math.max(46, size * 1.35), Math.max(50, size * 1.75)];
    Object.assign(grip.style, { width: `${wide}px`, height: `${high}px`, transform: `translate(${Math.round((x - wide / 2) * 10) / 10}px, ${Math.round((y - high / 2) * 10) / 10}px)` });
    grip.setAttribute('aria-valuenow', String(Math.round(100 * (1 - p))));
    grip.setAttribute('aria-valuetext', patch.state === 'home' ? 'back on the shadow' : p < 0.03 ? 'on the other person’s face' : 'on the way to the wall');
  }

  function updateWords(): void {
    const p = step === RETURN_STEP ? progress() : 0;
    say(step !== RETURN_STEP ? SENTENCES[step] : patch.state === 'home' ? AT_HOME : p > 0.06 ? ON_THE_WAY : early ? TOO_EARLY : SENTENCES[step]);
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.dataset.step = String(step + 1);
    setGrip();
  }

  /* ---------- changes ---------- */

  /** The part of a change in which a posture turns into the next. In the outburst the shadow goes first and he follows. */
  const TURN = { man: [0.06, 0.6], flung: [0.34, 0.62], shade: [0.06, 0.55], leads: [0.1, 0.4] } as const;

  function apply(t: number): void {
    if (!tween) return;
    const { before } = tween;
    const goal = finished(step);
    const outburst = step === 2;
    view.camera = before.camera === goal.camera ? goal.camera : mixCamera(before.camera, goal.camera, ease(clamp(t / 0.84)));
    const turn = (window: readonly [number, number]): number => ease(clamp((t - window[0]) / (window[1] - window[0])));
    const k = turn(outburst ? TURN.flung : TURN.man);
    view.man.x = lerp(before.man.x, goal.man.x, k);
    view.man.from = heldPose(before.man);
    view.man.to = goal.man.to;
    view.man.bend = view.man.from === view.man.to ? 1 : k;
    view.shade.from = heldPose(before.shade);
    view.shade.to = goal.shade.to;
    view.shade.bend = view.shade.from === view.shade.to ? 1 : turn(outburst ? TURN.leads : TURN.shade);
    for (const name of NAMES) {
      const [a, b] = [before.props[name], goal.props[name]];
      const [from, to] = PROPS[name][b > a ? 0 : 1];
      view.props[name] = a === b ? a : lerp(a, b, name === 'cast' ? clamp((t - from) / (to - from)) : smooth(from, to || 0.01, t));
    }
    leavingGone = smooth(0, 0.16, t);
    labelShare = smooth(0.7, 0.98, t);
    soil('house', 'shade', 'cast', 'front');
  }

  /** The finished picture of the step, without any way there. */
  function rest(): void {
    tween = null;
    view = finished(step);
    labelShare = 1;
    leavingGone = 1;
    leaving = -1;
    settle();
    soil('house', 'shade', 'cast', 'front');
  }

  /** What follows from the place of the patch: the head of the shadow and the arm of the man. */
  function settle(): void {
    if (step !== RETURN_STEP || tween) return;
    const p = progress();
    view.props.taken = patch.state === 'home' ? 0 : 1;
    view.man.from = 'point';
    view.man.to = 'sunk';
    view.man.bend = ease(clamp((p - 0.12) / 0.8));
    soil('front', 'shade');
  }

  function begins(length: number): void {
    tween = { before: copyView(view), time: 0, length };
    apply(0);
  }

  const onFace = (): void => {
    patch = { at: faceAt(), state: 'face' };
    flight = null;
  };

  function arrive(): void {
    patch = { at: gapAt(), state: 'home' };
    flight = null;
    early = false;
    jolt = seconds;
    hand.drop();
    if (reducedMotion) jolt = seconds - 9;
  }

  /** Lets the patch go by itself along a line. */
  function send(points: Pt[], length: number, goal: 'face' | 'home' | 'hand'): void {
    if (reducedMotion) {
      if (goal === 'home') arrive();
      else if (goal === 'face') onFace();
      else patch = { at: points[points.length - 1], state: 'hand' };
      return;
    }
    patch = { at: points[0], state: 'flight' };
    flight = { points, time: 0, length, goal };
  }

  /** The line on which the patch goes when nobody leads it, for its neck. */
  const track = (): Pt[] => lineOf('track', () => wayBack(faceAt(), gapAt(), frame));
  const onTrack = (from: number, to: number): Pt[] => Array.from({ length: 25 }, (_, index) => {
    const points = track();
    const spot = lerp(from, to, index / 24) * (points.length - 1);
    const low = Math.min(points.length - 2, Math.floor(spot));
    return mixPt(points[low], points[low + 1], spot - low);
  });
  const spotOnTrack = (): number => {
    const points = track();
    const { at } = patch.state === 'home' ? { at: gapAt() } : patch.state === 'face' ? { at: faceAt() } : patch;
    let [best, least] = [0, Infinity];
    points.forEach(([x, y], index) => {
      const far = Math.hypot(x - at[0], y - at[1]);
      if (far < least) [least, best] = [far, index];
    });
    return best / (points.length - 1);
  };

  /** Everything that follows a change of the patch. */
  function moved(): void {
    settle();
    updateWords();
    showLabels();
    if (reducedMotion) paint();
    request();
  }

  function flyBack(): void {
    const from = patch.at;
    const to = faceAt();
    const far = Math.hypot(from[0] - to[0], from[1] - to[1]) / frame.width;
    early = true;
    const lift: Pt = [lerp(from[0], to[0], 0.5), Math.min(from[1], to[1]) - 0.04 * frame.height];
    send(Array.from({ length: 21 }, (_, index) => mixPt(mixPt(from, lift, index / 20), mixPt(lift, to, index / 20), index / 20)), 0.22 + 0.5 * far, 'face');
    moved();
  }

  function goTo(index: number): void {
    const next = clamp(Math.round(index), 0, STEPS - 1);
    if (disposed || next === step) return;
    hand.drop();
    const home = step === RETURN_STEP && patch.state === 'home';
    leaving = home || (tween && labelShare < 0.5) ? -1 : step;
    if (step === RETURN_STEP && !tween) {
      view.man.from = view.man.to = heldPose(view.man);
      view.man.bend = 1;
      view.props.source *= 1 - progress();
      view.props.gap *= 1 - smooth(0.6, 0.98, progress());
      if (patch.state !== 'face') view.props.patch = view.props.way = 0;
    }
    step = next;
    early = false;
    onFace();
    if (reducedMotion) {
      rest();
      updateWords();
      showLabels();
      paint();
    } else {
      begins(CHANGE);
      updateWords();
      showLabels();
    }
    request();
  }

  /* ---------- time ---------- */

  let frameId = 0;
  let last = 0;
  let painted = 0;
  let waited = 0;
  let onScreen = true;

  function advance(delta: number): void {
    seconds += delta;
    if (tween) {
      tween.time += delta;
      const t = clamp(tween.time / tween.length);
      apply(t);
      if (t >= 1) {
        rest();
        updateWords();
      }
      showLabels();
    } else if (flight) {
      flight.time += delta;
      const t = clamp(flight.time / flight.length);
      const { points, goal } = flight;
      const spot = (goal === 'face' ? t * t : ease(t)) * (points.length - 1);
      const low = Math.min(points.length - 2, Math.floor(spot));
      patch.at = mixPt(points[low], points[low + 1], spot - low);
      if (t >= 1) {
        flight = null;
        if (goal === 'home') arrive();
        else if (goal === 'face') onFace();
        else patch.state = 'hand';
      }
      settle();
      updateWords();
      showLabels();
    } else if (step === RETURN_STEP && patch.state === 'home' && seconds - jolt < 1) {
      soil('shade');
      showLabels();
    }
  }

  function onFrame(time: number): void {
    frameId = 0;
    if (disposed || reducedMotion || !onScreen) return;
    waited += Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    /* at rest fifteen pictures a second are enough */
    if (tween || flight || hand.held || seconds - jolt < 1 || time - painted > 62) {
      advance(waited);
      waited = 0;
      painted = time;
      paint();
    }
    request();
  }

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
    if (!contexts.house || !house || plain) return;
    const { height: h, weight } = frame;
    const ready = (key: string, make: () => Plate) => (): void => {
      plateOf(key, make).prepare();
      memo(paths, `edge-${key}`, () => pathOf(plateOf(key, make).forms()));
    };
    const [first, ...others] = [house.chores(VIEW_OF_STEP[step])].flat();
    chores = [
      first,
      ...(['ward', 'thrown', 'point', 'sunk', 'calm'] as const).map((pose) => (): void => { manPlate(pose).prepare(); }),
      () => { shadePath('thrown'); },
      ready('neighbor', () => mirrored(neighbor(GUEST * h, weight))),
      ready('door-open', () => door(frame, true)),
      ...others,
      ready('street', () => street(frame)),
      ...WALKERS.map(({ kind, size }) => ready(`walker-${kind}`, () => mirrored(passer(kind, size * h, weight * 0.86)))),
      ...bands.map((band) => (): void => { band.prepare(); }),
      ready('anima', () => mirrored(anima(FORWARD.size * h, weight, true))),
      ready('rubble', () => rubble(frame)),
      ready('cord', () => cord(1)),
      ready('over', () => overGold(frame)),
      () => { memo(paths, 'giant', () => pathOf(giant(frame))); },
    ];
    nextChore();
  }
  function nextChore(): void {
    if (choreId) clearTimeout(choreId);
    choreId = 0;
    if (disposed || !chores.length) return;
    const busy = Boolean(tween || flight || hand.held);
    choreId = setTimeout(() => {
      choreId = 0;
      if (!tween && !flight && !hand.held) chores.shift()?.();
      nextChore();
    }, busy ? 120 : 20);
  }

  /* ---------- the hand of the visitor ---------- */

  /** A place on the screen as a place in the house. */
  function inHouse(event: PointerEvent): Pt {
    const box = picture.getBoundingClientRect();
    const { x, y, zoom } = views[VIEW_OF_STEP[RETURN_STEP]];
    const k = (box.width || frame.width) / frame.width;
    return [(event.clientX - box.left) / k / zoom + x * frame.width, (event.clientY - box.top) / k / zoom + y * frame.height];
  }

  const hand = followPointer(grip, {
    press(event) {
      if (step !== RETURN_STEP) return null;
      if (tween) {
        rest();
        updateWords();
        showLabels();
        paint();
      }
      const at = patch.state === 'home' ? gapAt() : patch.state === 'face' ? faceAt() : patch.at;
      const [x, y] = inHouse(event);
      root.classList.add('is-carrying');
      return { dx: at[0] - x, dy: at[1] - y, x: event.clientX, y: event.clientY, moved: false };
    },
    move(event, held) {
      if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 4) return;
      const [w, h] = [frame.width, frame.height];
      const out = patch.state === 'home';
      held.moved = true;
      flight = null;
      const [x, y] = inHouse(event);
      const [gap, face] = [gapAt(), faceAt()];
      const at: Pt = [clamp(x + held.dx, gap[0] - 0.12 * w, face[0] + 0.06 * w), clamp(y + held.dy, 0.1 * h, 0.78 * h)];
      const far = Math.hypot(at[0] - gap[0], at[1] - gap[1]);
      if (out && far < 0.9 * frame.shadeHead) return;
      patch = { at, state: 'hand' };
      if (!out && far < 0.72 * frame.shadeHead) {
        /* close to the gap it falls into its place */
        send([at, gap], SNAP, 'home');
        hand.drop();
      }
      moved();
    },
    release({ moved: carried }, up) {
      root.classList.remove('is-carrying');
      if (disposed) return;
      if (up && !carried) play();
      else if (patch.state === 'hand') flyBack();
    },
  });

  /** The whole way by itself: to the wall, or from there back onto the other face. */
  function play(): void {
    if (step !== RETURN_STEP || disposed) return;
    if (tween) rest();
    const from = spotOnTrack();
    const home = patch.state === 'home';
    early = false;
    if (home) {
      send(onTrack(1, 0), FLIGHT, 'face');
    } else send(onTrack(from, 1), 0.25 + FLIGHT * (1 - from), 'home');
    moved();
  }

  function onClick(event: MouseEvent): void {
    /* a click with the mouse or a finger was answered when it was let go */
    if (event.detail === 0) play();
  }

  function onKey(event: KeyboardEvent): void {
    if (step !== RETURN_STEP) return;
    const way = { ArrowLeft: 0.2, ArrowDown: 0.2, ArrowRight: -0.2, ArrowUp: -0.2, Home: 1, End: -1 }[event.key];
    if (way === undefined) return;
    event.preventDefault();
    if (tween) rest();
    const from = flight ? flightGoal : spotOnTrack();
    const to = clamp(from + way);
    if (to === from) return;
    early = false;
    flightGoal = to > 0.93 ? 1 : to < 0.07 ? 0 : to;
    send(onTrack(spotOnTrack(), flightGoal), 0.14 + 0.8 * Math.abs(flightGoal - spotOnTrack()), flightGoal === 1 ? 'home' : flightGoal === 0 ? 'face' : 'hand');
    moved();
  }
  let flightGoal = 0;

  /** Whoever leaves the patch on its way lets it go. */
  function onBlur(): void {
    if (disposed || step !== RETURN_STEP || hand.held) return;
    if (patch.state === 'hand' || (flight && flight.goal === 'hand')) {
      flight = null;
      flyBack();
    }
  }

  grip.addEventListener('click', onClick);
  grip.addEventListener('keydown', onKey);
  grip.addEventListener('blur', onBlur);

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height, plain);
    views = cameras(frame);
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
    for (const name of papers) {
      canvases[name].width = Math.round(width * pixels);
      canvases[name].height = Math.round(height * pixels);
    }
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    house?.clear();
    house = contexts.house ? new House(frame, pixels) : null;
    plates = new Map();
    paths = new Map();
    lines = new Map();
    webs = new Map();
    bands = windings(frame);
    stones = openings(frame);
    hand.drop();
    if (patch.state === 'home') patch = { at: gapAt(), state: 'home' };
    else onFace();
    jolt = seconds - 9;
    drawLabels();
    rest();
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
  if (!reducedMotion && !plain) {
    /* the first picture: the wall is bright and whole, and then the shadow of the man rises on it */
    view.props = { ...propsOf(step), cast: 0, look: 0, affect: 0, source: 0, way: 0, gap: 0, threads: 0, cocoon: 0, contact: 0, roots: 0, gold: 0, giant: 0 };
    leaving = -1;
    begins(OPENING);
    showLabels();
    paint();
    request();
  }

  return {
    setStep: goTo,
    setReducedMotion(flag) {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      hand.drop();
      if (flag) halt();
      if (patch.state !== 'home') onFace();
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
      grip.removeEventListener('click', onClick);
      grip.removeEventListener('keydown', onKey);
      grip.removeEventListener('blur', onBlur);
      house?.clear();
      house = null;
      for (const name of papers) {
        canvases[name].width = 0;
        canvases[name].height = 0;
      }
      plates.clear();
      paths.clear();
      lines.clear();
      webs.clear();
      root.remove();
    },
  };
};

export default createShadowScene;

import './skyAndSea.css';

import { BLACK, GOLD, INK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, estimateTextWidth, followPointer } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { Art, GROUPS, KEY_ROOM, ROOM_FOR_NAMES, STEP_COUNT, THREADS, TIE_STEP, cordOf, frameOf, looksOf, posed, rimAt } from './compose';
import type { Frame, Group, Look, Pose } from './compose';
import { clamp, curve, ellipse, lerp, mixPt, smooth } from './engrave';
import type { Palette, Plate, Pt } from './engrave';
import { THREAD_CAPTION, labelsOf } from './labels';
import { keyFields, tagFields } from './names';
import { drawSea, polar } from './sky';

const TWEEN_MS = 1150;
const OPENING_MS = 2000;
const PICK_MS = 1300;

const READOUTS: readonly (readonly [string, string])[] = [
  ['Two ages overlap.', 'The Ram sinks, the Fishes rise. Attis and Christ both have staff, ram and fish.'],
  ['The lamb and its shadow.', 'The lamb lies quietly in the light. Its shadow stands up with seven horns.'],
  ['Two Messiahs.', 'One king falls, one king wins. A wave carries the child of the legend out to sea.'],
  ['Mother and son.', 'The two Fishes close up as one. The fish below is half good, half greedy.'],
  ['', ''],
  ['What holds the fish.', 'Three ropes of old fish lore hold it. The six threads never touch it.'],
];

const SUMMARIES: readonly string[] = [
  'An arched band of sky over a dark sea. In the band a ram sinks on the left and two fishes rise on the right; their ages overlap in the first century. On an island stand Attis and Christ, each with a staff and a ram, and both reach for the one gold fish between them.',
  'The sacrificed lamb lies in light that falls from the left. Its shadow rises on the wall as the warlike lamb, ready to charge with its head lowered under seven curved horns.',
  'A wave carries a swaddled child out to sea, the Messiah of the older legend. Above are the two Messiahs of a later tradition: on the left the son of Joseph falls, on the right the son of David raises his sword.',
  'In the sky a mother fish and her son lie head to tail in the outline of one great fish. Below hangs one fish, gold above, for healing and saving, and gray below, for greed and lust.',
  'Six dashed threads, six likenesses, run from the Fishes of the sky to open rings above the Christian fish. A line beneath them reads “no old text makes these links.”',
  'Six thin threads stop above the Christian fish. Three gold ropes of old fish lore hold it from below. One is knotted around the stem of a cup, one encircles a shoal and one wraps around Leviathan.',
];

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Sky',
    text: 'The Ram and the Fishes follow the manner of old star atlases. The stars are set to suit the figures. In the real sky the two Fishes also lie almost at right angles, tied by a cord of faint stars.',
  },
  {
    label: 'Six threads',
    text: 'Jung names the six features in ¶177 and gives no pictures for them. The pairs shown here take their images from this chapter, from the Revelation of John and from the gospels.',
  },
  {
    label: 'Ropes',
    text: 'The cup, the shoal and Leviathan come from the Jewish sources that Scheftelowitz collected and that Jung cites in ¶178 to 180.',
  },
];

type Rgb = readonly [number, number, number];
const TONES: readonly { line: Rgb; shade: Rgb }[] = [
  { line: [142, 137, 127], shade: [106, 102, 94] },
  { line: [244, 240, 232], shade: [190, 184, 171] },
  { line: [218, 181, 62], shade: [164, 135, 45] },
];

function palette(tone: number, accent = true): Palette {
  const level = clamp(tone, 0, 2);
  const index = Math.min(1, Math.floor(level));
  const mix = (part: 'line' | 'shade'): string => {
    const a = TONES[index][part];
    const b = TONES[index + 1][part];
    return `rgb(${a.map((value, spot) => Math.round(lerp(value, b[spot], level - index))).join(',')})`;
  };
  const line = mix('line');
  return { line, shade: mix('shade'), accent: accent ? GOLD : line, cover: BLACK };
}

/** How far the end of a thread reaches down by itself while t runs from 0 to 1: once toward the fish, then back in ever smaller swings. */
function swingOf(t: number): number {
  const angle = (Math.min(1, t * 3.1) * Math.PI) / 2 + Math.max(0, t - 0.32) * 13;
  return 2.1 * Math.exp(-3.4 * t) * Math.sin(angle);
}

/** Height at which the name of each thread hangs, in parts of the picture's height: three rows that follow the arch of the sky, so that every name has room. */
const ROWS: readonly number[] = [0.462, 0.418, 0.372, 0.372, 0.418, 0.462];

/** What the chosen thread lights in the sky: tones of mother, son and cord. */
const LIGHTS: readonly (readonly [number, number, number])[] = [
  [2, 2, 0.6],
  [2, 0, 0.5],
  [1, 2, 0.6],
  [2, 2, 2],
  [0.4, 2, 0.4],
  [0.4, 2, 0.4],
];

const createSkyAndSeaScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let frame: Frame = frameOf(640, 460);
  let art = new Art(frame);
  let looks = looksOf(frame);
  let look: Look = { ...looks[step] };
  /** Groups that are being cut line by line; all others only change their strength. */
  let coming = new Set<Group>();
  let tween: { from: Look; to: Look; start: number; long: number } | null = null;
  /** The words of the last step go at once; those of the new step come when its picture stands. */
  let labelShare = 1;
  let leaving = { step: -1, from: 0, share: 0 };

  let chosen = 0;
  const tried = new Set<number>();
  let pick: { start: number; tones: [number, number, number] } | null = null;
  let tones: [number, number, number] = [...LIGHTS[0]] as [number, number, number];
  /** 0 to 1: how far the feature in the sky and the story in the fish are drawn; -1 when no spark runs. */
  let shown = 1;
  let spark = -1;
  let pull = 0;
  let letGo = 0;
  let letGoFrom = 0;
  /** When the last of the six has been tried, all threads reach for the fish together. */
  let together = false;

  let raf = 0;
  let lastSea = 0;
  let seconds = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'sky-sea';
  const picture = document.createElement('div');
  picture.className = 'sky-sea__picture';
  const canvases = ['sky', 'sea', 'front'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'sky-sea__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-canvas', name);
    picture.appendChild(canvas);
    return canvas;
  });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'sky-sea__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  picture.appendChild(svg);
  const threadLayer = new Layer(svg, 'threads');
  const tagLayer = new Layer(svg, 'thread-names');
  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const handles = document.createElement('div');
  handles.className = 'sky-sea__handles';
  handles.setAttribute('role', 'group');
  handles.setAttribute('aria-label', 'Six threads from the Fishes of the sky');
  /* Each name is a button. Under the names lie the threads, which can be tapped and pulled. */
  const strands = THREADS.map(() => {
    const strand = document.createElement('span');
    strand.className = 'sky-sea__strand';
    strand.tabIndex = -1;
    strand.setAttribute('aria-hidden', 'true');
    strand.appendChild(document.createElement('i'));
    handles.appendChild(strand);
    return strand;
  });
  const buttons = THREADS.map((thread, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sky-sea__thread';
    button.setAttribute('data-thread', thread.key);
    button.setAttribute('aria-pressed', 'false');
    button.tabIndex = index === 0 ? 0 : -1;
    handles.appendChild(button);
    return button;
  });
  const line = document.createElement('p');
  line.className = 'sky-sea__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, handles, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the threads and the sentence still work. */
  const contexts = canvases.map((canvas) => {
    if (typeof CanvasRenderingContext2D === 'undefined') return null;
    return canvas.getContext('2d');
  });

  /* ---------- size ---------- */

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
    buttons.forEach((button, index) => {
      const name = THREADS[index].name;
      button.textContent = width < ROOM_FOR_NAMES ? `${index + 1} ${name}` : name;
    });
    drawLabels();
  }

  const labelSize = (): number => (frame.narrow ? 13 : frame.width < 760 ? 14 : 15);

  /* ---------- painting ---------- */

  function clear(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    ctx.clearRect(0, 0, frame.width, frame.height);
  }

  function put(ctx: CanvasRenderingContext2D, plate: Plate, pose: Pose, middle: number, colors: Palette, alpha = 1, reveal = 1): void {
    if (alpha <= 0.01 || reveal <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.turn);
    ctx.scale(pose.mirror ? -pose.scale : pose.scale, pose.scale);
    ctx.translate(-middle, 0);
    plate.draw(ctx, colors, reveal);
    ctx.restore();
  }

  const at = (x: number, y: number, mirror = false): Pose => ({ x, y, scale: 1, turn: 0, mirror });

  /** Strength and drawn part of a group in this moment. */
  function group(name: Group): [alpha: number, reveal: number] {
    const value = look[name];
    return coming.has(name) ? [Math.min(1, value * 4), value] : [value, 1];
  }

  /** Whoever pulls a thread moves the Fish on which it hangs, not the fish below. */
  const tugOf = (which: 'mother' | 'son'): number => (step === TIE_STEP && (together || THREADS[chosen].from[0] === which) ? pull * 0.013 * frame.height : 0);
  const motherPose = (): Pose => ({ x: look.motherX, y: look.motherY + tugOf('mother'), scale: look.motherSize / (0.25 * art.unit), turn: look.motherTurn, mirror: false });
  const sonPose = (): Pose => ({ x: look.sonX, y: look.sonY + tugOf('son'), scale: look.sonSize / (0.225 * art.unit), turn: look.sonTurn, mirror: true });
  const motherMiddle = (): number => 0.125 * art.unit;
  const sonMiddle = (): number => 0.1125 * art.unit;
  const heroPose = (large = true): Pose => ({ x: look.heroX, y: look.heroY, scale: look.heroSize / ((large ? 0.53 : 0.235) * art.unit), turn: look.heroTurn, mirror: false });

  /** The tones of the Fishes: set by the step, and by the chosen thread while the threads hang. */
  function toneOf(which: 0 | 1 | 2): number {
    const own = [look.motherTone, look.sonTone, Math.min(look.motherTone, look.sonTone)][which];
    return lerp(own, tones[which], look.open);
  }

  function paintSky(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const [cx, cy] = frame.centre;
    ctx.save();
    ctx.translate(cx, cy - look.rise);
    ctx.rotate(look.turn);
    art.ring.draw(ctx, palette(0));
    const [rx, ry] = polar(-0.262, frame.radius + 0.004 * frame.height);
    put(ctx, art.ram, { x: rx, y: ry, scale: 1, turn: -0.262, mirror: false }, 0, palette(look.ramTone));
    ctx.restore();

    const [agesAlpha, agesReveal] = group('ages');
    if (agesAlpha > 0.01) {
      const pose = at(cx, cy - look.rise);
      put(ctx, art.ages.ram, pose, 0, palette(0.8), agesAlpha, agesReveal);
      put(ctx, art.ages.fishes, pose, 0, palette(1), agesAlpha, agesReveal);
      put(ctx, art.ages.both, pose, 0, palette(2), agesAlpha, agesReveal);
    }

    const mother = motherPose();
    const son = sonPose();
    const [onceAlpha, onceReveal] = group('once');
    if (onceAlpha > 0.01) {
      const x = 0.5 * frame.width - 0.005 * art.unit;
      const y = 0.19 * frame.height;
      put(ctx, art.once, at(x, y), 0, palette(2), onceAlpha, onceReveal);
    }
    const tieA = posed(art.mother.root, motherMiddle(), mother);
    const tieB = posed(art.son.root, sonMiddle(), son);
    const cord = cordOf(tieA, [Math.cos(mother.turn), Math.sin(mother.turn)], tieB, [-Math.cos(son.turn), -Math.sin(son.turn)], 1 - look.deep * (frame.narrow ? 0.47 : 0.25));
    const colors = palette(toneOf(2));
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = frame.weight * 1.3;
    ctx.beginPath();
    cord.spine.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    put(ctx, art.mother.plate, mother, motherMiddle(), palette(toneOf(0)));
    put(ctx, art.mother.stars, mother, motherMiddle(), palette(Math.max(1, toneOf(0))));
    put(ctx, art.son.plate, son, sonMiddle(), palette(toneOf(1)));
    put(ctx, art.son.stars, son, sonMiddle(), palette(Math.max(1, toneOf(1))));

    if (look.open > 0.01) paintFeature(ctx, look.open);

    const [lightAlpha, lightReveal] = group('light');
    if (lightAlpha > 0.01) {
      ctx.save();
      ctx.beginPath();
      for (let x = 0; x <= frame.width + 1; x += frame.width / 24) ctx.lineTo(x, rimAt(frame, x, look.rise) + 3);
      ctx.lineTo(frame.width, frame.ground + 2);
      ctx.lineTo(0, frame.ground + 2);
      ctx.clip();
      put(ctx, art.light, at(0, 0), 0, { ...palette(0.75), shade: palette(0).shade }, lightAlpha, lightReveal);
      /* Even while the foreground fades, the wall rays stop at the silhouette. */
      if (lightAlpha < 1) {
        ctx.globalCompositeOperation = 'destination-out';
        put(ctx, art.shadow, at(0, 0), 0, palette(0));
      }
      ctx.restore();
    }
  }

  function stroke(ctx: CanvasRenderingContext2D, points: readonly Pt[], share: number, wide: number): void {
    const count = Math.max(2, Math.ceil(points.length * clamp(share)));
    ctx.lineWidth = wide;
    ctx.beginPath();
    points.slice(0, count).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }

  /** What lights up in the sky for the chosen thread. */
  function paintFeature(ctx: CanvasRenderingContext2D, alpha: number): void {
    const mother = motherPose();
    const son = sonPose();
    const { width: w, height: h, weight, narrow } = frame;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = GOLD;
    ctx.lineCap = 'round';
    const key = THREADS[chosen].key;
    if (key === 'cross') {
      /* the long lines of the two Fishes, drawn on until they cross */
      const top = 4;
      stroke(ctx, curve([[mother.x, top], [mother.x, 0.2 * h], [mother.x, 0.335 * h]], false, 14), shown, weight * 2);
      const y = (x: number): number => son.y + (x - son.x) * Math.tan(son.turn);
      const left = mother.x - 0.12 * art.unit;
      const right = son.x + 0.16 * art.unit;
      stroke(ctx, curve([[right, y(right)], [son.x, son.y], [left, y(left)]], false, 14), shown, weight * 2);
    } else if (key === 'against') {
      /* two arrows: one points up, one points along the band */
      const arrow = (tip: Pt, way: number, long: number, color: string): void => {
        const back: Pt = [tip[0] - Math.cos(way) * long, tip[1] - Math.sin(way) * long];
        ctx.strokeStyle = color;
        stroke(ctx, [back, mixPt(back, tip, 0.5), tip], shown, weight * 2);
        const barb = narrow ? 5 : 9;
        for (const side of [-1, 1]) stroke(ctx, [tip, [tip[0] - Math.cos(way + side * 0.5) * barb, tip[1] - Math.sin(way + side * 0.5) * barb]], shown, weight * 2);
      };
      const lean = 0.055 * w;
      arrow([mother.x - lean, 0.06 * h], -Math.PI / 2, 0.2 * h, GOLD);
      arrow([son.x + 0.12 * w, son.y - 0.075 * h], 0.03, 0.2 * w, INK);
    } else if (key === 'danger') {
      /* it comes from behind, with its jaws at the tail of the small Fish */
      put(ctx, art.dragon, { x: w / 2 + 0.072 * art.unit, y: 0.098 * h, scale: 1, turn: 0.02, mirror: true }, 0, palette(1), 1, shown);
    } else if (key === 'healer') {
      const [ex, ey] = posed(art.son.eye, sonMiddle(), son);
      const r = narrow ? 7 : 13;
      stroke(ctx, ellipse(ex, ey, r, r, -1.2), shown, weight * 2.2);
      for (let ray = 0; ray < 8; ray += 1) {
        const angle = (ray * Math.PI) / 4;
        if (shown > ray / 9) stroke(ctx, [[ex + Math.cos(angle) * r * 1.4, ey + Math.sin(angle) * r * 1.4], [ex + Math.cos(angle) * r * 1.95, ey + Math.sin(angle) * r * 1.95]], 1, weight * 1.6);
      }
    }
    ctx.restore();
  }

  function paintSea(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    drawSea(
      ctx,
      { width: frame.width, bottom: frame.height, horizon: look.horizon, front: look.front, time: seconds, weight: frame.weight },
      palette(look.seaTone).line,
      palette(look.seaTone * 0.55).line,
    );
  }

  function paintFront(ctx: CanvasRenderingContext2D): void {
    clear(ctx);
    const { width: w, height: h, ground } = frame;
    if (look.land > 0.01) put(ctx, art.island, at(w / 2, ground + (1 - look.land) * 0.13 * h), 0, palette(0.55), look.land);

    const [lambAlpha, lambReveal] = group('lamb');
    if (lambAlpha > 0.01) {
      put(ctx, art.shadow, at(0, 0), 0, palette(0), lambAlpha);
      put(ctx, art.lamb, at(art.lambX, ground + 0.008 * h), 0, palette(2), lambAlpha, lambReveal);
    }

    const [mastersAlpha, mastersReveal] = group('shepherds');
    if (mastersAlpha > 0.01) {
      const { attis, christ, flock } = art.shepherds;
      const apart = 0.118 * h * 0.95 + (frame.narrow ? 4 : 7);
      put(ctx, flock, at(w / 2 - apart, ground, true), 0, palette(1), mastersAlpha, mastersReveal);
      put(ctx, flock, at(w / 2 + apart, ground), 0, palette(1), mastersAlpha, mastersReveal);
      put(ctx, attis, at(w / 2 - art.stand, ground), 0, palette(1), mastersAlpha, mastersReveal);
      put(ctx, christ, at(w / 2 + art.stand, ground), 0, palette(1), mastersAlpha, mastersReveal);
    }

    const [kingsAlpha, kingsReveal] = group('kings');
    if (kingsAlpha > 0.01) {
      const { fallen, victor, wave, left, right } = art.kings;
      put(ctx, fallen, at(left, ground), 0, palette(0.8), kingsAlpha, kingsReveal);
      put(ctx, victor, at(right, ground), 0, palette(1), kingsAlpha, kingsReveal);
      const rising = coming.has('kings') ? (1 - kingsReveal) * 0.12 * h : 0;
      put(ctx, wave, at(w / 2 + 0.035 * art.unit, 0.925 * h + rising), 0, palette(1), kingsAlpha, Math.min(1, kingsReveal * 1.6));
    }

    const [deepAlpha, deepReveal] = group('deep');
    if (deepAlpha > 0.01) {
      const { cup, shoal, leviathan } = art.deep;
      put(ctx, art.leviathan.plate, at(leviathan[0], leviathan[1]), 0, palette(1), deepAlpha, deepReveal);
      put(ctx, art.cup, at(cup[0], cup[1]), 0, palette(1), deepAlpha, deepReveal);
      put(ctx, art.shoal.plate, at(shoal[0], shoal[1]), 0, palette(1), deepAlpha, deepReveal);
    }

    paintHero(ctx);

    const [ropesAlpha, ropesReveal] = group('ropes');
    if (ropesAlpha > 0.01) {
      const goal = looks[STEP_COUNT - 1];
      const plates = art.ropes({ x: goal.heroX, y: goal.heroY, scale: goal.heroSize / (0.53 * art.unit), turn: goal.heroTurn, mirror: false });
      plates.forEach((plate, index) => put(ctx, plate, at(0, 0), 0, palette(2), ropesAlpha, coming.has('ropes') ? smooth(0.3 + index * 0.1, 0.8 + index * 0.1, ropesReveal) : 1));
    }
  }

  function paintHero(ctx: CanvasRenderingContext2D): void {
    if (look.hero <= 0.01) return;
    const share = smooth(0.29, 0.38, look.heroSize / art.unit);
    if (share < 0.99) put(ctx, art.hero(false).plate, heroPose(false), 0.1175 * art.unit, palette(look.heroTone), look.hero * (1 - share));
    if (share <= 0.01) return;
    const hero = art.hero(true);
    const pose = heroPose();
    const middle = 0.265 * art.unit;
    if (look.split > 0.01) {
      /* Both inks follow the same scales, meeting along the lateral line. */
      const seam = hero.sideLine.map((point) => posed(point, middle, pose));
      for (const side of [-1, 1]) {
        const edge = side < 0 ? 0 : frame.height;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, edge);
        ctx.lineTo(0, pose.y);
        ctx.lineTo(pose.x - look.heroSize / 2, pose.y);
        for (const [x, y] of seam) ctx.lineTo(x, y);
        ctx.lineTo(frame.width, pose.y);
        ctx.lineTo(frame.width, edge);
        ctx.clip();
        put(ctx, hero.plate, pose, middle, palette(lerp(look.heroTone, side < 0 ? 2 : 0.12, look.split)), look.hero * share);
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = look.hero * share * look.split;
      ctx.strokeStyle = GOLD;
      stroke(ctx, seam, 1, frame.weight);
      ctx.restore();
    } else put(ctx, hero.plate, pose, middle, palette(look.heroTone), look.hero * share);
    if (look.open > 0.01) paintStory(ctx, pose);
  }

  /** The scales open and show the story that belongs to the chosen thread. */
  function paintStory(ctx: CanvasRenderingContext2D, pose: Pose): void {
    const long = look.heroSize;
    const rx = 0.2 * long * look.open;
    const ry = 0.157 * long * look.open;
    const x = pose.x - 0.035 * long;
    const { y } = pose;
    const rim = Array.from({ length: 72 }, (_, index) => {
      const angle = (index / 72) * Math.PI * 2;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return [x + rx * Math.sign(c) * Math.abs(c) ** 0.86, y + ry * Math.sign(s) * Math.abs(s) ** 0.86] as Pt;
    });
    ctx.save();
    ctx.beginPath();
    rim.forEach(([px, py], index) => (index ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = BLACK;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (look.open > 0.5) {
      const low = [0.86, 0.96, 0.98, 1.2, 0.8, 0.96][chosen];
      put(ctx, art.story(chosen), { x, y: y + 0.112 * long, scale: low * pose.scale, turn: 0, mirror: false }, 0, palette(1), look.open, shown);
    }
    ctx.restore();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = frame.weight * 1.7;
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- threads ---------- */

  interface Hang {
    top: Pt;
    tag: Pt;
    end: Pt;
    /** Distance from the end of the thread to the fish. */
    gap: number;
    /** How far the end comes down when somebody pulls with force 1. */
    give: number;
  }

  /** Where each thread begins, where its name hangs and where it ends. */
  function hangs(): Hang[] {
    const { narrow } = frame;
    const mother = motherPose();
    const son = sonPose();
    const gap = narrow ? 22 : 36;
    const give = narrow ? 4.4 : 8;
    const spread = 0.186 * look.heroSize;
    /* In the last step three ends on either side leave the middle for their shared name. */
    const halfName = estimateTextWidth(THREAD_CAPTION, labelSize()) / 2 + 10;
    const inner = clamp(halfName, art.unit * 0.136, art.unit * 0.31);
    return THREADS.map((thread, index) => {
      const [which, u, v] = thread.from;
      const top = which === 'mother' ? posed(art.mother.body.at(u, v), motherMiddle(), mother) : posed(art.son.body.at(u, v), sonMiddle(), son);
      const side = index < 3 ? -1 : 1;
      const outward = inner + (Math.abs(index - 2.5) - 0.5) * art.unit * 0.066;
      const skyX = look.heroX + side * outward;
      const skyY = rimAt(frame, skyX, look.rise) + frame.height * 0.033;
      /* Back of the fish, including the dorsal fin and the rising fork of the tail. */
      const height = [0.047, 0.174, 0.27, 0.18, 0.047, 0.143][index] * look.heroSize;
      const end: Pt = mixPt([look.heroX + (index - 2.5) * spread, look.heroY - height - gap], [skyX, skyY], look.deep);
      /* a thread hangs almost straight, with a slight bow */
      const fall = clamp((ROWS[index] * frame.height - top[1]) / (end[1] - top[1] || 1), 0.2, 0.86);
      const bow = (index === 0 ? -0.022 : index < 3 ? -0.008 : 0.008) * art.unit;
      const [mx, my] = mixPt(top, end, narrow || !look.open ? 0.5 : fall);
      return { top, tag: [mx + bow, my], end, gap, give };
    });
  }

  const pathOf = (points: readonly Pt[]): string => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

  /** A single fine rule follows the space between the six rings and the back of the fish. */
  function drawGap(all: Hang[], size: number): void {
    const { narrow, width } = frame;
    const offset = narrow ? 15 : 24;
    const marks = all.map(({ end: [x, y] }): Pt => [x, y + offset]);
    const [first, , , , , last] = marks;
    const long = look.heroSize;
    const rule = curve([
      [first[0] - 0.05 * long, first[1] + 0.024 * long], first,
      [first[0] + 0.1 * long, first[1] - 0.082 * long], marks[1], marks[2], marks[3],
      [marks[4][0] - 0.08 * long, marks[4][1] - 0.051 * long], marks[4], last,
      [last[0] + 0.035 * long, last[1] - 0.016 * long],
    ]);
    tagLayer.shape('gap', 'path', { d: pathOf(rule), fill: 'none', stroke: SOFT, 'stroke-width': narrow ? 0.9 : 1.15 });
    const words = narrow ? ['no old text', 'makes', 'these links'] : ['no old text', 'makes these links'];
    const x = Math.min(rule[rule.length - 1][0] + (narrow ? 7 : 12), width - 4 - Math.max(...words.map((word) => estimateTextWidth(word, size))));
    /* beside the last ring, but never on the rim of the sky */
    const top = Math.max(last[1] + size * 0.35 - ((words.length - 1) / 2) * (size + 3), rimAt(frame, x + estimateTextWidth(words[0], size), look.rise) + size + 4);
    words.forEach((word, index) => {
      text(tagLayer, `gap-${index + 1}`, { text: word, color: INK }, { x, y: top + index * (size + 3), anchor: 'start' }, size);
    });
  }

  /** The six names, in a key on narrow screens and on the threads elsewhere, each under its button. */
  function drawNames(all: Hang[], size: number): void {
    const { width, height } = frame;
    const keyed = width < ROOM_FOR_NAMES;
    if (keyed) tagLayer.shape('key-ground', 'rect', { x: -2, y: height - KEY_ROOM, width: width + 4, height: KEY_ROOM + 2, fill: BLACK });
    const tags = all.map(({ tag: [x, y] }, index): Pt => [index === 1 ? x + 0.014 * art.unit : x, y]);
    const fields = keyed ? keyFields(width, height, size) : tagFields(tags, size, (ROWS[0] - ROWS[1]) * height);
    fields.forEach(({ name, spot, word, field }, index) => {
      const { key } = THREADS[index];
      if (!keyed) tagLayer.shape(`space-${key}`, 'rect', { x: word.x0 - 4, y: spot.y - 1.15 * size, width: word.x1 - word.x0 + 8, height: size * 1.6, fill: BLACK });
      const label = text(tagLayer, `${keyed ? 'key' : 'name'}-${key}`, { text: name, color: index === chosen ? GOLD : INK }, spot, size);
      const [left, top] = [Math.round(field.x0), Math.round(field.y0)];
      const button = buttons[index];
      const { style } = button;
      style.left = `${left}px`;
      style.top = `${top}px`;
      style.width = `${Math.round(field.x1) - left}px`;
      style.height = `${Math.round(field.y1) - top}px`;
      if (button !== document.activeElement) return;
      /* the ring of the focus lies around the word as it is set, which is a little narrower than the estimate */
      const { x, width: wide } = label.getBBox?.() ?? { x: word.x0, width: word.x1 - word.x0 };
      style.setProperty('--word-x', `${Math.round(x - left)}px`);
      style.setProperty('--word-y', `${Math.round(word.y0 - top)}px`);
      style.setProperty('--word-width', `${Math.round(wide)}px`);
      style.setProperty('--word-height', `${Math.round(word.y1 - word.y0)}px`);
    });
  }

  function drawThreads(): void {
    threadLayer.show(look.threads);
    const named = look.threads > 0.01 ? shareOf(TIE_STEP) : 0;
    tagLayer.show(named);
    const live = step === TIE_STEP;
    if (look.threads <= 0.01) {
      handles.hidden = true;
      for (const button of buttons) button.hidden = true;
      return;
    }
    handles.hidden = !live || !!tween;
    threadLayer.begin();
    tagLayer.begin();
    const size = labelSize();
    const all = hangs();
    const { narrow, weight } = frame;
    all.forEach((hang, index) => {
      const mine = live && index === chosen;
      const lit = mine || (live && together);
      const drop = lit ? hang.give * pull : 0;
      const end: Pt = [hang.end[0], hang.end[1] + drop];
      const points = curve([hang.top, hang.tag, end], false, 18);
      const color = lit ? GOLD : live ? SOFT : '#9a958b';
      const key = THREADS[index].key;
      threadLayer.shape(`line-${key}`, 'path', {
        d: pathOf(points.slice(0, Math.max(2, Math.ceil(points.length * smooth(0.2, 1, look.threads))))),
        fill: 'none',
        stroke: color,
        'stroke-width': weight * 1.35,
        'stroke-dasharray': narrow ? '3 4' : '5 5',
        'data-thread-line': key,
        'data-end': Math.round(end[1]),
        'data-gap': Math.round(hang.gap - drop),
      });
      if (look.threads > 0.9) {
        threadLayer.shape(`ring-${key}`, 'circle', { cx: end[0], cy: end[1] + (narrow ? 3 : 4.5), r: narrow ? 3.4 : 5, fill: BLACK, stroke: color, 'stroke-width': narrow ? 1.3 : 1.6 });
      }
      if (mine && spark >= 0 && spark < 1) {
        const [x, y] = points[Math.min(points.length - 1, Math.round(spark * (points.length - 1)))];
        if (y < end[1] - size / 2) threadLayer.shape('spark', 'circle', { cx: x, cy: y, r: narrow ? 3 : 4.4, fill: '#ffe39c' });
      }
      if (named > 0.01 && frame.width < ROOM_FOR_NAMES) {
        /* The fourth and fifth numbers sit above the slope of the fin, even at full stretch. */
        const overFin = index === 3 || index === 4;
        text(tagLayer, `number-${key}`, { text: String(index + 1), color: mine ? GOLD : INK, weight: 600 },
          { x: end[0] - (narrow ? 14 : 18), y: overFin ? hang.end[1] - 4 + drop / 2 : end[1] + 4, anchor: 'middle' }, size);
      }
      buttons[index].hidden = handles.hidden;
      if (!handles.hidden) {
        const pace = all[1].end[0] - all[0].end[0];
        const wide = narrow ? pace : pace * 1.04;
        const topY = Math.max(0, Math.min(hang.tag[1] - (narrow ? 14 : 18), hang.end[1] - 52));
        const x = narrow ? hang.end[0] : (hang.tag[0] + hang.end[0]) / 2;
        const { style } = strands[index];
        style.left = `${Math.round(x - wide / 2)}px`;
        style.width = `${Math.round(wide)}px`;
        style.top = `${Math.round(topY)}px`;
        /* a finger that lands a little too low, on the back of the fish, still catches the thread */
        style.height = `${Math.round(hang.end[1] + hang.gap + 22 - topY)}px`;
        /* where the names hang on the threads, a slanting bar carries the lane on, up to the Fishes */
        const above = narrow ? [] : points.filter(([, y]) => y < topY);
        const bar = strands[index].firstElementChild as HTMLElement;
        bar.hidden = above.length < 2;
        if (!bar.hidden) {
          const [from, to] = [points[above.length], above[0]];
          const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
          bar.style.left = `${Math.round(from[0] - x + wide / 2)}px`;
          bar.style.top = `${Math.round(from[1] - long - topY)}px`;
          bar.style.height = `${Math.round(long)}px`;
          bar.style.transform = `translateX(-50%) rotate(${Math.atan2(to[0] - from[0], from[1] - to[1]).toFixed(3)}rad)`;
        }
      }
    });
    if (named > 0.01) {
      drawNames(all, size);
      drawGap(all, size);
    }
    threadLayer.end();
    tagLayer.end();
  }

  /* ---------- labels ---------- */

  function text(layer: Layer, key: string, entry: LabelLine, spot: Spot, size: number): SVGTextElement {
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
    return node as SVGTextElement;
  }

  /** The labels of a step belong to its finished picture, so they are set once for each size. */
  function drawLabels(): void {
    const size = labelSize();
    const field = new LabelField();
    stepLayers.forEach((layer, index) => {
      field.reset(frame.width, frame.height, frame.narrow ? 4 : 8);
      layer.begin();
      for (const spec of labelsOf(index, frame, looks[index], art, size)) {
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
        if (spec.key === 'sides') {
          /* Lead from the ends of the label to the two crowns. */
          const { left, right, size: tall } = art.kings;
          const unit = tall / 7.5;
          const y = best.y - size * 0.35;
          const crowns: Pt[] = [[left - 2.5 * unit, frame.ground - 5.95 * unit], [right - 0.62 * unit, frame.ground - 7.35 * unit]];
          crowns.forEach(([x, cy], side) => {
            const from = side ? box.x1 + 8 : box.x0 - 8;
            layer.shape(`tie-${side}`, 'path', { d: pathOf(curve([[from, y], [lerp(from, x, 0.6), lerp(y, cy, 0.18)], [x, cy]], false, 12)), fill: 'none', stroke: SOFT, 'stroke-width': 1.1 });
          });
        }
      }
      if (index === 3) {
        /* the names stand outside the great outline; a fine line leads to each fish */
        const goal = looks[3];
        const y = (goal.motherY - 0.004 * frame.height);
        const nose: Pt = [goal.motherX - goal.motherSize / 2 - 3, y + 0.012 * frame.height];
        const snout: Pt = [goal.sonX + goal.sonSize / 2 + 3, goal.sonY];
        const mid = frame.width / 2;
        layer.shape('lead-mother', 'path', { d: pathOf([[mid - 0.343 * art.unit, 0.158 * frame.height], nose]), fill: 'none', stroke: SOFT, 'stroke-width': 1 });
        layer.shape('lead-son', 'path', { d: pathOf([[mid + 0.35 * art.unit, 0.258 * frame.height], snout]), fill: 'none', stroke: SOFT, 'stroke-width': 1 });
      }
      layer.end();
    });
  }

  const shareOf = (index: number): number => (index === step ? labelShare : index === leaving.step ? leaving.share : 0);

  function showLabels(): void {
    stepLayers.forEach((layer, index) => layer.show(shareOf(index)));
  }

  /* ---------- words ---------- */

  function updateWords(): void {
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    if (step === TIE_STEP) {
      const thread = THREADS[chosen];
      lineName.textContent = `${thread.name[0].toUpperCase()}${thread.name.slice(1)}.`;
      lineText.textContent = tried.size === THREADS.length ? `${thread.brief} No thread arrives.` : thread.text;
      root.setAttribute('data-thread', thread.key);
    } else {
      [lineName.textContent, lineText.textContent] = READOUTS[step];
      root.removeAttribute('data-thread');
    }
    buttons.forEach((button, index) => {
      button.setAttribute('aria-pressed', index === chosen ? 'true' : 'false');
      button.tabIndex = index === chosen ? 0 : -1;
    });
  }

  /* ---------- time ---------- */

  function paint(seaOnly = false): void {
    const [sky, sea, front] = contexts;
    if (sea) paintSea(sea);
    if (seaOnly) return;
    if (sky) paintSky(sky);
    if (front) paintFront(front);
    drawThreads();
    showLabels();
  }

  function advance(now: number): boolean {
    let busy = false;
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / tween.long);
      const { from, to } = tween;
      const k = ease(t);
      for (const key of Object.keys(to) as (keyof Look)[]) look[key] = lerp(from[key], to[key], k);
      const arriving = clamp((t - 0.22) / 0.78);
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
      busy = true;
    }
    if (pick) {
      if (pick.start < 0) pick.start = now;
      const t = (now - pick.start) / PICK_MS;
      const goal = LIGHTS[chosen];
      const k = smooth(0, 0.4, t);
      tones = tones.map((_, index) => lerp((pick as { tones: number[] }).tones[index], goal[index], k)) as [number, number, number];
      spark = clamp(t / 0.46);
      shown = clamp((t - 0.12) / 0.7);
      if (!hand.held) {
        /* the end of the thread reaches for the fish, stops short and swings back */
        pull = swingOf(clamp((t - 0.42) / 0.58));
      }
      if (t >= 1) {
        pick = null;
        spark = -1;
        shown = 1;
        tones = [...goal] as [number, number, number];
        if (!hand.held) {
          pull = 0;
          together = false;
        }
      }
      busy = true;
    } else if (letGo) {
      const t = (now - letGo) / 620;
      pull = letGoFrom * Math.exp(-4.2 * t) * Math.cos(t * 13);
      if (t >= 1) {
        letGo = 0;
        pull = 0;
        together = false;
      }
      busy = true;
    }
    return busy;
  }

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    const busy = advance(now);
    if (busy || (hand.held && !reducedMotion)) {
      seconds += lastSea ? Math.min(0.05, (now - lastSea) / 1000) : 0;
      lastSea = now;
      paint();
    } else if (!reducedMotion && now - lastSea >= 32) {
      seconds += lastSea ? Math.min(0.08, (now - lastSea) / 1000) : 0;
      lastSea = now;
      paint(true);
    }
    if (busy || (!reducedMotion && (hand.held || visible))) request();
  }

  function request(): void {
    if (raf || disposed || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  function rest(): void {
    tween = null;
    pick = null;
    letGo = 0;
    coming.clear();
    look = { ...looks[step] };
    tones = [...LIGHTS[chosen]] as [number, number, number];
    labelShare = 1;
    leaving = { step: -1, from: 0, share: 0 };
    shown = 1;
    spark = -1;
    pull = 0;
    together = false;
  }

  function goTo(index: number): void {
    const before = step;
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    updateWords();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    coming = new Set(GROUPS.filter((name) => looks[step][name] > look[name]));
    leaving = { step: before, from: labelShare, share: labelShare };
    labelShare = 0;
    tween = { from: { ...look }, to: looks[step], start: -1, long: TWEEN_MS };
    request();
  }

  function choose(index: number): void {
    const next = (index + THREADS.length) % THREADS.length;
    chosen = next;
    together = tried.size === THREADS.length - 1 && !tried.has(next);
    tried.add(next);
    updateWords();
    letGo = 0;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    pick = { start: -1, tones: [...tones] as [number, number, number] };
    shown = 0;
    request();
  }

  /* ---------- events ---------- */

  const hand = followPointer(handles, {
    press(event) {
      const index = strands.findIndex((strand) => strand.contains(event.target as Node));
      if (index < 0 || handles.hidden || tween) return null;
      root.classList.add('is-pulling');
      choose(index);
      return { y: event.clientY, moved: false };
    },
    move(event, grip) {
      const way = event.clientY - grip.y;
      if (Math.abs(way) > 3) grip.moved = true;
      /* the harder one pulls, the less the thread gives: it stretches and never arrives */
      pull = way > 0 ? 1.18 * (1 - Math.exp(-way / 42)) : Math.max(-0.3, way / 90);
      if (reducedMotion) paint();
      else request();
    },
    release({ moved }) {
      root.classList.remove('is-pulling');
      if (reducedMotion) {
        pull = 0;
        paint();
        return;
      }
      if (moved) {
        letGoFrom = pull;
        letGo = typeof performance !== 'undefined' ? performance.now() : 1;
      }
      request();
    },
  });

  function onClick(event: MouseEvent): void {
    if (!handles.hidden && !tween && !hand.held) choose(buttons.indexOf(event.currentTarget as HTMLButtonElement));
  }

  function onKey(event: KeyboardEvent): void {
    if (handles.hidden || tween) return;
    const index = buttons.indexOf(event.currentTarget as HTMLButtonElement);
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    let next: number | null = null;
    if (way) next = index + way;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = THREADS.length - 1;
    if (next === null) return;
    event.preventDefault();
    choose(next);
    buttons[chosen].focus({ preventScroll: true });
  }

  /** A thread that is pressed hands the focus to its button, so that the arrow keys go on from there. */
  function onStrandFocus(event: FocusEvent): void {
    buttons[strands.indexOf(event.currentTarget as HTMLElement)].focus({ preventScroll: true });
  }

  for (const strand of strands) strand.addEventListener('focus', onStrandFocus);
  for (const button of buttons) {
    button.addEventListener('click', onClick);
    button.addEventListener('keydown', onKey);
    button.addEventListener('focus', drawThreads);
  }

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

  /** The water rests while the picture is out of sight. */
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) request();
    });
    sight.observe(picture);
  }

  tried.add(chosen);
  layout();
  look = { ...looks[step] };
  updateWords();
  if (step === 0 && !reducedMotion && typeof requestAnimationFrame === 'function') {
    /* at the start the Ram still stands high in the sky */
    const w = frame.width;
    look = { ...look, turn: 0.24, motherX: 1.0 * w, motherY: 0.33 * frame.height, sonX: 1.2 * w, sonY: 0.5 * frame.height, ages: 0, shepherds: 0, hero: 0 };
    coming = new Set<Group>(['ages', 'shepherds']);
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
      pick = null;
      hand.dispose();
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      for (const strand of strands) strand.removeEventListener('focus', onStrandFocus);
      for (const button of buttons) {
        button.removeEventListener('click', onClick);
        button.removeEventListener('keydown', onKey);
        button.removeEventListener('focus', drawThreads);
      }
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createSkyAndSeaScene;

import './medusa.css';

import { LABEL_FONT, LabelField, Layer, SVG_NS, ease, followPointer, holdTouch } from '../../sceneKit';
import type { Anchor, LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { FISH_PLACE, FISH_RING, drawGreatSea, drawPlowing, drawRiver, emblemLayout, labelSizeFor, makeCast } from './actors';
import type { Cast, Stage } from './actors';
import { crownOf, drawCreature, drawHorizon, eyeAt, onBell, project } from './creature';
import type { Eye, Look } from './creature';
import { BLACK, DEG, GOLD, GRAY, INK, Pen, SOFT, clamp, mix, smooth } from './ink';
import { drawFlame, drawGlory, drawHell, drawShine, drawStar } from './lights';
import { ABOVE, LEAVING, POSES, SIDE, WINDOWS } from './poses';
import type { Pose } from './poses';
import { drawSea } from './sea';

const STEP_COUNT = POSES.length;
const TURN_STEP = 2;
const TWEEN_MS = 1100;
/** Time between two pictures while only the water and the breathing go on. */
const CALM_FRAME_MS = 32;
/** The turn by itself: a first small tip, time for the visitor to take hold of the ring, then the slow turn. */
const NOD_MS = 600;
const WAIT_MS = 2800;
const TURN_MS = 1700;
const NOD = 0.14;

const STEP_SUMMARIES: readonly string[] = [
  'A dark sea, cut open. In it floats a large jellyfish with a round bell, frilled arms and long threads. Jung takes it for the round fish of the recipe. A small flame, the slow fire, burns beneath it, and around the bell short gold rays begin to shine.',
  'One flame burns in the middle of the jellyfish. Its gold rays rise through the bell, the fire of the Holy Ghost. Its dark tongues curl down through the open bell, the fire of hell, which burns without light.',
  'The jellyfish can be tipped until it is seen from above. Then its rim is the horizon, its four strong canals are the four directions and its crown is the Pole. There, under the North Star, burns the hidden fire, the heart of Mercurius, the spirit who guides the alchemists. It is a mandala.',
  'A tiny gold fish, the remora, grips the rudder of a ship under full sail and stops it. A circle below shows it enlarged: for Jung it is the self in the sea of the unconscious. From a small boat a figure lowers a magnet to it, the teaching.',
  'Flat dark water before the creation, the setting sun on the left, the rising sun on the right. Under one yoke two equally large fishes pull a plow from west to east: a bright one above, for Jung Christ, a dark one below, his adversary.',
  'Above a fine line are two old pairs of fishes, the yoked ones and those of Lambspringk, with no proof of a link. Below it is a dream: a woman sits on a rock by a river and catches a fish with a gold back and a silver belly. Two circles run around her, and the second touches the far bank.',
];

const READOUTS: readonly (readonly [string, string])[] = [
  ['In the sea', 'A round fish without bones floats over a slow fire and begins to shine.'],
  ['One center', 'The fire inside gives bright rays above and flames without light below.'],
  ['', ''],
  ['Far away', 'The tiny fish grips the rudder and stops a ship under full sail.'],
  ['Before the world', 'Two fishes under one yoke plow the earth from west to east.'],
  ['A dream', 'One fish carries both colors, and two circles surround the woman.'],
];

/** What the visitor sees at each stage of the turn: the gold is out of the ring at 0.2, the first coasts at 0.5. */
export function describeTurn(turn: number): readonly [string, string] {
  if (turn < 0.2) return ['From the side', 'A jellyfish: the crown on top, four strong canals, the rim below.'];
  if (turn < 0.5) return ['Tipping', 'The crown comes toward you, and gold runs down the four canals.'];
  if (turn < 0.9) return ['Almost above', 'The arms slide under the bell, and coasts spread out from the crown.'];
  return ['From above', 'The crown is the Pole, the canals are the four directions, the rim is the horizon.'];
}

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Jellyfish',
    text: 'A simplified form in the manner of nineteenth-century natural history plates, with eight canals, four of them strong, four horseshoe-shaped organs around the mouth, and a rim of small lobes. Jung names no species.',
  },
  {
    label: 'Globe',
    text: 'The northern half of the Earth with simplified coasts. The lines of the four strong canals follow the meridians 0, 90 degrees East, 180 and 90 degrees West.',
  },
];

const createMedusaScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);
  let width = 640;
  let height = 400;
  let unit = 0.7;
  let narrow = false;
  let ratio = 1;
  let frame = 0;
  let lastDrawn = 0;
  let clock = 0;
  let clockAt = 0;
  let onScreen = true;
  let disposed = false;
  let cast: Cast | null = null;
  let castUnit = 0;

  const pose: Pose = { ...POSES[step] };
  const shown: number[] = Array.from({ length: STEP_COUNT }, (_, index) => (index === step ? 1 : 0));
  let turn = step === TURN_STEP ? 1 : 0;
  let tween: { from: Pose; shown: number[]; turn: number; start: number } | null = null;
  /** The turn that runs by itself: when it began, from where to where it goes, and whether it still waits for the visitor. */
  let selfTurn: { start: number; from: number; to: number; nod: boolean; waits: boolean } | null = null;
  /** Until the visitor has turned the creature once, the arrow at the ring nods. */
  let used = false;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'medusa';
  const stageBox = document.createElement('div');
  stageBox.className = 'medusa__stage';
  const canvas = document.createElement('canvas');
  canvas.className = 'medusa__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'medusa__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  stageBox.append(canvas, svg);

  const gripLayer = new Layer(svg, 'grip');
  const stepLayers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const sideLayer = new Layer(svg, 'step-3-side');

  const controls = document.createElement('div');
  controls.className = 'medusa__controls';
  const readout = document.createElement('p');
  readout.className = 'medusa__readout';
  readout.setAttribute('aria-live', 'polite');
  const readoutValue = document.createElement('strong');
  const readoutText = document.createElement('span');
  readout.append(readoutValue, ' ', readoutText);

  const row = document.createElement('div');
  row.className = 'medusa__row';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'medusa__button';
  const sliderId = `medusa-turn-${Math.random().toString(36).slice(2, 8)}`;
  const sliderLabel = document.createElement('label');
  sliderLabel.className = 'medusa__slider-label';
  sliderLabel.htmlFor = sliderId;
  sliderLabel.textContent = 'Turn';
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = sliderId;
  slider.className = 'medusa__slider';
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  row.append(button, sliderLabel, slider);
  controls.append(readout, row);
  root.append(stageBox, controls);
  host.appendChild(root);

  let pen: Pen | null = null;
  try {
    const context = canvas.getContext('2d');
    if (context) pen = new Pen(context);
  } catch {
    /* without a canvas the names, the ring and the text still work */
  }

  /* ---------- measures ---------- */

  function layout(): void {
    width = stageBox.clientWidth || 640;
    height = stageBox.clientHeight || 400;
    narrow = width < 560;
    unit = Math.min(width / 870, height / 600);
    ratio = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    if (pen && (!cast || Math.abs(castUnit / unit - 1) > 0.12)) {
      cast = makeCast(unit);
      castUnit = unit;
    }
  }

  const sx = (x: number): number => width / 2 + x * unit;
  const sy = (y: number): number => height / 2 + y * unit;
  const labelSize = (): number => labelSizeFor(width);
  const lineWeight = (): number => (unit < 0.55 ? 0.74 : unit < 0.75 ? 0.88 : 1);
  /** Radius of the gold ring at the crown. */
  const ringRadius = (): number => (narrow ? 24 : 21) * Math.max(unit, 0.5);

  /** The eye for the creature. In the third step its place and size follow the turn alone. */
  function eyeNow(): Eye {
    return eyeAt(sx(pose.x), sy(pose.y), pose.r * unit, turn);
  }

  /** Place and size of the creature at a share of the turn. */
  function placeTurned(at: number, target: Pose): void {
    const k = smooth(0, 1, at);
    target.x = mix(SIDE.x, ABOVE.x, k);
    target.y = mix(SIDE.y, ABOVE.y, k);
    target.r = mix(SIDE.r, ABOVE.r, k);
  }

  function crownHeight(at: number): number {
    const place = { ...pose };
    placeTurned(at, place);
    return crownOf(eyeAt(sx(place.x), sy(place.y), place.r * unit, at))[1];
  }

  /** The turn at which the crown stands at a height of the screen, so that it stays under the finger. */
  function turnAtHeight(y: number): number {
    let low = 0;
    let high = 1;
    for (let round = 0; round < 22; round += 1) {
      const middle = (low + high) / 2;
      if (crownHeight(middle) < y) low = middle;
      else high = middle;
    }
    return clamp((low + high) / 2);
  }

  /* ---------- names ---------- */

  const field = new LabelField();

  function say(
    layer: Layer,
    key: string,
    lines: readonly LabelLine[],
    spots: readonly Spot[],
    options: { leader?: readonly [number, number]; optional?: boolean; dash?: boolean } = {},
  ): void {
    const size = labelSize();
    const lineHeight = size + 3;
    let best = 0;
    let lowest = Number.POSITIVE_INFINITY;
    spots.forEach((spot, index) => {
      const cost = field.cost(field.boxOf(lines, size, lineHeight, spot)) + index * 0.01;
      if (cost < lowest) {
        best = index;
        lowest = cost;
      }
    });
    if (options.optional && lowest >= 1000) return;
    const spot = field.clamp(field.boxOf(lines, size, lineHeight, spots[best]), spots[best]);
    const box = field.boxOf(lines, size, lineHeight, spot);
    field.block({ x0: box.x0 - size * 0.4, y0: box.y0 - 2, x1: box.x1 + size * 0.4, y1: box.y1 + 2 });
    if (options.leader) {
      const [tx, ty] = options.leader;
      const y = box.y0 + size * 0.5;
      const from = tx < box.x0 ? box.x0 - 5 : tx > box.x1 ? box.x1 + 5 : (box.x0 + box.x1) / 2;
      const level = tx < box.x0 || tx > box.x1 ? y : ty < box.y0 ? box.y0 - 3 : box.y1 + 3;
      layer.shape(`leader-back-${key}`, 'line', { x1: from, y1: level, x2: tx, y2: ty, stroke: BLACK, 'stroke-width': 3.4 });
      layer.shape(`leader-${key}`, 'line', { x1: from, y1: level, x2: tx, y2: ty, stroke: lines[0].color ?? INK, 'stroke-width': 1, 'stroke-linecap': 'round' });
    }
    lines.forEach((entry, index) => {
      const name = index === 0 ? key : `${key}-${index + 1}`;
      const node = layer.shape(`label-${name}`, 'text', {
        x: spot.x,
        y: spot.y + index * lineHeight,
        fill: entry.color ?? INK,
        'font-size': size,
        'font-weight': entry.weight ?? 500,
        'text-anchor': spot.anchor,
        stroke: BLACK,
        'stroke-width': 5,
        'stroke-linejoin': 'round',
        'paint-order': 'stroke',
        'data-label': name,
      });
      if (node.textContent !== entry.text) node.textContent = entry.text;
    });
  }

  const at = (x: number, y: number, anchor: Anchor = 'start'): Spot => ({ x, y, anchor });
  const edge = (): number => (narrow ? 7 : 14);
  const words = (color: string | undefined, wide: readonly string[], small: readonly string[] = wide): LabelLine[] => (narrow ? small : wide).map((text) => ({ text, color }));

  function nameFirst(layer: Layer): void {
    const size = labelSize();
    const eye = eyeNow();
    const flameX = sx(pose.x - 74);
    const flameY = sy(242 - 40);
    say(layer, 'round-fish', words(INK, ['the round fish:', 'a jellyfish']), [at(edge(), sy(-66) + size), at(edge(), sy(-20))], {
      leader: [eye.x - eye.r * 0.86, eye.y - eye.r * 0.2],
    });
    say(layer, 'slow-fire', words(GOLD, ['slow fire']), [at(flameX - 38 * unit - 8, flameY + size * 0.4, 'end')]);
    say(layer, 'shine', words(GOLD, ['begins to shine'], ['begins', 'to shine']), [at(sx(pose.x + 1.36 * pose.r), sy(pose.y - 0.86 * pose.r)), at(width - edge(), sy(pose.y - 0.8 * pose.r), 'end')]);
    say(layer, 'sea', words(SOFT, ['the sea']), [at(width - edge(), Math.max(size * 0.8 + 5, sy(pose.surface) - 9), 'end')]);
  }

  function nameGlow(layer: Layer): void {
    const size = labelSize();
    const eye = eyeNow();
    const bottom = height - edge() + 2;
    say(layer, 'holy-ghost', words(GOLD, ['fire of the Holy Ghost,', 'divine love'], ['fire of the', 'Holy Ghost,', 'divine love']), [at(edge(), edge() + size * 0.8)]);
    say(layer, 'hell', words(SOFT, ['fire of hell,', 'burns without light'], ['fire of hell,', 'burns', 'without light']), [at(edge(), bottom - (narrow ? 2 : 1) * (size + 3))]);
    say(layer, 'god', words(GOLD, ['God himself', 'in this fire']), [at(width - edge(), eye.y + size * 0.1, 'end')], { leader: [eye.x + 24 * unit, eye.y] });
  }

  function nameGlobe(layer: Layer): void {
    const size = labelSize();
    const eye = eyeNow();
    const ring = eye.r * 1.135;
    const { x, y } = eye;
    say(layer, 'east', words(INK, ['East']), [at(x + ring + 9, y + size * 0.36)]);
    say(layer, 'west', words(INK, ['West']), [at(x - ring - 9, y + size * 0.36, 'end')]);
    say(layer, 'mandala', words(GOLD, ['mandala']), [at(x + ring * 0.74 + 8, y - ring * 0.74)]);
    /* the line to the Pole runs midway between a strong and a thin canal */
    const poleY = y + ring * (narrow ? 0.3 : 0.46);
    const pole = width >= 820 ? 'Pole, under the North Star:' : 'Pole, North Star:';
    say(layer, 'pole', words(GOLD, [pole, 'heart of Mercurius,', 'hidden fire'], ['Pole,', 'North Star:', 'hidden fire']), [at(x + ring * 0.93 + 10, poleY + size * 0.3)], {
      leader: [x + ringRadius() * 1.95, y + ringRadius() * 0.42],
    });
    say(layer, 'magnet', words(INK, ['magnet']), [at(x - ring * 0.8 - 8, y + ring * 0.78, 'end')], { leader: [x - eye.r * 0.84 * Math.sin(NEEDLE), y + eye.r * 0.84 * Math.cos(NEEDLE)] });
  }

  /** Names of the same parts while the creature is still seen from the side. */
  function nameSide(layer: Layer): void {
    const size = labelSize();
    const eye = eyeNow();
    const [cx, cy] = crownOf(eye);
    const [rx, ry] = project(eye, 1, 0, 0);
    const [kx, ky] = onBell(eye, 62, 0);
    say(layer, 'crown', words(GOLD, ['the crown: pull it down'], ['the crown:', 'pull it down']), [at(cx, cy - (narrow ? 35 : 34), 'middle')]);
    say(layer, 'rim', words(INK, ['the rim']), [at(rx + 26, ry + size)], { leader: [rx + 3, ry] });
    say(layer, 'canal', words(INK, ['one of four', 'strong canals']), [at(edge(), ky - size)], { leader: [kx, ky] });
  }

  function nameGreatSea(layer: Layer): void {
    const size = labelSize();
    const fishRight = sx(FISH_RING * (narrow ? 1.18 : 1));
    say(layer, 'remora', [{ text: 'Echeneis, the remora' }, { text: 'for Jung the self', color: GOLD }], [at(fishRight + 12, sy(FISH_PLACE[1]) + size * 0.4)]);
    const teachingY = sy(narrow ? 108 : 96);
    say(layer, 'teaching', words(INK, ['magnet of the wise:', 'the teaching'], ['magnet of', 'the wise:', 'the teaching']), [at(sx(-140), teachingY, 'end'), at(edge(), teachingY)]);
    say(layer, 'unconscious', words(GRAY, ['the sea: for Jung the unconscious']), [at(width / 2, sy(narrow ? 262 : 246), 'middle')]);
    say(layer, 'ship', words(INK, ['the ship', 'stands still']), [at(width - edge(), sy(narrow ? -240 : -196), 'end')]);
  }

  function nameCreation(layer: Layer): void {
    const size = labelSize();
    say(layer, 'west', words(SOFT, ['West, sunset']), [at(edge(), sy(-134 - (narrow ? 58 : 66)))]);
    say(layer, 'east', words(GOLD, ['East, sunrise']), [at(width - edge(), sy(-134 - (narrow ? 108 : 112)), 'end')]);
    say(layer, 'christ', words(GOLD, ['Christ']), [at(sx(76), sy(-152), 'middle')], { leader: [sx(76), sy(-93)] });
    say(layer, 'adversary', words(GOLD, ['the adversary']), [at(sx(70), sy(narrow ? 250 : 246) + size * 0.4, 'middle')]);
    say(layer, 'sent', words(INK, ['sent by God']), [at(sx(222), sy(-104), 'start')]);
    say(layer, 'before', words(GRAY, ['before the creation'], ['before', 'the creation']), [at(edge(), height - edge() - (narrow ? size : 0))]);
  }

  function nameRiver(layer: Layer): void {
    const { caption, middle } = emblemLayout(width, unit);
    const under = sy(caption);
    say(layer, 'yoked', words(SOFT, ['the yoked fishes'], ['yoked fishes']), [at(edge(), under)]);
    say(layer, 'lambspringk', words(SOFT, ['Lambspringk, an alchemist: spirit and soul'], ['Lambspringk, an alchemist:', 'spirit and soul']), [at(width - edge(), under, 'end')]);
    say(layer, 'no-proof', words(SOFT, ['no proof of a link']), [at(width / 2, sy(middle) + labelSize() * 0.36, 'middle')]);
    say(layer, 'catch', words(GOLD, ['silver and gold:', 'the opposites in one fish']), [at(sx(narrow ? 420 : 372), narrow ? sy(266) - labelSize() - 3 : sy(232), 'end')]);
    say(layer, 'mandala', words(SOFT, ['two circles: a mandala']), [at(edge(), sy(266))]);
  }

  const NAMES = [nameFirst, nameGlow, nameGlobe, nameGreatSea, nameCreation, nameRiver];

  /* ---------- picture ---------- */

  /** Direction of the magnet needle on the globe: over the Atlantic, west of south. It grows and swings into place. */
  const NEEDLE = 40 * DEG;

  function drawNeedle(ink: Pen, eye: Eye, part: number): void {
    if (part <= 0) return;
    /* it swings and comes to rest on the line to the Pole */
    const swing = NEEDLE + (1 - part) * 1.1 * Math.cos(part * 9);
    const grown = smooth(0, 0.5, part);
    const middle = eye.r * 0.65;
    const long = eye.r * 0.175 * grown;
    const wide = eye.r * 0.042 * grown;
    const mx = eye.x - Math.sin(NEEDLE) * middle;
    const my = eye.y + Math.cos(NEEDLE) * middle;
    const dx = Math.sin(swing);
    const dy = -Math.cos(swing);
    const tip: [number, number] = [mx + dx * long, my + dy * long];
    const tail: [number, number] = [mx - dx * long, my - dy * long];
    const left: [number, number] = [mx + dy * wide, my - dx * wide];
    const right: [number, number] = [mx - dy * wide, my + dx * wide];
    const before = ink.strength;
    ink.strength = before * smooth(0, 0.12, part);
    ink.line([...tail, ...left, ...tip, ...right, ...tail], 6 * unit + 2, BLACK, 1, 'none');
    ink.area([...left, ...tip, ...right], GOLD, 1);
    ink.area([...left, ...tail, ...right], BLACK, 1);
    ink.line([...left, ...tail, ...right, ...left], 1.3 * lineWeight(), INK, 1, 'none');
    ink.strength = before;
  }

  function paint(): void {
    if (!pen || !cast) return;
    const { context } = pen;
    const weight = lineWeight();
    const small = narrow || unit < 0.55;
    const stage: Stage = { width, height, unit, small, weight, time: clock };
    const eye = eyeNow();
    const above = smooth(0.12, 1, turn);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.globalAlpha = 1;
    context.fillStyle = BLACK;
    context.fillRect(0, 0, width, height);
    pen.strength = 1;
    drawSea(pen, {
      width,
      height,
      surface: sy(pose.surface),
      open: pose.open,
      curl: above * smooth(60, 200, pose.r),
      centerX: sx(ABOVE.x),
      centerY: sy(ABOVE.y),
      ring: ABOVE.r * 1.19 * unit,
      time: clock,
      small,
      weight,
      strength: pose.sea,
      ship: pose.ship,
      clearX: eye.x,
      clearY: eye.y,
      clearing: pose.clearing * unit * (1 - above),
    });
    const look: Look = { time: clock, small, weight, gather: pose.gather };
    if (pose.creature > 0.01) {
      pen.strength = pose.creature;
      const flat = 1 - smooth(0, 0.12, turn);
      drawShine(pen, eye.x, eye.y - eye.r * 0.04, eye.r, pose.shine * flat, weight, small);
      const horizon = pose.creature > 0.9 ? smooth(0.42, 0.98, turn) : 0;
      drawHorizon(pen, eye, look, horizon);
      drawCreature(pen, eye, look);
      drawGlory(pen, eye.x, eye.y, eye.r, (a) => unit / Math.hypot(Math.cos(a) / 372, Math.sin(a) / 276), pose.glory * flat, weight, small);
      drawHell(pen, eye.x, eye.y, eye.r, pose.hell * flat, weight, small, clock);
      drawNeedle(pen, eye, smooth(0.7, 1, turn));
      const star = starRadius();
      if (star > 0) {
        pen.strength = pose.creature * smooth(0.8, 1, turn);
        drawStar(pen, ...crownOf(eye), star, GOLD, weight);
        pen.strength = pose.creature;
      }
      /* the ring at the crown stays empty until it reaches the flame */
      if (shown[TURN_STEP] > 0.01) pen.area(discAt(...crownOf(eye), ringRadius()), BLACK, shown[TURN_STEP]);
      /* the flame rises from below into the middle and stays there through the turn */
      const [px, py] = [mix(sx(pose.x - 74), eye.x, pose.inside), mix(sy(242), eye.y + pose.flame * 0.42 * unit, pose.inside)];
      const high = pose.flame * unit * mix(1, small ? 0.86 : 0.7, smooth(0, 1, turn));
      if (turn > 0.5) pen.area(discAt(eye.x, eye.y, 17 * unit), BLACK, smooth(0.5, 0.9, turn));
      if (pose.inside > 0.4) pen.area(discAt(px, py - high * 0.42, high * 0.62), BLACK, 0.62 * smooth(0.4, 1, pose.inside) * (1 - pose.glory));
      drawFlame(pen, px, py - smooth(0, 1, turn) * pose.inside * 0.06 * high, high, GOLD, weight, small, reducedMotion ? 0 : clock * 1.6);
      pen.strength = 1;
    }
    drawRiver(pen, stage, pose, cast);
    drawGreatSea(pen, stage, pose, cast);
    drawPlowing(pen, stage, pose, cast);
    pen.flush();
  }

  function discAt(x: number, y: number, r: number): number[] {
    const line: number[] = [];
    for (let i = 0; i < 24; i += 1) line.push(x + Math.cos(i * 15 * DEG) * r, y + Math.sin(i * 15 * DEG) * r);
    return line;
  }

  function starRadius(): number {
    return ringRadius() * (narrow ? 2.42 : 2.65) * smooth(0.8, 1, turn) * smooth(100, 200, pose.r);
  }

  function drawGrip(): void {
    const presence = shown[TURN_STEP];
    gripLayer.show(presence);
    if (presence <= 0.01) return;
    gripLayer.begin();
    const eye = eyeNow();
    const [x, y] = crownOf(eye);
    const r = ringRadius();
    gripLayer.shape('body', 'circle', { cx: eye.x, cy: eye.y - eye.r * 0.22 * (1 - turn), r: eye.r * 1.02, fill: GOLD, 'fill-opacity': 0.001, class: 'medusa__grip', 'data-handle': 'body' });
    gripLayer.shape('ring-back', 'circle', { cx: x, cy: y, r, fill: 'none', stroke: BLACK, 'stroke-width': 6 });
    gripLayer.shape('ring', 'circle', { cx: x, cy: y, r, fill: 'none', stroke: GOLD, 'stroke-width': 2.4 });
    /* The cue belongs to the side view alone. The Pole is itself north. */
    const wing = narrow ? 5.5 : 7;
    const nudge = used || reducedMotion || hand.held || (selfTurn && !selfTurn.waits) ? 0 : 2.6 * Math.max(0, Math.sin(clock * 3.2));
    const there = 1 - smooth(0.4, 0.58, turn);
    if (there > 0.01) {
      const tip = y + r + wing + 7 + nudge;
      for (const [name, stroke, wide] of [
        ['back', BLACK, 9],
        ['front', GOLD, 2.6],
      ] as const) {
        gripLayer.shape(`down-${name}`, 'path', {
          d: `M${(x - wing).toFixed(1)} ${(tip - wing).toFixed(1)}L${x.toFixed(1)} ${tip.toFixed(1)}L${(x + wing).toFixed(1)} ${(tip - wing).toFixed(1)}`,
          fill: 'none',
          stroke,
          'stroke-width': wide,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          opacity: there,
        });
      }
    }
    gripLayer.shape('handle', 'circle', { cx: x, cy: y, r: 26, fill: GOLD, 'fill-opacity': 0.001, class: 'medusa__grip', 'data-handle': 'crown' });
    gripLayer.end();
  }

  function render(): void {
    if (step === TURN_STEP && !tween) placeTurned(turn, pose);
    paint();
    drawGrip();
    stepLayers.forEach((layer, index) => {
      const opacity = shown[index] * (index === TURN_STEP ? smooth(0.86, 0.985, turn) : 1);
      layer.show(opacity);
      if (opacity <= 0.01) return;
      field.reset(width, height, narrow ? 4 : 8);
      layer.begin();
      NAMES[index](layer);
      layer.end();
    });
    const side = shown[TURN_STEP] * (1 - smooth(0.2, 0.32, turn));
    sideLayer.show(side);
    if (side > 0.01) {
      field.reset(width, height, narrow ? 4 : 8);
      sideLayer.begin();
      nameSide(sideLayer);
      sideLayer.end();
    }
    updateReadout();
  }

  /* ---------- controls ---------- */

  function write(node: HTMLElement, text: string): void {
    if (node.textContent !== text) node.textContent = text;
  }

  function updateReadout(): void {
    const [value, text] = step === TURN_STEP ? describeTurn(turn) : READOUTS[step];
    write(readoutValue, value);
    write(readoutText, text);
    if (step !== TURN_STEP) return;
    const percent = Math.round(turn * 100);
    slider.value = String(percent);
    slider.setAttribute('aria-valuetext', `${value}. ${text}`);
    write(button, turn > 0.5 ? 'From the side' : 'From above');
  }

  function syncControls(): void {
    row.hidden = step !== TURN_STEP;
    svg.setAttribute('aria-label', STEP_SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
  }

  /** The visitor takes over: whatever turns by itself stops where it is. An arrival that still runs comes to its end. */
  function setTurn(value: number): void {
    selfTurn = null;
    used = true;
    turn = clamp(value);
    render();
  }

  function moveTurn(to: number): void {
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      setTurn(to);
      return;
    }
    used = true;
    selfTurn = { start: -1, from: turn, to, nod: false, waits: false };
    requestFrame();
  }

  /* ---------- time ---------- */

  function requestFrame(): void {
    if (frame || disposed || !onScreen || typeof requestAnimationFrame !== 'function') return;
    frame = requestAnimationFrame(onFrame);
  }

  function advanceTween(time: number): void {
    if (!tween) return;
    if (tween.start < 0) tween.start = time;
    const t = clamp((time - tween.start) / TWEEN_MS);
    const target = { ...POSES[step] };
    if (step === TURN_STEP) placeTurned(turn, target);
    for (const key of Object.keys(pose) as (keyof Pose)[]) {
      /* what leaves makes room first, what arrives comes after */
      const rising = target[key] > tween.from[key];
      const [from, to] = (rising ? WINDOWS[key] : (LEAVING[key] ?? (WINDOWS[key] ? [0, 0.62] : null))) ?? [0, 1];
      pose[key] = mix(tween.from[key], target[key], ease(clamp((t - from) / (to - from))));
    }
    /* back to the side view; when the view draws away instead, the globe keeps its face until it has gone */
    if (POSES[step].creature > 0) {
      if (step !== TURN_STEP) turn = mix(tween.turn, 0, ease(clamp(t / 0.8)));
    } else {
      turn = pose.creature > 0.01 ? tween.turn : 0;
    }
    for (let index = 0; index < STEP_COUNT; index += 1) {
      const before = tween.shown[index];
      shown[index] = index === step ? mix(before, 1, clamp((t - 0.6) / 0.4)) : mix(before, 0, clamp(t / 0.3));
    }
    if (t >= 1) tween = null;
  }

  function advanceTurn(time: number): void {
    if (!selfTurn) return;
    if (selfTurn.start < 0) selfTurn.start = time;
    const past = time - selfTurn.start;
    const { from, to, nod } = selfTurn;
    if (nod && past < NOD_MS + WAIT_MS) {
      turn = mix(from, NOD, ease(clamp(past / NOD_MS)));
      selfTurn.waits = past > NOD_MS;
      return;
    }
    selfTurn.waits = false;
    const t = clamp((past - (nod ? NOD_MS + WAIT_MS : 0)) / TURN_MS);
    turn = mix(nod ? NOD : from, to, t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
    if (t >= 1) selfTurn = null;
  }

  function onFrame(time: number): void {
    frame = 0;
    if (disposed) return;
    const moving = Boolean(tween || selfTurn || hand.held);
    if (!moving && time - lastDrawn < CALM_FRAME_MS - 4) {
      requestFrame();
      return;
    }
    if (clockAt) clock += Math.min(0.1, (time - clockAt) / 1000);
    clockAt = time;
    lastDrawn = time;
    advanceTween(time);
    if (!tween) advanceTurn(time);
    render();
    if (!reducedMotion || tween || selfTurn) requestFrame();
  }

  function goToStep(index: number): void {
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    selfTurn = null;
    syncControls();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      tween = null;
      Object.assign(pose, POSES[step]);
      turn = step === TURN_STEP ? 1 : 0;
      for (let i = 0; i < STEP_COUNT; i += 1) shown[i] = i === step ? 1 : 0;
      render();
      return;
    }
    tween = { from: { ...pose }, shown: [...shown], turn, start: -1 };
    if (step === TURN_STEP) selfTurn = { start: -1, from: turn, to: 1, nod: true, waits: false };
    updateReadout();
    requestFrame();
  }

  /* ---------- events ---------- */

  function onSliderInput(): void {
    setTurn(Number(slider.value) / 100);
  }

  function onSliderKey(event: KeyboardEvent): void {
    const stride = event.key === 'PageUp' ? 0.2 : event.key === 'PageDown' ? -0.2 : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 0.04 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -0.04 : 0;
    if (!stride) return;
    event.preventDefault();
    setTurn(turn + stride);
  }

  function onButton(): void {
    if (step === TURN_STEP) moveTurn(turn > 0.5 ? 0 : 1);
  }

  function pointerHeight(event: PointerEvent): number {
    const box = svg.getBoundingClientRect();
    return ((event.clientY - box.top) / (box.height || height)) * height;
  }

  const hand = followPointer(svg, {
    press(event) {
      if (step !== TURN_STEP || !(event.target instanceof Element) || !event.target.hasAttribute('data-handle')) return null;
      setTurn(turn);
      root.classList.add('is-dragging');
      event.preventDefault();
      return { offset: pointerHeight(event) - crownHeight(turn), x: event.clientX, y: event.clientY, moved: false };
    },
    move(event, drag) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5) drag.moved = true;
      setTurn(turnAtHeight(pointerHeight(event) - drag.offset));
    },
    release(drag, up) {
      root.classList.remove('is-dragging');
      if (!up) return;
      /* a tap turns the creature like the button does */
      if (!drag.moved) moveTurn(turn > 0.5 ? 0 : 1);
      else if (turn > 0.9 && turn < 1) moveTurn(1);
      requestFrame();
    },
  });

  slider.addEventListener('input', onSliderInput);
  slider.addEventListener('keydown', onSliderKey);
  button.addEventListener('click', onButton);
  const releaseTouch = holdTouch(svg, '.medusa__grip');

  function onResize(): void {
    if (disposed) return;
    layout();
    render();
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize);
    observer.observe(stageBox);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  /* the quiet movement rests while the picture is out of sight */
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      clockAt = 0;
      if (onScreen && (!reducedMotion || tween)) requestFrame();
    });
    sight.observe(stageBox);
  }

  layout();
  syncControls();
  render();
  if (!reducedMotion) requestFrame();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goToStep(index);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      if (flag) {
        if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
        frame = 0;
        clock = 0;
        goToStep(step);
      } else {
        clockAt = 0;
        requestFrame();
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tween = null;
      selfTurn = null;
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      frame = 0;
      observer?.disconnect();
      sight?.disconnect();
      if (!observer && typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      slider.removeEventListener('input', onSliderInput);
      slider.removeEventListener('keydown', onSliderKey);
      button.removeEventListener('click', onButton);
      releaseTouch();
      hand.dispose();
      /* gives the memory of the picture back at once */
      canvas.width = 0;
      canvas.height = 0;
      cast = null;
      root.remove();
    },
  };
};

export default createMedusaScene;

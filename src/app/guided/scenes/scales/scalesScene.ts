import './scales.css';

import { BLACK, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, estimateTextWidth, followPointer } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { NAMES, NIGHT_STEP, STEP_COUNT, borderTop, cellsOf, frameOf, looksOf, mandalaOf, presence, puffOf, rigOf, seedsOf, skyAt, skyOf, sunAngle } from './compose';
import type { Cell, Frame, Look, Moment } from './compose';
import { clamp, lerp, palette, smooth } from './engrave';
import type { Pt } from './engrave';
import { labelsOf, pieceLabels } from './labels';
import type { LabelSpec } from './labels';
import { tangle } from './mandala';
import type { Thread } from './mandala';
import { paintScene, tagTop } from './paint';
import type { Brush, Placing } from './paint';

const TWEEN_MS = 1200;
/** Seconds after which the story of a step has come to its end. */
const TOLD = 4;
/** Seconds that sun and moon need for the way by themselves. */
const NIGHTFALL = 1.5;
const DAY_PAUSE = 1;
const SUNSET = 2.6;

type Words = readonly [string, string];

const READOUTS: readonly Words[] = [
  ['Puffed up.', 'With each mask he takes back he swells, and his pan comes closer to level. It never gets there.'],
  ['Two opposite errors.', 'One side has swallowed the other. The gold weight would bring balance.'],
  ['The decision arrives.', 'It comes from the unconscious and passes under the column. He can still refuse it.'],
  ['', ''],
  ['Order.', 'One point grew into a circle in four parts. Near it the tangled lines run straight.'],
  ['Name and experience.', 'The paper moved nothing. The experience weighs the pan down.'],
];

const DAY: Words = ['Day.', 'Heaviest first: ego, shadow, anima or animus, self. Pull the sun down.'];
const DUSK: Words = ['Between day and night.', 'All four weigh about the same.'];
const NIGHT: Words = ['Night.', 'Heaviest first: self, anima or animus, shadow, ego. Pull the moon down.'];

const SUMMARIES: readonly string[] = [
  'On an old pair of scales the ego, a man with his house and tree, stands on the high pan. On the low pan lies a boulder, the self. He takes back masks, his projections, from other people. With each one he puffs up and his pan sinks a little, but it never comes level.',
  'Two pairs of scales. On the left the boulder, the self, has swallowed the man. The gold weight that would help is attention and patience. On the right the man, the ego, has swallowed the boulder, and the weight is moral defeat. Between them a small gold pair hangs level.',
  'The scales are level. The man looks at a signpost with two arms, a conflict of duty. From the boulder a gold stream runs under the column to his feet and brings the decision. Two paper tags on it read natural forces and will of God. He can still refuse.',
  'Four pieces stand on the beam: a king for the ego, a hooded figure for the shadow, a veiled queen for anima or animus and a cracked boulder for the self. By day the king weighs most. By night the order is reversed and the boulder weighs most. A black cat and a plain stone sit beside it.',
  'The boulder, the self, has split apart. Between its halves one gold point has grown into a mandala, a circle in four parts with leaves and four gates, a symbol of order. Near it the tangled gray lines run straight.',
  'The scales once more. On the left pan, high up, lies a paper tag with the word self, a mere name. The gold disc of the mandala, the experience, weighs the right pan down. Below are three medals: a dark figure of the underworld, a divine couple and one crowned figure above all.',
];

/** Explanations for the notes under the picture. */
export const notes: readonly GuidedSceneNote[] = [
  { label: 'The pair of scales', text: 'Everything in this chapter is shown as weight: what weighs, what only seems to weigh, and when the weights change.' },
  { label: 'The man on the left pan', text: 'The ego, the conscious “I,” with the ground, the house and the tree of the world that it knows.' },
  { label: 'The boulder on the right pan', text: 'The self, the whole personality. It is larger than its pan and closed. One fine circle in it already hints at the mandala.' },
  { label: 'The masks', text: 'Projections: inner images that the man had seen in other people and now takes back.' },
  { label: 'The four pieces on the beam', text: 'Ego, shadow, anima or animus, and self. Their size is their feeling-value, the weight that shows how much each one matters.' },
];

const scalesScene: GuidedSceneFactory = (host, options) => {
  const plain = Boolean(options.plate);
  let reducedMotion = options.reducedMotion || plain;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);

  let frame: Frame = frameOf(640, 460, plain);
  let looks: Look[] = looksOf(frame);
  let look: Look = { ...looks[step] };
  let cells = new Map<string, Cell>();
  let threads: Thread[] = [];
  let tagWidths: number[] = NAMES.map(() => 90);

  let tween: { from: Look; to: Look; start: number } | null = null;
  let labelShare = 1;
  let leaving: { step: number; from: number; share: number } | null = null;
  const story: number[] = Array.from({ length: STEP_COUNT }, () => 0);
  let seconds = 0;
  /** 0 by day, 1 by night; `aim` is where the light is going. */
  let night = 0;
  let aim = 0;
  /** The light has passed the horizon and goes its way alone. */
  let falling = false;
  /** Count only time spent on the open step. A visitor's choice survives a return to it. */
  let sunset: number | null = null;
  let chosen = false;
  let told = '';
  let labelled = -1;

  let raf = 0;
  let last = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'scales';
  const picture = document.createElement('div');
  picture.className = 'scales__picture';
  const canvas = document.createElement('canvas');
  canvas.className = 'scales__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'scales__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  const layers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const light = document.createElement('div');
  light.className = 'scales__light';
  light.tabIndex = 0;
  light.setAttribute('role', 'slider');
  light.setAttribute('aria-label', 'Height of the sun');
  light.setAttribute('aria-orientation', 'vertical');
  light.setAttribute('aria-valuemin', '0');
  light.setAttribute('aria-valuemax', '100');
  picture.append(canvas, svg, light);
  const line = document.createElement('p');
  line.className = 'scales__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the grip and the sentence still work. */
  const drawable = typeof CanvasRenderingContext2D !== 'undefined';
  const context = drawable ? canvas.getContext('2d') : null;

  /* ---------- drawings as ready pictures ---------- */

  interface Sprite {
    canvas: HTMLCanvasElement;
    x: number;
    y: number;
    width: number;
    height: number;
  }
  const sprites = new Map<string, Sprite>();
  let waiting: string[] = [];
  /** Drawings that may still be made for this frame. While the picture moves they come in small portions. */
  let allowance = Number.POSITIVE_INFINITY;
  let frames = 0;

  function spriteOf(name: string): Sprite | null {
    const ready = sprites.get(name);
    if (ready) return ready;
    const cell = cells.get(name);
    if (!cell || !context) return null;
    const plate = cell.make();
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
    if (!Number.isFinite(x0)) return null;
    /* nothing is needed that lies far outside the picture */
    x0 = Math.floor(Math.max(x0, -frame.width) - 3);
    y0 = Math.floor(Math.max(y0, -frame.height) - 3);
    x1 = Math.ceil(Math.min(x1, frame.width) + 3);
    y1 = Math.ceil(Math.min(y1, frame.height) + 3);
    const sheet = document.createElement('canvas');
    const pen = sheet.getContext('2d');
    if (!pen) return null;
    const dense = pixels < 2 ? pixels * 2 : pixels;
    sheet.width = Math.max(1, Math.ceil((x1 - x0) * dense));
    sheet.height = Math.max(1, Math.ceil((y1 - y0) * dense));
    pen.setTransform(dense, 0, 0, dense, -x0 * dense, -y0 * dense);
    plate.draw(pen, palette(cell.tone));
    const made = { canvas: sheet, x: x0, y: y0, width: sheet.width / dense, height: sheet.height / dense };
    sprites.set(name, made);
    return made;
  }

  const brush: Brush | null = context && {
    ctx: context,
    put(name: string, x: number, y: number, { alpha = 1, scale = 1, turn = 0 }: Placing = {}): void {
      if (alpha <= 0.01 || scale <= 0.01) return;
      if (!sprites.has(name)) {
        if (allowance <= 0) return;
        allowance -= 1;
      }
      const sprite = spriteOf(name);
      if (!sprite) return;
      context.save();
      context.globalAlpha *= Math.min(1, alpha);
      context.translate(x, y);
      if (turn) context.rotate(turn);
      if (scale !== 1) context.scale(scale, scale);
      context.drawImage(sprite.canvas, sprite.x, sprite.y, sprite.width, sprite.height);
      context.restore();
    },
  };

  /** The drawings that are still to be made, those of the neighbouring steps first. A plate has no other step. */
  function plan(): void {
    if (plain) return;
    const order = [step, step + 1, step - 1, step + 2, step + 3, step - 2, step - 3, step + 4, step + 5, step - 4, step - 5];
    const far = (cell: Cell): number => Math.min(...cell.steps.map((index) => order.indexOf(index)));
    waiting = context ? [...cells].filter(([name]) => !sprites.has(name)).sort((a, b) => far(a[1]) - far(b[1])).map(([name]) => name) : [];
  }

  /* ---------- size ---------- */

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height, plain);
    tagWidths = NAMES.map((name) => estimateTextWidth(name, frame.size, 400));
    looks = looksOf(frame);
    cells = cellsOf(frame, tagWidths);
    sprites.clear();
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    drawLabels();
    plan();
  }

  /* ---------- words ---------- */

  function write(layer: Layer, key: string, { text, color, weight = 400 }: LabelLine, { x, y, anchor }: Spot, opacity = 1): void {
    const node = layer.shape(`label-${key}`, 'text', {
      x,
      y,
      fill: color ?? SOFT,
      'font-size': frame.size,
      'font-weight': weight,
      'text-anchor': anchor,
      stroke: BLACK,
      'stroke-width': frame.narrow ? 5 : 7,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      opacity,
      'data-label': key,
    });
    if (node.textContent !== text) node.textContent = text;
  }

  /** Puts the words of one step into their places and returns the room they take. */
  function place(layer: Layer, specs: readonly LabelSpec[]): void {
    const field = new LabelField();
    const { width, height, narrow, size, row } = frame;
    field.reset(width, height, narrow ? 4 : 8);
    layer.begin();
    for (const { key, lines, spots, leader, opacity = 1 } of specs) {
      if (opacity <= 0.01) continue;
      if (!lines.length) {
        if (leader) join(layer, key, leader({ x0: 0, y0: 0, x1: 0, y1: 0 }), opacity);
        continue;
      }
      let best = spots[0];
      let least = Number.POSITIVE_INFINITY;
      spots.forEach((spot, order) => {
        const cost = field.cost(field.boxOf(lines, size, row, spot)) + order * 0.01;
        if (cost < least) {
          least = cost;
          best = spot;
        }
      });
      best = field.clamp(field.boxOf(lines, size, row, best), best);
      const box = field.boxOf(lines, size, row, best);
      field.block({ x0: box.x0 - 6, y0: box.y0 - 1, x1: box.x1 + 6, y1: box.y1 + 1 });
      if (leader) join(layer, key, leader(box), opacity);
      lines.forEach((entry, index) => write(layer, index ? `${key}-${index + 1}` : key, entry, { ...best, y: best.y + index * row }, opacity));
    }
    layer.end();
  }

  function join(layer: Layer, key: string, [from, to]: readonly [Pt, Pt], opacity: number): void {
    layer.shape(`line-${key}`, 'line', { x1: from[0], y1: from[1], x2: to[0], y2: to[1], stroke: SOFT, 'stroke-width': 1, opacity });
  }

  function drawLabels(): void {
    layers.forEach((layer, index) => {
      if (index !== NIGHT_STEP) place(layer, labelsOf(index, frame, looks[index], tagWidths));
    });
    labelled = -1;
    drawPieceLabels();
    /* the tangle leaves the words of its step free; a plate has none */
    const { width, height, narrow, size, row } = frame;
    const ring = mandalaOf(frame);
    const field = new LabelField();
    field.reset(width, height, narrow ? 4 : 8);
    const words = labelsOf(4, frame, looks[4], tagWidths).map(({ lines, spots }) => {
      const spot = field.clamp(field.boxOf(lines, size, row, spots[0]), spots[0]);
      return field.boxOf(lines, size, row, spot);
    });
    for (const { x, y, r } of seedsOf(frame)) words.push({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });
    const pad = narrow ? 5 : 11;
    const blocked = (x: number, y: number): boolean => {
      const px = x + ring.x;
      const py = y + ring.y;
      if (px < -20 || py < -20 || px > width + 20 || py > height + 20) return true;
      return !plain && words.some(({ x0, y0, x1, y1 }) => px > x0 - pad && px < x1 + pad && py > y0 - pad && py < y1 + pad);
    };
    threads = context ? tangle(ring.r, Math.hypot(width, height) * 0.52, narrow ? 104 : 176, narrow ? 72 : 100, blocked) : [];
  }

  function drawPieceLabels(): void {
    if (labelled === night) return;
    labelled = night;
    place(layers[NIGHT_STEP], pieceLabels(frame, looks[NIGHT_STEP], night));
  }

  /** Words that belong to a pan go up and down with it. */
  function followPans(): void {
    if (step !== 0 && step !== 5) return;
    const now = rigOf(frame, look, { story, seconds, night });
    const end = rigOf(frame, looks[step], { story: story.map(() => 99), seconds: 0, night });
    const left = now.left.y - end.left.y;
    const right = now.right.y - end.right.y;
    const head = step === 0 ? borderTop(now, puffOf(story[0])) - borderTop(end, 1) : 0;
    const ways: Record<string, number> = step === 0 ? { ego: left, self: right, inflation: head, border: head } : { name: left, experience: right, word: tagTop(now, story[5]) - tagTop(end, 99) };
    for (const node of layers[step].group.querySelectorAll('[data-label]')) {
      const key = (node.getAttribute('data-label') ?? '').replace(/-\d$/, '');
      const way = ways[key];
      if (way !== undefined) {
        const dx = step === 0 && key !== 'self' ? now.left.x - end.left.x : 0;
        const shift = `translate(${Math.round(dx * 10) / 10} ${Math.round(way * 10) / 10})`;
        node.setAttribute('transform', shift);
        if (step === 0 && node.previousElementSibling?.localName === 'rect') node.previousElementSibling.setAttribute('transform', shift);
      }
    }
  }

  function showLabels(): void {
    if (labelShare > 0) followPans();
    if (step === NIGHT_STEP || leaving?.step === NIGHT_STEP) drawPieceLabels();
    layers.forEach((layer, index) => layer.show(index === step ? labelShare : leaving?.step === index ? leaving.share : 0));
  }

  const nightWords = (): Words => (night < 0.42 ? DAY : night > 0.58 ? NIGHT : DUSK);

  function updateWords(): void {
    const words = step === NIGHT_STEP ? nightWords() : READOUTS[step];
    const key = words.join(' ');
    if (key !== told) {
      told = key;
      [lineName.textContent, lineText.textContent] = words;
    }
    root.dataset.step = String(step + 1);
    svg.setAttribute('aria-label', SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    light.hidden = step !== NIGHT_STEP;
    if (step !== NIGHT_STEP) return;
    light.setAttribute('aria-valuenow', String(Math.round((1 - night) * 100)));
    light.setAttribute('aria-valuetext', key);
    const angle = sunAngle(night);
    const body = hand.held?.body ?? (night > 0.5 ? 'moon' : 'sun');
    const [x, y] = skyAt(skyOf(frame), body === 'sun' ? angle : angle + Math.PI);
    light.style.transform = `translate(${Math.round(x * 10) / 10}px, ${Math.round(y * 10) / 10}px)`;
  }

  /* ---------- time ---------- */

  function paint(): void {
    if (context && brush) {
      context.setTransform(pixels, 0, 0, pixels, 0, 0);
      context.globalAlpha = 1;
      context.clearRect(0, 0, frame.width, frame.height);
      context.imageSmoothingQuality = 'high';
      const moment: Moment = { story, seconds, night };
      allowance = tween ? 3 : Number.POSITIVE_INFINITY;
      paintScene(brush, frame, look, moment, threads, tagWidths);
    }
    showLabels();
  }

  function advance(now: number, delta: number): void {
    seconds += delta;
    story[step] = Math.min(99, story[step] + delta);
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / TWEEN_MS);
      const { from, to } = tween;
      const part = ease(t);
      for (const key of Object.keys(to) as (keyof Look)[]) look[key] = lerp(from[key], to[key], part);
      labelShare = clamp((t - 0.7) / 0.3);
      if (leaving) leaving.share = leaving.from * clamp(1 - t / 0.2);
      if (t >= 1) {
        look = { ...to };
        tween = null;
        leaving = null;
        labelShare = 1;
      }
    } else if (labelShare < 1) labelShare = Math.min(1, labelShare + delta / 0.35);
    presence(look).forEach((share, index) => {
      if (index !== step && share < 0.001) story[index] = 0;
    });
    if (sunset !== null && !tween) {
      sunset += delta;
      const hour = smooth(DAY_PAUSE, DAY_PAUSE + SUNSET, sunset);
      if (hour !== night) {
        night = aim = hour;
        updateWords();
      }
      if (hour === 1) sunset = null;
    } else if (night !== aim) {
      /* the light follows a finger at once and goes its way alone in an even pace */
      const far = aim - night;
      night = hand.held && !falling ? (Math.abs(far) < 0.002 ? aim : night + far * Math.min(1, delta * 18)) : Math.abs(far) <= delta / NIGHTFALL ? aim : night + Math.sign(far) * (delta / NIGHTFALL);
      updateWords();
    }
  }

  const calm = (): boolean => !tween && sunset === null && !hand.held && night === aim && story[step] > TOLD;

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    /* after a pause the first picture follows at once */
    const gap = last ? (now - last) / 1000 : 0.034;
    /* at rest thirty pictures a second are enough */
    if (!calm() || gap >= 0.03) {
      last = now;
      advance(now, Math.min(0.05, gap));
      paint();
    }
    /* what the other steps need is made early, one drawing at a time and never during a change of step */
    frames += 1;
    if (waiting.length && !tween && !hand.held && frames % (calm() ? 2 : 4) === 0) spriteOf(waiting.shift() as string);
    const skyStill = step === NIGHT_STEP && !tween && sunset === null && night === aim && !hand.held;
    if (visible && !skyStill) request();
  }

  function request(): void {
    if (raf || disposed || reducedMotion || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  /** The finished state of the step, without the way there. */
  function rest(): void {
    tween = null;
    leaving = null;
    hand.drop();
    look = { ...looks[step] };
    labelShare = 1;
    night = aim;
    story.fill(0);
    story[step] = 99;
    if (reducedMotion) seconds = 0;
    updateWords();
  }

  function openSky(): void {
    sunset = null;
    if (step !== NIGHT_STEP) return;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') night = aim = 1;
    else if (!chosen) {
      night = aim = 0;
      sunset = 0;
    }
  }

  function goTo(index: number): void {
    const before = step;
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    openSky();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      rest();
      paint();
      return;
    }
    leaving = { step: before, from: labelShare, share: labelShare };
    labelShare = 0;
    if (presence(look)[step] < 0.05) story[step] = 0;
    aim = night;
    tween = { from: { ...look }, to: looks[step], start: -1 };
    plan();
    updateWords();
    request();
  }

  /* ---------- the light in the visitor's hand ---------- */

  function takeControl(event?: PointerEvent): void {
    if (step !== NIGHT_STEP || event?.button || hand.held) return;
    sunset = null;
    chosen = true;
  }

  function placeOf(event: PointerEvent): Pt {
    const box = picture.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  /** The hour that belongs to a place of sun or moon in the picture. */
  function hourOf(body: 'sun' | 'moon', x: number, y: number): number {
    const { cx, cy, rx, ry } = skyOf(frame);
    const side = body === 'sun' ? 1 : -1;
    const angle = Math.atan2((cy - y) / ry, Math.max(0.02, (side * (x - cx)) / rx));
    const high = sunAngle(0);
    const sun = clamp(angle, -high, high);
    return clamp(body === 'sun' ? (high - sun) / (2 * high) : (high + sun) / (2 * high));
  }

  function moveLight(hour: number): void {
    aim = clamp(hour);
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      night = aim;
      updateWords();
      paint();
    } else request();
  }

  type Grip = { body: 'sun' | 'moon'; dx: number; dy: number; x: number; y: number; moved: boolean };
  const hand = followPointer<Grip>(light, {
    press(event) {
      if (step !== NIGHT_STEP) return null;
      const [px, py] = placeOf(event);
      const body = night > 0.5 ? 'moon' : 'sun';
      const [x, y] = skyAt(skyOf(frame), body === 'sun' ? sunAngle(night) : sunAngle(night) + Math.PI);
      aim = night;
      falling = false;
      root.classList.add('is-pulling');
      request();
      return { body, dx: x - px, dy: y - py, x: px, y: py, moved: false };
    },
    move(event, grip) {
      const [px, py] = placeOf(event);
      if (!grip.moved && Math.hypot(px - grip.x, py - grip.y) < 5) return;
      grip.moved = true;
      const hour = hourOf(grip.body, px + grip.dx, py + grip.dy);
      /* once it is behind the horizon the other light rises by itself */
      falling = grip.body === 'sun' ? hour > 0.55 : hour < 0.45;
      moveLight(falling ? Math.round(hour) : hour);
    },
    release({ moved, body }, up) {
      root.classList.remove('is-pulling');
      if (!up) return;
      /* a tap sends the light on its way; let go near an end it goes there */
      if (!moved) moveLight(night > 0.5 ? 0 : 1);
      else if (aim < 0.2 || (body === 'moon' && aim < 0.48)) moveLight(0);
      else if (aim > 0.8 || (body === 'sun' && aim > 0.52)) moveLight(1);
      else moveLight(aim);
      updateWords();
    },
  });

  function onKey(event: KeyboardEvent): void {
    if (step !== NIGHT_STEP) return;
    const way = { ArrowDown: 0.125, ArrowLeft: 0.125, PageDown: 0.25, ArrowUp: -0.125, ArrowRight: -0.125, PageUp: -0.25, Home: 9, End: -9, Enter: aim > 0.5 ? -9 : 9, ' ': aim > 0.5 ? -9 : 9 }[event.key];
    if (way === undefined) return;
    event.preventDefault();
    takeControl();
    moveLight(clamp(aim + way));
  }

  root.addEventListener('pointerdown', takeControl, true);
  light.addEventListener('keydown', onKey);

  /* ---------- the page around it ---------- */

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

  /** The scales rest while the picture is out of sight. */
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
  openSky();
  rest();
  if (step === 0 && !reducedMotion && typeof requestAnimationFrame === 'function') {
    /* at the start the man is still of his natural size, and the masks are on their way */
    story[0] = 0;
    labelShare = 0;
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
        if (sunset !== null) openSky();
        rest();
        paint();
      } else request();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      waiting = [];
      tween = null;
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      root.removeEventListener('pointerdown', takeControl, true);
      hand.dispose();
      light.removeEventListener('keydown', onKey);
      canvas.width = 0;
      canvas.height = 0;
      for (const sprite of sprites.values()) sprite.canvas.width = 0;
      sprites.clear();
      root.remove();
    },
  };
};

export default scalesScene;

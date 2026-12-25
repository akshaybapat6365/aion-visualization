import './magnet.css';

import { BLACK, GOLD, INK, LABEL_FONT, Layer, SOFT, SVG_NS, ease, followPointer, holdTouch } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { Needles, bedOf, rows, scattered, within } from './field';
import type { Bed, Clear, Look, Pull } from './field';
import { belly, clamp, curve, even, lerp, moved, pathOf, scatter, smooth, swell } from './forms';
import type { Mark, Pt } from './forms';
import type { PlacedLabel } from './labels';
import { labelsOf } from './names';
import type { Found } from './names';
import { person, placeIn } from './people';
import type { Person } from './people';
import { EGO, GEM, STATES, STONE, beamOf, circlesOf, frameOf, partOf, ringOf, saltOf, stageOf, stateOfStep, stepOfState, truthsOf } from './stage';
import type { Frame, Rest, Stage } from './stage';
import { cog, cordLine, cut, facetMarks, horseshoe, ore, remora, salt, skiff } from './things';
import type { Hull, Magnet } from './things';

const STEP_COUNT = 6;
const MOVE_MS = 1150;
/** How long the first state of the first step stays before the pull changes sides. */
const FIRST_LOOK_MS = 3200;
const IDLE_GAP_MS = 32;
const DRAG_STEP = 3;

const STEP_SUMMARIES: readonly string[] = [
  'A cross section of the sea, filled with fine needles. The adept, an alchemist, stands in a small boat and lets a horseshoe magnet down on a cord. The needles now run from his magnet to the remora, a small fish deep in the sea. The ship that the fish once held sails free on the horizon.',
  'A pupil has come in a second boat and holds a magnet like that of the adept, for the magnet is a doctrine that can be taught. The needles run from both to the fish. It is the prima materia, the starting material, also called water, sea, chaos or dragon.',
  'Two rings overlap in the sea. In the left one, for what the adept makes or knows, hangs the magnet. In the right one, for what is hidden in nature, swims the fish. Salt lies where they overlap. Dotted gold lines from the adept’s head to the fish show projection: he sees his own unknown in it.',
  'The magnet hangs between the adept on the left and the fish on the right. Two bright gold rings mark the same hidden truth, one on his chest and one in the fish.',
  'The adept stands large in front with bowed head, the fish now inside him. His magnet points down at it. The small white circle in his chest is the ego: who he is. The gold outline of his whole figure is the self: what he is.',
  'The fish has become the philosophers’ stone. The adept holds it to his chest, and its facets run through his whole figure, the self. His robe ends in rough ore flecked with gold. The needles rest in one closed gold ring around both.',
];

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Needles',
    text: 'They follow the rule of iron filings. Each needle lies along the line of pull at its place, and the pull is strong close to the magnet and weak far away from it.',
  },
  {
    label: 'Fish',
    text: 'The fish has the shape of a living remora. The ridged disc on its head is the sucker with which it clings to larger fish and to hulls.',
  },
  {
    label: 'Magnet',
    text: 'The horseshoe is the modern sign for a magnet. The alchemists knew the lodestone, a magnetic rock.',
  },
];

/** Where the magnet is going in step 4, and which hidden point it has found there. */
interface Goal {
  x: number;
  y: number;
  turn: number;
  near: 'fish' | 'adept' | null;
}

/** One figure of the picture. It is drawn again only when its form has changed. */
class Figure {
  readonly group: SVGGElement;
  private readonly paths = new Map<string, SVGPathElement>();
  private keys = '';
  private form = '';
  private inner = 1;

  constructor(parent: SVGElement, name: string) {
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('data-figure', name);
    parent.appendChild(this.group);
  }

  draw(form: string, pen: number, make: () => readonly Mark[]): void {
    if (form === this.form) return;
    this.form = form;
    const marks = make();
    const keys = marks.map((mark) => mark.key).join(' ');
    if (keys !== this.keys) {
      this.keys = keys;
      this.group.replaceChildren();
      this.paths.clear();
      for (const mark of marks) {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('data-part', mark.key);
        if (mark.style === 'cover') path.setAttribute('fill', BLACK);
        else if (mark.style === 'edge' || mark.style === 'solid') path.setAttribute('fill', 'currentColor');
        else {
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke', 'currentColor');
          path.setAttribute('stroke-linecap', 'round');
          path.setAttribute('opacity', mark.style === 'hatch' ? '0.62' : mark.style === 'fine' ? '0.85' : '1');
        }
        if (mark.inner) path.setAttribute('data-inner', 'true');
        this.group.appendChild(path);
        this.paths.set(mark.key, path);
      }
      this.inner = 1;
    }
    for (const mark of marks) {
      const path = this.paths.get(mark.key);
      path?.setAttribute('d', mark.d);
      if (mark.style === 'hatch') path?.setAttribute('stroke-width', (0.62 * pen).toFixed(2));
      else if (mark.style === 'fine') path?.setAttribute('stroke-width', (0.8 * pen).toFixed(2));
      else if (mark.style === 'line') path?.setAttribute('stroke-width', (1.15 * pen).toFixed(2));
    }
  }

  /** How far the lines inside the form show, from 0 to 1. */
  shade(inner: number): void {
    const value = Math.round(inner * 50) / 50;
    if (value === this.inner) return;
    this.inner = value;
    for (const path of this.paths.values()) {
      if (path.hasAttribute('data-inner')) path.setAttribute('fill-opacity', String(value));
      if (path.hasAttribute('data-inner')) path.setAttribute('stroke-opacity', String(value));
    }
  }

  part(key: string): SVGPathElement | undefined {
    return this.paths.get(key);
  }

  place(x: number, y: number, show: number, color: string, turn = 0): void {
    if (show <= 0.01) {
      this.group.setAttribute('display', 'none');
      return;
    }
    this.group.removeAttribute('display');
    this.group.setAttribute('opacity', String(Math.round(show * 100) / 100));
    this.group.setAttribute('color', color);
    this.group.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${turn ? ` rotate(${turn.toFixed(2)})` : ''}`);
  }
}

/** Keeps the last result, so that a form is worked out again only when it changes. */
function kept<T>(): (form: string, make: () => T) => T {
  let last: { form: string; value: T } | null = null;
  return (form, make) => {
    if (!last || last.form !== form) last = { form, value: make() };
    return last.value;
  };
}

/** Mixes ivory with a gray for things that wait in the background. */
const tint = (light: number): string => {
  const part = clamp(light);
  const c = [lerp(122, 244, part), lerp(117, 240, part), lerp(108, 232, part)].map(Math.round);
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

/** Leave a break in a lead where it passes behind the closed ring. */
function acrossRing(from: Pt, to: Pt, ring: Rest): string {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const dx = (to[0] - from[0]) / length;
  const dy = (to[1] - from[1]) / length;
  const x = ring.x - from[0];
  const y = ring.y - from[1];
  const along = x * dx + y * dy;
  const across = x * dy - y * dx;
  const entry = along - Math.sqrt(Math.max(0, ring.radius ** 2 - across ** 2));
  if (entry < 0 || entry > length) return 'none';
  const gap = clamp(ring.radius * 0.017, 3.5, 5.5);
  return `${Math.max(0, entry - gap)} ${gap * 2} ${length} 0`;
}

const rayRadius = (f: Frame) => Math.max(f.unit * (f.narrow ? 0.083 : 0.092), 19);

/** The figure that the needles form around a lit point. It is the same for the fish and for the adept. */
export function rosette(radius: number, open: number, gap: number, pen: number): string {
  const rings = Math.max(2, Math.round((radius * 0.7) / gap));
  const inner = clamp(11 / radius, 0.32, 0.57);
  let d = '';
  for (let ring = 0; ring < rings; ring += 1) {
    const r = radius * lerp(inner, 0.93, ring / (rings - 1));
    const count = Math.max(8, Math.round((Math.PI * 2 * r) / (gap * 0.82)));
    for (let index = 0; index < count; index += 1) {
      const way = ((index + (ring % 2 ? 0.5 : 0)) / count) * Math.PI * 2;
      const lie = way + (1 - open) * (Math.PI / 2 + 0.5 * ring);
      const half = gap * (0.62 - 0.12 * (ring / rings)) * (0.85 + 0.3 * scatter(index * 5 + ring, 71));
      const x = Math.cos(way) * r;
      const y = Math.sin(way) * r;
      d += swell([[x - Math.cos(lie) * half, y - Math.sin(lie) * half], [x, y], [x + Math.cos(lie) * half, y + Math.sin(lie) * half]], (t) => (t === 0.5 ? 1.5 : 0.3) * pen);
    }
  }
  return d;
}

const createMagnetScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  const firstStep = clamp(options.initialStep ?? 0, 0, STEP_COUNT - 1);
  let state = firstStep === 0 && !reducedMotion ? 0 : stateOfStep(firstStep);
  let frame: Frame = frameOf(640, 420);
  let stage: Stage = stageOf(state, frame);
  let mixes: number[] = Array.from({ length: STATES }, (_, index) => (index === state ? 1 : 0));
  let move: { from: Stage; to: Stage; mixes: number[]; start: number } | null = null;
  let needles: Needles | null = null;
  let beds: Bed[] = [];
  let labels: PlacedLabel[][] = [];
  /** A plate has no names, so the needles need not make room for them. */
  const namesOf: typeof labelsOf = (...state) => (options.plate ? [] : labelsOf(...state));
  let found: Found = { fish: false, adept: false, held: false };
  let goal: Goal = { x: 0, y: 0, turn: 0, near: null };
  let gliding = false;
  let request = 0;
  let last = 0;
  let clock = 0;
  let changeAt = -1;
  let visible = true;
  let disposed = false;

  const adeptForms = kept<Person>();
  const pupilForms = kept<Person>();
  const hulls = kept<[Hull, Hull]>();
  const magnets = kept<[Magnet, Magnet]>();

  /* ---------- structure ---------- */

  const element = <T extends keyof HTMLElementTagNameMap>(tag: T, name: string, parent?: HTMLElement): HTMLElementTagNameMap[T] => {
    const node = document.createElement(tag);
    node.className = name;
    parent?.appendChild(node);
    return node;
  };
  const root = element('div', 'magnet');
  const chart = element('div', 'magnet__chart', root);
  const canvas = element('canvas', 'magnet__field', chart);
  canvas.setAttribute('aria-hidden', 'true');
  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas.getContext('2d');
  } catch {
    context = null;
  }
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'magnet__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  chart.appendChild(svg);

  const figure = (name: string): Figure => new Figure(svg, name);
  const figures = {
    ship: figure('ship'),
    boatBack: figure('boat-back'),
    twinBack: figure('second-boat-back'),
    body: figure('adept'),
    far: figure('adept-far-arm'),
    near: figure('adept-near-arm'),
    pupil: figure('pupil'),
    boat: figure('boat'),
    twinBoat: figure('second-boat'),
    surface: figure('surface'),
    circles: figure('rings'),
    gem: figure('facets'),
    ore: figure('ore'),
    fish: figure('fish'),
    ego: figure('ego'),
    arrows: figure('causes-and-goals'),
    thread: figure('thread'),
    twinCord: figure('second-cord'),
    cord: figure('cord'),
    twin: figure('second-magnet'),
    magnet: figure('magnet'),
    stone: figure('stone'),
    hands: figure('adept-hands'),
    pupilHand: figure('pupil-hand'),
    salt: figure('salt'),
    truthFish: figure('truth-in-the-fish'),
    truthAdept: figure('truth-in-the-adept'),
    top: figure('adept-head'),
    beam: figure('beam'),
    grab: figure('grab'),
  };
  const labelLayers = Array.from({ length: STATES }, (_, index) => new Layer(svg, `names-${index}`));
  /* The rims cover the tips of their leads, even as the boat rocks. */
  svg.insertBefore(labelLayers[4].group, figures.truthFish.group);
  const handle = document.createElementNS(SVG_NS, 'circle');
  handle.setAttribute('class', 'magnet__handle');
  handle.setAttribute('data-handle', 'magnet');
  handle.setAttribute('fill', 'rgba(212,175,55,0.001)');
  svg.appendChild(handle);

  const controls = element('div', 'magnet__controls', root);
  const readout = element('p', 'magnet__readout', controls);
  readout.setAttribute('aria-live', 'polite');
  const readoutTitle = element('strong', '', readout);
  readout.append(' ');
  const readoutText = element('span', '', readout);
  const row = element('div', 'magnet__row', controls);
  const pair = element('div', 'magnet__pair', row);
  pair.setAttribute('role', 'group');
  pair.setAttribute('aria-label', 'Who pulls');
  const button = (text: string, parent: HTMLElement): HTMLButtonElement => {
    const node = element('button', 'magnet__button', parent);
    node.type = 'button';
    node.textContent = text;
    return node;
  };
  const fishPulls = button('The fish pulls', pair);
  const adeptPulls = button('The adept pulls', pair);
  const again = button('Show the change again', row);
  const way = element('div', 'magnet__way', row);
  const sliderId = `magnet-control-${Math.random().toString(36).slice(2, 8)}`;
  const adeptEnd = element('label', 'magnet__end', way);
  adeptEnd.htmlFor = sliderId;
  adeptEnd.textContent = 'Adept';
  const slider = element('input', 'magnet__slider', way);
  slider.type = 'range';
  slider.id = sliderId;
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  slider.setAttribute('aria-label', 'Magnet, from the chest of the adept on the left to the fish on the right');
  const fishEnd = element('span', 'magnet__end', way);
  fishEnd.textContent = 'Fish';
  fishEnd.setAttribute('aria-hidden', 'true');
  host.appendChild(root);

  /* ---------- layout ---------- */

  function layout(): void {
    const width = chart.clientWidth || 640;
    const height = chart.clientHeight || 420;
    /* when only the size changes, the magnet stays where the visitor has put it */
    const held = state === 4 && found.held;
    const [shareX, shareY] = [goal.x / frame.width, goal.y / frame.height];
    frame = frameOf(width, height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    const ratio = options.pixelRatio ?? Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    stage = stageOf(state, frame);
    move = null;
    mixes = mixes.map((_, index) => (index === state ? 1 : 0));

    /* every bed holds the same needles: the open sea, the body of the adept, and the ring */
    const gap = clamp(frame.unit / 60, 6.4, 10.6);
    const open = scattered(-gap, frame.height * 0.43 + gap * 0.5, width + gap, height + gap, gap);
    const inner = stageOf(5, frame);
    const robe = moved(person(inner.ah, 1, 0, 1).shape[0], inner.ax, inner.ay);
    const cutOff = robe.map((p): Pt => [p[0], Math.min(p[1], height + gap)]);
    const area = inner.ah * 0.24 * (height - inner.ay + inner.ah * 0.86);
    const fine = Math.max(gap * 0.74, Math.sqrt(area / (open.length * 0.7) / 0.87));
    const body = within(scattered(0, 0, width, height + gap, fine), cutOff);
    const behind = within(scattered(-gap, inner.horizon + gap, width + gap, height + gap, gap), cutOff, false);
    const share = behind.length / Math.max(1, open.length - body.length);
    const rest = behind.filter((_, index) => scatter(index, 72) * share < 1);
    const ring = ringOf(frame);
    const seaBed = bedOf(open, open, 'columns', width / 2, 0);
    const bodyBed = bedOf([...body, ...rest].slice(0, open.length), open, 'columns', width / 2, 0);
    const ringBed = bedOf(rows(ring.x, ring.y, ring.radius, gap, width, height, open.length), open, 'angle', width / 2, height * 0.7);
    beds = [seaBed, seaBed, seaBed, seaBed, seaBed, bodyBed, ringBed];
    needles = new Needles(beds[state], gap);
    const truths = truthsOf(frame);
    if (held) {
      const [x, y] = goal.near ? truths[goal.near] : [shareX * width, shareY * height];
      goal = goalAt(x, y);
    } else {
      goal = { x: truths.rest[0], y: truths.rest[1], turn: stageOf(4, frame).mr, near: null };
      found = { fish: false, adept: false, held: false };
    }
    if (state === 4) {
      if (!held) syncSlider(goal.x, goal.y);
      settleHand();
    }
    labels = [];
    for (let index = 0; index < STATES; index += 1) labels.push(namesOf(index, frame, stageOf(index, frame), found));
    labels.forEach((_, index) => writeLabels(index));
    needles.settle(pullOf());
  }

  function writeLabels(index: number): void {
    const layer = labelLayers[index];
    layer.begin();
    for (const label of labels[index]) {
      if (label.lead) {
        const { from, to, color } = label.lead;
        const line = { x1: from[0], y1: from[1], x2: to[0], y2: to[1], 'stroke-dasharray': index === 6 ? acrossRing(from, to, ringOf(frame)) : 'none' };
        layer.shape(`lead-${label.key}`, 'line', { ...line, stroke: BLACK, 'stroke-width': index === 4 ? 2.75 : 4 });
        layer.shape(`line-${label.key}`, 'line', { ...line, stroke: color, 'stroke-width': 1 });
        if (index !== 4) layer.shape(`dot-${label.key}`, 'circle', { cx: to[0], cy: to[1], r: frame.narrow ? 1.8 : 2.4, fill: color });
      }
    }
    for (const label of labels[index]) {
      label.lines.forEach((line, row_) => {
        const node = layer.shape(`label-${label.key}-${row_}`, 'text', {
          x: label.spot.x,
          y: label.spot.y + row_ * label.lineHeight,
          fill: line.color ?? INK,
          'font-size': label.size,
          'font-weight': line.weight ?? 500,
          'text-anchor': label.spot.anchor,
          stroke: BLACK,
          'stroke-width': 4,
          'stroke-linejoin': 'round',
          'paint-order': 'stroke',
          'data-label': row_ ? `${label.key}-${row_ + 1}` : label.key,
        });
        if (node.textContent !== line.text) node.textContent = line.text;
      });
    }
    layer.end();
  }

  /* ---------- the pull ---------- */

  const magnetMouth = (): Pt => [stage.mx + Math.cos(stage.mr) * stage.ms * 0.5, stage.my + Math.sin(stage.mr) * stage.ms * 0.5];
  const pull: Pull = { unit: 1, links: [], poles: [], ring: { x: 0, y: 0, weight: 0 }, current: 0, time: 0 };

  function pullOf(): Pull {
    const s = stage;
    const mouth = magnetMouth();
    const turn = (s.fr * Math.PI) / 180;
    const heart: Pt = [s.fx, s.fy];
    const head: Pt = [s.fx - Math.cos(turn) * s.fl * 0.2, s.fy - Math.sin(turn) * s.fl * 0.2];
    pull.unit = frame.unit;
    pull.time = clock;
    pull.links = [];
    for (let index = 0; index < 5 && s.pullHull > 0.004; index += 1) {
      /* the far ends lie inside the hull, so that the needles are seen to run up to it */
      const share = lerp(-0.4, 0.38, index / 4);
      pull.links.push({ ax: head[0], ay: head[1] - s.fl * 0.05, bx: s.sx + share * s.sl, by: s.sy - s.sl * 0.03, weight: s.pullHull * 0.62 });
    }
    pull.links.push({ ax: mouth[0], ay: mouth[1], bx: head[0], by: head[1], weight: s.pullFish });
    pull.links.push({ ax: 2 * (frame.width / 2) - mouth[0], ay: mouth[1], bx: head[0], by: head[1], weight: s.pullTwin });
    pull.links.push({ ax: mouth[0], ay: mouth[1], bx: frame.width - mouth[0], by: mouth[1], weight: s.pullTeach });
    if (s.pullIn > 0.004) {
      for (const side of [-1, 1]) {
        const across = side * s.ms * 0.32;
        pull.links.push({
          ax: mouth[0] - Math.sin(s.mr) * across, ay: mouth[1] + Math.cos(s.mr) * across,
          bx: heart[0], by: heart[1], weight: s.pullIn / 2,
        });
      }
    }
    pull.poles = [
      { x: mouth[0], y: mouth[1], weight: s.pullHand },
      { x: heart[0], y: heart[1], weight: s.pullHand > 0.1 ? s.truthFish * 1.1 : 0 },
    ];
    const ring = ringOf(frame);
    pull.ring = { x: ring.x, y: ring.y, weight: s.pullRing };
    pull.current = s.current;
    return pull;
  }

  function lookOf(): (x: number, y: number, strength: number, out: Look) => void {
    const s = stage;
    const { height } = frame;
    const c = circlesOf(frame);
    const ring = ringOf(frame);
    const three = mixes[3];
    const five = mixes[5];
    const six = mixes[6];
    const open = clamp(1 - three - five - six);
    const ego = placeIn(s.ah, EGO[0], EGO[1]);
    const mouth = magnetMouth();
    const reach = Math.max(1, Math.hypot(s.fx - mouth[0], s.fy - mouth[1]));
    const dx = (s.fx - mouth[0]) / reach;
    const dy = (s.fy - mouth[1]) / reach;
    const egoSize = s.ah * 0.036;
    const beamFrom: Pt = [s.ax + s.ah * 0.02, s.ay - 0.94 * s.ah];
    const rays = rayRadius(frame);
    /* once a point is lit, the gold belongs to it and leaves the open sea */
    const pullGold = s.goldPull * (1 - 0.8 * Math.max(s.truthFish, s.truthAdept));
    const oval = (p: Pt, x: number, y: number): number => smooth(1.06, 0.92, Math.hypot((x - p[0]) / c.rx, (y - p[1]) / c.ry));
    return (x, y, strength, out) => {
      const held = smooth(1.1, 8.5, strength);
      let light = (0.29 + 0.71 * held) * (1 - 0.2 * smooth(height * 0.6, height, y) * (1 - held)) * open;
      let gold = pullGold * smooth(6.5, 13, strength) * open;
      if (three > 0.01) {
        const one = oval(c.left, x, y);
        const other = oval(c.right, x, y);
        const beam = beamShare(beamFrom, x, y) * s.beam;
        light += three * Math.max(0.13 + 0.33 * (one + other) + 0.22 * one * other, beam * 0.8);
        gold += three * Math.max(one * other * 0.55, beam * 0.85);
      }
      if (five > 0.01) {
        const far = Math.hypot(x - s.ax - ego[0], y - s.ay - ego[1]) / egoSize;
        const along = ((x - mouth[0]) * dx + (y - mouth[1]) * dy) / reach;
        const across = Math.abs((x - mouth[0]) * dy - (y - mouth[1]) * dx) / s.ms;
        const width = lerp(0.46, 0.19, clamp(along));
        const stream = smooth(-0.19, 0.05, along) * smooth(1.2, 0.95, along) * smooth(width + 0.22, width * 0.65, across);
        const quiet = Math.abs(x - s.ax) < s.ah * 0.19 ? 0.4 * smooth(1.22, 2.1, far) : 0.2;
        light += five * lerp(quiet, 1.18, stream);
        gold += five * smooth(0.14, 0.68, stream);
      }
      if (six > 0.01) {
        const off = Math.abs(Math.hypot(x - ring.x, y - ring.y) - ring.radius);
        const close = smooth(5, 2, off);
        light += six * lerp(0.16, 1.25, close);
        gold += six * close;
      }
      if (s.rays > 0.01 && s.truthFish > 0.01) {
        /* the needles right around the lit point are drawn with it; the next ones stay dark, so that it stands free */
        light *= 1 - s.truthFish * s.rays * smooth(2, 1.08, Math.hypot(x - s.fx, y - s.fy) / rays);
      }
      out.light = light * (1 - 0.29 * s.sleep);
      out.gold = gold;
    };
  }

  /** Whether a place lies in the beam that runs from the head of the adept to the fish. */
  function beamShare(from: Pt, x: number, y: number): number {
    if (x <= from[0]) return 0;
    const t = (x - from[0]) / (stage.fx - from[0]);
    if (t > 1.45) return 0;
    const [up, low] = beamOf(stage);
    const side = (end: Pt): number => (end[0] - from[0]) * (y - from[1]) - (end[1] - from[1]) * (x - from[0]);
    return side(up) > 0 && side(low) < 0 && y < stage.fy + stage.fl * 0.12 ? 1 : 0;
  }

  /* ---------- drawing ---------- */

  const figurePen = (): number => frame.pen * lerp(1, 1.42, smooth(frame.unit * 0.5, frame.unit * 1.4, stage.ah));
  const adeptForm = (): string => `${stage.ah.toFixed(1)}|${stage.turn.toFixed(3)}|${stage.hold.toFixed(3)}|${stage.shoulders.toFixed(3)}|${figurePen().toFixed(2)}`;
  const adeptNow = (): Person => adeptForms(adeptForm(), () => person(stage.ah, stage.turn, stage.hold, figurePen(), false, stage.shoulders));

  function drawField(): void {
    if (!context || !needles) return;
    const { width, height, unit } = frame;
    const s = stage;
    const pen = context;
    const clears: Clear[] = [];
    labels.forEach((list, index) => {
      const weight = nameShare(index);
      if (weight < 0.02) return;
      for (const label of list) clears.push({ x0: label.box.x0 - 4, y0: label.box.y0 - 3, x1: label.box.x1 + 4, y1: label.box.y1 + 3, weight });
    });
    pen.fillStyle = BLACK;
    pen.fillRect(0, 0, width, height);
    pen.lineCap = 'round';
    /* the ruled sky */
    const skyGap = clamp(unit / 74, 4.2, 7.4);
    if (s.far > 0.01) {
      let index = 0;
      for (let y = skyGap * 0.7; y < s.horizon - skyGap * 0.4; y += skyGap, index += 1) {
        const depth = y / s.horizon;
        pen.strokeStyle = `rgba(244,240,232,${((0.17 - 0.1 * depth) * s.far).toFixed(3)})`;
        pen.lineWidth = 0.7;
        pen.beginPath();
        pen.moveTo(0, y);
        pen.lineTo(width, y);
        pen.stroke();
      }
      /* the open water, closer and thinner with distance */
      const foot = Math.min(s.sea, height + 20);
      const lines = Math.max(7, Math.round((foot - s.horizon) / (unit * 0.0135)));
      for (let line = 0; line <= lines; line += 1) {
        const t = line / lines;
        const y0 = s.horizon + (foot - s.horizon) * Math.pow(t, 1.75);
        const near = 0.25 + 0.75 * t;
        pen.strokeStyle = `rgba(244,240,232,${((line === 0 ? 0.75 : 0.26 + 0.34 * t) * s.far * (mixes[5] > 0 ? 1 - 0.45 * mixes[5] : 1)).toFixed(3)})`;
        pen.lineWidth = line === 0 ? 1 : 0.55 + 0.55 * t;
        pen.beginPath();
        const long = unit * (0.12 + 0.34 * near);
        let x = line === 0 ? 0 : -long * scatter(line, 73) + ((clock * unit * 0.012 * near * (line % 2 ? 1 : -1)) % long);
        let piece = 0;
        while (x < width) {
          const end = line === 0 ? width : x + long * (0.35 + 0.75 * scatter(line * 37 + piece, 74));
          const swing = unit * 0.0052 * t;
          for (let px = x, first = true; px <= end; px += 9, first = false) {
            const y = y0 + (line === 0 ? 0 : Math.sin(px * (0.045 - 0.022 * t) + line * 1.9 + clock * (0.7 + 0.2 * near)) * swing);
            if (first) pen.moveTo(px, y);
            else pen.lineTo(px, y);
          }
          x = end + (line === 0 ? 1 : long * (0.12 + 0.3 * scatter(line * 41 + piece, 75)));
          piece += 1;
        }
        pen.stroke();
      }
    }
    /* the lines of the water stop at the names, as on an engraved map */
    pen.fillStyle = BLACK;
    for (const clear of clears) {
      if (clear.y0 > s.sea || clear.y1 < s.horizon) continue;
      pen.globalAlpha = clear.weight;
      pen.fillRect(clear.x0 - 2, clear.y0, clear.x1 - clear.x0 + 4, clear.y1 - clear.y0);
    }
    pen.globalAlpha = 1;
    /* below the surface, and inside the open robe, the needles have the dark to themselves */
    if (s.front > 0.01 && s.sea < height) {
      pen.fillStyle = BLACK;
      pen.fillRect(0, s.sea, width, height - s.sea + 1);
    }
    if (s.open > 0.01) {
      const robe = adeptNow().shape[0];
      pen.fillStyle = BLACK;
      pen.beginPath();
      robe.forEach((p, index) => (index ? pen.lineTo(s.ax + p[0], s.ay + p[1]) : pen.moveTo(s.ax + p[0], s.ay + p[1])));
      pen.fill();
    }
    needles.draw(pen, lookOf(), clears, frame.narrow ? 0.92 : 1.12);
  }

  /** Names come last, when the things they name have arrived. */
  const nameShare = (index: number): number => (index === state ? smooth(0.62, 1, mixes[index]) : smooth(0.72, 1, mixes[index]));

  function drawFigures(): void {
    const s = stage;
    const { width, unit, pen } = frame;
    const g = figures;
    const calm = reducedMotion ? 0 : 1;
    const bob = Math.sin(clock * 0.9) * unit * 0.0028 * calm;
    const tilt = Math.sin(clock * 0.7 + 1) * 0.55 * calm;
    const n = (value: number, places = 1): string => value.toFixed(places);

    /* ship */
    if (s.ship > 0.01) g.ship.draw(`${n(s.sl, 0)}|${n(pen, 2)}`, pen, () => cog(s.sl, pen * lerp(0.72, 1.12, s.shipNear)));
    g.ship.place(s.sx, s.sy + bob * s.shipNear * 1.6, s.ship, tint(lerp(0.62, 1, s.shipNear)), tilt * 0.5 * s.shipNear);

    /* adept, pupil and their boats */
    const boatPen = pen * lerp(0.8, 1, smooth(unit * 0.1, unit * 0.45, s.bl));
    const boatForm = `${n(s.bl)}|${n(boatPen, 2)}`;
    const [ownHull, otherHull] = hulls(boatForm, () => [skiff(s.bl, boatPen), skiff(s.bl, boatPen, true)]);
    if (s.boat > 0.01) {
      g.boatBack.draw(boatForm, boatPen, () => ownHull.back);
      g.boat.draw(boatForm, boatPen, () => ownHull.front);
    }
    /* the adept stands in his boat; when he grows he steps out in front of it */
    const before = s.turn > 0.01 ? g.body.group : g.twinBoat.group;
    if (g.boat.group.nextSibling !== before) svg.insertBefore(g.boat.group, before);
    const boatTone = tint(1 - 0.45 * mixes[5]);
    g.boatBack.place(s.bx, s.by + bob, s.boat, boatTone, tilt);
    g.boat.place(s.bx, s.by + bob, s.boat, boatTone, tilt);
    if (s.pupil > 0.01 || s.px < width + unit * 0.3) {
      g.twinBack.draw(boatForm, boatPen, () => otherHull.back);
      g.twinBoat.draw(boatForm, boatPen, () => otherHull.front);
    }
    const twinTilt = Math.sin(clock * 0.75 + 2.4) * 0.55 * calm;
    const twinBob = Math.sin(clock * 0.85 + 1.7) * unit * 0.0028 * calm;
    g.twinBack.place(s.px, s.by + twinBob, s.pupil, INK, twinTilt);
    g.twinBoat.place(s.px, s.by + twinBob, s.pupil, INK, twinTilt);

    const inBoat = 1 - s.turn;
    const sway = tilt * inBoat;
    const adept = adeptNow();
    const form = adeptForm();
    const bodyPen = figurePen();
    /* he turns with his boat, around the middle of its waterline */
    const swing = (p: Pt): Pt => moved([[p[0] - s.bx, p[1] - s.by]], s.bx, s.by + bob * inBoat, sway)[0];
    const feet = inBoat > 0.01 ? swing([s.ax, s.ay]) : ([s.ax, s.ay] as Pt);
    g.body.draw(form, bodyPen, () => adept.body);
    g.top.draw(form, bodyPen, () => adept.top);
    g.far.draw(form, bodyPen, () => adept.far);
    g.near.draw(form, bodyPen, () => adept.near);
    g.hands.draw(form, bodyPen, () => adept.hands);
    const quiet = 1 - 0.82 * s.truthAdept * s.rays;
    const bodyShade = clamp(quiet * (1 - 0.94 * s.open) * (1 - s.facets));
    g.body.shade(bodyShade);
    g.near.shade(clamp(lerp(1, quiet, 0.6) * (1 - s.facets)));
    g.far.shade(1 - s.facets);
    g.body.part('robe')?.setAttribute('fill-opacity', n(1 - s.open, 2));
    /* in step 5 the whole outline is what the step is about */
    const outline = s.open > 0.5 ? GOLD : 'currentColor';
    for (const [part, key] of [[g.body, 'robe-edge'], [g.near, 'near-edge'], [g.far, 'far-edge'], [g.top, 'cap-edge']] as const) part.part(key)?.setAttribute('fill', outline);
    for (const part of [g.body, g.far, g.near, g.top, g.hands]) part.place(feet[0], feet[1], s.adept, INK, sway);

    const pupilSize = s.ah * 0.9;
    const pupilX = s.px - (s.ax - s.bx);
    const pupilForm = `${n(pupilSize)}|${n(pen, 2)}`;
    const learner = pupilForms(pupilForm, () => person(pupilSize, 0, 0, pen, true));
    if (s.pupil > 0.01) {
      g.pupil.draw(pupilForm, pen, () => [...learner.body, ...learner.top, ...learner.near]);
      g.pupilHand.draw(pupilForm, pen, () => learner.hands);
    }
    const standing = moved([[pupilX - s.px, s.ay - s.by]], s.px, s.by + twinBob, twinTilt)[0];
    g.pupil.place(standing[0], standing[1], s.pupil, INK, twinTilt);
    g.pupilHand.place(standing[0], standing[1], s.pupil, INK, twinTilt);

    /* the surface of the water runs in front of the hulls */
    if (s.front > 0.01) {
      const wave: Pt[] = [];
      const under: Pt[] = [];
      const parts = Math.round(width / 13);
      for (let part = 0; part <= parts; part += 1) {
        const x = (part / parts) * width;
        const y = Math.sin(x * (7.2 / unit) + clock * 0.9) * unit * 0.0034 + Math.sin(x * (17 / unit) - clock * 1.2) * unit * 0.0018;
        wave.push([x, y]);
        under.push([x, y * 0.7 + unit * 0.0115]);
      }
      g.surface.draw(`${n(clock, 2)}|${width}|${n(unit, 0)}`, pen, () => [
        { key: 'wave', d: swell(wave, (t) => pen * (1.15 + 0.7 * Math.sin(t * 19 + clock * 0.5))), style: 'edge' },
        { key: 'under', d: swell(under, (t) => pen * Math.max(0.15, 0.55 + 0.6 * Math.sin(t * 31 - clock * 0.4))), style: 'edge' },
      ]);
    }
    g.surface.place(0, s.sea, s.front, INK);

    /* step 3: two rings, the salt between them, the beam */
    const c = circlesOf(frame);
    if (s.circles > 0.01) {
      const oval = (p: Pt): string => swell(Array.from({ length: 73 }, (_, index): Pt => [p[0] + Math.cos((index / 72) * Math.PI * 2) * c.rx, p[1] + Math.sin((index / 72) * Math.PI * 2) * c.ry]), (t) => pen * (0.9 + 0.5 * Math.sin(t * Math.PI * 2 + 2.6)));
      g.circles.draw(`${width}|${frame.height}`, pen, () => [{ key: 'left', d: oval(c.left), style: 'edge' }, { key: 'right', d: oval(c.right), style: 'edge' }]);
      const saltSize = saltOf(frame).size;
      g.salt.draw(`${n(saltSize)}`, pen, () => [{ key: 'room', d: pathOf(curve([[saltSize * 0.72, 0], [0, saltSize * 0.62], [-saltSize * 0.72, 0], [0, -saltSize * 0.62]], 8, true), true), style: 'cover' }, ...salt(saltSize, pen)]);
    }
    g.circles.place(0, 0, s.circles, SOFT);
    g.salt.place(width / 2, saltOf(frame).y + (1 - s.salt) * unit * 0.05, s.salt, GOLD);
    if (s.beam > 0.01) {
      const head: Pt = [feet[0] + adept.head[0], feet[1] + adept.head[1]];
      const [up, low] = beamOf(s);
      const dots: Pt[][] = [up, [lerp(up[0], low[0], 0.5), lerp(up[1], low[1], 0.5)] as Pt, low].map((end) => [head, [lerp(head[0], end[0], s.beam), lerp(head[1], end[1], s.beam)]]);
      g.beam.draw(`${n(s.beam, 2)}|${n(head[0], 1)}|${n(head[1], 1)}|${n(s.fx)}`, pen, () => [{ key: 'rays', d: dots.map((line) => pathOf(line)).join(''), style: 'line' }]);
      const rays = g.beam.part('rays');
      rays?.setAttribute('stroke-dasharray', frame.narrow ? '0.1 4.4' : '0.1 6');
      rays?.setAttribute('stroke-width', frame.narrow ? '1.6' : '2.2');
    }
    g.beam.place(0, 0, s.beam > 0.01 ? 1 : 0, GOLD);

    /* fish */
    if (s.fish > 0.01) {
      const bend = s.fb + Math.sin(clock * 1.1) * 0.09 * calm;
      g.fish.draw(`${n(s.fl)}|${n(bend, 2)}|${n(pen, 2)}`, pen, () => remora(s.fl, bend, pen * lerp(0.85, 1.12, s.fishLight)).marks);
      g.fish.shade(1 - 0.8 * s.truthFish * s.rays);
    }
    g.fish.place(s.fx, s.fy, s.fish, tint(s.fishLight), s.fr);

    /* step 5: the small lit circle, the causes and the goals */
    if (s.ego > 0.01) {
      const r = s.ah * 0.036;
      g.ego.draw(n(r), pen, () => {
        const round: Pt[] = Array.from({ length: 49 }, (_, index): Pt => [Math.cos((index / 48) * Math.PI * 2) * r, Math.sin((index / 48) * Math.PI * 2) * r]);
        return [
          { key: 'room', d: pathOf(round, true), style: 'cover' },
          { key: 'light', d: pathOf(round.map((p): Pt => [p[0] * 0.46, p[1] * 0.46]), true), style: 'solid' },
          {
            key: 'rays',
            d: Array.from({ length: 24 }, (_, index) => {
              const angle = (index / 24) * Math.PI * 2;
              const out = index % 2 ? 0.8 : 0.92;
              return swell([[Math.cos(angle) * r * 0.56, Math.sin(angle) * r * 0.56], [Math.cos(angle) * r * out, Math.sin(angle) * r * out]], (t) => pen * (1.7 - 1.2 * t));
            }).join(''),
            style: 'edge',
          },
          { key: 'round', d: swell(round.map((p): Pt => [p[0] * 1.08, p[1] * 1.08]), () => 1.2 * pen), style: 'edge' },
        ];
      });
      const arrow = (line: Pt[]): string => {
        const run = even(curve(line.map((p) => placeIn(s.ah, p[0], p[1])), 8), 22);
        const [tip, before] = [run[22], run[19]];
        const angle = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
        const wing = Math.max(7, s.ah * 0.018);
        const barb = (turn: number): Pt => [tip[0] - Math.cos(angle + turn) * wing, tip[1] - Math.sin(angle + turn) * wing];
        return swell(run, belly(0.5 * pen, 2.4 * pen, 0.8)) + swell([barb(0.48), tip], () => 1.9 * pen) + swell([barb(-0.48), tip], () => 1.9 * pen);
      };
      const rising = (side: number) => arrow([[side * 0.088, 0.41], [side * 0.111, 0.49], [side * 0.109, 0.555], [side * 0.086, 0.607]]);
      g.arrows.draw(n(s.ah), pen, () => [
        { key: 'causes', d: rising(-1), style: 'edge' },
        { key: 'goals', d: rising(1), style: 'edge' },
      ]);
    }
    const ego = placeIn(s.ah, EGO[0], EGO[1]);
    g.ego.place(s.ax + ego[0], s.ay + ego[1], s.ego, INK);
    g.arrows.place(s.ax, s.ay, s.arrows, SOFT);

    /* magnet and cord */
    const magnetPen = pen * lerp(1, 1.2, s.turn);
    const shoeForm = `${n(s.ms)}|${n(s.mr, 2)}|${n(s.stone, 2)}`;
    const [magnetForm, twinForm] = magnets(shoeForm, () => [horseshoe(s.ms, s.mr, magnetPen, s.stone), horseshoe(s.ms, Math.PI - s.mr, magnetPen)]);
    if (s.magnet > 0.01) {
      g.magnet.draw(shoeForm, magnetPen, () => magnetForm.marks);
      if (s.twin > 0.01) g.twin.draw(shoeForm, magnetPen, () => twinForm.marks);
    }
    const drift = Math.sin(clock * 0.8 + 0.6) * unit * 0.002 * calm;
    g.magnet.place(s.mx, s.my + (state < 4 ? drift : 0), s.magnet, s.stone > 0.5 ? SOFT : GOLD);
    const twinX = width - s.mx;
    g.twin.place(twinX, s.my - drift, s.twin, GOLD);
    const hand: Pt = [feet[0] + adept.hand[0], feet[1] + adept.hand[1]];
    const cordMarks = (line: Pt[]): Mark[] => [
      { key: 'cord-room', d: swell(line, () => 4.5 * pen), style: 'cover' },
      { key: 'cord', d: swell(line, () => 1.7 * pen), style: 'edge' },
      { key: 'twist', d: pathOf(line), style: 'line' },
    ];
    const twist = (figure_: Figure): void => {
      const path = figure_.part('twist');
      path?.setAttribute('stroke', BLACK);
      path?.setAttribute('stroke-width', '0.7');
      path?.setAttribute('stroke-dasharray', '1.2 2.6');
      path?.setAttribute('stroke-linecap', 'butt');
    };
    if (s.cord > 0.01) {
      const end: Pt = [s.mx + magnetForm.eye[0], s.my + magnetForm.eye[1] + (state < 4 ? drift : 0)];
      g.cord.draw(`${n(hand[0])}|${n(hand[1])}|${n(end[0])}|${n(end[1])}`, pen, () => cordMarks(cordLine(hand, end, unit)));
      twist(g.cord);
    }
    g.cord.place(0, 0, s.cord, INK);
    if (s.twin > 0.01) {
      const from: Pt = [standing[0] + learner.hand[0], standing[1] + learner.hand[1]];
      const { eye } = twinForm;
      const end: Pt = [twinX + eye[0], s.my - drift + eye[1]];
      g.twinCord.draw(`${n(from[0])}|${n(from[1])}|${n(end[0])}|${n(end[1])}`, pen, () => cordMarks(cordLine(from, end, unit)));
      twist(g.twinCord);
    }
    g.twinCord.place(0, 0, s.twin, INK);

    /* step 6: the stone in its setting, and its facets through the whole person */
    const stoneAt = placeIn(s.ah, STONE[0], STONE[1]);
    if (s.stone > 0.01) {
      const size = s.ah * 0.106 * s.stone;
      g.stone.draw(`${n(size)}|${n(s.stone, 2)}`, pen, () => {
        const form = cut(size, size * 1.22, 0, 0, (1 - s.stone) * 1.2);
        return [{ key: 'room', d: pathOf(form.rim, true), style: 'cover' }, ...facetMarks(form, pen * 1.18, clamp(size / 14, 1.9, 3.2))];
      });
    }
    g.stone.place(s.ax + stoneAt[0], s.ay + stoneAt[1], s.stone, GOLD);
    if (s.facets > 0.01) {
      const grown = lerp(0.16, 1, s.facets);
      g.gem.draw(`${n(s.ah)}|${n(s.facets, 2)}`, pen, () => {
        const form = cut(s.ah * GEM.rx * grown, s.ah * GEM.ry * grown, 0, lerp(stoneAt[1], -s.ah * GEM.up, s.facets));
        const figureShape = [adept.shape[0], adept.shape[4], adept.shape[6]].filter(Boolean);
        const marks = facetMarks(form, pen * 0.92, clamp(s.ah / 150, 2.1, 3.7), figureShape);
        const seams: Pt[][] = [
          [[-0.089, 0.186], [-0.058, 0.416]], [[0.002, 0.278], [-0.058, 0.416]],
          [[0.002, 0.278], [0.066, 0.416]], [[0.077, 0.204], [0.066, 0.416]],
        ];
        marks.push({ key: 'polished-edges', d: seams.map((line) => swell(line.map(([x, up]) => placeIn(s.ah, x, up)), () => pen * 1.25)).join(''), style: 'edge' });
        /* Stop the long cuts of the robe just outside the setting. */
        const side: Pt[] = [[0.095, -0.148], [0.171, -0.11], [0.172, 0.043], [0.12, 0.167]];
        const room: Pt[] = [[0, -0.16], ...side, [0, 0.218], ...side.reverse().map(([x, y]): Pt => [-x, y])];
        const edge = curve(room.map(([x, y]): Pt => [x * s.ah, stoneAt[1] + y * s.ah]), 8, true);
        marks.push({ key: 'setting-room', d: pathOf(edge, true), style: 'cover' });
        return marks;
      });
      g.gem.part('facet-tones')?.setAttribute('stroke', INK);
      g.ore.draw(`${n(s.ah)}|${n(pen, 2)}`, pen, () => ore(s.ah, pen));
      g.ore.part('grains')?.setAttribute('fill', GOLD);
    }
    g.gem.place(s.ax, s.ay, s.facets, GOLD);
    g.ore.place(s.ax, s.ay, s.facets, SOFT);

    /* step 4: the hidden truth in both places, and what joins them */
    const truths = truthsOf(frame);
    const rays = rayRadius(frame);
    const lit = (open: number, spread: number): Mark[] => {
      const r = Math.max(unit * 0.0085, 3.2);
      const round = (size: number): Pt[] => Array.from({ length: 25 }, (_, index): Pt => [Math.cos((index / 24) * Math.PI * 2) * size, Math.sin((index / 24) * Math.PI * 2) * size]);
      return [
        { key: 'room', d: pathOf(round(r * 2.1), true), style: 'cover' },
        { key: 'rays', d: spread > 0.02 && open > 0.02 ? rosette(rays * lerp(0.5, 1, open) * spread, open, clamp(unit / 62, 5.4, 10), pen * open) : '', style: 'solid' },
        { key: 'ring', d: swell(round(r * lerp(1.35 + 0.14 * s.sleep, 1.75, open)), () => (1.35 + 1.3 * s.sleep) * pen), style: 'edge' },
        { key: 'point', d: open > 0.02 ? pathOf(round(r * open), true) : '', style: 'solid' },
      ];
    };
    const heart: Pt = [s.fx, s.fy];
    const truthForm = `${n(s.rays, 2)}|${n(s.sleep, 2)}|${n(unit)}|${n(rays)}`;
    g.truthFish.draw(`${n(s.truthFish, 2)}|${truthForm}`, pen, () => lit(s.truthFish, s.rays));
    g.truthAdept.draw(`${n(s.truthAdept, 2)}|${truthForm}`, pen, () => lit(s.truthAdept, s.rays));
    for (const truth of [g.truthFish, g.truthAdept]) truth.part('ring')?.setAttribute('fill', s.sleep > 0.5 ? '#ffda61' : GOLD);
    g.truthFish.place(heart[0], heart[1], Math.max(s.sleep, s.truthFish) * (s.stone > 0.5 ? 0 : 1), GOLD);
    const chest = swing(truths.adept);
    g.truthAdept.place(chest[0], chest[1], Math.max(s.sleep, s.truthAdept) * inBoat, GOLD);
    if (s.sleep > 0.01) {
      const middle: Pt = [lerp(s.mx, (heart[0] + chest[0]) / 2, s.thread), lerp(s.my, (heart[1] + chest[1]) / 2, s.thread)];
      const line = curve([heart, middle, chest], 14);
      g.thread.draw(`${n(middle[0])}|${n(middle[1])}|${n(s.thread, 2)}|${n(chest[1])}`, pen, () => [
        { key: 'dots', d: pathOf(line), style: 'line' },
        { key: 'thread', d: s.thread > 0.02 ? swell(line.slice(0, Math.max(2, Math.round(line.length * s.thread))), () => 2 * pen) : '', style: 'edge' },
      ]);
      g.thread.part('dots')?.setAttribute('stroke-dasharray', '0.1 5.5');
      g.thread.part('dots')?.setAttribute('stroke-width', frame.narrow ? '1.4' : '1.8');
      const holding = s.sleep * (found.held ? 0 : 1);
      g.grab.draw(`${n(s.ms)}`, pen, () => {
        const r = s.ms * 0.94;
        const marks: string[] = [];
        for (let side = 0; side < 4; side += 1) {
          const angle = (side * Math.PI) / 2;
          const at = (out: number, off: number): Pt => [Math.cos(angle) * out - Math.sin(angle) * off, Math.sin(angle) * out + Math.cos(angle) * off];
          const wing = Math.max(5, s.ms * 0.12);
          marks.push(pathOf([at(r - wing, -wing), at(r, 0), at(r - wing, wing)]));
        }
        return [{ key: 'arrows', d: marks.join(''), style: 'line' }];
      });
      g.grab.part('arrows')?.setAttribute('stroke-width', '2.2');
      g.grab.place(s.mx, s.my, holding, INK);
    } else {
      g.grab.place(0, 0, 0, INK);
    }
    g.thread.place(0, 0, s.sleep, GOLD);

    labelLayers.forEach((layer, index) => layer.show(nameShare(index)));
    handle.setAttribute('cx', n(s.mx));
    handle.setAttribute('cy', n(s.my));
    handle.setAttribute('r', String(Math.round(Math.max(30, s.ms * 0.8))));
    handle.setAttribute('data-off', state === 4 ? 'false' : 'true');
  }

  function render(): void {
    drawField();
    drawFigures();
  }

  /* ---------- words under the picture ---------- */

  function say(): void {
    let title = '';
    let text = '';
    if (state === 0) [title, text] = ['The fish pulls.', 'The small fish holds the ship, and the needles run from it to the hull.'];
    else if (state === 1) [title, text] = ['The adept pulls.', 'The sides have changed: his magnet now draws the fish.'];
    else if (state === 2) [title, text] = ['A magnet to pass on.', 'The pupil has one now, and the adept still has his.'];
    else if (state === 3) [title, text] = ['Two groups.', 'The salt belongs to both. The adept sees his own unknown in the fish.'];
    else if (state === 5) {
      title = 'The pull turns inward.';
      const circle = 'The small white circle is his conscious “I.”';
      text = frame.width < 360 ? circle : `The sea and the fish are now in him. ${circle}`;
    } else if (state === 6) [title, text] = ['At rest.', 'The fish has become a cut stone, and its facets run through him and beyond him.'];
    else if (goal.near && found.fish && found.adept) [title, text] = ['One and the same.', 'Fish and adept carry the same gold point. Like frees like.'];
    else if (goal.near === 'fish') [title, text] = ['In the fish', 'a gold point lights up: the hidden truth in matter. Now try the adept.'];
    else if (goal.near === 'adept') [title, text] = ['In the adept', 'a gold point lights up: the hidden truth in a person. Now try the fish.'];
    else if (found.fish && found.adept) [title, text] = ['One and the same.', 'Both points stay lit, and the needles around them match.'];
    else if (found.held) [title, text] = ['The needles follow.', "Bring the magnet to the fish, and then to the adept’s chest."];
    else [title, text] = ['Take the magnet.', "Bring it to the fish, and then to the adept’s chest."];
    if (readoutTitle.textContent !== title) readoutTitle.textContent = title;
    if (readoutText.textContent !== text) readoutText.textContent = text;
    const where = goal.near === 'fish' ? 'at the fish' : goal.near === 'adept' ? 'at the chest of the adept' : 'between the fish and the adept';
    slider.setAttribute('aria-valuetext', `${where}. ${title} ${text}`);
  }

  function syncControls(): void {
    const step = stepOfState(state);
    pair.hidden = step !== 0;
    fishPulls.setAttribute('aria-pressed', state === 0 ? 'true' : 'false');
    adeptPulls.setAttribute('aria-pressed', state === 1 ? 'true' : 'false');
    way.hidden = state !== 4;
    again.hidden = reducedMotion || step === 0 || state === 4;
    svg.setAttribute('aria-label', state === 0 ? 'A cross section of the sea, filled with fine needles. A small fish, the remora, clings to the hull of a great ship with full sails and holds it still. The needles run from the fish to the hull.' : STEP_SUMMARIES[step]);
    root.setAttribute('data-step', String(step + 1));
    root.setAttribute('data-state', String(state));
    say();
  }

  /* ---------- the magnet in the hand of the visitor ---------- */

  function syncSlider(x: number, y: number): void {
    const { fish, adept } = truthsOf(frame);
    const dx = fish[0] - adept[0];
    const dy = fish[1] - adept[1];
    const share = clamp(((x - adept[0]) * dx + (y - adept[1]) * dy) / (dx * dx + dy * dy));
    slider.value = String(goal.near === 'adept' ? 0 : goal.near === 'fish' ? 100 : Math.round(share * 100));
  }

  /** Where the magnet goes for a place it is brought to. Close to a hidden point it closes on the point by itself. */
  function goalAt(x: number, y: number): Goal {
    const { fish, adept, reach } = truthsOf(frame);
    const away = Math.atan2(adept[1] - fish[1], adept[0] - fish[0]);
    const size = stageOf(4, frame).ms;
    const pad = size * 0.55;
    const toFish = Math.hypot(x - fish[0], y - fish[1]);
    const toAdept = Math.hypot(x - adept[0], y - adept[1]);
    const near = toFish < reach ? 'fish' : toAdept < reach ? 'adept' : null;
    if (near) {
      const point = near === 'fish' ? fish : adept;
      const side = near === 'fish' ? away : away + Math.PI;
      return { x: point[0] + Math.cos(side) * size * 0.98, y: point[1] + Math.sin(side) * size * 0.98, turn: side + Math.PI, near };
    }
    const px = clamp(x, pad, frame.width - pad);
    const py = clamp(y, pad, frame.height - pad);
    const pullX = (fish[0] - px) / Math.pow(toFish, 3) + (adept[0] - px) / Math.pow(toAdept, 3);
    const pullY = (fish[1] - py) / Math.pow(toFish, 3) + (adept[1] - py) / Math.pow(toAdept, 3);
    return { x: px, y: py, turn: Math.atan2(pullY, pullX), near: null };
  }

  /** Brings the magnet to a place and lights what it finds there. */
  function guide(x: number, y: number, fromSlider = false): void {
    goal = goalAt(x, y);
    const { near } = goal;
    const before = JSON.stringify(found);
    found = { fish: found.fish || near === 'fish', adept: found.adept || near === 'adept', held: true };
    if (before !== JSON.stringify(found)) {
      labels[4] = namesOf(4, frame, stageOf(4, frame), found);
      writeLabels(4);
    }
    if (!fromSlider) syncSlider(x, y);
    say();
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      settleHand();
      needles?.settle(pullOf());
      render();
    } else ask();
  }

  const turned = (from: number, to: number): number => {
    let turn = (to - from) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    return turn;
  };

  function settleHand(): void {
    stage.mx = goal.x;
    stage.my = goal.y;
    stage.mr = goal.turn;
    stage.truthFish = found.fish ? 1 : 0;
    stage.truthAdept = found.adept ? 1 : 0;
    stage.thread = found.fish && found.adept ? 1 : 0;
    stage.fb = bendTo();
  }

  /** The fish bends toward the magnet. */
  const bendTo = (): number => clamp((stage.fy - goal.y) / frame.unit, -0.4, 0.8) * 0.75 * clamp(1.2 - Math.abs(goal.x - stage.fx) / frame.unit, 0.2, 1);

  /** Follows the hand for a moment of `dt` seconds and says whether anything still moves. */
  function followHand(dt: number): boolean {
    const s = stage;
    const quick = 1 - Math.exp(-dt * 24);
    const slow = 1 - Math.exp(-dt * 7);
    const rest = Math.abs(goal.x - s.mx) + Math.abs(goal.y - s.my);
    s.mx += (goal.x - s.mx) * quick;
    s.my += (goal.y - s.my) * quick;
    s.mr += turned(s.mr, goal.turn) * (1 - Math.exp(-dt * 13));
    const toward = (now: number, want: number): number => now + (want - now) * slow;
    s.truthFish = toward(s.truthFish, found.fish ? 1 : 0);
    s.truthAdept = toward(s.truthAdept, found.adept ? 1 : 0);
    s.thread = toward(s.thread, found.fish && found.adept && s.truthFish > 0.7 && s.truthAdept > 0.7 ? 1 : 0);
    s.fb = toward(s.fb, bendTo());
    return rest > 0.3 || Math.abs(s.truthFish - (found.fish ? 1 : 0)) > 0.01 || Math.abs(s.truthAdept - (found.adept ? 1 : 0)) > 0.01;
  }

  /* ---------- time ---------- */

  function ask(): void {
    if (request || disposed || typeof requestAnimationFrame !== 'function') return;
    request = requestAnimationFrame(onFrame);
  }

  function onFrame(now: number): void {
    request = 0;
    if (disposed || reducedMotion) return;
    if (!visible && !move) {
      last = 0;
      return;
    }
    const passed = last ? now - last : 16;
    if (!move && !hand.held?.offset && !gliding && passed < IDLE_GAP_MS && last) {
      ask();
      return;
    }
    last = now;
    const dt = Math.min(0.06, passed / 1000);
    if (!reducedMotion) clock += dt;
    if (move) {
      if (move.start < 0) move.start = now;
      const t = clamp((now - move.start) / MOVE_MS);
      for (const key of Object.keys(move.to) as (keyof Stage)[]) {
        const [from, to] = partOf(key, move.from, move.to);
        stage[key] = lerp(move.from[key], move.to[key], ease(clamp((t - from) / (to - from))));
      }
      mixes = mixes.map((_, index) => (index === state ? lerp(move?.mixes[index] ?? 0, 1, ease(t)) : (move?.mixes[index] ?? 0) * (1 - ease(clamp(t / 0.7)))));
      needles?.travel(t);
      if (t >= 1) {
        move = null;
        if (changeAt === 0) changeAt = now + FIRST_LOOK_MS;
      }
    } else {
      gliding = state === 4 && followHand(dt);
    }
    needles?.turn(pullOf(), dt);
    render();
    if (state === 0 && !move) {
      if (changeAt === 0) changeAt = now + FIRST_LOOK_MS;
      else if (changeAt > 0 && now >= changeAt) {
        changeAt = -1;
        goTo(1, true);
        return;
      }
    }
    ask();
  }

  /** Show a state: on the way from the present one, or at once. */
  function goTo(next: number, animate: boolean): void {
    const changed = next !== state;
    state = next;
    hand.drop();
    if (state !== 0) changeAt = -1;
    if (state === 4 && changed) {
      const { rest } = truthsOf(frame);
      found = { fish: false, adept: false, held: false };
      goal = { x: rest[0], y: rest[1], turn: stageOf(4, frame).mr, near: null };
      syncSlider(rest[0], rest[1]);
      labels[4] = namesOf(4, frame, stageOf(4, frame), found);
      writeLabels(4);
    }
    const target = stageOf(state, frame);
    target.mr = stage.mr + turned(stage.mr, target.mr);
    syncControls();
    if (animate && !reducedMotion && typeof requestAnimationFrame === 'function') {
      move = { from: { ...stage }, to: target, mixes: [...mixes], start: -1 };
      needles?.move(beds[state]);
      ask();
      return;
    }
    move = null;
    stage = target;
    mixes = mixes.map((_, index) => (index === state ? 1 : 0));
    if (state === 4) settleHand();
    needles?.move(beds[state]);
    needles?.travel(1);
    needles?.settle(pullOf());
    render();
    if (!reducedMotion) ask();
  }

  /* ---------- events ---------- */

  function place(event: PointerEvent): Pt {
    const box = svg.getBoundingClientRect();
    return [((event.clientX - box.left) / (box.width || frame.width)) * frame.width, ((event.clientY - box.top) / (box.height || frame.height)) * frame.height];
  }

  const hand = followPointer(svg, {
    press(event) {
      if (state !== 4) return null;
      const [x, y] = place(event);
      if (!(event.target instanceof Element) || event.target.getAttribute('data-handle') !== 'magnet') return { x, y, offset: null };
      /* Keep the point under the finger even if the magnet is still arriving. */
      const offset: Pt = goal.near ? [0, 0] : [stage.mx - x, stage.my - y];
      if (move) finishMove();
      root.classList.add('is-dragging');
      event.preventDefault();
      if (!goal.near) guide(x + offset[0], y + offset[1]);
      return { x, y, offset };
    },
    move(event, grip) {
      if (!grip.offset) return;
      const [x, y] = place(event);
      if (Math.hypot(x - grip.x, y - grip.y) < DRAG_STEP && goal.near) return;
      guide(x + grip.offset[0], y + grip.offset[1]);
    },
    release(grip, up) {
      root.classList.remove('is-dragging');
      if (grip.offset || !up) return;
      /* a tap anywhere in the picture calls the magnet to that place */
      const [x, y] = place(up);
      if (Math.hypot(x - grip.x, y - grip.y) < 9) {
        if (move) finishMove();
        guide(x, y);
      }
    },
  });

  function finishMove(): void {
    if (!move) return;
    stage = move.to;
    move = null;
    mixes = mixes.map((_, index) => (index === state ? 1 : 0));
    needles?.travel(1);
  }

  function onSlider(): void {
    if (state !== 4) return;
    if (move) finishMove();
    const { fish, adept } = truthsOf(frame);
    const share = Number(slider.value) / 100;
    guide(lerp(adept[0], fish[0], share), lerp(adept[1], fish[1], share), true);
  }

  function onSliderKey(event: KeyboardEvent): void {
    const by = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 5 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -5 : 0;
    if (!by) return;
    event.preventDefault();
    slider.value = String(clamp(Number(slider.value) + by, 0, 100));
    onSlider();
  }

  function onFishPulls(): void {
    changeAt = -1;
    goTo(0, true);
  }

  function onAdeptPulls(): void {
    goTo(1, true);
  }

  /** Goes back to the state before this step and shows the way here once more. */
  function onAgain(): void {
    if (reducedMotion || state < 2) return;
    const here = state;
    goTo(here - 1, false);
    goTo(here, true);
  }

  slider.addEventListener('input', onSlider);
  slider.addEventListener('keydown', onSliderKey);
  fishPulls.addEventListener('click', onFishPulls);
  adeptPulls.addEventListener('click', onAdeptPulls);
  again.addEventListener('click', onAgain);
  const releaseTouch = holdTouch(svg, '.magnet__handle');

  function onResize(): void {
    if (disposed) return;
    const width = chart.clientWidth || 640;
    const height = chart.clientHeight || 420;
    if (width === frame.width && height === frame.height) return;
    layout();
    if (state === 5) say();
    render();
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize);
    observer.observe(chart);
  } else {
    window.addEventListener('resize', onResize);
  }
  /* out of sight, the water stands still */
  let watcher: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    watcher = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1]?.isIntersecting ?? true;
      if (visible && !reducedMotion) ask();
    });
    watcher.observe(chart);
  }

  layout();
  syncControls();
  render();
  if (!reducedMotion) {
    if (state === 0) changeAt = 0;
    ask();
  }

  return {
    setStep(index: number): void {
      const step = clamp(index, 0, STEP_COUNT - 1);
      if (disposed || step === stepOfState(state)) return;
      goTo(stateOfStep(step), true);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      if (flag) goTo(state === 0 ? 1 : state, false);
      else {
        syncControls();
        ask();
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (request && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(request);
      request = 0;
      move = null;
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', onResize);
      watcher?.disconnect();
      slider.removeEventListener('input', onSlider);
      slider.removeEventListener('keydown', onSliderKey);
      fishPulls.removeEventListener('click', onFishPulls);
      adeptPulls.removeEventListener('click', onAdeptPulls);
      again.removeEventListener('click', onAgain);
      releaseTouch();
      hand.dispose();
      root.remove();
    },
  };
};

export default createMagnetScene;

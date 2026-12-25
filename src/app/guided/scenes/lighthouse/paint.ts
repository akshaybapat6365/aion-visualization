/* Puts the picture together, from the far sky to what stands in front. */

import type { Box } from '../../sceneKit';
import {
  BOAT, BREACH, BREAKS, CHOICE, DRIVEN, FACE, FAR_LIGHTS, FIELD, GULL, HEART, HORIZON, ISLES, LEAN, LEDGES, VEIN, WATCHER,
  chestAt, deepOf, keeperAt, leapLine, mainSpan, onScreen, swimAt, wholeLine,
} from './compose';
import type { Frame, Look } from './compose';
import { TAU, clamp, curve, lerp, palette, resample, smooth } from './engrave';
import type { Pt } from './engrave';
import { dots, drawChoice, drawEdge, drawLight, drawNight, drawTie } from './light';
import { FOOT, edgesOf, spanAt } from './mountain';
import { drawDeep, drawFloor, drawSurface, drawThreshold } from './sea';
import type { Lit } from './sea';
import type { Sheet } from './sheets';
import type { Tackle } from './tackle';
import type { Edition } from './stock';
import { COAST, LINER } from './stock';
import { PANE, TUBE_ANGLE } from './things';
import { CRANE, DRUM, KEEPER, LAMP, PLATEAU } from './tower';

const GRAY = palette(1);
const IVORY = palette(2);
const GOLD = palette(3);
const BLACK = '#000000';

export interface View {
  ctx: CanvasRenderingContext2D;
  frame: Frame;
  look: Look;
  /** Seconds since the start, for what moves by itself. */
  seconds: number;
  /** Seconds that each step has been told so far. */
  story: readonly number[];
  tackle: Tackle;
  /** How far the lamp has opened its field, and how far the mountain has come out of the dark. */
  opening: number;
  risen: number;
  /** Room of the words of this step. */
  words: readonly Box[];
  parts: ReadonlyMap<string, readonly Edition[]>;
  sheet: (name: string) => Sheet | null;
}

interface Laying {
  alpha?: number;
  /** Size compared with the scale of the scene. */
  size?: number;
  turn?: number;
  flip?: boolean;
  /** Without black below it the drawing is faded over instead of laid over. */
  open?: boolean;
  /** Strength by depth, for a drawing that comes out of the dark from above. */
  veil?: (depth: number) => number;
}

/** The state of the storm: where the light points, how far the tower leans, how far the forces have come. */
export function stormOf(story: number, share: number): { aim: number; lean: number; force: number; wave: number; struck: number } {
  const after = Math.max(0, story - 1.75);
  const struck = after > 0 ? 1 - Math.exp(-3 * after) * Math.cos(6.5 * after) : 0;
  return {
    aim: lerp(lerp(-1.15, CHOICE, smooth(0, 0.85, story)), DRIVEN, struck),
    lean: LEAN * struck * share,
    force: smooth(0.85, 1.9, story),
    wave: smooth(0.6, 1.85, story),
    struck,
  };
}

const VEIN_AT = resample(VEIN, 120);
const RIM = Array.from({ length: Math.ceil((FOOT + 6) / 6) + 1 }, (_, index) => index * 6);
const ISLE_RIMS = ISLES.map(({ peak }) => edgesOf(peak));
const WHOLE = wholeLine();

const BEAT = 1.15;
/** Places of the pulses along the vessel, from the heart (0) to the foot of the tower (1). */
export function pulsesOf(seconds: number, still: boolean): { at: number; strong: number }[] {
  if (still) return [{ at: 0.09, strong: 1 }, { at: 0.265, strong: 0.83 }, { at: 0.44, strong: 0.63 }, { at: 0.605, strong: 0.48 }, { at: 0.855, strong: 0.46 }];
  const list: { at: number; strong: number }[] = [];
  const phase = seconds / BEAT;
  const newest = Math.floor(phase);
  for (let index = newest; index >= newest - 5; index -= 1) {
    const at = (phase - index) / 5;
    const stop = [0.56, 0.72, 0.49, 0.65, 1.06][(index + 5) % 5];
    const strong = smooth(0, 0.055, at) * (1 - 0.68 * at) * smooth(stop, stop - 0.24, at);
    if (strong > 0.02 && at <= 1.02) list.push({ at, strong });
  }
  return list;
}

export function paintScene(view: View): void {
  const { ctx, frame, look, seconds, story, tackle, parts } = view;
  const { width, height, narrow, boost, crew } = frame;
  const { s } = look;
  const still = seconds === 0;
  const deep = deepOf(frame);
  const big = lerp(frame.chest, frame.prize, look.bases);
  const S = (point: Pt): Pt => onScreen(look, point);
  const cut = look.y;

  /* ---------- laying drawings ---------- */

  const put = (edition: Edition, [x, y]: Pt, alpha: number, { size = 1, turn = 0, flip = false, veil }: Laying): void => {
    if (alpha <= 0.01) return;
    const sheet = view.sheet(edition.name);
    if (!sheet) return;
    const scale = (s * size) / sheet.k;
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    ctx.scale(flip ? -scale : scale, scale);
    if (!veil) {
      ctx.globalAlpha *= Math.min(1, alpha);
      ctx.drawImage(sheet.canvas, sheet.x, sheet.y, sheet.width, sheet.height);
    } else {
      const base = ctx.globalAlpha;
      const bands = 12;
      const rows = sheet.canvas.height;
      for (let band = 0; band < bands; band += 1) {
        const from = Math.round((rows * band) / bands);
        const to = Math.round((rows * (band + 1)) / bands);
        const at = sheet.y + ((from + to) / 2 / rows) * sheet.height;
        const strong = alpha * clamp(veil(at / sheet.k));
        if (strong <= 0.01) continue;
        ctx.globalAlpha = base * Math.min(1, strong);
        ctx.drawImage(sheet.canvas, 0, from, sheet.canvas.width, to - from, sheet.x, sheet.y + (from / rows) * sheet.height, sheet.width, ((to - from) / rows) * sheet.height);
      }
    }
    ctx.restore();
  };

  /** Lays a drawing at a place of the world, in the edition that fits its size; between two sizes one passes into the other. */
  const lay = (part: string, at: Pt, options: Laying = {}): void => {
    const { alpha = 1, size = 1, open = false } = options;
    const editions = parts.get(part);
    if (!editions?.length || alpha <= 0.01) return;
    const want = s * size;
    let low = editions[0];
    let high = editions[editions.length - 1];
    for (const edition of editions) if (edition.k <= want * 1.001) low = edition;
    for (let index = editions.length - 1; index >= 0; index -= 1) if (editions[index].k >= want * 0.999) high = editions[index];
    if (low.k > want) low = high;
    const place = S(at);
    const share = low === high ? 1 : smooth(0.15, 0.85, Math.log(want / low.k) / Math.log(high.k / low.k));
    if (share < 1) put(low, place, open ? alpha * (1 - share) : alpha, options);
    if (share > 0) put(high, place, alpha * share, options);
  };

  const clipped = (x: number, y: number, w: number, h: number, draw: () => void): void => {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    draw();
    ctx.restore();
  };
  const aboveWater = (draw: () => void): void => clipped(-50, -200, width + 100, cut + 200, draw);
  const underWater = (draw: () => void): void => clipped(-50, cut, width + 100, height - cut + 200, draw);

  const trace = (points: readonly Pt[], from = 0, to = 1): void => {
    const last = points.length - 1;
    const first = Math.floor(from * last);
    const end = Math.ceil(to * last);
    ctx.beginPath();
    for (let index = first; index <= end; index += 1) {
      if (index === first) ctx.moveTo(...points[index]);
      else ctx.lineTo(...points[index]);
    }
  };

  /* ---------- the state of things ---------- */

  const storm = stormOf(story[4], look.storm);
  const field = FIELD * look.field * view.opening;
  const pivot: Pt = [0, PLATEAU];
  const leaning = ([x, y]: Pt): Pt => {
    const cos = Math.cos(storm.lean);
    const sin = Math.sin(storm.lean);
    return [pivot[0] + (x - pivot[0]) * cos - (y - pivot[1]) * sin, pivot[1] + (x - pivot[0]) * sin + (y - pivot[1]) * cos];
  };
  const lamp = leaning(LAMP);
  const lights: Lit[] = [{ x: 0, r: field }];
  const lit = ISLES.map((_, index) => look.others * smooth(0.45 + index * 0.4, 1.15 + index * 0.4, story[5]));
  ISLES.forEach(({ x }, index) => {
    if (lit[index] > 0.02) lights.push({ x, r: 128 * lit[index] });
  });

  ctx.save();
  if (tackle.tight > 0.02 && look.bases > 0.5) {
    const pull = tackle.tight * (narrow ? 1.5 : 2.1);
    ctx.translate(pull * Math.sin(seconds * 41), pull * 0.7 * Math.sin(seconds * 53 + 1));
  }

  /* ---------- the night, the world outside, the light ---------- */

  drawNight(ctx, frame, look, field, view.words);

  if (look.world > 0.01) {
    const come = look.world * smooth(0.25, 1.3, story[1]);
    lay('coast-far', [330, HORIZON], { alpha: come, size: COAST, flip: true });
    lay('coast', [-330, HORIZON], { alpha: come, size: COAST });
  }

  if (look.others > 0.01) {
    FAR_LIGHTS.forEach(([x, y, size], index) => {
      const on = look.others * smooth(0.9 + index * 0.12, 1.3 + index * 0.12, story[5]);
      const [px, py] = S([x, y - 4 * size]);
      const long = (narrow ? 5.5 : 9) * size;
      ctx.strokeStyle = IVORY.line;
      ctx.lineWidth = 0.7;
      ctx.globalAlpha = on * 0.8;
      ctx.beginPath();
      for (let ray = 0; ray <= 8; ray += 1) {
        const angle = Math.PI * (1 + ray / 8);
        ctx.moveTo(px + Math.cos(angle) * 2.4, py + Math.sin(angle) * 2.4);
        ctx.lineTo(px + Math.cos(angle) * long, py + Math.sin(angle) * long);
      }
      ctx.stroke();
      ctx.globalAlpha = on;
      ctx.fillStyle = GOLD.line;
      ctx.beginPath();
      ctx.arc(px, py, 1.25 * Math.max(0.8, size), 0, TAU);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  drawLight(ctx, look, field, { aim: storm.aim, focus: look.storm, lamp });
  ISLES.forEach(({ x, size }, index) => {
    if (lit[index] > 0.02) drawLight(ctx, { ...look, x: look.x + x * s }, 128 * lit[index], { aim: 0, focus: 0, lamp: [0, LAMP[1] * size] });
  });
  drawSurface(ctx, frame, look, seconds, lights);
  if (look.world > 0.01) lay('liner', [narrow ? 300 : 306, -13], { alpha: look.world * smooth(0.45, 1.4, story[1]), size: LINER * (narrow ? 1.2 : 1), flip: true });
  drawEdge(ctx, look, narrow, story[1] + (look.widen < 0.5 ? 9 : 0), seconds);

  /* what is in the light, and the lines that tie it to the lamp */
  const ties = smooth(0.9, 1.7, story[0] + (look.edge + look.whole > 0.02 ? 9 : 0)) * view.opening;
  const drift = still ? 0 : 1.5 * Math.sin(seconds * 0.8);
  const gull: Pt = [GULL[0], lerp(GULL[1], -116, look.widen) + drift];
  const tieGull = (alpha: number): void => {
    const beak: Pt = [gull[0] - 12.4 * boost, gull[1] - 0.6 * boost];
    drawTie(ctx, S([lamp[0] + 4, lamp[1]]), S(beak), ties, alpha, narrow ? 1.2 : 1.5, S([21, -128]));
  };
  if (look.friends > 0.01) {
    const rock = still ? 0 : 0.012 * Math.sin(seconds * 0.7);
    tieGull(look.widen);
    drawTie(ctx, S([lamp[0] - 5, lamp[1] + 1]), S([BOAT[0] + boost, BOAT[1] - 33 * boost]), ties, look.friends, narrow ? 1.2 : 1.5);
    lay('sail', [BOAT[0], BOAT[1] + drift * 0.3], { alpha: look.friends * view.opening, size: boost, turn: rock });
  }

  /* ---------- under water ---------- */

  drawDeep(ctx, frame, look, seconds);
  drawFloor(ctx, frame, look);

  const rim = (edges: (y: number) => Pt, x: number, to: number): void => {
    ctx.beginPath();
    RIM.forEach((y, index) => {
      if (y > to) return;
      const [px, py] = S([x + edges(y)[0], y]);
      if (index) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    for (let index = RIM.length - 1; index >= 0; index -= 1) {
      const y = RIM[index];
      if (y > to) continue;
      ctx.lineTo(...S([x + edges(y)[1], y]));
    }
    ctx.closePath();
    ctx.fill();
  };

  const house = (at: Pt, alpha: number, size: number, flip: boolean, main: boolean): void => {
    lay('islet', at, { alpha, size, flip });
    ctx.save();
    if (main && storm.lean) {
      const [px, py] = S(pivot);
      ctx.translate(px, py);
      ctx.rotate(storm.lean);
      ctx.translate(-px, -py);
    }
    const way = flip ? -1 : 1;
    if (main) {
      lay('crane-folded', at, { alpha: alpha * look.friends });
      lay('crane', at, { alpha: alpha * (1 - look.friends) });
    }
    lay('tower', at, { alpha, size, flip });
    lay('flame', at, { alpha: alpha * (main ? smooth(0, 0.12, view.opening) : 1), size, flip });
    const foot: Pt = [at[0] + way * (KEEPER[0] + 1.3 * look.friends) * size, at[1] + KEEPER[1] * size];
    const winds = main ? look.bases : 0;
    const steers = main ? look.storm : 0;
    const man = keeperAt(s);
    lay('keeper-watch', foot, { alpha: alpha * (1 - winds) * (1 - steers), size: size * man, flip });
    if (main) {
      lay('keeper-wind', foot, { alpha: alpha * winds, size: man });
      const holds = smooth(0.25, 0.7, storm.struck);
      lay('keeper-steer', foot, { alpha: alpha * steers * (1 - holds), size: man });
      lay('keeper-hold', foot, { alpha: alpha * steers * holds, size: man });
    }
    lay('rail', at, { alpha, size, flip });
    ctx.restore();
  };

  ctx.fillStyle = BLACK;
  ISLES.forEach(({ x, size, flip }, index) => {
    if (look.others <= 0.01) return;
    rim((y) => spanAt(ISLE_RIMS[index], y), x, FOOT);
    lay(`isle-${index}`, [x, 0], { alpha: look.others, open: true });
    house([x, 0], look.others, size, flip, false);
  });

  /** The mountain comes out of the dark from above; its first yards are seen already. */
  const front = lerp(98, 620, view.risen);
  const veil = view.risen < 1 ? (depth: number): number => smooth(front, front - 150, depth) : undefined;
  const mountain = Math.max(look.rest, look.legs, look.bright);
  ctx.fillStyle = BLACK;
  rim(mainSpan, 0, FOOT);
  if (look.glimpse > 0.01) {
    const dusk = (depth: number): number => 0.9 * smooth(98, 4, depth) ** 1.15;
    for (const part of ['rest', 'legs']) lay(part, [0, 0], { alpha: look.glimpse * smooth(0.1, 0.8, view.opening), open: true, veil: dusk });
  }
  if (mountain > 0.01) {
    lay('rest', [0, 0], { alpha: look.rest, open: true, veil });
    lay('legs', [0, 0], { alpha: look.legs, open: true, veil });
    lay('bright', [0, 0], { alpha: look.bright, open: true });
    /* the face in the flank shows itself only to the eye in the boat */
    lay('face', [0, 0], { alpha: look.whole * smooth(1.7, 2.4, story[3]) });
  }

  /* ---------- the two bases ---------- */

  if (look.bases > 0.01) {
    lay('cleft', [0, 0], { alpha: look.bases });
    /* the vessel widens where a pulse passes */
    const pulses = pulsesOf(seconds, still);
    const half = Math.max(2.25, 3.3 * s);
    const swellOf = (u: number): number => pulses.reduce((most, { at, strong }) => Math.max(most, strong * Math.exp(-(((u - at) / 0.045) ** 2))), 0);
    const points = VEIN_AT.map(S);
    const walls: [Pt[], Pt[]] = [[], []];
    points.forEach(([x, y], index) => {
      const [ax, ay] = points[Math.max(0, index - 1)];
      const [bx, by] = points[Math.min(points.length - 1, index + 1)];
      const span = Math.hypot(bx - ax, by - ay) || 1;
      const wide = half + swellOf(index / (points.length - 1)) * half * 0.8;
      walls[0].push([x - ((by - ay) / span) * wide, y + ((bx - ax) / span) * wide]);
      walls[1].push([x + ((by - ay) / span) * wide, y - ((bx - ax) / span) * wide]);
    });
    ctx.globalAlpha = look.bases;
    ctx.fillStyle = BLACK;
    ctx.beginPath();
    [...walls[0], ...[...walls[1]].reverse()].forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const surface = VEIN_AT.findIndex(([, y]) => y <= 0) / (VEIN_AT.length - 1);
    for (const wall of walls) {
      ctx.strokeStyle = GRAY.line;
      ctx.lineWidth = narrow ? 0.9 : 1.1;
      trace(wall, 0, surface);
      ctx.stroke();
      ctx.strokeStyle = IVORY.line;
      trace(wall, surface, 1);
      ctx.stroke();
    }
    /* a pulse is a small wave: a few arcs, one behind the other, that run upward */
    const reach = points.length - 1;
    for (const { at, strong } of pulses) {
      ctx.strokeStyle = GOLD.line;
      ctx.lineWidth = narrow ? 1.6 : 2.1;
      const arcs = at > 0.76 ? 1 : at > 0.52 ? 2 : 3;
      for (let arc = 0; arc < arcs; arc += 1) {
        const index = Math.round((at + ((arcs - 1) / 2 - arc) * (narrow ? 0.03 : 0.024)) * reach);
        if (index < 1 || index >= reach) continue;
        const [ax, ay] = walls[0][index];
        const [bx, by] = walls[1][index];
        const [mx, my] = points[Math.min(reach, index + (narrow ? 4 : 3))];
        ctx.globalAlpha = look.bases * strong * (1 - arc * 0.17);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx, my, bx, by);
        if (arcs === 1) {
          ctx.save();
          ctx.globalAlpha = look.bases;
          ctx.lineWidth += 2;
          ctx.strokeStyle = BLACK;
          ctx.stroke();
          ctx.restore();
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const beat = still ? 1 : 1 + 0.045 * Math.max(0, Math.sin((seconds / BEAT) * TAU));
    lay('heart', HEART, { alpha: look.bases, size: boost * beat });

    lay('ledge-2', LEDGES[1], { alpha: look.bases });
    lay('cave', LEDGES[2], { alpha: look.bases, size: narrow ? 1.2 : 1 });
  }
  if (look.ledge > 0.01) lay('ledge-1', LEDGES[0], { alpha: look.ledge * smooth(0.2, 0.9, view.opening) });

  /* ---------- the rock with the tower ---------- */

  const pulled = look.bases > 0.01;
  const up = pulled ? tackle.chest : 0;
  const chest = chestAt(up);
  if (up < 0.8 && look.ledge > 0.01) underWater(() => lay('chest', chest, { alpha: look.ledge * smooth(0.2, 0.9, view.opening), size: big }));

  if (pulled) leap(true);
  house([0, 0], 1, 1, false, true);
  /* In the close view start at the lens, clear of the keeper's cap. */
  if (look.friends > 0.01) {
    tieGull(look.friends - look.widen);
    lay('gull', gull, { alpha: look.friends * view.opening, size: boost });
  }
  if (pulled) leap(false);

  /** The way of the fish and the fish itself, behind the tower or in front of it. */
  function leap(behind: boolean): void {
    const alpha = look.bases;
    if (behind) {
      if (tackle.leap < 0) return;
      const line = leapLine(deep.fish).map(S);
      const shown = clamp((tackle.leap - 0.05) / 2.2);
      for (const [clipTo, color] of [[aboveWater, IVORY.line], [underWater, GRAY.line]] as const) {
        clipTo(() => {
          const path = new Path2D();
          dots(path, line, narrow ? 5.5 : 7.5, narrow ? 0.9 : 1.15, 0, still || tackle.leap > 2.2 ? 1 : shown);
          ctx.globalAlpha = alpha * (tackle.leap > 2.5 ? smooth(3.6, 2.5, tackle.leap) : 1);
          ctx.fillStyle = color;
          ctx.fill(path);
        });
      }
      ctx.globalAlpha = 1;
      return;
    }
    const { at, way, seen } = swimAt(tackle.leap, deep.fish);
    const waggle = still || tackle.leap >= 0 ? 0 : 0.03 * Math.sin(seconds * 1.3);
    const turn = way - Math.PI + waggle;
    const rests = tackle.leap < 0 || tackle.leap > 2.5;
    underWater(() => lay('fish', at, { alpha: alpha * seen, size: boost, turn }));
    if (!rests) aboveWater(() => lay('fish-lit', at, { alpha, size: boost, turn }));
    BREAKS.forEach((when, index) => {
      const age = tackle.leap - when;
      if (tackle.leap < 0 || age < -0.06 || age > 1.1) return;
      const grow = still ? 0.8 : smooth(-0.06, 0.2, age);
      const x = index ? -BREACH - 4 : BREACH - 4;
      lay('splash', [x, 0], { alpha: alpha * (still ? 0.9 : smooth(1.1, 0.5, age)), size: boost * lerp(0.35, 1, grow) });
    });
  }

  /* ---------- the edge of the cut ---------- */

  lay('surf', [0, still ? 0 : 0.35 * Math.sin(seconds * 0.9)], { alpha: 1 });
  ISLES.forEach(({ x, size, flip }) => lay('surf', [x, 0], { alpha: look.others, size, flip }));
  drawThreshold(ctx, frame, look, seconds, lights);

  /* ---------- rope, hook and chest in front ---------- */

  if (pulled) {
    const alpha = look.bases;
    const shaking = still ? 0 : tackle.tight * 1.5 * Math.sin(seconds * 47);
    const hook = tackle.hook;
    const [cx, cy] = S(CRANE);
    const [hx, hy] = S(hook);
    const rope = (from: Pt, to: Pt, bend: number): void => {
      for (const [color, wide] of [[BLACK, narrow ? 4 : 5], [GOLD.line, narrow ? 1.3 : 1.7]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.beginPath();
        ctx.moveTo(...from);
        ctx.quadraticCurveTo((from[0] + to[0]) / 2 + bend, (from[1] + to[1]) / 2 + Math.abs(bend) * 0.6, ...to);
        ctx.stroke();
      }
    };
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha;
    rope(S([DRUM[0] + 2, DRUM[1] - 1.6]), [cx, cy - 1.7 * s], 0);
    rope([cx + 1.2 * s, cy], [hx, hy], shaking);
    ctx.globalAlpha = 1;
    if (up > 0.02) {
      const lid = up > 0.985 ? 'chest-open' : up > 0.93 ? 'chest-ajar' : 'chest-lit';
      if (up >= 0.8) lay(lid, chest, { alpha, size: big });
      else aboveWater(() => lay(lid, chest, { alpha, size: big }));
      const top: Pt = [chest[0] - 6 * big, chest[1] - (up > 0.985 ? 27 : 17) * big];
      drawTie(ctx, S([LAMP[0] + 3, LAMP[1] + 5]), S(top), smooth(0.9, 1, up), alpha, narrow ? 1.2 : 1.5);
    }
    lay('hook', hook, { alpha, size: boost * 1.15 });
    unknown(alpha);
  }

  /** What is never seen: a few dots where a form might be, and bubbles. */
  function unknown(alpha: number): void {
    const [x, y] = deep.unknown;
    const wide = narrow ? 1.2 : 1;
    const form = curve([[-21, 5], [-15, -3], [-8, -11], [2, -12], [8, -4], [21, 3], [19, 11], [2, 14], [-15, 13]], true, 8)
      .map(([dx, dy]) => S([x + dx * wide, y + dy * wide]));
    const path = new Path2D();
    dots(path, form, narrow ? 4 : 5, narrow ? 0.85 : 1.15);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = IVORY.shade;
    ctx.fill(path);
    ctx.strokeStyle = GRAY.line;
    ctx.lineWidth = narrow ? 0.9 : 1.1;
    const rate = 0.09 + 0.25 * tackle.tight;
    for (let index = 0; index < 6; index += 1) {
      const share = still ? (index + 0.6) / 6.4 : (seconds * rate + index / 6) % 1;
      const r = (narrow ? 1.5 : 2) * (0.7 + 0.55 * ((index * 7) % 5) / 4) * (0.8 + 0.5 * share);
      const [bx, by] = S(narrow ? [x + 24 + 3 * Math.sin(share * 9 + index * 2) + 64 * share, y - 6 - 44 * share] : [x + 8 + 4 * Math.sin(share * 9 + index * 2) + 16 * share, y - 24 - 66 * share]);
      ctx.globalAlpha = alpha * smooth(0, 0.1, share) * smooth(1, 0.8, share);
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- the storm ---------- */

  if (look.storm > 0.01) {
    const alpha = look.storm;
    lay('wave', [66 + 210 * (1 - storm.wave), 26 * (1 - storm.wave)], { alpha: alpha * smooth(0.02, 0.2, storm.wave) });
    /* the force from the deep */
    const far = (height - cut) / s + 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lines = 9;
    for (let line = 0; line < lines; line += 1) {
      const v = (line / (lines - 1)) * 2 - 1;
      const run: Pt[] = [];
      const parts = 64;
      const end = clamp(storm.force * 1.12 - 0.12 * Math.abs(v));
      for (let part = 0; part <= parts; part += 1) {
        const u = (part / parts) * end;
        const y = lerp(far, PLATEAU + 13, u);
        const wide = lerp(92, 7.5, smooth(-0.1, 0.74, u) ** 0.8);
        const shake = (2.8 - 2 * u) * Math.sin(u * 30 + line * 1.9 - (still ? 0 : seconds * 7)) * (0.55 + 0.45 * Math.sin(u * 9 + line));
        run.push(S([v * wide + shake, y]));
      }
      for (const [color, more] of [[BLACK, narrow ? 2.6 : 3.4], [GOLD.line, 0]] as const) {
        trace(run);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = (line % 2 ? 1.25 : 2.3) * (narrow ? 0.85 : 1.15) + more;
        ctx.stroke();
      }
    }
    if (storm.force > 0.9) {
      const [x, y] = S([0, PLATEAU + 1]);
      const head = (narrow ? 13 : 23) * smooth(0.9, 1, storm.force);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = GOLD.line;
      ctx.strokeStyle = BLACK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + head, y + head * 1.2);
      ctx.lineTo(x, y + head * 0.86);
      ctx.lineTo(x - head, y + head * 1.2);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    drawChoice(ctx, look, lamp, storm.struck > 0 ? storm.aim : CHOICE, smooth(0.3, 0.95, story[4]));
    ctx.globalAlpha = 1;
  }

  /* ---------- the whole person ---------- */

  if (look.whole > 0.01) {
    const told = story[3];
    const alpha = look.whole;
    const above = WHOLE.above.map(S);
    const below = WHOLE.below.map(S);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawn = smooth(0.15, 0.95, told);
    for (const [color, wide] of [[BLACK, narrow ? 4.5 : 6], [GOLD.line, narrow ? 1.7 : 2.4]] as const) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      trace(above, 0.5 - drawn / 2, 0.5 + drawn / 2);
      ctx.stroke();
    }
    const under = smooth(0.75, 1.9, told);
    if (under > 0) {
      const path = new Path2D();
      const gap = narrow ? 5.4 : 7;
      const r = narrow ? 1.15 : 1.6;
      dots(path, below, gap, r, 0, under / 2);
      dots(path, [...below].reverse(), gap, r, 0, under / 2);
      ctx.fillStyle = GOLD.line;
      ctx.fill(path);
    }
    ctx.globalAlpha = 1;
  }

  if (look.watcher > 0.01) {
    const alpha = look.watcher;
    const told = story[3];
    const rock = still ? 0 : 0.014 * Math.sin(seconds * 0.8);
    const bob = still ? 0 : 0.5 * Math.sin(seconds * 0.9);
    const [x, y] = [WATCHER[0], WATCHER[1] + bob];
    const glass: Pt = [x + (PANE[0] * Math.cos(rock) - PANE[1] * Math.sin(rock)) * crew, y + (PANE[0] * Math.sin(rock) + PANE[1] * Math.cos(rock)) * crew];
    const looks = smooth(1.2, 2, told);
    if (looks > 0.01) {
      ctx.lineCap = 'round';
      const target: readonly Pt[] = [[FACE[0] + 14, FACE[1] - 58], [FACE[0] - 58, FACE[1] + 44]];
      for (const [color, wide] of [[BLACK, 3.4], [IVORY.line, narrow ? 0.8 : 1]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.globalAlpha = alpha * (color === BLACK ? 0.8 : 1);
        ctx.beginPath();
        target.forEach(([tx, ty], index) => {
          const rim = (index ? -3 : 3) * crew;
          const from = S([glass[0] + rim * Math.cos(rock + TUBE_ANGLE), glass[1] + rim * Math.sin(rock + TUBE_ANGLE)]);
          const to = S([tx, ty]);
          ctx.moveTo(...from);
          ctx.lineTo(lerp(from[0], to[0], looks), lerp(from[1], to[1], looks));
        });
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    lay('watcher', [x, y], { alpha, size: crew, turn: rock });
  }

  /* ---------- the common ground ---------- */

  if (look.ground > 0.01) {
    const open = smooth(0.5, 1.7, story[5]);
    clipped(look.x - (width / 2 + 40) * open, 0, (width + 80) * open, height + 10, () => lay('ground', [0, 0], { alpha: look.ground }));
  }
  ctx.restore();
}


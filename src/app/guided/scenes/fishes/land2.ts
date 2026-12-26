/*
 * Step two: why the spring point moves. The Earth stands as a slowly nodding
 * top in the plane of the Sun's path. Its axis leans by 23.4 degrees and its
 * tip runs along a circle, once in about 25,800 years. The circle of the
 * equator turns with the axis, and the place where it crosses the Sun's path
 * on the far side is the spring point. Everything follows the year.
 */
import type { Box } from '../../sceneKit';
import { GOLD, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import { Plate, TAU, ellipse, type Pt } from '../skyAndSea/engrave';
import { DEG, type Frame, type SceneState } from './chart';
import { buildHarbor } from './harbor';
import { FAR, IVORY, MIDDLE, QUIET } from './ink';
import { groundOf, type LandName, type LandPlan } from './land';
import { lines } from './landKit';
import { springPoint } from './skyMath';

const TILT = 23.44 * DEG;
/** The eye looks down on the plane of the Sun's path from this height. */
const SIN_EYE = 0.36;
const COS_EYE = Math.sqrt(1 - SIN_EYE * SIN_EYE);
/** Longitude of the chart to angle on the ring: the spring point lies on the far side, right of the middle, and wanders to the right. */
const RING_TURN = 42.1;

interface Device {
  cx: number;
  cy: number;
  /** Radius of the ring of the Sun's path. */
  ring: number;
  globe: number;
  /** Length of the axis above and below the middle of the globe. */
  up: number;
  down: number;
  w: number;
  narrow: boolean;
  size: number;
}

function deviceOf(frame: Frame): Device {
  const g = groundOf(frame);
  const u = g.deep / 180;
  const d = u * (g.narrow ? 1.2 : 1.4);
  return {
    cx: g.width * 0.5,
    cy: g.top + (g.narrow ? 114 : 104) * u,
    ring: 140 * d,
    globe: 32 * d,
    up: (g.narrow ? 125 : 121) * d,
    down: 46 * d,
    w: g.w,
    narrow: g.narrow,
    size: frame.labelSize(),
  };
}

type Vec = readonly [number, number, number];

/** A point of space on the panel: x to the right, y into the depth, z upward. */
const screen = (device: Device, [x, y, z]: Vec): Pt => [device.cx + x, device.cy - y * SIN_EYE - z * COS_EYE];
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Positive for what is turned toward the eye. */
const toward = ([, y, z]: Vec): number => -y * COS_EYE + z * SIN_EYE;

/** The directions of the top for a year: the axis, the spring point and the third direction of the equator. */
function pose(year: number): { axis: Vec; node: Vec; side: Vec } {
  const phi = (springPoint(year).lon + RING_TURN) * DEG;
  const node: Vec = [Math.cos(phi), Math.sin(phi), 0];
  const lean = phi + Math.PI / 2;
  const axis: Vec = [Math.sin(TILT) * Math.cos(lean), Math.sin(TILT) * Math.sin(lean), Math.cos(TILT)];
  return { axis, node, side: cross(axis, node) };
}

const tipCircle = (device: Device): { x: number; y: number; rx: number; ry: number } => ({
  x: device.cx,
  y: device.cy - device.up * Math.cos(TILT) * COS_EYE,
  rx: device.up * Math.sin(TILT),
  ry: device.up * Math.sin(TILT) * SIN_EYE,
});

function nameOf(frame: Frame): LandName & { box: Box } {
  const device = deviceOf(frame);
  const tip = tipCircle(device);
  const text = 'the Earth’s axis';
  /* the name stands left of the axis, between the circle of its tip and the ring */
  const y = Math.max(tip.y + tip.ry, frame.horizon) + device.size * 1.15;
  const reach = (y - tip.y) / (device.cy - device.globe - tip.y);
  const x = tip.x - tip.rx * 0.95 * (1 - reach) - device.globe * 0.3 * reach - (device.narrow ? 9 : 14);
  const wide = estimateTextWidth(text, device.size);
  return { key: 'axis', text, x, y, anchor: 'end', box: { x0: x - wide - 4, y0: y - device.size, x1: x + 4, y1: y + device.size * 0.4 } };
}

function strokePath(ctx: CanvasRenderingContext2D, points: readonly Pt[], color: string, width: number, dash?: readonly number[]): void {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash ? [...dash] : []);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index][0], points[index][1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Draws a ring of space in the runs that are seen; what lies behind the globe is left out. */
function ring(ctx: CanvasRenderingContext2D, device: Device, at: (t: number) => Vec, seen: (p: Vec) => boolean, color: string, width: number, dash?: readonly number[]): void {
  let run: Pt[] = [];
  const parts = 96;
  for (let index = 0; index <= parts; index += 1) {
    const p = at((index / parts) * TAU);
    if (seen(p)) run.push(screen(device, p));
    else {
      strokePath(ctx, run, color, width, dash);
      run = [];
    }
  }
  strokePath(ctx, run, color, width, dash);
}

export const TOP_LAND: LandPlan = {
  risers(frame) {
    const device = deviceOf(frame);
    const tip = tipCircle(device);
    return [nameOf(frame).box, { x0: tip.x - tip.rx - 8, y0: tip.y - tip.ry - 10, x1: tip.x + tip.rx + 8, y1: tip.y + tip.ry + 4 }];
  },
  names(frame) {
    const { box: _box, ...name } = nameOf(frame);
    return [name];
  },
  build(frame) {
    const device = deviceOf(frame);
    const { cx, cy, w } = device;
    const tip = tipCircle(device);
    const harbor = buildHarbor(frame, false);
    const table = new Plate();
    const fixed = new Plate();

    /* the plane of the Sun's path: a round, quiet field with the shadow of the globe on it */
    const rim = ellipse(cx, cy, device.ring, device.ring * SIN_EYE, 0, 0, TAU, 72);
    table.cover(ellipse(cx, cy, device.ring * 1.07, device.ring * SIN_EYE * 1.1, 0, 0, TAU, 72));
    lines(table, rim, 0, device.narrow ? 4.4 : 5.2, w * 0.5, { tone: (x) => 0.35 + 0.3 * Math.abs(x - cx) / device.ring });
    const shade = ellipse(cx + device.globe * 0.5, cy + device.globe * 0.34, device.globe * 1.05, device.globe * 0.34, 0, 0, TAU, 40);
    lines(fixed, shade, 0, 1.9, w * 0.6, { tone: () => 0.9, ink: 'line' });
    /* the Sun's path as on the chart above: two fine rules and a mark for every tenth degree */
    for (const grow of [1, 1.045]) fixed.cut(ellipse(cx, cy, device.ring * grow, device.ring * SIN_EYE * grow, 0, 0, TAU, 96), () => w * (grow === 1 ? 1.25 : 0.7));
    for (let mark = 0; mark < 36; mark += 1) {
      const angle = (mark / 36) * TAU;
      const [x, y] = [Math.cos(angle) * device.ring, Math.sin(angle) * device.ring * SIN_EYE];
      const long = mark % 3 === 0 ? 1.045 : 1.025;
      fixed.cut([[cx + x, cy - y], [cx + x * long, cy - y * long]], () => w * 0.8);
    }
    /* the upright of the Sun's path and the circle that the tip of the axis runs along */
    for (let dash = 0; dash < 16; dash += 1) {
      const y0 = cy - device.globe - (dash / 16) * (cy - device.globe - tip.y);
      const y1 = y0 - (cy - device.globe - tip.y) / 32;
      fixed.cut([[cx, y0], [cx, y1]], () => w * 0.7, 'shade');
    }
    const circle = ellipse(tip.x, tip.y, tip.rx, tip.ry, 0, 0, TAU, 64);
    fixed.cut(circle, () => w * 0.9);
    /* an arrow on the near side: the way the tip runs, against the clock when seen from above */
    const head = Math.max(5, device.globe * 0.22);
    const [ax, ay] = [tip.x - tip.rx * 0.34, tip.y + tip.ry * 0.94];
    fixed.cut([[ax + head, ay - head * 0.75], [ax, ay], [ax + head * 1.05, ay + head * 0.35]], () => w * 1.2);

    /* the globe: round, lit from the upper left, shaded with rings of fine lines */
    const disc = ellipse(cx, cy, device.globe, device.globe, 0, 0, TAU, 56);
    const ball = new Plate();
    ball.cover(disc);
    ball.hatch(disc, -0.6, 1.9, w * 0.55, {
      tone: (x, y) => {
        const [dx, dy] = [(x - cx) / device.globe, (y - cy) / device.globe];
        return Math.max(0, (dx * 0.62 + dy * 0.78 + 0.28) * 1.25);
      },
      bend: 0.3,
    });
    ball.contour(disc, w * 0.9, w * 2);

    return {
      print(ctx) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, frame.width, frame.height);
        ctx.ellipse(cx, cy, device.ring * 1.07, device.ring * SIN_EYE * 1.1, 0, 0, TAU);
        ctx.clip('evenodd');
        harbor.far.draw(ctx, FAR);
        harbor.water.draw(ctx, FAR);
        harbor.lights.draw(ctx, QUIET);
        harbor.quay.draw(ctx, FAR);
        ctx.restore();
        table.draw(ctx, QUIET);
        fixed.draw(ctx, MIDDLE);
      },
      live(ctx, state: SceneState) {
        const { axis, node, side } = pose(state.year);
        const behind = (p: Vec): boolean => {
          const [x, y] = screen(device, p);
          return toward(p) < 0 && Math.hypot(x - cx, y - cy) < device.globe + 1;
        };
        const far = (t: number): Vec => add(times(node, Math.cos(t) * device.ring), side, Math.sin(t) * device.ring);
        /* the far half of the equator's circle, then the globe, then the near half */
        ring(ctx, device, far, (p) => toward(p) < 0 && !behind(p), SOFT, 1.3, [7, 5]);
        const below = screen(device, times(axis, -device.down));
        const south = screen(device, times(axis, -device.globe));
        strokePath(ctx, [south, below], INK, w * 1.5);
        ball.draw(ctx, IVORY);
        /* the Earth's own circles turn with the axis */
        for (const [latitude, width] of [[0, 1.5], [23.44, 0.8], [-23.44, 0.8], [52, 0.7], [-52, 0.7], [75, 0.6]] as const) {
          const centre = times(axis, Math.sin(latitude * DEG) * device.globe);
          const radius = Math.cos(latitude * DEG) * device.globe;
          ring(ctx, device, (t) => add(add(centre, node, Math.cos(t) * radius), side, Math.sin(t) * radius), (p) => toward(p) > 0, INK, w * width);
        }
        ring(ctx, device, far, (p) => toward(p) >= 0, SOFT, 1.3, [7, 5]);
        const pole = screen(device, times(axis, device.globe));
        const top = screen(device, times(axis, device.up));
        strokePath(ctx, [pole, top], INK, w * 1.7);
        /* the tip of the axis and the spring point: the two that move together */
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.arc(top[0], top[1], Math.max(2.6, device.globe * 0.11), 0, TAU);
        ctx.fill();
        const spring = screen(device, times(node, device.ring));
        const radius = Math.max(3.4, device.globe * 0.15);
        ctx.beginPath();
        ctx.arc(spring[0], spring[1], radius, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(spring[0], spring[1], radius + 3.2, 0, TAU);
        ctx.stroke();
      },
    };
  },
};

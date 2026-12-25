/*
 * The one sea of this scene. Its lines are the level lines of a cross-section,
 * the water of a wide plain that runs to a horizon, or rings around a center:
 * the same lines, bent.
 */

import { DEEP, GRAY, INK, SOFT, chance, mix, smooth } from './ink';
import type { Line, Pen } from './ink';

export interface SeaState {
  width: number;
  height: number;
  /** Height of the surface or of the horizon on the screen. */
  surface: number;
  /** 0 cross-section, 1 open water seen from above its surface. */
  open: number;
  /** 0 level lines, 1 rings around the center. */
  curl: number;
  centerX: number;
  centerY: number;
  /** Radius of the innermost ring. */
  ring: number;
  time: number;
  small: boolean;
  weight: number;
  strength: number;
  /** Extra fine ruling in the depths beneath the ship. */
  ship: number;
  /** Quiet room around the main figure. */
  clearX: number;
  clearY: number;
  clearing: number;
}

interface Row {
  share: number;
  phase: number;
  pitch: number;
  lines: readonly { from: number; to: number; strong: boolean }[];
}

function makeRows(count: number, seed: number): readonly Row[] {
  const next = chance(seed);
  return Array.from({ length: count }, (_, index) => {
    const lines: { from: number; to: number; strong: boolean }[] = [];
    let from = -1.05 + next() * 0.2;
    while (from < 1) {
      const to = from + 0.24 + next() * 0.75;
      lines.push({ from, to, strong: next() < 0.45 });
      from = to + 0.012 + next() * 0.07;
    }
    return { share: (index + 0.6) / count, phase: next() * 6.28, pitch: 0.7 + next() * 0.7, lines };
  });
}

const ROWS_WIDE = makeRows(46, 11);
const ROWS_SMALL = makeRows(25, 5);

/** Slip a finer stroke between successive rows as the water deepens. */
function deepRows(rows: readonly Row[]): readonly Row[] {
  return rows.slice(Math.floor(rows.length / 2)).map((row) => ({ ...row, share: row.share - 0.5 / rows.length, phase: row.phase + 2.4 }));
}
const DEEP_WIDE = deepRows(ROWS_WIDE);
const DEEP_SMALL = deepRows(ROWS_SMALL);

/** Height of the water at a place along the surface, in pixels. */
export function swell(x: number, time: number, size: number): number {
  return size * (0.62 * Math.sin(x / (size * 21) + time * 0.55) + 0.38 * Math.sin(x / (size * 9.5) - time * 0.8 + 1.3));
}

export function drawSea(pen: Pen, sea: SeaState): void {
  const { width, height, surface, open, curl, centerX, centerY, ring, time, small, weight } = sea;
  const deep = height - surface + 6;
  const rows = small ? ROWS_SMALL : ROWS_WIDE;
  const unit = small ? 1.1 : 2;
  const before = pen.strength;
  pen.strength = before * sea.strength;
  const drawRow = (row: Row, index: number, fine = false): void => {
    const share = mix(Math.pow(row.share, 1.22), Math.pow(row.share, 2.15), open);
    const depth = sea.ship * smooth(0.4, 0.95, share);
    if (fine && depth < 0.01) return;
    const level = surface + deep * share;
    const above = level < centerY;
    const apart = Math.abs(level - centerY);
    const radius = mix(apart, ring + apart * 1.3, curl);
    const bend = curl / Math.max(20, radius);
    const half = mix(width * 0.56, (radius * Math.PI) / 2, curl);
    const calm = mix(mix(1 - 0.75 * share, 0.25 + 1.5 * share, open), 0.35, curl);
    const light = mix(mix(0.8 - 0.46 * share, 0.86 - 0.3 * share, open), 0.5, curl) + 0.16 * depth;
    const stroke = weight * mix(1, 0.7 + 0.9 * share, open) * (fine ? 0.65 : 1 - 0.24 * depth);
    for (const { from, to, strong } of row.lines) {
      const parts = Math.max(4, Math.round(((to - from) * half) / (small ? 9 : 15)));
      let run: Line = [];
      const close = (): void => {
        if (run.length >= 6) pen.line(run, (strong ? 1.15 : 0.75) * stroke, strong ? GRAY : DEEP, fine ? light * depth : light, 'both');
        run = [];
      };
      for (let i = 0; i <= parts; i += 1) {
        const s = mix(from, to, i / parts) * half;
        const wave = calm * unit * (Math.sin((s / (unit * 26)) * row.pitch + row.phase + time * 0.5) + 0.5 * Math.sin((s / (unit * 11)) * row.pitch - row.phase - time * 0.7));
        const r = radius + wave;
        const x = centerX * curl + (width / 2) * (1 - curl) + (bend > 1e-5 ? Math.sin(bend * s) / bend : s);
        const fall = bend > 1e-5 ? (1 - Math.cos(bend * s)) / bend : 0;
        const y = above ? centerY - (r - fall) : centerY + (r - fall);
        /* on their way to closed rings the lines end at the middle height and never cross each other */
        if (curl > 0.01 && (above ? y > centerY : y < centerY)) {
          close();
          continue;
        }
        if (sea.clearing > 0) {
          const far = Math.hypot(x - sea.clearX, (y - sea.clearY) * 1.12);
          if (far < sea.clearing * (1 + 0.07 * Math.sin(index * 2.4) + 0.05 * Math.sin(index * 5.1))) {
            close();
            continue;
          }
        }
        if (x < -20 || x > width + 20) {
          close();
          continue;
        }
        run.push(x, y);
      }
      close();
    }
  };
  rows.forEach((row, index) => drawRow(row, index));
  if (sea.ship > 0) (small ? DEEP_SMALL : DEEP_WIDE).forEach((row, index) => drawRow(row, index, true));
  /* the surface itself: a clear line with small waves */
  const flat = (1 - open) * (1 - smooth(0.05, 0.5, curl));
  const top: Line = [];
  const under: Line = [];
  for (let x = -10; x <= width + 10; x += small ? 6 : 9) {
    const y = surface + swell(x, time, unit * 1.5) * (1 - 0.9 * open);
    top.push(x, y);
    under.push(x, y + unit * 2.6 + swell(x + 90, time, unit));
  }
  if (flat > 0.01) {
    pen.line(top, 1.5 * weight, INK, 0.95 * flat, 'none');
    pen.line(under, 0.8 * weight, SOFT, 0.7 * flat, 'none');
  }
  if (open > 0.01) pen.line(top, 1.1 * weight, SOFT, 0.9 * open, 'none');
  pen.strength = before;
}

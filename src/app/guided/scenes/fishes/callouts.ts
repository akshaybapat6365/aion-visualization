/*
 * Dated notes under the Sun's path. Where the frame has the room, every note
 * stands beside its tick in a row of its own, so that no leader line crosses a
 * note. Where it has not, every date keeps its tick and the picture carries
 * one note: the latest date the year has reached.
 */

import { BLACK, GRAY, estimateTextWidth } from '../../sceneKit';
import type { Box, LabelLine, Layer, Spot } from '../../sceneKit';
import type { Board } from './labels';
import { springPoint } from './skyMath';

export interface Callout {
  key: string;
  year: number;
  text: string;
  short?: string;
  color: string;
  hollow?: boolean;
  /** Left out first when the frame is too short for every note. */
  spare?: boolean;
}

type Side = 'right' | 'left';

interface Row {
  callout: Callout;
  x: number;
  lines: string[];
  row: number;
  box: Box;
}

const GAP = 13;

function overlap(a: Box, b: Box, pad = 2): boolean {
  return a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
}

/** Breaks a note into two lines of about the same width. */
function halves(text: string, size: number): string[] | null {
  const words = text.split(' ');
  if (words.length < 2) return null;
  let best: string[] | null = null;
  let bestWidth = Number.POSITIVE_INFINITY;
  for (let cut = 1; cut < words.length; cut += 1) {
    const first = words.slice(0, cut).join(' ');
    const second = words.slice(cut).join(' ');
    const widest = Math.max(estimateTextWidth(first, size), estimateTextWidth(second, size));
    if (widest < bestWidth) {
      bestWidth = widest;
      best = [first, second];
    }
  }
  return best;
}

function forms(callout: Callout, size: number, wrap: boolean): string[][] {
  const list: string[][] = [[callout.text]];
  if (callout.short) list.push([callout.short]);
  if (wrap) {
    const broken = halves(callout.short ?? callout.text, size);
    if (broken) list.push(broken);
  }
  return list;
}

/** One row for every note, or null when they do not all find free room. */
function layRows(b: Board, callouts: readonly Callout[], side: Side, rowHeight: number, drop: number): Row[] | null {
  const { px, py, width, horizon, field } = b.use();
  const size = b.frame.labelSize();
  const base = py(0);
  const floor = horizon - 5;
  const ordered = [...callouts].sort((first, second) => (side === 'right' ? second.year - first.year : first.year - second.year));
  const rows: Row[] = [];
  let next = 0;
  for (const callout of ordered) {
    const x = px(springPoint(callout.year).lon);
    const textX = side === 'right' ? x + GAP : x - GAP;
    let set: Row | null = null;
    for (const lines of forms(callout, size, side === 'left')) {
      const tries = lines.length === 1 && next > 0 ? [next - 1, next] : [next];
      for (const row of tries) {
        const y = base + drop + size + row * rowHeight;
        let widest = 0;
        for (const line of lines) widest = Math.max(widest, estimateTextWidth(line, size));
        const x0 = side === 'right' ? textX : textX - widest;
        const box: Box = { x0, y0: y - size * 0.8, x1: x0 + widest, y1: y + (lines.length - 1) * rowHeight + size * 0.26 };
        if (box.x0 < field.margin || box.x1 > width - field.margin || box.y1 > floor) continue;
        if (field.collision(box) > 12 || b.onCord(box)) continue;
        if (rows.some((other) => overlap(box, other.box, 6))) continue;
        /* a note that shares a row keeps clear of the leaders that come down beside it */
        if (row < next && rows.some((other) => other.x > box.x0 - 8 && other.x < box.x1 + 8)) continue;
        set = { callout, x, lines, row, box };
        break;
      }
      if (set) break;
    }
    if (!set) return null;
    rows.push(set);
    next = Math.max(next, set.row + set.lines.length);
  }
  return rows;
}

function drawDot(b: Board, layer: Layer, callout: Callout, x: number, color: string, hollow: boolean): void {
  const { py, narrow } = b.use();
  layer.shape(`dot-${callout.key}`, 'circle', {
    cx: x,
    cy: py(0),
    r: narrow ? 2.8 : 3.2,
    fill: hollow ? BLACK : color,
    stroke: color,
    'stroke-width': 1.3,
  });
}

function drawRows(b: Board, layer: Layer, rows: readonly Row[], side: Side, rowHeight: number, drop: number): void {
  const { py, field } = b.use();
  const size = b.frame.labelSize();
  const base = py(0);
  for (const { callout, x, lines, row } of rows) {
    const y = base + drop + size + row * rowHeight;
    const elbowY = y - size * 0.34;
    const reach = side === 'right' ? 9 : -9;
    layer.shape(`lead-${callout.key}`, 'path', {
      d: `M${x.toFixed(1)} ${base.toFixed(1)} L${x.toFixed(1)} ${elbowY.toFixed(1)} L${(x + reach).toFixed(1)} ${elbowY.toFixed(1)}`,
      fill: 'none',
      stroke: callout.color,
      'stroke-width': 1.3,
    });
    drawDot(b, layer, callout, x, callout.color, callout.hollow === true);
    field.blockLine(x, base, x, elbowY, 2);
    field.blockLine(x, elbowY, x + reach, elbowY, 2);
    const anchor = side === 'right' ? 'start' : 'end';
    const textX = side === 'right' ? x + GAP : x - GAP;
    lines.forEach((line, index) => {
      b.label(layer, index === 0 ? callout.key : `${callout.key}-${index + 1}`, line, textX, y + index * rowHeight, {
        anchor,
        color: callout.color,
      });
      if (index > 0) b.count -= 1;
    });
  }
}

/** Every date as a tick; the latest one the year has reached speaks. */
function drawSingle(b: Board, layer: Layer, callouts: readonly Callout[], year: number): void {
  const { px, py, width, horizon, field } = b.use();
  const size = b.frame.labelSize();
  const base = py(0);
  let active: Callout | null = null;
  for (const callout of callouts) {
    const reached = callout.year <= year + 0.5;
    const x = px(springPoint(callout.year).lon);
    if (reached && (!active || callout.year > active.year)) active = callout;
    drawDot(b, layer, callout, x, reached ? callout.color : GRAY, !reached || callout.hollow === true);
    b.line(layer, `mark-${callout.key}`, x, base + 4, x, base + 8, reached ? callout.color : GRAY, 1.3);
    field.blockCircle(x, base, 4);
  }
  if (!active) return;
  const x = px(springPoint(active.year).lon);
  const lineHeight = size + 3;
  const top = base + 12 + size;
  for (const lines of forms(active, size, true)) {
    const entries: LabelLine[] = lines.map((text) => ({ text, color: active.color }));
    const spots: Spot[] = [];
    const low = horizon - 5 - size * 0.26 - (lines.length - 1) * lineHeight;
    for (const y of [top, top + lineHeight, ...(low > top + lineHeight + 4 ? [low] : [])]) {
      spots.push({ x: x + 6, y, anchor: 'start' }, { x: x - 6, y, anchor: 'end' }, { x, y, anchor: 'middle' });
      spots.push({ x: field.margin + 2, y, anchor: 'start' }, { x: width - field.margin - 2, y, anchor: 'end' });
    }
    let best = -1;
    let bestCost = 1000;
    spots.forEach((spot, index) => {
      const box = field.boxOf(entries, size, lineHeight, spot);
      if (box.y1 > horizon - 4 || b.onCord(box)) return;
      const cost = field.cost(box) + index * 0.01 + Math.abs((box.x0 + box.x1) / 2 - x) * 0.002;
      if (cost < bestCost) {
        best = index;
        bestCost = cost;
      }
    });
    if (best < 0) continue;
    const spot = spots[best];
    const box = field.boxOf(entries, size, lineHeight, spot);
    b.place(layer, active.key, entries, [spot]);
    if (x > box.x0 - 10 && x < box.x1 + 10 && box.y0 - 3 > base + 9) {
      b.line(layer, `lead-${active.key}`, x, base + 8, x, box.y0 - 3, active.color, 1.3);
    }
    return;
  }
}

/**
 * Sets the notes of one step. `side` says on which side of its tick a note
 * stands where every note has a row.
 */
export function drawCallouts(b: Board, layer: Layer, callouts: readonly Callout[], side: Side, year: number): void {
  if (b.plate) return;
  const { px, py, narrow } = b.use();
  const size = b.frame.labelSize();
  if (!narrow) {
    const spacings: [number, number][] = [
      [size + 7, 16],
      [size + 3, 11],
    ];
    const sets = [callouts, callouts.filter((callout) => !callout.spare)];
    for (const set of sets) {
      for (const [rowHeight, drop] of spacings) {
        const rows = layRows(b, set, side, rowHeight, drop);
        if (!rows) continue;
        for (const callout of callouts) {
          if (set.includes(callout)) continue;
          const x = px(springPoint(callout.year).lon);
          b.line(layer, `mark-${callout.key}`, x, py(0), x, py(0) + 7, callout.color, 1.3);
        }
        drawRows(b, layer, rows, side, rowHeight, drop);
        return;
      }
      if (set.length === callouts.length && !callouts.some((callout) => callout.spare)) break;
    }
  }
  drawSingle(b, layer, callouts, year);
}

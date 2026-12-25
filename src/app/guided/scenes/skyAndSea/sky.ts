/* The band of sky, engraved like a plate of an old star atlas: a graduated ring, stars, the Ram. */

import { Plate, chance, lerp } from './engrave';
import type { Body, Ink, Pt } from './engrave';
import { ram } from './flock';

/** Angles are counted from the top of the ring, clockwise, in radians; r is the distance from its centre. */
export const polar = (angle: number, r: number): Pt => [Math.sin(angle) * r, -Math.cos(angle) * r];

/** A star of six fine points. */
export function star(plate: Plate, [x, y]: Pt, size: number, ink: Ink = 'line'): void {
  for (let ray = 0; ray < 3; ray += 1) {
    const angle = Math.PI / 2 + (ray * Math.PI) / 3;
    const dx = Math.cos(angle) * size;
    const dy = Math.sin(angle) * size;
    plate.cut([[x - dx, y - dy], [x - dx * 0.45, y - dy * 0.45], [x, y], [x + dx * 0.45, y + dy * 0.45], [x + dx, y + dy]], (t) => size * 0.62 * (1 - Math.abs(2 * t - 1)) ** 1.4 + 0.25, ink);
  }
}

export interface RingLook {
  radius: number;
  /** Half the height of the band. */
  half: number;
  /** The band is drawn from one angle to the other, in radians. */
  from: number;
  to: number;
  weight: number;
  small: boolean;
}

export function ring({ radius, half, from: begin, to: finish, weight, small }: RingLook): Plate {
  const plate = new Plate();
  const inner = radius - half;
  const outer = radius + half;
  const edge = small ? 4 : 7;
  const arc = (r: number, from: number, to: number, width: number, ink: Ink): void => {
    const parts = Math.max(2, Math.ceil(((to - from) * r) / 14));
    plate.cut(Array.from({ length: parts + 1 }, (_, index) => polar(lerp(from, to, index / parts), r)), () => width, ink);
  };
  const degree = Math.PI / 180;
  const first = Math.round(begin / degree);
  const last = Math.round(finish / degree);
  const pace = small ? 2 : 1;
  /* meridians and the path of the Sun */
  for (let mark = Math.ceil(first / 10) * 10; mark <= last; mark += 10) {
    plate.cut([polar(mark * degree, inner + edge), polar(mark * degree, outer - edge)], () => weight * 0.42, 'shade');
  }
  for (let mark = first; mark < last; mark += pace) arc(radius, mark * degree, (mark + pace * 0.5) * degree, weight * 0.6, 'shade');
  /* the graduated rims */
  for (const [r, way] of [[inner, 1], [outer, -1]] as const) {
    arc(r, begin, finish, weight * 1.3, 'line');
    arc(r + way * edge, begin, finish, weight * 0.7, 'line');
    for (let mark = first; mark < last; mark += pace) {
      const step = Math.floor(mark / pace);
      if (step % 2 === 0) arc(r + (way * edge) / 2, mark * degree, (mark + pace) * degree, edge * 0.42, 'line');
    }
  }
  /* small stars of the field */
  const random = chance(small ? 5 : 8);
  const count = small ? 110 : 300;
  for (let index = 0; index < count; index += 1) {
    const at = polar(lerp(begin, finish, random()), lerp(inner + edge * 2.4, outer - edge * 2.4, random()));
    const size = lerp(0.5, small ? 1 : 1.5, random() ** 3);
    if (size > 1.05 && !small) star(plate, at, size * 2.1, 'shade');
    else plate.cut([[at[0] - 0.5, at[1]], [at[0] + 0.5, at[1]]], () => size * 1.5, 'shade');
  }
  return plate;
}

/** The Ram of the sky with its stars, centred on its own middle. */
export function skyRam(size: number, weight: number, curl: number): Plate {
  const plate = new Plate();
  plate.add(ram({ size, weight, curl, pose: 'walk', seed: 3 }), 0, 0.62 * size);
  const stars: readonly (readonly [number, number, number])[] = [
    [-0.74, -0.5, 1.5], [-0.62, -0.66, 1.9], [-0.44, -0.3, 1.2], [-0.05, -0.12, 1], [0.3, -0.24, 1.2], [0.55, -0.02, 1], [0.6, 0.34, 0.9], [-0.33, 0.36, 0.9],
  ];
  for (const [x, y, big] of stars) star(plate, [x * size, y * size], Math.max(2.2, size * 0.036) * big);
  return plate;
}

/** Stars set along the body of a fish of the sky. */
export function fishStars(body: Body, size: number): Plate {
  const plate = new Plate();
  const places: readonly (readonly [number, number, number])[] = [
    [0.04, 0.05, 1.3], [0.2, -0.72, 1.1], [0.27, 0.5, 1.2], [0.42, -0.86, 1], [0.5, 0.62, 1], [0.62, -0.2, 1.2], [0.8, 0.3, 0.9], [0.99, 0, 1.5],
  ];
  for (const [u, v, big] of places) star(plate, body.at(u, v), size * big);
  return plate;
}

/** The dark sea: lines that lie close and fine toward the horizon and roll wide in front. */
export interface SeaLook {
  width: number;
  bottom: number;
  horizon: number;
  /** Height of the nearest wave; under it one looks into the depth. */
  front: number;
  /** Seconds. */
  time: number;
  weight: number;
}

export function drawSea(ctx: CanvasRenderingContext2D, look: SeaLook, near: string, far: string): void {
  const { width, bottom, horizon, front, time, weight } = look;
  const span = Math.max(4, front - horizon);
  const rows = Math.max(7, Math.round(Math.sqrt(span) * (weight > 0.9 ? 2.1 : 1.75)));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let row = 0; row <= rows; row += 1) {
    const p = row / rows;
    const y = horizon + span * p ** 1.65;
    const swell = (0.35 + 5.4 * p ** 1.3) * (span > 60 ? 1 : 0.4 + span / 100);
    const pace = lerp(0.055, 0.018, p);
    const step = lerp(7, 9, p);
    const drift = time * lerp(0.25, 0.75, p);
    ctx.beginPath();
    let open = false;
    for (let x = -step; x <= width + step; x += step) {
      const a = x * pace;
      const seen = row === rows || Math.sin(a * 0.9 + row * 2.4 + drift * 0.4) + 0.55 * Math.sin(a * 0.37 - row * 1.3 - drift * 0.22) > lerp(-0.25, -0.5, p);
      const up = swell * (0.62 * Math.sin(a + row * 1.9 + drift) + 0.38 * Math.sin(a * 2.3 - row * 0.8 - drift * 1.3));
      if (!seen) open = false;
      else if (open) ctx.lineTo(x, y + up);
      else {
        ctx.moveTo(x, y + up);
        open = true;
      }
    }
    ctx.strokeStyle = p > 0.55 ? near : far;
    ctx.lineWidth = weight * lerp(0.5, row === rows ? 1.7 : 1.2, p);
    ctx.stroke();
  }
  /* the depth under the nearest wave */
  const gap = weight > 0.9 ? 11 : 8;
  ctx.strokeStyle = far;
  ctx.lineWidth = weight * 0.55;
  let row = 0;
  for (let y = front + gap * 1.2; y < bottom + 4; y += gap, row += 1) {
    ctx.beginPath();
    let open = false;
    for (let x = -10; x <= width + 10; x += 10) {
      const seen = Math.sin(x * 0.021 + row * 2.1 + time * 0.12) + 0.7 * Math.sin(x * 0.0087 - row * 1.7) > 0.05 + row * 0.012;
      const at = y + 2.4 * Math.sin(x * 0.016 + row * 0.9 + time * 0.3);
      if (!seen) open = false;
      else if (open) ctx.lineTo(x, at);
      else {
        ctx.moveTo(x, at);
        open = true;
      }
    }
    ctx.stroke();
  }
}

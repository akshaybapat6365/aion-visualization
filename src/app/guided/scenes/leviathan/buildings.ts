/* What people have built: the temple with its pool, the quay, and the sky of the pyramid texts with its ladder. */

import { Plate, Tube, chance, fade, form, mix, mixPt, pathOf, profile, smooth, stroke } from './engrave';
import type { Pt } from './engrave';
import { drawForeshore, star } from './nature';

const even = (): number => 1;

/** A round column with flutes, a foot and a capital that opens like a flower. */
function column(plate: Plate, x: number, top: number, foot: number, half: number, fine: boolean, flutes: number): void {
  const { u } = plate;
  const high = foot - top;
  const cap = Math.min(high * 0.16, half * 2.6);
  const shaft = Tube.through([[x, top + cap], [x, mix(top, foot, 0.6)], [x, foot - half * 0.5]], profile([[0, half * 0.8], [0.5, half * 0.95], [1, half]]), undefined, 1, 14);
  const bloom = Tube.through([[x, top], [x, top + cap * 0.5], [x, top + cap]], profile([[0, half * 1.55], [0.3, half * 1.3], [0.8, half * 0.86], [1, half * 0.84]]), undefined, 1, 12);
  plate.contour(
    pathOf((p) => {
      form(p, [[x - half * 1.4, foot - half * 0.5], [x + half * 1.4, foot - half * 0.5], [x + half * 1.4, foot], [x - half * 1.4, foot]]);
      shaft.body(p);
      bloom.body(p);
    }),
    0.55,
    1.4,
  );
  plate.lines((p) => {
    for (let i = 0; i < flutes; i += 1) {
      const v = Math.sin(-Math.PI / 2 + (Math.PI * (i + 0.7)) / (flutes + 0.4));
      shaft.along(p, -v, 0.03, 0.99, (0.6 + 0.65 * smooth(-0.6, 0.9, -v)) * u, even);
    }
    shaft.rings(p, { u, gap: fine ? 3 : 3.4, width: 0.6, from: 0.02, to: 0.98, reach: 0.42, side: shaft.nx[4] > 0 ? 1 : -1, bulge: 0.1 });
    for (let i = 0; i < 7; i += 1) bloom.along(p, -0.86 + i * 0.287, 0, 0.92, 0.8 * u, even);
    for (const t of [0.93, 1]) stroke(p, [bloom.at(t, 1), bloom.at(t, -1)], 1.2 * u, even);
    stroke(p, [[x - half * 1.4, foot - half * 0.25], [x + half * 1.4, foot - half * 0.25]], 0.7 * u, even);
  });
}

/** Front of the temple on the right with the steps that lead down into its pool. */
export function drawTemple(plate: Plate, fine: boolean): void {
  const { u } = plate;
  const roof = 62;
  const floor = 330;
  /* dark hall behind the columns */
  plate.lines((p) => {
    for (let i = 0; i < (fine ? 46 : 24); i += 1) {
      const y = mix(roof + 34, floor - 6, i / (fine ? 45 : 23));
      stroke(p, [[704, y], [1120, y]], 0.6 * u, even);
    }
  }, 3);
  for (const x of [734, 842, 950, 1058]) column(plate, x, roof + 30, floor, 17, fine, fine ? 6 : 4);
  /* beam and cornice */
  plate.contour(pathOf((p) => {
    form(p, [[690, roof + 6], [1140, roof + 6], [1140, roof + 30], [690, roof + 30]]);
    form(p, [[676, roof - 14], [1140, roof - 14], [1140, roof + 6], [684, roof + 6]]);
  }), 0.6, 1.4);
  plate.lines((p) => {
    stroke(p, [[690, roof + 6], [1140, roof + 6]], 1.1 * u, even);
    stroke(p, [[690, roof + 12], [1140, roof + 12]], 0.7 * u, even);
    for (let i = 0; i < (fine ? 40 : 22); i += 1) {
      const x = 690 + i * (fine ? 11.2 : 20);
      stroke(p, [[x, roof - 11], [x + 1.5, roof + 4]], 0.75 * u, even);
    }
    /* small fishes cut into the beam */
    for (let i = 0; i < 7; i += 1) {
      const x = 716 + i * 56;
      const y = roof + 21;
      stroke(p, [[x + 13, y], [x + 4, y - 5], [x - 8, y], [x - 15, y + 4.5]], 1 * u, even, 14);
      stroke(p, [[x + 13, y], [x + 4, y + 5], [x - 8, y], [x - 15, y - 4.5]], 1 * u, even, 14);
    }
  });
  /* steps */
  for (let i = 0; i < 5; i += 1) {
    const y = floor + i * 15;
    const x = 690 - i * 17;
    plate.contour(pathOf((p) => form(p, [[x, y], [1140, y], [1140, y + 60], [x, y + 60]])), 0.55, 0);
    plate.lines((p) => {
      stroke(p, [[x, y], [1140, y]], 1.2 * u, even);
      stroke(p, [[x + 4, y + 4], [1140, y + 4]], 0.6 * u, even);
      for (let k = 0; k < (fine ? 56 : 28); k += 1) {
        const sx = x + 8 + k * (fine ? 8.4 : 16.8);
        stroke(p, [[sx, y + 5], [sx - 1, y + 13]], 0.6 * u * (0.7 + 0.6 * chance(k + i * 60)), even);
      }
    });
  }
}

/** The stone rim of the temple pool. Its left end stands at x and crosses the water in front of the fish. */
export function drawPoolRim(plate: Plate, x: number, fine: boolean): void {
  const { u } = plate;
  const front = 536;
  const face: Pt[] = [[x, front], [1240, front], [1240, front + 26], [x, front + 26]];
  const top: Pt[] = [[x, front], [x + 16, front - 13], [1240, front - 13], [1240, front]];
  plate.contour(pathOf((p) => { form(p, face); form(p, top); }), 0.7, 1.5);
  plate.lines((p) => {
    stroke(p, [[x, front], [1240, front]], 1.2 * u, even);
    for (let i = 0; i < 12; i += 1) {
      const sx = x + 58 + i * 74;
      stroke(p, [[sx, front], [sx, front + 26]], 0.9 * u, even);
      stroke(p, [[sx + 12, front], [sx + 25, front - 13]], 0.8 * u, even);
    }
    for (let i = 0; i < (fine ? 130 : 60); i += 1) {
      const sx = x + 6 + i * (fine ? 6 : 13);
      stroke(p, [[sx, front + 25], [sx, front + 25 - 5 - 9 * chance(i * 3)]], 0.6 * u, fade);
    }
  });
}

/** The water inside the pool, calm and even, and the wall that parts it from the open water. */
export function drawPool(plate: Plate, x: number, fine: boolean): void {
  const { u } = plate;
  const back = 404;
  const near = 523;
  const basin = pathOf((p) => form(p, [[x + 14, near], [x + 72, back], [1240, back], [1240, near + 20], [x + 14, near + 20]]));
  plate.mask(basin);
  plate.lines((p) => {
    const rows = fine ? 17 : 11;
    for (let i = 0; i < rows; i += 1) {
      const y = mix(back + 5, near, Math.pow((i + 0.5) / rows, 1.25));
      for (let k = 0; k < 9; k += 1) {
        const a = x + 30 + k * 84 + 50 * chance(i * 9 + k);
        stroke(p, [[a, y], [a + 34 + 44 * chance(i * 5 + k * 3), y]], (0.7 + 0.5 * (i / rows)) * u);
      }
    }
  }, 1, basin);
  plate.contour(pathOf((p) => form(p, [[x, near + 14], [x + 16, near + 14], [x + 78, back], [x + 66, back]])), 0.6, 1.2);
  plate.lines((p) => {
    for (let i = 1; i < 7; i += 1) {
      const f = i / 7;
      stroke(p, [[mix(x, x + 66, f), mix(near + 14, back, f)], [mix(x + 16, x + 78, f), mix(near + 14, back, f)]], 0.8 * u, even);
    }
  });
}

/** The gate of an Egyptian temple, far behind on the left: two towers and a door between them. */
export function drawPylon(plate: Plate, fine: boolean): void {
  const { u } = plate;
  const tower = (a: number, b: number): Pt[] => [[a + 14, 206], [b - 14, 206], [b, 404], [a, 404]];
  const towers = [tower(-60, 54), tower(110, 224)];
  plate.contour(pathOf((p) => form(p, [[44, 262], [120, 262], [120, 404], [44, 404]])), 0.7, 1.2);
  plate.contour(pathOf((p) => form(p, [[62, 290], [102, 290], [102, 404], [62, 404]])), 0.7, 0);
  plate.lines((p) => {
    for (let i = 0; i < 6; i += 1) stroke(p, [[48, 266 + i * 4], [116, 266 + i * 4]], 0.7 * u, even);
  });
  for (const t of towers) {
    plate.contour(pathOf((p) => { form(p, t); form(p, [[t[0][0] - 9, 194], [t[1][0] + 9, 194], [t[1][0], 206], [t[0][0], 206]]); }), 0.8, 1.6);
    plate.lines((p) => {
      stroke(p, [t[0], t[1]], 1 * u, even);
      const n = fine ? 24 : 13;
      for (let i = 0; i < n; i += 1) {
        const f = 0.62 + (0.36 * i) / n;
        stroke(p, [mixPt(t[0], t[1], f), mixPt(t[3], t[2], f)], (0.45 + 0.5 * (i / n)) * u, even);
      }
      for (let i = 1; i < 7; i += 1) stroke(p, [mixPt(t[0], t[3], i / 7), mixPt(mixPt(t[0], t[3], i / 7), mixPt(t[1], t[2], i / 7), 0.55)], 0.6 * u, fade);
    });
  }
}

const QUAY = 594;

/** The stone floor in the foreground on which the bier stands. */
export function drawQuay(plate: Plate, fine: boolean): void {
  const { u } = plate;
  plate.contour(pathOf((p) => form(p, [[-200, QUAY], [1240, QUAY], [1240, 800], [-200, 800]])), 0.4, 0);
  plate.lines((p) => {
    stroke(p, [[-200, QUAY], [1240, QUAY]], 1.6 * u, even);
    stroke(p, [[-200, QUAY + 5], [1240, QUAY + 5]], 0.7 * u, even);
    const rows = [QUAY + 5, QUAY + 27, QUAY + 58, QUAY + 104];
    for (let r = 1; r < rows.length; r += 1) stroke(p, [[-200, rows[r]], [1240, rows[r]]], 0.75 * u, even);
    for (let r = 0; r < rows.length - 1; r += 1) {
      for (let i = -9; i <= 9; i += 1) {
        const k = (i + (r % 2) * 0.5) * 96;
        const at = (y: number): Pt => [500 + k * (1 + (y - QUAY) / 240), y];
        stroke(p, [at(rows[r]), at(rows[r + 1])], 0.75 * u, even);
      }
    }
    for (let i = 0; i < (fine ? 210 : 90); i += 1) {
      const x = mix(-160, 1200, chance(i * 3 + 2));
      const y = QUAY + 9 + 90 * chance(i * 7 + 5);
      stroke(p, [[x, y], [x + 5 + 9 * chance(i), y]], 0.55 * u);
    }
  });
}

/* ---------- the sky of Egypt ---------- */

export const SKY_TOP = 212;
const SKY_EDGE = 20;
const FRONT = { left: 70, right: 930, foot: 634 };
const REAR = { left: 204, right: 796, foot: 584, top: 268 };

/** The square plate of the sky on its four pillars. `raised` lets the pillars grow from the ground. */
export function drawSkyPlate(plate: Plate, raised: number, fine: boolean): void {
  const { u } = plate;
  const lift = (1 - raised) * 380;
  const y = SKY_TOP + lift;
  const rear = REAR.top + lift * 0.62;
  drawForeshore(plate, REAR.foot - 12, fine);
  for (const x of [REAR.left + 26, REAR.right - 26]) {
    plate.lines((p) => {
      for (let i = 0; i < 5; i += 1) {
        const ground = REAR.foot + 1 + 2.1 * i;
        stroke(p, [[x - 44 + 6 * i, ground], [x + 72 - 5 * i, ground + 0.8]], (1.25 - 0.15 * i) * u);
      }
    });
    column(plate, x, Math.min(rear + 2, REAR.foot - 40), REAR.foot, 13, fine, 4);
  }
  const under: Pt[] = [[FRONT.left, y + SKY_EDGE], [FRONT.right, y + SKY_EDGE], [REAR.right, rear], [REAR.left, rear]];
  plate.contour(pathOf((p) => form(p, under)), 0.6, 1);
  plate.lines((p) => {
    /* stars on the lower side of the plate, as on the ceilings of the tombs */
    for (let r = 0; r < 3; r += 1) {
      const f = (r + 0.6) / 3.2;
      const a = mixPt(under[0], under[3], f);
      const b = mixPt(under[1], under[2], f);
      const n = fine ? 24 : 14;
      for (let i = 0; i < n; i += 1) {
        const q = mixPt(a, b, (i + 0.5 + (r % 2) * 0.5) / (n + 0.5));
        star(p, q[0], q[1], (fine ? 4.4 : 2.8) * u * (1 - 0.25 * f), 0.3 * i);
      }
    }
  });
  for (const x of [FRONT.left + 36, FRONT.right - 36]) column(plate, x, Math.min(y + SKY_EDGE + 1, FRONT.foot - 60), FRONT.foot, 20, fine, fine ? 7 : 5);
  plate.contour(pathOf((p) => form(p, [[FRONT.left - 8, y], [FRONT.right + 8, y], [FRONT.right + 8, y + SKY_EDGE], [FRONT.left - 8, y + SKY_EDGE]])), 0.8, 1.8);
  plate.lines((p) => {
    stroke(p, [[FRONT.left - 8, y + 4.5], [FRONT.right + 8, y + 4.5]], 0.8 * u, even);
    stroke(p, [[FRONT.left - 8, y + SKY_EDGE - 4.5], [FRONT.right + 8, y + SKY_EDGE - 4.5]], 0.8 * u, even);
    const n = fine ? 88 : 44;
    for (let i = 0; i <= n; i += 1) {
      const x = mix(FRONT.left - 4, FRONT.right + 4, i / n);
      stroke(p, [[x, y + 5], [x, y + SKY_EDGE - 5]], (i % 4 === 0 ? 1.5 : 0.7) * u, even);
    }
  });
}

export const LADDER = { foot: 616, x: 500, low: 96, high: 74 };
export const railOffset = (y: number): number => mix(LADDER.low, LADDER.high, (LADDER.foot - y) / (LADDER.foot - SKY_TOP));

/** The ladder from the ground to the sky. `grown` runs from 0 to 1, rung by rung. */
export function drawLadder(plate: Plate, grown: number): void {
  const { u } = plate;
  const top = mix(LADDER.foot, SKY_TOP + 2, grown);
  const bar = (a: Pt, b: Pt, w: number): Pt[] => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * w;
    const ny = (dx / d) * w;
    return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
  };
  const rungs: number[] = [];
  for (let i = 0; i < 12; i += 1) {
    const y = LADDER.foot - 20 - i * 32.5;
    if (y > top + 6) rungs.push(y);
  }
  plate.contour(
    pathOf((p) => {
      for (const y of rungs) form(p, bar([LADDER.x - railOffset(y), y], [LADDER.x + railOffset(y), y], 2.8));
      for (const s of [-1, 1]) form(p, bar([LADDER.x + s * LADDER.low, LADDER.foot], [LADDER.x + s * railOffset(top), top], 4));
    }),
    0.8,
    1.2,
  );
  plate.lines((p) => {
    for (const s of [-1, 1]) stroke(p, [[LADDER.x + s * LADDER.low + 1, LADDER.foot], [LADDER.x + s * railOffset(top) + 1, top]], 0.8 * u, even);
  });
}

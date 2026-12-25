/* The serpent, once as the constellation of the Gnostics and once as the ring that bites its own tail. */

import { Body, TAU, curve, lerp, place, profile, smooth } from '../aion/engrave';
import type { Pt } from '../aion/engrave';
import { dot, scaled } from '../aion/burin';
import type { Burin } from '../aion/burin';
import { snakeSkin } from '../aion/lion';

/** The course from the neck to the tip of the tail, round the middle of its field. */
const COURSE: readonly Pt[] = [[-104, -196], [-30, -218], [46, -180], [62, -98], [4, -26], [-78, 24], [-126, 104], [-86, 196], [18, 232], [122, 196], [158, 100], [112, 14], [128, -74], [206, -110], [282, -66], [290, 14], [246, 52], [214, 24]];

/** The head in profile, looking to the left; the neck joins at the zero point. */
function profileHead(burin: Burin, x: number, y: number, size: number, turn: number): void {
  const { plate, k, w } = burin;
  const at = (points: readonly Pt[]): Pt[] => scaled(place(points, x, y, size, size, turn), k);
  /* the tongue */
  plate.cut(at(curve([[-36, 4], [-47, 7], [-56, 5]])), w * 1.2);
  plate.cut(at(curve([[-55, 5], [-62, 1], [-68, 1]])), w);
  plate.cut(at(curve([[-55, 5], [-62, 8], [-67, 12]])), w);
  const jaw = at(curve([[3, 9], [-8, 11.6], [-20, 12], [-31, 9.4], [-36.5, 6], [-30, 4], [-18, 3], [-8, 1], [3, -2]], false, 6));
  plate.form(jaw, w, w * 1.9);
  const skull = at(curve([[6, -9.4], [-4, -12], [-14, -13.2], [-23, -11], [-33, -5.6], [-39, -1], [-39.4, 2], [-34, 3.6], [-22, 3], [-12, 4.4], [-5, 8], [6, 9.6]], false, 6));
  plate.cover(skull);
  const [cx, cy] = [x, y];
  plate.hatch(skull, turn + Math.PI / 2 + 0.12, Math.max(1.8, 2 * w), w * 0.62, { tone: (px, py) => 0.32 + ((py / k - cy) * Math.cos(turn) - (px / k - cx) * Math.sin(turn)) / (24 * size) });
  plate.contour(skull, w * 1.1, w * 2.1);
  plate.cut(at(curve([[-12, -13], [-18, -7.6], [-28, -5.4]])), w * 0.9);
  const [eye] = at([[-19.5, -5]]);
  dot(burin, eye, 6.2 * size * k, 'gap');
  dot(burin, eye, 4 * size * k);
  dot(burin, eye, 1.6 * size * k, 'gap');
  dot(burin, at([[-35.6, -1.6]])[0], Math.max(0.7, 1.5 * size * k));
}

export function serpent(burin: Burin): void {
  const { plate, k, w } = burin;
  const wide = profile([19, 21, 25, 29, 32, 34, 35, 35, 34, 31.5, 28, 23.5, 18.5, 13.5, 8.5, 4, 0.2].map((value) => value * k));
  const body = new Body(scaled(COURSE, k), wide, wide, 260);
  /* later parts lie over the earlier ones where they come close */
  const outline = body.outline(0, 1, 240);
  plate.halo(outline, w * 1.4);
  snakeSkin(burin, body, 0, 0.93, Math.max(4.2, 12.5 * k));
  for (const side of [-1, 1]) plate.cut(body.edge(side, 0, 1, 240), (t) => lerp(w * 1.1, w * 2.2, smooth(0.15, 0.85, body.shade(t, side))) * (1 - 0.6 * smooth(0.86, 1, t)));
  const [hx, hy] = COURSE[0];
  profileHead(burin, hx, hy, 1.95, -0.12);
}

/** The ring round the crystal. The zero point is its middle; the head lies at the given angle, counted from the top. */
export function ring(burin: Burin, radius: number, at: number): void {
  const { plate, k, w } = burin;
  const top = -Math.PI / 2 + at;
  const wide = profile([6.6, 8.6, 10, 10.8, 11, 11, 10.6, 9.6, 8.2, 6.4, 4.2, 2.2, 0.6].map((value) => value * k));
  const body = new Body(Array.from({ length: 49 }, (_, index) => {
    const angle = lerp(top + 0.1, top + TAU - 0.05, index / 48);
    return [Math.cos(angle) * radius * k, Math.sin(angle) * radius * k] as Pt;
  }), wide, wide, 220);
  plate.cover([...body.edge(-1, 0, 1, 200), ...body.edge(1, 0, 1, 200).reverse()]);
  snakeSkin(burin, body, 0, 0.95, Math.max(3.5, 9 * k));
  for (const side of [-1, 1]) plate.cut(body.edge(side, 0, 1, 200), (t) => lerp(w * 1, w * 1.9, smooth(0.15, 0.85, body.shade(t, side))));
  profileHead(burin, Math.cos(top + 0.1) * radius, Math.sin(top + 0.1) * radius, 0.92, at + 0.02);
}

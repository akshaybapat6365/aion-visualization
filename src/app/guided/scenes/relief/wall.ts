/*
 * The wall of the church behind everything: courses of dressed stone in the quietest lines of the picture.
 * It stays where it is while the great stone in front of it breaks, moves and turns.
 */

import { Plate, chance, clamp, lerp } from './engrave';
import type { Pt } from './engrave';

export function wall(width: number, height: number, weight: number): Plate {
  const plate = new Plate();
  const random = chance(71);
  const course = clamp(height / 7.6, 40, 84);
  const rows = Math.ceil(height / course) + 1;
  const start = -course * 0.42;
  /* one long joint, never quite straight */
  const joint = (x0: number, y0: number, x1: number, y1: number, heavy: number): void => {
    const parts = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 16));
    const line: Pt[] = Array.from({ length: parts + 1 }, (_, index) => {
      const t = index / parts;
      const off = (random() - 0.5) * 1.5;
      return [lerp(x0, x1, t) + (x0 === x1 ? off : 0), lerp(y0, y1, t) + (x0 === x1 ? 0 : off)] as Pt;
    });
    const swell = Array.from({ length: parts + 1 }, () => 0.55 + 0.75 * random());
    plate.cut(line, (t) => heavy * swell[Math.round(t * parts)]);
  };
  for (let row = 0; row < rows; row += 1) {
    const y = start + row * course;
    let x = -random() * course * 1.4;
    while (x < width + 10) {
      const long = course * (1.3 + 1.25 * random());
      const [x0, x1, y0, y1] = [x + 2.5, x + long - 2.5, y + 2.5, y + course - 2.5];
      joint(x0, y0, x1, y0, weight * 0.8);
      joint(x0, y0, x0, y1, weight * 0.8);
      joint(x0, y1, x1, y1, weight * 1.25);
      joint(x1, y0, x1, y1, weight * 1.25);
      /* marks of the broad chisel run slantwise over the block, set after set */
      const lean = [0.55, 0.62, -0.5, 0.48][Math.floor(random() * 4)];
      const gap = course * (0.085 + 0.05 * random());
      const from = random() * 0.5;
      const to = from + 0.4 + 0.6 * random();
      for (let mark = 0; mark * gap < long; mark += 1) {
        const share = (mark * gap) / long;
        if (share < from || share > to || random() < 0.2) continue;
        const top = lerp(y0, y1, 0.08 + 0.3 * random());
        const low = lerp(y0, y1, 0.62 + 0.32 * random());
        const foot = x0 + mark * gap;
        const head = foot + (low - top) * lean;
        if (Math.max(foot, head) > x1 - 3 || Math.min(foot, head) < x0 + 3) continue;
        plate.cut([[head, top], [(head + foot) / 2 + 0.8, (top + low) / 2], [foot, low]], weight * 0.85, 'shade');
      }
      /* the lower edge lies in shadow */
      for (let mark = 0; mark < long / 7; mark += 1) {
        if (random() < 0.45) continue;
        const spot = x0 + 3 + mark * 7;
        if (spot < x1 - 2) plate.cut([[spot, y1 - 1], [spot + 2.2, y1 - 3 - course * 0.06 * random()]], weight * 0.7, 'shadow');
      }
      x += long;
    }
  }
  return plate;
}

/* Stars: small ones of the field, and the six-pointed stars that mark the signs. */

import type { Ink, Plate, Pt } from './engrave';

/** A star of six fine points. */
export function star(plate: Plate, [x, y]: Pt, size: number, ink: Ink = 'line'): void {
  for (let ray = 0; ray < 3; ray += 1) {
    const angle = Math.PI / 2 + (ray * Math.PI) / 3;
    const dx = Math.cos(angle) * size;
    const dy = Math.sin(angle) * size;
    plate.cut([[x - dx, y - dy], [x - dx * 0.45, y - dy * 0.45], [x, y], [x + dx * 0.45, y + dy * 0.45], [x + dx, y + dy]], (t) => size * 0.62 * (1 - Math.abs(2 * t - 1)) ** 1.4 + 0.25, ink);
  }
}

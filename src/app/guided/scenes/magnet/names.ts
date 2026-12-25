/* Which names belong to which state of the picture, and the room they keep clear of. */

import { LabelField, estimateTextWidth } from '../../sceneKit';
import type { Spot } from '../../sceneKit';
import { moved, slices } from './forms';
import type { Pt } from './forms';
import { TONE, at, labelSize, placeLabels } from './labels';
import type { PlacedLabel, Wish } from './labels';
import { person, placeIn } from './people';
import { EGO, GEM, beamOf, circlesOf, ringOf, saltOf, truthsOf } from './stage';
import type { Frame, Stage } from './stage';
import { cog, cordLine, cut, horseshoe, remora, skiff } from './things';

export interface Found {
  fish: boolean;
  adept: boolean;
  /** The visitor has taken hold of the magnet. */
  held: boolean;
}

const pointsOf = (d: string): Pt[] => {
  const numbers = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
  const out: Pt[] = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) out.push([numbers[index], numbers[index + 1]]);
  return out;
};

export function labelsOf(state: number, f: Frame, s: Stage, found: Found): PlacedLabel[] {
  const { width: W, height: H, unit: U, narrow } = f;
  const field = new LabelField();
  const size = labelSize(W);
  const line = size + 3;
  field.reset(W, H, narrow ? 5 : 10);
  const edge = narrow ? 7 : 14;
  const step = Math.max(6, U / 60);
  const block = (shape: readonly Pt[], x: number, y: number, turn = 0, pad = 2): void => {
    for (const box of slices(moved(shape, x, y, turn), step, pad)) field.block(box);
  };
  const cover = (marks: readonly { key: string; d: string }[], keys: readonly string[], x: number, y: number, turn = 0): void => {
    for (const mark of marks) if (keys.includes(mark.key) && mark.d) block(pointsOf(mark.d), x, y, turn);
  };
  const adept = person(s.ah, s.turn, s.hold, f.pen, false, s.shoulders);
  const headAt = (x: number, height: number, mirror: number): Pt => [x + 0.02 * height * mirror, s.ay - 0.935 * height];
  if (s.adept > 0.5) for (const shape of adept.shape) block(shape, s.ax, s.ay, 0, 4);
  if (s.pupil > 0.5) for (const shape of person(s.ah * 0.9, 0, 0, f.pen, true).shape) block(shape, s.px - (s.ax - s.bx), s.ay, 0, 4);
  if (s.boat > 0.5 && state < 5) cover(skiff(s.bl, 1).front, ['hull'], s.bx, s.by);
  if (s.ship > 0.5) cover(cog(s.sl, 1), ['hull', 'sail', 'stern-castle', 'bow-castle'], s.sx, s.sy);
  if (state < 5) {
    cover(remora(s.fl, s.fb, 1).marks, ['body', 'dorsal', 'anal', 'tail', 'pectoral', 'disc'], s.fx, s.fy, s.fr);
    if (s.magnet > 0.5) field.blockCircle(s.mx, s.my, s.ms * 0.62);
    if (s.cord > 0.5) {
      const { eye } = horseshoe(s.ms, s.mr, 1);
      const cord = cordLine([s.ax + adept.hand[0], s.ay + adept.hand[1]], [s.mx + eye[0], s.my + eye[1]], U);
      cord.slice(1).forEach((p, index) => field.blockLine(cord[index][0], cord[index][1], p[0], p[1], narrow ? 3 : 6));
    }
    /* the surface of the water is a line that names keep clear of */
    if (state > 0) for (let x = 0; x < W; x += 14) field.avoid(x, s.sea, 3);
  }
  const mid = size * 0.36;
  const wishes: Wish[] = [];

  if (state === 0) {
    const under = s.fy + s.fl * 0.16 + size;
    wishes.push(
      { key: 'fish-holds', say: [['the fish holds the ship']], color: TONE.gold, spots: [at(s.fx - s.fl * 0.1, under + (narrow ? 18 : 26), 'middle'), at(s.fx - s.fl * 0.1, under + 10, 'middle'), at(s.fx, under + 40, 'middle')] },
      { key: 'remora', say: [['Echeneis (remora)']], spots: [at(s.fx + s.fl * 0.76, s.fy + mid), at(s.fx + s.fl * 0.7, s.fy + mid + 6), at(W - edge, s.fy + mid + 4, 'end'), at(W - edge, s.fy + mid + 12, 'end')] },
    );
  }

  if (state === 1) {
    const head = headAt(s.ax, s.ah, 1);
    wishes.push(
      { key: 'magnet', say: [['magnet of the wise']], color: TONE.gold, spots: [at(s.mx + s.ms * 0.8, s.my - s.ms * 0.1 + mid), at(s.mx - s.ms * 0.8, s.my + mid + 4, 'end'), at(s.mx + s.ms * 0.7, s.my - s.ms * 0.4 + mid)] },
      { key: 'draws', say: [['the adept draws the fish']], color: TONE.gold, spots: [at(s.fx - s.fl * 0.42, s.fy + s.fl * 0.2 + size, 'end'), at(s.fx - s.fl * 0.46, s.fy + s.fl * 0.28 + size, 'end'), at(s.fx - s.fl * 0.4, H - edge - 6, 'end'), at(edge, H - edge - 4), at(edge, H - edge - 14)] },
      { key: 'remora', say: [['Echeneis (remora)']], spots: [at(s.fx + s.fl * 0.1, s.fy + s.fl * 0.3 + size, 'middle'), at(s.fx + s.fl * 0.24, s.fy + s.fl * 0.36 + size, 'middle'), at(W - edge, H - edge - 3, 'end'), at(W - edge, s.fy - s.fl * 0.16, 'end'), at(W - edge, s.fy - s.fl * 0.3, 'end')] },
      { key: 'adept', say: [['adept']], spots: [at(head[0] - s.ah * 0.13, head[1] + mid, 'end'), at(head[0] + s.ah * 0.13, head[1] + mid - 6)] },
      {
        key: 'ship',
        say: [['the ship it once held'], ['once it held', 'this ship']],
        color: TONE.soft,
        spots: [at(s.sx, s.sy - s.sl * 0.95, 'middle'), at(W - edge, s.sy - s.sl * 0.95, 'end'), at(W - edge, s.sy - s.sl * 0.95 - line, 'end'), at(s.sx - s.sl * 0.5, s.sy - s.sl * 0.5, 'end')],
      },
    );
  }

  if (state === 2) {
    const other = headAt(s.px - (s.ax - s.bx), s.ah * 0.9, -1);
    const middle = W / 2;
    const prima = 'prima materia: the starting material';
    const names = { text: 'also called water, sea, chaos, dragon', color: TONE.soft };
    const tail = s.fy + s.fl * 0.24;
    const last = H - edge - 2;
    const both = last - line - size * 0.8 >= tail + 3;
    const first = Math.min(last - (both ? line : 0), tail + size + U * 0.024);
    wishes.push(
      { key: 'theoria', say: narrow ? [['theoria:', 'can be taught'], ['theoria:', 'a doctrine']] : [['theoria: the doctrine', 'that can be taught']], color: TONE.gold, spots: [at(middle, size + (narrow ? 6 : 22), 'middle'), at(middle, size + 4, 'middle')] },
      { key: 'prima', say: [both ? [prima, names] : [prima]], color: TONE.gold, spots: [at(s.fx + s.fl * 0.19, first, 'middle')] },
      { key: 'pupil', say: [['pupil']], spots: [at(other[0] + s.ah * 0.12, other[1] + mid), at(other[0] + s.ah * 0.12, other[1] + mid + 8)] },
    );
  }

  if (state === 3) {
    const c = circlesOf(f);
    const head = [s.ax + adept.head[0], s.ay + adept.head[1]] as Pt;
    for (const end of beamOf(s)) field.blockLine(head[0], head[1], end[0], end[1], 4);
    for (let part = 0; part < 48; part += 1) {
      const angle = (part / 48) * Math.PI * 2;
      for (const middle of [c.left, c.right]) field.avoid(middle[0] + Math.cos(angle) * c.rx, middle[1] + Math.sin(angle) * c.ry, 4);
    }
    const crystals = saltOf(f);
    field.blockCircle(crystals.x, crystals.y, crystals.size * 0.6);
    /* the names stand below their thing: first the group, then what belongs to it */
    const axis = c.rx * 0.955;
    const room = c.rx * 1.28 - 8;
    const fit = (...texts: string[]): string[][] => [[texts.find((text) => estimateTextWidth(text, size) * 0.93 <= room) ?? texts[texts.length - 1]]];
    const y1 = Math.max(s.my + s.ms * 0.5, s.fy + s.fl * 0.11) + Math.max(5, c.ry * 0.13) + size * 0.8;
    const y2 = y1 + line * (narrow ? 1 : 1.2);
    wishes.push(
      { key: 'made', say: fit('made or known by the adept', 'made by the adept', 'by the adept'), spots: [at(W / 2 - axis, y1, 'middle')] },
      { key: 'nature', say: fit('hidden in nature', 'in nature'), spots: [at(W / 2 + axis, y1, 'middle')] },
      { key: 'salt', say: [['salt of', 'wisdom']], color: TONE.gold, spots: [at(W / 2, crystals.y + crystals.size * 0.64 + size, 'middle')] },
      { key: 'solvents', say: [['solvents, theoria']], color: TONE.soft, spots: [at(W / 2 - axis, y2, 'middle')] },
      { key: 'world', say: [['soul of the world']], color: TONE.soft, spots: [at(W / 2 + axis, y2, 'middle')] },
      {
        key: 'projection',
        say: [[narrow ? 'projection: his own' : 'projection: he sees his own', 'unknown in the fish']],
        color: TONE.gold,
        spots: [
          at((head[0] + s.fx) / 2, s.horizon - line - size * 0.9),
          at(W - edge, s.horizon - line - size * 0.9, 'end'),
          at(W - edge, size + 6, 'end'),
        ],
      },
    );
  }

  if (state === 4) {
    const t = truthsOf(f);
    field.blockLine(t.fish[0], t.fish[1], t.adept[0], t.adept[1], 4);
    field.blockCircle(t.fish[0], t.fish[1], U * 0.1);
    const words = narrow ? [['veritas:', 'hidden truth']] : [['veritas: the hidden truth'], ['veritas:', 'the hidden truth'], ['hidden truth']];
    const stack = t.adept[0] < estimateTextWidth('hidden truth', size) + 28;
    const chest = stack ? [['veritas:', 'hidden', 'truth']] : narrow ? words : [['veritas:', 'the hidden truth'], ['hidden truth']];
    const dx = U * 0.125;
    const fishY = t.fish[1] + s.fl * 0.32 + size;
    wishes.push(
      {
        key: 'truth-fish', say: words, color: found.fish ? TONE.gold : TONE.ink, leadTo: t.fish,
        spots: narrow
          ? [at(t.fish[0] - s.fl * 0.46, H - edge - line - 4, 'end')]
          : [at(t.fish[0] + U * 0.05, fishY, 'middle'), at(W - edge, fishY, 'end'), at(W - edge, H - edge, 'end'), at(t.fish[0], H - edge, 'middle')],
      },
      {
        key: 'truth-adept', say: chest, color: found.adept ? TONE.gold : TONE.ink, leadTo: t.adept,
        spots: [at(t.adept[0] - dx, t.adept[1] + mid - (stack ? line : line / 2), 'end')],
      },
    );
    const middle: Pt = [(t.fish[0] + t.adept[0]) / 2, (t.fish[1] + t.adept[1]) / 2];
    if (found.fish && found.adept) {
      wishes.push({ key: 'like', say: [['like frees like']], color: TONE.gold, spots: [at(middle[0] + U * 0.05, middle[1] - U * 0.02), at(middle[0] + U * 0.06, middle[1] - U * 0.06), at(middle[0] + U * 0.1, middle[1] - U * 0.02), at(middle[0] + U * 0.14, middle[1] + size)] });
    } else if (!found.held) {
      wishes.push({ key: 'hint', say: [['drag the magnet']], color: TONE.gold, spots: [at(s.mx + s.ms * 0.94 + 8, s.my - s.ms * 0.3), at(s.mx + s.ms * 0.94 + 10, s.my + mid), at(s.mx - s.ms - 8, s.my + s.ms * 0.6, 'end')] });
    }
  }

  if (state === 5) {
    const inBody = (x: number, up: number): Pt => {
      const p = placeIn(s.ah, x, up);
      return [s.ax + p[0], s.ay + p[1]];
    };
    const ego = inBody(EGO[0], EGO[1]);
    const sideX = s.ah * 0.225;
    /* the two leads run below his open hand */
    const low = Math.min(H - edge * 0.9, inBody(0, 0.412)[1] + size * 0.35);
    wishes.push(
      { key: 'ego', say: [['ego: who I am']], spots: [at(s.ax - sideX - (narrow ? 4 : 26), ego[1] - s.ah * 0.1, 'end'), at(s.ax - sideX - 4, ego[1] - s.ah * 0.14, 'end'), at(edge, ego[1] - s.ah * 0.12)], leadTo: [ego[0] - s.ah * 0.036, ego[1]] },
      { key: 'self', say: [['self: what I am']], color: TONE.gold, spots: [at(s.ax + sideX + (narrow ? 2 : 26), ego[1] - s.ah * 0.1), at(W - edge, ego[1] - s.ah * 0.1, 'end'), at(W - edge, ego[1] - s.ah * 0.14, 'end')], leadTo: inBody(0.152, 0.795) },
      { key: 'causes', say: [['causes']], color: TONE.soft, spots: [at(s.ax - sideX - (narrow ? 4 : 26), low, 'end'), at(edge, low)], leadTo: inBody(-0.0885, 0.414) },
      { key: 'goals', say: [['goals']], color: TONE.soft, spots: [at(s.ax + sideX + (narrow ? 4 : 26), low), at(W - edge, low, 'end')], leadTo: inBody(0.0885, 0.414) },
    );
  }

  if (state === 6) {
    const ring = ringOf(f);
    const body = (x: number, up: number): Pt => {
      const p = placeIn(s.ah, x, up);
      return [s.ax + p[0], s.ay + p[1]];
    };
    for (let part = 0; part < 60; part += 1) {
      const angle = (part / 60) * Math.PI * 2;
      field.blockCircle(ring.x + Math.cos(angle) * ring.radius, ring.y + Math.sin(angle) * ring.radius, narrow ? 3 : 7);
    }
    const gemEdge = cut(s.ah * GEM.rx, s.ah * GEM.ry, s.ax, s.ay - s.ah * GEM.up).rim;
    block(gemEdge, 0, 0);
    const top = narrow ? size + 5 : size + 14;
    const foot = H - (narrow ? 6 : 14);
    /* beside the crystal and inside the ring, where there is room; otherwise in the corners outside the ring */
    const wall = s.ah * GEM.rx * 0.924 + (narrow ? 6 : 14);
    const near = (side: 1 | -1, up: number): Spot => at(s.ax + side * wall, s.ay - up * s.ah, side > 0 ? 'start' : 'end');
    wishes.push(
      { key: 'self', say: [['the self']], color: TONE.gold, spots: [near(-1, 0.76), near(-1, 0.72), at(edge, top)], leadTo: [gemEdge[4][0] * 0.6 + gemEdge[5][0] * 0.4, gemEdge[4][1] * 0.6 + gemEdge[5][1] * 0.4] },
      { key: 'lapis', say: narrow ? [['the stone']] : [['lapis: the', 'philosophers’ stone'], ['lapis: the', "philosophers'", 'stone']], color: TONE.gold, spots: [at(W - edge, top, 'end'), at(W - edge, s.ay - 0.66 * s.ah, 'end')], leadTo: body(0.07, 0.685) },
      { key: 'ore', say: [['you are', 'its ore']], spots: narrow ? [at(edge, foot - line)] : [near(-1, 0.32), near(-1, 0.33), at(edge, foot - line)], leadTo: body(-0.112, 0.124) },
      { key: 'theoria', say: narrow ? [['theoria', 'holds it']] : [['theoria:', 'concepts that', 'keep it', 'conscious'], ['theoria: concepts', 'that keep it', 'conscious']], spots: [near(1, 0.42), near(1, 0.4), at(W - edge, foot - line * (narrow ? 1 : 3), 'end'), at(W - edge, foot - line * 2, 'end')], leadTo: body(0.085, 0.476) },
      { key: 'one', say: narrow ? [['become', 'one']] : [['become one', 'yourself']], color: TONE.gold, spots: narrow ? [at(edge, H / 2 - line * 0.2)] : [at(edge, foot - line), at(edge, H / 2 - line * 0.2)], leadTo: narrow ? [ring.x - ring.radius, H / 2 + 3] : [ring.x - ring.radius * 0.8, ring.y + ring.radius * 0.6] },
    );
  }
  return placeLabels(field, wishes, size);
}

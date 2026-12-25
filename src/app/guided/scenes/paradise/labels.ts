/* The words in the picture: for every step the places that each label may take. */

import { GOLD, INK, SOFT, estimateTextWidth } from '../../sceneKit';
import type { LabelLine, Spot } from '../../sceneKit';
import { BORDER, GATE_CIRCLE, MAN_PLACE, POOL_PLACE, SPARKS, TREE_PLACE, circlePoint, familyOf, project } from './world';
import type { Frame, Look } from './world';

export interface LabelSpec {
  key: string;
  lines: LabelLine[];
  spots: Spot[];
}

const lines = (color: string, ...texts: string[]): LabelLine[] => texts.map((text) => ({ text, color }));
const two = (head: string, tail: string, color = INK, second = SOFT): LabelLine[] => [{ text: head, color }, { text: tail, color: second }];

/** Height of the front of a circle on the ground at a place `px` from side to side. */
function frontOf(look: Look, r: number, px: number): number {
  let from = 0;
  let to = Math.PI / 2;
  for (let round = 0; round < 24; round += 1) {
    const middle = (from + to) / 2;
    if (project(look, Math.sin(middle) * r, Math.cos(middle) * r)[0] < px) from = middle;
    else to = middle;
  }
  return project(look, Math.sin(from) * r, Math.cos(from) * r)[1];
}

export function labelsOf(step: number, frame: Frame, look: Look, size: number): LabelSpec[] {
  const { width: w, height: h, narrow, unit: u } = frame;
  const row = size + 3;
  const edge = narrow ? 5 : 14;
  const low = h - (narrow ? 6 : w < 760 ? 8 : 14);
  const spot = (x: number, y: number, anchor: Spot['anchor'] = 'middle'): Spot => ({ x, y, anchor });
  const { cx, cy } = look;

  if (step === 0) {
    const [px, py] = project(look, POOL_PLACE[0], POOL_PLACE[1]);
    const ty = project(look, TREE_PLACE[0], TREE_PLACE[1])[1];
    const my = project(look, MAN_PLACE[0], MAN_PLACE[1])[1];
    const top = cy - look.stone * 1.16;
    return [
      { key: 'stone', lines: narrow ? lines(GOLD, 'the magnet') : lines(GOLD, 'the Heracleian stone,', 'a magnet'), spots: [spot(cx + 0.045 * u, top - (narrow ? 8 : 16 + row))] },
      { key: 'iron', lines: lines(INK, 'iron'), spots: [spot(cx + look.stone * 0.6 + 6, cy - look.stone * 0.7 + size * 0.32, 'start')] },
      { key: 'serpent', lines: narrow ? two('serpent', 'Peratics') : two('the Son as a serpent', 'Peratics'), spots: [spot(edge, ty - look.tree * 0.468 - row, 'start')] },
      { key: 'light', lines: narrow ? two('the Logos', 'Sethians') : two('the Logos, light from above', 'Sethians'), spots: [spot(px + 0.045 * u, narrow ? 20 : 34, 'end')] },
      { key: 'water', lines: narrow ? two('water', 'Naassenes') : two('the water of Paradise', 'Naassenes'), spots: [spot(cx - (narrow ? 0.18 : 0.195) * u, low - row, 'end')] },
      { key: 'spark', lines: narrow ? lines(GOLD, 'spark') : lines(GOLD, 'a spark from', 'the dark water'), spots: [spot(w - edge, py + 0.075 * u, 'end')] },
      { key: 'part', lines: lines(GOLD, narrow ? 'divine part' : 'the divine part', 'of man'), spots: [spot(edge, my + (narrow ? 16 : (w < 760 ? 0.034 : 0.045) * u), 'start')] },
      ...(narrow ? [] : [{ key: 'drink', lines: lines(SOFT, 'each being takes', 'what is its own'), spots: [spot(cx + 0.28 * u, low - row, 'start'), spot(w - edge, low - row, 'end')] }]),
    ];
  }
  if (step === 1) {
    const top = cy - look.stone * 1.12;
    return [
      { key: 'self', lines: narrow ? lines(GOLD, 'the self,', 'a second center') : two('the self, a second center', 'old names: fish, point, paradise', GOLD), spots: [spot(cx + 0.01 * u, top - (narrow ? 1 : 10) - row)] },
    ];
  }
  if (step === 2) {
    const roof = project(look, 0, -look.edge * BORDER)[1];
    const [rx, ry] = circlePoint(frame, look);
    const deep = project(look, 0, 1.52)[1];
    return [
      { key: 'god', lines: lines(INK, 'God himself: psychology cannot decide'), spots: [spot(cx, roof - (narrow ? 8 : 12))] },
      { key: 'father', lines: lines(INK, 'the Father in not-knowing:', 'the unconscious'), spots: [spot(cx, deep - row * 0.35)] },
      { key: 'whole', lines: lines(INK, 'picture of', 'wholeness'), spots: [spot(rx + (narrow ? 12 : 34), ry - row * 0.2, 'start')] },
    ];
  }
  if (step === 3) {
    const r = 0.066 * u * 1.2;
    const [ex, ey] = project(look, -1.02, 0);
    const nx = project(look, 1.02, 0)[0];
    const top = project(look, 0, -1.02)[1];
    const mouth = project(look, 0, 1.0)[1];
    /* on a wide picture the names stand outside the white circle, on a small one along their rivers */
    const small = w < 620;
    const under = ey + r + size + 6;
    const beside = ey + 0.036 * u + size;
    /* the name of the fourth river stays above the white circle */
    const mouthX = cx + r + (narrow ? 5 : 14);
    const mouthY = narrow
      ? Math.min(mouth - 0.088 * u, frontOf(look, GATE_CIRCLE, mouthX + estimateTextWidth('mouth', size)) - row - size * 0.26 - 6, frontOf(look, GATE_CIRCLE, mouthX + estimateTextWidth('Euphrates,', size)) - size * 0.26 - 5)
      : Math.min(mouth - 0.026 * u, frontOf(look, GATE_CIRCLE, mouthX + estimateTextWidth('Euphrates, mouth', size)) - size * 0.26 - 7);
    return [
      { key: 'adam', lines: narrow ? lines(INK, 'the Original', 'Man, Adam') : lines(INK, 'the Original Man, Adam'), spots: [spot(edge, narrow ? 17 : 28, 'start')] },
      { key: 'eden', lines: narrow ? lines(GOLD, 'Eden,', 'the brain') : lines(GOLD, 'Eden, the brain'), spots: [spot(cx + (narrow ? 0.1 : 0.095) * u, cy - look.stone * 0.73 + size * 0.33 - (narrow ? row / 2 : 0), 'start')] },
      { key: 'pison', lines: lines(INK, 'Pison, sight'), spots: [spot(cx + r * (narrow ? 0.95 : 1) + (narrow ? 5 : 12), Math.max(size + 6, top - r * (narrow ? 0.5 : 0.28)), 'start')] },
      { key: 'gihon', lines: small ? lines(INK, 'Gihon, hearing') : lines(INK, 'Gihon,', 'hearing'), spots: [small ? spot(ex + r + 1, beside, 'start') : spot(edge, under, 'start')] },
      { key: 'tigris', lines: small ? lines(INK, 'Tigris, smell') : lines(INK, 'Tigris,', 'smell'), spots: [small ? spot(nx - r - 1, beside, 'end') : spot(w - edge, under, 'end')] },
      { key: 'mouth', lines: narrow ? lines(GOLD, 'Euphrates,', 'mouth') : lines(GOLD, 'Euphrates, mouth'), spots: [spot(mouthX, mouthY, 'start')] },
      { key: 'prayer', lines: lines(GOLD, 'prayer goes out'), spots: [spot(cx - (narrow ? 0.155 : 0.17) * u, low, 'end')] },
      { key: 'food', lines: lines(GOLD, 'food comes in'), spots: [spot(cx + (narrow ? 0.155 : 0.17) * u, low, 'start')] },
    ];
  }
  if (step === 4) {
    const [moses, zipporah, miriam, jethro] = familyOf(frame, look);
    const drop = size + (narrow ? 4 : 10);
    const top = cy - look.stone * 2.32;
    return [
      { key: 'one', lines: narrow ? lines(GOLD, 'the one divides:', 'consciousness begins') : lines(GOLD, 'the one divides: consciousness begins'), spots: [spot(cx, narrow ? 17 : Math.max(26, top - 34))] },
      { key: 'moses', lines: lines(INK, narrow ? 'Moses' : 'Moses, husband'), spots: [spot(moses.joint[0] - 9, moses.y + drop, 'end')] },
      { key: 'zipporah', lines: lines(INK, narrow ? 'Zipporah' : 'Zipporah, wife'), spots: [spot(zipporah.joint[0] + 9, zipporah.y + drop, 'start')] },
      { key: 'miriam', lines: lines(INK, narrow ? 'Miriam' : 'Miriam, sister'), spots: [spot(miriam.x, Math.min(low, miriam.y + drop))] },
      { key: 'jethro', lines: lines(INK, narrow ? 'Jethro' : 'Jethro, the wise old man'), spots: [spot(jethro.x, Math.min(low, jethro.y + drop))] },
      { key: 'square', lines: lines(INK, 'marriage quaternio'), spots: [spot(cx, miriam.joint[1] + drop)] },
      ...(narrow
        ? []
        : [
            { key: 'man', lines: lines(GOLD, 'man'), spots: [spot(cx - 0.093 * u, cy - look.stone * 1.8)] },
            { key: 'woman', lines: lines(GOLD, 'woman'), spots: [spot(cx + 0.093 * u, cy - look.stone * 1.8)] },
          ]),
    ];
  }
  const reach = (SPARKS[2][1] * u) / look.scale;
  const [sparkX, sparkY] = project(look, Math.sin(SPARKS[2][0]) * reach, Math.cos(SPARKS[2][0]) * reach);
  return [
    /* On a phone the second line would cross the moving light at the front of the circle. */
    { key: 'iota', lines: lines(GOLD, 'the Greek letter iota', 'the whole Man as a point'), spots: [spot(cx, narrow ? cy - 0.218 * u - row : cy + 0.038 * u + size)] },
    { key: 'spark', lines: lines(GOLD, narrow ? 'spark' : 'spark of light'), spots: [spot(sparkX, sparkY + 0.018 * u + size)] },
    { key: 'circles', lines: lines(INK, 'the soul circles its center (Plotinus)'), spots: [spot(cx + 0.135 * u, Math.min(low, cy + 0.268 * u + size))] },
  ];
}

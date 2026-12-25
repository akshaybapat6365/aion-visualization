/* Everything the picture says in words: labels, the line under the picture, and the descriptions of the steps. */

import { GOLD, INK, SOFT } from '../../sceneKit';
import type { Anchor, LabelLine } from '../../sceneKit';
import type { GuidedSceneNote } from '../../types';
import { smooth } from './engrave';
import type { Pt } from './engrave';

export interface Mark {
  key: string;
  wide: readonly LabelLine[];
  /** Shorter lines for a narrow picture; none leaves the label out there. */
  short: readonly LabelLine[];
  /** Places on the stage, best first. */
  spots: readonly (readonly [x: number, y: number, anchor: Anchor])[];
  /** Places for a narrow picture. */
  near?: readonly (readonly [x: number, y: number, anchor: Anchor])[];
  /** Distance between baselines in the stage when the lines straddle a detail. */
  nearLeading?: number;
  /** A thin line runs from the label to this place. */
  lead?: Pt;
  show?: number;
  optional?: boolean;
}

const QUIET = '#b4aea3';

const line = (text: string, color: string = INK, weight = 500): LabelLine => ({ text, color, weight });

interface Hints {
  /** Middle of the line of the fight. */
  fight: Pt;
  narrow: boolean;
}

export function marksOf(step: number, stage: { split: number; rise: number; series: number; climb: number; border: number }, hints: Hints): Mark[] {
  if (step === 0) {
    const up = smooth(0.7, 1, stage.rise);
    const gods = [line('Ugarit: Baal'), line('Bible: Yahweh')];
    const serpents = [line('Ugarit: Ltn'), line('Bible: Leviathan')];
    return [
      { key: 'god', wide: gods, short: gods, spots: [[640, 158, 'start'], [404, 92, 'end']], near: [[640, 148, 'start']] },
      { key: 'fight', wide: [line('the fight', GOLD, 600)], short: [line('the fight', GOLD, 600)], spots: [[426, 158, 'end'], [476, 250, 'start']], show: up },
      { key: 'serpent', wide: [...serpents, line('one serpent, seven heads', SOFT)], short: serpents, spots: [[470, 620, 'middle']], near: [[470, 628, 'middle']], show: up },
      { key: 'mountain', wide: [line('the mountain', QUIET)], short: [], spots: [[908, 404, 'middle'], [930, 330, 'middle']], optional: true },
      { key: 'sea', wide: [line('the sea', QUIET)], short: [line('the sea', QUIET)], spots: [[60, 660, 'middle']], near: [[70, 660, 'middle']], optional: true },
    ];
  }
  if (step === 1) {
    const two = smooth(0.72, 0.95, stage.split);
    const one = 1 - smooth(0.3, 0.6, stage.split);
    const [x, y] = hints.fight;
    return [
      { key: 'fight', wide: [line('the fight', GOLD, 600)], short: [line('the fight', GOLD, 600)], spots: two > 0.5 ? [[x - 20, y - 12, 'end'], [x + 34, y + 40, 'start']] : [[x - 16, y, 'end'], [x + 20, y, 'start']] },
      { key: 'god', wide: [line('the god')], short: [line('the god')], spots: [[612, 92, 'start'], [404, 92, 'end']] },
      { key: 'pull', wide: [line('pull it apart', GOLD, 600)], short: [line('pull it apart', GOLD, 600)], spots: [[470, 640, 'middle']], show: one },
      { key: 'leviathan', wide: [line('Leviathan', INK, 600), line('cold, the deep sea', SOFT)], short: [line('Leviathan', INK, 600), line('cold, the sea', SOFT)], spots: [[214, 632, 'middle']], show: two },
      { key: 'behemoth', wide: [line('Behemoth', INK, 600), line('warm, the mountains', SOFT)], short: [line('Behemoth', INK, 600), line('warm, mountains', SOFT)], spots: [[806, 534, 'middle']], near: [[800, 540, 'middle']], show: two },
      { key: 'shadow', wide: [line('his shadow', QUIET)], short: [line('his shadow', QUIET)], spots: [[282, 357, 'end']], near: [[282, 350, 'end']], show: two },
      { key: 'shadow-right', wide: [line('his shadow', QUIET)], short: [line('his shadow', QUIET)], spots: [[748, 262, 'start']], near: [[746, 258, 'start']], show: two },
    ];
  }
  if (step === 2) {
    const s = stage.series;
    const man = smooth(0.8, 0.98, s);
    return [
      { key: 'missing', wide: [line('the missing part:', GOLD, 600), line('the human element', GOLD, 600)], short: [line('the missing part:', GOLD, 600), line('the human element', GOLD, 600)], spots: [[640, 506, 'start']], near: [[626, 532, 'start']], show: man },
      { key: 'empty', wide: [line('an empty place', GOLD, 600)], short: [line('an empty place', GOLD, 600)], spots: [[640, 506, 'start']], near: [[626, 532, 'start']], show: 1 - smooth(0.6, 0.8, s) },
      { key: 'fish', wide: [line('fish')], short: [line('fish')], spots: [[118, 680, 'middle']], show: smooth(0.12, 0.3, s) },
      { key: 'animal', wide: [line('four-footed animal')], short: [line('animal')], spots: [[322, 680, 'middle']], show: smooth(0.4, 0.6, s) },
      { key: 'man', wide: [line('man from the sea')], short: [line('man')], spots: [[540, 680, 'middle']], show: man },
      { key: 'leviathan', wide: [line('Leviathan', QUIET)], short: [line('Leviathan', QUIET)], spots: [[120, 286, 'middle']] },
      { key: 'behemoth', wide: [line('Behemoth', QUIET)], short: [line('Behemoth', QUIET)], spots: [[862, 264, 'middle']] },
    ];
  }
  if (step === 3) {
    const holy = 1 - smooth(0.93, 0.965, stage.border);
    const low = smooth(0.035, 0.07, stage.border);
    return [
      { key: 'pools', wide: [line('sacred in the pools', GOLD, 600), line('of Atargatis, worshipped', GOLD, 600), line('in some towns', GOLD, 600)], short: [line('sacred in the', GOLD, 600), line('temple pools', GOLD, 600)], spots: [[648, 64, 'end']], near: [[656, 60, 'end']], show: holy },
      { key: 'unclean', wide: [line('unclean for the', SOFT, 600), line('priests, hated', SOFT, 600)], short: [line('unclean for', SOFT, 600), line('the priests', SOFT, 600)], spots: [[40, 64, 'start']], near: [[24, 60, 'start']], show: low },
      { key: 'soul', wide: [line('a mummy, and above it a hated fish'), line('in the place of the soul')], short: [line('mummy, and a fish in'), line('the place of the soul')], spots: [[506, 636, 'start']] },
    ];
  }
  if (step === 4) {
    const up = smooth(0.9, 1, stage.climb);
    const osiris = [line('Osiris', INK, 600), line('like Yahweh', QUIET)];
    const pair = [line('like Behemoth and Leviathan', QUIET)];
    return [
      { key: 'osiris', wide: osiris, short: osiris, spots: [[592, 104, 'start']], show: up },
      { key: 'sky', wide: [line('the sky, a plate on four pillars', SOFT)], short: [line('the sky, on four pillars', SOFT)], spots: [[120, 176, 'start']], near: [[60, 176, 'start']] },
      { key: 'set', wide: [line('Set, night', SOFT, 600)], short: [line('Set,', SOFT, 600), line('night', SOFT, 600)], spots: [[390, 352, 'end']], near: [[391, 304, 'end']] },
      { key: 'horus', wide: [line('Heru-ur, day', INK, 600)], short: [line('Heru-ur,', INK, 600), line('day', INK, 600)], spots: [[610, 352, 'start']], near: [[603, 304, 'start']] },
      { key: 'ladder', wide: [line('ladder', GOLD, 600)], short: [line('ladder', GOLD, 600)], spots: [[594, 306, 'start']], near: [[610, 553, 'start']] },
      { key: 'pair', wide: pair, short: pair, spots: [[500, 655, 'middle']], near: [[500, 670, 'middle']] },
    ];
  }
  const pole = [line('the north:', GOLD, 600), line('the Pole', GOLD, 600)];
  return [
    { key: 'pole', wide: pole, short: pole, spots: [[500, 219, 'middle']], near: [[500, 259, 'middle']], nearLeading: 83 },
    { key: 'gods', wide: [line('seat of the highest gods', GOLD, 600)], short: [line('seat of the', GOLD, 600), line('highest gods', GOLD, 600)], spots: [[760, 120, 'start'], [740, 120, 'start']], near: [[716, 90, 'start']], lead: [512, 280] },
    { key: 'evil', wide: [line('home of evil', SOFT, 600)], short: [line('home of evil', SOFT, 600)], spots: [[760, 452, 'start'], [740, 452, 'start']], near: [[728, 452, 'start']], lead: [512, 296] },
    { key: 'fish', wide: [line('Qazvini: a fish'), line('around the Pole')], short: [line('Qazvini:'), line('a fish around'), line('the Pole')], spots: [[60, 120, 'start']], near: [[24, 70, 'start']] },
    { key: 'flame', wide: [line('alchemy: the love of God'), line('in hell-fire')], short: [line('the love of God'), line('in hell-fire')], spots: [[580, 612, 'start']], near: [[590, 582, 'start']] },
  ];
}

/* ---------- the control and the line under the picture ---------- */

export const ACTS: readonly { label: string; aria: string; seconds: number }[] = [
  { label: 'Out of the sea', aria: 'How far the serpent has risen out of the sea', seconds: 2 },
  { label: 'Pull apart', aria: 'How far the serpent is pulled apart', seconds: 2.4 },
  { label: 'Come ashore', aria: 'Fish, four-footed animal and man come out of the sea', seconds: 3 },
  { label: 'Move the border', aria: 'Where the border between the honored and the avoided part of the fish lies', seconds: 3 },
  { label: 'Up the ladder', aria: 'How far Osiris has climbed', seconds: 2.4 },
  { label: 'Turn the sky', aria: 'How far the sky has turned around the Pole', seconds: 9 },
];

export const READOUTS: readonly ((value: number) => readonly [string, string])[] = [
  (v) => (v < 0.55 ? ['The sea stirs', 'Seven heads come up out of the water.'] : ['God and serpent', 'The gold line of the fight joins the one god and the one serpent.']),
  (v) =>
    v < 0.36
      ? ['Still one', 'The serpent strains, and the line of the fight still goes up to the god.']
      : v < 0.86
        ? ['It tears', 'The coils give way, and the line of the fight lets go of the god.']
        : ['Two beasts', 'Fish and bull now fight each other. The god stands apart, but his shadow lies on both.'],
  (v) =>
    v < 0.12
      ? ['A gap', 'Between the two beasts an outline is empty.']
      : v < 0.4
        ? ['First a fish', 'Cold-blooded, it comes out of the sea first.']
        : v < 0.86
          ? ['Then an animal', 'Warm-blooded and on four feet, it follows the fish.']
          : ['Then a man', 'He walks ashore and fits the empty place.'],
  (v) =>
    v < 0.05
      ? ['All holy', 'Seen from the temple, the whole fish shines.']
      : v > 0.95
        ? ['All unclean', 'Seen by the priests, the whole fish is to be avoided.']
        : ['Holy and unclean', 'One and the same fish: one part shines at the temple pool, the other part is avoided.'],
  (v) => (v < 0.9 ? ['On the ladder', 'The two enemies hold it together while Osiris rises.'] : ['Osiris in the sky', 'Two enemies in one body have helped him up the ladder.']),
  () => ['One point', 'The sky turns and the Pole stays: seat of the highest gods and home of evil.'],
];

export const STEP_SUMMARIES: readonly string[] = [
  'A god in a long robe stands on storm clouds with one arm raised. Below him a serpent with seven heads rises from the sea in great coils. A gold line joins the hand of the god and the middle head. In the texts of Ugarit, Baal fights Ltn. In the Bible, Yahweh fights Leviathan.',
  'The serpent can be pulled apart. Its left half becomes a great sea fish, Leviathan, and its right half a bull on the mountain, Behemoth. The gold line of the fight then runs between the two beasts. The god lowers his arm, but faint rays lead to his shadow on each flank, where the arm is still raised.',
  'The two beasts have moved apart and turned gray. An empty human outline between them marks the missing part, the human element. A fish, a four-footed animal and a man come out of the sea one after the other, and the man fits the outline.',
  'One great fish lies in the water. A worshipper raises both open hands toward its gold head. A priest turns away from its gray tail toward the gate, holding one palm out behind him. Above a mummy on a bier floats a small fish, also gray and gold. This hated fish takes the place of the soul.',
  'Osiris stands on the sky, a square plate on four pillars. Below him one body with two heads grips both rails of the gold ladder he has climbed. The dark half is Set, god of the night, the bright half Heru-ur, god of the day. They belong to Osiris as the faint fish and bull behind them, Leviathan and Behemoth, belong to Yahweh.',
  'The night sky turns around one gold point, the Pole in the north. Stars form a fish with a bright eye and a forked tail curving around it. The same point is the seat of the highest gods and the home of evil. Below, a flame with a gold core burns on a flat shore: the alchemists’ image of the love of God in hell-fire.',
];

export const NOTES: readonly GuidedSceneNote[] = [
  {
    label: 'The beasts',
    text: 'Leviathan as a serpent with seven heads follows the texts from Ugarit that Jung cites, and the fish and the bull follow the later Jewish legends. The way they are drawn here is free.',
  },
  {
    label: 'Set and Heru-ur',
    text: 'Set has the head of the unknown animal that Egyptian art gives him, and Heru-ur the head of a falcon. That gray stands for night and ivory for day is a choice of this picture.',
  },
  {
    label: 'The fish around the Pole',
    text: 'The stars show the shape that Qazvini describes and not measured places in the sky. The direction in which they turn is that of the northern sky.',
  },
];

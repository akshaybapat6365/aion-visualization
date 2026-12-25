import './lighthouse.css';

import { BLACK, GOLD, LABEL_FONT, LabelField, Layer, SOFT, SVG_NS, ease, followPointer } from '../../sceneKit';
import type { Box, LabelLine, Spot } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { LEAP, LEDGES, PULL_STEP, STEP_COUNT, chestAt, deepOf, frameOf, looksOf, onScreen, presence, swimAt } from './compose';
import type { Frame, Look } from './compose';
import { clamp, lerp, smooth } from './engrave';
import type { Pt } from './engrave';
import { labelsOf } from './labels';
import type { LabelSpec } from './labels';
import { paintScene } from './paint';
import { Workshop } from './sheets';
import { stockOf } from './stock';
import type { Stock } from './stock';
import { Tackle, tellOf } from './tackle';
import type { Find } from './tackle';

const TWEEN_MS = 1200;
/** Seconds after which the story of a step has come to its end. */
const TOLD = 5;

type Words = readonly [string, string];

const READOUTS: readonly Words[] = [
  ['One small light.', 'What it reaches and ties to itself is conscious. The chest under the water is not.'],
  ['How small the top is.', 'Outside waits an unknown world, below an unknown mountain.'],
  ['', ''],
  ['One line around everything.', 'Firm above the water, dotted below, because nobody can know it all.'],
  ['Two limits on the will.', 'The keeper aims left, but the self and the wave turn the light upward.'],
  ['Many lights, one ground.', 'Each mountain has its own slopes, and all stand on one gold ground.'],
];

const SUMMARIES: readonly string[] = [
  'Night at sea, the water cut open like a slice. The lamp of a small lighthouse is the ego, and its wide round light is the field of consciousness. In it shine a gull, for a thought, and a sailing boat, for a wish, each tied to the lamp by a gold line. A gray chest under the water has no line: it is not conscious.',
  'The view draws back, and the lighthouse is small. The edge of its light is a dotted gold line that moves outward. Beyond it lie a far coast and a dark ship, the unknown world outside. Under the tower an enormous mountain comes out of the dark, the unconscious inside.',
  'The rock under the tower is split in two. On the left is the body: pulses rise from a heart, but only one reaches the surface. On the right is the mind: a chest to pull up at will, a fish that leaps up uninvited and a dotted shape that never leaves its cave.',
  'A gold line, the self, encloses tower and mountain, firm above the water and dotted below. The tower, the ego, is only a part. Through a glass-bottomed tube a woman in a boat sees a sleeping face in the mountain, as others see in us what we cannot.',
  'The keeper is free to aim the light, here to the left. But a gold force, the self, strikes the foot of the tower, and a wave, the outer world, hits it from the right. The beam swings up and to the right.',
  'To the left and right stand other islands with towers and lights of their own, other people. Each has its own mountain under the water, the personal unconscious. All of them stand on one gold ground, the collective unconscious, which runs past both edges.',
];

const GRIPS: readonly string[] = ['Chest in shallow water', 'Old fish on the second ledge', 'Dotted shape in the deep'];

/** Explanations for the notes under the picture. */
export const notes: readonly GuidedSceneNote[] = [
  { label: 'The lamp', text: 'The ego, the “I” to which everything conscious is tied. It is the center of the light, not the whole of it.' },
  { label: 'The surface of the water', text: 'The threshold of consciousness. What the light reaches is known, what lies under water is not.' },
  { label: 'The mountain', text: 'The rest of the person. Tower and mountain are one whole, and together they are the self.' },
  { label: 'Chest, fish and dotted shape', text: 'Jung’s three groups of unconscious contents: what can be recalled at will, what breaks in uninvited, and what can never become conscious and is only inferred.' },
  { label: 'The woman in the boat', text: 'Other people. They can see qualities in us that we cannot see ourselves.' },
  { label: 'The gold ground', text: 'The collective unconscious, the same in everyone. Jung offers it as a hypothesis.' },
];

const lighthouseScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let step = clamp(Math.round(options.initialStep ?? 0), 0, STEP_COUNT - 1);

  let frame: Frame = frameOf(640, 460);
  let looks: Look[] = looksOf(frame);
  let look: Look = { ...looks[step] };
  let stock: Stock = { cells: new Map(), parts: new Map() };
  /** Room of the words of each step. */
  let rooms: Box[][] = [];
  let raised = false;
  let fishPassage = Infinity;
  const shop = new Workshop();
  const tackle = new Tackle();

  let tween: { from: Look; to: Look; start: number } | null = null;
  let labelShare = 1;
  let leaving: { step: number; from: number; share: number } | null = null;
  const story: number[] = Array.from({ length: STEP_COUNT }, () => 0);
  let seconds = 0;
  /** The lamp opens its field once, at the start. */
  let opening = 1;
  /** The mountain has come out of the dark. */
  let risen = 1;
  /** When the fish next comes by itself, in seconds of the third step. */
  let visit = Number.POSITIVE_INFINITY;
  /** The thing in the visitor's hand. */
  let pulled: Find | null = null;
  let pressed = 0;
  let told = '';

  let raf = 0;
  let last = 0;
  let visible = true;
  let disposed = false;
  let pixels = 1;

  /* ---------- structure ---------- */

  const root = document.createElement('div');
  root.className = 'lighthouse';
  const picture = document.createElement('div');
  picture.className = 'lighthouse__picture';
  const canvas = document.createElement('canvas');
  canvas.className = 'lighthouse__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', 'lighthouse__svg');
  svg.setAttribute('font-family', LABEL_FONT);
  const layers = Array.from({ length: STEP_COUNT }, (_, index) => new Layer(svg, `step-${index + 1}`));
  const grips = GRIPS.map((name, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lighthouse__grip';
    button.dataset.find = String(index);
    button.setAttribute('aria-label', name);
    const number = document.createElement('span');
    number.className = 'lighthouse__number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = String(index + 1);
    button.append(number);
    return { button, number };
  });
  picture.append(canvas, svg, ...grips.map(({ button }) => button));
  const line = document.createElement('p');
  line.className = 'lighthouse__line';
  line.setAttribute('aria-live', 'polite');
  const lineName = document.createElement('strong');
  const lineText = document.createElement('span');
  line.append(lineName, ' ', lineText);
  root.append(picture, line);
  host.appendChild(root);

  /** Without a drawing surface the labels, the grips and the sentence still work. */
  const context = typeof CanvasRenderingContext2D !== 'undefined' ? canvas.getContext('2d') : null;
  const moving = (): boolean => !reducedMotion && typeof requestAnimationFrame === 'function';

  /* ---------- size ---------- */

  /** The drawings of the coming steps, the next ones first. A plate has no other step. */
  function plan(): void {
    if (options.plate) return;
    shop.plan([step, step + 1, step - 1, step + 2, step + 3, step - 2, step - 3, step + 4, step + 5, step - 4, step - 5]);
  }

  function layout(): void {
    const width = picture.clientWidth || 640;
    const height = picture.clientHeight || 460;
    frame = frameOf(width, height);
    looks = looksOf(frame);
    raised = false;
    tackle.fit(deepOf(frame));
    pixels = options.pixelRatio ?? Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    rooms = layers.map((layer, index) => place(layer, labelsOf(index, frame, looks[index], raised)));
    if (context) {
      stock = stockOf(frame);
      shop.set(stock.cells, pixels);
      plan();
    }
  }

  /* ---------- words ---------- */

  function write(layer: Layer, key: string, { text, color, weight = 400 }: LabelLine, { x, y, anchor }: Spot): void {
    const node = layer.shape(`label-${key}`, 'text', {
      x,
      y,
      fill: color ?? SOFT,
      'font-size': frame.size,
      'font-weight': weight,
      'text-anchor': anchor,
      stroke: BLACK,
      'stroke-width': frame.narrow ? 5 : 7,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      'xml:space': 'preserve',
      'data-label': key,
    });
    if (node.textContent === text) return;
    const numbered = /^(\d)(\s.+)$/.exec(text);
    if (!numbered) {
      node.textContent = text;
      return;
    }
    /* the number of a grip has its color in the words too */
    const number = document.createElementNS(SVG_NS, 'tspan');
    number.setAttribute('fill', GOLD);
    number.setAttribute('font-weight', '600');
    number.textContent = numbered[1];
    node.replaceChildren(number, numbered[2]);
  }

  /** Puts the words of one step into their places and says which room they take. */
  function place(layer: Layer, specs: readonly LabelSpec[]): Box[] {
    const taken: Box[] = [];
    const field = new LabelField();
    const { width, height, narrow, size, row } = frame;
    field.reset(width, height, narrow ? 4 : 8);
    let plaque = { x0: 0, y0: 0, x1: 0, y1: 0 };
    layer.begin();
    for (const { key, lines, spots, leader, frame: border } of specs) {
      let best = spots[0];
      let least = Number.POSITIVE_INFINITY;
      spots.forEach((spot, order) => {
        const cost = field.cost(field.boxOf(lines, size, row, spot)) + order * 0.01;
        if (cost < least) {
          least = cost;
          best = spot;
        }
      });
      best = field.clamp(field.boxOf(lines, size, row, best), best);
      const box = field.boxOf(lines, size, row, best);
      if (key === 'mind') fishPassage = box.x0;
      if (key === 'recall' && !raised) fishPassage = Math.min(fishPassage, box.x0);
      taken.push(box);
      field.block({ x0: box.x0 - 6, y0: box.y0 - 1, x1: box.x1 + 6, y1: box.y1 + 1 });
      if (leader) {
        leader(box).forEach(([from, to], index) => {
          const ends = { x1: from[0], y1: from[1], x2: to[0], y2: to[1] };
          layer.shape(`under-${key}-${index}`, 'line', { ...ends, stroke: BLACK, 'stroke-width': 4 });
          layer.shape(`line-${key}-${index}`, 'line', { ...ends, stroke: SOFT, 'stroke-width': 1 });
        });
      }
      if (border === 'plaque') {
        const [x0, y0, x1, y1] = [box.x0 - (narrow ? 8 : 15), box.y0 - (narrow ? 5 : 9), box.x1 + (narrow ? 8 : 15), box.y1 + (narrow ? 5 : 9)];
        const n = narrow ? 5 : 7;
        layer.shape(`plaque-${key}`, 'path', {
          d: `M${x0 + n} ${y0}H${x1 - n}L${x1} ${y0 + n}V${y1 - n}L${x1 - n} ${y1}H${x0 + n}L${x0} ${y1 - n}V${y0 + n}Z`,
          fill: BLACK,
          stroke: GOLD,
          'stroke-width': 1.3,
          'stroke-linejoin': 'round',
        });
        plaque = { x0, y0, x1, y1 };
      } else if (border === 'tag') {
        /* a paper tag with a hole for the string on which it hangs */
        const [x0, y0, x1, y1] = [box.x0 - 8, box.y0 - 4, box.x1 + 9, box.y1 + 4];
        const middle = (y0 + y1) / 2;
        const from: Pt = narrow ? [x0 - 30, plaque.y1] : [plaque.x1, plaque.y0 + 9];
        const bend: Pt = narrow ? [x0 - 27, middle + 3] : [(plaque.x1 + x0) / 2, middle + 4];
        layer.shape(`tag-${key}`, 'path', { d: `M${x0} ${y0}L${x1} ${y0}L${x1} ${y1}L${x0} ${y1}L${x0 - 9} ${middle}Z`, fill: BLACK, stroke: SOFT, 'stroke-width': 1.2, 'stroke-linejoin': 'round' });
        for (const [name, color, wide] of [['back', BLACK, 4.5], ['string', SOFT, 1.1]] as const) {
          layer.shape(`${name}-${key}`, 'path', { d: `M${from[0]} ${from[1]}Q${bend[0]} ${bend[1]} ${x0 - 1.5} ${middle}`, fill: 'none', stroke: color, 'stroke-width': wide });
        }
        layer.shape(`hole-${key}`, 'circle', { cx: x0 - 1.5, cy: middle, r: 1.7, fill: BLACK, stroke: SOFT, 'stroke-width': 1 });
      }
      lines.forEach((entry, index) => write(layer, index ? `${key}-${index + 1}` : key, entry, { ...best, y: best.y + index * row }));
    }
    layer.end();
    return taken;
  }

  /** Room of a grip on the screen: the thing with its number. */
  function gripBox(find: Find): { x0: number; y0: number; x1: number; y1: number; nx: number; ny: number; seen: number } {
    const { boost, prize, narrow } = frame;
    const s = look.s;
    const badge = narrow ? 11 : 13;
    const deep = deepOf(frame);
    const [wide, high] = [[17 * prize * s, 22 * prize * s], [43 * boost * s, 40 * boost * s], [(narrow ? 42 : 36) * s, 42 * s]][find];
    const swim = find === 1 ? swimAt(tackle.leap, deep.fish) : null;
    const middle = swim?.at ?? (find === 0 ? chestAt(tackle.chest) : LEDGES[2]);
    const [x, y] = onScreen(look, middle);
    const low = find === 1 ? y + high * 0.5 : y + 6;
    let nx = x + wide + badge + (narrow ? 1 : 4);
    let ny = low - badge + 3;
    if (find === 0 && s < 0.8) {
      /* Swing below the chest, clear of the rope even during the short introductory tug. */
      const turn = 1.95 * smooth(0.45, 0.24, tackle.chest);
      nx = x + (nx - x) * Math.cos(turn);
      ny += (badge + 11) * Math.sin(turn);
    } else if (find === 1) {
      /* Follow the fish around the arc, keeping the number clear of its fins and the lamp. */
      const flying = tackle.leap >= 0 && tackle.leap < LEAP;
      const ledgeOffset = 17 * s + badge + 2;
      if (flying) {
        const rising = middle[0] > 0;
        const turn = rising ? smooth(0, -94, middle[1]) : 1 + smooth(0, -180, middle[0]);
        const trail = lerp(high / 2, wide, smooth(0, 0.2, tackle.leap)) + badge + 3;
        nx = x + Math.sin(turn * Math.PI / 2) * trail - ledgeOffset * smooth(0.2, 0, tackle.leap);
        ny = Math.max(badge + 4, y + Math.cos(turn * Math.PI / 2) * trail);
        if (rising) nx = lerp(nx, Math.min(nx, fishPassage - badge - 3), smooth(look.y - badge * 2, look.y, ny) * smooth(0, 0.3, tackle.leap));
      } else {
        /* At rest the number sits left of the rope to the cave. */
        nx = Math.min(x - ledgeOffset, look.x + 224 * s);
        ny = low + badge + 4;
      }
    } else if (find === 2) {
      nx = x - wide - badge - 1;
      ny = onScreen(look, deep.unknown)[1];
    }
    const top = Math.min(low - high - 6, ny - badge - 3);
    const least = 46;
    const x0 = Math.min(x - wide - 4, nx - badge - 3);
    const x1 = Math.max(x + wide + 4, nx + badge + 3, x0 + least);
    const bottom = Math.max(low, ny + badge + 3);
    const more = Math.max(0, (least - (bottom - top)) / 2);
    return { x0, y0: top - more, x1, y1: bottom + more, nx, ny, seen: swim?.seen ?? 1 };
  }

  function updateGrips(): void {
    const shown = step === PULL_STEP && !tween;
    const aboveLedge = tackle.chest > 0.44 && tackle.target === 0;
    if (shown && !frame.narrow && aboveLedge !== raised) {
      raised = aboveLedge;
      rooms[step] = place(layers[step], labelsOf(step, frame, look, raised));
    }
    grips.forEach(({ button, number }, index) => {
      button.hidden = !shown;
      if (!shown) return;
      const { x0, y0, x1, y1, nx, ny, seen } = gripBox(index as Find);
      button.style.transform = `translate(${Math.round(x0 * 10) / 10}px, ${Math.round(y0 * 10) / 10}px)`;
      button.style.width = `${Math.round(x1 - x0)}px`;
      button.style.height = `${Math.round(y1 - y0)}px`;
      const half = frame.narrow ? 11 : 13;
      number.style.left = `${Math.round((nx - x0 - half) * 10) / 10}px`;
      number.style.top = `${Math.round((ny - y0 - half) * 10) / 10}px`;
      if (index === 1) number.style.opacity = String(seen);
      button.classList.toggle('is-held', pulled === index);
    });
    grips[0].button.setAttribute('aria-label', tackle.chest > 0.9 ? 'Chest on the rock: let it sink back' : `${GRIPS[0]}: pull it up`);
    grips[1].button.setAttribute('aria-label', `${GRIPS[1]}: pull it up`);
    grips[2].button.setAttribute('aria-label', `${GRIPS[2]}: pull it up`);
  }

  function updateWords(): void {
    const words = step === PULL_STEP ? tellOf(tackle) : READOUTS[step];
    const key = words.join(' ');
    if (key !== told) {
      told = key;
      [lineName.textContent, lineText.textContent] = words;
    }
    if (root.dataset.step !== String(step + 1)) {
      root.dataset.step = String(step + 1);
      svg.setAttribute('aria-label', SUMMARIES[step]);
    }
    updateGrips();
  }

  /* ---------- time ---------- */

  function paint(whole = false): void {
    if (context) {
      context.setTransform(pixels, 0, 0, pixels, 0, 0);
      context.globalAlpha = 1;
      context.clearRect(0, 0, frame.width, frame.height);
      context.imageSmoothingQuality = 'high';
      const now = whole || !moving();
      /* on a plate no words need room among the stars */
      const words = options.plate ? [] : rooms[step];
      paintScene({ ctx: context, frame, look, seconds, story, tackle, opening, risen, words, parts: stock.parts, sheet: (name) => shop.get(name, now) });
    }
    layers.forEach((layer, index) => layer.show(index === step ? labelShare : leaving?.step === index ? leaving.share : 0));
    updateWords();
  }

  function advance(now: number, delta: number): void {
    seconds += delta;
    if (opening < 1) opening = Math.min(1, opening + delta / 1.5);
    if (look.rest < 0.001) risen = 0;
    else if (risen < 1) risen = Math.min(1, risen + delta / 1.7);
    story[step] = Math.min(99, story[step] + delta);
    if (tween) {
      if (tween.start < 0) tween.start = now;
      const t = clamp((now - tween.start) / TWEEN_MS);
      const { from, to } = tween;
      const part = ease(t);
      for (const key of Object.keys(to) as (keyof Look)[]) look[key] = lerp(from[key], to[key], part);
      /* the camera draws back in even ratios, not in even steps */
      look.s = Math.exp(lerp(Math.log(from.s), Math.log(to.s), part));
      labelShare = clamp((t - 0.7) / 0.3);
      if (leaving) leaving.share = leaving.from * clamp(1 - t / 0.2);
      if (t >= 1) {
        look = { ...to };
        tween = null;
        leaving = null;
        labelShare = 1;
      }
    } else if (labelShare < 1) labelShare = Math.min(1, labelShare + delta / 0.35);
    presence(look).forEach((share, index) => {
      if (index !== step && share < 0.001) story[index] = 0;
    });
    if (look.bases > 0.001) {
      if (step === PULL_STEP && story[PULL_STEP] > 1.5 && story[PULL_STEP] - delta <= 1.5) tackle.tug();
      if (step === PULL_STEP && story[PULL_STEP] >= visit) {
        visit = Number.POSITIVE_INFINITY;
        tackle.uninvited();
      }
      tackle.advance(delta);
    }
  }

  const calm = (): boolean => !tween && pulled === null && opening >= 1 && risen >= (look.rest > 0 ? 1 : 0) && story[step] > TOLD && !(step === PULL_STEP && tackle.busy);

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    /* after a pause the first picture follows at once */
    const gap = last ? (now - last) / 1000 : 0.034;
    /* at rest thirty pictures a second are enough */
    if (!calm() || gap >= 0.03) {
      last = now;
      advance(now, Math.min(0.05, gap));
      paint();
    }
    /* what the other steps need is made early and in small portions */
    if (shop.waiting) shop.work(tween || pulled !== null ? 4 : 8);
    if (visible) request();
  }

  function request(): void {
    if (raf || disposed || !moving()) return;
    raf = requestAnimationFrame(onFrame);
  }

  /** The finished state of the step, without the way there. */
  function rest(): void {
    tween = null;
    leaving = null;
    hand.drop();
    look = { ...looks[step] };
    labelShare = 1;
    opening = 1;
    risen = 1;
    story.fill(0);
    story[step] = 99;
    visit = Number.POSITIVE_INFINITY;
    if (!moving()) seconds = 0;
    tackle.begin(!moving());
  }

  function goTo(index: number): void {
    const before = step;
    step = clamp(Math.round(index), 0, STEP_COUNT - 1);
    hand.drop();
    if (!moving()) {
      rest();
      paint();
      return;
    }
    leaving = { step: before, from: labelShare, share: labelShare };
    labelShare = 0;
    if (presence(look)[step] < 0.05) {
      story[step] = 0;
      if (step === PULL_STEP) tackle.begin(false);
    }
    /* when nobody pulls for a while, the fish shows itself once */
    if (step === PULL_STEP) visit = 9;
    tween = { from: { ...look }, to: looks[step], start: -1 };
    plan();
    updateWords();
    request();
  }

  /* ---------- the rope in the visitor's hand ---------- */

  const findOf = (event: Event): Find => Number((event.currentTarget as HTMLElement).dataset.find) as Find;

  /** A pull that runs by itself. */
  function pull(find: Find): void {
    visit = Number.POSITIVE_INFINITY;
    if (moving()) {
      tackle.pull(find);
      /* while one thing comes when it is called, another comes when it wants */
      if (find === 0 && tackle.story === 'chest-up') visit = story[PULL_STEP] + 7;
      request();
    } else tackle.jump(find);
    updateWords();
    if (!moving()) paint();
  }

  const hand = followPointer(picture, {
    press(event) {
      const button = (event.target as Element).closest<HTMLElement>('.lighthouse__grip');
      if (!button || step !== PULL_STEP || tween) return null;
      pulled = Number(button.dataset.find) as Find;
      root.classList.add('is-pulling');
      updateGrips();
      return { find: pulled, y: event.clientY, moved: false };
    },
    move(event, held) {
      const rise = held.y - event.clientY;
      if (!held.moved) {
        if (Math.abs(rise) < 5) return;
        held.moved = true;
        if (moving()) {
          visit = Number.POSITIVE_INFINITY;
          tackle.grab(held.find);
        }
      }
      if (moving()) {
        tackle.move(rise / look.s);
        updateWords();
        request();
      }
    },
    release({ find, moved }, up) {
      pulled = null;
      root.classList.remove('is-pulling');
      if (disposed) return;
      if (up) pressed = up.timeStamp;
      if (up && (!moved || !moving())) pull(find);
      else if (moving()) {
        tackle.release();
        if (find === 0 && tackle.story === 'chest-up') visit = story[PULL_STEP] + 7;
        request();
      }
      updateWords();
    },
  });

  /** Keys and reading aids press the button without a pointer. */
  function onClick(event: MouseEvent): void {
    if (step !== PULL_STEP || (pressed && event.timeStamp - pressed < 600 && event.detail > 0)) return;
    pull(findOf(event));
  }

  function onKey(event: KeyboardEvent): void {
    if (step !== PULL_STEP || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    const find = findOf(event);
    const up = tackle.chest > 0.9 && find === 0;
    if (event.key === 'ArrowUp' ? !up : up) pull(find);
  }

  for (const { button } of grips) {
    button.addEventListener('click', onClick);
    button.addEventListener('keydown', onKey);
  }

  /* ---------- the page around it ---------- */

  function onResize(): void {
    if (disposed) return;
    layout();
    rest();
    paint(true);
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      if (picture.clientWidth === frame.width && picture.clientHeight === frame.height) return;
      onResize();
    });
    observer.observe(picture);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  /** The sea rests while the picture is out of sight. */
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      last = 0;
      if (visible) request();
    });
    sight.observe(picture);
  }

  layout();
  rest();
  if (step === 0 && moving()) {
    /* at the start it is dark, and the lamp is lit */
    story[0] = 0;
    opening = 0;
    labelShare = 0;
  }
  paint(true);
  request();

  return {
    setStep(index: number): void {
      if (disposed || index === step) return;
      goTo(index);
    },
    setReducedMotion(flag: boolean): void {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      if (flag) {
        if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
        raf = 0;
        rest();
        paint();
      } else {
        if (step === PULL_STEP) tackle.begin(false);
        request();
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tween = null;
      hand.dispose();
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      sight?.disconnect();
      for (const { button } of grips) {
        button.removeEventListener('click', onClick);
        button.removeEventListener('keydown', onKey);
      }
      shop.clear();
      canvas.width = 0;
      canvas.height = 0;
      root.remove();
    },
  };
};

export default lighthouseScene;

import './aion.css';

import { BLACK, GOLD, SVG_NS, followPointer } from '../../sceneKit';
import type { GuidedSceneFactory, GuidedSceneNote } from '../../types';
import { Plate, TAU, chance, clamp, smooth } from './engrave';
import type { Palette } from './engrave';
import { frameOf } from './frame';
import type { Frame } from './frame';
import { bodyOf, coils, frontOf } from './god';
import { HEAD, lids } from './lion';
import { FIELD, INNER, OUTER, SIGN_COUNT, goldPlate, skyPlate, wheelPlate } from './wheel';
import { JOINT, wings } from './wings';
import { lineOf, wordsOf } from './words';

const STEP = 360 / SIGN_COUNT;
/** Degrees in a second: the wheel goes round once in about twenty minutes. */
const DRIFT = -0.3;
/** Milliseconds of rest before the wheel moves on by itself. */
const REST = 6500;
/** One breath of the serpent in milliseconds, and the number of pictures it is made of. */
const BREATH_LONG = 6200;
const BREATH_PARTS = 48;
/** Room in points for the pictures of one breath that are kept; larger pictures are drawn anew each time. */
const BREATH_ROOM = 8_000_000;

const SUMMARY =
  'An engraved plate. A man with the head of a lion stands upright on a globe that is crossed by two bands. He has four wings and holds a key and a long staff before his chest. A great serpent winds round him in six coils and lays its head on his brow. Behind him stands the wheel of the zodiac with its twelve signs.';
const CAPTION = "The Mithraic god Aion, after the Roman statue that opens Jung’s book.";

export const notes: readonly GuidedSceneNote[] = [
  {
    label: 'Picture',
    text: 'The god follows the Roman statue of the 2nd to 3rd century in the Vatican. The wheel of the zodiac stands round a similar god on a Roman relief in Modena.',
  },
];

const TONES = {
  /** What stands in front. */
  god: { line: '#f4f0e8', shade: '#bdb7aa' },
  wings: { line: '#b3ada0', shade: '#77726a' },
  wheel: { line: '#bdb7a9', shade: '#7d776c' },
  sky: { line: '#cfc8ba', shade: '#9a958b' },
} as const;

const paletteOf = (tone: keyof typeof TONES): Palette => ({ ...TONES[tone], accent: GOLD, accentShade: '#a98a2f', cover: BLACK, gap: BLACK });

/** A part of the picture on a canvas of its own. The box is given in units round the hub of the wheel. */
interface Sheet {
  canvas: HTMLCanvasElement;
  /** Draws what is laid out here; the drawing is only made when there is a surface for it. */
  draw(make: () => Plate, palette: Palette): void;
}

const nearest = (angle: number): number => ((Math.round(-angle / STEP) % SIGN_COUNT) + SIGN_COUNT) % SIGN_COUNT;

const createAionScene: GuidedSceneFactory = (host, options) => {
  let reducedMotion = options.reducedMotion;
  let frame: Frame = frameOf(640, 640);
  let disposed = false;
  let visible = true;

  /* ---------- the page of the picture ---------- */

  const make = <T extends keyof HTMLElementTagNameMap>(tag: T, name: string, parent: HTMLElement): HTMLElementTagNameMap[T] => {
    const node = document.createElement(tag);
    node.className = `aion-scene__${name}`;
    parent.appendChild(node);
    return node;
  };
  const root = document.createElement('div');
  root.className = 'aion-scene';
  const canvases: HTMLCanvasElement[] = [];
  const canvasIn = (name: string, parent: HTMLElement): HTMLCanvasElement => {
    const canvas = make('canvas', name, parent);
    canvas.setAttribute('aria-hidden', 'true');
    canvases.push(canvas);
    return canvas;
  };
  const summary = make('p', 'summary', root);
  summary.textContent = SUMMARY;
  const sky = canvasIn('sky', root);
  const lights = document.createElementNS(SVG_NS, 'svg');
  lights.setAttribute('class', 'aion-scene__lights');
  lights.setAttribute('aria-hidden', 'true');
  root.appendChild(lights);
  const wheel = make('div', 'wheel', root);
  const ring = canvasIn('ring', wheel);
  const gilt = [canvasIn('gold', wheel), canvasIn('gold', wheel)];
  const wing = [canvasIn('wing', root), canvasIn('wing', root)];
  const body = canvasIn('body', root);
  const serpent = canvasIn('serpent', root);
  const front = canvasIn('front', root);
  const eyes = canvasIn('eyes', root);

  const turner = make('div', 'turn', root);
  turner.tabIndex = 0;
  turner.setAttribute('role', 'slider');
  turner.setAttribute('aria-label', 'Wheel of the zodiac');
  turner.setAttribute('aria-valuemin', '1');
  turner.setAttribute('aria-valuemax', String(SIGN_COUNT));

  const steps = ([-1, 1] as const).map((way) => {
    const button = make('button', 'step', root);
    button.type = 'button';
    button.dataset.way = String(way);
    button.setAttribute('aria-label', way < 0 ? 'Turn the wheel back' : 'Turn the wheel on');
    const icon = document.createElementNS(SVG_NS, 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', way < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5');
    icon.appendChild(path);
    button.appendChild(icon);
    return button;
  });

  const line = make('p', 'line', root);
  const age = make('span', 'age', line);
  const rest = make('span', 'rest', line);
  const hint = make('p', 'hint', root);
  hint.textContent = 'Turn the wheel';
  hint.setAttribute('aria-hidden', 'true');
  const caption = make('p', 'caption', root);
  caption.textContent = CAPTION;
  host.appendChild(root);

  const contextOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D | null => {
    try {
      return typeof Path2D === 'undefined' ? null : canvas.getContext('2d');
    } catch {
      return null;
    }
  };

  /** Points of the screen for one pixel of the page; very large pictures stay within bounds. */
  const density = (width: number, height: number): number => {
    const wanted = clamp(window.devicePixelRatio || 1, 1.5, 3);
    return Math.min(wanted, 2600 / Math.max(width, height, 1));
  };

  function sheet(canvas: HTMLCanvasElement, x0: number, y0: number, x1: number, y1: number, left: number, top: number): Sheet {
    const { k } = frame;
    const width = Math.ceil((x1 - x0) * k);
    const height = Math.ceil((y1 - y0) * k);
    const scale = density(width, height);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.left = `${left + x0 * k}px`;
    canvas.style.top = `${top + y0 * k}px`;
    return {
      canvas,
      draw(plan, palette) {
        const ctx = contextOf(canvas);
        if (!ctx) return;
        const plate = plan();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, (-x0 * k * canvas.width) / width, (-y0 * k * canvas.height) / height);
        plate.draw(ctx, palette);
      },
    };
  }

  /* ---------- drawing ---------- */

  const gold = paletteOf('god');
  let coilSheet: Sheet | null = null;
  let eyeSheet: Sheet | null = null;
  let goldSheets: Sheet[] = [];
  let goldSigns = [-1, -1];
  let goldFront = 0;
  let current = -1;
  /** The picture of the breath that is on the page. */
  let painted = 0;

  /** The pictures of one breath; each is cut when it is needed for the first time and then kept. */
  let kept: (HTMLCanvasElement | null)[] = [];

  function drawSerpent(part: number, depth: number): void {
    if (!coilSheet) return;
    const { canvas } = coilSheet;
    const keep = depth > 0 && canvas.width * canvas.height * BREATH_PARTS < BREATH_ROOM;
    const ready = keep ? kept[part] : null;
    if (ready) {
      const ctx = contextOf(canvas);
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(ready, 0, 0);
      return;
    }
    coilSheet.draw(() => {
      const plate = new Plate();
      coils({ plate, k: frame.k, w: frame.w }, { phase: part / BREATH_PARTS, depth });
      return plate;
    }, gold);
    if (!keep) return;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const ctx = contextOf(copy);
    if (!ctx) return;
    ctx.drawImage(canvas, 0, 0);
    kept[part] = copy;
  }

  function forgetBreath(): void {
    for (const canvas of kept) if (canvas) canvas.width = 0;
    kept = [];
  }

  /** The lids of the lion: 0 is open, 1 is shut. */
  function drawLids(shut: number): void {
    eyeSheet?.draw(() => {
      const plate = new Plate();
      if (shut > 0) lids({ plate, k: frame.k, w: frame.w }, shut);
      return plate;
    }, gold);
  }

  /** Lays the gold on the field that stands at the top now, and takes it from the last one. */
  function showSign(index: number): void {
    if (index === current) return;
    current = index;
    let place = goldSigns.indexOf(index);
    if (place < 0) {
      place = 1 - goldFront;
      goldSigns[place] = index;
      goldSheets[place]?.draw(() => goldPlate(index, frame.k, frame.w), gold);
      gilt[place].style.transform = `rotate(${index * STEP}deg)`;
    }
    goldFront = place;
    gilt.forEach((canvas, spot) => canvas.classList.toggle('is-on', spot === place));
    const [first, second] = wordsOf(index);
    age.textContent = first;
    rest.textContent = second;
    root.dataset.sign = String(index);
    turner.setAttribute('aria-valuenow', String(index + 1));
    turner.setAttribute('aria-valuetext', lineOf(index));
  }

  function layout(): void {
    frame = frameOf(root.clientWidth || host.clientWidth || 640, root.clientHeight || host.clientHeight || 640);
    const { width, height, cx, cy, radius, k, w, corners, wordsX, wordsWidth, wordsY, rows, step } = frame;
    root.classList.toggle('has-corners', corners);
    root.style.setProperty('--words-x', `${Math.round(wordsX)}px`);
    root.style.setProperty('--words-width', `${Math.round(wordsWidth)}px`);
    root.style.setProperty('--words-y', `${Math.round(wordsY)}px`);
    root.style.setProperty('--words-rows', String(rows));
    hint.style.left = `${cx - step.x - 32}px`;
    hint.style.top = `${cy + step.y}px`;
    const rooms = corners
      ? [{ x0: 0, y0: 0, x1: cx - step.x, y1: 64 }, { x0: wordsX, y0: 0, x1: width, y1: 130 }, { x0: wordsX - 10, y0: height - 110, x1: width, y1: height }]
      : [{ x0: 0, y0: wordsY - 4, x1: width, y1: height }];
    for (const button of steps) {
      const way = Number(button.dataset.way);
      button.style.left = `${cx + way * step.x}px`;
      button.style.top = `${cy + step.y}px`;
      rooms.push({ x0: cx + way * step.x - 20, y0: 0, x1: cx + way * step.x + 20, y1: cy + step.y + 20 });
    }
    turner.style.left = `${cx - radius}px`;
    turner.style.top = `${cy - radius}px`;
    turner.style.width = `${radius * 2}px`;
    turner.style.height = `${radius * 2}px`;
    wheel.style.left = `${cx}px`;
    wheel.style.top = `${cy}px`;

    /* the sky is measured in pixels, not in units */
    const scale = density(width, height);
    sky.width = Math.round(width * scale);
    sky.height = Math.round(height * scale);
    const ctx = contextOf(sky);
    if (ctx) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      skyPlate(width, height, w, rooms).draw(ctx, paletteOf('sky'));
    }
    drawLights(rooms);

    sheet(ring, -OUTER - 6, -OUTER - 6, OUTER + 6, OUTER + 6, 0, 0).draw(() => wheelPlate(k, w), paletteOf('wheel'));
    const half = Math.sin(FIELD / 2) * OUTER + 8;
    goldSheets = gilt.map((canvas) => {
      const top = -OUTER - 6;
      canvas.style.transformOrigin = `${half * k}px ${-top * k}px`;
      return sheet(canvas, -half, top, half, -INNER * Math.cos(FIELD / 2) + 8, 0, 0);
    });
    goldSigns = [-1, -1];
    const sign = current;
    current = -1;
    showSign(sign < 0 ? nearest(angle) : sign);

    wing.forEach((canvas, index) => {
      const side = index ? 1 : -1;
      const x0 = index ? 0 : -760;
      sheet(canvas, x0, -570, x0 + 760, 620, cx, cy).draw(() => {
        const plate = new Plate();
        wings(plate, k, w * 0.95, side);
        return plate;
      }, paletteOf('wings'));
      canvas.style.transformOrigin = `${(side * JOINT[0] - x0) * k}px ${(JOINT[1] + 570) * k}px`;
    });
    sheet(body, -300, -400, 300, 1040, cx, cy).draw(() => {
      const plate = new Plate();
      bodyOf(plate, k, w);
      return plate;
    }, gold);
    coilSheet = sheet(serpent, -250, -80, 250, 700, cx, cy);
    forgetBreath();
    painted = 0;
    drawSerpent(0, reducedMotion ? 0 : 1);
    sheet(front, -330, -724, 330, 680, cx, cy).draw(() => {
      const plate = new Plate();
      frontOf(plate, k, w);
      return plate;
    }, gold);
    eyeSheet = sheet(eyes, -80, -30, 80, 30, cx + HEAD[0] * k, cy + HEAD[1] * k);
  }

  /** A few stars that grow brighter and fainter. */
  function drawLights(rooms: readonly { x0: number; y0: number; x1: number; y1: number }[]): void {
    lights.replaceChildren();
    lights.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
    const random = chance(19);
    for (let index = 0, tries = 0; index < 11 && tries < 200; tries += 1) {
      const x = random() * frame.width;
      const y = random() * frame.height;
      const away = Math.hypot(x - frame.cx, y - frame.cy) / frame.radius;
      if (away < 0.42 || (away > 0.7 && away < 1.04)) continue;
      if (rooms.some((room) => x > room.x0 - 8 && x < room.x1 + 8 && y > room.y0 - 8 && y < room.y1 + 8)) continue;
      const r = 2.6 + random() * 2.4;
      const path = document.createElementNS(SVG_NS, 'path');
      const rays = Array.from({ length: 12 }, (_, ray) => {
        const reach = ray % 2 ? r * 0.26 : r;
        return `${(x + Math.sin((ray * TAU) / 12) * reach).toFixed(1)} ${(y - Math.cos((ray * TAU) / 12) * reach).toFixed(1)}`;
      });
      path.setAttribute('d', `M${rays.join('L')}Z`);
      path.style.animationDelay = `${(-random() * 7).toFixed(1)}s`;
      lights.appendChild(path);
      index += 1;
    }
  }

  /* ---------- the wheel has weight ---------- */

  const first = clamp(Math.round(options.initialStep ?? 0), 0, SIGN_COUNT - 1);
  /** Degrees by which the wheel has turned; to the right is positive. */
  let angle = -first * STEP;
  let speed = 0;
  /** Where the wheel comes to rest; null while it is held or moves by itself. */
  let goal: number | null = null;
  let quiet = 0;
  let held = false;

  function place(): void {
    wheel.style.transform = `rotate(${angle.toFixed(3)}deg)`;
    showSign(nearest(angle));
  }

  function settleOn(target: number): void {
    goal = target;
    quiet = 0;
    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      angle = target;
      speed = 0;
      goal = null;
      place();
      return;
    }
    request();
  }

  /** Turns the wheel by whole fields; to the right means the sign on the right comes to the top. */
  function turnBy(fields: number): void {
    const from = goal ?? Math.round(angle / STEP) * STEP;
    line.setAttribute('aria-live', 'polite');
    root.classList.add('is-known');
    settleOn(from - fields * STEP);
  }

  function turnTo(sign: number): void {
    const from = Math.round((goal ?? angle) / STEP);
    const way = ((((-sign - from) % SIGN_COUNT) + SIGN_COUNT + SIGN_COUNT / 2) % SIGN_COUNT) - SIGN_COUNT / 2;
    settleOn((from + way) * STEP);
  }

  function move(dt: number): void {
    if (hand.held) return;
    if (goal !== null) {
      /* a heavy wheel on a soft spring: it runs a little past its place and swings back */
      const parts = Math.max(1, Math.ceil(dt / 0.012));
      for (let part = 0; part < parts; part += 1) {
        speed += ((goal - angle) * 10.5 - speed * 3.5) * (dt / parts);
        angle += speed * (dt / parts);
      }
      if (Math.abs(goal - angle) < 0.02 && Math.abs(speed) < 0.05) {
        angle = goal;
        speed = 0;
        goal = null;
        quiet = 0;
      }
    } else {
      quiet += dt * 1000;
      const wanted = quiet > REST && !held ? DRIFT : 0;
      speed += (wanted - speed) * Math.min(1, dt * 0.8);
      angle += speed * dt;
    }
    if (Math.abs(angle) > 3600) {
      const rounds = Math.trunc(angle / 360) * 360;
      angle -= rounds;
      if (goal !== null) goal -= rounds;
    }
    place();
  }

  /* ---------- time ---------- */

  let raf = 0;
  let last = 0;
  let breath = 0;
  /** Milliseconds until he blinks; below zero he does. */
  let blink = 5200;

  function onFrame(now: number): void {
    raf = 0;
    if (disposed) return;
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
    last = now;
    if (!reducedMotion) {
      move(dt);
      breath = (breath + (dt * 1000) / BREATH_LONG) % 1;
      const stir = Math.sin(TAU * breath);
      wing[0].style.transform = `rotate(${(0.55 * stir).toFixed(3)}deg)`;
      wing[1].style.transform = `rotate(${(-0.55 * stir).toFixed(3)}deg)`;
      const part = Math.floor(breath * BREATH_PARTS) % BREATH_PARTS;
      if (part !== painted) {
        painted = part;
        drawSerpent(part, 1);
      }
      blink -= dt * 1000;
      if (blink < 0) {
        /* slowly, as a calm lion does */
        const t = -blink;
        const shut = smooth(0, 260, t) - smooth(400, 860, t);
        drawLids(shut);
        if (t > 900) blink = 8000 + Math.random() * 7000;
      }
      if (visible) request();
    }
  }

  function request(): void {
    if (raf || disposed || reducedMotion || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(onFrame);
  }

  /* ---------- finger, mouse and keys ---------- */

  const fromHub = (event: PointerEvent): { x: number; y: number; r: number } => {
    const box = turner.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    return { x, y, r: Math.hypot(x, y) / (box.width / 2 || 1) };
  };

  const hand = followPointer(turner, {
    press(event) {
      const { x, y, r } = fromHub(event);
      goal = null;
      speed = 0;
      root.classList.add('is-held');
      /* a finger moves the wheel sideways only, since up and down belong to the page */
      return { x, y, time: event.timeStamp, way: 0, rim: event.pointerType !== 'touch' && r > 0.6 };
    },
    move(event, grip) {
      const { x, y } = fromHub(event);
      const dx = x - grip.x;
      const dy = y - grip.y;
      const { radius } = frame;
      const turn = grip.rim
        ? (grip.x * dy - grip.y * dx) / Math.max(grip.x * grip.x + grip.y * grip.y, (0.4 * radius) ** 2)
        : (dx * (y > 0.45 * radius ? -1 : 1)) / (0.95 * radius);
      const degrees = (turn * 360) / TAU;
      const span = Math.max(4, event.timeStamp - grip.time) / 1000;
      speed = speed * 0.55 + (degrees / span) * 0.45;
      angle += degrees;
      grip.way += Math.abs(dx) + Math.abs(dy);
      grip.x = x;
      grip.y = y;
      grip.time = event.timeStamp;
      if (grip.way > 6) root.classList.add('is-known');
      place();
    },
    release({ way, time }, up) {
      root.classList.remove('is-held');
      if (disposed) return;
      if (way < 6 && up) {
        const { x, y, r } = fromHub(up);
        speed = 0;
        /* a tap on a sign brings this sign to the top */
        if (r > INNER / OUTER && r <= 1) {
          root.classList.add('is-known');
          turnTo(nearest(angle - (Math.atan2(x, -y) * 360) / TAU));
        } else settleOn(Math.round(angle / STEP) * STEP);
        return;
      }
      if (!up || up.timeStamp - time > 90) speed = 0;
      speed = clamp(speed, -160, 160);
      settleOn(Math.round((angle + speed * 0.27) / STEP) * STEP);
    },
  });

  function onKey(event: KeyboardEvent): void {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (way) turnBy(way);
    else if (event.key === 'Home') turnTo(0);
    else return;
    event.preventDefault();
  }

  const onStep = (event: MouseEvent): void => turnBy(Number((event.currentTarget as HTMLElement).dataset.way));
  /* the wheel waits while somebody points at it or has it in focus */
  const onHold = (): void => {
    held = true;
  };
  const onFree = (): void => {
    held = root.matches(':hover') || root.contains(document.activeElement);
    quiet = 0;
  };

  const listeners: readonly (readonly [HTMLElement, string, EventListener])[] = [
    [turner, 'keydown', onKey as EventListener],
    ...steps.map((button) => [button, 'click', onStep as EventListener] as const),
    [root, 'focusin', onHold],
    [root, 'focusout', onFree],
    [turner, 'pointerenter', onHold],
    [turner, 'pointerleave', onFree],
  ];
  for (const [node, name, listener] of listeners) node.addEventListener(name, listener);

  /* while a window is being drawn larger or smaller, the plate is cut anew only when it pauses */
  let later: ReturnType<typeof setTimeout> | null = null;

  function onResize(): void {
    if (later) clearTimeout(later);
    later = setTimeout(() => {
      later = null;
      if (disposed) return;
      layout();
      place();
    }, 90);
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      if (root.clientWidth !== frame.width || root.clientHeight !== frame.height) onResize();
    });
    observer.observe(root);
  } else window.addEventListener('resize', onResize);

  /** Everything rests while the picture is out of sight. */
  let sight: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      last = 0;
      if (visible) request();
    });
    sight.observe(root);
  }

  root.classList.toggle('is-still', reducedMotion);
  layout();
  if (!reducedMotion && typeof requestAnimationFrame === 'function') {
    /* at the start the age before is just leaving the top */
    goal = angle;
    angle += 17;
  }
  place();
  request();

  return {
    setStep(index: number): void {
      if (disposed) return;
      hand.drop();
      turnTo(clamp(Math.round(index), 0, SIGN_COUNT - 1));
    },
    setReducedMotion(flag: boolean): void {
      if (disposed || flag === reducedMotion) return;
      reducedMotion = flag;
      root.classList.toggle('is-still', flag);
      if (flag) {
        hand.drop();
        if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
        raf = 0;
        angle = goal ?? Math.round(angle / STEP) * STEP;
        goal = null;
        speed = 0;
        for (const canvas of wing) canvas.style.transform = '';
        painted = 0;
        forgetBreath();
        drawSerpent(0, 0);
        drawLids(0);
        place();
      } else {
        last = 0;
        request();
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      hand.dispose();
      if (later) clearTimeout(later);
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', onResize);
      sight?.disconnect();
      for (const [node, name, listener] of listeners) node.removeEventListener(name, listener);
      forgetBreath();
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
      root.remove();
    },
  };
};

export default createAionScene;

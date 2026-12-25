/* Shared drawing helpers for the scenes of the guided chapters. */

export const SVG_NS = 'http://www.w3.org/2000/svg';

export const INK = '#f4f0e8';
export const SOFT = '#cfc8ba';
export const GRAY = '#9a958b';
export const GOLD = '#d4af37';
export const BLACK = '#000000';
export const LABEL_FONT = "Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Smallest type size a scene may use for a label, in pixels. */
export const MIN_LABEL_SIZE = 13;

export type Attributes = Record<string, string | number>;

/** Keeps the shapes of one layer and reuses them from frame to frame. */
export class Layer {
  readonly group: SVGGElement;
  private readonly shapes = new Map<string, SVGElement>();
  private readonly live = new Set<string>();
  private readonly gaps = new Map<string, SVGElement>();

  constructor(parent: SVGElement, name: string) {
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('data-layer', name);
    parent.appendChild(this.group);
  }

  begin(): void {
    this.live.clear();
  }

  shape(key: string, tag: string, attributes: Attributes): SVGElement {
    let node = this.shapes.get(key);
    if (!node) {
      node = document.createElementNS(SVG_NS, tag);
      this.group.appendChild(node);
      this.shapes.set(key, node);
    }
    for (const name of Object.keys(attributes)) {
      const value = attributes[name];
      node.setAttribute(name, typeof value === 'number' ? String(Math.round(value * 100) / 100) : value);
    }
    node.removeAttribute('display');
    this.live.add(key);
    return node;
  }

  end(): void {
    for (const [key, node] of this.shapes) {
      if (!this.live.has(key)) node.setAttribute('display', 'none');
      if (node.hasAttribute('data-label')) this.fillGaps(key, node);
    }
  }

  /** The outline of the letters hides the drawing, but not between two words: this bar does, from the middle of the first word to the middle of the last. */
  private fillGaps(key: string, label: SVGElement): void {
    const words = label.textContent?.trim().split(/\s+/) ?? [];
    let bar = this.gaps.get(key);
    if (words.length < 2 || label.hasAttribute('display')) {
      bar?.setAttribute('display', 'none');
      return;
    }
    if (!bar) {
      bar = document.createElementNS(SVG_NS, 'rect');
      this.gaps.set(key, bar);
      this.group.insertBefore(bar, label);
    }
    const number = (name: string): number => Number(label.getAttribute(name));
    const size = number('font-size');
    const wide = (text: string): number => estimateTextWidth(text, size, number('font-weight'));
    const long = wide(words.join(' '));
    const first = wide(words[0]) / 2;
    const anchor = label.getAttribute('text-anchor');
    const left = number('x') - (anchor === 'end' ? long : anchor === 'middle' ? long / 2 : 0);
    const attributes: Attributes = { x: left + first, y: number('y') - size * 0.74, width: long - first - wide(words[words.length - 1]) / 2, height: size * 1.02, fill: BLACK };
    for (const name of Object.keys(attributes)) bar.setAttribute(name, String(attributes[name]));
    for (const name of ['opacity', 'transform']) {
      const value = label.getAttribute(name);
      if (value) bar.setAttribute(name, value);
      else bar.removeAttribute(name);
    }
    bar.removeAttribute('display');
  }

  show(opacity: number): void {
    if (opacity <= 0.01) {
      this.group.setAttribute('display', 'none');
    } else {
      this.group.removeAttribute('display');
      this.group.setAttribute('opacity', String(Math.round(opacity * 100) / 100));
    }
  }
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Width of a line of label type, in pixels. The figures follow the widths of
 * the label face and err on the wide side, so that a label that fits by this
 * measure also fits on the screen.
 */
export function estimateTextWidth(text: string, size: number, weight = 500): number {
  let em = 0;
  for (const glyph of text) {
    if (glyph === ' ') em += 0.27;
    else if ("ijl.,:;'|!".includes(glyph)) em += 0.27;
    else if ('ftr'.includes(glyph)) em += 0.37;
    else if (glyph === 'm' || glyph === 'w') em += 0.88;
    else if (glyph === 'M' || glyph === 'W') em += 0.94;
    else if (glyph >= '0' && glyph <= '9') em += 0.61;
    else if (glyph >= 'A' && glyph <= 'Z') em += 0.7;
    else if (glyph === '°') em += 0.42;
    else em += 0.58;
  }
  return em * size * (weight >= 600 ? 1.04 : 1);
}

export function ease(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Lets a finger move a grip without scrolling the page: browsers ignore `touch-action` on shapes inside an SVG. */
export function holdTouch(root: Element, grips: string): () => void {
  const onGrip = (node: EventTarget | null) => node instanceof Element && node.closest(grips);
  const hold = (event: Event) => {
    /* A second finger can land off the grip while the first is pulling. */
    const touches = (event as TouchEvent).touches;
    if (onGrip(event.target) || (touches?.length > 1 && Array.from(touches).some((touch) => onGrip(touch.target)))) event.preventDefault();
  };
  root.addEventListener('touchstart', hold, { passive: false });
  return () => root.removeEventListener('touchstart', hold);
}

/** Return null to refuse a press. Only a real lift supplies an event to release. */
export function followPointer<T>(target: Element, handlers: {
  press(event: PointerEvent): T | null;
  move(event: PointerEvent, held: T): void;
  release(held: T, up?: PointerEvent): void;
}) {
  let hand: { id: number; node: Element; held: T } | null = null;

  function drop(up?: PointerEvent): void {
    if (!hand) return;
    const { id, node, held } = hand;
    hand = null;
    if (!node.setPointerCapture) {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    } else if (node.hasPointerCapture?.(id)) node.releasePointerCapture(id);
    handlers.release(held, up);
  }

  function down(event: PointerEvent): void {
    if (hand || (event.button ?? 0) !== 0) return;
    const held = handlers.press(event);
    if (held === null) return;
    /* Capture where the press landed so a tap still clicks a link inside the picture. */
    const node = event.target instanceof Element ? event.target : target;
    hand = { id: event.pointerId, node, held };
    if (!node.setPointerCapture) {
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
      return;
    }
    try {
      node.setPointerCapture(event.pointerId);
    } catch {
      return drop();
    }
    if (node.hasPointerCapture?.(event.pointerId) === false) drop();
  }

  function move(event: PointerEvent): void {
    if (!hand || event.pointerId !== hand.id) return;
    if (event.pointerType === 'mouse' && !(event.buttons & 1)) drop();
    else handlers.move(event, hand.held);
  }

  function end(event: PointerEvent): void {
    if (hand && event.pointerId === hand.id) drop(event.type === 'pointerup' ? event : undefined);
  }

  const listeners = { pointerdown: down, pointermove: move, pointerup: end, pointercancel: end, lostpointercapture: end };
  for (const [name, listen] of Object.entries(listeners)) target.addEventListener(name, listen as EventListener);
  return {
    get held() { return hand?.held ?? null; },
    drop: () => drop(),
    dispose() {
      drop();
      for (const [name, listen] of Object.entries(listeners)) target.removeEventListener(name, listen as EventListener);
    },
  };
}

export type Anchor = 'start' | 'middle' | 'end';

/** A place a label may take: the baseline of its first line and how the lines hang on x. */
export interface Spot {
  x: number;
  y: number;
  anchor: Anchor;
}

export interface LabelLine {
  text: string;
  color?: string;
  weight?: number;
}

/**
 * Keeps track of the room that labels and marks take in one frame of a scene,
 * so that a label can pick a place that is inside the frame and free.
 */
export class LabelField {
  width = 0;
  height = 0;
  margin = 4;
  private taken: Box[] = [];
  private soft: { x: number; y: number; weight: number }[] = [];

  reset(width: number, height: number, margin: number): void {
    this.width = width;
    this.height = height;
    this.margin = margin;
    this.taken = [];
    this.soft = [];
  }

  /** Room that no label may cover. */
  block(box: Box): void {
    this.taken.push(box);
  }

  blockCircle(x: number, y: number, radius: number): void {
    this.taken.push({ x0: x - radius, y0: y - radius, x1: x + radius, y1: y + radius });
  }

  blockLine(x1: number, y1: number, x2: number, y2: number, pad = 3): void {
    const length = Math.hypot(x2 - x1, y2 - y1);
    const parts = Math.max(1, Math.ceil(length / 8));
    for (let index = 0; index <= parts; index += 1) {
      const x = x1 + ((x2 - x1) * index) / parts;
      const y = y1 + ((y2 - y1) * index) / parts;
      this.taken.push({ x0: x - pad, y0: y - pad, x1: x + pad, y1: y + pad });
    }
  }

  /** A mark that a label should leave visible when it has the choice. */
  avoid(x: number, y: number, weight = 1): void {
    this.soft.push({ x, y, weight });
  }

  boxOf(lines: readonly LabelLine[], size: number, lineHeight: number, spot: Spot): Box {
    let widest = 0;
    for (const line of lines) widest = Math.max(widest, estimateTextWidth(line.text, size, line.weight));
    const x0 = spot.anchor === 'start' ? spot.x : spot.anchor === 'end' ? spot.x - widest : spot.x - widest / 2;
    return {
      x0,
      y0: spot.y - size * 0.8,
      x1: x0 + widest,
      y1: spot.y + (lines.length - 1) * lineHeight + size * 0.26,
    };
  }

  /** How far a box reaches over the edge of the frame, in pixels. */
  overflow(box: Box): number {
    const m = this.margin;
    return (
      Math.max(0, m - box.x0) +
      Math.max(0, box.x1 - (this.width - m)) +
      Math.max(0, m - box.y0) +
      Math.max(0, box.y1 - (this.height - m))
    );
  }

  /** Area that a box shares with the room already taken. */
  collision(box: Box): number {
    let area = 0;
    for (const other of this.taken) {
      const w = Math.min(box.x1, other.x1) - Math.max(box.x0, other.x0);
      const h = Math.min(box.y1, other.y1) - Math.max(box.y0, other.y0);
      if (w > 0 && h > 0) area += w * h;
    }
    return area;
  }

  covered(box: Box): number {
    let weight = 0;
    for (const mark of this.soft) {
      if (mark.x > box.x0 - 2 && mark.x < box.x1 + 2 && mark.y > box.y0 - 2 && mark.y < box.y1 + 2) weight += mark.weight;
    }
    return weight;
  }

  /**
   * Lower is better. A value of 1000 or more means that the place is not free.
   * A corner that grazes taken room by a few square pixels still counts as free.
   */
  cost(box: Box): number {
    const over = this.overflow(box);
    const hit = this.collision(box);
    return (over > 0.5 ? 100000 + over * 100 : 0) + (hit > 12 ? 1000 + hit : hit * 0.2) + this.covered(box);
  }

  /** Moves a spot so that its box lies inside the frame. */
  clamp(box: Box, spot: Spot): Spot {
    const m = this.margin;
    let dx = 0;
    let dy = 0;
    if (box.x0 < m) dx = m - box.x0;
    else if (box.x1 > this.width - m) dx = this.width - m - box.x1;
    if (box.y0 < m) dy = m - box.y0;
    else if (box.y1 > this.height - m) dy = this.height - m - box.y1;
    return dx || dy ? { x: spot.x + dx, y: spot.y + dy, anchor: spot.anchor } : spot;
  }
}

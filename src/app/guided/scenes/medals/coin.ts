/*
 * One medal in the hand: two faces with metal between them. The faces are
 * turned by the browser; the milled edge between them is drawn here with the
 * same perspective, so that the three always fit together.
 */

import { TAU, clamp, lerp } from '../aion/engrave';
import type { Side } from './medal';
import { LOUD, NOTCHES, QUIET } from './medal';

/** Distance of the eye and thickness of the metal, measured by the radius of the medal. */
const EYE = 7;
const THICK = 0.135;
/** The canvas of the edge is wider than the medal, because what comes nearer grows. */
export const ROOM = 1.24;
/** Direction toward the light. */
const LIGHT = [-0.46, -0.58, 0.67] as const;

/** Where the medal is and how it is turned in the plane of the page. */
export interface Pose {
  x: number;
  y: number;
  scale: number;
  spin: number;
}

export const HOME: Pose = { x: 0, y: 0, scale: 1, spin: 0 };

export class Coin {
  readonly element = document.createElement('div');
  private readonly body = document.createElement('div');
  private readonly edge = document.createElement('canvas');
  private readonly faces: HTMLCanvasElement[];
  private pose: Pose = HOME;
  private drawn = NaN;

  constructor(faces: Record<Side, HTMLCanvasElement>) {
    this.element.className = 'medals__coin';
    this.body.className = 'medals__body';
    this.edge.className = 'medals__edge';
    this.faces = [faces.bright, faces.dark];
    this.body.append(...this.faces);
    this.element.append(this.edge, this.body);
  }

  place(pose: Pose): void {
    this.pose = pose;
    const { x, y, scale, spin } = pose;
    this.element.style.transform = pose === HOME ? '' : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(4)}) rotate(${spin.toFixed(4)}rad)`;
  }

  get where(): Pose {
    return this.pose;
  }

  /** Shows the medal turned by `angle`: at 0 one looks at the bright side, at half a turn at the dark one. */
  turn(angle: number, wide: number): void {
    const facing = Math.cos(angle);
    const deep = (THICK * wide) / 4;
    /* at rest nothing is turned any more, so that every line of the print falls on its own pixels */
    const flat = Math.abs(Math.sin(angle)) < 1e-6;
    this.element.classList.toggle('is-flat', flat);
    this.element.style.perspective = flat ? 'none' : `${((EYE * wide) / 2).toFixed(1)}px`;
    /* the medal lies half its thickness behind the page, so that the face that is up has its true size */
    this.body.style.transform = flat ? 'none' : `translateZ(${-deep.toFixed(2)}px) rotateY(${angle.toFixed(4)}rad)`;
    this.faces.forEach((face, back) => {
      const { style } = face;
      style.width = `${wide}px`;
      style.height = `${wide}px`;
      style.visibility = flat && (facing > 0 ? 1 : 0) === back ? 'hidden' : '';
      style.transform = flat ? 'none' : `${back ? 'rotateY(180deg) ' : ''}translateZ(${deep.toFixed(2)}px)`;
      /* metal that is turned away catches less light */
      style.opacity = flat ? '' : lerp(0.42, 1, Math.abs(facing) ** 0.7).toFixed(3);
    });
    const steep = Math.abs(Math.sin(angle)) * EYE > 1;
    if (!steep) {
      if (this.edge.width) this.edge.width = 0;
      this.drawn = NaN;
      return;
    }
    if (Math.abs(this.drawn - angle) < 1e-4) return;
    this.drawn = angle;
    this.mill(angle, wide);
  }

  /** The milled edge between the two rims, as far as one can see it. */
  private mill(angle: number, wide: number): void {
    const dense = Math.min(3, window.devicePixelRatio || 1);
    const pixels = Math.round(wide * ROOM * dense);
    if (this.edge.width !== pixels) {
      this.edge.width = pixels;
      this.edge.height = pixels;
    }
    const pen = this.edge.getContext('2d');
    if (!pen) return;
    const zoom = (wide / 2) * dense;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, pixels, pixels);
    pen.setTransform(zoom, 0, 0, zoom, pixels / 2, pixels / 2);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const put = (a: number, z: number): [number, number] => {
      const flat = Math.cos(a);
      const near = EYE / (EYE + THICK / 2 - (-flat * sin + z * cos));
      return [(flat * cos + z * sin) * near, Math.sin(a) * near];
    };
    /* one sees the part of the edge that is turned toward the eye: an arc round its nearest place */
    const middle = sin > 0 ? Math.PI : 0;
    const half = Math.acos(clamp(1 / (EYE * Math.abs(sin))));
    const face = cos >= 0 ? THICK / 2 : -THICK / 2;
    const arc = (z: number, back = false): [number, number][] => Array.from({ length: 65 }, (_, index) => put(middle + half * lerp(-1, 1, (back ? 64 - index : index) / 64), z));
    const trace = (points: [number, number][]): void => points.forEach(([x, y], index) => (index ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.beginPath();
    trace([...arc(face), ...arc(-face, true)]);
    pen.closePath();
    pen.fillStyle = '#000';
    pen.fill();

    const step = TAU / NOTCHES;
    const [lit, dim] = [new Path2D(), new Path2D()];
    for (let notch = Math.ceil((middle - half) / step); notch * step < middle + half; notch += 1) {
      const a = notch * step;
      const light = clamp(Math.cos(a) * cos * LIGHT[0] + Math.sin(a) * LIGHT[1] - Math.cos(a) * sin * LIGHT[2]);
      const broad = step * lerp(0.24, 0.62, light);
      const path = light > 0.3 ? lit : dim;
      const corners = [put(a, face * 0.8), put(a + broad, face * 0.8), put(a + broad, -face * 0.8), put(a, -face * 0.8)];
      corners.forEach(([x, y], index) => (index ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
    }
    pen.fillStyle = QUIET.line;
    pen.fill(dim);
    pen.fillStyle = LOUD.line;
    pen.fill(lit);
    /* the far rim and the near one */
    pen.strokeStyle = LOUD.line;
    for (const [z, width] of [[-face, 1.8], [face, 1.5], [-face * 0.8, 0.8], [face * 0.8, 0.8]] as const) {
      pen.lineWidth = (width * dense) / zoom;
      pen.beginPath();
      trace(arc(z));
      pen.stroke();
    }
  }

  dispose(): void {
    this.edge.width = 0;
    this.edge.height = 0;
    this.element.remove();
  }
}

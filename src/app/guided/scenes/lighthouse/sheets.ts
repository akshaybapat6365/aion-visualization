/*
 * The workshop. Every drawing is cut once into a sheet of its own and then
 * only laid into the picture. Sheets are made one after the other in small
 * portions, so that the picture never has to wait for one.
 */

import { Plate, palette } from './engrave';
import type { Ink } from './engrave';

export interface Cell {
  /** Pixels for one unit of the scene in this drawing. */
  k: number;
  /** 0 deep gray, 1 gray, 2 ivory, 3 gold. */
  tone: number;
  /** Steps in which the drawing is seen. */
  steps: readonly number[];
  make: () => Plate | Generator<void, Plate>;
}

export interface Sheet {
  canvas: HTMLCanvasElement;
  k: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Cuts a plate into a canvas, some hundred lines at a time. */
function* ink(plate: Plate, pen: CanvasRenderingContext2D, tone: number): Generator<void> {
  const colors = palette(tone);
  let batch = new Plate();
  const flush = (): void => {
    batch.draw(pen, colors);
    batch = new Plate();
  };
  let last: Ink = 'line';
  for (const cut of plate.cuts) {
    if (batch.cuts.length > 160 && cut.ink === 'cover' && last !== 'cover') {
      flush();
      yield;
    } else if (batch.cuts.length > 420) {
      flush();
      yield;
    }
    batch.cuts.push(cut);
    last = cut.ink;
  }
  flush();
}

export class Workshop {
  private readonly cells = new Map<string, Cell>();
  private readonly sheets = new Map<string, Sheet>();
  private readonly jobs = new Map<string, Generator<void, Sheet | null>>();
  private queue: string[] = [];
  private pixels = 2;

  set(cells: ReadonlyMap<string, Cell>, pixels: number): void {
    this.clear();
    for (const [name, cell] of cells) this.cells.set(name, cell);
    /* a sheet is a little finer than the screen, so that it can be laid larger than it was cut */
    this.pixels = pixels < 2 ? 2 : pixels;
  }

  has(name: string): boolean {
    return this.sheets.has(name);
  }

  /** Puts the drawings of the coming steps in the order in which they will be needed. */
  plan(order: readonly number[]): void {
    const far = (name: string): number => Math.min(...(this.cells.get(name)?.steps ?? []).map((step) => order.indexOf(step)));
    this.queue = [...this.cells.keys()].filter((name) => !this.sheets.has(name)).sort((a, b) => far(a) - far(b));
  }

  get waiting(): number {
    return this.queue.length;
  }

  /** The finished sheet. What is not ready yet is finished now, or left out where the picture can wait for it. */
  get(name: string, now = true): Sheet | null {
    const ready = this.sheets.get(name);
    if (ready) return ready;
    if (!now || !this.cells.has(name)) return null;
    const job = this.jobOf(name);
    let next = job.next();
    while (!next.done) next = job.next();
    return this.finish(name, next.value);
  }

  /** Goes on with the next sheets for some milliseconds. */
  work(limit: number): void {
    const end = performance.now() + limit;
    while (this.queue.length) {
      const name = this.queue[0];
      if (this.sheets.has(name)) {
        this.queue.shift();
        continue;
      }
      const job = this.jobOf(name);
      let next = job.next();
      while (!next.done) {
        if (performance.now() >= end) return;
        next = job.next();
      }
      this.queue.shift();
      this.finish(name, next.value);
      if (performance.now() >= end) return;
    }
  }

  private finish(name: string, sheet: Sheet | null): Sheet | null {
    this.jobs.delete(name);
    if (sheet) this.sheets.set(name, sheet);
    else this.cells.delete(name);
    return sheet;
  }

  private jobOf(name: string): Generator<void, Sheet | null> {
    let job = this.jobs.get(name);
    if (!job) {
      job = this.make(this.cells.get(name) as Cell);
      this.jobs.set(name, job);
    }
    return job;
  }

  private *make(cell: Cell): Generator<void, Sheet | null> {
    const made = cell.make();
    const plate = made instanceof Plate ? made : yield* made;
    yield;
    let [x0, y0, x1, y1] = plate.bounds();
    if (!Number.isFinite(x0)) return null;
    x0 = Math.floor(x0 - 3);
    y0 = Math.floor(y0 - 3);
    x1 = Math.ceil(x1 + 3);
    y1 = Math.ceil(y1 + 3);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((x1 - x0) * this.pixels);
    canvas.height = Math.ceil((y1 - y0) * this.pixels);
    const pen = canvas.getContext('2d');
    if (!pen) return null;
    pen.setTransform(this.pixels, 0, 0, this.pixels, -x0 * this.pixels, -y0 * this.pixels);
    yield* ink(plate, pen, cell.tone);
    return { canvas, k: cell.k, x: x0, y: y0, width: canvas.width / this.pixels, height: canvas.height / this.pixels };
  }

  /** Gives the memory of all sheets back at once. */
  clear(): void {
    for (const { canvas } of this.sheets.values()) {
      canvas.width = 0;
      canvas.height = 0;
    }
    this.sheets.clear();
    this.jobs.clear();
    this.cells.clear();
    this.queue = [];
  }
}

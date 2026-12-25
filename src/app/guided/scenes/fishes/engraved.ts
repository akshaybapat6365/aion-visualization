/* The two Fishes as an engraver would cut them, for the plate that stands for the chapter. */

import type { Layer } from '../../sceneKit';
import type { Ink, PathSink, Pt } from '../aion/engrave';
import { fish } from '../aion/fish';

const INKS: Record<Ink, string> = { line: '#f4f0e8', shade: '#a7a29a', accent: '#d4af37', accentShade: '#a98a2f', cover: '#000', gap: '#000' };

/** Takes the lines of the burin and writes them as the text of an SVG path. */
class PathText implements PathSink {
  text = '';

  moveTo(x: number, y: number): void {
    this.text += `M${x.toFixed(1)} ${y.toFixed(1)}`;
  }

  lineTo(x: number, y: number): void {
    this.text += `L${x.toFixed(1)} ${y.toFixed(1)}`;
  }

  closePath(): void {
    this.text += 'Z';
  }
}

export function engraveFish(layer: Layer, name: string, head: Pt, tail: Pt, half: number): void {
  const length = Math.hypot(tail[0] - head[0], tail[1] - head[1]);
  const turn = (Math.atan2(tail[1] - head[1], tail[0] - head[0]) * 180) / Math.PI;
  /* a fish that looks to the right is mirrored, so that its back stays above */
  const mirror = head[0] > tail[0] && Math.abs(tail[1] - head[1]) < length * 0.7 ? -1 : 1;
  const { plate } = fish({ length, height: half * 0.94, scale: Math.max(4.4, length * 0.031), weight: 1, spine: [[0, 0.01], [0.3, -0.02], [0.65, 0.01], [1, 0]] });
  plate.runs(() => new PathText()).forEach(({ ink, path }, index) => {
    layer.shape(`cut-${name}-${index}`, 'path', { d: path.text, fill: INKS[ink], transform: `translate(${head[0].toFixed(1)} ${head[1].toFixed(1)}) rotate(${turn.toFixed(2)}) scale(1 ${mirror})` });
  });
}

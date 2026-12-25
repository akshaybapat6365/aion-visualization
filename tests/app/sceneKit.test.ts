// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';

import { Layer, SVG_NS } from '../../src/app/guided/sceneKit';

function layerWith(words: string, attributes: Record<string, string | number> = {}): Layer {
  const layer = new Layer(document.createElementNS(SVG_NS, 'svg'), 'words');
  layer.begin();
  layer.shape('label-a', 'text', { x: 100, y: 50, 'font-size': 14, 'font-weight': 500, 'text-anchor': 'start', 'data-label': 'a', ...attributes }).textContent = words;
  layer.end();
  return layer;
}
const bar = (layer: Layer): SVGElement | null => layer.group.querySelector('rect');
const shown = (layer: Layer): boolean => bar(layer)?.hasAttribute('display') === false;

describe('the bar behind the words of a label', () => {
  test('lies behind the label and covers the gaps, but reaches neither end', () => {
    const layer = layerWith('older legend');
    expect(bar(layer)?.nextElementSibling?.tagName).toBe('text');
    const x = Number(bar(layer)?.getAttribute('x'));
    const wide = Number(bar(layer)?.getAttribute('width'));
    expect(x).toBeGreaterThan(110);
    expect(x + wide).toBeLessThan(175);
    expect(wide).toBeGreaterThan(20);
  });

  test('follows the side on which the label hangs', () => {
    const at = (side: string): number => Number(bar(layerWith('older legend', { 'text-anchor': side }))?.getAttribute('x'));
    expect(at('end')).toBeLessThan(at('middle'));
    expect(at('middle')).toBeLessThan(at('start'));
  });

  test('is not there for a single word and goes away with its label', () => {
    expect(bar(layerWith('fish'))).toBeNull();
    const layer = layerWith('older legend');
    expect(shown(layer)).toBe(true);
    layer.begin();
    layer.end();
    expect(shown(layer)).toBe(false);
  });
});

// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { SVG_NS, followPointer, holdTouch } from '../../src/app/guided/sceneKit';

function touch(target: Element) {
  const event = new Event('touchstart', { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('holdTouch', () => {
  it('keeps a finger on a grip from scrolling the page, and only there', () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    const grip = document.createElementNS(SVG_NS, 'circle');
    const ground = document.createElementNS(SVG_NS, 'rect');
    grip.setAttribute('class', 'grip');
    svg.append(ground, grip);
    document.body.append(svg);

    const release = holdTouch(svg, '.grip');
    const second = Object.assign(new Event('touchstart', { bubbles: true, cancelable: true }), {
      touches: [{ target: grip }, { target: ground }],
    });
    ground.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(true);
    expect(touch(grip)).toBe(true);
    expect(touch(ground)).toBe(false);

    release();
    expect(touch(grip)).toBe(false);
    svg.remove();
  });
});

describe('followPointer', () => {
  function picture() {
    const root = document.createElement('div');
    const link = document.createElement('a');
    root.append(link);
    link.setPointerCapture = vi.fn();
    link.hasPointerCapture = () => true;
    link.releasePointerCapture = vi.fn();
    const press = vi.fn((event: PointerEvent) => event.target === link ? 'link' : null);
    const move = vi.fn();
    const release = vi.fn();
    const hand = followPointer(root, { press, move, release });
    function point(type: string, pointerId = 1, buttons = 1, button = 0) {
      const event = Object.assign(new MouseEvent(type, { bubbles: true, buttons, button }), { pointerId, pointerType: 'mouse' });
      link.dispatchEvent(event);
      return event;
    }
    return { root, link, hand, press, move, release, point };
  }

  it('takes only the main button and lets the picture refuse a press', () => {
    const { root, hand, point, press } = picture();
    point('pointerdown', 1, 2, 2);
    point('pointerdown', 1, 4, 1);
    expect(press).not.toHaveBeenCalled();
    root.dispatchEvent(new MouseEvent('pointerdown'));
    expect(press).toHaveBeenCalledOnce();
    expect(hand.held).toBeNull();
  });

  it('captures the link immediately and ignores every event from a second pointer', () => {
    const { link, hand, point, press, move, release } = picture();
    expect(point('pointerdown').defaultPrevented).toBe(false);
    expect(link.setPointerCapture).toHaveBeenCalledWith(1);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) point(type, 2);
    expect(press).toHaveBeenCalledOnce();
    expect(move).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
    expect(hand.held).toBe('link');
    point('pointermove');
    expect(move).toHaveBeenCalledOnce();
    const up = point('pointerup');
    expect(release).toHaveBeenCalledWith('link', up);
    expect(hand.held).toBeNull();
  });

  it.each(['lostpointercapture', 'pointercancel', 'pointermove'])('ends on %s without buttons and never taps', (type) => {
    const { hand, point, move, release } = picture();
    point('pointerdown');
    point(type, 1, 0);
    point('pointermove');
    point('pointerup');
    expect(hand.held).toBeNull();
    expect(move).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledExactlyOnceWith('link', undefined);
  });

  it('still hears an outside lift without a capture API', () => {
    const { point, link, hand, release } = picture();
    Reflect.deleteProperty(link, 'setPointerCapture');
    point('pointerdown');
    window.dispatchEvent(Object.assign(new MouseEvent('pointerup'), { pointerId: 1 }));
    expect(hand.held).toBeNull();
    expect(release).toHaveBeenCalledOnce();
  });

  it('lets go if capture fails', () => {
    const { hand, point, link, release } = picture();
    link.setPointerCapture = () => { throw new Error('gone'); };
    point('pointerdown');
    expect(hand.held).toBeNull();
    expect(release).toHaveBeenCalledOnce();
  });

  it('drops once, can start again, and stops listening on disposal', () => {
    const { hand, point, link, release } = picture();
    point('pointerdown');
    hand.drop();
    point('lostpointercapture');
    expect(link.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(release).toHaveBeenCalledOnce();
    point('pointerdown');
    hand.dispose();
    point('pointerdown');
    expect(release).toHaveBeenCalledTimes(2);
    expect(hand.held).toBeNull();
  });
});

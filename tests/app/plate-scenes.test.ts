// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getChapters } from '../../src/app/data/aionData';
import { openPlate } from '../../src/app/guided/plateScene';
import { plateStep } from '../../src/app/guided/plates';
import type { GuidedSceneHandle } from '../../src/app/guided/types';
import type { ChapterId } from '../../src/app/types';

const CHAPTERS = getChapters().map(({ id }) => id);
/** Chapter 6 has no movement of its own. */
const RESTING: readonly ChapterId[] = ['ch6'];

let drawn = 0;

/** A canvas that only counts how often something is drawn on it. */
function countDrawing(): void {
  drawn = 0;
  const count = (): void => {
    drawn += 1;
  };
  vi.stubGlobal('Path2D', function AnyPath() {
    return new Proxy({}, { get: () => () => {} });
  });
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => new Proxy({} as Record<string, unknown>, { get: (settings, name: string) => settings[name] ?? count }) as unknown as RenderingContext,
  );
}

describe('the scenes as plates', () => {
  let host: HTMLDivElement;
  let scene: GuidedSceneHandle | null = null;

  const open = async (id: ChapterId): Promise<GuidedSceneHandle> => {
    scene = await openPlate(host, id, plateStep(id), { pixelRatio: 2.5 });
    /* some scenes draw their last lines a moment later */
    vi.advanceTimersByTime(3000);
    return scene as GuidedSceneHandle;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    countDrawing();
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(640);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(480);
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(() => {
    scene?.dispose();
    scene = null;
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test.each(CHAPTERS)('%s stands finished in its step, as fine as it was asked for', async (id) => {
    const handle = await open(id);
    expect(host.querySelectorAll(`:scope > [data-step="${plateStep(id)}"]`)).toHaveLength(1);
    for (const canvas of host.querySelectorAll('canvas')) expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
    expect(vi.getTimerCount()).toBe(0);
    handle.dispose();
    expect(host.childElementCount).toBe(0);
  });

  test.each(CHAPTERS.filter((id) => !RESTING.includes(id)))('%s begins to move as soon as it may, and rests again', async (id) => {
    const handle = await open(id);
    const before = drawn;
    handle.setReducedMotion(false);
    vi.advanceTimersByTime(1000);
    expect(drawn).toBeGreaterThan(before);
    handle.setReducedMotion(true);
    vi.advanceTimersByTime(3000);
    expect(vi.getTimerCount()).toBe(0);
  });
});

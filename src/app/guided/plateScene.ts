import type { ChapterId } from '../types';
import { GUIDED_SCENES } from './registry';
import type { GuidedSceneHandle } from './types';

import './plate.css';

export interface PlateOptions {
  /** Points of the screen for one pixel of the layout. */
  pixelRatio?: number;
  /** Gives up when the visitor has moved on before the scene has arrived. */
  signal?: AbortSignal;
}

/**
 * Lays a scene into a host as a plate. It stands still, in the finished picture
 * of the step (counted from 1); `setReducedMotion(false)` lets it move on from there.
 */
export async function openPlate(host: HTMLElement, chapter: ChapterId, step: number, options: PlateOptions = {}): Promise<GuidedSceneHandle | null> {
  const module = await GUIDED_SCENES[chapter]();
  if (options.signal?.aborted) return null;
  host.classList.add('plate-scene');
  return module.default(host, { reducedMotion: true, initialStep: step - 1, plate: true, pixelRatio: options.pixelRatio });
}

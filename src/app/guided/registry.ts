import type { ChapterId } from '../types';
import type { GuidedSceneModule } from './types';

/** The scene of every chapter, loaded when its page opens. */
export const GUIDED_SCENES: Record<ChapterId, () => Promise<GuidedSceneModule>> = {
  ch1: () => import('./scenes/lighthouse/lighthouseScene'),
  ch2: () => import('./scenes/shadow/shadowScene'),
  ch3: () => import('./scenes/thread/threadScene'),
  ch4: () => import('./scenes/scales/scalesScene'),
  ch5: () => import('./scenes/relief/reliefScene'),
  ch6: () => import('./scenes/fishes/fishesScene'),
  ch7: () => import('./scenes/starClock/starClockScene'),
  ch8: () => import('./scenes/skyAndSea/skyAndSeaScene'),
  ch9: () => import('./scenes/leviathan/leviathanScene'),
  ch10: () => import('./scenes/medusa/medusaScene'),
  ch11: () => import('./scenes/magnet/magnetScene'),
  ch12: () => import('./scenes/undercurrent/undercurrentScene'),
  ch13: () => import('./scenes/paradise/paradiseScene'),
  ch14: () => import('./scenes/crystals/crystalsScene'),
};

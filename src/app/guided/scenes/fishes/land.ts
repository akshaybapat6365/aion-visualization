/* The land below the sky. Every step has its own; it is printed once on a sheet and only its moving parts are drawn again. */

import type { Anchor, Box } from '../../sceneKit';
import type { Frame, SceneState } from './chart';

/** A word that belongs to a drawing of the land. */
export interface LandName {
  key: string;
  text: string;
  x: number;
  y: number;
  anchor: Anchor;
  color?: string;
  optional?: boolean;
}

export interface Land {
  /** Everything that stays as it is. */
  print(ctx: CanvasRenderingContext2D): void;
  /** What follows the year; it is drawn over the print in every frame. */
  live?(ctx: CanvasRenderingContext2D, state: SceneState, currentYear: number): void;
}

export interface LandPlan {
  /** Room above the horizon that the land takes; no name of the sky is set there. */
  risers(frame: Frame): Box[];
  names?(frame: Frame): LandName[];
  build(frame: Frame): Land;
}

/** The measures every land is built from. */
export interface Ground {
  width: number;
  height: number;
  /** The line where sky and land meet. */
  top: number;
  /** Height of the land in pixels. */
  deep: number;
  narrow: boolean;
  /** Line weight of the engraving. */
  w: number;
}

export function groundOf(frame: Frame): Ground {
  return { width: frame.width, height: frame.height, top: frame.horizon, deep: frame.height - frame.horizon, narrow: frame.narrow, w: frame.weight };
}

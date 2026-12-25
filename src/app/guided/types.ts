export interface GuidedSceneOptions {
  /** Start without animation and hide motion controls. */
  reducedMotion: boolean;
  /** Step shown first, counted from 0. */
  initialStep?: number;
  /** Year used for the mark "today". */
  currentYear?: number;
  /**
   * The scene is shown as a plate: only the drawing, without words, pointer lines and controls.
   * The page hides what stands in the SVG and under the picture; a scene leaves out the
   * pointer lines and grips that it paints on a canvas.
   */
  plate?: boolean;
  /** Points of the screen for one pixel of the page, for a picture that is shown smaller than it is laid out. */
  pixelRatio?: number;
}

export interface GuidedSceneHandle {
  /** Show the picture that belongs to a step, counted from 0. */
  setStep(index: number): void;
  setReducedMotion(flag: boolean): void;
  /** Stop every timer and listener and remove the scene from the page. */
  dispose(): void;
}

export type GuidedSceneFactory = (host: HTMLElement, options: GuidedSceneOptions) => GuidedSceneHandle;

export interface GuidedSceneNote {
  label: string;
  text: string;
}

export interface GuidedSceneModule {
  default: GuidedSceneFactory;
  /** Sources of the data in the picture, shown at the end of the page. */
  notes?: readonly GuidedSceneNote[];
}

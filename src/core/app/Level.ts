import type { Scene } from "three";
import type { HeadPose, ScreenInfo } from "../pose/types";
import type { Stage } from "./Stage";
import type { LevelUI } from "./LevelUI";

/** The contract every illusion or puzzle implements. Levels never touch sensors or projection math. */
export interface Level {
  id: string; // also the route: #ames-room
  title: string;
  blurb: string; // one line for the menu
  /**
   * Optional "peephole lens": the horizontal field of view (degrees) the level wants at the sweet spot.
   * A phone at arm's length only spans ~12 degrees; illusions built for a peephole need much more.
   * The stage then scales the eye toward the screen, which keeps every viewing direction (so parallax
   * still feels right) but widens the view, like a wide-angle door viewer.
   */
  hFovDeg?: number;
  /** Every level explains itself: a short in-app version plus an in-depth page in docs/theory/. */
  theory: Theory;
  /** false for levels that don't use the viewpoint (hides the Touch/Tilt/Camera picker). */
  usesPose?: boolean;
  create(ctx: LevelContext): LevelInstance;
}

export interface Theory {
  title: string;
  /** Plain-language explanation, a few short paragraphs of trusted, authored HTML. */
  html: string;
  /** File name of the in-depth page in docs/theory/, e.g. "ames-room.md". */
  doc: string;
}

export interface LevelContext {
  scene: Scene;
  stage: Stage;
  screen: () => ScreenInfo;
  ui: LevelUI;
  /** DOM layer above the 3D canvas, for 2D content. Cleared when the level unloads. */
  overlay: HTMLElement;
}

export interface LevelInstance {
  update(dt: number, pose: HeadPose): void;
  /** Called after the screen size or orientation changed. */
  resize?(): void;
  dispose(): void;
}

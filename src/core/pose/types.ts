import type { Vec3 } from "../math/vec";

export type PoseSourceKind = "pointer" | "gyro" | "face";

/** The viewer's eye position in screen space, in meters (screen centered at origin, viewer at +z). */
export interface HeadPose {
  eye: Vec3;
  /** 0..1. Face tracking lowers it when the face is lost. */
  confidence: number;
  source: PoseSourceKind;
}

export interface PoseSource {
  readonly kind: PoseSourceKind;
  /** Must be called from a user gesture on iOS (permissions). Rejects with a readable message. */
  start(): Promise<void>;
  stop(): void;
  /** Raw (unfiltered) eye position, or null if nothing measured yet. */
  read(): HeadPose | null;
  /** Make the current physical position count as the sweet spot. */
  recenter(): void;
}

/** Physical description of the display, shared by all sources and the camera. */
export interface ScreenInfo {
  widthM: number;
  heightM: number;
  /** Default distance of the eye from the screen: the sweet spot. */
  restEye: Vec3;
  /** Where the front camera sits, in screen space (meters). */
  cameraPos: Vec3;
  isPhone: boolean;
}

/**
 * Estimate the physical screen size from CSS pixels.
 * iPhones are ~163 CSS px per inch (0.156 mm per point); desktops ~96 CSS px per inch.
 * Good to ~10%, which is fine for parallax. A calibration screen can refine it later.
 */
export function estimateScreen(cssW: number, cssH: number): ScreenInfo {
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const isPhone = coarse && Math.min(screen.width, screen.height) < 600;
  const mmPerPx = isPhone ? 0.156 : coarse ? 0.19 : 0.265;
  const widthM = (cssW * mmPerPx) / 1000;
  const heightM = (cssH * mmPerPx) / 1000;
  const restZ = isPhone ? 0.3 : coarse ? 0.4 : 0.6;
  // Front camera: top center of the device. In landscape we still assume "top" (good enough for now).
  return {
    widthM,
    heightM,
    restEye: [0, 0, restZ],
    cameraPos: [0, heightM / 2 + 0.006, 0],
    isPhone,
  };
}

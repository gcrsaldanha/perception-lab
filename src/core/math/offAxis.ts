import { type Vec3, cross, dot, normalize, sub } from "./vec";

/**
 * Off-axis ("head-coupled") projection, after Robert Kooima,
 * "Generalized Perspective Projection" (2008).
 *
 * The physical screen is a rectangle in world space. Given the viewer's eye,
 * we compute the asymmetric frustum whose near-plane window is exactly the
 * screen as seen from that eye. Rendering with it makes the display behave
 * like a window into the 3D scene behind it.
 */

export interface ScreenRect {
  /** Bottom-left, bottom-right and top-left corners, in meters. */
  pa: Vec3;
  pb: Vec3;
  pc: Vec3;
}

export interface Frustum {
  left: number;
  right: number;
  bottom: number;
  top: number;
  near: number;
  far: number;
}

/** A screen of the given physical size, centered at the origin in the z = 0 plane, facing +z. */
export function centeredScreen(widthM: number, heightM: number): ScreenRect {
  const w = widthM / 2;
  const h = heightM / 2;
  return { pa: [-w, -h, 0], pb: [w, -h, 0], pc: [-w, h, 0] };
}

export function offAxisFrustum(eye: Vec3, screen: ScreenRect, near: number, far: number): Frustum {
  const { pa, pb, pc } = screen;
  const vr = normalize(sub(pb, pa)); // screen right
  const vu = normalize(sub(pc, pa)); // screen up
  const vn = normalize(cross(vr, vu)); // screen normal, toward the viewer

  const va = sub(pa, eye);
  const vb = sub(pb, eye);
  const vc = sub(pc, eye);

  const d = -dot(vn, va); // eye-to-screen-plane distance
  if (d <= 1e-6) throw new Error("Eye must be in front of the screen");

  const k = near / d;
  return {
    left: dot(vr, va) * k,
    right: dot(vr, vb) * k,
    bottom: dot(vu, va) * k,
    top: dot(vu, vc) * k,
    near,
    far,
  };
}

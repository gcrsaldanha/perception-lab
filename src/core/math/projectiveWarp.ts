import { type Vec3, add, dot, scale, sub } from "./vec";

/**
 * The Ames-room transform.
 *
 * "Slide every point along its own ray from the eye" written as one projective map:
 *
 *     P' = E + (P - E) / (1 + m · (P - E))
 *
 * - Every point stays on its line of sight, so from the eye E the image is unchanged.
 * - It is a projective transformation, so planes stay planes and lines stay lines:
 *   walls stay flat, floor tiles keep straight edges, and the room is buildable.
 * - The vector m decides which way the room recedes. m = (mx, 0, 0) pushes the
 *   left side away from the eye and pulls the right side closer.
 */
export function warpPoint(p: Vec3, eye: Vec3, m: Vec3): Vec3 {
  const d = sub(p, eye);
  const s = 1 + dot(m, d);
  if (s <= 1e-6) throw new Error("Warp would send this point behind the eye");
  return add(eye, scale(d, 1 / s));
}

/** Depth scale factor applied to a point: how many times farther from the eye it ends up. */
export function depthFactor(p: Vec3, eye: Vec3, m: Vec3): number {
  return 1 / (1 + dot(m, sub(p, eye)));
}

/**
 * m = (mx, 0, 0) such that points at eye-relative x = -halfWidth end up `ratio`
 * times as far (scaled) as points at x = +halfWidth.
 * k(x) = 1 / (1 + mx x), so k(-a)/k(a) = (1 + mx a)/(1 - mx a) = ratio.
 */
export function lateralWarp(halfWidth: number, ratio: number): Vec3 {
  return [(ratio - 1) / (halfWidth * (ratio + 1)), 0, 0];
}

/** Warp a flat xyz array (e.g. a BufferGeometry position attribute) in place. */
export function warpPositions(positions: Float32Array | number[], eye: Vec3, m: Vec3): void {
  for (let i = 0; i < positions.length; i += 3) {
    const q = warpPoint([positions[i], positions[i + 1], positions[i + 2]], eye, m);
    positions[i] = q[0];
    positions[i + 1] = q[1];
    positions[i + 2] = q[2];
  }
}

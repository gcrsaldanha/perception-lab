import type { Vec3 } from "./vec";

/**
 * Forced-perspective alignment.
 *
 * A point drawn on the screen plane (z = 0) can be moved anywhere along its ray from a chosen eye E
 * without changing what that eye sees: P = E + k (p - E). k > 1 puts it behind the glass, k < 1 in
 * front of it. Do that with a different k for each piece of a picture and the picture only
 * assembles from E: from anywhere else the pieces drift apart by parallax.
 */
export function alongRay(p: readonly [number, number], eye: Vec3, k: number): Vec3 {
  return [eye[0] + k * (p[0] - eye[0]), eye[1] + k * (p[1] - eye[1]), eye[2] * (1 - k)];
}

/** Where the line from the eye through P crosses the screen plane z = 0 (null if P is not in front of the eye). */
export function projectToScreen(P: Vec3, eye: Vec3): [number, number] | null {
  const dz = eye[2] - P[2];
  if (dz <= 1e-9) return null;
  const t = eye[2] / dz;
  return [eye[0] + (P[0] - eye[0]) * t, eye[1] + (P[1] - eye[1]) * t];
}

/**
 * Worst on-screen misalignment (meters, on the screen plane) between where each 3D anchor appears
 * from `eye` and where it should appear (its 2D target).
 */
export function alignmentError(anchors: Vec3[], targets: [number, number][], eye: Vec3): number {
  let worst = 0;
  for (let i = 0; i < anchors.length; i++) {
    const s = projectToScreen(anchors[i], eye);
    if (!s) return Infinity;
    worst = Math.max(worst, Math.hypot(s[0] - targets[i][0], s[1] - targets[i][1]));
  }
  return worst;
}

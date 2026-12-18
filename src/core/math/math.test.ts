import { describe, expect, it } from "vitest";
import { Matrix4, PerspectiveCamera, Vector3 } from "three";
import { centeredScreen, offAxisFrustum } from "./offAxis";
import { depthFactor, lateralWarp, warpPoint } from "./projectiveWarp";
import { OneEuroFilter } from "./oneEuro";
import type { Vec3 } from "./vec";

const W = 0.07;
const H = 0.15;
const screen = centeredScreen(W, H);

/** Project a world point to NDC through an off-axis camera at `eye` (no rotation). */
function projectOffAxis(p: Vec3, eye: Vec3): [number, number] {
  const f = offAxisFrustum(eye, screen, 0.01, 100);
  const proj = new Matrix4().makePerspective(f.left, f.right, f.top, f.bottom, f.near, f.far);
  const v = new Vector3(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]).applyMatrix4(proj);
  return [v.x, v.y];
}

/** Direction of a point as seen from the eye (what the retina gets). */
function ray(p: Vec3, eye: Vec3): Vec3 {
  const d: Vec3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const n = Math.hypot(...d);
  return [d[0] / n, d[1] / n, d[2] / n];
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

describe("offAxisFrustum", () => {
  it("is symmetric for a centered eye and matches a normal perspective camera", () => {
    const z = 0.3;
    const f = offAxisFrustum([0, 0, z], screen, 0.01, 100);
    expect(f.left).toBeCloseTo(-f.right, 12);
    expect(f.bottom).toBeCloseTo(-f.top, 12);

    const fov = (2 * Math.atan(H / 2 / z) * 180) / Math.PI;
    const cam = new PerspectiveCamera(fov, W / H, 0.01, 100);
    const ours = new Matrix4().makePerspective(f.left, f.right, f.top, f.bottom, f.near, f.far);
    ours.elements.forEach((e, i) => expect(e).toBeCloseTo(cam.projectionMatrix.elements[i], 9));
  });

  it("shifts the window the opposite way when the eye moves right", () => {
    const f = offAxisFrustum([0.05, 0, 0.3], screen, 0.01, 100);
    expect(f.left).toBeLessThan(0);
    expect(Math.abs(f.left)).toBeGreaterThan(Math.abs(f.right));
  });

  it("pins points on the screen plane to the same pixel from any eye position", () => {
    for (let i = 0; i < 50; i++) {
      const p: Vec3 = [rand(-W / 2, W / 2), rand(-H / 2, H / 2), 0];
      const a = projectOffAxis(p, [0, 0, 0.3]);
      const b = projectOffAxis(p, [rand(-0.2, 0.2), rand(-0.2, 0.2), rand(0.1, 0.8)]);
      expect(b[0]).toBeCloseTo(a[0], 9);
      expect(b[1]).toBeCloseTo(a[1], 9);
      // and the screen corners map to the NDC corners
    }
    const corner = projectOffAxis([W / 2, H / 2, 0], [0.1, -0.05, 0.4]);
    expect(corner[0]).toBeCloseTo(1, 9);
    expect(corner[1]).toBeCloseTo(1, 9);
  });

  it("refuses an eye behind the screen", () => {
    expect(() => offAxisFrustum([0, 0, -0.1], screen, 0.01, 100)).toThrow();
  });
});

describe("projective warp (Ames room)", () => {
  const eye: Vec3 = [0, 0, 0.3];
  const m = lateralWarp(0.2, 2);

  it("leaves the image from the eye unchanged (the illusion)", () => {
    for (let i = 0; i < 200; i++) {
      const p: Vec3 = [rand(-0.2, 0.2), rand(-0.2, 0.2), rand(-1.5, -0.2)];
      const q = warpPoint(p, eye, m);
      const a = ray(p, eye);
      const b = ray(q, eye);
      for (let k = 0; k < 3; k++) expect(b[k]).toBeCloseTo(a[k], 9);
      const s = projectOffAxis(p, eye);
      const t = projectOffAxis(q, eye);
      expect(t[0]).toBeCloseTo(s[0], 9);
      expect(t[1]).toBeCloseTo(s[1], 9);
    }
  });

  it("changes the image from anywhere else (the reveal)", () => {
    const p: Vec3 = [-0.2, -0.1, -1];
    const other: Vec3 = [0.1, 0.05, 0.3];
    const s = projectOffAxis(p, other);
    const t = projectOffAxis(warpPoint(p, eye, m), other);
    expect(Math.hypot(s[0] - t[0], s[1] - t[1])).toBeGreaterThan(0.05);
  });

  it("puts the left side twice as far (relative) as the right side", () => {
    const left = depthFactor([-0.2, 0, -1], eye, m);
    const right = depthFactor([0.2, 0, -1], eye, m);
    expect(left / right).toBeCloseTo(2, 9);
  });

  it("keeps planes flat (a wall stays buildable)", () => {
    // Four coplanar points on the floor y = -0.1 -> warped points must stay coplanar.
    const floor: Vec3[] = [
      [-0.2, -0.1, -0.4],
      [0.2, -0.1, -0.4],
      [0.2, -0.1, -1.2],
      [-0.13, -0.1, -0.77],
    ];
    const pts = floor.map((p) => warpPoint(p, eye, m));
    const [a, b, c, d] = pts.map((p) => new Vector3(...p));
    const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
    expect(n.dot(new Vector3().subVectors(d, a))).toBeCloseTo(0, 9);
  });
});

describe("OneEuroFilter", () => {
  it("passes a constant through", () => {
    const f = new OneEuroFilter(1, 0);
    let y = 0;
    for (let i = 0; i < 100; i++) y = f.filter(5, i / 60);
    expect(y).toBeCloseTo(5, 6);
  });

  it("reduces jitter", () => {
    const f = new OneEuroFilter(0.5, 0);
    let rawVar = 0;
    let outVar = 0;
    for (let i = 0; i < 600; i++) {
      const noise = Math.sin(i * 12.9898) * 0.01;
      const y = f.filter(noise, i / 60);
      if (i > 60) {
        rawVar += noise * noise;
        outVar += y * y;
      }
    }
    expect(outVar).toBeLessThan(rawVar / 4);
  });
});

import { alignmentError, alongRay, projectToScreen } from "./alignment";

describe("forced-perspective alignment", () => {
  const eye: Vec3 = [0.05, -0.03, 0.3];
  const pts: [number, number][] = [
    [0.01, 0.02],
    [-0.03, 0.04],
    [0.02, -0.05],
  ];
  const ks = [0.7, 1.8, 3.1];
  const anchors = pts.map((p, i) => alongRay(p, eye, ks[i]));

  it("projects each piece back onto its drawn position from the chosen eye", () => {
    anchors.forEach((a, i) => {
      const s = projectToScreen(a, eye)!;
      expect(s[0]).toBeCloseTo(pts[i][0], 12);
      expect(s[1]).toBeCloseTo(pts[i][1], 12);
    });
    expect(alignmentError(anchors, pts, eye)).toBeLessThan(1e-12);
  });

  it("falls apart from anywhere else, more for bigger moves", () => {
    const small = alignmentError(anchors, pts, [0.06, -0.03, 0.3]);
    const big = alignmentError(anchors, pts, [0.12, -0.03, 0.3]);
    expect(small).toBeGreaterThan(1e-4);
    expect(big).toBeGreaterThan(small);
  });

  it("puts k < 1 in front of the glass and k > 1 behind it", () => {
    expect(alongRay([0, 0], eye, 0.5)[2]).toBeGreaterThan(0);
    expect(alongRay([0, 0], eye, 2)[2]).toBeLessThan(0);
  });

  it("reports pieces behind the eye as infinitely wrong", () => {
    expect(alignmentError(anchors, pts, [0, 0, 0.05])).toBe(Infinity);
  });
});

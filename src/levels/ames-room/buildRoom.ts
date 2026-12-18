import {
  BufferGeometry,
  Color,
  FrontSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
} from "three";
import { lateralWarp, warpPoint } from "../../core/math/projectiveWarp";
import { type Vec3, cross, dot, sub } from "../../core/math/vec";
import type { ScreenInfo } from "../../core/pose/types";

/** Dimensions of the nominal ("what you think you see") room, in screen-space meters. */
export interface RoomDims {
  eye: Vec3; // sweet spot (the peephole)
  W: number; // width
  H: number; // height
  D: number; // depth
  zF: number; // front edge (behind the screen)
  zB: number; // back wall
  yFloor: number;
  yCeil: number;
}

/** Apparent depth ratio between the far-left and far-right corners (the brief's "about twice"). */
export const AMES_RATIO = 2;

/**
 * Size the room so that, from the sweet spot, the back wall fills the visible part of the screen
 * (between the top bar and the controls) and the floor is about square. With m pulling the right
 * side 25% closer, the front edge must start far enough behind the glass to stay behind it:
 * f >= 0.4 * eye distance.
 */
export function roomDims(s: ScreenInfo, eye: Vec3, view: { yTop: number; yBottom: number }): RoomDims {
  const zE = eye[2];
  const f = 0.5 * zE;
  const visH = Math.max(view.yTop - view.yBottom, s.heightM * 0.3);
  const yMid = (view.yTop + view.yBottom) / 2;
  // Match the room's proportions to the visible area (still a plausible room: 0.45 to 1.05 as tall as wide),
  // so its walls run past the screen edges in portrait and landscape alike.
  const hw = Math.min(Math.max((visH / s.widthM) * 0.8, 0.45), 1.05);
  // Floor depth = 0.85 x width. Solve W = c * (zE + f + D) / zE for the tighter of the two fits.
  const c = Math.min(0.94 * s.widthM, (0.94 * visH) / hw);
  const W = Math.min((c * (zE + f)) / Math.max(zE - 0.85 * c, zE * 0.05), 40 * zE);
  const H = W * hw;
  const D = 0.85 * W;
  const scale = (zE + f + D) / zE;
  const yc = yMid * scale; // center of the back wall, projected onto the visible area's center
  return { eye, W, H, D, zF: -f, zB: -f - D, yFloor: yc - H / 2, yCeil: yc + H / 2 };
}

export function warpVector(d: RoomDims, amount: number): Vec3 {
  const m = lateralWarp(d.W / 2, AMES_RATIO);
  return [m[0] * amount, m[1] * amount, m[2] * amount];
}

type Quad = [Vec3, Vec3, Vec3, Vec3];

/** A mesh made of flat-colored quads whose vertices can be re-warped any time. */
class WarpableMesh {
  readonly geometry = new BufferGeometry();
  private nominal: number[] = [];
  private colors: number[] = [];

  /** Faces are wound to face `inside`, so with back-face culling the room becomes a dollhouse from outside. */
  constructor(private inside: Vec3) {}

  quad(q: Quad, color: Color): void {
    const normal = cross(sub(q[1], q[0]), sub(q[2], q[0]));
    const [a, b, c, d] = dot(normal, sub(this.inside, q[0])) < 0 ? [q[3], q[2], q[1], q[0]] : q;
    for (const p of [a, b, c, a, c, d]) {
      this.nominal.push(p[0], p[1], p[2]);
      this.colors.push(color.r, color.g, color.b);
    }
  }

  finish(): void {
    this.geometry.setAttribute("position", new Float32BufferAttribute(this.nominal.slice(), 3));
    this.geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
  }

  warp(eye: Vec3, m: Vec3): void {
    const pos = this.geometry.getAttribute("position") as Float32BufferAttribute;
    const n = this.nominal;
    for (let i = 0; i < n.length; i += 3) {
      const q = warpPoint([n[i], n[i + 1], n[i + 2]], eye, m);
      pos.setXYZ(i / 3, q[0], q[1], q[2]);
    }
    pos.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}

class WarpableLines {
  readonly geometry = new BufferGeometry();
  private nominal: number[] = [];
  seg(a: Vec3, b: Vec3): void {
    this.nominal.push(...a, ...b);
  }
  finish(): void {
    this.geometry.setAttribute("position", new Float32BufferAttribute(this.nominal.slice(), 3));
  }
  warp(eye: Vec3, m: Vec3): void {
    const pos = this.geometry.getAttribute("position") as Float32BufferAttribute;
    const n = this.nominal;
    for (let i = 0; i < n.length; i += 3) {
      const q = warpPoint([n[i], n[i + 1], n[i + 2]], eye, m);
      pos.setXYZ(i / 3, q[0], q[1], q[2]);
    }
    pos.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}

const C = (hex: string, k = 1) => new Color(hex).multiplyScalar(k);

/** Rectangle on a plane given an origin and two edge vectors, split into nu x nv cells. */
function cells(o: Vec3, u: Vec3, v: Vec3, nu: number, nv: number, color: (i: number, j: number) => Color, out: WarpableMesh) {
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const p = (a: number, b: number): Vec3 => [
        o[0] + u[0] * (a / nu) + v[0] * (b / nv),
        o[1] + u[1] * (a / nu) + v[1] * (b / nv),
        o[2] + u[2] * (a / nu) + v[2] * (b / nv),
      ];
      out.quad([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], color(i, j));
    }
}

/**
 * The room. Everything is unlit flat color on purpose: real Ames rooms are lit evenly, because
 * shading on the slanted walls would give the trick away.
 */
export class AmesRoom {
  readonly group = new Group();
  private base: WarpableMesh;
  private decor: WarpableMesh; // window, rails: drawn on top of the walls
  private edges = new WarpableLines();
  private meshes: Mesh[] = [];

  constructor(readonly d: RoomDims) {
    const inside: Vec3 = [0, (d.yFloor + d.yCeil) / 2, (d.zF + d.zB) / 2];
    this.base = new WarpableMesh(inside);
    this.decor = new WarpableMesh(inside);
    const { W, D, zF, zB, yFloor: y0, yCeil: y1 } = d;
    const xL = -W / 2;
    const xR = W / 2;
    const Hh = y1 - y0;
    const b = this.base;

    // Floor: checkerboard, 8 x 8.
    cells([xL, y0, zF], [W, 0, 0], [0, 0, -D], 8, 8, (i, j) => ((i + j) % 2 ? C("#f1ece1") : C("#262a33")), b);
    // Ceiling with plank stripes.
    cells([xL, y1, zF], [W, 0, 0], [0, 0, -D], 1, 6, (_, j) => C(j % 2 ? "#cfc6b4" : "#d9d1c0"), b);
    // Back wall: vertical wallpaper stripes (they help the eye read "parallel walls").
    cells([xL, y0, zB], [W, 0, 0], [0, Hh, 0], 14, 1, (i) => C(i % 2 ? "#2f8f99" : "#2a8089"), b);
    // Side walls, slightly darker.
    cells([xL, y0, zF], [0, 0, -D], [0, Hh, 0], 10, 1, (i) => C(i % 2 ? "#2f8f99" : "#2a8089", 0.82), b);
    cells([xR, y0, zB], [0, 0, D], [0, Hh, 0], 10, 1, (i) => C(i % 2 ? "#2f8f99" : "#2a8089", 0.82), b);

    // Decor (polygon-offset on top of the walls).
    const k = this.decor;
    const winW = W * 0.34;
    const winH = Hh * 0.36;
    const wx = -winW / 2;
    const wy = y0 + Hh * 0.42;
    const frame = C("#f4efe4");
    const t = winW * 0.06;
    k.quad([[wx - t, wy - t, zB], [wx + winW + t, wy - t, zB], [wx + winW + t, wy + winH + t, zB], [wx - t, wy + winH + t, zB]], frame);
    cells([wx, wy, zB], [winW, 0, 0], [0, winH, 0], 2, 2, (_i, j) => (j ? C("#a9dcff") : C("#7fc3f5")), k);
    // Skirting and dado rail on all three walls.
    const rail = (y: number, h: number, col: Color) => {
      k.quad([[xL, y, zB], [xR, y, zB], [xR, y + h, zB], [xL, y + h, zB]], col);
      k.quad([[xL, y, zF], [xL, y, zB], [xL, y + h, zB], [xL, y + h, zF]], col.clone().multiplyScalar(0.82));
      k.quad([[xR, y, zB], [xR, y, zF], [xR, y + h, zF], [xR, y + h, zB]], col.clone().multiplyScalar(0.82));
    };
    rail(y0, Hh * 0.06, C("#f4efe4"));
    rail(y0 + Hh * 0.33, Hh * 0.025, C("#16474d"));
    // Window crossbars.
    k.quad([[wx + winW / 2 - t / 2, wy, zB], [wx + winW / 2 + t / 2, wy, zB], [wx + winW / 2 + t / 2, wy + winH, zB], [wx + winW / 2 - t / 2, wy + winH, zB]], frame);
    k.quad([[wx, wy + winH / 2 - t / 2, zB], [wx + winW, wy + winH / 2 - t / 2, zB], [wx + winW, wy + winH / 2 + t / 2, zB], [wx, wy + winH / 2 + t / 2, zB]], frame);

    // Corner edges.
    const e = this.edges;
    const corners = (z: number): Vec3[] => [[xL, y0, z], [xR, y0, z], [xR, y1, z], [xL, y1, z]];
    const [a0, a1, a2, a3] = corners(zB);
    const [f0, f1, f2, f3] = corners(zF);
    e.seg(a0, a1); e.seg(a1, a2); e.seg(a2, a3); e.seg(a3, a0);
    e.seg(a0, f0); e.seg(a1, f1); e.seg(a2, f2); e.seg(a3, f3);

    b.finish();
    k.finish();
    e.finish();
    const baseMesh = new Mesh(b.geometry, new MeshBasicMaterial({ vertexColors: true, side: FrontSide }));
    const decorMesh = new Mesh(
      k.geometry,
      new MeshBasicMaterial({ vertexColors: true, side: FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    );
    const edgeLines = new LineSegments(e.geometry, new LineBasicMaterial({ color: "#0b2a2e" }));
    this.meshes = [baseMesh, decorMesh];
    this.group.add(baseMesh, decorMesh, edgeLines);
  }

  setWarp(amount: number): void {
    const m = warpVector(this.d, amount);
    this.base.warp(this.d.eye, m);
    this.decor.warp(this.d.eye, m);
    this.edges.warp(this.d.eye, m);
  }

  /** Where a nominal floor point really is after warping. */
  floorPoint(x: number, z: number, amount: number): Vec3 {
    return warpPoint([x, this.d.yFloor, z], this.d.eye, warpVector(this.d, amount));
  }

  /** The nominal room as a wireframe: "what you thought you saw". */
  ghost(): LineSegments {
    const { W, zF, zB, yFloor: y0, yCeil: y1 } = this.d;
    const xL = -W / 2;
    const xR = W / 2;
    const pts: number[] = [];
    const s = (a: Vec3, b: Vec3) => pts.push(...a, ...b);
    const c = (z: number): Vec3[] => [[xL, y0, z], [xR, y0, z], [xR, y1, z], [xL, y1, z]];
    const [a0, a1, a2, a3] = c(zB);
    const [f0, f1, f2, f3] = c(zF);
    s(a0, a1); s(a1, a2); s(a2, a3); s(a3, a0);
    s(f0, f1); s(f1, f2); s(f2, f3); s(f3, f0);
    s(a0, f0); s(a1, f1); s(a2, f2); s(a3, f3);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pts, 3));
    return new LineSegments(g, new LineBasicMaterial({ color: "#ffd166", transparent: true, opacity: 0 }));
  }

  dispose(): void {
    for (const m of this.meshes) (m.material as MeshBasicMaterial).dispose();
    this.base.geometry.dispose();
    this.decor.geometry.dispose();
    this.edges.geometry.dispose();
  }
}

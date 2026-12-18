import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";

/**
 * A face built from code: a height field over an oval, in units of the face's width.
 * u in [-1, 1] across, v in [-1, 1] up. Returns how far the surface sticks out toward the viewer.
 */
export function faceDepth(u: number, v: number): number {
  const r2 = u * u + v * v;
  if (r2 >= 1) return 0;
  const g = (x: number, y: number, sx: number, sy: number) => Math.exp(-((x / sx) ** 2 + (y / sy) ** 2));
  const au = Math.abs(u);
  let d = 0.42 * Math.sqrt(1 - r2);
  // Nose: a ridge that grows toward the tip, then the tip and nostrils.
  const along = Math.min(Math.max((0.32 - v) / 0.5, 0), 1);
  if (v > -0.25) d += 0.13 * along * along * Math.exp(-((u / (0.08 + 0.07 * along)) ** 2));
  d += 0.05 * g(u, v + 0.2, 0.11, 0.08);
  d += 0.03 * g(au - 0.09, v + 0.22, 0.05, 0.04);
  // Eye sockets, with the eyeballs inside them, and the brow above.
  d -= 0.1 * g(au - 0.33, v - 0.2, 0.17, 0.1);
  d += 0.045 * g(au - 0.33, v - 0.19, 0.09, 0.05);
  d += 0.05 * g(au - 0.3, v - 0.36, 0.24, 0.06);
  // Cheeks, lips, the groove between them, and the chin.
  d += 0.04 * g(au - 0.42, v + 0.1, 0.18, 0.18);
  d += 0.05 * g(u, v + 0.46, 0.24, 0.08);
  d -= 0.02 * g(u, v + 0.46, 0.2, 0.015);
  d += 0.045 * g(u, v + 0.74, 0.2, 0.1);
  // Fade to a clean rim at the edge of the oval.
  return d * Math.min(1, (1 - r2) * 6);
}

/** Painted features: they make the "it's a face" prior even stronger. */
function paintFace(): CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const X = (u: number) => ((u + 1) / 2) * W;
  const Y = (v: number) => ((1 - v) / 2) * H;
  g.fillStyle = "#e8b896";
  g.fillRect(0, 0, W, H);
  // Cheek blush
  for (const s of [-1, 1]) {
    const grd = g.createRadialGradient(X(s * 0.42), Y(-0.12), 4, X(s * 0.42), Y(-0.12), 70);
    grd.addColorStop(0, "rgba(220,120,110,0.35)");
    grd.addColorStop(1, "rgba(220,120,110,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
  }
  for (const s of [-1, 1]) {
    // Eye white, iris, pupil
    g.fillStyle = "#f6f1ea";
    g.beginPath();
    g.ellipse(X(s * 0.33), Y(0.19), 0.12 * W / 2, 0.055 * H / 2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#4a6b8a";
    g.beginPath();
    g.arc(X(s * 0.33), Y(0.19), 0.05 * W / 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#15171c";
    g.beginPath();
    g.arc(X(s * 0.33), Y(0.19), 0.022 * W / 2, 0, Math.PI * 2);
    g.fill();
    // Brow
    g.strokeStyle = "#5a3b28";
    g.lineWidth = 11;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(X(s * 0.18), Y(0.33));
    g.quadraticCurveTo(X(s * 0.32), Y(0.4), X(s * 0.47), Y(0.34));
    g.stroke();
  }
  // Lips
  g.fillStyle = "#c0625a";
  g.beginPath();
  g.ellipse(X(0), Y(-0.46), 0.2 * W / 2, 0.06 * H / 2, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#8c3f3a";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(X(-0.19), Y(-0.46));
  g.quadraticCurveTo(X(0), Y(-0.48), X(0.19), Y(-0.46));
  g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * A face mesh whose depth can be morphed: +1 is a normal (convex) face, -1 the inside of a mask.
 * The edge vertices are pulled onto the oval so the rim is smooth.
 */
export class Face {
  readonly mesh: Mesh;
  private base: Float32Array; // depth per vertex, in face widths
  private width: number;
  depthSign = 1;

  constructor(width: number, height: number, n = 110) {
    this.width = width;
    const m = Math.round(n * (height / width));
    const pos: number[] = [];
    const uv: number[] = [];
    const base: number[] = [];
    for (let j = 0; j <= m; j++) {
      for (let i = 0; i <= n; i++) {
        let u = (i / n) * 2 - 1;
        let v = (j / m) * 2 - 1;
        const r = Math.hypot(u, v);
        if (r > 1) {
          u /= r;
          v /= r;
        }
        pos.push((u * width) / 2, (v * height) / 2, 0);
        uv.push((u + 1) / 2, (v + 1) / 2);
        base.push(faceDepth(u, v));
      }
    }
    const idx: number[] = [];
    const row = n + 1;
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const a = j * row + i;
        idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.base = new Float32Array(base);
    const mat = new MeshStandardMaterial({ map: paintFace(), roughness: 0.75, metalness: 0, side: DoubleSide });
    this.mesh = new Mesh(geo, mat);
    this.setDepth(1);
  }

  /** s = +1 convex, 0 flat, -1 hollow. */
  setDepth(s: number): void {
    this.depthSign = s;
    const p = this.mesh.geometry.getAttribute("position") as Float32BufferAttribute;
    const arr = p.array as Float32Array;
    for (let k = 0; k < this.base.length; k++) arr[k * 3 + 2] = s * this.base[k] * this.width;
    p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.mesh.geometry.computeBoundingSphere();
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    const m = this.mesh.material as MeshStandardMaterial;
    m.map?.dispose();
    m.dispose();
  }
}

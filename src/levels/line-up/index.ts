import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
  Box3,
  Sphere,
  Color,
} from "three";
import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import { LevelUI } from "../../core/app/LevelUI";
import { sfx } from "../../core/app/sound";
import { lerp, tween } from "../../core/app/tween";
import { alignmentError, alongRay } from "../../core/math/alignment";
import type { Vec3 } from "../../core/math/vec";
import type { HeadPose, PoseSourceKind } from "../../core/pose/types";
import { FIGURES, type Figure } from "./figures";
import { LINEUP_EXPLAINER } from "./explainer";

export const lineUp: Level = {
  id: "line-up",
  title: "Line up",
  blurb: "Pieces float at different depths. Find the one spot where they make a picture.",
  // Peephole lens: keeps every line of sight but packs the depths tighter, so "See the trick" is readable.
  hFovDeg: 50,
  theory: { title: "Line up: forced perspective", html: LINEUP_EXPLAINER, doc: "line-up.md" },
  create: (ctx) => new LineUp(ctx),
};

/** Per figure: where the secret viewpoint is (fractions of the rest distance) and each piece's depth factor. */
const SETUP: Record<string, { eye: [number, number, number]; k: number[] }> = {
  eye: { eye: [0.18, 0.12, 1], k: [2.8, 1.9, 1.25, 0.78] }, // back-to-front, so the layers overlap correctly
  penrose: { eye: [-0.32, 0.2, 1], k: [0.8, 2.9, 1.7] },
  word: { eye: [0.36, -0.26, 0.85], k: [2.8, 0.8, 1.9, 1.25] },
};

/** How close (fraction of the visible height) counts as aligned, and for how long. Sensors are noisier. */
const TOLERANCE: Record<PoseSourceKind, { tol: number; hold: number }> = {
  pointer: { tol: 0.02, hold: 0.05 },
  gyro: { tol: 0.04, hold: 0.35 },
  face: { tol: 0.045, hold: 0.35 },
};

class LineUp implements LevelInstance {
  private root = new Group();
  private meshes: Mesh[] = [];
  private baseColors: Color[] = [];
  private anchors: Vec3[] = [];
  private targets: [number, number][] = [];
  private eyeStar: Vec3 = [0, 0, 0.3]; // secret viewpoint, in the window camera's (view) space
  private eyeStarPhys: Vec3 = [0, 0, 0.3]; // the same, in physical pose space (where the head must be)
  private visH = 0.1;
  private rays!: LineSegments;
  private eyeDot!: Mesh;
  private index = 0;
  private hold = 0;
  private solved = false;
  private busy = false;
  private revealed = false;

  constructor(private ctx: LevelContext) {
    ctx.scene.add(this.root);
    this.start(0);
  }

  private get fig(): Figure {
    return FIGURES[this.index];
  }

  private start(i: number) {
    this.index = i;
    this.solved = false;
    this.revealed = false;
    this.hold = 0;
    this.ctx.stage.hub.recenter();
    this.controlsPlaying();
    this.build();
  }

  private controlsPlaying() {
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.button("Start over", () => this.ctx.stage.hub.recenter());
    ui.button("Skip", () => this.next());
  }

  private build() {
    this.root.traverse((o) => (o as Mesh).geometry?.dispose());
    this.root.clear();
    this.meshes = [];
    this.baseColors = [];
    this.anchors = [];
    this.targets = [];

    const { stage } = this.ctx;
    const s = stage.screen;
    const vis = stage.visibleRect();
    this.visH = vis.yTop - vis.yBottom;
    const setup = SETUP[this.fig.id];
    const z = s.restEye[2];
    this.eyeStarPhys = [setup.eye[0] * z, setup.eye[1] * z, setup.eye[2] * z];
    this.eyeStar = stage.toView(this.eyeStarPhys);

    // Fit the flat picture into the visible area of the screen plane.
    const pieces = this.fig.pieces();
    const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const p of pieces)
      for (const v of p.shape.extractPoints(12).shape) {
        box.x0 = Math.min(box.x0, v.x);
        box.x1 = Math.max(box.x1, v.x);
        box.y0 = Math.min(box.y0, v.y);
        box.y1 = Math.max(box.y1, v.y);
      }
    const sc = Math.min((0.84 * s.widthM) / (box.x1 - box.x0), (0.62 * this.visH) / (box.y1 - box.y0));
    const cx = -((box.x0 + box.x1) / 2) * sc;
    const cy = (vis.yTop + vis.yBottom) / 2 - ((box.y0 + box.y1) / 2) * sc;
    const toScreen = new Matrix4().makeTranslation(cx, cy, 0).multiply(new Matrix4().makeScale(sc, sc, 1));
    const E = new Vector3(...this.eyeStar);

    pieces.forEach((p, i) => {
      const k = setup.k[i % setup.k.length];
      // Slide the flat piece along the rays from the secret eye: uniform scale by k about E.
      const along = new Matrix4()
        .makeTranslation(E.x, E.y, E.z)
        .multiply(new Matrix4().makeScale(k, k, k))
        .multiply(new Matrix4().makeTranslation(-E.x, -E.y, -E.z));
      const g = new ShapeGeometry(p.shape, 24);
      g.applyMatrix4(toScreen);
      g.computeBoundingBox();
      const bb = g.boundingBox!;
      // Anchors: two opposite corners of the piece's outline, as drawn on the screen plane.
      for (const t of [
        [bb.min.x, bb.min.y],
        [bb.max.x, bb.max.y],
      ] as [number, number][]) {
        this.targets.push(t);
        this.anchors.push(alongRay(t, this.eyeStar, k));
      }
      g.applyMatrix4(along);
      const color = new Color(p.color);
      const m = new Mesh(g, new MeshBasicMaterial({ color, side: DoubleSide }));
      this.baseColors.push(color.clone());
      this.meshes.push(m);
      this.root.add(m);
    });

    // Reveal helpers: the secret eye and rays through each piece.
    const pts: number[] = [];
    for (const a of this.anchors) {
      const far = new Vector3(...a).sub(E).multiplyScalar(1.15).add(E);
      pts.push(E.x, E.y, E.z, far.x, far.y, far.z);
    }
    const rg = new BufferGeometry();
    rg.setAttribute("position", new Float32BufferAttribute(pts, 3));
    this.rays = new LineSegments(rg, new LineBasicMaterial({ color: "#ffd166", transparent: true, opacity: 0 }));
    this.eyeDot = new Mesh(new SphereGeometry(this.eyeStar[2] * 0.04, 16, 12), new MeshBasicMaterial({ color: "#ffd166" }));
    this.eyeDot.position.copy(E);
    this.eyeDot.visible = false;
    this.root.add(this.rays, this.eyeDot);
  }

  update(dt: number, pose: HeadPose): void {
    if (this.solved || this.busy) return;
    const eye = this.ctx.stage.toView(pose.eye);
    const err = alignmentError(this.anchors, this.targets, eye) / this.visH;
    const close = Math.max(0, 1 - err / 0.35) ** 1.6;
    const how = pose.source === "pointer" ? "Drag and pinch" : pose.source === "gyro" ? "Tilt the phone" : "Move your head";
    this.ctx.ui.setHint(`${this.fig.prompt} ${how}. ${LevelUI.meter(close)}`, close > 0.85 ? "good" : "neutral");

    const { tol, hold } = TOLERANCE[pose.source];
    if (err < tol) {
      this.hold += dt;
      if (this.hold >= hold) void this.solve(pose.source);
    } else this.hold = 0;
  }

  private async solve(source: PoseSourceKind) {
    this.solved = true;
    this.busy = true;
    sfx.lock();
    const hub = this.ctx.stage.hub;
    if (source === "pointer") {
      // Snap the last millimetres, so the picture locks perfectly.
      const rest = this.ctx.stage.screen.restEye;
      const [x0, y0, z0] = hub.pointer.offset;
      const [x1, y1, z1] = [this.eyeStarPhys[0] - rest[0], this.eyeStarPhys[1] - rest[1], this.eyeStarPhys[2]];
      void tween(220, (t) => hub.pointer.set(lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, t)));
    }
    // Flash white and back.
    await tween(500, (t) => {
      const f = Math.sin(t * Math.PI);
      this.meshes.forEach((m, i) => (m.material as MeshBasicMaterial).color.copy(this.baseColors[i]).lerp(new Color("#ffffff"), f * 0.8));
    });
    this.busy = false;
    this.ctx.ui.setHint(`<b>Locked!</b> ${this.fig.note}`, "good");
    this.controlsSolved();
  }

  private controlsSolved() {
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.button(this.revealed ? "Back to my view" : "See the trick", () => (this.revealed ? this.back() : this.reveal()));
    const last = this.index === FIGURES.length - 1;
    ui.button(last ? "What happened?" : "Next", () => (last ? this.finish() : this.next()), { primary: true });
  }

  private async reveal() {
    if (this.busy) return;
    this.busy = true;
    // Frame the pieces (not the eye) from 45 degrees in front: faces visible, depth spread obvious.
    const box = new Box3();
    this.meshes.forEach((m) => box.expandByObject(m));
    const sphere = box.getBoundingSphere(new Sphere());
    const target = sphere.center;
    const cam = this.ctx.stage.orbitCam;
    const vfov = (55 * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    const dist = (sphere.radius / Math.sin(Math.min(vfov, hfov) / 2)) * 1.05;
    const pos = target.clone().add(new Vector3(0.75, 0.3, 0.85).normalize().multiplyScalar(dist));
    this.eyeDot.visible = true;
    await this.ctx.stage.flyOut(pos, target, 55, 1500, (t) => ((this.rays.material as LineBasicMaterial).opacity = 0.6 * t));
    this.revealed = true;
    this.busy = false;
    this.ctx.ui.setHint("Seen from an angle: the pieces are scattered in depth. Yellow lines: the secret lines of sight. Drag to look around.", "neutral");
    this.controlsSolved();
  }

  private async back() {
    if (this.busy) return;
    this.busy = true;
    const { stage } = this.ctx;
    const rest = stage.screen.restEye;
    const e = this.eyeStarPhys;
    stage.hub.pointer.set(e[0] - rest[0], e[1] - rest[1], e[2]);
    await stage.flyBack(e, 1200, (t) => ((this.rays.material as LineBasicMaterial).opacity = 0.6 * (1 - t)));
    this.eyeDot.visible = false;
    this.revealed = false;
    this.busy = false;
    this.ctx.ui.setHint(`<b>Locked!</b> ${this.fig.note}`, "good");
    this.controlsSolved();
  }

  private async next() {
    if (this.busy) return;
    if (this.revealed) await this.back();
    this.start((this.index + 1) % FIGURES.length);
  }

  private finish() {
    this.ctx.ui.showTheory();
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.button("Play again", () => this.start(0), { primary: true });
    ui.button("What happened?", () => ui.showTheory());
  }

  resize(): void {
    if (!this.revealed) this.build();
  }

  dispose(): void {
    this.root.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as MeshBasicMaterial | undefined)?.dispose?.();
    });
  }
}

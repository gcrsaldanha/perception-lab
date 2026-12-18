import { Box3, BufferGeometry, Float32BufferAttribute, Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from "three";
import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import { lerp, tween } from "../../core/app/tween";
import type { HeadPose } from "../../core/pose/types";
import { depthFactor } from "../../core/math/projectiveWarp";
import { AmesRoom, roomDims, warpVector, type RoomDims } from "./buildRoom";
import { AMES_EXPLAINER } from "./explainer";
import { disposeGroup, makePerson } from "./person";

export const amesRoom: Level = {
  id: "ames-room",
  title: "Ames room",
  blurb: "Two identical people, one room. Find out why one looks like a giant.",
  hFovDeg: 55,
  theory: { title: "The Ames room", html: AMES_EXPLAINER, doc: "ames-room.md" },
  create: (ctx) => new AmesRoomLevel(ctx),
};

class AmesRoomLevel implements LevelInstance {
  private root = new Group();
  private room!: AmesRoom;
  private d!: RoomDims;
  private people: Group[] = [];
  private ghost!: LineSegments;
  private rays!: LineSegments;
  private eyeDot!: Mesh;
  private amount = 1;
  private revealed = false;
  private seenExplainer = false;
  private busy = false;
  private revealBtn: HTMLButtonElement;
  private explainBtn: HTMLButtonElement;

  constructor(private ctx: LevelContext) {
    ctx.scene.add(this.root);
    ctx.scene.add(new HemisphereLight("#fff8ee", "#3a4048", 2.2));

    const ui = ctx.ui;
    ui.button("Peephole", () => this.toPeephole());
    this.revealBtn = ui.button("Reveal", () => (this.revealed ? this.unreveal() : this.reveal()), { primary: true });
    ui.slider("Distortion", 0, 1, 1, (v) => this.setAmount(v));
    this.explainBtn = ui.button("What happened?", () => this.explain());
    this.explainBtn.hidden = true;
    ui.setHint("&nbsp;");
    this.build(); // after the controls exist, so the room is framed above them
  }

  private build() {
    if (this.room) {
      this.root.remove(this.room.group, this.ghost, this.rays, this.eyeDot, ...this.people);
      this.room.dispose();
      this.people.forEach(disposeGroup);
    }
    this.d = roomDims(this.ctx.screen(), this.ctx.stage.restEye, this.ctx.stage.visibleRect());
    this.room = new AmesRoom(this.d);
    this.ghost = this.room.ghost();
    const h = this.d.H * 0.5;
    this.people = [makePerson(h, "#e4572e"), makePerson(h, "#f3a712")];
    this.rays = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: "#ffd166", transparent: true, opacity: 0 }));
    this.eyeDot = new Mesh(new SphereGeometry(this.d.W * 0.02, 16, 12), new MeshBasicMaterial({ color: "#ffd166" }));
    this.eyeDot.position.set(...this.d.eye);
    this.eyeDot.visible = false;
    this.root.add(this.room.group, this.ghost, this.rays, this.eyeDot, ...this.people);
    this.setAmount(this.amount);
  }

  private setAmount(a: number) {
    this.amount = a;
    this.room.setWarp(a);
    const { W, D, zB } = this.d;
    const spots: [number, number][] = [
      [-0.32 * W, zB + 0.14 * D],
      [0.32 * W, zB + 0.14 * D],
    ];
    spots.forEach(([x, z], i) => this.people[i].position.set(...this.room.floorPoint(x, z, a)));
    this.updateRays();
  }

  /** Lines from the peephole through each nominal back corner, out to the real (warped) corner. */
  private updateRays() {
    const { W, zB, yFloor, yCeil, eye } = this.d;
    const m = warpVector(this.d, this.amount);
    const pts: number[] = [];
    for (const x of [-W / 2, W / 2])
      for (const y of [yFloor, yCeil]) {
        const k = depthFactor([x, y, zB], eye, m);
        const t = Math.max(1, k) * 1.08; // extend a little past the farther of the two corners
        pts.push(...eye, eye[0] + (x - eye[0]) * t, eye[1] + (y - eye[1]) * t, eye[2] + (zB - eye[2]) * t);
      }
    this.rays.geometry.setAttribute("position", new Float32BufferAttribute(pts, 3));
    this.rays.geometry.computeBoundingSphere();
  }

  private async toPeephole() {
    const hub = this.ctx.stage.hub;
    if (this.revealed) return this.unreveal();
    if (hub.active.kind !== "pointer") {
      hub.recenter(); // sensors: "where I am now" becomes the peephole
      return;
    }
    const [x, y, z] = hub.pointer.offset;
    const rz = this.ctx.screen().restEye[2];
    await tween(450, (t) => hub.pointer.set(lerp(x, 0, t), lerp(y, 0, t), lerp(z, rz, t)));
  }

  private async reveal() {
    if (this.busy) return;
    this.busy = true;
    const { stage } = this.ctx;
    // Glide to the peephole first, so the fly-out starts from the illusion.
    await stage.glideEye(stage.screen.restEye);
    stage.hub.pointer.recenter();
    this.eyeDot.visible = true;
    // Frame the real (warped) room from above and slightly in front: a dollhouse view.
    const box = new Box3().setFromObject(this.room.group);
    const target = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3()).length();
    const pos = target.clone().add(new Vector3(0.25, 1.8, 0.9).normalize().multiplyScalar(size * 1.25));
    await stage.flyOut(pos, target, 45, 1600, (t) => this.setOverlay(t));
    this.revealed = true;
    this.revealBtn.textContent = "Back to peephole";
    this.explainBtn.hidden = false;
    this.busy = false;
    if (!this.seenExplainer) {
      this.seenExplainer = true;
      setTimeout(() => this.explain(), 700);
    }
  }

  private async unreveal() {
    if (this.busy) return;
    this.busy = true;
    const { stage } = this.ctx;
    stage.hub.pointer.recenter();
    await stage.flyBack(stage.screen.restEye, 1300, (t) => this.setOverlay(1 - t));
    this.eyeDot.visible = false;
    this.revealed = false;
    this.revealBtn.textContent = "Reveal";
    this.busy = false;
  }

  private setOverlay(t: number) {
    (this.ghost.material as LineBasicMaterial).opacity = t * 0.9;
    (this.rays.material as LineBasicMaterial).opacity = t * 0.55;
  }

  private explain() {
    this.ctx.ui.showTheory();
  }

  update(_dt: number, pose: HeadPose): void {
    if (this.revealed || this.busy) {
      if (this.revealed) this.ctx.ui.setHint("Drag to orbit · pinch to zoom. Yellow: the room you thought you saw.", "neutral");
      return;
    }
    const e = this.ctx.stage.toView(pose.eye);
    const r = this.d.eye;
    const off = Math.hypot(e[0] - r[0], e[1] - r[1], (e[2] - r[2]) * 0.5) / r[2];
    const src = pose.source === "pointer" ? "Drag to move your viewpoint" : pose.source === "gyro" ? "Tilt the phone" : "Move your head";
    if (off < 0.05) this.ctx.ui.setHint("<b>At the peephole.</b> A normal room… so why is one person a giant?", "good");
    else if (off < 0.25) this.ctx.ui.setHint(`Almost at the peephole. ${src} to explore.`, "neutral");
    else this.ctx.ui.setHint(`Off the peephole: the room looks wrong. Tap <b>Peephole</b> to return.`, "warn");
  }

  resize(): void {
    if (this.revealed) return;
    this.build();
  }

  dispose(): void {
    this.room.dispose();
    this.people.forEach(disposeGroup);
  }
}

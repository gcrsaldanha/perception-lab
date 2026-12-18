import { AmbientLight, Box3, DirectionalLight, Group, Sphere, Vector3 } from "three";
import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import { sfx } from "../../core/app/sound";
import { Face } from "./face";
import { HOLLOW_THEORY } from "./theory";

export const hollowFace: Level = {
  id: "hollow-face",
  title: "Hollow face",
  blurb: "One face is a hollow mask. Move around and spot which one.",
  hFovDeg: 45,
  theory: { title: "The hollow-face illusion", html: HOLLOW_THEORY, doc: "hollow-face.md" },
  create: (ctx) => new HollowFace(ctx),
};

class HollowFace implements LevelInstance {
  private root = new Group();
  private faces: Face[] = [];
  private hollow = 0; // which face is hollow
  private vertical = true; // faces stacked (portrait) or side by side (landscape)
  private answered = false;
  private revealed = false;
  private busy = false;
  private depth = -1; // depth of the hollow face, for the slider

  constructor(private ctx: LevelContext) {
    ctx.scene.add(this.root);
    ctx.scene.add(new AmbientLight("#ffffff", 0.55));
    const key = new DirectionalLight("#fff4e6", 2.2);
    key.position.set(0.15, 0.6, 1); // above and in front: the usual way faces are lit
    ctx.scene.add(key);
    this.hollow = Math.random() < 0.5 ? 0 : 1;
    this.ask(); // controls first: the faces are framed above them
    this.build();
  }

  private build() {
    this.faces.forEach((f) => f.dispose());
    this.root.clear();
    this.faces = [];
    const { stage } = this.ctx;
    const { widthM: W } = stage.screen;
    const { yTop, yBottom } = stage.visibleRect();
    const visH = yTop - yBottom;
    const yMid = (yTop + yBottom) / 2;
    this.vertical = visH > W;
    // Each face gets half the free space, with a margin.
    const slotW = this.vertical ? W : W / 2;
    const slotH = this.vertical ? visH / 2 : visH;
    const fw = Math.min(slotW * 0.8, (slotH * 0.85) / 1.3);
    const fh = fw * 1.3;
    for (let i = 0; i < 2; i++) {
      const f = new Face(fw, fh);
      f.setDepth(i === this.hollow ? this.depth : 1);
      const off = (i === 0 ? 1 : -1) * (this.vertical ? slotH / 2 : -slotW / 2);
      f.mesh.position.set(this.vertical ? 0 : off, this.vertical ? yMid + off : yMid, -0.5 * fw);
      this.root.add(f.mesh);
      this.faces.push(f);
    }
  }

  private get names(): [string, string] {
    return this.vertical ? ["Top", "Bottom"] : ["Left", "Right"];
  }

  private ask() {
    const ui = this.ctx.ui;
    ui.clearControls();
    this.answered = false;
    const how = "Drag, tilt the phone, or use the camera to look from different sides.";
    ui.setHint(`One of these faces is <b>hollow</b>, like the inside of a mask. ${how} Which one?`);
    const [a, b] = this.names;
    ui.button(a, () => this.answer(0), { primary: true });
    ui.button(b, () => this.answer(1), { primary: true });
  }

  private answer(i: number) {
    if (this.answered) return;
    this.answered = true;
    const right = i === this.hollow;
    if (right) sfx.lock();
    else sfx.tick();
    const name = this.names[this.hollow].toLowerCase();
    this.ctx.ui.setHint(
      right
        ? `<b>Right, the ${name} one.</b> Did it seem to turn and follow you? That's the giveaway. Let's look from the side.`
        : `<b>It was the ${name} one.</b> Most people can't tell: the hollow one looks just as solid. Let's look from the side.`,
      right ? "good" : "warn",
    );
    this.ctx.ui.clearControls();
    setTimeout(() => void this.reveal(), 1600);
  }

  private async reveal() {
    if (this.busy) return;
    this.busy = true;
    const box = new Box3().setFromObject(this.root);
    const sphere = box.getBoundingSphere(new Sphere());
    const cam = this.ctx.stage.orbitCam;
    const vfov = (50 * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    const dist = (sphere.radius / Math.sin(Math.min(vfov, hfov) / 2)) * 1.05;
    // From the side and a little above, so both profiles are visible.
    const pos = sphere.center.clone().add(new Vector3(0.95, 0.25, 0.35).normalize().multiplyScalar(dist));
    await this.ctx.stage.flyOut(pos, sphere.center, 50, 1600);
    this.revealed = true;
    this.busy = false;
    this.ctx.ui.setHint(
      `From the side, the ${this.names[this.hollow].toLowerCase()} face is plainly hollow: its nose points <i>away</i> from you. Drag to look around.`,
      "neutral",
    );
    this.controls();
  }

  private async back() {
    if (this.busy) return;
    this.busy = true;
    const { stage } = this.ctx;
    const rest = stage.screen.restEye;
    stage.hub.pointer.set(0, 0, rest[2]);
    await stage.flyBack([...rest], 1300);
    this.revealed = false;
    this.busy = false;
    this.ctx.ui.setHint(
      "Back in front: it looks solid again, even though you've just seen it's hollow. Move around and watch it turn to follow you.",
      "neutral",
    );
    this.controls();
  }

  private controls() {
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.button(this.revealed ? "Back to my view" : "Side view", () => void (this.revealed ? this.back() : this.reveal()));
    ui.slider("Hollow ↔ solid", -1, 1, this.depth, (v) => {
      this.depth = v;
      this.faces[this.hollow].setDepth(v);
    });
    ui.button("Again", () => this.again());
    ui.button("What happened?", () => ui.showTheory(), { primary: true });
  }

  private async again() {
    if (this.revealed) await this.back();
    this.hollow = Math.random() < 0.5 ? 0 : 1;
    this.depth = -1;
    this.ask();
    this.build();
  }

  update(): void {}

  resize(): void {
    if (!this.revealed && !this.busy) this.build();
  }

  dispose(): void {
    this.faces.forEach((f) => f.dispose());
  }
}

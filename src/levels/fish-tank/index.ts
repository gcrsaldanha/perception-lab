import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  DirectionalLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
} from "three";
import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import type { HeadPose } from "../../core/pose/types";

const EXPLAINER = `
<p><b>Head-coupled perspective.</b> A normal 3D game draws the scene for a camera that never moves.
Here the camera is <i>your eye</i>: each frame we measure where your eye is relative to the glass and build
an asymmetric (“off-axis”) frustum through the screen's four edges. The screen stops being a picture and
becomes a window.</p>
<p><b>Why it works with one eye.</b> There is no stereo here. The depth you feel comes from
<i>motion parallax</i>: near things slide across your view faster than far things as you move. It's one of
the strongest depth cues you have, and it works with one eye closed.</p>
<p>Johnny Lee's 2007 demo did this with a Wii Remote and infrared LEDs on a pair of glasses. A phone can do
it with its front camera, or approximate it with the gyroscope by assuming your head stays still.</p>
<p><b>Why the balls look stretched.</b> The image is exactly right for one eye position: the eye the app
assumes. With <i>Touch</i>, dragging moves that assumed eye while your real head stays put, so you're seeing a
view meant for someone standing elsewhere, and off-centre things stretch, like a pavement chalk drawing seen
from the wrong spot. It's strongest for balls near the edges and in front of the glass. With <i>Camera</i>
the assumed eye follows your real one, and the stretching cancels out.</p>
<p><b>Checking it.</b> Points on the screen's surface never move, whatever your eye does. The targets behind
the glass should feel fixed in space, like objects in a box. The ones in front should float off the screen.</p>
`;

export const fishTank: Level = {
  id: "fish-tank",
  title: "Window test",
  blurb: "A grid box behind the glass. Use it to check that tracking feels right.",
  theory: { title: "A window, not a picture", html: EXPLAINER, doc: "window.md" },
  create: (ctx) => new FishTank(ctx),
};


class FishTank implements LevelInstance {
  private root = new Group();
  private targets: Mesh[] = [];

  constructor(private ctx: LevelContext) {
    ctx.scene.add(this.root);
    ctx.scene.add(new HemisphereLight("#ffffff", "#334", 1.6));
    const sun = new DirectionalLight("#ffffff", 1.6);
    sun.position.set(0.3, 1, 0.8);
    ctx.scene.add(sun);
    this.build();
    ctx.ui.button("Center", () => ctx.stage.hub.recenter());
    ctx.ui.button("How does it work?", () => ctx.ui.showTheory());
  }

  private build() {
    this.root.clear();
    this.targets = [];
    const { widthM: W, heightM: H } = this.ctx.screen();
    const D = Math.max(W, H) * 1.6;
    const pts: number[] = [];
    const seg = (a: number[], b: number[]) => pts.push(...a, ...b);
    const n = 10;
    // Grid on the 4 side walls and the back wall of a box whose opening is the screen.
    for (let i = 0; i <= n; i++) {
      const z = -(D * i) / n;
      seg([-W / 2, -H / 2, z], [W / 2, -H / 2, z]);
      seg([-W / 2, H / 2, z], [W / 2, H / 2, z]);
      seg([-W / 2, -H / 2, z], [-W / 2, H / 2, z]);
      seg([W / 2, -H / 2, z], [W / 2, H / 2, z]);
      const x = -W / 2 + (W * i) / n;
      const y = -H / 2 + (H * i) / n;
      seg([x, -H / 2, 0], [x, -H / 2, -D]);
      seg([x, H / 2, 0], [x, H / 2, -D]);
      seg([-W / 2, y, 0], [-W / 2, y, -D]);
      seg([W / 2, y, 0], [W / 2, y, -D]);
      seg([x, -H / 2, -D], [x, H / 2, -D]);
      seg([-W / 2, y, -D], [W / 2, y, -D]);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pts, 3));
    this.root.add(new LineSegments(g, new LineBasicMaterial({ color: "#3ddc97", transparent: true, opacity: 0.55 })));

    // Targets on stalks, Johnny-Lee style. Some float in front of the glass (z > 0).
    const r = Math.min(W, H) * 0.07;
    const spots = [
      [-0.25, -0.2, -0.85, "#ff5d73"],
      [0.22, 0.15, -0.55, "#ffd166"],
      [0.05, -0.3, -0.3, "#4cc9f0"],
      [-0.2, 0.28, -0.15, "#b388ff"],
      [0.18, -0.05, 0.12, "#ff9f1c"],
      [-0.05, 0.05, 0.25, "#f72585"],
    ] as const;
    for (const [fx, fy, fz, col] of spots) {
      const m = new Mesh(new SphereGeometry(r, 24, 16), new MeshLambertMaterial({ color: col }));
      m.position.set(fx * W, fy * H, fz * D * 0.6);
      this.root.add(m);
      this.targets.push(m);
      if (fz < 0) {
        // stalk down to the floor of the box
        const len = m.position.y + H / 2;
        const stalk = new Mesh(new CylinderGeometry(r * 0.08, r * 0.08, len, 6), new MeshLambertMaterial({ color: "#8892a6" }));
        stalk.position.set(m.position.x, -H / 2 + len / 2, m.position.z);
        this.root.add(stalk);
      }
    }
  }

  update(_dt: number, pose: HeadPose): void {
    const e = pose.eye;
    const how = pose.source === "pointer" ? "Drag" : pose.source === "gyro" ? "Tilt the phone" : "Move your head";
    this.ctx.ui.setHint(`${how}: the box should feel like it's inside the phone. Eye ${(e[2] * 100).toFixed(0)} cm from the screen.`);
  }

  resize(): void {
    this.build();
  }

  dispose(): void {
    this.root.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
    });
  }
}

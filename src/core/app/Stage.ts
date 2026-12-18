import { Matrix4, PerspectiveCamera, Quaternion, Scene, WebGLRenderer, Color, type Vector3, type Camera } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { OffAxisCamera } from "../camera/OffAxisCamera";
import { PoseHub } from "../pose/PoseHub";
import { estimateScreen, type ScreenInfo } from "../pose/types";
import type { Level, LevelInstance } from "./Level";
import { LevelUI } from "./LevelUI";
import type { Vec3 } from "../math/vec";
import { lerp, tween } from "./tween";

export type ViewMode = "window" | "orbit";

/**
 * Renderer, render loop and the two ways of looking:
 *  - window: off-axis camera driven by the head pose (the illusion)
 *  - orbit:  ordinary camera you can drag around (to reveal the true shape)
 */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly windowCam = new OffAxisCamera();
  readonly orbitCam = new PerspectiveCamera(45, 1, 0.005, 50);
  readonly controls: OrbitControls;
  readonly hub: PoseHub;
  readonly ui: LevelUI;
  screen: ScreenInfo;
  mode: ViewMode = "window";
  /** Divides the physical eye position (see Level.hFovDeg). 1 = physically exact window. */
  viewScale = 1;
  private wantHFov: number | undefined;
  private level: LevelInstance | null = null;
  /** True while a scripted camera move runs (orbit controls must not fight it). */
  private flying = false;
  private last = performance.now();
  fps = 0;

  constructor(
    private host: HTMLElement,
    ui: { controls: HTMLElement; hint: HTMLElement; sheet: HTMLElement },
    /** DOM layer above the canvas, for 2D levels (SVG etc.). */
    readonly overlay: HTMLElement,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    // Performance budget: cap the pixel ratio (iPhones are 3x; 2x is plenty for this content).
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.append(this.renderer.domElement);
    this.scene.background = new Color("#0d0f14");
    this.screen = estimateScreen(host.clientWidth, host.clientHeight);
    this.hub = new PoseHub(this.renderer.domElement, () => this.screen);
    this.controls = new OrbitControls(this.orbitCam, this.renderer.domElement);
    this.controls.enabled = false;
    this.controls.enableDamping = true;
    this.ui = new LevelUI(ui.controls, ui.hint, ui.sheet);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  load(level: Level): void {
    this.unload();
    this.setMode("window");
    this.hub.recenter();
    this.wantHFov = level.hFovDeg;
    this.ui.theory = level.theory;
    this.updateViewScale();
    this.level = level.create({ scene: this.scene, stage: this, screen: () => this.screen, ui: this.ui, overlay: this.overlay });
  }

  unload(): void {
    this.level?.dispose();
    this.level = null;
    this.wantHFov = undefined;
    this.viewScale = 1;
    this.scene.clear();
    this.ui.clear();
    this.overlay.replaceChildren();
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    this.controls.enabled = mode === "orbit";
    this.hub.pointer.enabled = mode === "window";
  }

  get camera(): Camera {
    return this.mode === "window" ? this.windowCam : this.orbitCam;
  }

  /**
   * The part of the screen not covered by UI, in screen-space meters (y up, centered screen).
   * Levels use it to frame their content between the top bar and the bottom controls.
   */
  visibleRect(): { yTop: number; yBottom: number } {
    const h = this.host.clientHeight || 1;
    const mPerPx = this.screen.heightM / h;
    const top = document.getElementById("top")?.getBoundingClientRect().bottom ?? 0;
    const bottomEl = document.getElementById("bottom");
    const bottom = bottomEl && !bottomEl.hidden ? h - bottomEl.getBoundingClientRect().top + 24 : 0;
    return { yTop: this.screen.heightM / 2 - top * mPerPx, yBottom: -this.screen.heightM / 2 + bottom * mPerPx };
  }

  /** Physical eye position -> the eye the window camera uses. */
  toView(eye: readonly [number, number, number]): [number, number, number] {
    const k = 1 / this.viewScale;
    return [eye[0] * k, eye[1] * k, eye[2] * k];
  }

  /** The sweet spot as the window camera sees it. */
  get restEye(): [number, number, number] {
    return this.toView(this.screen.restEye);
  }

  /** Vertical FOV (degrees) of the window camera when the eye is on the sweet spot. */
  restFov(): number {
    return (2 * Math.atan(this.screen.heightM / 2 / this.restEye[2]) * 180) / Math.PI;
  }

  /** Move the (physical) eye smoothly to a position, in window mode. Leaves hub.override set. */
  async glideEye(to: Vec3, ms = 350): Promise<void> {
    const from = [...this.hub.pose.eye];
    await tween(ms, (t) => (this.hub.override = [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)]));
  }

  /**
   * Fly from the current window view out to an ordinary camera at `pos` looking at `target`.
   * The projection matrix is blended from the off-axis one, so the first frame is identical to
   * what you were seeing: no jump, wherever the eye was.
   */
  async flyOut(pos: Vector3, target: Vector3, fov = 45, ms = 1600, onT?: (t: number) => void): Promise<void> {
    const cam = this.orbitCam;
    const P0 = this.windowCam.projectionMatrix.clone();
    const pos0 = this.windowCam.position.clone();
    const q0 = new Quaternion();
    const probe = new PerspectiveCamera(); // cameras look down -z (Object3D.lookAt would aim +z)
    probe.position.copy(pos);
    probe.lookAt(target);
    const q1 = probe.quaternion.clone();
    cam.fov = fov;
    cam.updateProjectionMatrix();
    const P1 = cam.projectionMatrix.clone();
    this.flying = true;
    this.setMode("orbit");
    this.controls.enabled = false;
    this.hub.override = null;
    await tween(ms, (t) => {
      cam.position.lerpVectors(pos0, pos, t);
      cam.quaternion.slerpQuaternions(q0, q1, t);
      blendProjection(cam, P0, P1, t);
      onT?.(t);
    });
    this.controls.target.copy(target);
    cam.updateProjectionMatrix();
    this.flying = false;
    this.controls.enabled = true;
  }

  /** Fly back from the orbit view into the window at the given physical eye position. */
  async flyBack(eye: Vec3, ms = 1300, onT?: (t: number) => void): Promise<void> {
    const cam = this.orbitCam;
    this.flying = true;
    this.controls.enabled = false;
    this.windowCam.setEye(this.toView(eye), this.screen.widthM, this.screen.heightM);
    const P0 = cam.projectionMatrix.clone();
    const P1 = this.windowCam.projectionMatrix.clone();
    const pos0 = cam.position.clone();
    const pos1 = this.windowCam.position.clone();
    const q0 = cam.quaternion.clone();
    const q1 = new Quaternion();
    await tween(ms, (t) => {
      cam.position.lerpVectors(pos0, pos1, t);
      cam.quaternion.slerpQuaternions(q0, q1, t);
      blendProjection(cam, P0, P1, t);
      onT?.(t);
    });
    cam.updateProjectionMatrix();
    this.flying = false;
    this.hub.override = [...eye];
    this.setMode("window");
    // Hand control back to the live pose on the next frame.
    requestAnimationFrame(() => (this.hub.override = null));
  }

  private updateViewScale() {
    const s = this.screen;
    if (!this.wantHFov) return void (this.viewScale = 1);
    const zWanted = s.widthM / 2 / Math.tan((this.wantHFov * Math.PI) / 360);
    this.viewScale = Math.max(1, s.restEye[2] / zWanted);
  }

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.screen = estimateScreen(w, h);
    this.updateViewScale();
    this.orbitCam.aspect = w / h;
    this.orbitCam.updateProjectionMatrix();
    this.level?.resize?.();
  }

  private frame() {
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.fps = this.fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
    const pose = this.hub.update(now / 1000);
    if (this.mode === "window") this.windowCam.setEye(this.toView(pose.eye), this.screen.widthM, this.screen.heightM);
    else if (!this.flying) this.controls.update();
    this.level?.update(dt, pose);
    this.renderer.render(this.scene, this.camera);
  }
}

/** Element-wise blend of two projection matrices: a smooth, continuous way to morph one view into another. */
function blendProjection(cam: PerspectiveCamera, a: Matrix4, b: Matrix4, t: number) {
  const e = cam.projectionMatrix.elements;
  for (let i = 0; i < 16; i++) e[i] = lerp(a.elements[i], b.elements[i], t);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

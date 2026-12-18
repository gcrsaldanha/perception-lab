import type { HeadPose, PoseSource, ScreenInfo } from "./types";

/**
 * Mouse / touch stand-in for a head tracker.
 * Drag = move your head sideways. Pinch or wheel = lean in / out. Double-tap = back to the sweet spot.
 */
export class PointerPoseSource implements PoseSource {
  readonly kind = "pointer" as const;
  private x = 0;
  private y = 0;
  private z: number;
  private pointers = new Map<number, { x: number; y: number }>();
  private lastPinch = 0;
  private lastTap = 0;
  private abort: AbortController | null = null;
  /** Off while another control (e.g. orbit view) owns the drag. */
  enabled = true;

  constructor(
    private el: HTMLElement,
    private screen: () => ScreenInfo,
  ) {
    this.z = screen().restEye[2];
  }

  async start(): Promise<void> {
    this.abort = new AbortController();
    const o = { signal: this.abort.signal };
    const el = this.el;
    el.addEventListener("pointerdown", (e) => this.down(e), o);
    el.addEventListener("pointermove", (e) => this.move(e), o);
    el.addEventListener("pointerup", (e) => this.up(e), o);
    el.addEventListener("pointercancel", (e) => this.up(e), o);
    el.addEventListener(
      "wheel",
      (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        this.setZ(this.z * Math.exp(e.deltaY * 0.001));
      },
      { ...o, passive: false },
    );
  }

  stop(): void {
    this.abort?.abort();
    this.pointers.clear();
  }

  read(): HeadPose {
    const r = this.screen().restEye;
    return { eye: [r[0] + this.x, r[1] + this.y, this.z], confidence: 1, source: "pointer" };
  }

  recenter(): void {
    this.x = 0;
    this.y = 0;
    this.z = this.screen().restEye[2];
  }

  /** Programmatic move (used by tweens such as "snap to peephole"). Offsets relative to the rest eye. */
  set(x: number, y: number, z: number): void {
    this.x = x;
    this.y = y;
    this.setZ(z);
  }

  get offset(): [number, number, number] {
    return [this.x, this.y, this.z];
  }

  private setZ(z: number) {
    const r = this.screen().restEye[2];
    this.z = Math.min(Math.max(z, r * 0.35), r * 3);
  }

  private down(e: PointerEvent) {
    if (!this.enabled) return;
    if ((e.target as HTMLElement).closest("button, input, a, .ui")) return;
    this.el.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) this.lastPinch = this.pinchDist();
    const now = performance.now();
    if (this.pointers.size === 1 && now - this.lastTap < 300) this.recenter();
    this.lastTap = now;
  }

  private move(e: PointerEvent) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 1) {
      // A full-width drag moves the eye ~0.9x the viewing distance sideways: big, readable parallax.
      const k = (0.9 * this.z) / Math.max(this.el.clientWidth, 1);
      const lim = this.z * 0.8;
      this.x = Math.min(Math.max(this.x + dx * k, -lim), lim);
      this.y = Math.min(Math.max(this.y - dy * k, -lim), lim);
    } else if (this.pointers.size === 2) {
      const d = this.pinchDist();
      if (this.lastPinch > 0) this.setZ((this.z * this.lastPinch) / d);
      this.lastPinch = d;
    }
  }

  private up(e: PointerEvent) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.lastPinch = 0;
  }

  private pinchDist(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
}

import { OneEuroFilter3 } from "../math/oneEuro";
import type { Vec3 } from "../math/vec";
import { FacePoseSource } from "./FacePoseSource";
import { GyroPoseSource } from "./GyroPoseSource";
import { PointerPoseSource } from "./PointerPoseSource";
import type { HeadPose, PoseSource, PoseSourceKind, ScreenInfo } from "./types";

/** Smoothing per source: [minCutoff, beta]. Camera tracking is the noisiest. */
const FILTERS: Record<PoseSourceKind, [number, number]> = {
  pointer: [3.0, 0.5],
  gyro: [1.5, 2.0],
  face: [0.8, 3.0],
};

/**
 * Owns all pose sources, exposes exactly one filtered HeadPose per frame.
 * The pointer source is always on, so touch still works when a sensor fails or loses the face.
 * Levels only ever see `pose`.
 */
export class PoseHub {
  readonly pointer: PointerPoseSource;
  readonly gyro: GyroPoseSource;
  readonly face: FacePoseSource;
  active: PoseSource;
  pose: HeadPose;
  private filter = new OneEuroFilter3(...FILTERS.pointer);
  private listeners = new Set<() => void>();
  /** If set, overrides every source (used for scripted camera moves like "snap to peephole"). */
  override: Vec3 | null = null;

  constructor(
    el: HTMLElement,
    private screen: () => ScreenInfo,
  ) {
    this.pointer = new PointerPoseSource(el, screen);
    this.gyro = new GyroPoseSource(screen);
    this.face = new FacePoseSource(screen);
    this.active = this.pointer;
    this.pointer.start();
    this.pose = this.pointer.read();
  }

  /** Call from a tap handler. On failure we stay on (or return to) the pointer and rethrow. */
  async use(kind: PoseSourceKind): Promise<void> {
    if (kind === this.active.kind) return;
    const next = kind === "gyro" ? this.gyro : kind === "face" ? this.face : this.pointer;
    if (this.active !== this.pointer) this.active.stop();
    this.active = this.pointer;
    this.emit();
    if (next !== this.pointer) {
      await next.start();
      this.active = next;
    }
    this.filter = new OneEuroFilter3(...FILTERS[kind]);
    this.emit();
  }

  recenter(): void {
    this.active.recenter();
    this.pointer.recenter();
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Call once per frame. */
  update(tSeconds: number): HeadPose {
    if (this.override) {
      this.pose = { eye: this.override, confidence: 1, source: this.active.kind };
      this.filter.reset();
      return this.pose;
    }
    let raw = this.active.read();
    // Sensor sources: let touch add on top (so you can still explore), and fall back if the face is lost.
    if (raw && this.active !== this.pointer) {
      const [ox, oy] = this.pointer.offset;
      raw = { ...raw, eye: [raw.eye[0] + ox, raw.eye[1] + oy, raw.eye[2]] };
    }
    if (!raw || raw.confidence < 0.2) raw = { ...this.pointer.read(), confidence: raw?.confidence ?? 0 };
    const eye = this.filter.filter(raw.eye, tSeconds);
    this.pose = { ...raw, eye };
    return this.pose;
  }

  get restEye(): Vec3 {
    return this.screen().restEye;
  }

  private emit() {
    this.listeners.forEach((f) => f());
  }
}

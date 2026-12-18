import { Euler, Quaternion, Vector3 } from "three";
import type { HeadPose, PoseSource, ScreenInfo } from "./types";

type IOSOrientationEvent = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

/**
 * Gyroscope fallback: assume the head stays still and the phone rotates.
 * Then the eye, expressed in the phone's frame, moves exactly opposite to the rotation,
 * which is geometrically the same thing a head tracker would report.
 *
 * deviceorientation gives the device->earth rotation as intrinsic Z-X'-Y'' angles
 * (alpha, beta, gamma), i.e. R = Rz(alpha) Rx(beta) Ry(gamma) = three.js Euler order "ZXY".
 */
export class GyroPoseSource implements PoseSource {
  readonly kind = "gyro" as const;
  private q = new Quaternion();
  private q0: Quaternion | null = null;
  private have = false;
  private abort: AbortController | null = null;
  /** >1 exaggerates parallax (useful on small screens). */
  gain = 1.6;

  constructor(private screen: () => ScreenInfo) {}

  async start(): Promise<void> {
    if (typeof DeviceOrientationEvent === "undefined") throw new Error("This device has no motion sensors.");
    const DOE = DeviceOrientationEvent as IOSOrientationEvent;
    if (typeof DOE.requestPermission === "function") {
      // iOS 13+: only allowed inside a tap handler.
      const r = await DOE.requestPermission().catch(() => "denied" as const);
      if (r !== "granted") throw new Error("Motion access was denied. On iPhone: Settings > Safari > Motion & Orientation Access.");
    }
    this.abort = new AbortController();
    window.addEventListener("deviceorientation", (e) => this.onOrientation(e), { signal: this.abort.signal });
    // Some browsers accept the listener but never deliver events (desktop, sandboxed frames).
    await new Promise<void>((resolve, reject) => {
      const t0 = performance.now();
      const check = () => {
        if (this.have) resolve();
        else if (performance.now() - t0 > 1500) {
          this.stop();
          reject(new Error("No motion data arrived. This browser or frame may block the gyroscope."));
        } else setTimeout(check, 100);
      };
      check();
    });
  }

  stop(): void {
    this.abort?.abort();
    this.have = false;
    this.q0 = null;
  }

  recenter(): void {
    this.q0 = this.q.clone();
  }

  read(): HeadPose | null {
    if (!this.have) return null;
    if (!this.q0) this.recenter();
    const rest = this.screen().restEye;
    // eye in earth frame at baseline = q0 * rest; in current screen frame = q^-1 * q0 * rest
    const rel = this.q.clone().invert().multiply(this.q0!);
    const v = new Vector3(rest[0], rest[1], rest[2]).applyQuaternion(rel);
    const x = rest[0] + (v.x - rest[0]) * this.gain;
    const y = rest[1] + (v.y - rest[1]) * this.gain;
    const z = Math.max(v.z, rest[2] * 0.3);
    return { eye: [x, y, z], confidence: 1, source: "gyro" };
  }

  private onOrientation(e: DeviceOrientationEvent) {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    const d = Math.PI / 180;
    this.q.setFromEuler(new Euler(e.beta * d, e.gamma * d, e.alpha * d, "ZXY"));
    // Screen frame = device frame rotated by the screen orientation angle about z.
    const angle = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) * d;
    this.q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -angle));
    this.have = true;
  }
}

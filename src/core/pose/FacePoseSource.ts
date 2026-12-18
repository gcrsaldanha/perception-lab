import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import type { Vec3 } from "../math/vec";
import type { HeadPose, PoseSource, ScreenInfo } from "./types";

const MP_VERSION = "1.4.0";
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/** MediaPipe face mesh indices of the two iris centers. */
const IRIS_A = 468;
const IRIS_B = 473;
/** Average adult interpupillary distance. Depth comes from how big this looks. */
const IPD_M = 0.063;

/**
 * Front-camera head tracking with MediaPipe Face Landmarker.
 * Eye position = midpoint of the irises; depth from the apparent interpupillary distance
 * and an assumed camera field of view (pinhole model).
 */
export class FacePoseSource implements PoseSource {
  readonly kind = "face" as const;
  readonly video: HTMLVideoElement;
  private landmarker: FaceLandmarker | null = null;
  private stream: MediaStream | null = null;
  private running = false;
  private last: { eye: Vec3; t: number } | null = null;
  private offset: Vec3 = [0, 0, 0];
  /** Diagonal field of view of the front camera, degrees. iPhone front cameras are roughly 70-80. */
  diagFovDeg: number;
  /** >1 exaggerates sideways parallax. */
  gain = 1.3;
  flipX = false;
  status = "idle";
  /** How closed the eyes are right now, 0..1 (MediaPipe blendshapes, both eyes averaged). */
  eyesClosed = 0;
  /** True while a blink is in progress. */
  blinking = false;
  blinks = 0;
  /** Resting "eyes open" score. Looking down at a phone raises it, so it adapts. */
  private blinkBase = 0.15;
  private blinkListeners = new Set<(closed: boolean) => void>();

  constructor(private screen: () => ScreenInfo) {
    this.diagFovDeg = screen().isPhone ? 75 : 68;
    this.video = document.createElement("video");
    this.video.playsInline = true; // required on iOS or the video goes fullscreen
    this.video.muted = true;
    this.video.setAttribute("playsinline", "");
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        window.isSecureContext
          ? "This browser has no camera access."
          : "The camera needs HTTPS. Open the site over https:// (or localhost).",
      );
    }
    this.status = "asking for camera";
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      });
    } catch (e) {
      const name = (e as DOMException).name;
      throw new Error(
        name === "NotAllowedError"
          ? "Camera access was denied. On iPhone: Settings > Safari > Camera, or the aA menu > Website Settings."
          : `Could not open the camera (${name}).`,
      );
    }
    this.video.srcObject = this.stream;
    await this.video.play();

    this.status = "loading face model";
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    const make = (delegate: "GPU" | "CPU") =>
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
      });
    try {
      this.landmarker = await make("GPU");
    } catch {
      this.landmarker = await make("CPU");
    }
    this.status = "tracking";
    this.running = true;
    this.loop();
  }

  stop(): void {
    this.running = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.landmarker?.close();
    this.landmarker = null;
    this.status = "idle";
  }

  recenter(): void {
    if (!this.last) return;
    const r = this.screen().restEye;
    const raw = this.last.eye;
    this.offset = [r[0] - raw[0], r[1] - raw[1], r[2] - raw[2]];
  }

  read(): HeadPose | null {
    if (!this.last) return null;
    const age = performance.now() - this.last.t;
    const r = this.screen().restEye;
    const e = this.last.eye;
    const x = e[0] + this.offset[0];
    const y = e[1] + this.offset[1];
    return {
      eye: [r[0] + (x - r[0]) * this.gain, r[1] + (y - r[1]) * this.gain, Math.max(e[2] + this.offset[2], 0.08)],
      confidence: age < 300 ? 1 : Math.max(0, 1 - (age - 300) / 700),
      source: "face",
    };
  }

  private loop = () => {
    if (!this.running) return;
    const v = this.video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    };
    if (v.readyState >= 2 && this.landmarker) {
      const res = this.landmarker.detectForVideo(v, performance.now());
      const lm = res.faceLandmarks[0];
      if (lm && lm.length > IRIS_B) this.measure(lm[IRIS_A], lm[IRIS_B]);
      const shapes = res.faceBlendshapes?.[0]?.categories;
      if (shapes) this.measureBlink(shapes);
    }
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(this.loop);
    else requestAnimationFrame(this.loop);
  };

  /** Listen for blinks: called with true when the eyes close and false when they open. */
  onBlink(fn: (closed: boolean) => void): () => void {
    this.blinkListeners.add(fn);
    return () => this.blinkListeners.delete(fn);
  }

  private measureBlink(shapes: { categoryName: string; score: number }[]) {
    let l = 0;
    let r = 0;
    for (const c of shapes) {
      if (c.categoryName === "eyeBlinkLeft") l = c.score;
      else if (c.categoryName === "eyeBlinkRight") r = c.score;
    }
    const s = (l + r) / 2;
    this.eyesClosed = s;
    const next = detectBlink(s, this.blinkBase, this.blinking);
    if (!this.blinking) this.blinkBase += (Math.min(s, 0.6) - this.blinkBase) * 0.05;
    if (next !== this.blinking) {
      this.blinking = next;
      if (next) this.blinks++;
      this.blinkListeners.forEach((f) => f(next));
    }
  }

  private measure(a: { x: number; y: number }, b: { x: number; y: number }) {
    const W = this.video.videoWidth;
    const H = this.video.videoHeight;
    // Pinhole camera: focal length in pixels from the diagonal FOV.
    const f = Math.hypot(W, H) / 2 / Math.tan(((this.diagFovDeg / 2) * Math.PI) / 180);
    const ipdPx = Math.hypot((a.x - b.x) * W, (a.y - b.y) * H);
    if (ipdPx < 4) return;
    const z = (f * IPD_M) / ipdPx;
    const u = ((a.x + b.x) / 2) * W - W / 2;
    const v = ((a.y + b.y) / 2) * H - H / 2;
    // The raw front-camera image is unmirrored: the viewer moving to their right shows up on the image's left.
    const sx = this.flipX ? 1 : -1;
    const cam = this.screen().cameraPos;
    this.last = {
      eye: [cam[0] + (sx * u * z) / f, cam[1] - (v * z) / f, cam[2] + z],
      t: performance.now(),
    };
  }
}

/**
 * Blink detection with hysteresis on the averaged eyeBlink score, relative to an adaptive baseline.
 * Closing needs a big jump above the resting score; opening needs most of the way back.
 */
export function detectBlink(score: number, base: number, wasClosed: boolean): boolean {
  if (wasClosed) return score > base + 0.15;
  return score > Math.max(0.4, base + 0.3);
}

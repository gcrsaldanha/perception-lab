import { PerspectiveCamera } from "three";
import { type Frustum, centeredScreen, offAxisFrustum } from "../math/offAxis";
import type { Vec3 } from "../math/vec";

/**
 * A camera that turns the physical screen into a window.
 * Each frame: put the camera at the eye, keep it facing straight into the screen (no rotation,
 * because our screen is axis-aligned), and use the asymmetric frustum through the screen's edges.
 */
export class OffAxisCamera extends PerspectiveCamera {
  frustum: Frustum | null = null;

  constructor(near = 0.005, far = 50) {
    super(50, 1, near, far);
  }

  setEye(eye: Vec3, screenW: number, screenH: number): void {
    this.position.set(eye[0], eye[1], eye[2]);
    this.quaternion.identity();
    this.frustum = offAxisFrustum(eye, centeredScreen(screenW, screenH), this.near, this.far);
    this.aspect = screenW / screenH;
    this.updateProjectionMatrix();
    this.updateMatrixWorld();
  }

  /** three.js calls this on resize etc.; it must not throw away our off-axis matrix. */
  override updateProjectionMatrix(): void {
    const f = this.frustum;
    if (!f) return super.updateProjectionMatrix();
    this.projectionMatrix.makePerspective(f.left, f.right, f.top, f.bottom, f.near, f.far);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
}

# Milestone 1: "The window and the room"

Covers steps 1 to 3 of the brief's suggested plan: the design decisions, the scaffold with the
two core modules, and a playable Ames room driven by the mouse or touch.

**Definition of done:** on a laptop and on a phone, you open the Ames room. From the sweet spot
it looks like a normal room with two people of very different sizes. You drag the viewpoint,
the illusion breaks, and "Reveal" shows the true trapezoid. A short explainer names the concept.
The math is covered by unit tests that pass with `npm test`.

## Status (first implementation pass)

Built: tasks 1 to 8, plus part of M2 (pulled in because iPhone is the target).

- Gyroscope (`GyroPoseSource`, with the iOS permission tap) and front camera (`FacePoseSource`,
  MediaPipe) exist behind the same `PoseSource` interface. The gyro is verified with synthetic motion
  events. **The camera path is untested**: the build container has no camera and can't reach the
  MediaPipe CDN, so its first real run is on your phone.
- **Changed from the plan: a "peephole lens" (`Level.hFovDeg`).** A phone at 30 cm spans only about 12°.
  Through such narrow rays the Ames warp is almost pure depth, so the revealed room was a sheared strip.
  Levels can now ask for a wider field of view. The stage then scales the eye toward the screen, which
  keeps every viewing direction (parallax still points the right way) but widens the view, like a door
  viewer. The Ames room uses 55°. The window test stays physically exact.
- Task 9 (real-phone pass) is yours: open it on the iPhone.

---

## 1. Decisions (the "plan first" step)

### Stack: plain three.js + TypeScript, no React for now
- The core of this project is control of the camera's projection matrix every frame.
  react-three-fiber manages the camera for you and calls `updateProjectionMatrix()`, which would
  overwrite the off-axis matrix. Plain three.js keeps that code explicit, and understanding it is
  part of the learning goal.
- The core modules don't depend on any UI framework, so a React shell (or r3f wrapping them) can
  come later without rewriting them.
- Vite, TypeScript strict, Vitest for the math. No other runtime dependencies in M1.

### Coordinates and units (fixed now, because every level depends on them)
- World units are **meters**. The physical screen is a rectangle centered at the origin in the
  z = 0 plane. The viewer is at +z, and the scene lives behind the glass at -z.
- A head pose is the eye position in those same meters, e.g. `(0, 0, 0.6)` = 60 cm in front of
  the screen's center.
- Screen size comes from a `ScreenConfig { widthM, heightM }`. M1 estimates it from CSS pixels
  (about 96 CSS px per inch), with a manual override. A calibration screen (credit card on screen)
  comes later.

### Module boundaries

```
src/
  core/
    pose/
      HeadPose.ts          type HeadPose { x, y, z (meters), confidence, source }
      PoseSource.ts        interface PoseSource { start(); stop(); latest(): HeadPose; onChange? }
      PointerPoseSource.ts mouse/touch drag -> eye moves in a plane in front of the screen  (M1)
      OneEuroFilter.ts     standalone, unit-tested                                          (M1)
      FaceLandmarkerPoseSource.ts   MediaPipe                                               (M2)
      OrientationPoseSource.ts      gyroscope fallback                                      (M2)
    camera/
      offAxis.ts           pure function: (eye, screen corners, near, far) -> frustum bounds
      OffAxisCamera.ts     three.js PerspectiveCamera subclass that applies offAxis() each frame
      ViewRig.ts           switches between "window" mode (off-axis) and "free orbit" mode
    geometry/
      projectiveWarp.ts    the Ames transform (see below), pure + tested
    app/
      Stage.ts             renderer, resize, render loop, owns the scene and the ViewRig
      Level.ts             the level contract (below)
      DebugOverlay.ts      shows the pose (x, y, z, source, fps) and the frustum numbers
  levels/
    ames-room/
      index.ts             implements Level
      buildRoom.ts         nominal room -> warped room meshes
      explainer.md
  main.ts                  M1: one hard-coded level, ?debug=1 shows the overlay
```

The key rule: **levels never read the webcam or build projection matrices.** They receive a
`HeadPose` and a scene. Adding head tracking in M2 then means adding a `PoseSource`, with no
changes to any level. That's why M1 already drives the room through `PoseSource`: the mouse just
plays the role of the head.

### The level contract

```ts
interface Level {
  id: string;                 // also the future route: /levels/ames-room
  title: string;
  explainer: string;          // markdown: "what just happened"
  create(ctx: LevelContext): LevelInstance;
}

interface LevelContext {
  scene: THREE.Scene;
  rig: ViewRig;               // the level can ask for window mode, orbit mode or a fly-to
  screen: ScreenConfig;
  ui: LevelUI;                // add buttons/toggles, show the explainer, report a result
}

interface LevelInstance {
  update(dt: number, pose: HeadPose): void;
  dispose(): void;
}
```

### Scoring (sketched only; nothing to build in M1)
Each puzzle level reports `ui.complete({ score, timeMs })`. For the alignment levels (2 to 4), the
score comes from the **screen-space error** between the target and the current projected points,
plus the time held inside the tolerance. M1's Ames room is an experiment, not a puzzle, so it
only reports "explainer viewed".

---

## 2. The two pieces of math M1 depends on

### Off-axis projection (Kooima, "Generalized Perspective Projection")
Screen corners `pa` (bottom-left), `pb` (bottom-right), `pc` (top-left); eye `pe`.
- `vr = normalize(pb - pa)`, `vu = normalize(pc - pa)`, `vn = normalize(cross(vr, vu))`
- `va = pa - pe`, `vb = pb - pe`, `vc = pc - pe`, `d = -dot(vn, va)`
- `l = dot(vr, va) * n / d`, `r = dot(vr, vb) * n / d`, `b = dot(vu, va) * n / d`, `t = dot(vu, vc) * n / d`
- three.js: `projectionMatrix.makePerspective(l, r, t, b, n, f)` and refresh
  `projectionMatrixInverse`. The camera sits at `pe` with **no rotation**, because our screen is
  axis-aligned. Override `updateProjectionMatrix()` so nothing resets it.

### The Ames room as one projective transform
"Slide each corner along its ray from the eye" has a clean form. With the eye at the origin,
`P' = P / (1 + dot(m, P))` keeps every point on its own ray (same image from the eye), and it
maps planes to planes and lines to lines. Walls stay flat and tile edges stay straight, so the
warped room is still buildable. One vector `m` (in practice, one "distortion" slider) controls
how much the back-left corner recedes compared with the back-right one, e.g. 2:1 as in the brief.

What follows from this:
- **Testable invariant:** for every vertex, the projection from the sweet spot before and after
  the warp is identical, to within 1e-6. This is the main unit test of the milestone.
- **Teaching moment for the reveal:** tween `m` from 0 to its full value. From the peephole,
  *nothing on screen changes* while the room morphs. It only shows when you move away.
- The warp is applied to the room only. The two figures are rigid, same-size objects placed in
  the real (warped) corners, which is exactly why they look different.
- **Known pitfall:** textures interpolated across a warped triangle are slightly off at the sweet
  spot. Draw tiles and window frames as geometry (lines and thin quads stay exact), or subdivide
  the textured planes. M1 uses geometry.

---

## 3. Tasks, in order

Each task ends with something you can run.

| # | Task | Done when |
|---|------|-----------|
| 1 | **Scaffold**: `perception-lab/` with Vite + TS strict, Vitest, ESLint/Prettier, `npm run dev / test / build` | Blank page renders a spinning cube; `npm test` runs one test |
| 2 | **`offAxis.ts` + tests** | Tests: centered eye gives a symmetric frustum equal to a normal `PerspectiveCamera` with the matching fov; eye moved right shifts the frustum left; a point on the screen plane always projects to the same pixel whatever the eye position |
| 3 | **`OffAxisCamera` + `Stage`** + a test scene: a box of grid lines behind the screen ("fish tank") | With a hard-coded eye position, the box looks like it's behind the glass; resize keeps it correct |
| 4 | **`PoseSource`, `PointerPoseSource`, `OneEuroFilter` + `DebugOverlay`** | Dragging (mouse or one finger) moves the eye; the fish tank responds with parallax; `?debug=1` shows x, y, z, source and fps; pinch or wheel changes z; filter has unit tests |
| 5 | **`projectiveWarp.ts` + tests** | The invariant test above passes; a test checks the 2:1 back-corner depth ratio for the chosen `m` |
| 6 | **Ames room geometry**: nominal room (floor tiles, back-wall window, walls) warped; two identical figures in the back corners | From the sweet spot the room looks rectangular and the figures look very different in size |
| 7 | **`ViewRig` modes + level UI**: "Snap to peephole", "Reveal" (fly to a side or top view and tween `m`), distortion slider | All three controls work with touch; reveal shows the trapezoid; returning to the peephole restores the illusion |
| 8 | **Explainer screen**: markdown overlay after the first reveal (Ames, the one-image-many-shapes point, prior against evidence) | Shows once per visit, can be reopened from a button |
| 9 | **Phone pass**: test on a real phone over LAN (`vite --host`; no HTTPS needed yet since there's no camera) | Touch drag is smooth, buttons are usable, steady 60 fps on your phone, or a documented budget (pixel ratio cap, no shadows) |

Rough size: tasks 1 to 5 are the foundation (about half the work); 6 to 9 are the level itself.

---

## 4. Explicitly not in M1
MediaPipe and the webcam, the gyroscope, HTTPS tunnels, routing between levels, scoring, deployment,
and screen-size calibration. They're M2 (head tracking + mobile fallbacks) and later, as in the brief.

## 5. Open questions for you
1. **Where should it live?** This plan assumes a `perception-lab/` folder in this `learning`
   repo. A separate repo is better if you want to deploy it with GitHub Pages later.
2. **React:** fine to start with plain three.js and add a React shell when there are several
   levels and menus? (Recommended above.)
3. **Webcam in M1?** The brief's step 2 mentions a debug view of the *tracked* head. I moved
   MediaPipe to M2 so M1 stays a small playable slice, and the debug overlay already shows the
   pose from the pointer source. If you'd rather see your head tracked in week one, task 4 can
   gain a `FaceLandmarkerPoseSource` (desktop only, `localhost` counts as secure).

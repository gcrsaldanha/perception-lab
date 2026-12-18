# Perception Lab

Perception illusions and puzzles you look *into* with your phone. The screen is treated as a window:
the app tracks where your eye is (touch drag, gyroscope, or the front camera) and re-projects the 3D scene
every frame, so the view shifts exactly as it would through real glass.

**Live:** https://gcrsaldanha.github.io/perception-lab/ (built by GitHub Actions on every push to `main` and served from the `gh-pages` branch)

Built so far:

- **Ames room**: two identical people, one looks like a giant. *Reveal* flies out to show the real,
  distorted room; *Distortion* morphs it (from the peephole, the room itself never changes).
- **Line up**: pieces float at different depths and only form a picture (an eye, an impossible triangle,
  a hidden word) from one secret viewpoint. Find it by dragging, tilting or moving your head.
- **Hollow face**: one of two faces is a hollow mask. Find it by moving around, then see it from the side.
- **Blink and you'll miss it**: the front camera spots your blinks and changes something on the shelves
  while your eyes are shut. Flicker mode does it without a camera.
- **Clap on the beat**: the microphone times your claps against a metronome, after measuring the phone's
  own audio delay. Then the beat stops and you keep going alone.
- **Measure your eyes**: adjust Müller-Lyer, Ebbinghaus and Zöllner illusions until they look right, then
  see how far off you were compared with typical results.
- **Window test**: a grid box behind the glass for checking that tracking feels right.

See [`PERCEPTION_LAB_BRIEF.md`](PERCEPTION_LAB_BRIEF.md), [`docs/milestone-1.md`](docs/milestone-1.md) and
[`docs/sensor-puzzles.md`](docs/sensor-puzzles.md).

## The science

Every experiment has a **?** button with a short explanation, and a full write-up with diagrams in
[`docs/theory/`](docs/theory/README.md).

## Run it

```bash
npm install
npm run dev          # http://localhost:5173 — touch/mouse; camera works on localhost
npm test             # math tests (off-axis projection, Ames warp invariant, One Euro filter)
npm run build        # static site in dist/
```

### On an iPhone

The camera and motion sensors need HTTPS.

- **Same Wi-Fi:** `npm run dev:https`, open the `https://<your-laptop-ip>:5173` address Vite prints,
  and accept the self-signed certificate warning (Show Details → visit this website).
- **Anywhere:** deploy with GitHub Pages (workflow in `.github/workflows/pages.yml`),
  or run a tunnel such as `cloudflared tunnel --url http://localhost:5173`.
- Then tap **Tilt** (allow Motion & Orientation) or **Camera** (allow camera). *Share → Add to Home Screen*
  gives you a full-screen app.

## How it's built

```
src/core/math     offAxis (Kooima projection), projectiveWarp (Ames transform), alignment (forced
                  perspective), oneEuro filter — pure, tested
src/core/pose     PoseSource: Pointer | Gyro | Face (MediaPipe), PoseHub (filtering, fallback)
src/core/camera   OffAxisCamera: three.js camera that turns the screen into a window
src/core/app      Stage (renderer, loop, window/orbit views), Level contract, LevelUI
src/levels/*      one folder per illusion; register it in src/main.ts
```

Levels never touch sensors or projection matrices: they get a `HeadPose` and a scene.
Units are meters; the screen is centered at the origin in the z = 0 plane, the viewer at +z.

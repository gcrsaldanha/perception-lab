# Perception Lab: project brief

Drop this file in the repo root (or merge into CLAUDE.md) before starting Claude Code. It captures the full context from the design conversation.

## Goal

An experimental website of perception illusions and puzzle games, playable in the browser and, ideally, on mobile. Audience of one to start: a software engineer (React, microservices) who wants to learn the science while building.

## Inspiration

- A YouTube Short (https://youtube.com/shorts/zj_pvfk1wuY) showing a head-tracked 3D scene: a webcam tracks the creator's head, so the monitor acts like a window into a 3D room. Moving closer, farther or sideways changes the view correctly. (The video could not be fetched, so this is the user's description.)
- Technique: head-coupled perspective, also called off-axis projection or "fish tank VR" (Johnny Lee's Wii-remote demo is the classic example). Track the eye position relative to the screen, then recompute an asymmetric camera frustum every frame.
- Adelbert Ames Jr. (1880-1955): lawyer turned painter, then physiological optics researcher (Clark, then Dartmouth). Known for the Ames room, Ames window and Ames chair, grouped as the "Ames Demonstrations in Perception". Likely influenced by Helmholtz. His school of thought became known as transactional psychology. Core insight: one retinal image fits many 3D shapes, and the brain picks the one it expects.

## Science background (for design and in-game text)

- Fields: visual perception (psychology and vision science), psychophysics (measuring perception), and the neuroscience of magic (Macknik, Martinez-Conde, Kuhn: misdirection, inattentional blindness, change blindness).
- Design principle: Bayesian or "unconscious inference" view. Each puzzle sets a prior (what the viewer assumes) against the evidence (what is actually rendered).
- Reading list: Gregory, Eye and Brain; Stone, Vision and Brain (computational, Bayesian); Macknik and Martinez-Conde, Sleights of Mind; Behrens, "The Life and Unusual Ideas of Adelbert Ames, Jr."

## Ames room construction (for the first level)

Pick the viewpoint (peephole). Choose the target "normal room" corners. Slide each corner along its ray from the eye so the real geometry is a distorted trapezoid that projects to the normal-looking room. Real corners end up at different depths, so the left wall can be about twice the height of the right. Windows and floor tiles are drawn distorted so they look square from the sweet spot. Two identical figures placed in the back corners look very different in size.

## Tech stack

- Vite + TypeScript + three.js (or react-three-fiber if React is preferred).
- MediaPipe Face Landmarker for head x, y, z in the browser, smoothed with a One Euro filter.
- `HeadTracker` module and `OffAxisCamera` module (builds the projection matrix from head position and physical screen size). Reusable across all levels.
- One route per level or experiment. Keep a small shared library so adding an illusion is cheap.

## Mobile requirements

- Front camera through `getUserMedia` (needs HTTPS: use a tunnel such as Cloudflare Tunnel or ngrok when testing on a phone).
- Tracking is noisier and screens are small, so exaggerate parallax and tune filter strength.
- Fallbacks: gyroscope (`DeviceOrientation`; iOS needs a permission tap), and mouse or touch drag on desktop with no camera.
- Touch-friendly UI, a performance budget for mid-range phones, graceful camera-denied flow.

## Level and puzzle ideas

1. **Ames room (first level).** Draggable viewpoint plus a "reveal true shape" toggle. Later: head-tracked, and an escape-room twist where the solution only works from the one position where the room looks normal.
2. **Peephole alignment.** Impossible objects (Penrose triangle and similar) are broken 3D shapes that only close from one head position. Move until the shape locks, and it clicks into place at the sweet spot.
3. **Forced-perspective stacking.** Pieces scattered across depth must line up into a silhouette from your viewpoint. The level checks projected positions.
4. **Hidden-word rooms.** Letters float at different depths and read as a word only from one angle.
5. **Size-constancy traps.** The goal is to pick the "bigger" object, but depth cues lie until you lean in.
6. **Depth-gated doors.** Leaning closer or farther opens different shortcuts.
7. **Ames window** (a trapezoid that seems to sway while it spins) and **Ames chair** (scattered pieces that read as a chair through a peephole), as 2D or 3D experiments.
8. **Spot the lie.** Show an illusion and ask what actually differs.
9. Later: magic-inspired levels on misdirection, inattentional blindness and change blindness.

Every level should end with a short "what just happened" explainer that names the concept (reveal, then teach).

## Suggested plan

1. Plan first (design the module boundaries, level format and scoring).
2. Scaffold the project, with `HeadTracker` and `OffAxisCamera` as standalone modules and a debug view showing the tracked head position.
3. Ames room level with reveal toggle (no head tracking, mouse only).
4. Add head tracking, then the mobile fallbacks.
5. Build the peephole alignment puzzle as the first real game level.
6. Add the level routing, the explainer screens and deployment.

## Working style

- Use Opus for planning and ideas, Sonnet for implementation (`/model opusplan` in Claude Code, verify with `/model`).
- Prefer small, runnable steps and test on a real phone early.

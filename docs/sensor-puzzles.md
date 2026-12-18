# Sensors → puzzles (iPhone first)

Every puzzle should do what the Ames room does: set a **prior** against the **evidence**, then reveal and
explain. Sensors make that sharper in two ways:

1. **As input**: your body is the controller (head, tilt, voice, blinks).
2. **As a measuring instrument**: the phone can *measure your perception* (how far off your "level" is,
   how early you clap). That turns a trick into psychophysics, so the explainer can show *your* number
   next to the textbook one.

## What an iPhone gives a web page (and what it doesn't)

On iOS every browser is Safari's engine (WebKit), so "iPhone first" means "WebKit first".

| Sensor | Web API on iOS Safari | Notes |
|---|---|---|
| Front camera | `getUserMedia` | HTTPS only. MediaPipe Face Landmarker runs in the page: head position, iris, and **52 blendshapes** (blinks, smile, brows). No access to TrueDepth depth data. |
| Gyroscope / accelerometer | `deviceorientation`, `devicemotion` | `DeviceOrientationEvent.requestPermission()` must run inside a tap. Compass via `webkitCompassHeading`. |
| Microphone | `getUserMedia({audio})` + Web Audio | Level, pitch, onset (clap) timing. Use headphones for anything played back to the mic. |
| Speech to text | `webkitSpeechRecognition` | Works on iOS Safari; needs network on some versions. Good for "say what you heard" answers. |
| Speaker / headphones | Web Audio (HRTF panner, oscillators) | The **silent switch mutes Web Audio** unless you set `navigator.audioSession.type = "playback"` (Safari 16.4+). Resume the `AudioContext` inside a tap. |
| Touch | Pointer events, multi-touch | Fine-grained timing for reaction-time tasks. |
| Haptics | **None** (no Vibration API) | Only native apps get Core Haptics. |
| Ambient light, proximity, barometer | **None** | Not exposed to the web. |
| WebXR / AR | **None** in iPhone Safari | Native ARKit only. |

### When the web isn't enough: a native shell (later, optional)

The web stack is the right start: instant links, no App Store, fast iteration. If head tracking feels too
noisy on the phone, the "stricter tool" is native iOS:

- **ARKit face tracking** (TrueDepth camera): head pose in real meters at 60 Hz, eye-blink blendshapes and
  a rough gaze point. Much steadier than MediaPipe's depth-from-iris-size estimate.
- **AirPods head tracking** (`CMHeadphoneMotionManager`): head rotation from AirPods Pro/Max, even
  with the camera off. Ideal for audio illusions and "look around" levels.
- **Core Haptics**: the *click* when an impossible shape locks into place.

The cheapest route there: wrap this same web app in **Capacitor**, and add one small Swift plugin that
streams an ARKit face pose into the existing `PoseSource` interface. Levels don't change. Decide after M2,
once we know how good MediaPipe is on your phone.

## Puzzle ideas by sensor

Short tags: **[I]** sensor as input, **[M]** sensor as measuring instrument. ★ = strongest candidates.

### Front camera (face)

- ★ **Blink and you'll miss it** [I] (change blindness). The scene changes only *while you blink*
  (MediaPipe `eyeBlinkLeft/Right` blendshapes). Find what changed. Then the reveal replays it with the
  blinks marked. Classic change-blindness research (Rensink, Simons), made personal.
- ★ **Hollow face** [I]. A concave mask, head-tracked. Your brain insists it's convex, so it seems to
  *turn and follow you* as you move. Then the reveal rotates it so you see it's hollow. Pairs perfectly
  with the off-axis camera we already have.
- **Peephole alignment** [I]. Already planned: Penrose-style objects that close from one head position.
- **Thatcher yourself** [I]. Live camera, eyes and mouth flipped, whole image upside down: looks fine.
  Turn the phone upright (gyro) and it becomes grotesque. Shows that faces are processed as a whole
  (configural processing).
- **Troxler fading** [M]. Stare at a dot; soft blobs around it vanish. The camera checks your head is
  still, and you tap when each blob disappears: we measure your fade time.

### Gyroscope / accelerometer

- ★ **Find true vertical (rod and frame)** [M]. A line inside a tilted frame: rotate the *phone* until
  the line looks vertical. The gyro knows the truth, so the explainer shows *your* bias in degrees.
  This is Witkin's rod-and-frame test as a game. Variants: Zöllner and café-wall "parallel" lines.
- ★ **Impossible tilt maze** [I]. Tilt to roll a ball along a path that only connects where two parts
  *look* joined from the current viewpoint (forced perspective). Combine tilt (gravity) with head or
  tilt viewpoint.
- **Vection** [M]. A moving starfield makes you feel you're moving. The accelerometer measures how much
  you actually sway while holding the phone: an objective number for a subjective illusion.
- **Magic window** [I]. Tilt-to-look-around rooms (the current gyro mode). Good for depth-gated doors.

### Microphone (and speaker)

- ★ **Clap on the beat** [M]. Clap along to a click; the mic finds each clap's onset. Almost everyone
  claps *ahead* of the beat (negative mean asynchrony, often 20–80 ms). We show yours.
- ★ **Speech jammer** [I] (headphones required). Your voice comes back ~200 ms late (delayed auditory
  feedback) and fluent speech falls apart. Puzzle: read a sentence aloud within a time limit; speech
  recognition checks it.
- **Shepard staircase** [I]. A tone that rises forever. Hum or whistle to "push" it; the pitch tracker
  follows you. Then the reveal shows the spectrum: octave layers fading in and out.
- **Tritone paradox** [M]. Pairs of tones exactly half an octave apart: you hear them rising or falling,
  and people disagree in consistent ways (Deutsch). Answer, then compare with the population.
- **McGurk** [I]. Video says "ga", audio says "ba", you hear "da". Answer by voice; then play with the
  video hidden.
- **Blow the fog** [I]. Blow on the mic to clear a frosted window that hides the next clue. Just fun;
  great for an escape-room chain.

### Touch and screen

- **Flash-lag** [M]. A flash appears aligned with a moving bar; tap where the bar was at the flash.
  You'll place it ahead: we measure by how much.
- **Audio-visual sync** [M]. Slide a beep against a flash until they feel simultaneous. Your
  "temporal binding window" comes out in milliseconds.
- **Afterimage keys** [I]. Stare at a colored pattern for 20 s, then look at a white "door": the code
  only appears in your afterimage.

### Combinations (later: escape-room chains)

- Lean in (camera z) + whisper (mic) to open a "quiet" door.
- A clue that's only legible from the peephole (head) *and* only after a blink (change blindness).
- Turn the phone upside down (gyro) to see a face you've seen all along (Thatcher), which says the next
  code aloud (TTS) through headphones (HRTF), from the left.

## Architecture implications

The `PoseSource` pattern generalizes. Next step is a small `Sensors` hub with typed channels that levels
subscribe to, each with a permission flow and a fallback:

```
pose      : HeadPose            (pointer | gyro | face | ARKit later)
blink     : events + openness   (face blendshapes)
motion    : orientation, gravity, sway   (gyro / accelerometer)
audio     : level, pitch, onsets          (mic)
speech    : final transcripts             (webkitSpeechRecognition)
```

Rules that keep it iPhone-friendly: ask for each permission **inside the tap that needs it**; one
permission per level where possible; every level stays playable by touch alone; and budget the GPU
(WebGL + MediaPipe together heat a phone within minutes, so stop the camera whenever a level doesn't
need it).

## Suggested order

1. **M2: head tracking on a real iPhone** (camera + gyro, already wired; tune filters and FOV on device).
2. **Rod and frame**: smallest sensor-as-instrument game; proves the "your number vs textbook" explainer.
3. **Blink change-blindness**: proves blendshapes and event-driven scene changes.
4. **Clap on the beat**: proves the audio pipeline (onset detection, latency calibration).
5. Then the peephole-alignment puzzles from the brief, now with a sensor toolbox to borrow from.

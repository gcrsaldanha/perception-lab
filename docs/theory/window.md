# A window, not a picture: head-coupled perspective

*Experiment: **Window test** · Code: [`offAxis.ts`](../../src/core/math/offAxis.ts),
[`OffAxisCamera.ts`](../../src/core/camera/OffAxisCamera.ts), [`src/core/pose/`](../../src/core/pose/)*

![The Window test on a phone](img/window-screen.png)

## In one minute

A normal 3D game draws its scene for a camera that never moves. Perception Lab draws it for **your eye**.
Every frame it estimates where your eye is relative to the screen, then renders exactly what you would see
if the screen were a pane of glass with the scene behind it. Move, and the view shifts as if you were
looking through a real window.

## Depth from one eye: motion parallax

There's no stereo here: both eyes get the same image. The depth you feel comes from **motion parallax**.
When your head moves, near things sweep across your view faster than far things. It's one of the strongest
depth cues you have, and it works with one eye closed.

## How it works: the off-axis projection

![Off-axis projection seen from above](img/window-frustum.svg)

The camera sits at the eye. Its field of view isn't a symmetric cone: it's the pyramid from the eye
through the **four edges of the physical screen**. When the eye moves to the side, that pyramid tilts and
becomes lopsided. This is called an *asymmetric* or *off-axis frustum*.

The construction follows Robert Kooima's note *Generalized Perspective Projection* (2008). With the screen
corners $p_a$ (bottom-left), $p_b$ (bottom-right), $p_c$ (top-left) and the eye $p_e$:

$$
v_r = \frac{p_b - p_a}{\lVert p_b - p_a \rVert},\quad
v_u = \frac{p_c - p_a}{\lVert p_c - p_a \rVert},\quad
v_n = v_r \times v_u
$$

$$
d = -v_n \cdot (p_a - p_e),\qquad
l = \frac{v_r \cdot (p_a - p_e)}{d}\,n,\quad
r = \frac{v_r \cdot (p_b - p_e)}{d}\,n,\quad
b = \frac{v_u \cdot (p_a - p_e)}{d}\,n,\quad
t = \frac{v_u \cdot (p_c - p_e)}{d}\,n
$$

Those four numbers go straight into `projectionMatrix.makePerspective(l, r, t, b, near, far)`. One
property makes it feel like glass: **a point on the screen surface projects to the same pixel from any
eye position**. The unit tests check exactly that.

Everything is in meters, with the screen centred at the origin in the z = 0 plane and the viewer at +z.
The app estimates the screen's physical size from its CSS pixels (iPhones have about 163 points per inch).

## Where does the eye come from?

| Source | How | Trade-off |
|---|---|---|
| **Touch** | Dragging moves a virtual eye; pinching moves it closer or farther. | Works everywhere, but your real head doesn't move (see below). |
| **Tilt** | Gyroscope. Assumes your head stays still and the phone turns, which is geometrically the same as the eye moving. | Smooth and fast. Needs a permission tap on iPhone. |
| **Camera** | MediaPipe Face Landmarker finds your irises. The distance between them (about 6.3 cm in adults) gives depth. | The only truly head-coupled mode, but noisy, so it's smoothed with a One Euro filter. |

## Why the balls look stretched with Touch

![Why off-centre objects look stretched](img/window-stretch.svg)

The image is correct for **one** eye position: the one the app assumes. With Touch, dragging moves that
assumed eye, but your real eye stays where it is. So you're looking at a projection meant for someone
standing elsewhere. Objects far off-centre, and especially those floating *in front of* the glass, get
smeared across the screen. Seen from the assumed eye they'd be perfectly round.

This is the same principle as pavement chalk art and **anamorphosis**, which the *Line up* puzzle is built on.
With **Camera**, the assumed eye follows your real one and the stretching disappears.

## History

- **1993:** Colin Ware and colleagues name it "fish tank virtual reality": a head-tracked desktop monitor.
- **2007:** Johnny Lee's Wii Remote head-tracking demo makes the idea famous: infrared LEDs on a pair of
  glasses, the Wii Remote as the camera.

## Try this

1. In **Window test**, switch to **Camera**, close one eye, and move your head slowly. The targets should feel fixed
   in space, like objects in a box behind the phone.
2. Switch back to **Touch** and drag far to one side, then look at the balls near the edge: that's the
   projection for an eye that isn't yours.
3. Pinch in (move the virtual eye closer): the box seems deeper and the parallax stronger.

## Read more

- [Motion parallax](https://en.wikipedia.org/wiki/Parallax#In_vision) and
  [depth perception](https://en.wikipedia.org/wiki/Depth_perception) on Wikipedia.
- Robert Kooima, *Generalized Perspective Projection* (2008), the projection used here.
- Géry Casiez, Nicolas Roussel and Daniel Vogel, "1 € Filter" (CHI 2012), the smoothing filter.

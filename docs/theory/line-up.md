# Line up: forced perspective and impossible figures

*Experiment: **Line up** · Code: [`alignment.ts`](../../src/core/math/alignment.ts),
[`levels/line-up/`](../../src/levels/line-up/)*

![Line up: scattered, locked, and the reveal](img/lineup-screens.png)

*Left: pieces scattered. Middle: from the secret spot they lock into an eye. Right: the impossible
triangle's three pieces, seen from the side.*

## In one minute

Each picture is cut into flat pieces that float at different depths, some behind the glass and some in
front. From one secret viewpoint every piece covers exactly the patch of view it would cover in the flat
picture, so they join up. From anywhere else, parallax pulls them apart. Your job is to find the spot.

## How it works

![Line up pieces slid along lines of sight](img/lineup-rays.svg)

Take a flat picture drawn on the screen. Any point $p$ of it can slide along its ray from the secret eye
$E$ without changing what that eye sees:

$$
P = E + k\,(p - E)
$$

$k > 1$ puts it behind the glass, $k < 1$ in front. Give each piece its own $k$ (and scale it by the same
factor) and the picture only assembles from $E$. The game measures how far each piece's corners land
from where they should, on the screen, and locks when the worst one is within about 2% of the screen
height (4% with Tilt or Camera, which are noisier).

## Why your brain falls for it: the generic viewpoint

When two edges line up in an image, they almost always line up in the world too. An accidental alignment
only happens from a tiny set of viewpoints. So the visual system takes alignments as real connections.
This is called the **generic viewpoint assumption**, and it's usually a very good bet. Line up builds the
rare accident on purpose.

## Anamorphosis

Painters have used this for centuries. In Hans Holbein's *The Ambassadors* (1533) a smear across the
floor becomes a skull when you stand close to the side of the canvas. Pavement chalk art, the stretched
"SLOW" painted on roads, and the stretched balls in *Window test* all follow the same rule: **a projection
is only correct from the point it was made for.**

## Impossible figures

The **Penrose triangle** looks like a solid triangle of three square beams, each meeting the next at a
right angle. No such object can exist in 3D. Each corner is locally fine; only the whole is impossible.
Oscar Reutersvärd drew it in 1934, Lionel and Roger Penrose published it in 1958, and M. C. Escher built
*Waterfall* (1961) on it.

Real-world sculptures of it use exactly the trick in this puzzle: an open shape whose ends only *appear*
to meet from one viewpoint. In the app, the triangle is three flat L-shaped faces built from
lines parallel to the triangle's sides, each at its own depth.

## Try this

1. Lock a picture, then move a little and watch which pieces drift fastest: the ones nearest to you.
2. In **See the trick**, follow the yellow lines from the secret eye through each piece.
3. With **Camera** on, lock the eye picture and then move only your head toward the screen and back.

## Read more

- [Forced perspective](https://en.wikipedia.org/wiki/Forced_perspective),
  [Anamorphosis](https://en.wikipedia.org/wiki/Anamorphosis) and
  [Penrose triangle](https://en.wikipedia.org/wiki/Penrose_triangle) on Wikipedia.
- Donald Hoffman, *Visual Intelligence*, on the generic viewpoint and the rules vision follows.

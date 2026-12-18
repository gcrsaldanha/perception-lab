# The Ames room

*Experiment: **Ames room** · Code: [`projectiveWarp.ts`](../../src/core/math/projectiveWarp.ts),
[`levels/ames-room/`](../../src/levels/ames-room/)*

![Ames room: from the peephole, off the peephole, and the reveal](img/ames-screens.png)

*Left: from the peephole, a normal room with a giant and a small person. Middle: move away and the
room looks wrong. Right: the reveal shows the real, distorted room.*

## In one minute

Two identical people stand in the back corners of a room. From the peephole, one looks like a giant and
the other tiny. The people are the same: the room isn't rectangular. Its back wall runs diagonally, so the
left corner is twice as far away as the right one, and the floor tilts. Every corner was placed so that,
**from that one spot**, it lines up exactly where a normal room's corner would be.

## One image, many rooms

![Ames room seen from above](img/ames-plan.svg)

An eye only receives directions: which way each bit of light came from, not how far it travelled. Any
point can slide along its line of sight without changing the image. So for any image there are endless
3D scenes that could have produced it. The dashed rectangle and the yellow trapezoid above give the same
image at the peephole.

The brain has to pick one. It picks the likely one: **rooms are boxes**. Having committed to a box, it
must explain why one person fills the wall and the other doesn't, and the only explanation left is that
they're different sizes.

## Prior against evidence

Hermann von Helmholtz described perception as **unconscious inference**: conclusions the brain draws
without our noticing. In modern terms it's **Bayesian**: perception combines a *prior* (what's typical in
the world) with the *evidence* (the image). In the Ames room two priors collide:

- rooms are rectangular, with level floors;
- adults are roughly the same height.

The room prior wins. It's built on a lifetime of right angles; the people prior is weaker. This also makes
the room a test of what you believe. In a well-known anecdote, people viewing a familiar face, such as a
spouse, are more reluctant to see them shrink (the "Honi phenomenon"). Results like that are why Ames's
followers called their view *transactional*: perception as a transaction between the world and what we
bring to it.

## How the app builds it: one projective transform

"Slide every corner along its ray from the eye" has an exact, compact form. With the eye at $E$:

$$
P' = E + \frac{P - E}{1 + m \cdot (P - E)}
$$

- Every point stays on its own line of sight, so **from $E$ the image is unchanged**.
- It's a *projective* transformation, so **planes stay planes and lines stay lines**: walls are still flat
  and floor tiles keep straight edges. The room could really be built.
- The vector $m$ sets the distortion. With $m = (m_x, 0, 0)$ the depth scale is $k(x) = 1/(1 + m_x x)$.
  For the left side twice as far as the right, solve $k(-a)/k(a) = 2$, which gives $m_x = 1/(3a)$ for a room of half-width $a$.

The unit tests check both promises: from the eye every warped point projects to exactly the same pixel,
and four points on a plane stay on a plane.

Two details make it convincing:

- **Unlit, flat colours.** Real Ames rooms are evenly lit for the same reason: shading on the slanted
  walls would give the shape away.
- **A wider "peephole lens".** A phone at arm's length spans only about 12° of your view. At that angle the
  warp is almost pure depth change, and the reveal looks like a thin sheared strip. The level asks for a
  55° view (like a door viewer). Every line of sight is kept, so the geometry stays honest.

## Try this

1. At the peephole, drag **Distortion** from 1 to 0. The room doesn't change at all; only the people change
   size. That's the formula above at work.
2. Drag your viewpoint slowly away from the peephole and watch the exact moment the room stops looking
   rectangular.
3. In the reveal, find the yellow outline (the room you thought you saw) and the rays from the peephole
   through its corners to the real corners.

## History

Adelbert Ames Jr. (1880–1955) trained as a lawyer, became a painter, then turned to physiological optics,
first at Clark University and then at Dartmouth. He built full-size distorted rooms in the 1940s as part
of his "demonstrations in perception", with the Ames window and the Ames chair. Film-makers still use
the same forced perspective to make actors look giant or tiny on the same set.

## Read more

- [Ames room](https://en.wikipedia.org/wiki/Ames_room) and
  [Adelbert Ames Jr.](https://en.wikipedia.org/wiki/Adelbert_Ames_Jr.) on Wikipedia.
- Richard Gregory, *Eye and Brain*, on size constancy and why distorted rooms work.
- Ross Behrens, "The Life and Unusual Ideas of Adelbert Ames, Jr."

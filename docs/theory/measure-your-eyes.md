# Measure your eyes: context illusions and psychophysics

*Experiment: **Measure your eyes** · Code: [`levels/measure/`](../../src/levels/measure/)*

![Müller-Lyer, Ebbinghaus and Zöllner illusions](img/measure-illusions.svg)

*Left: both lines are the same length. Middle: both dark circles are the same size. Right: all three lines
are parallel.*

## In one minute

Vision doesn't report absolute lengths, sizes or angles. It reports them **relative to their
surroundings**, because in the real world the surroundings usually tell you something true: how far
away a thing is, how big its neighbours are. These three classics change only the surroundings, and the
same line, circle or angle looks different.

## How the app measures you

![Measure your eyes: adjusting and the reveal](img/measure-screens.png)

This is the **method of adjustment**, one of the oldest tools of psychophysics (Gustav Fechner,
*Elements of Psychophysics*, 1860). Instead of asking "do you see the illusion?", you adjust one element
until it *looks* equal to a reference. The difference between your setting and the truth is the size of the
illusion, in units you can compare across people: percent of length, percent of size, degrees of tilt.

Each trial starts from a random setting, never near the right answer, so you can't just leave it alone.
Researchers usually run many trials, some starting too big and some too small, and average them. One
trial each is a quick taste, not a lab result.

## The three illusions

### Müller-Lyer (1889): length

A line with outward "tails" (>—<) looks longer than the same line with arrowheads (<—>). People typically
make the arrowhead line 10–30% longer before it looks equal.

The best-known explanation is Richard Gregory's: the fins look like the edges of corners. Tails resemble
the *inside* corner of a room (far away); arrowheads resemble the *outside* corner of a building (near).
The brain scales up things it believes are far, a mechanism called **size constancy**, so the "far" line
looks longer. It's still debated: the illusion also works with circles instead of fins, and varies across
cultures and ages.

### Ebbinghaus (1890s): size

A circle among big circles looks smaller than the same circle among small ones. People typically set the
one with small neighbours around 5–15% smaller to match. Perception here works by **contrast**:
judging size relative to the neighbours, as it does with brightness and colour.

### Zöllner (1860): angle

Long parallel lines crossed by short slanted hatches look tilted toward or away from each other. The
error is usually a degree or a few, in a consistent direction. A common explanation is **orientation
contrast** in visual cortex: neurons tuned to nearby angles inhibit each other, which pushes the perceived
angle of the long line away from the hatches' angle.

## Knowing doesn't help

Try the trials again now that you know the answers. For most people the illusions don't go away. They're
produced early in visual processing, before knowledge can reach them. This independence of perception from
belief is sometimes called **cognitive impenetrability**.

## Try this

1. Run the trials twice and compare. Did knowing the answer shrink your error?
2. Hold the phone farther away for the Ebbinghaus trial. Does the effect change?
3. Ask a friend to try. Do you get similar numbers?

## Read more

- [Müller-Lyer illusion](https://en.wikipedia.org/wiki/M%C3%BCller-Lyer_illusion),
  [Ebbinghaus illusion](https://en.wikipedia.org/wiki/Ebbinghaus_illusion),
  [Zöllner illusion](https://en.wikipedia.org/wiki/Z%C3%B6llner_illusion) and
  [Psychophysics](https://en.wikipedia.org/wiki/Psychophysics) on Wikipedia.
- Richard Gregory, *Eye and Brain*, chapter on illusions.

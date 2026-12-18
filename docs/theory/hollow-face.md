# The hollow-face illusion

*Experiment: **Hollow face** · Code: [`levels/hollow-face/`](../../src/levels/hollow-face/)*

![Hollow face: two faces, the side view, and back in front](img/hollow-screens.png)

*Left: one face is solid, one is hollow. Middle: from the side, the hollow one's nose points away.
Right: back in front, the hollow face looks solid again.*

## In one minute

The inside of a mask looks like a normal face, nose pointing at you. You can know perfectly well that it's
hollow, and even have just seen it from the side, and it still looks convex. Move around it and something
stranger happens: the face seems to turn and follow you.

## Why your brain gets it wrong

An image doesn't say which parts are near and which are far. Here the shading, outline and features fit
two shapes: a face bulging toward you, and the same face hollowed away from you. The brain picks one,
and for faces its choice is never in doubt. Every face you have ever seen was convex. That expectation
(a **prior**, in the Bayesian description in [the index](README.md)) is strong enough to overrule real
depth information.

Some of that depth information still gets through, though, and it has to be explained somehow:

![Why a hollow face seems to turn](img/hollow-face.svg)

As you move, near things slide across your view *against* your movement, and far things slide *with* it.
That's **motion parallax**. A real nose is the nearest point of the face, so it slides against you.
The nose of a hollow face is the farthest point, so it slides *with* you. For a convex face, the only
explanation of a nose sliding with you is that **the face is turning** to keep pointing at you, and that's
exactly what you see.

## Stereo, one eye, and a phone

With both eyes and close enough, stereo vision can sometimes break the illusion, because each eye sees a
slightly different image and the depth difference is unmistakable. A phone screen gives both eyes the same
picture, so it can't use stereo at all: the hollow face here is as convincing as a real mask seen with one
eye closed.

## Who isn't fooled

The illusion is remarkably robust: children, adults, people who know about it. A well-studied exception is
schizophrenia. In studies from Hinderk Emrich's group in the late 1980s onward, and later brain-imaging
work by Danai Dima and colleagues (2009), people with schizophrenia were much more likely to see the hollow
mask as hollow. A common interpretation is that their expectations weigh less against what the eyes
report.

## How the app builds it

- The face isn't a scanned model. It's a **height field**, one formula that says how far each point of an
  oval sticks out: a rounded base, a nose ridge, eye sockets with eyeballs, brow, cheeks, lips and chin
  ([`face.ts`](../../src/levels/hollow-face/face.ts)). Eyes, brows and lips are painted onto a texture,
  which makes the "it's a face" prior even stronger.
- The hollow face is the same surface with its depth negated. The **Hollow ↔ solid** slider morphs
  between the two, through a flat face at 0.
- Both faces are lit from above and in front, the way faces are usually lit. A hollow face lit from above
  shades like a convex face lit from below: slightly odd, but not enough to break the illusion.
- The view is the head-coupled window from the [Window test](window.md), so moving gives the parallax
  that makes the hollow face turn.

## Try this

1. Find the hollow face, then keep looking at it while you move from side to side. Watch it "follow" you.
2. Drag the slider slowly from −1 toward 0. When does the face stop looking convex?
3. Use **Camera** mode and move your head: it's more convincing than dragging, because the parallax matches
   your real movement.

## History

Richard Gregory made the hollow mask a famous demonstration in *The Intelligent Eye* (1970), and a
rotating hollow mask of Charlie Chaplin became one of the best-known illusions in the world. Gregory used it
to argue that perception is a hypothesis the brain tests against the evidence, and that a strong enough
hypothesis can win against the evidence.

## Read more

- [Hollow-face illusion](https://en.wikipedia.org/wiki/Hollow-face_illusion) on Wikipedia.
- Richard Gregory, *The Intelligent Eye* and *Eye and Brain*.
- Dima et al. (2009), "Understanding why patients with schizophrenia do not perceive the hollow-mask
  illusion using dynamic causal modelling", *NeuroImage*.

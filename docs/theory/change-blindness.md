# Blink and you'll miss it: change blindness

*Experiment: **Blink and you'll miss it** · Code: [`levels/blink/`](../../src/levels/blink/),
blink detection in [`FacePoseSource.ts`](../../src/core/pose/FacePoseSource.ts)*

![Blink and you'll miss it: choosing a mode, a found change, and the results](img/blink-screens.png)

*Left: pick Blink (camera) or Flicker. Middle: a found change, ringed. Right: your results.*

## In one minute

A shelf full of objects. While your eyes are closed in a blink, one thing changes: it changes colour,
grows, turns around or disappears. When you open your eyes, everything looks the same, and finding the
change can take a surprisingly long time. Without the blink, the same change jumps out instantly.

## What's really going on

![Blink and flicker timelines](img/change-blindness.svg)

It feels as if you see the whole scene in full detail all the time. In fact the brain keeps a rough
**gist** of the scene, plus detail only for the few things you're attending to. The rest is assumed to
stay the same, and the world normally gives you a reason to look again when it doesn't: a change makes a
**transient**, a sudden local flicker of motion that pulls your attention to it automatically.

Take that transient away and the change has nothing to announce it. You'd need to compare the new scene
with a memory of the old one, and for the unattended parts there is no detailed memory to compare with.
That failure is called **change blindness**.

## Hiding the transient

Any interruption that covers the whole view at the moment of the change will do:

- **A blink.** Your eyes are closed for a tenth of a second or more, about 15 times a minute, and you don't
  notice because the brain suppresses the blackout. Kevin O'Regan, Heiner Deubel, James Clark and Ronald
  Rensink showed in 2000 that changes made during blinks are very hard to see.
- **A blank flash.** The **flicker method** of Rensink, O'Regan and Clark (1997): the original picture
  for 240 ms, a grey blank for 80 ms, the changed picture for 240 ms, a blank, and round again until you
  spot it. Their participants often needed many alternations, and changes to things they rated as
  marginal took far longer than changes to the centre of interest.
- **Mudsplashes, cuts and doors.** Small blobs that splash across a picture at the moment of change work
  too, as do film cuts. In 1998 Daniel Simons and Daniel Levin had an experimenter asking passers-by for
  directions swapped for a different person while a door was carried between them. About half the people
  didn't notice they were now talking to someone else.

## How the app does it

- **Blink mode** runs MediaPipe's face model on the front camera and reads two of its "blendshape"
  scores, `eyeBlinkLeft` and `eyeBlinkRight`. A blink starts when their average jumps well above your
  resting score, and ends when it drops back. The resting score adapts, because looking down at a phone
  partly closes your eyes. The change is made on the frame the blink is detected.
- The camera and the face model add a delay of a few tens of milliseconds, and a blink lasts 100 ms or
  more, so the change usually lands while your eyes are still shut. On a slow phone it may occasionally
  land just after you open them: then you'll see it pop.
- **Flicker mode** uses the 1997 timings exactly.
- **Show me** swaps the two versions slowly *without* any blank: the transient is back, and the change is
  obvious at once. That contrast is the whole lesson.

The scenes are generated at random, so every shelf is new.

## Try this

1. Play Flicker, then Blink. Which hides changes better for you?
2. When you find a change, think back: had you looked straight at that object before?
3. Keep your eyes fixed on one object and wait for a change. Was it the one you were looking at?

## Related: inattentional blindness

Change blindness is about missing a *change*. Its cousin, **inattentional blindness**, is missing
something *present*: in Simons and Chabris's 1999 video, about half the people counting basketball passes
failed to see a person in a gorilla suit walk through the game.

## Read more

- [Change blindness](https://en.wikipedia.org/wiki/Change_blindness) and
  [Inattentional blindness](https://en.wikipedia.org/wiki/Inattentional_blindness) on Wikipedia.
- Rensink, O'Regan & Clark (1997), "To see or not to see: the need for attention to perceive changes in
  scenes", *Psychological Science*.
- O'Regan, Deubel, Clark & Rensink (2000), "Picture changes during blinks: looking without seeing and seeing
  without looking", *Visual Cognition*.
- Simons & Levin (1998), "Failure to detect changes to people during a real-world interaction",
  *Psychonomic Bulletin & Review*.

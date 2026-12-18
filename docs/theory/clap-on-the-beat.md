# Clap on the beat: why you're always early

*Experiment: **Clap on the beat** · Code: [`levels/clap/`](../../src/levels/clap/),
timing maths in [`timing.ts`](../../src/levels/clap/timing.ts)*

![Clap on the beat: the start, tapping along, and the result](img/clap-screens.png)

*Left: the start screen. Middle: each clap is a dot on the timing strip. Right: the result.*

## In one minute

Clap along to a steady click and you'll feel perfectly in time. Measured to the millisecond, you almost
certainly aren't: most people clap or tap **20 to 60 ms ahead** of the beat, every time, without noticing.
The effect is called **negative mean asynchrony** (NMA), and it has been measured since the early 1900s.

![Claps landing ahead of the beat, and the phone's delay chain](img/clap-timing.svg)

## You're not reacting, you're predicting

Reacting to a sound takes around 150 ms or more. If you waited to hear each click, you'd always be late.
Instead your brain learns the rhythm and **predicts** when the next beat will come, then plans the
movement so that your hands meet at that moment. The question is why the plan lands early rather than
exactly on time.

## Why early?

The leading explanation, often called the **Paillard–Fraisse hypothesis**: you aren't trying to make the
clap and the click happen at the same time *in the world*. You're trying to make them *feel* simultaneous
in your brain. The sound of the click reaches the brain quickly. The feeling of your hands touching has to
travel up the nerves of your arm, which takes longer. To make the two signals arrive together, the clap
has to happen a little early.

That idea predicts some things that are indeed observed:

- Tapping with the **foot**, where nerve signals have further to travel, makes the anticipation **larger**
  than tapping with a finger.
- **More feedback** from the movement, like a louder tap or a firmer surface, tends to make it smaller.
- **Musicians** show much less of it. Practice seems to recalibrate the timing, but it rarely disappears.

It isn't the whole story, and researchers still debate the other contributions, but it's a striking case of
the brain timing things in its own reference frame rather than the world's.

## Keeping the beat on your own

In the second part, the click stops and you carry on. This is the **synchronization–continuation**
method. Without the click to correct against, the timing has to come from an internal clock and the motor
system alone. Most people's gaps between claps become more variable, and their tempo drifts. The classic
model of what happens, by Alan Wing and Alfred Kristofferson (1973), splits that variability into two
parts: a noisy internal timekeeper, and a noisy delay between deciding to move and moving.

## How the phone measures it

- **Microphone timing.** The microphone signal goes through a high-pass filter, so only sharp,
  high-pitched sounds remain, and then to an `AudioWorklet`: a small program that runs in the audio thread
  and inspects every single sample. It reports the exact sample at which a sharp sound begins, so each clap
  is timed to well under a millisecond on the same clock that schedules the beat.
- **The metronome isn't heard as a clap.** It's a soft, low tone with almost nothing above 2 kHz, so the
  filter removes most of it. During the count-in, when nobody should be clapping, the app also measures how
  loudly the speaker leaks into the microphone, and ignores anything that quiet near a click.
- **The phone's own delay.** Sound takes time to leave the speaker and to come back in through the
  microphone, and those delays are hidden from web pages. But their sum can be measured. Before you clap,
  the app plays six sharp clicks and listens for them with its own microphone: the time from playing to
  hearing is the round trip. A clap is heard one input delay after it happens, and a beat is heard one output
  delay after it's played, so subtracting the round trip from every clap gives exactly how early or late
  you were relative to what you *heard*.
- **Headphones break this,** because the microphone can't hear them, and Bluetooth adds a large, unknown
  delay. Use the speaker.
- **Taps** are the fallback without a microphone. They're less accurate: touch screens add a delay of their
  own, so your real taps were probably a little earlier than shown.

## Try this

1. Clap with your eyes closed, then open. Does seeing the circle change anything?
2. Try tapping your foot near the phone instead of clapping. Are you earlier?
3. If you play an instrument, compare your result with a friend who doesn't.

## Read more

- Bruno Repp (2005), "Sensorimotor synchronization: a review of the tapping literature", *Psychonomic
  Bulletin & Review*, and Repp & Su (2013), the follow-up review.
- Gisa Aschersleben (2002), "Temporal control of movements in sensorimotor synchronization", *Brain and
  Cognition*.
- Wing & Kristofferson (1973), "Response delays and the timing of discrete motor responses", *Perception &
  Psychophysics*.

/**
 * Tiny Web Audio sound effects. iOS only allows audio after a tap, so call unlockAudio()
 * from the first pointerdown. Note: the iPhone's silent switch mutes Web Audio (on purpose: we
 * don't override it with navigator.audioSession).
 */
let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** The shared AudioContext (created on first use; iOS needs a tap before it makes sound). */
export function audioContext(): AudioContext | null {
  unlockAudio();
  return ctx;
}

function blip(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.12, delay = 0): void {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  lock: () => {
    blip(523, 0.12, "triangle", 0.15);
    blip(784, 0.12, "triangle", 0.15, 0.08);
    blip(1047, 0.25, "triangle", 0.15, 0.16);
  },
  tick: () => blip(1400, 0.03, "square", 0.03),
  done: () => blip(660, 0.15, "sine", 0.12),
};

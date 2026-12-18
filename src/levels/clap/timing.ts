/**
 * Timing analysis for clapping along to a beat. Pure functions, all times in seconds.
 */

/** Runs in the audio thread: reports the sample-accurate start of each sharp sound (a clap). */
export const ONSET_WORKLET = `
class Onset extends AudioWorkletProcessor {
  constructor() {
    super();
    this.env = 0; this.floor = 0.001; this.last = -1e9; this.start = -1; this.peak = 0; this.n = 0;
  }
  process(inputs, outputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    const sr = sampleRate;
    const fast = Math.exp(-1 / (0.002 * sr));
    const slow = Math.exp(-1 / (0.3 * sr));
    for (let i = 0; i < ch.length; i++) {
      const x = Math.abs(ch[i]);
      this.env = Math.max(x, this.env * fast);
      const frame = currentFrame + i;
      if (this.start >= 0) {
        if (this.env > this.peak) this.peak = this.env;
        if (frame - this.start > 0.03 * sr) {
          this.port.postMessage({ t: this.start / sr, peak: this.peak });
          this.start = -1;
        }
      } else if (this.env > this.floor * 8 && this.env > 0.015 && frame - this.last > 0.12 * sr) {
        this.start = frame; this.last = frame; this.peak = this.env;
      }
      this.floor = Math.max(1e-4, this.floor * slow + this.env * (1 - slow));
    }
    this.n += ch.length;
    if (this.n > 0.05 * sr) { this.n = 0; this.port.postMessage({ level: this.env }); }
    return true;
  }
}
registerProcessor("onset", Onset);
`;

export interface Onset {
  t: number;
  peak: number;
}

/**
 * The phone hears its own speaker: for each click played at time b, the first onset after it gives the
 * round-trip delay (speaker out + microphone in). Returns the median, or null if it wasn't reliable.
 */
export function roundTrip(clicks: number[], onsets: Onset[], window = 0.35): number | null {
  const d: number[] = [];
  for (const b of clicks) {
    const o = onsets.find((x) => x.t >= b && x.t < b + window);
    if (o) d.push(o.t - b);
  }
  if (d.length < 3) return null;
  d.sort((a, b) => a - b);
  const med = d[Math.floor(d.length / 2)];
  const close = d.filter((x) => Math.abs(x - med) < 0.015);
  return close.length >= 3 ? med : null;
}

/**
 * Match claps to beats. Each clap goes to its nearest beat (if within 40% of the beat interval);
 * a beat keeps only its closest clap. Returns clap minus beat, negative = early.
 */
export function asynchronies(claps: number[], beats: number[], ioi: number): number[] {
  const best = new Map<number, number>();
  for (const c of claps) {
    let bi = -1;
    let bd = Infinity;
    beats.forEach((b, i) => {
      const d = c - b;
      if (Math.abs(d) < Math.abs(bd)) {
        bd = d;
        bi = i;
      }
    });
    if (bi < 0 || Math.abs(bd) > 0.4 * ioi) continue;
    const prev = best.get(bi);
    if (prev === undefined || Math.abs(bd) < Math.abs(prev)) best.set(bi, bd);
  }
  return [...best.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
}

/** Gaps between consecutive claps that look like one beat apart (ignores misses and double claps). */
export function intervals(claps: number[], ioi: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < claps.length; i++) {
    const g = claps[i] - claps[i - 1];
    if (g > 0.6 * ioi && g < 1.5 * ioi) out.push(g);
  }
  return out;
}

export function stats(xs: number[]): { mean: number; sd: number; n: number } {
  const n = xs.length;
  if (!n) return { mean: 0, sd: 0, n };
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  return { mean, sd, n };
}

/** "42 ms early", "8 ms late", "right on the beat". */
export function describe(sec: number): string {
  const ms = Math.round(sec * 1000);
  if (Math.abs(ms) < 5) return "right on the beat";
  return `${Math.abs(ms)} ms ${ms < 0 ? "early" : "late"}`;
}

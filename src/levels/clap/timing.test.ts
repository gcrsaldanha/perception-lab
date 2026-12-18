import { describe as suite, expect, it } from "vitest";
import { asynchronies, describe, intervals, roundTrip, stats } from "./timing";

suite("clap timing", () => {
  it("finds the round-trip delay from the phone hearing its own clicks", () => {
    const clicks = [1, 1.45, 1.9, 2.35, 2.8];
    const onsets = clicks.map((b, i) => ({ t: b + 0.062 + (i % 2) * 0.002, peak: 0.3 }));
    onsets.splice(2, 0, { t: 1.5, peak: 0.1 }); // a stray noise that is not the first onset after a click
    expect(roundTrip(clicks, onsets)).toBeCloseTo(0.062, 3);
  });

  it("refuses an unreliable delay", () => {
    expect(roundTrip([1, 2, 3], [{ t: 1.05, peak: 1 }])).toBeNull();
    expect(roundTrip([1, 2, 3], [{ t: 1.05, peak: 1 }, { t: 2.2, peak: 1 }, { t: 3.3, peak: 1 }])).toBeNull();
  });

  it("matches each clap to its nearest beat, keeping one clap per beat", () => {
    const beats = [0, 0.6, 1.2, 1.8];
    const claps = [-0.04, 0.55, 0.58, 1.17, 2.1];
    // 0.55 and 0.58 both go to beat 0.6: keep the closer (-0.02). 2.1 is too far from 1.8 (0.3 > 0.24).
    const a = asynchronies(claps, beats, 0.6);
    expect(a.map((x) => Math.round(x * 1000))).toEqual([-40, -20, -30]);
  });

  it("measures intervals, skipping misses and double claps", () => {
    expect(intervals([0, 0.58, 1.16, 2.3, 2.35, 2.9], 0.6).map((x) => Math.round(x * 100))).toEqual([58, 58, 55]);
  });

  it("computes mean and sample standard deviation", () => {
    const s = stats([-0.05, -0.03, -0.04]);
    expect(s.mean).toBeCloseTo(-0.04, 6);
    expect(s.sd).toBeCloseTo(0.01, 6);
    expect(describe(-0.042)).toBe("42 ms early");
    expect(describe(0.002)).toBe("right on the beat");
  });
});

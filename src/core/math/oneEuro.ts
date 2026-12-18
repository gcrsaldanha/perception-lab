/**
 * One Euro filter (Casiez, Roussel, Vogel, CHI 2012): an adaptive low-pass filter.
 * Slow movement -> heavy smoothing (kills jitter). Fast movement -> light smoothing (kills lag).
 *
 * minCutoff: lower = smoother at rest. beta: higher = less lag when moving fast.
 */
export class OneEuroFilter {
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev = 0;

  constructor(
    public minCutoff = 1.0,
    public beta = 0.0,
    public dCutoff = 1.0,
  ) {}

  private static alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  /** t in seconds. */
  filter(x: number, t: number): number {
    if (this.xPrev === null) {
      this.xPrev = x;
      this.tPrev = t;
      return x;
    }
    const dt = Math.max(t - this.tPrev, 1e-4);
    this.tPrev = t;

    const dx = (x - this.xPrev) / dt;
    const aD = OneEuroFilter.alpha(this.dCutoff, dt);
    this.dxPrev = aD * dx + (1 - aD) * this.dxPrev;

    const cutoff = this.minCutoff + this.beta * Math.abs(this.dxPrev);
    const a = OneEuroFilter.alpha(cutoff, dt);
    this.xPrev = a * x + (1 - a) * this.xPrev;
    return this.xPrev;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
  }
}

/** Three One Euro filters for a 3D point. */
export class OneEuroFilter3 {
  readonly f: [OneEuroFilter, OneEuroFilter, OneEuroFilter];
  constructor(minCutoff = 1.0, beta = 0.0) {
    this.f = [0, 1, 2].map(() => new OneEuroFilter(minCutoff, beta)) as [OneEuroFilter, OneEuroFilter, OneEuroFilter];
  }
  filter(p: readonly [number, number, number], t: number): [number, number, number] {
    return [this.f[0].filter(p[0], t), this.f[1].filter(p[1], t), this.f[2].filter(p[2], t)];
  }
  setParams(minCutoff: number, beta: number): void {
    for (const f of this.f) {
      f.minCutoff = minCutoff;
      f.beta = beta;
    }
  }
  reset(): void {
    for (const f of this.f) f.reset();
  }
}

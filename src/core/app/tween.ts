export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Run fn(eased t) every frame for `ms`. Resolves when done. Returns a cancel handle via the token. */
export function tween(ms: number, fn: (t: number) => void, token?: { cancelled: boolean }): Promise<void> {
  const dur = reduced ? Math.min(ms, 120) : ms;
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = () => {
      if (token?.cancelled) return resolve();
      const t = Math.min((performance.now() - t0) / dur, 1);
      fn(easeInOut(t));
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    step();
  });
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

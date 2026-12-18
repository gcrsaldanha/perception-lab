/**
 * Psychophysics in your pocket: method of adjustment. You change one element until it looks equal
 * (or parallel) to a reference; the setting you choose measures the illusion's strength for you.
 */
export interface Trial {
  id: string;
  title: string;
  ask: string;
  min: number;
  max: number;
  step: number; // for the - / + buttons
  truth: number; // the physically correct setting
  start: () => number;
  /** SVG content (viewBox 0 0 100 H). Elements with class "ctx" are the context that fades on reveal. */
  svg: (v: number) => string;
  height: number;
  /** Signed bias, formatted, and how it compares with typical results. */
  result: (v: number) => { value: number; text: string };
  typical: string;
  why: string;
}

const ink = "#f3f1ec";
const line = (x1: number, y1: number, x2: number, y2: number, cls = "", w = 1.2) =>
  `<line class="${cls}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`;
const circle = (cx: number, cy: number, r: number, cls = "", fill = ink) =>
  `<circle class="${cls}" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="${fill}"/>`;
const away = (lo: number, hi: number, avoidLo: number, avoidHi: number) => {
  let v = 0;
  do v = lo + Math.random() * (hi - lo);
  while (v > avoidLo && v < avoidHi);
  return v;
};

// Fins on a horizontal shaft. dir = +1: tails (>—<), dir = -1: arrowheads (<—>).
function fins(x0: number, x1: number, y: number, dir: number): string {
  const f = 7;
  const s = 5.5;
  return [
    line(x0, y, x0 - dir * f, y - s, "ctx"),
    line(x0, y, x0 - dir * f, y + s, "ctx"),
    line(x1, y, x1 + dir * f, y - s, "ctx"),
    line(x1, y, x1 + dir * f, y + s, "ctx"),
  ].join("");
}

export const TRIALS: Trial[] = [
  {
    id: "muller-lyer",
    title: "Müller-Lyer",
    ask: "Make the <b>bottom</b> line exactly as long as the top one.",
    min: 22,
    max: 62,
    step: 0.4,
    truth: 40,
    start: () => away(26, 58, 36, 46),
    height: 100,
    svg: (L) =>
      [
        line(30, 32, 70, 32, "", 1.4),
        fins(30, 70, 32, 1),
        line(50 - L / 2, 70, 50 + L / 2, 70, "", 1.4),
        fins(50 - L / 2, 50 + L / 2, 70, -1),
        // Shown only on reveal: where the top line's ends really are.
        `<g class="truth">${line(30, 24, 30, 80, "", 0.5)}${line(70, 24, 70, 80, "", 0.5)}</g>`,
      ].join(""),
    result: (L) => {
      const pct = ((L - 40) / 40) * 100;
      return { value: pct, text: `You made it <b>${Math.abs(pct).toFixed(0)}% ${pct >= 0 ? "longer" : "shorter"}</b> than the top line.` };
    },
    typical: "Most people make it 10–30% longer.",
    why: "One theory (Richard Gregory): the fins read as the edges of a corner. Tails look like the inside corner of a room, far away; arrowheads like the outside corner of a building, close. Your brain scales the far one up.",
  },
  {
    id: "ebbinghaus",
    title: "Ebbinghaus circles",
    ask: "Make the <b>bottom</b> middle circle the same size as the top one.",
    min: 3.5,
    max: 11,
    step: 0.1,
    truth: 7,
    start: () => away(4.2, 10.5, 6.2, 8),
    height: 120,
    svg: (r) => {
      const out: string[] = [circle(50, 32, 7)];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        out.push(circle(50 + 21 * Math.cos(a), 32 + 21 * Math.sin(a), 10.5, "ctx", "#6b7383"));
      }
      out.push(circle(50, 90, r));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        out.push(circle(50 + (r + 6.5) * Math.cos(a), 90 + (r + 6.5) * Math.sin(a), 2.6, "ctx", "#6b7383"));
      }
      return out.join("");
    },
    result: (r) => {
      const pct = ((r - 7) / 7) * 100;
      return { value: pct, text: `You made it <b>${Math.abs(pct).toFixed(0)}% ${pct >= 0 ? "bigger" : "smaller"}</b> than the top circle.` };
    },
    typical: "Most people make it around 5–15% smaller.",
    why: "Size is judged relative to the neighbours: among giants a circle looks small, among dots it looks big. Perception reports contrasts, not absolute sizes.",
  },
  {
    id: "zollner",
    title: "Zöllner lines",
    ask: "Turn the <b>right</b> line until it's exactly parallel to the left one.",
    min: -8,
    max: 8,
    step: 0.2,
    truth: 0,
    start: () => away(-6, 6, -2, 2),
    height: 120,
    svg: (deg) => {
      const out: string[] = [];
      const len = 104;
      const y0 = 8;
      // Left line: vertical, hatched one way.
      out.push(line(33, y0, 33, y0 + len, "", 1.4));
      for (let y = y0 + 5; y < y0 + len; y += 8) out.push(line(33 - 6, y - 6, 33 + 6, y + 6, "ctx", 1));
      // Right line: rotated by deg about its centre, hatched the other way.
      const cx = 67;
      const cy = y0 + len / 2;
      const a = (deg * Math.PI) / 180;
      const pt = (t: number): [number, number] => [cx + Math.sin(a) * t, cy - Math.cos(a) * t];
      const [x1, y1] = pt(len / 2);
      const [x2, y2] = pt(-len / 2);
      out.push(line(x1, y1, x2, y2, "", 1.4));
      for (let t = -len / 2 + 5; t < len / 2; t += 8) {
        const [hx, hy] = pt(t);
        out.push(line(hx - 6, hy + 6, hx + 6, hy - 6, "ctx", 1));
      }
      return out.join("");
    },
    result: (deg) => ({
      value: deg,
      text: `You left it <b>${Math.abs(deg).toFixed(1)}°</b> off parallel, ${deg >= 0 ? "leaning right" : "leaning left"}.`,
    }),
    typical: "Most people are off by a degree or more, usually in the same direction.",
    why: "The short hatches bias how the long lines' angles are read: orientation-tuned neurons for nearby angles inhibit each other, pushing the perceived tilt away from the hatching.",
  },
];

import { Path, Shape } from "three";

/** One flat piece of a picture, drawn in unit coordinates (the picture fits in [-1, 1]). */
export interface Piece {
  shape: Shape;
  color: string;
}

export interface Figure {
  id: string;
  title: string;
  /** What the player is told to look for. */
  prompt: string;
  pieces: () => Piece[];
  /** Short "what just happened" for this figure. */
  note: string;
}

type P2 = [number, number];
const poly = (pts: P2[]): Shape => new Shape(pts.map(([x, y]) => ({ x, y }) as never));
const circle = (cx: number, cy: number, r: number, ccw = false): Shape => {
  const s = new Shape();
  s.absarc(cx, cy, r, 0, Math.PI * 2, ccw);
  return s;
};

// ---------- An eye ----------
function eye(): Piece[] {
  const sclera = new Shape();
  sclera.moveTo(-1, 0);
  sclera.quadraticCurveTo(0, 0.95, 1, 0);
  sclera.quadraticCurveTo(0, -0.95, -1, 0);
  return [
    { shape: sclera, color: "#f4efe4" },
    { shape: circle(0, 0, 0.42), color: "#2a8089" },
    { shape: circle(0, 0, 0.2), color: "#111318" },
    { shape: circle(0.12, 0.13, 0.07), color: "#ffffff" },
  ];
}

// ---------- Penrose triangle ----------
/**
 * Built from offset lines of an equilateral triangle. Each face = the outer strip of one side
 * plus the inner strip of the next side, joined at the corner. Three such L-shapes, shaded
 * differently, make the classic impossible triangle.
 */
function penrose(): Piece[] {
  const R = 1;
  const V: P2[] = [210, 330, 90].map((a) => [R * Math.cos((a * Math.PI) / 180), R * Math.sin((a * Math.PI) / 180) - 0.12]);
  const w = 0.17;
  // Line of side i at inward offset d: { p : n_i . p = c_i + d * w }
  const n: P2[] = [];
  const c: number[] = [];
  for (let i = 0; i < 3; i++) {
    const [ax, ay] = V[i];
    const [bx, by] = V[(i + 1) % 3];
    const dx = bx - ax;
    const dy = by - ay;
    const L = Math.hypot(dx, dy);
    n.push([-dy / L, dx / L]); // inward for a counter-clockwise triangle
    c.push((-dy / L) * ax + (dx / L) * ay);
  }
  const X = (i: number, di: number, j: number, dj: number): P2 => {
    i %= 3;
    j %= 3;
    const [a1, b1] = n[i];
    const [a2, b2] = n[j];
    const r1 = c[i] + di * w;
    const r2 = c[j] + dj * w;
    const det = a1 * b2 - a2 * b1;
    return [(r1 * b2 - r2 * b1) / det, (a1 * r2 - a2 * r1) / det];
  };
  const colors = ["#ffd166", "#e4572e", "#2a8089"];
  return [0, 1, 2].map((i) => ({
    color: colors[i],
    shape: poly([
      X(i, 0, i + 2, 1),
      X(i, 0, i + 1, 0),
      X(i + 1, 0, i, 1),
      X(i, 1, i + 1, 1),
      X(i + 1, 1, i + 2, 1),
      X(i + 2, 1, i + 1, 2),
      X(i + 1, 2, i, 1),
      X(i, 1, i + 2, 1),
    ]),
  }));
}

// ---------- A hidden word: LOOK ----------
function word(): Piece[] {
  const h = 0.62; // letter half-height
  const t = 0.16; // stroke
  const lw = 0.5; // letter width
  const gap = 0.1;
  const xs = [-1.5, -0.5, 0.5, 1.5].map((k) => k * (lw + gap));
  const L = (x: number): Shape =>
    poly([
      [x - lw / 2, -h],
      [x + lw / 2, -h],
      [x + lw / 2, -h + t],
      [x - lw / 2 + t, -h + t],
      [x - lw / 2 + t, h],
      [x - lw / 2, h],
    ]);
  const O = (x: number): Shape => {
    const s = new Shape();
    s.absellipse(x, 0, lw / 2, h, 0, Math.PI * 2, false, 0);
    const hole = new Path();
    hole.absellipse(x, 0, lw / 2 - t, h - t, 0, Math.PI * 2, true, 0);
    s.holes.push(hole);
    return s;
  };
  const K = (x: number): Shape =>
    poly([
      [x - lw / 2, -h],
      [x - lw / 2 + t, -h],
      [x - lw / 2 + t, -0.05],
      [x + lw / 2 - t * 1.1, -h],
      [x + lw / 2 + 0.02, -h],
      [x - lw / 2 + t + 0.04, 0.02],
      [x + lw / 2, h],
      [x + lw / 2 - t * 1.1, h],
      [x - lw / 2 + t, 0.1],
      [x - lw / 2 + t, h],
      [x - lw / 2, h],
    ]);
  const ink = "#f4efe4";
  return [
    { shape: L(xs[0]), color: ink },
    { shape: O(xs[1]), color: "#ffd166" },
    { shape: O(xs[2]), color: "#ffd166" },
    { shape: K(xs[3]), color: ink },
  ];
}

export const FIGURES: Figure[] = [
  {
    id: "eye",
    title: "1 · An eye",
    prompt: "Find the spot where the pieces make an <b>eye</b>.",
    pieces: eye,
    note: "Each part of the eye floats at a different depth, some behind the glass and some in front. From one spot their outlines line up, and your brain happily reads one flat eye.",
  },
  {
    id: "penrose",
    title: "2 · Impossible triangle",
    prompt: "Find the spot where the beams close into a <b>triangle</b>.",
    pieces: penrose,
    note: "The Penrose triangle can't exist as a closed solid. Here it doesn't: three flat pieces at different depths only <i>look</i> joined from one point. Sculptures of the impossible triangle use the same trick.",
  },
  {
    id: "word",
    title: "3 · Hidden word",
    prompt: "Somewhere there's a <b>word</b>. Find where it reads.",
    pieces: word,
    note: "Letters scattered in depth read as a word only along one line of sight. Street artists and stage designers use the same trick to hide messages in plain view.",
  },
];

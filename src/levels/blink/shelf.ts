/**
 * A procedurally generated set of shelves full of small things, drawn as SVG.
 * Busy enough that one change is hard to spot without the flash that normally gives it away.
 */

export type Kind = "book" | "mug" | "jar" | "plant" | "bottle" | "ball" | "box" | "clock" | "frame" | "candle";

export interface Item {
  kind: Kind;
  x: number; // left edge, SVG units
  base: number; // shelf top (bottom of the item)
  w: number;
  h: number;
  color: string;
  accent: string;
  scale: number;
  flip: boolean;
  hidden: boolean;
}

export type ChangeKind = "color" | "remove" | "size" | "flip";

export interface Change {
  index: number;
  kind: ChangeKind;
  before: Item;
  after: Item;
}

export const VIEW_W = 100;
export const VIEW_H = 140;
const SHELVES = [34, 66, 98, 130];

const COLORS = ["#e4572e", "#2a8089", "#f2c14e", "#5b6cff", "#8e5bb5", "#3ba55d", "#f08fb0", "#30343f", "#ff9f1c", "#e8e1d4"];
const ACCENTS = ["#fbfaf7", "#1d2129", "#c9a227", "#9fd8df"];
const FLIPPABLE: Kind[] = ["mug", "plant", "frame", "clock"];

/** Small seeded PRNG so a round can be replayed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SIZES: Record<Kind, [number, number, number, number]> = {
  // wMin, wMax, hMin, hMax
  book: [2.6, 4.2, 13, 20],
  mug: [7, 8, 7, 8],
  jar: [6, 7.5, 9, 12],
  plant: [8, 10, 13, 17],
  bottle: [4, 5, 15, 19],
  ball: [6, 7.5, 6, 7.5],
  box: [8, 12, 6, 9],
  clock: [10, 11, 10, 11],
  frame: [8, 11, 11, 15],
  candle: [2.6, 3.2, 8, 12],
};

export function makeShelf(seed: number): Item[] {
  const r = rng(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const kinds: Kind[] = ["book", "mug", "jar", "plant", "bottle", "ball", "box", "clock", "frame", "candle"];
  const items: Item[] = [];
  for (const base of SHELVES) {
    let x = 5 + r() * 3;
    while (x < 90) {
      const kind = pick(kinds);
      const group = kind === "book" ? 2 + Math.floor(r() * 4) : 1;
      const [w0, w1, h0, h1] = SIZES[kind];
      for (let g = 0; g < group; g++) {
        const w = w0 + r() * (w1 - w0);
        const h = kind === "ball" || kind === "clock" ? w : h0 + r() * (h1 - h0);
        if (x + w > 95) break;
        items.push({ kind, x, base, w, h, color: pick(COLORS), accent: pick(ACCENTS), scale: 1, flip: r() < 0.5, hidden: false });
        x += w + (kind === "book" ? 0.3 : 0);
      }
      x += 1.5 + r() * 4;
    }
  }
  return items;
}

/** Choose one item and one change that is clear once you see it, but easy to miss. */
export function makeChange(items: Item[], r: () => number): Change {
  for (;;) {
    const index = Math.floor(r() * items.length);
    const before = items[index];
    const kinds: ChangeKind[] = ["color", "remove", "size"];
    if (FLIPPABLE.includes(before.kind)) kinds.push("flip");
    const kind = kinds[Math.floor(r() * kinds.length)];
    const after = { ...before };
    if (kind === "color") {
      let others = COLORS.filter((c) => contrast(c, before.color));
      if (!others.length) others = COLORS.filter((c) => c !== before.color);
      after.color = others[Math.floor(r() * others.length)];
    } else if (kind === "remove") after.hidden = true;
    else if (kind === "size") {
      // Bigger, unless that would bump into the next shelf.
      if (before.h * 1.4 > 26) continue;
      after.scale = 1.4;
    } else after.flip = !before.flip;
    return { index, kind, before, after };
  }
}

function contrast(a: string, b: string): boolean {
  const lum = (c: string) => {
    const n = parseInt(c.slice(1), 16);
    return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  };
  return a !== b && Math.abs(lum(a) - lum(b)) > 20;
}

export const CHANGE_TEXT: Record<ChangeKind, string> = {
  color: "changed colour",
  remove: "disappeared",
  size: "grew",
  flip: "turned around",
};

export function itemName(it: Item): string {
  return it.kind === "box" ? "a box" : `the ${it.kind}`;
}

/** Bounding box in SVG units (covers both the before and after states). */
export function bbox(a: Item, b: Item = a): { x: number; y: number; w: number; h: number } {
  const s = Math.max(a.scale, b.scale);
  const w = a.w * s;
  const h = a.h * s;
  const cx = a.x + a.w / 2;
  return { x: cx - w / 2, y: a.base - h, w, h };
}

const f = (n: number) => n.toFixed(2);

/** SVG markup for one item, drawn with its bottom-centre on the shelf. */
export function drawItem(it: Item): string {
  if (it.hidden) return "";
  const { w, h, color: c, accent: a } = it;
  const x = 0; // local coordinates: (0,0) = bottom-left, y up is negative
  let s = "";
  switch (it.kind) {
    case "book":
      s = `<rect x="${x}" y="${f(-h)}" width="${f(w)}" height="${f(h)}" rx="0.3" fill="${c}"/>
<rect x="${x}" y="${f(-h * 0.8)}" width="${f(w)}" height="${f(h * 0.08)}" fill="${a}" opacity="0.8"/>`;
      break;
    case "mug":
      s = `<path d="M${f(w * 0.8)} ${f(-h * 0.75)} h${f(w * 0.2)} a${f(w * 0.12)} ${f(h * 0.22)} 0 0 1 0 ${f(h * 0.44)} h${f(-w * 0.2)}" fill="none" stroke="${c}" stroke-width="1.1"/>
<rect x="0" y="${f(-h)}" width="${f(w * 0.8)}" height="${f(h)}" rx="1" fill="${c}"/>
<rect x="${f(w * 0.15)}" y="${f(-h * 0.6)}" width="${f(w * 0.5)}" height="${f(h * 0.15)}" fill="${a}" opacity="0.7"/>`;
      break;
    case "jar":
      s = `<rect x="0" y="${f(-h * 0.85)}" width="${f(w)}" height="${f(h * 0.85)}" rx="1.2" fill="${c}" opacity="0.85"/>
<rect x="${f(w * 0.1)}" y="${f(-h)}" width="${f(w * 0.8)}" height="${f(h * 0.18)}" rx="0.4" fill="${a}"/>`;
      break;
    case "plant": {
      const pot = h * 0.4;
      s = `<path d="M${f(w * 0.15)} ${f(-pot)} L${f(w * 0.85)} ${f(-pot)} L${f(w * 0.75)} 0 L${f(w * 0.25)} 0 Z" fill="${c}"/>
<ellipse cx="${f(w * 0.3)}" cy="${f(-pot - h * 0.25)}" rx="${f(w * 0.2)}" ry="${f(h * 0.2)}" fill="#3ba55d" transform="rotate(-25 ${f(w * 0.3)} ${f(-pot - h * 0.25)})"/>
<ellipse cx="${f(w * 0.68)}" cy="${f(-pot - h * 0.3)}" rx="${f(w * 0.18)}" ry="${f(h * 0.24)}" fill="#2e8b4a" transform="rotate(20 ${f(w * 0.68)} ${f(-pot - h * 0.3)})"/>
<ellipse cx="${f(w * 0.5)}" cy="${f(-pot - h * 0.42)}" rx="${f(w * 0.12)}" ry="${f(h * 0.18)}" fill="#55c271"/>`;
      break;
    }
    case "bottle":
      s = `<rect x="0" y="${f(-h * 0.7)}" width="${f(w)}" height="${f(h * 0.7)}" rx="0.8" fill="${c}"/>
<rect x="${f(w * 0.32)}" y="${f(-h)}" width="${f(w * 0.36)}" height="${f(h * 0.32)}" fill="${c}"/>
<rect x="0" y="${f(-h * 0.45)}" width="${f(w)}" height="${f(h * 0.18)}" fill="${a}"/>`;
      break;
    case "ball":
      s = `<circle cx="${f(w / 2)}" cy="${f(-h / 2)}" r="${f(w / 2)}" fill="${c}"/>
<path d="M${f(w * 0.08)} ${f(-h * 0.35)} Q${f(w / 2)} ${f(-h * 0.75)} ${f(w * 0.92)} ${f(-h * 0.35)}" fill="none" stroke="${a}" stroke-width="0.6"/>`;
      break;
    case "box":
      s = `<rect x="0" y="${f(-h)}" width="${f(w)}" height="${f(h)}" fill="${c}"/>
<rect x="${f(w * 0.42)}" y="${f(-h)}" width="${f(w * 0.16)}" height="${f(h)}" fill="${a}" opacity="0.85"/>`;
      break;
    case "clock":
      s = `<circle cx="${f(w / 2)}" cy="${f(-h / 2)}" r="${f(w / 2)}" fill="${c}"/>
<circle cx="${f(w / 2)}" cy="${f(-h / 2)}" r="${f(w * 0.38)}" fill="#fbfaf7"/>
<path d="M${f(w / 2)} ${f(-h / 2)} V${f(-h * 0.8)} M${f(w / 2)} ${f(-h / 2)} L${f(w * 0.72)} ${f(-h * 0.42)}" stroke="#1d2129" stroke-width="0.6" stroke-linecap="round"/>`;
      break;
    case "frame":
      s = `<rect x="0" y="${f(-h)}" width="${f(w)}" height="${f(h)}" fill="${c}"/>
<rect x="${f(w * 0.12)}" y="${f(-h * 0.9)}" width="${f(w * 0.76)}" height="${f(h * 0.8)}" fill="#cfe7f0"/>
<path d="M${f(w * 0.12)} ${f(-h * 0.1)} L${f(w * 0.4)} ${f(-h * 0.55)} L${f(w * 0.6)} ${f(-h * 0.3)} L${f(w * 0.88)} ${f(-h * 0.1)} Z" fill="#3ba55d"/>
<circle cx="${f(w * 0.7)}" cy="${f(-h * 0.7)}" r="${f(w * 0.08)}" fill="#f2c14e"/>`;
      break;
    case "candle":
      s = `<rect x="0" y="${f(-h)}" width="${f(w)}" height="${f(h)}" fill="${c}"/>
<ellipse cx="${f(w / 2)}" cy="${f(-h - 1.4)}" rx="0.7" ry="1.3" fill="#ff9f1c"/>`;
      break;
  }
  // Scale about the bottom centre, mirror for "flip".
  const cx = it.x + w / 2;
  const sx = (it.flip ? -1 : 1) * it.scale;
  return `<g transform="translate(${f(cx)} ${f(it.base)}) scale(${f(sx)} ${f(it.scale)}) translate(${f(-w / 2)} 0)">${s}</g>`;
}

export function drawShelf(items: Item[]): string {
  const boards = SHELVES.map(
    (y) => `<rect x="2" y="${y}" width="96" height="2.4" rx="0.6" fill="#8a5a36"/><rect x="2" y="${y + 2.4}" width="96" height="1" fill="#5f3c22" opacity="0.6"/>`,
  ).join("");
  const things = items.map((it, i) => `<g data-i="${i}">${drawItem(it)}</g>`).join("");
  return `<rect width="${VIEW_W}" height="${VIEW_H}" fill="#efe6d8"/>${boards}${things}`;
}

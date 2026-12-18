import { fitBetweenBars } from "../../core/app/board";
import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import { LevelUI } from "../../core/app/LevelUI";
import { sfx } from "../../core/app/sound";
import { BLINK_THEORY } from "./theory";
import {
  bbox,
  CHANGE_TEXT,
  drawItem,
  drawShelf,
  itemName,
  makeChange,
  makeShelf,
  VIEW_H,
  VIEW_W,
  type Change,
  type Item,
} from "./shelf";

export const blink: Level = {
  id: "blink",
  title: "Blink and you'll miss it",
  blurb: "Something on the shelves changes while you blink. Can you find it?",
  usesPose: false,
  theory: { title: "Change blindness", html: BLINK_THEORY, doc: "change-blindness.md" },
  create: (ctx) => new Blink(ctx),
};

type Mode = "blink" | "flicker";
type Phase = "choose" | "look" | "search" | "found" | "showing";

const ROUNDS = 5;
/** Rensink, O'Regan & Clark (1997): 240 ms image, 80 ms blank. */
const FLICKER_ON = 0.24;
const FLICKER_OFF = 0.08;
/** Look at the new scene this long before a blink may change it. */
const ARM_AFTER = 2.5;

interface Result {
  found: boolean;
  seconds: number;
  misses: number;
  text: string;
}

class Blink implements LevelInstance {
  private box = document.createElement("div");
  private status = document.createElement("div");
  private svg!: SVGSVGElement;
  private items: Item[] = [];
  private change: Change | null = null;
  private changed = false; // which state is showing: before (false) or after (true)
  private blank = false;
  private mode: Mode | null = null;
  private phase: Phase = "choose";
  private round = 0;
  private t = 0; // seconds since the phase started
  private misses = 0;
  private results: Result[] = [];
  private offBlink: (() => void) | null = null;
  private unfit: () => void = () => {};

  constructor(private ctx: LevelContext) {
    this.box.className = "board";
    this.status.className = "status-pill";
    ctx.overlay.append(this.box, this.status);
    this.unfit = fitBetweenBars(this.box, this.status);
    this.newScene();
    this.choose();
  }

  // ---------- flow ----------

  private choose() {
    this.phase = "choose";
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint(
      "<b>Blink</b> uses the front camera to change one thing on the shelves while your eyes are closed. " +
        "<b>Flicker</b> hides the change behind a quick grey flash instead, no camera needed.",
    );
    ui.button("Blink (camera)", () => void this.startBlink(), { primary: true });
    ui.button("Flicker", () => this.start("flicker"));
  }

  private async startBlink() {
    const hub = this.ctx.stage.hub;
    this.ctx.ui.setHint("Starting the camera…");
    try {
      await hub.use("face"); // inside the tap: iOS asks for camera permission here
    } catch (e) {
      this.ctx.ui.setHint(`${(e as Error).message} Playing <b>Flicker</b> instead.`, "warn");
      setTimeout(() => this.start("flicker"), 2500);
      return;
    }
    this.offBlink = hub.face.onBlink((closed) => closed && this.onBlink());
    this.start("blink");
  }

  private start(mode: Mode) {
    this.mode = mode;
    this.round = 0;
    this.results = [];
    this.nextRound(false);
  }

  private nextRound(fresh = true) {
    if (fresh) this.newScene();
    this.round++;
    this.misses = 0;
    this.t = 0;
    const ui = this.ctx.ui;
    ui.clearControls();
    const tag = `<b>${this.round}/${ROUNDS}.</b> `;
    if (this.mode === "blink") {
      this.phase = "look";
      ui.setHint(`${tag}Study the shelves. Keep looking, and blink normally.`);
      ui.button("Flicker instead", () => {
        this.stopBlink();
        this.start("flicker");
      });
    } else {
      this.change = makeChange(this.items, Math.random);
      this.phase = "search";
      ui.setHint(`${tag}The picture flickers between two versions. Find what changes and tap it.`);
      ui.button("Show me", () => this.showMe(), { primary: false });
    }
  }

  /** Blink mode: the eyes just closed. */
  private onBlink() {
    if (this.phase !== "look" || this.t < ARM_AFTER) return;
    this.change = makeChange(this.items, Math.random);
    this.setChanged(true);
    this.phase = "search";
    this.t = 0;
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint(`<b>${this.round}/${ROUNDS}.</b> Something changed while you blinked. Tap it.`);
    ui.button("Show me", () => this.showMe());
  }

  private tap(e: PointerEvent) {
    if (this.phase !== "search" || !this.change) return;
    const p = this.toSvg(e);
    const c = this.change;
    const b = bbox(c.before, c.after);
    const pad = 2.5;
    if (p.x > b.x - pad && p.x < b.x + b.w + pad && p.y > b.y - pad && p.y < b.y + b.h + pad) this.found();
    else {
      this.misses++;
      sfx.tick();
      this.mark(p.x, p.y);
    }
  }

  private found() {
    const c = this.change!;
    this.phase = "found";
    this.setBlank(false);
    this.setChanged(true);
    this.highlight();
    sfx.lock();
    const sec = this.t;
    const what = `${cap(itemName(c.before))} ${CHANGE_TEXT[c.kind]}.`;
    const cycles = Math.max(1, Math.floor(sec / (2 * (FLICKER_ON + FLICKER_OFF))));
    const extra = this.mode === "flicker" ? ` That took ${cycles} flicker cycle${cycles === 1 ? "" : "s"}.` : "";
    this.results.push({ found: true, seconds: sec, misses: this.misses, text: what });
    this.afterRound(`Found it in <b>${sec.toFixed(1)} s</b>. ${what}${extra}`, "good");
  }

  /** Swap the two versions slowly with no blank: now the change pops out. */
  private showMe() {
    const c = this.change;
    if (!c) return;
    this.phase = "showing";
    this.results.push({ found: false, seconds: this.t, misses: this.misses, text: `${cap(itemName(c.before))} ${CHANGE_TEXT[c.kind]}.` });
    this.afterRound(
      `Watch: without the ${this.mode === "blink" ? "blink" : "grey flash"} the change jumps out at once. ${cap(itemName(c.before))} ${CHANGE_TEXT[c.kind]}.`,
      "neutral",
    );
    this.t = 0;
    this.setBlank(false);
    setTimeout(() => this.highlight(), 1400);
  }

  private afterRound(hint: string, tone: "good" | "neutral") {
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint(hint, tone);
    const last = this.round >= ROUNDS;
    ui.button(last ? "See my results" : "Next shelf", () => (last ? this.summary() : this.nextRound()), { primary: true });
    if (this.mode === "blink") ui.button("How?", () => this.ctx.ui.showTheory());
  }

  private summary() {
    this.phase = "found";
    const rows = this.results
      .map((r, i) => `<p><b>Shelf ${i + 1}:</b> ${r.found ? `found in ${r.seconds.toFixed(1)} s` : "not found"}${r.misses ? ` (${r.misses} wrong taps)` : ""}. ${r.text}</p>`)
      .join("");
    const found = this.results.filter((r) => r.found);
    const avg = found.length ? found.reduce((a, r) => a + r.seconds, 0) / found.length : 0;
    const head = `<p><b>You found ${found.length} of ${this.results.length}</b>${found.length ? `, in ${avg.toFixed(1)} s on average` : ""}.</p>`;
    this.ctx.ui.explain("Your change blindness", head + rows + BLINK_THEORY, "change-blindness.md");
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint("Done. Play again, or switch mode.");
    ui.button("Play again", () => (this.mode ? this.start(this.mode) : this.choose()), { primary: true });
    ui.button("Switch mode", () => {
      this.stopBlink();
      this.newScene();
      this.choose();
    });
  }

  // ---------- drawing ----------

  private newScene() {
    this.items = makeShelf(Math.floor(Math.random() * 1e9));
    this.change = null;
    this.changed = false;
    this.blank = false;
    this.box.innerHTML = `<svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Shelves full of objects">${drawShelf(this.items)}<g class="marks"></g><rect class="blank" width="${VIEW_W}" height="${VIEW_H}" fill="#8a8a8a" visibility="hidden"/></svg>`;
    this.svg = this.box.querySelector("svg")!;
    this.svg.addEventListener("pointerup", (e) => this.tap(e));
  }

  private setChanged(on: boolean) {
    const c = this.change;
    if (!c || on === this.changed) return;
    this.changed = on;
    const g = this.svg.querySelector(`g[data-i="${c.index}"]`);
    if (g) g.innerHTML = drawItem(on ? c.after : c.before);
  }

  private setBlank(on: boolean) {
    if (on === this.blank) return;
    this.blank = on;
    this.svg.querySelector(".blank")?.setAttribute("visibility", on ? "visible" : "hidden");
  }

  private highlight() {
    const c = this.change;
    if (!c) return;
    const b = bbox(c.before, c.after);
    const r = Math.max(b.w, b.h) / 2 + 3;
    this.svg.querySelector(".marks")!.innerHTML =
      `<circle cx="${b.x + b.w / 2}" cy="${b.y + b.h / 2}" r="${r}" fill="none" stroke="#e0a100" stroke-width="1.2" class="ring"/>`;
  }

  private mark(x: number, y: number) {
    const m = this.svg.querySelector(".marks")!;
    const el = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    Object.entries({ cx: x, cy: y, r: 1.6, fill: "#e4572e", class: "miss" }).forEach(([k, v]) => el.setAttribute(k, String(v)));
    m.append(el);
    setTimeout(() => el.remove(), 700);
  }

  private toSvg(e: PointerEvent): { x: number; y: number } {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM()!.inverse());
    return { x: pt.x, y: pt.y };
  }


  // ---------- per frame ----------

  update(dt: number): void {
    this.t += dt;
    if (this.mode === "flicker" && this.phase === "search") {
      const cyc = 2 * (FLICKER_ON + FLICKER_OFF);
      const p = this.t % cyc;
      this.setBlank((p > FLICKER_ON && p < FLICKER_ON + FLICKER_OFF) || p > 2 * FLICKER_ON + FLICKER_OFF);
      this.setChanged(p >= FLICKER_ON + FLICKER_OFF);
    } else if (this.phase === "showing") {
      this.setChanged(Math.floor(this.t / 0.7) % 2 === 1);
    }
    // Live blink readout, so you can see the camera is following your eyes.
    const face = this.ctx.stage.hub.face;
    const live = this.mode === "blink" && face.status === "tracking";
    this.status.hidden = !live;
    if (live) {
      const armed = this.phase === "look" && this.t >= ARM_AFTER;
      this.status.innerHTML = `${face.blinking ? "Eyes closed" : "Eyes open"} ${LevelUI.meter(face.eyesClosed)} · ${face.blinks} blinks${armed ? " · <b>ready</b>" : ""}`;
    }
  }

  private stopBlink() {
    this.offBlink?.();
    this.offBlink = null;
  }

  dispose(): void {
    this.stopBlink();
    this.unfit();
    this.box.remove();
    this.status.remove();
  }
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

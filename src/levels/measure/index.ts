import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import { sfx } from "../../core/app/sound";
import { MEASURE_THEORY } from "./theory";
import { TRIALS, type Trial } from "./trials";

export const measure: Level = {
  id: "measure",
  title: "Measure your eyes",
  blurb: "Adjust three classic illusions until they look right. Then see how far off you were.",
  usesPose: false,
  theory: { title: "Measure your eyes", html: MEASURE_THEORY, doc: "measure-your-eyes.md" },
  create: (ctx) => new Measure(ctx),
};

interface Result {
  trial: Trial;
  value: number;
  text: string;
}

class Measure implements LevelInstance {
  private box = document.createElement("div");
  private index = 0;
  private value = 0;
  private results: Result[] = [];
  private onResize = () => this.layout();

  constructor(private ctx: LevelContext) {
    this.box.className = "measure";
    ctx.overlay.append(this.box);
    addEventListener("resize", this.onResize);
    this.begin(0);
  }

  private get trial(): Trial {
    return TRIALS[this.index];
  }

  private begin(i: number) {
    this.index = i;
    const t = this.trial;
    this.value = t.start();
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint(`<b>${i + 1}/${TRIALS.length} · ${t.title}.</b> ${t.ask}`);
    const less = ui.button("−", () => this.nudge(-1));
    const slider = ui.slider("Adjust", t.min, t.max, this.value, (v) => this.set(v));
    const more = ui.button("+", () => this.nudge(1));
    less.className = more.className = "small";
    less.setAttribute("aria-label", "Decrease");
    more.setAttribute("aria-label", "Increase");
    ui.button("Looks right", () => this.reveal(), { primary: true });
    this.slider = slider;
    this.draw(false);
  }

  private slider: HTMLInputElement | null = null;

  private set(v: number) {
    this.value = Math.min(Math.max(v, this.trial.min), this.trial.max);
    this.draw(false);
  }

  private nudge(dir: number) {
    this.set(this.value + dir * this.trial.step);
    if (this.slider) this.slider.value = String(this.value);
    sfx.tick();
  }

  private draw(revealed: boolean) {
    const t = this.trial;
    this.box.innerHTML = `<svg viewBox="0 0 100 ${t.height}" preserveAspectRatio="xMidYMid meet" class="${revealed ? "revealed" : ""}" role="img" aria-label="${t.title} illusion">${t.svg(this.value)}</svg>`;
    this.layout();
  }

  /** Fit the drawing between the top bar and the controls. */
  private layout() {
    const top = document.getElementById("top")?.getBoundingClientRect().bottom ?? 0;
    const bottom = document.getElementById("bottom")?.getBoundingClientRect().top ?? innerHeight;
    Object.assign(this.box.style, { top: `${top + 8}px`, height: `${Math.max(bottom - top - 16, 100)}px` });
  }

  private reveal() {
    const t = this.trial;
    const r = t.result(this.value);
    this.results.push({ trial: t, value: r.value, text: r.text });
    sfx.done();
    // Fade the context away: the bare lines show your real setting.
    this.draw(false);
    requestAnimationFrame(() => this.box.querySelector("svg")?.classList.add("revealed"));
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint(`${r.text} ${t.typical}<br><span class="why">${t.why}</span>`, "good");
    const last = this.index === TRIALS.length - 1;
    ui.button(last ? "See my results" : "Next illusion", () => (last ? this.summary() : this.begin(this.index + 1)), { primary: true });
    setTimeout(() => this.layout(), 0);
  }

  private summary() {
    const rows = this.results
      .map((r) => `<p><b>${r.trial.title}:</b> ${r.text} <i>${r.trial.typical}</i></p>`)
      .join("");
    this.ctx.ui.explain("Your illusion profile", `${rows}${MEASURE_THEORY}`, "measure-your-eyes.md");
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint("Done. Try again: knowing the answer usually doesn't make the illusions go away.");
    ui.button("Try again", () => {
      this.results = [];
      this.begin(0);
    }, { primary: true });
  }

  update(): void {}

  resize(): void {
    this.layout();
  }

  dispose(): void {
    removeEventListener("resize", this.onResize);
    this.box.remove();
  }
}

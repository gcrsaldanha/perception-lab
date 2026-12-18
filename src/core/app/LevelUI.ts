import { theoryUrl } from "../../config";
import type { Theory } from "./Level";

/** Small DOM helpers a level uses to add its controls to the bottom sheet. */
export class LevelUI {
  /** The current level's theory, shown by showTheory() and the top bar's "?" button. */
  theory: Theory | null = null;

  constructor(
    private controls: HTMLElement,
    private hint: HTMLElement,
    private sheet: HTMLElement,
  ) {}

  button(label: string, onClick: () => void, opts: { primary?: boolean } = {}): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = label;
    if (opts.primary) b.className = "primary";
    b.addEventListener("click", onClick);
    this.controls.append(b);
    return b;
  }

  slider(label: string, min: number, max: number, value: number, onInput: (v: number) => void): HTMLInputElement {
    const wrap = document.createElement("label");
    wrap.className = "slider";
    const span = document.createElement("span");
    span.textContent = label;
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = "any";
    input.value = String(value);
    input.id = `s-${label.toLowerCase().replace(/\W+/g, "-")}`;
    input.addEventListener("input", () => onInput(Number(input.value)));
    wrap.append(span, input);
    this.controls.append(wrap);
    return input;
  }

  setHint(html: string, tone: "neutral" | "good" | "warn" = "neutral"): void {
    if (this.hint.innerHTML !== html) this.hint.innerHTML = html;
    this.hint.dataset.tone = tone;
  }

  /** "What just happened" sheet. Content is trusted, authored HTML. With `doc`, links the in-depth page. */
  explain(title: string, html: string, doc?: string): void {
    const el = this.sheet;
    el.querySelector("h2")!.textContent = title;
    const more = doc
      ? `<p class="more"><a href="${theoryUrl(doc)}" target="_blank" rel="noopener">Read the full theory, with diagrams →</a></p>`
      : "";
    el.querySelector(".body")!.innerHTML = html + more;
    el.hidden = false;
  }

  /** Show the level's theory sheet (short explanation + link to the in-depth page). */
  showTheory(prefix = ""): void {
    if (this.theory) this.explain(this.theory.title, prefix + this.theory.html, this.theory.doc);
  }

  /** Remove the level's buttons and sliders (for multi-step levels that rebuild their controls). */
  clearControls(): void {
    this.controls.replaceChildren();
  }

  /** A 0..1 progress meter, as HTML to put inside a hint. */
  static meter(v: number): string {
    const pct = Math.round(Math.min(Math.max(v, 0), 1) * 100);
    return `<span class="meter" aria-label="${pct}%"><i style="width:${pct}%"></i></span>`;
  }

  clear(): void {
    this.controls.replaceChildren();
    this.hint.textContent = "";
    this.sheet.hidden = true;
  }
}

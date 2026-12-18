/** Small DOM helpers a level uses to add its controls to the bottom sheet. */
export class LevelUI {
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

  /** "What just happened" sheet. Content is trusted, authored HTML. */
  explain(title: string, html: string): void {
    const el = this.sheet;
    el.querySelector("h2")!.textContent = title;
    el.querySelector(".body")!.innerHTML = html;
    el.hidden = false;
  }

  clear(): void {
    this.controls.replaceChildren();
    this.hint.textContent = "";
    this.sheet.hidden = true;
  }
}

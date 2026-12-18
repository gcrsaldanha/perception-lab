import { fitBetweenBars } from "../../core/app/board";
import type { Level, LevelContext, LevelInstance } from "../../core/app/Level";
import { LevelUI } from "../../core/app/LevelUI";
import { audioContext, sfx } from "../../core/app/sound";
import { CLAP_THEORY } from "./theory";
import { asynchronies, describe, intervals, ONSET_WORKLET, roundTrip, stats, type Onset } from "./timing";

export const clap: Level = {
  id: "clap",
  title: "Clap on the beat",
  blurb: "Clap along to a beat. The microphone measures how early you are.",
  usesPose: false,
  theory: { title: "Why you clap early", html: CLAP_THEORY, doc: "clap-on-the-beat.md" },
  create: (ctx) => new Clap(ctx),
};

type Input = "mic" | "tap";
type Phase = "intro" | "calibrating" | "sync" | "sync-done" | "keep" | "done";

const IOI = 0.6; // 100 beats per minute
const COUNT_IN = 4;
const SYNC_BEATS = 16;
const KEEP_HEARD = 8;
const KEEP_SILENT = 12;
const STRIP_MS = 250; // the timing strip spans -250..+250 ms

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

class Clap implements LevelInstance {
  private box = document.createElement("div");
  private status = document.createElement("div");
  private svg!: SVGSVGElement;
  private ac: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private input: Input = "mic";
  private phase: Phase = "intro";
  private onsets: Onset[] = [];
  private level = 0;
  private delay = 0; // round-trip audio delay (mic mode)
  private delayMeasured = false;
  private leak = 0; // loudest metronome click the mic picked up during the count-in
  private beats: number[] = []; // scheduled beat times (audio clock), counted beats only
  private countIn: number[] = [];
  private heardUntil = Infinity; // keep-the-beat: last audible beat
  private endAt = 0;
  private claps: number[] = []; // corrected clap times in this phase
  private flashUntil = 0;
  private syncResult: { mean: number; sd: number; n: number } | null = null;
  private keepResult: { interval: number; sd: number; n: number; drift: number } | null = null;
  private unfit: () => void = () => {};
  private onTap = (e: PointerEvent) => this.tap(e);

  constructor(private ctx: LevelContext) {
    this.box.className = "board";
    this.status.className = "status-pill";
    this.status.hidden = true;
    ctx.overlay.append(this.box, this.status);
    this.unfit = fitBetweenBars(this.box, this.status);
    this.draw();
    this.intro();
  }

  // ---------- flow ----------

  private intro() {
    this.phase = "intro";
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint(
      "Clap along to a beat. The <b>microphone</b> hears each clap and measures how early or late it is, to the millisecond. " +
        "Use the phone's speaker, not headphones, turn the volume up, and put the phone down in front of you.",
    );
    ui.button("Start", () => void this.startMic(), { primary: true });
    ui.button("Tap instead", () => void this.startTap());
  }

  private async startMic() {
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint("Starting the microphone…");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser has no microphone access (it needs HTTPS).");
      this.ac = audioContext();
      if (!this.ac) throw new Error("This browser can't play sound.");
      // Raw sound: echo cancellation would delete the metronome and smear the claps.
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      await this.ac.resume();
      const url = URL.createObjectURL(new Blob([ONSET_WORKLET], { type: "application/javascript" }));
      await this.ac.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const src = this.ac.createMediaStreamSource(this.stream);
      // Keep only the high frequencies: a clap is full of them, the metronome's soft tone isn't.
      const hp1 = new BiquadFilterNode(this.ac, { type: "highpass", frequency: 2000, Q: 0.7 });
      const hp2 = new BiquadFilterNode(this.ac, { type: "highpass", frequency: 2000, Q: 0.7 });
      this.node = new AudioWorkletNode(this.ac, "onset");
      this.node.port.onmessage = (e) => this.onMessage(e.data);
      const mute = new GainNode(this.ac, { gain: 0 });
      src.connect(hp1).connect(hp2).connect(this.node).connect(mute).connect(this.ac.destination);
    } catch (e) {
      const name = (e as DOMException).name;
      const msg =
        name === "NotAllowedError"
          ? "Microphone access was denied. On iPhone: the aA menu > Website Settings > Microphone."
          : (e as Error).message;
      ui.setHint(`${msg} You can tap instead.`, "warn");
      ui.button("Tap instead", () => void this.startTap(), { primary: true });
      ui.button("Try again", () => void this.startMic());
      return;
    }
    this.input = "mic";
    this.status.hidden = false;
    void this.calibrate();
  }

  private async startTap() {
    this.ac = audioContext();
    if (!this.ac) return this.ctx.ui.setHint("This browser can't play sound.", "warn");
    // Taps don't use the mic, so let the beat play even with the silent switch on.
    const nav = navigator as AudioSessionNav;
    if (nav.audioSession) nav.audioSession.type = "playback";
    await this.ac.resume();
    this.input = "tap";
    this.svg.addEventListener("pointerdown", this.onTap);
    this.sync();
  }

  /** Play clicks and listen to them: the delay between playing and hearing is the phone's own lag. */
  private async calibrate() {
    const ac = this.ac!;
    this.phase = "calibrating";
    const ui = this.ctx.ui;
    ui.clearControls();
    ui.setHint("Measuring your phone's own audio delay. Stay quiet for 3 seconds…");
    this.onsets = [];
    const t0 = ac.currentTime + 0.5;
    const clicks = [0, 1, 2, 3, 4, 5].map((i) => t0 + i * 0.45);
    clicks.forEach((t) => this.noiseClick(t));
    await wait((clicks[clicks.length - 1] - ac.currentTime + 0.5) * 1000);
    if (this.phase !== "calibrating") return;
    const d = roundTrip(clicks, this.onsets);
    if (d === null) {
      ui.setHint(
        "The microphone didn't hear the test clicks clearly. Turn the volume up, take off headphones, make sure the silent switch is off, and try again.",
        "warn",
      );
      ui.button("Try again", () => void this.calibrate(), { primary: true });
      ui.button("Skip (less accurate)", () => {
        this.delay = 0.08; // a typical phone round trip
        this.delayMeasured = false;
        this.sync();
      });
      return;
    }
    this.delay = d;
    this.delayMeasured = true;
    this.sync();
  }

  /** Part 1: clap along with the beat. */
  private sync() {
    this.phase = "sync";
    this.ctx.ui.clearControls();
    const how = this.input === "mic" ? "clap" : "tap the circle";
    this.ctx.ui.setHint(`Listen to 4 clicks, then <b>${how}</b> along with the beat. Closing your eyes helps.`);
    this.schedule(SYNC_BEATS, SYNC_BEATS);
  }

  private finishSync() {
    this.phase = "sync-done";
    const a = asynchronies(this.claps, this.beats, IOI);
    const s = stats(a);
    this.syncResult = s;
    const ui = this.ctx.ui;
    ui.clearControls();
    if (s.n < 5) {
      const heard = this.claps.length;
      const what = this.input === "mic" ? "claps" : "taps";
      ui.setHint(
        heard >= 5
          ? `${heard} ${what} came in, but most weren't near a beat. Try to land exactly on each click.`
          : `Only ${heard} ${what} came in. ${this.input === "mic" ? "Clap louder or closer to the phone, and " : ""}keep going until the beat stops.`,
        "warn",
      );
      ui.button("Try again", () => this.sync(), { primary: true });
      return;
    }
    sfx.done();
    ui.setHint(
      `On average you were <b>${describe(s.mean)}</b> (spread ±${Math.round(s.sd * 1000)} ms, ${s.n} ${this.input === "mic" ? "claps" : "taps"}). ` +
        (s.mean < -0.005 ? "Like most people, you anticipate the beat." : "Closer than most people: they're 20–60 ms early."),
      "good",
    );
    ui.button("Next: keep the beat", () => this.keep(), { primary: true });
    ui.button("Again", () => this.sync());
  }

  /** Part 2: the beat stops; keep going on your own. */
  private keep() {
    this.phase = "keep";
    this.ctx.ui.clearControls();
    this.ctx.ui.setHint(`Clap along again. After a while the beat will <b>stop</b>: keep ${this.input === "mic" ? "clapping" : "tapping"} at the same speed until the circle turns grey.`);
    this.schedule(KEEP_HEARD + KEEP_SILENT, KEEP_HEARD);
  }

  private finishKeep() {
    this.phase = "done";
    const silent = this.claps.filter((c) => c > this.heardUntil + IOI / 2);
    const iv = intervals(silent, IOI);
    const s = stats(iv);
    const ui = this.ctx.ui;
    ui.clearControls();
    if (s.n < 4) {
      ui.setHint("Not enough claps after the beat stopped. Keep going until the circle turns grey.", "warn");
      ui.button("Try again", () => this.keep(), { primary: true });
      return;
    }
    sfx.done();
    const drift = s.mean / IOI - 1;
    this.keepResult = { interval: s.mean, sd: s.sd, n: s.n, drift };
    const speed = Math.abs(drift) < 0.02 ? "kept almost exactly the same speed" : drift < 0 ? `sped up by ${Math.round(-drift * 100)}%` : `slowed down by ${Math.round(drift * 100)}%`;
    ui.setHint(
      `On your own, your gaps averaged <b>${Math.round(s.mean * 1000)} ms</b> (the beat was ${IOI * 1000} ms): you ${speed}. They varied by ±${Math.round(s.sd * 1000)} ms.`,
      "good",
    );
    ui.button("My results", () => this.summary(), { primary: true });
    ui.button("Again", () => this.keep());
  }

  private summary() {
    const s = this.syncResult;
    const k = this.keepResult;
    const rows =
      (s ? `<p><b>With the beat:</b> ${describe(s.mean)} on average, spread ±${Math.round(s.sd * 1000)} ms.</p>` : "") +
      (k ? `<p><b>On your own:</b> gaps of ${Math.round(k.interval * 1000)} ms instead of ${IOI * 1000} ms, varying by ±${Math.round(k.sd * 1000)} ms.</p>` : "") +
      (this.input === "mic"
        ? `<p><i>Your phone's own audio delay was ${this.delayMeasured ? `measured at ${Math.round(this.delay * 1000)} ms` : "not measured (assumed 80 ms)"} and subtracted.</i></p>`
        : `<p><i>Measured with taps: touch screens add a delay of their own, so you were probably a little earlier than this.</i></p>`);
    this.ctx.ui.explain("Your timing", rows + CLAP_THEORY, "clap-on-the-beat.md");
  }

  // ---------- audio ----------

  /** Schedule a count-in, then `n` counted beats of which the first `heard` are audible. */
  private schedule(n: number, heard: number) {
    const ac = this.ac!;
    this.claps = [];
    this.leak = 0;
    const t0 = ac.currentTime + 0.8;
    this.countIn = Array.from({ length: COUNT_IN }, (_, i) => t0 + i * IOI);
    this.beats = Array.from({ length: n }, (_, i) => t0 + (COUNT_IN + i) * IOI);
    this.countIn.forEach((t) => this.tone(t, 784));
    this.beats.slice(0, heard).forEach((t) => this.tone(t, 523));
    this.heardUntil = heard < n ? this.beats[heard - 1] : Infinity;
    this.endAt = this.beats[n - 1] + IOI * 0.8;
  }

  /** A soft, low "tock": almost nothing above 2 kHz, so the clap detector ignores it. */
  private tone(t: number, f: number) {
    const ac = this.ac!;
    const o = new OscillatorNode(ac, { type: "sine", frequency: f });
    const g = new GainNode(ac, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.6, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + 0.15);
  }

  /** A sharp broadband click for measuring the delay (it has to pass the high-pass filter). */
  private noiseClick(t: number) {
    const ac = this.ac!;
    const len = Math.floor(ac.sampleRate * 0.012);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = new AudioBufferSourceNode(ac, { buffer: buf });
    s.connect(new GainNode(ac, { gain: 0.9 })).connect(ac.destination);
    s.start(t);
  }

  private onMessage(m: { t?: number; peak?: number; level?: number }) {
    if (m.level !== undefined) {
      this.level = m.level;
      return;
    }
    if (m.t === undefined) return;
    const o = { t: m.t, peak: m.peak ?? 0 };
    this.onsets.push(o);
    if (this.phase === "sync" || this.phase === "keep") this.clapAt(o);
  }

  /** Mic onset during a run. The phone's delay is subtracted; metronome leakage is filtered out. */
  private clapAt(o: Onset) {
    const t = o.t - this.delay;
    const nearClick = [...this.countIn, ...this.beats.filter((b) => b <= this.heardUntil)].some((b) => Math.abs(t - b) < 0.04);
    const inCountIn = this.countIn.length && t < this.countIn[COUNT_IN - 1] + IOI / 2;
    if (inCountIn) {
      // Nobody should clap yet: anything near a click is the speaker leaking into the mic.
      if (nearClick) this.leak = Math.max(this.leak, o.peak);
      return;
    }
    if (nearClick && o.peak < this.leak * 2.5) return;
    this.registerClap(t);
  }

  private tap(e: PointerEvent) {
    if (this.phase !== "sync" && this.phase !== "keep") return;
    e.preventDefault();
    const ac = this.ac!;
    // Map the touch's timestamp onto the audio clock at the moment it's heard.
    const ts = ac.getOutputTimestamp?.();
    const t =
      ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0
        ? ts.contextTime + (e.timeStamp - ts.performanceTime) / 1000
        : ac.currentTime - (performance.now() - e.timeStamp) / 1000 - (ac.outputLatency || ac.baseLatency || 0);
    if (t < this.countIn[COUNT_IN - 1] + IOI / 2) return;
    this.registerClap(t);
  }

  private registerClap(t: number) {
    this.claps.push(t);
    this.flashUntil = performance.now() + 120;
    // Plot it against its nearest counted beat.
    if (this.phase === "sync" || t <= this.heardUntil + IOI / 2) {
      const a = asynchronies([t], this.beats, IOI);
      if (a.length) this.plot(a[0]);
    }
  }

  // ---------- drawing ----------

  private draw() {
    const marks = [-200, -100, 0, 100, 200]
      .map((ms) => {
        const x = sx(ms / 1000);
        return `<line x1="${x}" y1="${ms === 0 ? 92 : 97}" x2="${x}" y2="${ms === 0 ? 112 : 107}" stroke="${ms === 0 ? "#e0a100" : "#5a6070"}" stroke-width="${ms === 0 ? 0.8 : 0.4}"/>` +
          (ms ? `<text x="${x}" y="116" font-size="3" fill="#8a90a0" text-anchor="middle">${ms > 0 ? "+" : ""}${ms}</text>` : "");
      })
      .join("");
    this.box.innerHTML = `<svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Beat and timing strip">
<circle class="beat" cx="50" cy="44" r="26" fill="#1f2430" stroke="#3a4152" stroke-width="1"/>
<text class="count" x="50" y="48" font-size="10" fill="#e8e6e1" text-anchor="middle"></text>
<line x1="${sx(-STRIP_MS / 1000)}" y1="102" x2="${sx(STRIP_MS / 1000)}" y2="102" stroke="#3a4152" stroke-width="0.6"/>
${marks}
<text x="${sx(-0.2)}" y="90" font-size="3.4" fill="#8a90a0" text-anchor="middle">← early</text>
<text x="50" y="90" font-size="3.4" fill="#e0a100" text-anchor="middle">beat</text>
<text x="${sx(0.2)}" y="90" font-size="3.4" fill="#8a90a0" text-anchor="middle">late →</text>
<g class="dots"></g>
<text x="50" y="124" font-size="3" fill="#8a90a0" text-anchor="middle">milliseconds</text>
</svg>`;
    this.svg = this.box.querySelector("svg")!;
  }

  private plot(a: number) {
    const g = this.svg.querySelector(".dots")!;
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const x = sx(Math.max(-STRIP_MS, Math.min(STRIP_MS, a * 1000)) / 1000);
    const y = 102 + (Math.random() - 0.5) * 6;
    Object.entries({ cx: x, cy: y, r: 1.3, fill: "#4cc9f0", "fill-opacity": 0.85 }).forEach(([k, v]) => c.setAttribute(k, String(v)));
    g.append(c);
  }

  private clearDots() {
    this.svg.querySelector(".dots")!.replaceChildren();
  }


  // ---------- per frame ----------

  private lastPhase: Phase | null = null;

  update(): void {
    if (this.phase !== this.lastPhase) {
      if (this.phase === "sync" || this.phase === "keep") this.clearDots();
      this.lastPhase = this.phase;
    }
    const circle = this.svg.querySelector(".beat")!;
    const label = this.svg.querySelector(".count")!;
    let fill = "#1f2430";
    let text = "";
    const ac = this.ac;
    if (ac && (this.phase === "sync" || this.phase === "keep")) {
      // Audio clock time the listener is hearing now (roughly).
      const now = ac.currentTime - (this.input === "mic" ? this.delay / 2 : ac.outputLatency || 0);
      const i = this.countIn.findIndex((t) => now >= t && now < t + IOI);
      if (i >= 0) {
        text = String(i + 1);
        if (now - this.countIn[i] < 0.12) fill = "#e0a100";
      } else if (now >= this.beats[0] - 0.05) {
        text = now > this.heardUntil + IOI / 2 ? "keep going" : this.input === "mic" ? "clap" : "tap";
      }
      if (now > this.heardUntil + IOI / 2) fill = "#2a2e38";
      if (performance.now() < this.flashUntil) fill = "#4cc9f0";
      if (ac.currentTime > this.endAt) {
        if (this.phase === "sync") this.finishSync();
        else this.finishKeep();
      }
    } else if (this.phase === "calibrating") text = "…";
    else if (this.phase === "intro") text = "♪";
    circle.setAttribute("fill", fill);
    if (label.textContent !== text) label.textContent = text;
    label.setAttribute("font-size", text.length > 4 ? "6" : "10");
    if (!this.status.hidden) this.status.innerHTML = `Microphone ${LevelUI.meter(Math.min(1, this.level * 4))}`;
  }

  dispose(): void {
    this.unfit();
    this.svg.removeEventListener("pointerdown", this.onTap);
    this.node?.port.close();
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    const nav = navigator as AudioSessionNav;
    if (nav.audioSession && this.input === "tap") nav.audioSession.type = "auto";
    this.box.remove();
    this.status.remove();
    this.phase = "done";
  }
}

/** Timing strip: seconds -> SVG x. */
function sx(sec: number): number {
  return 50 + (sec * 1000 * 40) / STRIP_MS;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

import type { Level } from "./core/app/Level";
import { Stage } from "./core/app/Stage";
import { unlockAudio } from "./core/app/sound";
import type { PoseSourceKind } from "./core/pose/types";
import { amesRoom } from "./levels/ames-room";
import { blink } from "./levels/blink";
import { clap } from "./levels/clap";
import { hollowFace } from "./levels/hollow-face";
import { fishTank } from "./levels/fish-tank";
import { lineUp } from "./levels/line-up";
import { measure } from "./levels/measure";

/** Adding an illusion = write a Level and list it here. */
const LEVELS: Level[] = [amesRoom, hollowFace, lineUp, blink, clap, measure, fishTank];

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const stage = new Stage($("stage"), { controls: $("controls"), hint: $("hint"), sheet: $("sheet") }, $("overlay"));

// iOS only allows sound after a tap.
addEventListener("pointerdown", unlockAudio, { capture: true });

// ---- Home menu ----
$("levels").innerHTML = LEVELS.map(
  (l) => `<a class="card" href="#${l.id}"><strong>${l.title}</strong><span>${l.blurb}</span></a>`,
).join("");

// ---- Routing on the hash (#ames-room) ----
function route() {
  const id = location.hash.slice(1);
  const level = LEVELS.find((l) => l.id === id);
  const inLevel = !!level;
  $("home").hidden = inLevel;
  $("bottom").hidden = !inLevel;
  $("back").hidden = !inLevel;
  $("sources").hidden = !inLevel || level.usesPose === false;
  $("debugBtn").hidden = !inLevel || level.usesPose === false;
  $("theoryBtn").hidden = !inLevel;
  $("title").textContent = level ? level.title : "";
  if (level) stage.load(level);
  else stage.unload();
}
addEventListener("hashchange", route);
$("back").addEventListener("click", () => (location.hash = ""));

// ---- Pose source picker (Touch / Tilt / Camera) ----
const segButtons = [...$("sources").querySelectorAll<HTMLButtonElement>("button")];
function paintSources() {
  for (const b of segButtons) b.setAttribute("aria-pressed", String(b.dataset.src === stage.hub.active.kind));
}
stage.hub.onChange(paintSources);
for (const b of segButtons) {
  b.addEventListener("click", async () => {
    const kind = b.dataset.src as PoseSourceKind;
    b.classList.add("busy");
    try {
      await stage.hub.use(kind); // called inside the tap: required for iOS motion/camera permission
      if (kind === "face") {
        $("camPreview").replaceChildren(stage.hub.face.video);
        toast("Hold the phone at a comfortable distance. Tap the level's Peephole to recenter.", 3500, true);
      }
    } catch (e) {
      // Embedded previews (iframes) usually block sensors; say so instead of a cryptic failure.
      const framed = window.self !== window.top;
      toast((e as Error).message + (framed ? " Sensors are blocked in this embedded preview: open the full site." : ""));
    } finally {
      b.classList.remove("busy");
      paintSources();
    }
  });
}

// ---- Theory ("?") and explainer sheet ----
$("theoryBtn").addEventListener("click", () => stage.ui.showTheory());
$("sheetClose").addEventListener("click", () => ($("sheet").hidden = true));
$("sheet").addEventListener("click", (e) => {
  if (e.target === $("sheet")) $("sheet").hidden = true;
});

// ---- Toast ----
let toastTimer = 0;
function toast(msg: string, ms = 5000, neutral = false) {
  const t = $("toast");
  t.textContent = msg;
  t.style.background = neutral ? "#16232a" : "";
  t.style.color = neutral ? "#d5eef5" : "";
  t.style.borderColor = neutral ? "#2a4b57" : "";
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), ms);
}

// ---- Debug overlay (tap "i", or open with ?debug) ----
const debug = $("debug");
debug.hidden = !new URLSearchParams(location.search).has("debug");
$("debugBtn").addEventListener("click", () => {
  debug.hidden = !debug.hidden;
  $("debugBtn").textContent = debug.hidden ? "Show tracking details" : "Hide tracking details";
  $("sheet").hidden = true;
});
const cm = (v: number) => (v * 100).toFixed(1).padStart(6);
setInterval(() => {
  if (debug.hidden) return;
  const p = stage.hub.pose;
  const s = stage.screen;
  const face = stage.hub.face;
  $("debugText").textContent = [
    `source ${p.source}${p.source === "face" ? ` (${face.status})` : ""}`,
    `eye cm x${cm(p.eye[0])} y${cm(p.eye[1])} z${cm(p.eye[2])}`,
    `conf   ${p.confidence.toFixed(2)}`,
    `screen ${(s.widthM * 100).toFixed(1)} x ${(s.heightM * 100).toFixed(1)} cm${s.isPhone ? " (phone)" : ""}`,
    `fps    ${stage.fps.toFixed(0)}`,
  ].join("\n");
}, 100);

route();

// Expose for quick experiments in the console / automated checks.
Object.assign(window, { stage });

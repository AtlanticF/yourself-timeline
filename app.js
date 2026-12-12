import { score } from "./score.js";
import { Universe } from "./universe.js";
import { Expedition } from "./expedition.js";
import { t, table, initI18n, onLocaleChange } from "./i18n.js";

initI18n();

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const state = {
  mode: "intro",
  step: 0,
  age: 28,
  life: 82,
  sleep: 8,
  work: 8,
  chores: 2,
  screen: 3,
  selected: null,
  view: "orbit",
  paused: reducedMotion.matches,
  reclaimed: 0,
};
const icons = [
  `<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="3.5" ry="8"/><path d="M4 12h16"/>`,
  `<path d="M18.5 14.7A8 8 0 0 1 9.3 5.5a8 8 0 1 0 9.2 9.2Z"/><path d="M17 3v4m-2-2h4"/>`,
  `<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V5h6v3M4 13c5 3 11 3 16 0M10 14h4"/>`,
  `<path d="M12 3 14 10l7 2-7 2-2 7-2-7-7-2 7-2Z"/>`,
  `<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 6h4M11 18h2"/>`,
];
let chapters = table("chapters");
const fields = {
  age: { min: 1, max: 99, step: 1 },
  life: { min: 2, max: 100, step: 1 },
  sleep: { min: 0, max: 12, step: 0.5 },
  work: { min: 0, max: 16, step: 0.5 },
  chores: { min: 0, max: 10, step: 0.5 },
  screen: { min: 0, max: 12, step: 0.5 },
};
let categories = table("categories");
function renderJourneyCards() {
  $("journey-cards").innerHTML = chapters
    .map(
      (s, i) =>
        `<button class="journey-card" data-step="${i}" aria-label="${t("app.chapterAria", { n: i + 1, name: s.name })}"><div class="card-top"><span class="card-num">0${i + 1}</span><h3 class="card-title">${s.name}</h3><svg class="card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">${icons[i]}</svg></div><p class="card-sub">${s.sub}</p></button>`,
    )
    .join("");
}
renderJourneyCards();
function rangeMax(key) {
  if (key === "age") return state.life - 1;
  if (key === "life") return 100;
  return Math.min(
    fields[key].max,
    Math.max(
      0,
      24 -
        ["sleep", "work", "chores", "screen"]
          .filter((k) => k !== key)
          .reduce((t, k) => t + state[k], 0),
    ),
  );
}
function rangeMin(key) {
  return key === "life" ? state.age + 1 : fields[key].min;
}
function fmt(n) {
  return n.toLocaleString("en-US");
}
function updateRange(el) {
  const min = Number(el.min),
    max = Number(el.max);
  el.style.setProperty(
    "--fill",
    `${max === min ? 0 : ((el.value - min) / (max - min)) * 100}%`,
  );
}
function dailyFree() {
  return Math.max(
    0,
    24 - state.sleep - state.work - state.chores - state.screen,
  );
}
function distribution() {
  const total = state.life * 52,
    past = state.age * 52,
    remaining = total - past;
  const raw = ["sleep", "work", "chores", "screen"].map(
    (k) => (remaining * state[k]) / 24,
  );
  raw.push((remaining * dailyFree()) / 24);
  const values = raw.map(Math.floor);
  let rest = remaining - values.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, f: v - values[i] }))
    .sort((a, b) => b.f - a.f);
  for (let j = 0; j < rest; j++) values[order[j % order.length].i]++;
  return { total, values: [past, ...values] };
}
let universe, expedition;
function updateShared(sync = true) {
  const d = distribution();
  $("total-weeks").textContent = fmt(d.total);
  document
    .querySelector(".life-strip-line")
    .style.setProperty("--lived", `${(state.age / state.life) * 100}%`);
  $("strip-text").innerHTML = t("app.stripText", { life: state.life });
  if (sync) universe?.sync();
  document.querySelectorAll(".journey-card").forEach((b, i) => {
    b.classList.toggle("active", state.mode === "step" && i === state.step);
    b.classList.toggle(
      "done",
      state.mode === "result" || (state.mode === "step" && i < state.step),
    );
    if (state.mode === "step" && i === state.step)
      b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  });
}
function showMode(mode) {
  state.mode = mode;
  document.body.classList.toggle("opening", mode === "intro");
  document.body.classList.toggle(
    "closing",
    mode === "result" && state.view === "film",
  );
  document.body.classList.toggle("step-mode", mode === "step");
  document.body.classList.toggle("result-mode", mode === "result");
  $("intro-copy").hidden = mode !== "intro";
  $("step-copy").hidden = mode !== "step";
  $("result-copy").hidden = mode !== "result";
  $("map-container").hidden = mode !== "result";
  $("journey-caption").textContent =
    mode === "result"
      ? t("app.journeyCaptionResult")
      : t("dom.journeyCaption");
  $("journey-meta").textContent =
    mode === "result" ? "YOUR LIFE IS STILL UNFOLDING" : "THE JOURNEY INWARD";
  updateShared();
  universe?.sync();
}
function animateCopy(id) {
  const el = $(id);
  el.classList.remove("animate-in");
  void el.offsetWidth;
  el.classList.add("animate-in");
}
function openStep(i, focus = true) {
  if (expedition) expedition.openQuestion(i, { resetFollowing: true });
}
function scrollToHero() {
  if (window.scrollY > 130)
    $("main").scrollIntoView({
      behavior: state.paused ? "instant" : "smooth",
      block: "start",
    });
}
function showResult() {
  score.scene(5, "result");
  state.view = "film";
  state.selected = null;
  showMode("result");
  updateResult();
  animateCopy("result-copy");
  $("result-title").focus({ preventScroll: true });
  scrollToHero();
}
function switchFinale(view) {
  state.view = view;
  state.selected = null;
  document.body.classList.toggle("closing", view === "film");
  for (const name of ["grid", "orbit"]) {
    $(name + "-view").classList.toggle("active", name === view);
    $(name + "-view").setAttribute("aria-pressed", String(name === view));
  }
  window.scrollTo(0, 0);
  updateResult();
  if (!universe.failed) universe.resetCamera();
  $(view === "film" ? "result-title" : "result-hitarea").focus({
    preventScroll: true,
  });
}
$("details-btn").addEventListener("click", () => switchFinale("orbit"));
$("film-return").addEventListener("click", () => switchFinale("film"));
function updateResult(sync = true) {
  const d = distribution(),
    free = d.values[5];
  $("free-weeks").textContent = fmt(free);
  $("result-meaning").innerHTML = t("app.resultMeaning", {
    years: (free / 52).toFixed(1),
    hours: dailyFree().toFixed(1),
  });
  $("reclaim-note").textContent = state.reclaimed
    ? t("app.reclaimNoteDone", { hours: state.reclaimed })
    : t("app.reclaimNoteFuture", {
        years: state.life - state.age,
        hours: Math.min(1, state.screen),
        weeks: fmt(
          Math.round(
            ((state.life - state.age) * 52 * Math.min(1, state.screen)) / 24,
          ),
        ),
      });
  $("reclaim-label").textContent =
    state.screen > 0
      ? t("app.reclaimLabel", { hours: Math.min(1, state.screen) })
      : t("app.reclaimLabelDone");
  $("reclaim-btn").disabled = state.screen <= 0;
  $("reclaim-btn").textContent = t(
    state.screen > 0 ? "app.reclaimButton" : "app.reclaimButtonDone",
  );
  $("map-end").textContent = t("app.mapEnd", { life: state.life });
  $("map-legend").innerHTML = categories
    .map(
      (c, i) =>
        `<button class="legend-button" data-category="${i}" aria-pressed="${state.selected === i}" aria-label="${t("app.legendAria", { name: c.name, weeks: fmt(d.values[i]) })}"><i style="background:${c.color}"></i><span>${c.name}</span><strong>${t("app.legendWeeks", { weeks: fmt(d.values[i]) })}</strong></button>`,
    )
    .join("");
  $("map-legend")
    .querySelectorAll("button")
    .forEach((b) =>
      b.addEventListener("click", () => {
        const i = Number(b.dataset.category);
        state.selected = state.selected === i ? null : i;
        updateResult();
      }),
    );
  $("map-detail").textContent =
    state.selected === null
      ? t("app.mapDetailHint")
      : categories[state.selected].desc;
  updateShared(sync);
  if (sync) universe?.sync();
}
$("start-btn").addEventListener("click", () => expedition.begin());
$("next-btn").addEventListener("click", () =>
  state.step === 4 ? showResult() : openStep(state.step + 1),
);
$("back-btn").addEventListener("click", () =>
  state.step === 0 ? goHome() : openStep(state.step - 1),
);
$("edit-btn").addEventListener("click", () =>
  expedition.begin({ restart: true }),
);
document
  .querySelectorAll("[data-step]")
  .forEach((b) =>
    b.addEventListener("click", () => openStep(Number(b.dataset.step))),
  );
function goHome() {
  state.view = "orbit";
  $("orbit-note").textContent = t("app.orbitNoteHome");
  showMode("intro");
  $("play-text").textContent = t("dom.playText");
  $("start-btn").focus({ preventScroll: true });
  scrollToHero();
}
document.querySelector(".brand").addEventListener("click", (e) => {
  e.preventDefault();
  goHome();
});
$("journey-link").addEventListener("click", () => {
  if (state.mode === "intro") expedition.begin();
  else if (state.mode === "result") openStep(0);
  else $("step-title").focus({ preventScroll: true });
});
$("reclaim-btn").addEventListener("click", () => expedition.reclaim());
for (const name of ["grid", "orbit"])
  $(name + "-view").addEventListener("click", () => switchFinale(name));
document
  .querySelectorAll("[data-dialog]")
  .forEach((b) =>
    b.addEventListener("click", () =>
      $(b.dataset.dialog + "-dialog").showModal(),
    ),
  );
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog
    .querySelectorAll(".close-dialog,.dialog-done")
    .forEach((b) => b.addEventListener("click", () => dialog.close()));
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    }
  });
});
/* Ambient audio is strictly opt-in and always has an obvious off switch. */
let soundOn = false;
async function toggleAudio() {
  try {
    await score.enable(!soundOn);
    soundOn = score.enabled;
    $("sound-toggle").setAttribute("aria-pressed", String(soundOn));
    syncSoundText();
  } catch {
    document.querySelector(".sound-text").textContent = t(
      "app.soundUnavailable",
    );
  }
}
function syncSoundText() {
  $("sound-toggle").setAttribute(
    "aria-label",
    t(soundOn ? "app.soundOnLabel" : "app.soundOffLabel"),
  );
  document.querySelector(".sound-text").textContent = t(
    soundOn ? "app.soundOnText" : "app.soundOffText",
  );
}
$("sound-toggle").addEventListener("click", toggleAudio);
function syncMotion() {
  $("motion-toggle").textContent = t(
    state.paused ? "app.playUniverse" : "app.pauseUniverse",
  );
  $("motion-toggle").setAttribute("aria-pressed", String(state.paused));
  $("scene-pause").textContent = t(
    state.paused ? "app.playScene" : "app.pauseScene",
  );
  $("scene-pause").setAttribute(
    "aria-label",
    t(state.paused ? "app.playUniverse" : "app.pauseUniverse"),
  );
  $("scene-pause").setAttribute("aria-pressed", String(state.paused));
  $("immersive-pause").textContent = t(
    state.paused ? "app.playUniverse" : "app.pauseUniverse",
  );
  $("immersive-pause").setAttribute("aria-pressed", String(state.paused));
}
$("motion-toggle").addEventListener("click", () => {
  state.paused = !state.paused;
  score.pause(state.paused);
  universe?.invalidate();
  syncMotion();
});
reducedMotion.addEventListener("change", (e) => {
  state.paused = e.matches;
  universe?.invalidate();
  syncMotion();
});
syncMotion();
$("save-btn").addEventListener("click", () => {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1600;
  const c = canvas.getContext("2d"),
    d = distribution();
  c.fillStyle = "#0a1015";
  c.fillRect(0, 0, 1200, 1600);
  c.fillStyle = "#dda478";
  c.font = "24px sans-serif";
  c.fillText(t("app.saveBrand"), 90, 105);
  c.fillStyle = "#e9e6df";
  c.font = "44px serif";
  c.fillText(t("app.saveHeadline"), 90, 225);
  c.fillStyle = "#dda478";
  c.font = "92px sans-serif";
  c.fillText(t("app.saveFree", { weeks: fmt(d.values[5]) }), 90, 355);
  c.fillStyle = "#92a1aa";
  c.font = "24px sans-serif";
  c.fillText(
    t("app.saveMeaning", {
      years: (d.values[5] / 52).toFixed(1),
      hours: dailyFree().toFixed(1),
    }),
    90,
    415,
  );
  const cols = 52,
    dy = 750 / state.life,
    dx = 1020 / cols;
  let cat = 0,
    boundary = d.values[0];
  for (let i = 0; i < d.total; i++) {
    while (i >= boundary && cat < 5) {
      cat++;
      boundary += d.values[cat];
    }
    c.fillStyle = categories[cat].color;
    c.fillRect(
      90 + (i % cols) * dx,
      490 + Math.floor(i / cols) * dy,
      Math.min(7, dx - 2),
      Math.min(7, dy - 2),
    );
  }
  categories.forEach((cat, i) => {
    const x = 90 + (i % 3) * 350,
      y = 1300 + Math.floor(i / 3) * 50;
    c.fillStyle = cat.color;
    c.fillRect(x, y - 13, 9, 9);
    c.fillStyle = "#b5bec2";
    c.font = "20px sans-serif";
    c.fillText(
      t("app.saveLegend", { name: cat.name, weeks: fmt(d.values[i]) }),
      x + 23,
      y,
    );
  });
  c.fillStyle = "#d5b79b";
  c.font = "27px serif";
  c.fillText(t("app.saveFooter"), 90, 1480);
  c.fillStyle = "#657983";
  c.font = "17px sans-serif";
  c.fillText(
    t("app.saveBasis", { age: state.age, life: state.life }),
    90,
    1535,
  );
  canvas.toBlob((blob) => {
    if (!blob) {
      $("save-message").textContent = t("app.saveError");
      return;
    }
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = t("app.saveFilename");
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("save-message").textContent = t("app.saveDone");
  }, "image/png");
});

function selectCategory(i) {
  if (state.mode !== "result") {
    expedition?.begin();
    return;
  }
  state.selected = state.selected === i ? null : i;
  updateResult();
}
let renderStatus = null;
universe = new Universe({
  canvas: $("universe-canvas"),
  getState: () => ({ ...state, distribution: distribution(), categories }),
  onSelect: selectCategory,
  onReady: () => {
    document.body.classList.add("universe-ready");
    renderStatus = "ready";
    $("render-status").textContent = t("app.readyStatus");
  },
  onError: () => {
    renderStatus = "error";
    $("render-status").textContent = t("app.errorStatus");
    $("scene-fallback").hidden = false;
    document.querySelector(".loading-universe").hidden = true;
    document
      .querySelectorAll(".camera-controls button,#immersion-btn")
      .forEach((b) => (b.disabled = true));
    $("scene-labels").replaceChildren();
  },
});
window.addEventListener("resize", () => universe.resize());
window.addEventListener("scroll", () => universe.invalidate(), {
  passive: true,
});
new ResizeObserver(() => universe.resize()).observe($("main"));
$("immersion-btn").addEventListener("click", () => setImmersive(true));
$("exit-immersion").addEventListener("click", () => setImmersive(false));
function setImmersive(value) {
  document.body.classList.toggle("immersive", value);
  $("immersion-btn").setAttribute("aria-pressed", String(value));
  $("immersive-ui").hidden = !value;
  document.querySelector(".shell").inert = value;
  universe.setImmersive(value);
  (value ? $("exit-immersion") : $("immersion-btn")).focus({
    preventScroll: true,
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("immersive"))
    setImmersive(false);
});
$("scene-pause").addEventListener("click", () => {
  state.paused = !state.paused;
  score.pause(state.paused);
  syncMotion();
  universe.invalidate();
});
$("reset-camera").addEventListener("click", () => universe.resetCamera());
$("zoom-in").addEventListener("click", () => universe.zoom(-1));
$("zoom-out").addEventListener("click", () => universe.zoom(1));
$("immersive-pause").addEventListener("click", () => {
  state.paused = !state.paused;
  score.pause(state.paused);
  syncMotion();
  universe.invalidate();
  $("immersive-pause").textContent = t(
    state.paused ? "app.playUniverse" : "app.pauseUniverse",
  );
});
expedition = new Expedition({
  state,
  universe,
  chapters,
  categories,
  distribution,
  onFinish: () => showResult(),
  onHome: () => goHome(),
  onAudio: () => $("sound-toggle").click(),
  onPause: (paused) => {
    state.paused = paused || reducedMotion.matches;
    syncMotion();
    universe.invalidate();
  },
  reducedMotion: () => reducedMotion.matches,
});
window.__moment = {
  state,
  distribution,
  universe,
  expedition,
  openStep,
  showResult,
};
updateShared();

$("capture-universe").addEventListener("click", () => {
  const snapshot = universe.capture();
  if (!snapshot) {
    $("capture-status").textContent = t("app.captureStatusError");
    return;
  }
  const ctx = snapshot.getContext("2d"),
    scale = snapshot.width / 1440;
  ctx.save();
  ctx.scale(scale, scale);
  const height = snapshot.height / scale;
  const shade = ctx.createLinearGradient(0, height - 180, 0, height);
  shade.addColorStop(0, "transparent");
  shade.addColorStop(1, "#05070ccc");
  ctx.fillStyle = shade;
  ctx.fillRect(0, height - 180, 1440, 180);
  ctx.fillStyle = "#e5c4a1";
  ctx.font = "22px serif";
  ctx.fillText(t("app.captureWatermark"), 48, height - 65);
  ctx.fillStyle = "#aaa5af";
  ctx.font = "9px sans-serif";
  ctx.fillText("THIS MOMENT WILL NEVER HAPPEN AGAIN", 48, height - 40);
  ctx.textAlign = "right";
  ctx.fillText($("scene-en").textContent, 1392, height - 42);
  ctx.restore();
  snapshot.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = t("app.captureFilename");
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("capture-status").textContent = t("app.captureStatusDone");
  }, "image/png");
});

// Prologue controls mirror the same audio and pause state as the voyage.
function updateClock() {
  const now = new Date();
  $("local-time").textContent = now.toLocaleTimeString("en-GB", {
    hour12: false,
  });
  $("local-time").dateTime = now.toISOString();
  setTimeout(updateClock, 1000 - now.getMilliseconds());
}
updateClock();
function syncFilmTools() {
  $("film-audio").setAttribute("aria-pressed", String(soundOn));
  $("film-audio").setAttribute(
    "aria-label",
    t(soundOn ? "app.soundOnLabel" : "app.soundOffLabel"),
  );
  $("film-audio").querySelector("span").textContent = t(
    soundOn ? "app.filmAudioOn" : "app.filmAudioOff",
  );
  $("film-pause").setAttribute("aria-pressed", String(state.paused));
  $("film-pause").setAttribute(
    "aria-label",
    t(state.paused ? "app.filmPlayLabel" : "app.filmPauseLabel"),
  );
  $("film-pause")
    .querySelector("path")
    .setAttribute("d", state.paused ? "M4 2L15 9L4 16Z" : "M5 2v14M13 2v14");
}
const mirror = new MutationObserver(syncFilmTools);
for (const id of ["sound-toggle", "motion-toggle"])
  mirror.observe($(id), {
    attributes: true,
    attributeFilter: ["aria-pressed"],
  });
syncFilmTools();
$("film-audio").addEventListener("click", toggleAudio);
$("film-pause").addEventListener("click", () => $("motion-toggle").click());
$("film-full").hidden = !document.fullscreenEnabled;
$("film-full").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("film-full").hidden = true;
  }
});
document.addEventListener("fullscreenchange", () =>
  $("film-full").setAttribute(
    "aria-label",
    t(
      document.fullscreenElement
        ? "app.fullscreenExitLabel"
        : "app.fullscreenLabel",
    ),
  ),
);

// Do not accept an opening action until both the instrument and score exist.
$("start-btn").disabled = false;
$("film-audio").disabled = false;

// Switching language never restarts the universe, the score or the voyage:
// declarative DOM copy is applied first, then every live renderer replays.
onLocaleChange(() => {
  chapters = table("chapters");
  categories = table("categories");
  if (expedition) {
    expedition.chapters = chapters;
    expedition.categories = categories;
  }
  document.querySelectorAll(".journey-card").forEach((b, i) => {
    b.setAttribute(
      "aria-label",
      t("app.chapterAria", { n: i + 1, name: chapters[i].name }),
    );
    b.querySelector(".card-title").textContent = chapters[i].name;
    b.querySelector(".card-sub").textContent = chapters[i].sub;
  });
  updateShared(false);
  if (state.mode === "result") updateResult(false);
  syncSoundText();
  syncMotion();
  syncFilmTools();
  if (renderStatus)
    $("render-status").textContent = t(
      renderStatus === "error" ? "app.errorStatus" : "app.readyStatus",
    );
  for (const id of ["save-message", "capture-status", "voyage-validation"])
    $(id).textContent = "";
  universe?.localize();
  expedition?.localize();
});

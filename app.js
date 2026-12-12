import { score } from "./score.js";
import { Universe } from "./universe.js";
import { Expedition } from "./expedition.js";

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
const chapters = [
  {
    name: "生命的轮廓",
    sub: "从此刻，望向一生",
    en: "A LIFE IN ORBIT",
    title: "你走过了多少岁月，<br>又期待多远的未来？",
    desc: "每个人的生命，都有自己的轨迹。先给时间一个轮廓，不必精确，凭你的感受就好。",
    fields: ["age", "life"],
    note: "这里的终点只是一种想象，不是预言。",
  },
  {
    name: "梦的海洋",
    sub: "把时间，留给好梦",
    en: "THE SEA OF DREAMS",
    title: "每天有多久，<br>你安心地沉入梦乡？",
    desc: "闭上眼，世界安静下来。睡眠不是失去的时间，而是身体与心灵重新生长的地方。",
    fields: ["sleep"],
    note: "休息也在好好生活，不需要为它感到抱歉。",
  },
  {
    name: "日常的引力",
    sub: "在奔忙里，找到平衡",
    en: "THE GRAVITY OF EVERYDAY",
    title: "工作与学习，<br>占据了你多少日常？",
    desc: "工作、学习、通勤，也让生命有了重量。想一想，把周末和假期算在内，平均每天是多少？",
    fields: ["work"],
    note: "填入全年平均时长，而不是最忙碌的一天。",
  },
  {
    name: "生活的微光",
    sub: "小事，也构成了人生",
    en: "THE BEAUTY IN BETWEEN",
    title: "那些平凡的小事，<br>分走了多少时光？",
    desc: "吃饭、洗漱、家务、买一束花。在维持生活的小事里，也藏着值得被看见的微光。",
    fields: ["chores"],
    note: "只计算与其他类别不重叠的时间。",
  },
  {
    name: "注意力的远方",
    sub: "让目光，回到所爱",
    en: "WHERE ATTENTION GOES",
    title: "有多少时间，<br>不知不觉滑过了屏幕？",
    desc: "不是所有屏幕时间都需要改变。只算那些无意识的滑动，那些放下手机后，记不清看了什么的时刻。",
    fields: ["screen"],
    note: "不必评判过去，只是重新选择接下来。",
  },
];
const fields = {
  age: { label: "此刻的年龄", min: 1, max: 99, step: 1, unit: "岁" },
  life: {
    label: "想象中的人生跨度",
    min: 2,
    max: 100,
    step: 1,
    unit: "岁",
  },
  sleep: {
    label: "平均每天的睡眠",
    min: 0,
    max: 12,
    step: 0.5,
    unit: "小时 / 天",
  },
  work: {
    label: "工作、学习与通勤",
    min: 0,
    max: 16,
    step: 0.5,
    unit: "小时 / 天",
  },
  chores: {
    label: "三餐、家务与生活琐事",
    min: 0,
    max: 10,
    step: 0.5,
    unit: "小时 / 天",
  },
  screen: {
    label: "无意识的屏幕时间",
    min: 0,
    max: 12,
    step: 0.5,
    unit: "小时 / 天",
  },
};
const categories = [
  {
    key: "past",
    name: "已走过",
    color: "#536574",
    desc: "那些已经走过的日子，构成了现在独一无二的你。",
  },
  {
    key: "sleep",
    name: "好梦",
    color: "#709cae",
    desc: "让身心恢复的潮汐。睡眠不是浪费，而是继续发光的能量。",
  },
  {
    key: "work",
    name: "工作学习",
    color: "#a5927b",
    desc: "责任、成长与创造的时间。这里也可以有成就感与热爱。",
  },
  {
    key: "chores",
    name: "日常生活",
    color: "#929d87",
    desc: "柴米油盐，也值得认真对待。生活的意义不只在远方。",
  },
  {
    key: "screen",
    name: "无意识刷屏",
    color: "#9b7e91",
    desc: "没有对错。如果愿意，一小部分注意力可以回到你更在乎的地方。",
  },
  {
    key: "free",
    name: "自由时间",
    color: "#e3ae7e",
    desc: "尚未被安排的时间，留给热爱、陪伴，或什么也不做。",
  },
];
$("journey-cards").innerHTML = chapters
  .map(
    (s, i) =>
      `<button class="journey-card" data-step="${i}" aria-label="第 ${i + 1} 章：${s.name}"><div class="card-top"><span class="card-num">0${i + 1}</span><h3 class="card-title">${s.name}</h3><svg class="card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">${icons[i]}</svg></div><p class="card-sub">${s.sub}</p></button>`,
  )
  .join("");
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
function updateShared() {
  const d = distribution();
  $("total-weeks").textContent = fmt(d.total);
  document
    .querySelector(".life-strip-line")
    .style.setProperty("--lived", `${(state.age / state.life) * 100}%`);
  $("strip-text").innerHTML =
    `如果一生是 ${state.life} 年，这就是全部。<small>不是为了倒数，而是为了让每一刻都有回响。</small>`;
  universe?.sync();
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
      ? "生命不只有一种走法，你随时可以重新选择。"
      : "五个维度，慢慢走近自己";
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
function updateResult() {
  const d = distribution(),
    free = d.values[5];
  $("free-weeks").textContent = fmt(free);
  $("result-meaning").innerHTML =
    `约 ${(free / 52).toFixed(1)} 年，或每天 ${dailyFree().toFixed(1)} 小时。<br>这不是倒计时，是还可以创造的可能。`;
  $("reclaim-note").textContent = state.reclaimed
    ? `你已把每天 ${state.reclaimed} 小时还给自己。小小的改变，也会积成一片星光。`
    : `在未来的 ${state.life - state.age} 年里，每天 ${Math.min(1, state.screen)} 小时，约能找回 ${fmt(Math.round(((state.life - state.age) * 52 * Math.min(1, state.screen)) / 24))} 周。`;
  $("reclaim-label").textContent =
    state.screen > 0
      ? `每天少刷 ${Math.min(1, state.screen)} 小时屏幕，会怎样？`
      : "注意力，已经回到你的手里。";
  $("reclaim-btn").disabled = state.screen <= 0;
  $("reclaim-btn").textContent =
    state.screen > 0 ? "看看可能性 ↗" : "已全部找回 ✓";
  $("map-end").textContent = `${state.life} · 岁`;
  $("map-legend").innerHTML = categories
    .map(
      (c, i) =>
        `<button class="legend-button" data-category="${i}" aria-pressed="${state.selected === i}" aria-label="${c.name}：${fmt(d.values[i])} 周"><i style="background:${c.color}"></i><span>${c.name}</span><strong>${fmt(d.values[i])} 周</strong></button>`,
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
      ? "悬停探索每一周 · 单击锁定 · 双击靠近 · 拖动旋转 · 滚轮缩放"
      : categories[state.selected].desc;
  updateShared();
  universe?.sync();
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
  $("orbit-note").textContent = "每一个此刻，都是一个小小的宇宙。";
  showMode("intro");
  $("play-text").textContent = "开启旅程";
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
    $("sound-toggle").setAttribute(
      "aria-label",
      soundOn ? "关闭配乐" : "开启配乐",
    );
    document.querySelector(".sound-text").textContent = soundOn
      ? "配乐已开启"
      : "开启配乐";
  } catch {
    document.querySelector(".sound-text").textContent = "声音暂不可用";
  }
}
$("sound-toggle").addEventListener("click", toggleAudio);
function syncMotion() {
  $("motion-toggle").textContent = state.paused ? "播放宇宙" : "暂停宇宙";
  $("motion-toggle").setAttribute("aria-pressed", String(state.paused));
  $("scene-pause").textContent = state.paused ? "▷" : "Ⅱ";
  $("scene-pause").setAttribute(
    "aria-label",
    state.paused ? "播放宇宙" : "暂停宇宙",
  );
  $("scene-pause").setAttribute("aria-pressed", String(state.paused));
  $("immersive-pause").textContent = state.paused ? "播放宇宙" : "暂停宇宙";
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
  c.fillText("此刻  /  M O M E N T", 90, 105);
  c.fillStyle = "#e9e6df";
  c.font = "44px serif";
  c.fillText("把时间，还给生命。", 90, 225);
  c.fillStyle = "#dda478";
  c.font = "92px sans-serif";
  c.fillText(`${fmt(d.values[5])} 周的自由`, 90, 355);
  c.fillStyle = "#92a1aa";
  c.font = "24px sans-serif";
  c.fillText(
    `约 ${(d.values[5] / 52).toFixed(1)} 年，或每天 ${dailyFree().toFixed(1)} 小时。`,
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
    c.fillText(`${cat.name}  ${fmt(d.values[i])} 周`, x + 23, y);
  });
  c.fillStyle = "#d5b79b";
  c.font = "27px serif";
  c.fillText("不必追赶时间。先看见它。", 90, 1480);
  c.fillStyle = "#657983";
  c.font = "17px sans-serif";
  c.fillText(
    `基于 ${state.age} 岁 / ${state.life} 年的想象 · 每年按 52 周估算，并非人生预测`,
    90,
    1535,
  );
  canvas.toBlob((blob) => {
    if (!blob) {
      $("save-message").textContent = "暂时无法生成图片，请再试一次。";
      return;
    }
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = "此刻-我的时间星图.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("save-message").textContent = "星图已生成，愿你把时间留给所爱。";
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
universe = new Universe({
  canvas: $("universe-canvas"),
  getState: () => ({ ...state, distribution: distribution(), categories }),
  onSelect: selectCategory,
  onReady: () => {
    document.body.classList.add("universe-ready");
    $("render-status").textContent = "TIME TRAVEL IS POSSIBLE";
  },
  onError: () => {
    $("render-status").textContent = "3D 暂不可用 · 时间之旅仍可继续";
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
  $("immersive-pause").textContent = state.paused ? "播放宇宙" : "暂停宇宙";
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
    $("capture-status").textContent = "此刻暂时无法保存，请再试一次。";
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
  ctx.fillText("此刻 · MOMENT", 48, height - 65);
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
    link.download = "此刻-我的三维宇宙.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("capture-status").textContent = "这一片宇宙，已为你收藏。";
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
  $("film-audio").setAttribute("aria-label", soundOn ? "关闭配乐" : "开启配乐");
  $("film-audio").querySelector("span").textContent = soundOn
    ? "配乐开启"
    : "开启配乐";
  $("film-pause").setAttribute("aria-pressed", String(state.paused));
  $("film-pause").setAttribute(
    "aria-label",
    state.paused ? "播放画面" : "暂停画面",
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
    document.fullscreenElement ? "退出全屏" : "全屏观看",
  ),
);

// Do not accept an opening action until both the instrument and score exist.
$("start-btn").disabled = false;
$("film-audio").disabled = false;

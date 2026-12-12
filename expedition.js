import { recollections } from "./memory-prints.js";
import { travelClock } from "./flight-rail.js";
import { Instrument } from "./instrument.js";
import { score } from "./score.js";
const $ = (id) => document.getElementById(id);
const HOURS = ["sleep", "work", "chores", "screen"];
const fmt = (value) => Math.round(value).toLocaleString("en-US");
const WORLDS = [
  {
    en: "THE FIRST COORDINATE",
    name: "每一场旅行，都从你开始。",
    question: "你来到这个世界，已经多少年？",
    sub: "再想象一下，你愿意用多少年来讲完这一生？",
    color: "#e6b582",
    origin: "生命的起点",
    destination: "此刻的你",
    assigned: "成为记忆的时间",
    title: "已经成为你的故事。",
    narration: [
      "试着想起，你最早的那段记忆。",
      "那一年，你眼里的世界是什么样？",
      "那些日子，带你来到今天。",
    ],
  },
  {
    en: "WHERE THE WORLD FALLS ASLEEP",
    name: "在这里，时间随梦境起伏。",
    question: "每天，你会把几个小时交给梦？",
    sub: "那些闭上眼睛的夜晚，也在温柔地修复你。",
    color: "#73b8d8",
    origin: "每一个深夜",
    destination: "未来的清晨",
    assigned: "交给好梦的时间",
    title: "在梦里，悄悄修复你。",
    narration: [
      "循着呼吸，潜入梦的潮汐",
      "每一夜的安睡，汇成一片时间之海",
      "醒来的时候，天又亮了。",
    ],
  },
  {
    en: "THE GRAVITY OF OUR DAYS",
    name: "我们在日常的引力中前行。",
    question: "工作、学习和通勤，平均占去多久？",
    sub: "把周末与假期也算进去。不是最忙的一天，而是你长久的节奏。",
    color: "#d4a57d",
    origin: "每一次出门",
    destination: "日复一日的成长",
    assigned: "投入奔忙的时间",
    title: "投入你与世界的连接。",
    narration: [
      "清晨，又有人赶上了第一班车。",
      "出发，抵达。明天又是一天。",
      "一行一行，写下了生活。",
    ],
  },
  {
    en: "THE LIGHT BETWEEN THINGS",
    name: "平凡的小事，也有自己的星光。",
    question: "三餐、家务与生活小事，每天多久？",
    sub: "一顿饭，一次整理，一段等待。只计算还没被其他回答包含的时间。",
    color: "#bd9cd8",
    origin: "一件件小事",
    destination: "完整的生活",
    assigned: "织入日常的时间",
    title: "织成生活细小的纹理。",
    narration: [
      "窗外下起雨，屋里有人等你。",
      "一顿饭、一次等待，都在汇成岁月",
      "有些普通的日子，后来很想念。",
    ],
  },
  {
    en: "THE EDGE OF YOUR ATTENTION",
    name: "越过信息的视界，目光回到自己。",
    question: "每天，有多少时间悄悄滑过屏幕？",
    sub: "只算那些无意识的滑动。不是评判，只是看看注意力去了哪里。",
    color: "#d18caa",
    origin: "信息的引力",
    destination: "属于自己的宇宙",
    assigned: "流向信息的时间",
    title: "曾流向信息的远方。",
    narration: [
      "手指划过屏幕，一秒，又一秒。",
      "让无意识流走的时间，显露它的形状",
      "抬起头，星光已经走了很多年。",
    ],
  },
];

/** A transaction-based narrative: draft -> departure -> flight -> arrival -> next question. */
export class Expedition {
  constructor(options) {
    Object.assign(this, options);
    this.active = false;
    this.phase = "idle";
    this.current = 0;
    this.resumeStep = 0;
    this.costs = Array(5).fill(null);
    this.preferred = {
      age: this.state.age,
      life: this.state.life,
      ...Object.fromEntries(HOURS.map((k) => [k, this.state[k]])),
    };
    this.instrument = new Instrument(this);
    this.timings = { departure: 650, flight: 12500, arrival: 6500 };
    this.token = 0;
    this.narrativePaused = false;
    this.savedFlight = null;

    $("voyage-stations").innerHTML = WORLDS.map(
      (w, i) => `<i data-station="${i}" title="${w.name}"></i>`,
    ).join("");
    $("voyage-exit").addEventListener("click", () => this.exit());
    $("voyage-pause").addEventListener("click", () => this.togglePause());
    $("voyage-sound").addEventListener("click", () => {
      this.onAudio();
      setTimeout(() => this.syncAudio(), 80);
    });
    $("skip-flight").addEventListener("click", () => this.finishFlight());
    $("continue-voyage").addEventListener("click", () => this.leaveArrival());
    $("voyage-back").addEventListener("click", () => this.rewind());
    document.addEventListener("keydown", (e) => {
      if (!this.active) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (this.phase === "flight" || this.phase === "departure")
          this.togglePause();
        else this.exit();
      }
      if (
        e.code === "Space" &&
        this.phase === "flight" &&
        !["INPUT", "BUTTON"].includes(e.target.tagName)
      ) {
        e.preventDefault();
        this.togglePause();
      }
    });
    document.addEventListener("visibilitychange", () => {
      this.lastTick = performance.now();
    });
    new MutationObserver(() => this.syncAudio()).observe($("sound-toggle"), {
      attributes: true,
      attributeFilter: ["aria-pressed"],
    });
  }
  syncAudio() {
    const on = $("sound-toggle").getAttribute("aria-pressed") === "true";

    $("voyage-sound").textContent = on ? "配乐开启" : "开启配乐";
    $("voyage-sound").setAttribute("aria-pressed", String(on));
    $("voyage-sound").setAttribute(
      "aria-label",
      on ? "关闭旅行配乐" : "开启旅行配乐",
    );
  }
  activate() {
    this.universe.dissolve(1120);
    document.body.classList.remove("opening", "closing", "result-mode");
    this.active = true;
    $("expedition").hidden = false;
    document.body.classList.add("expedition-active");
    document.querySelector(".shell").inert = true;
    this.universe.setJourneyActive(true);
    this.syncAudio();
    this.narrativePaused = false;
    this.syncPause();
    this.onPause(false);
    score.pause(false);
    window.scrollTo(0, 0);
  }
  begin({ restart = false } = {}) {
    if (this.active) return;
    if (restart || !this.started) {
      this.costs.fill(null);
      this.state.reclaimed = 0;
      this.state.view = "orbit";
      for (const name of ["grid", "orbit"]) {
        $(name + "-view").classList.toggle("active", name === "orbit");
        $(name + "-view").setAttribute(
          "aria-pressed",
          String(name === "orbit"),
        );
      }
      this.resumeStep = 0;
      for (const key of HOURS) this.state[key] = 0;
      this.started = true;
    }
    this.activate();
    this.openQuestion(this.resumeStep);
  }
  pool() {
    return this.costs[0] === null
      ? this.state.life * 52
      : this.distribution().values[5];
  }
  setPhase(phase) {
    this.phase = phase;
    score.scene(this.current, phase);
    this.universe.phase = phase;
    $("expedition").dataset.phase = phase;
    $("question-panel").hidden = phase !== "question";
    $("flight-panel").hidden = !["departure", "flight"].includes(phase);
    $("arrival-panel").hidden = phase !== "arrival";
    document.body.classList.toggle(
      "voyage-in-flight",
      ["departure", "flight"].includes(phase),
    );
    this.universe.invalidate();
  }
  openQuestion(index, { resetFollowing = false } = {}) {
    if (!this.active) this.activate();
    ++this.token;
    this.current = Math.max(0, Math.min(4, index));
    this.resumeStep = this.current;
    this.transaction = null;
    this.savedFlight = null;
    this.reclaiming = false;

    if (resetFollowing) this.clearFollowing(this.current);
    this.state.mode = "step";
    this.state.step = this.current;
    this.state.selected = null;
    this.state.sceneWeeks = this.pool();
    this.universe.sync();
    this.universe.setAnswerCharge(0);
    const w = WORLDS[this.current];
    document.documentElement.style.setProperty("--voyage-color", w.color);
    $("voyage-eyebrow").textContent = `0${this.current + 1}   /   ${w.en}`;
    const question = $("voyage-question");
    question.textContent = w.question;
    if (this.current >= 2) {
      const split = w.question.indexOf("，") + 1;
      const clause = document.createElement("span");
      clause.className = "second-clause";
      clause.textContent = w.question.slice(split);
      question.replaceChildren(w.question.slice(0, split), clause);
    }
    $("voyage-question-sub").textContent = w.sub;
    $("question-world-en").textContent = w.en;
    $("question-world-name").textContent = w.name;
    $("station-coordinate").textContent =
      `坐标 0${this.current + 1} / ${this.chapters[this.current].name}`;
    $("voyage-validation").textContent = "";
    $("voyage-back").hidden = this.current === 0;
    this.instrument.mount(this.current);
    this.updateProgress();
    this.setPhase("question");
    $("voyage-question").focus({ preventScroll: true });
    $("voyage-status").textContent = "拨动时间，按回车启程";
  }
  available() {
    return Math.max(
      0,
      24 -
        HOURS.slice(0, this.current - 1).reduce(
          (sum, k) => sum + this.state[k],
          0,
        ),
    );
  }
  submitOrigin() {
    if (this.phase !== "question") return;
    const age = Number($("answer-age")?.value),
      life = Number($("answer-life")?.value);
    if (
      !Number.isInteger(age) ||
      !Number.isInteger(life) ||
      age < 1 ||
      life > 100 ||
      age >= life
    ) {
      $("voyage-validation").textContent =
        "请填写 1–99 岁的年龄，以及比年龄更远、且不超过 100 年的人生跨度。";
      return;
    }
    this.preferred.age = age;
    this.preferred.life = life;
    this.submit({ age, life });
  }
  submit(value) {
    if (this.phase !== "question") return;
    const beforeState = { ...this.state },
      beforeCosts = [...this.costs];
    let before;
    if (this.current === 0) {
      if (typeof value !== "object") return;
      this.state.age = value.age;
      this.state.life = value.life;
      before = value.life * 52;
      this.costs[0] = value.age * 52;
    } else {
      const max = this.available();
      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value > max ||
        value % 0.5 !== 0
      ) {
        $("voyage-validation").textContent =
          `请输入 0–${max} 之间、以半小时为单位的时间。一天只计入不重叠的 24 小时。`;
        return;
      }
      before = this.pool();
      const key = HOURS[this.current - 1];
      this.state[key] = value;
      this.preferred[key] = value;
    }
    const d = this.distribution();
    for (let i = 0; i <= this.current; i++) this.costs[i] = d.values[i];
    const after = d.values[5];
    this.transaction = { beforeState, beforeCosts };
    const w = WORLDS[this.current],
      year = new Date().getFullYear();
    this.startFlight({
      index: this.current,
      before,
      after,
      count: before - after,
      total: d.total,
      color: w.color,
      fromYear: this.current === 0 ? year - this.state.age : year,
      toYear:
        this.current === 0 ? year : year + this.state.life - this.state.age,
      origin: w.origin,
      destination: w.destination,
      assigned: w.assigned,
      narration: w.narration,
      title: w.title,
      reverse: false,
    });
  }
  startFlight(data) {
    this.instrument.cancelLift();
    data.source =
      data.reverse && !this.reclaiming
        ? Math.min(data.index + 1, 4)
        : data.index;
    data.sourceArrival = this.phase === "arrival";
    if (this.narrativePaused) {
      this.onPause(false);
      score.pause(false);
    }
    const token = ++this.token;
    this.savedFlight = data;
    this.flightElapsed = 0;
    this.departureElapsed = 0;
    this.lastTick = performance.now();
    this.narrativePaused = false;
    this.syncPause();

    this.setPhase("departure");
    document.documentElement.style.setProperty("--voyage-color", data.color);
    $("flight-origin").textContent = data.origin;
    $("flight-destination").textContent = data.destination;
    $("assigned-label").textContent = data.assigned;
    $("pool-label").textContent = data.reverse
      ? "归还给你的可能"
      : "尚未安排的生命";
    $("station-coordinate").textContent =
      `航行 0${data.index + 1} / ${data.reverse ? "时光回溯" : "时空迁跃"}`;
    $("voyage-status").textContent =
      `星门已开启 · ${fmt(data.count)} 周正在${data.reverse ? "重新归还" : "流向"}${data.reverse ? "给你" : data.destination}`;
    this.renderFlight(0);
    this.universe.sync();
    const reduced = this.reducedMotion();
    this.universe.beginVoyage({ ...data, reduced });
    score.flight(data.reverse);
    const tick = (now) => {
      if (token !== this.token || !this.active) return;
      const dt =
        document.hidden || this.narrativePaused
          ? 0
          : Math.min(50, now - this.lastTick);
      this.lastTick = now;
      if (dt <= 0) {
        requestAnimationFrame(tick);
        return;
      }
      this.departureElapsed += dt;
      if (this.departureElapsed >= this.timings.departure)
        this.setPhaseIfNeeded("flight");
      this.flightElapsed += dt;
      const duration = reduced ? 1100 : this.timings.flight,
        p = Math.min(1, this.flightElapsed / duration);
      if (!reduced) score.flyBy(p, data.source);
      this.renderFlight(p);
      this.universe.setVoyageProgress(p);
      if (p >= 1) {
        this.finishFlight();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  setPhaseIfNeeded(phase) {
    if (this.phase !== phase) this.setPhase(phase);
  }
  renderFlight(p) {
    const d = this.savedFlight;
    if (!d) return;
    const { run, flight, amount } = travelClock(p);
    const running = !this.reducedMotion() && run < 0.9;
    const memory = run < 0.237 ? 0 : run < 0.452 ? 1 : 2;
    $("flight-panel").classList.toggle("remembering", running);
    $("flight-panel").style.setProperty(
      "--instrument-opacity",
      this.reducedMotion() ? 1 : Math.max(0, Math.min(1, (run - 0.91) * 13)),
    );
    // Cue captions with the focus pull; the controls always remain reachable.
    const opacity = this.reducedMotion() ? 1 : Math.min(1, p * 9, (1 - p) * 16);
    $("flight-panel").style.setProperty("--film-opacity", opacity);
    const cue = this.reducedMotion()
      ? 1
      : Math.min(
          1,
          Math.abs(flight - 0.298) * 24,
          Math.abs(flight - 0.701) * 24,
        );
    $("flight-narration").style.opacity = running
      ? Math.min(
          1,
          run * 13,
          Math.abs(run - 0.237) * 24,
          Math.abs(run - 0.452) * 24,
          Math.max(0, 0.8 - run) * 12,
        )
      : cue * opacity * Math.min(1, Math.max(0, (run - 0.91) * 13));
    if (this.reducedMotion()) $("flight-narration").style.opacity = 1;
    $("flight-year").textContent = Math.round(
      d.fromYear + (d.toYear - d.fromYear) * amount,
    );
    $("flight-assigned").textContent = fmt(d.count * amount);
    $("flight-pool").textContent = fmt(
      d.before + (d.after - d.before) * amount,
    );
    $("flight-progress-fill").style.width = `${p * 100}%`;
    $("flight-progress-fill").parentElement.setAttribute(
      "aria-valuenow",
      String(Math.round(p * 100)),
    );
    const caption = running
      ? recollections[d.source][d.reverse ? 2 - memory : memory]
      : d.narration[flight < 0.298 ? 0 : flight < 0.701 ? 1 : 2];
    if ($("flight-narration").textContent !== caption)
      $("flight-narration").textContent = caption;
    $("flight-year-caption").textContent = d.reverse
      ? "TIME CAN BE RECONSIDERED"
      : "EACH LIGHT IS A WEEK OF YOUR LIFE";
  }
  finishFlight() {
    if (!["departure", "flight"].includes(this.phase)) return;
    ++this.token;
    this.renderFlight(1);
    this.state.sceneWeeks = this.savedFlight.count;
    this.universe.sync();
    this.universe.setVoyageProgress(1);
    this.universe.finishVoyage();
    score.endFlight();
    this.transaction = null;
    this.setPhase("arrival");
    const d = this.savedFlight;
    $("arrival-number").textContent = fmt(d.count);
    $("arrival-title").textContent =
      d.count === 0 ? "在这次设定里，没有单独划出的时间。" : d.title;
    $("arrival-eyebrow").textContent = this.reclaiming
      ? "RECLAIMED / 注意力回到你手中"
      : d.reverse
        ? "RETURN / 时间重新展开"
        : `0${d.index + 1}   /   ${d.assigned}`;
    $("arrival-description").textContent = this.reclaiming
      ? `每天少刷 ${d.hours} 小时，自由时间从 ${fmt(d.before)} 周，增加到 ${fmt(d.after)} 周。`
      : d.reverse
        ? "这些时间重新交还给你。你可以在下一次回答里，选择另一种节奏。"
        : `${d.index === 0 ? "从此刻出发" : "沿着你设定的节奏"}，还有 ${fmt(d.after)} 周，${d.index === 4 ? "可以留给热爱、陪伴，或什么也不做。" : "尚未被安排。我们继续往前。"}`;
    $("arrival-allocation").innerHTML = this.categories
      .map((cat, i) => {
        const val =
            i === 5
              ? this.pool()
              : this.costs[i] === null
                ? 0
                : this.distribution().values[i],
          visible = i === 5 || this.costs[i] !== null;
        if (!visible || !val) return "";
        return `<span style="flex:${val};background:${cat.color}" title="${cat.name} ${fmt(val)} 周"></span>`;
      })
      .join("");
    $("continue-voyage").innerHTML =
      `${this.reclaiming ? "回到我的星图" : d.reverse ? "重新回答" : d.index === 4 ? "抵达我的时间宇宙" : "前往" + this.chapters[d.index + 1].name} <span>→</span>`;
    $("voyage-status").textContent =
      `已抵达 · ${fmt(d.count)} 周已呈现，${fmt(d.after)} 周等待下一次选择`;
    this.updateProgress();
    $("arrival-title").focus({ preventScroll: true });
    this.arrivalElapsed = 0;
    this.lastTick = performance.now();
    const token = this.token;
    const tick = (now) => {
      if (token !== this.token || this.phase !== "arrival") return;
      const dt =
        document.hidden || this.narrativePaused
          ? 0
          : Math.min(50, now - this.lastTick);
      this.lastTick = now;
      this.arrivalElapsed += dt;
      const remain = Math.max(
        0,
        Math.ceil((this.timings.arrival - this.arrivalElapsed) / 1000),
      );
      $("arrival-autoplay").textContent = this.narrativePaused
        ? "时间已暂停，慢慢感受。"
        : `${remain} 秒后继续 · 也可以暂停，在这里多停留一会儿`;
      if (this.arrivalElapsed >= this.timings.arrival) {
        this.leaveArrival();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  leaveArrival() {
    if (this.phase !== "arrival") return;
    const d = this.savedFlight;
    ++this.token;
    this.universe.dissolve();
    if (this.reclaiming || (!d.reverse && d.index === 4)) {
      this.finish();
      return;
    }
    this.openQuestion(d.reverse ? d.index : d.index + 1);
  }
  clearFollowing(index) {
    for (let i = index; i < 5; i++) {
      this.costs[i] = null;
      if (i > 0) this.state[HOURS[i - 1]] = 0;
    }
  }
  rewind() {
    if (this.phase !== "question" || this.current === 0) return;
    const target = this.current - 1,
      before = this.pool(),
      oldState = { ...this.state },
      oldCosts = [...this.costs];
    this.clearFollowing(target);
    const after = this.pool(),
      year = new Date().getFullYear();
    this.current = target;
    this.state.step = target;
    this.transaction = { beforeState: oldState, beforeCosts: oldCosts };
    this.startFlight({
      index: target,
      before,
      after,
      count: after - before,
      total: this.state.life * 52,
      color: WORLDS[target].color,
      fromYear: year + this.state.life - this.state.age,
      toYear: year,
      origin: "已经写下的回答",
      destination: "另一种可能",
      assigned: "重新归还的时间",
      narration: [
        "沿着时间的光痕回望",
        "让已经安排的时间，重新聚拢",
        "重新选择，也是一种前行",
      ],
      title: "重新交还给你。",
      reverse: true,
    });
  }
  reclaim() {
    if (this.state.screen <= 0) return;
    this.activate();
    this.reclaiming = true;
    this.current = 4;
    const before = this.distribution().values[5],
      oldState = { ...this.state },
      oldCosts = [...this.costs],
      hours = Math.min(1, this.state.screen);
    this.state.screen -= hours;
    this.state.reclaimed += hours;
    const after = this.distribution().values[5];
    this.costs = this.distribution().values.slice(0, 5);
    this.transaction = { beforeState: oldState, beforeCosts: oldCosts };
    const year = new Date().getFullYear();
    this.state.mode = "step";
    this.state.step = 4;
    this.state.view = "orbit";
    this.startFlight({
      index: 4,
      hours,
      before,
      after,
      count: after - before,
      total: this.state.life * 52,
      color: "#e6b582",
      fromYear: year,
      toYear: year + this.state.life - this.state.age,
      origin: "信息引力的深处",
      destination: "你自己的星光",
      assigned: "重新找回的自由",
      narration: [
        "从信息的引力里，带回一点注意力",
        `每天 ${hours} 小时，在未来慢慢累积`,
        "这些星光，正重新回到你身边",
      ],
      title: "再次回到你的手中。",
      reverse: true,
    });
  }
  updateProgress() {
    document.querySelectorAll("[data-station]").forEach((el, i) => {
      el.classList.toggle("visited", this.costs[i] !== null);
      el.classList.toggle("current", i === this.current);
    });
    $("voyage-distance").textContent =
      `${this.costs.filter((c) => c !== null).length} / 5 次穿越`;
  }
  togglePause() {
    this.narrativePaused = !this.narrativePaused;

    this.onPause(this.narrativePaused);
    score.pause(this.narrativePaused);
    this.syncPause();
  }
  syncPause() {
    $("voyage-pause").textContent = this.narrativePaused
      ? "继续航行"
      : "暂停航行";
    $("voyage-pause").setAttribute(
      "aria-pressed",
      String(this.narrativePaused),
    );
  }
  deactivate() {
    ++this.token;
    this.universe.finishVoyage();
    score.endFlight();
    this.state.sceneWeeks = null;
    this.universe.setJourneyActive(false);
    this.active = false;
    $("expedition").hidden = true;
    document.body.classList.remove("expedition-active", "voyage-in-flight");
    document.querySelector(".shell").inert = false;

    this.phase = "idle";
    this.narrativePaused = false;
    this.onPause(false);
    score.pause(false);
  }
  exit() {
    const rollbackStep = this.transaction?.beforeState.step;
    if (this.transaction) {
      Object.assign(this.state, this.transaction.beforeState);
      this.costs = [...this.transaction.beforeCosts];
      this.transaction = null;
    }
    const result =
      this.reclaiming || (this.phase === "arrival" && this.current === 4);
    this.resumeStep =
      rollbackStep ??
      (this.phase === "arrival" ? Math.min(4, this.current + 1) : this.current);
    this.deactivate();
    if (result) this.onFinish();
    else {
      this.onHome();
      $("play-text").textContent = "继续旅程";
    }
  }
  finish() {
    this.resumeStep = 0;
    this.deactivate();
    this.onFinish();
  }
}

import { recollections } from "./memory-prints.js";
import { travelClock } from "./flight-rail.js";
import { Instrument } from "./instrument.js";
import { score } from "./score.js";
import { t, table } from "./i18n.js";
const $ = (id) => document.getElementById(id);
const HOURS = ["sleep", "work", "chores", "screen"];
const fmt = (value) => Math.round(value).toLocaleString("en-US");
// Narrative copy lives in the locale tables; the geometry of the journey does not.
const worlds = () => table("worlds");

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

    $("voyage-stations").innerHTML = worlds().map(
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

    $("voyage-sound").textContent = t(on ? "voyage.audioOn" : "voyage.audioOff");
    $("voyage-sound").setAttribute("aria-pressed", String(on));
    $("voyage-sound").setAttribute(
      "aria-label",
      t(on ? "voyage.audioOnLabel" : "voyage.audioOffLabel"),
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
    const w = worlds()[this.current];
    document.documentElement.style.setProperty("--voyage-color", w.color);
    this.renderQuestion(w);
    $("voyage-validation").textContent = "";
    $("voyage-back").hidden = this.current === 0;
    this.instrument.mount(this.current);
    this.updateProgress();
    this.setPhase("question");
    $("voyage-question").focus({ preventScroll: true });
  }
  // Pure copy render: safe to replay when the language changes.
  renderQuestion(w) {
    $("voyage-eyebrow").textContent = t("voyage.questionEyebrow", {
      n: this.current + 1,
      en: w.en,
    });
    const question = $("voyage-question");
    question.textContent = w.question;
    if (this.current >= 2 && w.split) {
      const split = w.split;
      const clause = document.createElement("span");
      clause.className = "second-clause";
      clause.textContent = w.question.slice(split);
      question.replaceChildren(w.question.slice(0, split), clause);
    }
    $("voyage-question-sub").textContent = w.sub;
    $("question-world-en").textContent = w.en;
    $("question-world-name").textContent = w.name;
    $("station-coordinate").textContent = t("voyage.stationCoordinate", {
      n: this.current + 1,
      name: this.chapters[this.current].name,
    });
    $("voyage-status").textContent = t("voyage.questionStatus");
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
      $("voyage-validation").textContent = t("voyage.submitOriginValidation");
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
        $("voyage-validation").textContent = t("voyage.submitHoursValidation", {
          max,
        });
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
    const w = worlds()[this.current],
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
      copyKey: "world",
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
    this.renderFlightCopy(data);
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
  renderFlightCopy(data) {
    document.documentElement.style.setProperty("--voyage-color", data.color);
    $("flight-origin").textContent = data.origin;
    $("flight-destination").textContent = data.destination;
    $("assigned-label").textContent = data.assigned;
    $("pool-label").textContent = t(
      data.reverse ? "voyage.poolLabelReverse" : "voyage.poolLabel",
    );
    $("station-coordinate").textContent = t("voyage.stationFlight", {
      n: data.index + 1,
      kind: t(data.reverse ? "voyage.rewind" : "voyage.leap"),
    });
    $("voyage-status").textContent = data.reverse
      ? t("voyage.gateOpenReverse", { weeks: fmt(data.count) })
      : t("voyage.gateOpen", {
          weeks: fmt(data.count),
          dest: data.destination,
        });
  }
  // Refresh the copy fields of an in-flight/arrived transaction, keeping all numbers.
  relocalizeFlight() {
    const d = this.savedFlight;
    if (!d) return;
    if (d.copyKey === "world") {
      const w = worlds()[d.index];
      Object.assign(d, {
        origin: w.origin,
        destination: w.destination,
        assigned: w.assigned,
        title: w.title,
        narration: w.narration,
      });
    } else if (d.copyKey === "rewind") {
      Object.assign(d, {
        origin: t("voyage.rewindOrigin"),
        destination: t("voyage.rewindDestination"),
        assigned: t("voyage.rewindAssigned"),
        narration: [
          t("voyage.rewindNarration.0"),
          t("voyage.rewindNarration.1"),
          t("voyage.rewindNarration.2"),
        ],
        title: t("voyage.rewindTitle"),
      });
    } else {
      Object.assign(d, {
        origin: t("voyage.reclaimOrigin"),
        destination: t("voyage.reclaimDestination"),
        assigned: t("voyage.reclaimAssigned"),
        narration: [
          t("voyage.reclaimNarration.0"),
          t("voyage.reclaimNarration.1", { hours: d.hours }),
          t("voyage.reclaimNarration.2"),
        ],
        title: t("voyage.reclaimTitle"),
      });
    }
  }
  setPhaseIfNeeded(phase) {
    if (this.phase !== phase) this.setPhase(phase);
  }
  renderFlight(p) {
    const d = this.savedFlight;
    if (!d) return;
    this.lastFlightP = p;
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
      ? recollections()[d.source][d.reverse ? 2 - memory : memory]
      : d.narration[flight < 0.298 ? 0 : flight < 0.701 ? 1 : 2];
    if ($("flight-narration").textContent !== caption)
      $("flight-narration").textContent = caption;
    $("flight-year-caption").textContent = t(
      d.reverse ? "voyage.yearCaptionReverse" : "voyage.yearCaption",
    );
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
    this.renderArrivalCopy();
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
        ? t("voyage.arrivalPaused")
        : t("voyage.arrivalCountdown", { seconds: remain });
      if (this.arrivalElapsed >= this.timings.arrival) {
        this.leaveArrival();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  renderArrivalCopy() {
    const d = this.savedFlight;
    if (!d) return;
    $("arrival-number").textContent = fmt(d.count);
    $("arrival-title").textContent =
      d.count === 0 ? t("voyage.zeroTitle") : d.title;
    $("arrival-eyebrow").textContent = this.reclaiming
      ? t("voyage.arrivalReclaimed")
      : d.reverse
        ? t("voyage.arrivalReturn")
        : t("voyage.arrivalEyebrow", {
            n: d.index + 1,
            assigned: d.assigned,
          });
    $("arrival-description").textContent = this.reclaiming
      ? t("voyage.arrivalReclaimDesc", {
          hours: d.hours,
          before: fmt(d.before),
          after: fmt(d.after),
        })
      : d.reverse
        ? t("voyage.arrivalReverseDesc")
        : t("voyage.arrivalDesc", {
            start: t(
              d.index === 0
                ? "voyage.arrivalStartFirst"
                : "voyage.arrivalStartNext",
            ),
            weeks: fmt(d.after),
            ending: t(
              d.index === 4
                ? "voyage.arrivalEndLast"
                : "voyage.arrivalEndNext",
            ),
          });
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
        return `<span style="flex:${val};background:${cat.color}" title="${t("voyage.allocationTitle", { name: cat.name, weeks: fmt(val) })}"></span>`;
      })
      .join("");
    const label = this.reclaiming
      ? t("voyage.continueReclaim")
      : d.reverse
        ? t("voyage.continueReverse")
        : d.index === 4
          ? t("voyage.continueFinish")
          : t("voyage.continueTo") + this.chapters[d.index + 1].name;
    $("continue-voyage").innerHTML = `${label} <span>→</span>`;
    $("voyage-status").textContent = t("voyage.arrivalStatus", {
      count: fmt(d.count),
      after: fmt(d.after),
    });
    this.updateProgress();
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
      color: worlds()[target].color,
      fromYear: year + this.state.life - this.state.age,
      toYear: year,
      origin: t("voyage.rewindOrigin"),
      destination: t("voyage.rewindDestination"),
      assigned: t("voyage.rewindAssigned"),
      narration: [
        t("voyage.rewindNarration.0"),
        t("voyage.rewindNarration.1"),
        t("voyage.rewindNarration.2"),
      ],
      title: t("voyage.rewindTitle"),
      copyKey: "rewind",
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
      origin: t("voyage.reclaimOrigin"),
      destination: t("voyage.reclaimDestination"),
      assigned: t("voyage.reclaimAssigned"),
      narration: [
        t("voyage.reclaimNarration.0"),
        t("voyage.reclaimNarration.1", { hours }),
        t("voyage.reclaimNarration.2"),
      ],
      title: t("voyage.reclaimTitle"),
      copyKey: "reclaim",
      reverse: true,
    });
  }
  updateProgress() {
    document.querySelectorAll("[data-station]").forEach((el, i) => {
      el.classList.toggle("visited", this.costs[i] !== null);
      el.classList.toggle("current", i === this.current);
    });
    $("voyage-distance").textContent = t("voyage.distance", {
      n: this.costs.filter((c) => c !== null).length,
    });
  }
  togglePause() {
    this.narrativePaused = !this.narrativePaused;

    this.onPause(this.narrativePaused);
    score.pause(this.narrativePaused);
    this.syncPause();
  }
  syncPause() {
    $("voyage-pause").textContent = t(
      this.narrativePaused ? "voyage.resumeVoyage" : "voyage.pauseVoyage",
    );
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
      $("play-text").textContent = t("app.continueJourney");
    }
  }
  finish() {
    this.resumeStep = 0;
    this.deactivate();
    this.onFinish();
  }
  // Language switch: re-render visible copy only. No state, timer or token changes.
  localize() {
    $("voyage-stations").innerHTML = worlds()
      .map((w, i) => `<i data-station="${i}" title="${w.name}"></i>`)
      .join("");
    this.updateProgress();
    this.syncAudio();
    this.syncPause();
    this.instrument.localize();
    if (!this.active) return;
    if (this.phase === "question") {
      this.renderQuestion(worlds()[this.current]);
    } else if (["departure", "flight"].includes(this.phase)) {
      this.relocalizeFlight();
      this.renderFlightCopy(this.savedFlight);
      this.renderFlight(this.lastFlightP ?? 0);
    } else if (this.phase === "arrival") {
      this.relocalizeFlight();
      this.renderArrivalCopy();
      this.renderFlight(1);
    }
  }
}

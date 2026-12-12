import { score } from "./score.js";
import { t, table } from "./i18n.js";
const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// One continuous gesture: scrub the sky directly or turn the graduated ring.
// The draft lives in the instrument; the journey only changes on departure.
export class Instrument {
  constructor(journey) {
    this.j = journey;
    const sky = $("expedition-space");
    sky.addEventListener("pointerdown", (e) => this.begin(e, true));
    sky.addEventListener("pointermove", (e) => this.move(e));
    sky.addEventListener("pointerup", (e) => {
      if (this.drag?.id !== e.pointerId) return;
      const go =
        this.active() && this.drag.lift && this.j.universe.answerCharge >= 0.99;
      this.cancelLift();
      if (go) this.release();
    });
    for (const event of ["pointercancel", "lostpointercapture"])
      sky.addEventListener(event, () => this.cancelLift());
    document.addEventListener(
      "keydown",
      (e) => {
        if (
          !this.active() ||
          e.altKey ||
          e.metaKey ||
          e.ctrlKey ||
          e.target.matches("input,button")
        )
          return;
        if (
          ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
        ) {
          e.preventDefault();
          e.stopPropagation();
          this.shift(["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1);
        } else if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) this.release();
        }
      },
      true,
    );
    $("expedition").addEventListener(
      "wheel",
      (e) => {
        if (!this.active() || e.ctrlKey || !e.deltaY) return;
        e.preventDefault();
        if (performance.now() - (this.wheeled || 0) < 80) return;
        this.wheeled = performance.now();
        this.shift(-Math.sign(e.deltaY));
      },
      { passive: false },
    );
  }
  active() {
    return this.j.active && this.j.phase === "question";
  }
  mount(i) {
    this.cancelLift();
    this.i = i;
    this.drag = null;
    this.field = i ? "hours" : "age";
    this.maxHours = this.j.available();
    const vals = this.j.preferred;
    this.touched = false;
    const input = (id, label, v, min, max, step, unit) =>
      `<label data-id="${id}"><span>${label}</span><input id="answer-${id}" type="number" inputmode="${step === 1 ? "numeric" : "decimal"}" aria-label="${label}" step="${step}" value="${v}" min="${min}" max="${max}"><span>${unit}</span></label>`;
    $("voyage-answers").innerHTML =
      `<div class="readout">${i ? input("hours", t("instrument.labelHours"), Math.min(this.maxHours, vals[["sleep", "work", "chores", "screen"][i - 1]]), 0, this.maxHours, 0.5, t("instrument.unitHours")) : input("age", t("instrument.labelAge"), vals.age, 1, 99, 1, t("instrument.unitYears")) + "<i>／</i>" + input("life", t("instrument.labelLife"), vals.life, 2, 100, 1, t("instrument.unitYears"))}</div>
 <div class="instrument"><button id="dial-minus" aria-label="${t("instrument.dialMinusLabel")}">−</button><div id="time-dial" role="slider" tabindex="0" aria-describedby="answer-hint"><canvas aria-hidden="true"></canvas></div><button id="dial-plus" aria-label="${t("instrument.dialPlusLabel")}">＋</button></div>
 <div id="answer-hint"></div>
 <button id="origin-depart" class="release"><span>${t("instrument.depart")}</span><b aria-hidden="true">⟶</b></button>`;
    this.el = $("time-dial");
    this.canvas = this.el.querySelector("canvas");
    this.el.onpointerdown = (e) => this.begin(e, false);
    this.el.onpointermove = (e) => this.move(e);
    this.el.onlostpointercapture = () => (this.drag = null);
    this.el.onkeydown = (e) => {
      if (["Home", "End"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        this.set(e.key === "Home" ? +this.input.min : +this.input.max);
      }
    };
    $("dial-minus").onclick = () => this.shift(-1);
    $("dial-plus").onclick = () => this.shift(1);
    for (const el of $("voyage-answers").querySelectorAll("input")) {
      const focus = () => {
        this.field = el.parentNode.dataset.id;
        this.refresh(false);
      };
      el.onfocus = () => {
        focus();
        el.select();
      };
      el.parentNode.onpointerdown = focus;
      el.oninput = () => this.refresh(true);
      el.onkeydown = (e) => {
        if (e.key === "Enter") this.release();
      };
    }
    $("origin-depart").onclick = () => this.release();
    this.resize?.disconnect();
    this.resize = new ResizeObserver(() => this.paint());
    this.resize.observe(this.el);
    this.refresh(false);
  }
  // Relabel the mounted instrument without rebuilding inputs or losing values.
  localize() {
    if (!this.el || !$("voyage-answers")) return;
    const pairs = {
      hours: ["instrument.labelHours", "instrument.unitHours"],
      age: ["instrument.labelAge", "instrument.unitYears"],
      life: ["instrument.labelLife", "instrument.unitYears"],
    };
    for (const label of $("voyage-answers").querySelectorAll("label")) {
      const pair = pairs[label.dataset.id];
      if (!pair) continue;
      const spans = label.querySelectorAll("span");
      spans[0].textContent = t(pair[0]);
      spans[1].textContent = t(pair[1]);
      label.querySelector("input").setAttribute("aria-label", t(pair[0]));
    }
    $("dial-minus").setAttribute("aria-label", t("instrument.dialMinusLabel"));
    $("dial-plus").setAttribute("aria-label", t("instrument.dialPlusLabel"));
    $("origin-depart").querySelector("span").textContent = t("instrument.depart");
    this.refresh(false);
  }
  get input() {
    return $("answer-" + this.field);
  }
  get ratio() {
    return clamp(
      (+this.input.value - this.input.min) /
        (+this.input.max - this.input.min || 1),
      0,
      1,
    );
  }
  begin(e, sky) {
    if (!this.active() || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    this.drag = {
      id: e.pointerId,
      sky,
      x: e.clientX,
      y: e.clientY,
      ratio: this.ratio,
    };
    if (!sky) this.move(e);
  }
  cancelLift() {
    this.drag = null;
    this.j.universe.setAnswerCharge(0);
    $("launch-cue").hidden = true;
    $("expedition").classList.remove("lifting");
  }
  move(e) {
    if (!this.active() || e.pointerId !== this.drag?.id) return;
    const dx = e.clientX - this.drag.x,
      dy = this.drag.y - e.clientY;
    if (this.drag.sky) {
      if (!this.drag.axis && Math.hypot(dx, dy) > 9)
        this.drag.axis = Math.abs(dx) > Math.abs(dy) * 0.88 ? "time" : "lift";
      if (!this.drag.axis) return;
      if (this.drag.axis === "lift") {
        const charge = clamp(
          dy /
            Math.min(122, innerHeight * 0.15, Math.max(54, this.drag.y * 0.68)),
          0,
          1,
        );
        if (charge === 1 && this.j.universe.answerCharge < 1) score.touch(11);
        this.drag.lift = true;
        this.j.universe.setAnswerCharge(charge);
        const cue = $("launch-cue");
        cue.hidden = charge < 0.03;
        cue.textContent = charge === 1 ? t("instrument.liftReady") : t("instrument.liftCue");
        cue.style.setProperty("--progress", `${charge * 360}deg`);
        $("expedition").classList.toggle("lifting", charge > 0.25);
        return;
      }
    }
    const r = this.el.getBoundingClientRect();
    const u = this.drag.sky
      ? this.drag.ratio +
        (e.clientX - this.drag.x) /
          Math.min(innerWidth * 0.68, innerHeight * 0.8)
      : (e.clientX - r.left) / r.width;
    this.set(
      +this.input.min + clamp(u, 0, 1) * (this.input.max - this.input.min),
    );
  }
  shift(dir) {
    this.set(+this.input.value + dir * this.input.step);
  }
  set(num) {
    const el = this.input;
    const v = clamp(Math.round(num / el.step) * el.step, +el.min, +el.max);
    if (v === +el.value) return;
    el.value = v;
    if (!this.i) {
      const a = $("answer-age"),
        l = $("answer-life");
      if (+a.value >= +l.value) {
        if (this.field === "age") l.value = +a.value + 1;
        else a.value = +l.value - 1;
      }
    }
    this.refresh(true);
  }
  refresh(feedback) {
    const el = this.input;
    for (const label of $("voyage-answers").querySelectorAll("label"))
      label.classList.toggle("dial-active", label.dataset.id === this.field);
    const value = +el.value;
    const unit = t(this.i ? "instrument.unitAriaHours" : "instrument.unitAriaYears");
    const name = el.getAttribute("aria-label");
    for (const [key, val] of Object.entries({
      label: name,
      valuemin: el.min,
      valuemax: el.max,
      valuenow: clamp(value, +el.min, +el.max),
      valuetext: `${value} ${unit}`,
    }))
      this.el.setAttribute("aria-" + key, val);
    const u = this.ratio;
    this.j.universe.dialValue = u;
    this.j.universe.invalidate();
    if (feedback) {
      this.touched = true;
      score.touch(Math.round(u * 12));
    }
    $("dial-minus").disabled = value <= +el.min;
    $("dial-plus").disabled = value >= +el.max;
    $("voyage-validation").textContent = "";
    const hint = $("answer-hint");
    const contextual =
      this.field === "life"
        ? t("instrument.contextualLife")
        : table("instrument.guide")[this.i];
    hint.textContent =
      this.i && this.maxHours === 0
        ? t("instrument.hintExhausted")
        : this.touched
          ? this.i
            ? t("instrument.hintHours", {
                left: Math.max(0, this.maxHours - value),
              })
            : t("instrument.hintYears", {
                left: Math.max(0, $("answer-life").value - $("answer-age").value),
              })
          : t("instrument.hintGuide", { context: contextual });
    hint.classList.toggle("guiding", !this.touched);
    this.paint();
  }
  paint() {
    const w = this.canvas.clientWidth,
      H = this.canvas.clientHeight;
    if (!w || !H) return;
    const c = this.canvas.getContext("2d"),
      dpr = Math.min(2, devicePixelRatio);
    this.canvas.width = w * dpr;
    this.canvas.height = H * dpr;
    c.scale(dpr, dpr);
    const y = (u) => H * 0.3 + (u - 0.5) ** 2 * H * 0.84;
    const v = this.ratio;
    const count = (this.input.max - this.input.min) / this.input.step || 1;
    const color = getComputedStyle(document.documentElement).getPropertyValue(
      "--voyage-color",
    );
    const active = v * w;
    c.beginPath();
    for (let k = 0; k <= 90; k++) c.lineTo((k * w) / 90, y(k / 90));
    c.strokeStyle = "#ffffff45";
    c.stroke();
    c.fillStyle = color;
    for (let k = 0; k <= count; k++) {
      const u = k / count,
        x = u * w;
      const major = k % 5 === 0 || k === count;
      c.globalAlpha = (u <= v ? 0.95 : 0.44) * (major ? 1 : 0.74);
      c.fillRect(x, y(u) + 4, 1, major ? 12 : 5);
    }
    c.globalAlpha = 1;
    c.shadowColor = color;
    c.shadowBlur = 12;
    c.strokeStyle = color;
    c.lineWidth = 1.4;
    c.beginPath();
    for (let k = 0; k <= 90; k++) {
      let u = (k * v) / 90;
      c.lineTo(w * u, y(u));
    }
    c.stroke();
    c.fillStyle = "#fff7e3";
    c.beginPath();
    c.arc(clamp(active, 5, w - 5), y(v), 4.6, 0, Math.PI * 2);
    c.fill();
    c.fill();
  }
  release() {
    if (!this.active()) return;
    this.cancelLift();
    if (!this.i) this.j.submitOrigin();
    else if (this.input.value === "")
      $("voyage-validation").textContent = t("instrument.emptyValidation");
    else this.j.submit(+this.input.value);
  }
}

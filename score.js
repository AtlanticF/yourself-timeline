import { stride, travelClock } from "./flight-rail.js";
// 6/8, dotted quarter = 48. The transport and its reverb span every scene cut.
const harmony = [
  [38, 45, 52, 53, 57, 64],
  [34, 41, 48, 53, 57, 62],
  [41, 48, 52, 55, 60, 64],
  [36, 43, 50, 52, 55, 62],
  [31, 43, 50, 53, 58, 65],
  [34, 41, 48, 53, 60, 65],
  [38, 45, 50, 53, 57, 64],
  [36, 43, 50, 55, 60, 67],
];
const theme = [
  74, 0, 0, 69, 72, 0, 65, 0, 0, 0, 64, 65, 69, 0, 72, 76, 0, 0, 74, 0, 0, 67,
  0, 0, 70, 0, 0, 74, 77, 0, 76, 0, 72, 69, 0, 0, 65, 0, 69, 74, 0, 76, 79, 0,
  0, 76, 0, 0,
];
const step = 5 / 12;
class Score {
  constructor() {
    this.phase = "intro";
    this.part = 0;
    this.beat = 0;
    document.addEventListener("visibilitychange", () => this.transport());
  }
  init() {
    const c = (this.ctx = new (
      window.AudioContext || window.webkitAudioContext
    )());
    this.bus = c.createGain();
    this.bus.gain.value = 0.68;
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -17;
    limit.knee.value = 12;
    limit.ratio.value = 4;
    this.bus.connect(limit).connect(c.destination);
    // Generate a diffuse stereo hall; reflections fade independently in each ear.
    this.hall = c.createConvolver();
    const ir = c.createBuffer(2, c.sampleRate * 5, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const a = ir.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < a.length; i++) {
        last = last * 0.69 + (Math.random() - 0.5) * 0.31;
        a[i] = last * Math.pow(1 - i / a.length, 3.2) * Math.min(1, i / 1450);
      }
    }
    this.hall.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.84;
    this.hall.connect(wet).connect(this.bus);
    this.echo = c.createDelay(2);
    this.echo.delayTime.value = step * 1.5;
    const feedback = c.createGain();
    feedback.gain.value = 0.29;
    const lp = c.createBiquadFilter();
    lp.frequency.value = 2600;
    this.echo.connect(lp).connect(feedback);
    feedback.connect(this.echo);
    feedback.connect(this.bus);
    feedback.connect(this.hall);
    this.next = c.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 65);
  }
  async enable(on) {
    if (!this.ctx && on) this.init();
    this.enabled = on;
    await this.transport();
  }
  pause(value) {
    this.paused = value;
    this.transport();
  }
  async transport() {
    if (!this.ctx) return;
    if (this.enabled && !this.paused && !document.hidden) {
      await this.ctx.resume();
      this.schedule();
    } else await this.ctx.suspend();
  }
  note(midi, at, level, duration, pan = 0, type = "felt") {
    const c = this.ctx;
    if (!this.enabled || !c || this.paused || document.hidden) return;
    const stereo = c.createStereoPanner();
    stereo.pan.value = pan;
    stereo.connect(this.bus);
    stereo.connect(this.hall);
    if (type !== "strings") stereo.connect(this.echo);
    const partials =
      type === "strings"
        ? [
            [1, 0.64],
            [1.003, 0.39],
            [2, 0.14],
            [3.002, 0.06],
          ]
        : type === "glass"
          ? [
              [1, 1],
              [2.012, 0.24],
              [4.08, 0.096],
            ]
          : [
              [1, 1],
              [2, 0.24],
              [3.003, 0.14],
              [5.011, 0.03],
            ];
    for (const [freq, gain] of partials) {
      const osc = c.createOscillator(),
        amp = c.createGain();
      const end = at + duration / Math.sqrt(freq);
      const attack =
        type === "strings" ? 1.55 : type === "glass" ? 0.038 : 0.008;
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12) * freq;
      amp.gain.setValueAtTime(0.000001, at);
      amp.gain.linearRampToValueAtTime(
        level * gain,
        at + Math.min(attack, (end - at) * 0.38),
      );
      amp.gain.exponentialRampToValueAtTime(0.000001, end);
      osc.connect(amp).connect(stereo);
      osc.start(at);
      osc.stop(end + 0.03);
    }
  }
  schedule() {
    if (!this.ctx || !this.enabled || this.ctx.state !== "running") return;
    this.next = Math.max(this.ctx.currentTime, this.next);
    while (this.next < this.ctx.currentTime + 0.36) {
      const i = this.beat++,
        k = i % 12,
        bar = Math.floor(i / 12),
        ch = harmony[bar % 8],
        at = this.next;
      if (!k)
        ch.slice(0, 5).forEach((m, j) =>
          this.note(m, at + j * 0.105, 0.029, 10.5, (j - 2) * 0.32, "strings"),
        );
      if (k % 3 === 0) {
        this.note(ch[k === 0 ? 0 : 1] + 12, at, 0.035, 4.1, -0.28);
        this.note(k % 6 ? 94 : 91, at, 0.005, 0.12, k % 6 ? 0.44 : -0.44);
      }
      if (k % 2 === 0 || this.flying) {
        let j = [2, 4, 5, 3, 4, 5, 2, 3, 5, 3, 4, 5][k];
        this.note(
          ch[j] + (k % 2 ? 12 : 0),
          at + 0.027,
          0.022,
          3.9,
          0.42 * Math.cos(i * 0.78),
          "glass",
        );
      }
      const m = theme[(i + 12 * Math.floor(bar / 8)) % theme.length];
      if (m)
        this.note(
          m,
          at + 0.016,
          0.047,
          4.5,
          -0.19,
          this.part === 1 ? "glass" : "felt",
        );
      this.next += step;
    }
  }
  touch(index) {
    const c = this.ctx;
    if (!this.enabled || this.paused || c.currentTime - this.lastTouch < 0.115)
      return;
    this.lastTouch = c.currentTime;
    this.note(
      [62, 64, 65, 67, 69, 72, 74, 76, 77, 79, 81, 84, 86][index % 13],
      c.currentTime,
      0.039,
      2.9,
      0.35 * Math.sin(index),
      "glass",
    );
  }
  scene(i, phase) {
    this.phase = phase;
    this.part = i;
    if (phase === "arrival") this.touch(6 + i);
  }
  flight(reverse) {
    this.flying = true;
    this.cueIndex = 0;
    this.lastStep = 0;
    this.direction = reverse ? -1 : 1;
    if (!this.enabled) return;
    const notes = [50, 57, 62, 64, 69, 74, 76];
    if (reverse) notes.reverse();
    notes.forEach((n, i) =>
      this.note(
        n,
        this.ctx.currentTime + i * 0.136,
        0.039,
        5.5,
        i / 4 - 0.76,
        "glass",
      ),
    );
  }
  // Cue to the actual camera, not a timeout: muted, paused and skipped
  // passages must never fire a late tick over the next question.
  flyBy(p, world) {
    const { run, flight: progress } = travelClock(p);
    const beat = Math.floor(stride(run));
    if (beat > this.lastStep && beat <= 10) {
      this.lastStep = beat;
      if (this.enabled && !this.paused && this.ctx) {
        const at = this.ctx.currentTime,
          sign = beat % 2 ? -0.32 : 0.32;
        const volume = 0.051 * Math.min(1, (11 - beat) * 0.37);
        this.note([34, 46, 37, 33, 43][world], at, volume, 0.175, sign, "felt");
        this.note(
          [61, 81, 55, 64, 74][world],
          at + 0.013,
          volume * 0.25,
          0.107,
          sign,
          "felt",
        );
        if (beat === 9) this.sweep(sign, 1.48);
      }
    }
    const cues = [
      0.214, 0.288, 0.346, 0.433, 0.483, 0.545, 0.678, 0.771, 0.895,
    ];
    if (!(progress >= cues[this.cueIndex])) return;
    const i = this.cueIndex++;
    if (!this.flying || !this.enabled || this.paused || !this.ctx) return;
    const at = this.ctx.currentTime;
    const sign = (i % 2 ? -1 : 1) * this.direction;
    if (i < 4) {
      this.note(i % 2 ? 84 : 86, at, 0.013, 0.146, sign * 0.58, "felt");
      if (i === 2) this.note(62, at, 0.045, 3.9, 0.08, "glass");
    } else if (i === 4 || i === 6) {
      this.sweep(sign, i === 4 ? 0.77 : 0.51);
    } else if (i === 5) {
      this.note(38, at, 0.064, 3.15, 0, "felt");
      this.note(69, at, 0.028, 3.8, 0.47, "glass");
    } else {
      this.note(i === 7 ? 76 : 81, at, 0.029, 3.5, sign * 0.41, "glass");
    }
  }
  sweep(sign, duration) {
    const c = this.ctx,
      now = c.currentTime;
    if (!this.wind) {
      this.wind = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const f = this.wind.getChannelData(0);
      for (let i = 0; i < f.length; i++) f[i] = 2 * Math.random() - 1;
    }
    const source = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      amp = c.createGain(),
      pan = c.createStereoPanner();
    source.buffer = this.wind;
    filter.type = "bandpass";
    filter.Q.value = 0.87;
    filter.frequency.setValueAtTime(185, now);
    filter.frequency.exponentialRampToValueAtTime(1940, now + duration * 0.65);
    filter.frequency.exponentialRampToValueAtTime(88, now + duration);
    pan.pan.setValueAtTime(-sign * 0.73, now);
    pan.pan.linearRampToValueAtTime(sign * 0.82, now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(0.151, now + duration * 0.67);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(amp).connect(pan);
    pan.connect(this.bus);
    pan.connect(this.hall);
    source.start(now);
    source.stop(now + duration);
    this.air = amp;
  }
  endFlight() {
    if (this.air) {
      const now = this.ctx.currentTime;
      this.air.gain.cancelScheduledValues(now);
      this.air.gain.setTargetAtTime(0.0001, now, 0.028);
      this.air = null;
    }
    this.flying = false;
  }
}
export const score = new Score();

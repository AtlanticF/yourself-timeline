import { FirstPerson } from "./first-person.js";
import { WeekLens, lensUniforms, crystalVertex, cloudBank } from "./lens.js";
import { shutter, aperture } from "./passage.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { makeGalaxy, spiral } from "./galaxy.js";
import { OrbitShot } from "./orbit-shot.js";
import * as THREE from "three";
import { TimeTunnel } from "./time-tunnel.js";
import { t } from "./i18n.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const TAU = Math.PI * 2;
const CHAPTERS = [
  {
    get name() { return t("scene.chapters.0"); },
    en: "THE ORBIT OF A LIFE",
    color: "#e6b582",
    camera: [1.5, 4.5, 25],
    size: 0.048,
  },
  {
    get name() { return t("scene.chapters.1"); },
    en: "A SEA BENEATH CONSCIOUSNESS",
    color: "#73b8d8",
    camera: [1, 12, 24],
    size: 0.048,
  },
  {
    get name() { return t("scene.chapters.2"); },
    en: "THE WEIGHT OF OUR DAYS",
    color: "#d4a57d",
    camera: [10, 6, 25],
    size: 0.045,
  },
  {
    get name() { return t("scene.chapters.3"); },
    en: "THE THREADS THAT MAKE A LIFE",
    color: "#bd9cd8",
    camera: [4, 3, 25],
    size: 0.05,
  },
  {
    get name() { return t("scene.chapters.4"); },
    en: "ON THE EDGE OF ATTENTION",
    color: "#d18caa",
    camera: [0, 4, 25],
    size: 0.035,
  },
];
const CLUSTERS = [
  new THREE.Vector3(-4.7, 2.5, 0.2),
  new THREE.Vector3(-3.7, -2.7, 1),
  new THREE.Vector3(0.1, 3.2, -1.3),
  new THREE.Vector3(4.3, 2, 0.3),
  new THREE.Vector3(4.5, -2.5, -0.5),
  new THREE.Vector3(0.1, -2.1, 2.4),
];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = THREE.MathUtils.lerp;
export class Universe {
  constructor({ canvas, getState, onSelect, onReady, onError }) {
    Object.assign(this, { canvas, getState, onSelect, onReady, onError });
    this.mobile = matchMedia("(max-width: 760px)").matches;
    this.elapsed = 0;
    this.last = 0;
    this.dirty = true;
    this.immersive = false;
    this.ready = false;
    this.failed = false;
    this.morphStart = -3;
    this.morphDuration = 2.35;
    this.stageKey = "";
    this.signature = "";
    this.geometryKey = "";
    this.selection = -1;
    this.sizeValue = 0.026;
    this.sizeTarget = 0.026;
    this.energy = 0;
    this.transition = 0;
    this.pointer = new THREE.Vector2();
    this.pointerTarget = new THREE.Vector2();
    this.labels = [];
    this.count = 5200;
    this.seeds = Float32Array.from({ length: this.count * 4 }, (_, i) =>
      this.hash(i + 7),
    );
    this.layout = new THREE.Vector3();
    this.rotationOffset = new THREE.Vector2();
    try {
      this.init();
    } catch (e) {
      console.warn("The 3D universe could not start.", e);
      this.failed = true;
      this.onError(e);
    }
  }
  hash(n) {
    return THREE.MathUtils.euclideanModulo(
      Math.sin(n * 127.1 + 311.7) * 43758.5453,
      1,
    );
  }
  init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor("#05070c", 1);
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.mobile ? 1.5 : 1.65),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2("#05070c", 0.004);
    this.camera = new THREE.PerspectiveCamera(
      43,
      innerWidth / innerHeight,
      0.1,
      220,
    );
    this.camera.position.set(0, 4, 26);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.sculpture = new THREE.Group();
    this.root.add(this.sculpture);
    this.color = new THREE.Color("#e6b582");
    this.targetColor = this.color.clone();
    this.orbitShot = new OrbitShot();
    this.runner = new FirstPerson(this.orbitShot);
    this.makeStars();
    this.makeFlight();
    this.makeNebula();

    this.makeWeeks();
    this.lens = new WeekLens(this);
    this.timeTunnel = new TimeTunnel(this.scene, this.camera, this.mobile);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(innerWidth, innerHeight),
      0.46,
      0.48,
      0.95,
    );
    this.composer.addPass(this.bloom);
    this.shutter = new ShaderPass(shutter);
    this.shutter.enabled = false;
    this.composer.addPass(this.shutter);
    this.composer.addPass(new OutputPass());
    this.iris = new ShaderPass(aperture);
    this.iris.enabled = false;
    this.composer.addPass(this.iris);
    this.preview = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.iris.uniforms.land.value = this.preview.texture;
    this.controls = new OrbitControls(
      this.camera,
      document.getElementById("scene-hitarea"),
    );
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.065,
      enablePan: false,
      minDistance: 8,
      maxDistance: 44,
      rotateSpeed: 0.45,
      zoomSpeed: 0.5,
      autoRotate: true,
      autoRotateSpeed: 0.17,
    });
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI - 0.2;
    this.controls.addEventListener("start", () => {
      this.dragging = true;
      this.cameraTween = null;
      this.dirty = true;
      this.hideTooltip();
    });
    this.controls.addEventListener("end", () => {
      this.dragging = false;
      this.dirty = true;
    });
    this.controls.addEventListener("change", () => {
      this.dirty = true;
    });
    this.interaction = document.getElementById("scene-hitarea");
    this.bindInteractions();
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.failed = true;
      this.onError(new Error("WebGL context lost"));
    });
    this.canvas.addEventListener("webglcontextrestored", () =>
      location.reload(),
    );
    this.resize();
    this.sync();
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }
  makeStars() {
    const n = this.mobile ? 4200 : 11500,
      pos = new Float32Array(n * 3),
      size = new Float32Array(n),
      color = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = this.hash(i * 5) * TAU,
        z = this.hash(i * 5 + 1) * 2 - 1,
        r = 45 + this.hash(i * 5 + 2) * 95,
        s = Math.sqrt(1 - z * z);
      pos.set([Math.cos(a) * s * r, Math.sin(a) * s * r, z * r], i * 3);
      size[i] = 0.14 + Math.pow(this.hash(i * 5 + 3), 6) * 1.9;
      const c = new THREE.Color().setHSL(
        0.57 + this.hash(i) * 0.14,
        0.14 + this.hash(i + 4) * 0.18,
        0.47 + this.hash(i + 8) * 0.4,
      );
      color.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
    this.starMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDpr: { value: this.renderer.getPixelRatio() },
        uWarp: { value: 0 },
      },
      vertexShader: `attribute float aSize;attribute vec3 color;varying vec3 vColor;uniform float uTime,uDpr,uWarp;void main(){vColor=color;vec3 p=position;p.z+=sin(uTime*.018+position.x)*.15;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*(170./max(5.,-mv.z)),.55,4.)*uDpr*(1.+uWarp*.5);}`,
      fragmentShader: `varying vec3 vColor;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float core=exp(-d*d*24.);float halo=exp(-d*7.)*.15;gl_FragColor=vec4(vColor*(core+halo)*1.6,clamp((core+halo)*.85,0.,1.));}`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(geo, this.starMaterial);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }
  makeFlight() {
    // Camera-space filaments briefly reveal forward motion during chapter travel.
    const count = this.mobile ? 110 : 260;
    const positions = new Float32Array(count * 6),
      seeds = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const seed = [
        this.hash(i + 90) * TAU,
        2 + this.hash(i + 180) * 28,
        this.hash(i + 270),
      ];
      positions[i * 6 + 5] = -1;
      seeds.set(seed, i * 6);
      seeds.set(seed, i * 6 + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
    this.flightMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWarp: { value: 0 },
        uColor: { value: this.color },
      },
      vertexShader: `attribute vec3 aSeed;uniform float uTime,uWarp;void main(){float z=-4.-mod(aSeed.z*90.-uTime*25.,90.);vec3 p=vec3(cos(aSeed.x)*aSeed.y,sin(aSeed.x)*aSeed.y,z+position.z*uWarp*7.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uWarp;uniform vec3 uColor;void main(){gl_FragColor=vec4(uColor*1.15,uWarp*.13);}`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flight = new THREE.LineSegments(geometry, this.flightMaterial);
    this.flight.frustumCulled = false;
    this.camera.add(this.flight);
    this.scene.add(this.camera);
  }
  makeNebula() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const dx = (x - 64) / 64,
          dy = (y - 64) / 64,
          r = Math.sqrt(dx * dx + dy * dy),
          n =
            (Math.sin(x * 0.13 + Math.sin(y * 0.09) * 2) *
              Math.cos(y * 0.1 + x * 0.03) +
              2) *
            0.33;
        const i = (y * 128 + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
        image.data[i + 3] = Math.max(0, 1 - r) ** 2 * n * 255;
      }
    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    this.nebula = new THREE.Group();
    for (let i = 0; i < (this.mobile ? 25 : 52); i++) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        color: i % 3 === 0 ? "#6d798f" : i % 3 === 1 ? "#9a6b68" : "#756388",
        transparent: true,
        opacity: 0.006 + this.hash(i) * 0.009,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const a = i * 0.55,
        r = 12 + this.hash(i + 2) * 24;
      sprite.position.set(
        Math.cos(a) * r,
        Math.sin(a) * r * 0.45,
        -18 - this.hash(i + 4) * 32,
      );
      const scale = 14 + this.hash(i + 1) * 20;
      sprite.scale.set(scale * 1.7, scale, 1);
      sprite.material.rotation = i * 0.73;
      this.nebula.add(sprite);
    }
    this.scene.add(this.nebula);
  }
  makeWeeks() {
    const base = new THREE.OctahedronGeometry(1, 0);
    this.weekGeometry = new THREE.InstancedBufferGeometry();
    this.weekGeometry.index = base.index;
    this.weekGeometry.attributes.position = base.attributes.position;
    this.weekGeometry.attributes.normal = base.attributes.normal;
    this.from = new Float32Array(this.count * 3);
    this.to = new Float32Array(this.count * 3);
    this.weekColors = new Float32Array(this.count * 3);
    this.cats = new Float32Array(this.count);
    const rand = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      const a = this.seeds[i * 4] * TAU,
        r = 2.5 + this.seeds[i * 4 + 1] * 5.7;
      const y = (this.seeds[i * 4 + 2] - 0.5) * 0.22;
      this.to.set([Math.cos(a) * r, y, Math.sin(a) * r * 0.75], i * 3);
      rand.set(
        [this.seeds[i * 4], this.seeds[i * 4 + 1], this.seeds[i * 4 + 2]],
        i * 3,
      );
    }
    this.from.set(this.to);
    for (const [name, data, size] of [
      ["aFrom", this.from, 3],
      ["aTarget", this.to, 3],
      ["aColor", this.weekColors, 3],
      ["aCategory", this.cats, 1],
      ["aSeed", rand, 3],
    ])
      this.weekGeometry.setAttribute(
        name,
        new THREE.InstancedBufferAttribute(data, size),
      );
    this.weekGeometry.instanceCount = 4264;
    this.weekMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 1 },
        ...lensUniforms(),
        uSize: { value: 0.027 },
        uSelected: { value: -1 },
        uResult: { value: 0 },
        uColor: { value: this.color },
        uPulse: { value: 0 },
        uMode: { value: 0 },
      },
      vertexShader: crystalVertex,
      fragmentShader: `varying vec3 vColor,vNormal;varying float vAlpha;uniform float uPulse;void main(){float light=.5+.5*abs(dot(normalize(vNormal),normalize(vec3(.4,.7,1.))));gl_FragColor=vec4(vColor*(.9+light*1.7+uPulse*.8),vAlpha);}`,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    this.weeks = new THREE.Mesh(this.weekGeometry, this.weekMaterial);
    this.weeks.frustumCulled = false;
    this.sculpture.add(this.weeks);
  }
  sync() {
    if (this.failed || !this.renderer) return;
    const s = this.getState();
    const selected =
      s.mode === "result" && s.selected !== null ? s.selected : -1;
    if (selected !== this.selection) {
      this.selection = selected;
      if (this.lens.pin >= 0 && this.cats[this.lens.pin] !== selected)
        this.lens.reset();
      this.weekMaterial.uniforms.uSelected.value = selected;
      this.pulseAt = this.elapsed;
      this.dirty = true;
    }
    const key =
      s.mode === "intro"
        ? "intro"
        : s.mode === "result"
          ? "result"
          : `step-${s.step}`;
    const sig = [
      key,
      s.age,
      s.life,
      s.sleep,
      s.work,
      s.chores,
      s.screen,
      s.view,
      s.sceneWeeks,
    ].join("|");
    if (sig === this.signature) {
      this.dirty = true;
      return;
    }
    this.signature = sig;
    this.lens.reset();
    if (key !== this.stageKey) {
      this.stageKey = key;
      this.changeChapter(s, key);
    }
    const factor = this.morphFactor(s);
    for (let i = 0; i < this.from.length; i++)
      this.from[i] = lerp(this.from[i], this.to[i], factor);
    const d = s.distribution;
    const shapeCount =
      this.journeyActive && s.mode !== "result" && s.sceneWeeks != null
        ? Math.max(0, Math.min(this.count, s.sceneWeeks))
        : d.total;

    const closing = s.mode === "result" && s.view === "film";
    if (closing && !this.galaxy) {
      this.galaxy = makeGalaxy(
        this.hash,
        this.mobile,
        this.weekMaterial.uniforms,
      );
      this.sculpture.add(this.galaxy);
    }
    if (this.galaxy) this.galaxy.visible = closing;
    if (s.mode === "result" && s.view === "orbit" && !this.clouds) {
      this.clouds = cloudBank(
        CLUSTERS,
        s.categories,
        this.orbitShot.u.field.value,
        this.weekMaterial.uniforms,
      );
      this.sculpture.add(this.clouds);
    }
    if (this.clouds) {
      this.clouds.visible = s.mode === "result" && s.view === "orbit";
      this.clouds.children.forEach((c, i) => (c.visible = d.values[i] > 0));
    }

    if (s.mode === "result")
      this.sizeTarget = closing ? 0.018 : s.view === "grid" ? 0.048 : 0.039;
    let cat = 0,
      boundary = d.values[0];
    for (let i = 0; i < this.count; i++) {
      while (i >= boundary && cat < 5) {
        cat++;
        boundary += d.values[cat];
      }
      const seed = i * 4,
        a = this.seeds[seed] * TAU,
        b = this.seeds[seed + 1],
        c = this.seeds[seed + 2],
        z = this.seeds[seed + 3];
      let x = 0,
        y = 0,
        depth = 0;
      if (s.mode === "result") {
        if (closing) {
          [x, y, depth] = spiral(
            0.12 + 6.75 * b,
            i % 3,
            (z - c) * 0.51,
            (a / TAU - 0.5) * 0.33,
          );
        } else if (s.view === "grid") {
          const row = Math.floor(i / 52);
          x = ((i % 52) - 25.5) * 0.23;
          y = (s.life * 0.5 - row) * 0.13;
          depth = (cat - 2.5) * 0.09 + Math.sin(i * 0.12) * 0.02;
        } else {
          const center = CLUSTERS[cat],
            radius = Math.pow(b, 0.81) * 1.85;
          const theta =
            radius * 3.25 + ((i % 3) * TAU) / 3 + (c - z) * 1.58 + cat;
          const X = Math.cos(theta) * radius,
            Y = Math.sin(theta) * radius * 0.64 + (a / TAU - 0.5) * 0.46;
          const tilt = (cat % 2 === 0 ? 1 : -1) * 0.47;
          x = center.x + X * Math.cos(tilt) - Y * Math.sin(tilt);
          y = center.y + Y * Math.cos(tilt) + X * Math.sin(tilt);
          depth =
            center.z +
            (z - 0.5) * radius * 0.8 +
            Math.sin(theta) * radius * 0.37;
        }
      } else if (s.mode === "intro" || s.step === 4) {
        const r = 3.32 + Math.pow(b, 1.15) * 4.4;
        x = Math.cos(a) * r;
        y = (c - 0.5) * (0.12 + r * 0.025);
        depth = Math.sin(a) * r * 0.8;
      } else if (s.step === 0) {
        const phi = Math.acos(2 * c - 1),
          r =
            4 +
            (s.life - s.age) * 0.009 +
            Math.sin(a * 3) * 0.12 +
            (b - 0.5) * 0.2;
        x = Math.cos(a) * Math.sin(phi) * r;
        y = Math.cos(phi) * r;
        depth = Math.sin(a) * Math.sin(phi) * r;
      } else if (s.step === 1) {
        x = (b - 0.5) * 13;
        depth = (c - 0.5) * 10;
        y =
          Math.sin(x * 0.65 + depth * 0.35) * (0.3 + s.sleep * 0.07) +
          Math.cos(depth * 0.8) * (0.2 + s.sleep * 0.045) +
          (z - 0.5) * 0.18;
      } else if (s.step === 2) {
        const column = i % 121,
          gx = column % 11,
          gz = Math.floor(column / 11);
        x = (gx - 5) * 0.88;
        depth = (gz - 5) * 0.85;
        const level = Math.floor(i / 121);
        y =
          (level / (Math.max(1, shapeCount) / 121) - 0.5) *
            (4 + s.work * 0.56) +
          Math.sin(gx * 0.8) * 0.4;
      } else if (s.step === 3) {
        const strand = i % 3,
          t = i / Math.max(1, shapeCount),
          ang = t * TAU * (2 + s.chores * 0.5) + (strand * TAU) / 3,
          r = 2.3 + s.chores * 0.25 + (b - 0.5) * 0.45;
        x = Math.cos(ang) * r;
        y = (t - 0.5) * 11;
        depth = Math.sin(ang) * r;
      }
      this.to.set([x, y, depth], i * 3);
      this.cats[i] = cat;
      const col =
        s.mode === "result"
          ? new THREE.Color(s.categories[cat].color)
          : this.targetColor.clone();
      if (s.mode !== "result") {
        const f = 0.6 + b * 0.7;
        col.multiplyScalar(f);
        if (s.mode === "step" && s.step === 0 && i < d.values[0])
          col.set("#707789");
      }
      this.weekColors.set([col.r, col.g, col.b], i * 3);
    }
    this.weekGeometry.instanceCount = shapeCount;
    for (const a of ["aFrom", "aTarget", "aColor", "aCategory"])
      this.weekGeometry.getAttribute(a).needsUpdate = true;
    this.morphStart = this.elapsed;
    this.weekMaterial.uniforms.uMorph.value = s.paused ? 1 : 0;
    this.weekMaterial.uniforms.uResult.value = s.mode === "result" ? 1 : 0;
    this.weekMaterial.uniforms.uMode.value =
      s.mode === "step" ? s.step + 1 : s.mode === "result" ? 6 : 0;

    this.buildLabels(s);
    this.updateRegion();
    this.pulseAt = this.elapsed;
    this.dirty = true;
    this.updateAccessible(s, d);
  }
  updateAccessible(s, d) {
    const accessible =
      t("scene.accessible", { total: d.total }) +
      s.categories
        .map((cat, i) =>
          t("scene.accessibleItem", { name: cat.name, weeks: d.values[i] }),
        )
        .join(t("scene.accessibleJoin"));
    document
      .getElementById("result-hitarea")
      .setAttribute("aria-label", accessible + t("scene.accessibleHint"));
  }
  chapterConfig(s) {
    return s.mode === "intro"
      ? {
          name: t("scene.introName"),
          en: "BEYOND THE EVENT HORIZON",
          color: "#e6b582",
          camera: [0, 4.3, 26],
          size: 0.027,
        }
      : s.mode === "result"
        ? {
            name: t("scene.resultName"),
            en: "A UNIVERSE THAT IS ONLY YOURS",
            color: "#d7b08f",
            camera: [0, 2.5, 26],
            size: 0.055,
          }
        : CHAPTERS[s.step];
  }
  applyChapterLabel(config) {
    document.getElementById("scene-name").textContent = config.name;
    document.getElementById("scene-en").textContent = config.en;
    document.getElementById("immersive-chapter").textContent = config.en;
  }
  // Re-translate every 3D-side label without touching geometry or the camera.
  localize() {
    const s = this.getState();
    this.applyChapterLabel(this.chapterConfig(s));
    this.buildLabels(s);
    this.updateAccessible(s, s.distribution);
    const hit = document.getElementById("immersive-hitarea");
    if (hit) hit.setAttribute("aria-label", t("scene.immersiveLabel"));
    this.lens?.localize();
    this.dirty = true;
  }
  changeChapter(s, key) {
    const config = this.chapterConfig(s);
    this.targetColor.set(config.color);
    this.sizeTarget = config.size;
    this.applyChapterLabel(config);
    this.cameraTween = {
      from: this.camera.position.clone(),
      to: new THREE.Vector3(...config.camera),
      start: this.elapsed,
      duration: s.paused ? 0 : 2.5,
    };
    this.pulseAt = this.elapsed;
    this.warpAt = this.elapsed;
    this.regionKey = "";
    this.hideTooltip();

    if (s.paused) {
      this.color.copy(this.targetColor);
      this.sizeValue = this.sizeTarget;
    }
  }
  morphFactor(s = this.getState()) {
    return s.paused
      ? 1
      : ease(
          Math.min(
            1,
            Math.max(0, (this.elapsed - this.morphStart) / this.morphDuration),
          ),
        );
  }
  buildLabels(s) {
    const container = document.getElementById("scene-labels");
    container.replaceChildren();
    this.labels = [];
    const specs =
      s.mode === "result" && s.view === "orbit"
        ? s.categories.map((cat, i) => ({
            name: cat.name,
            number: `${s.distribution.values[i].toLocaleString()} WEEKS`,
            pos: CLUSTERS[i].clone().add(new THREE.Vector3(0.48, -1.48, 0.5)),
            category: i,
            color: cat.color,
          }))
        : s.mode === "result"
          ? []
          : [
              {
                name: t("scene.labelPast"),
                number: `${(s.age * 52).toLocaleString()} WEEKS`,
                pos: new THREE.Vector3(-5.1, 2.4, 0.9),
                category: 0,
              },
              {
                name: t("scene.labelNow"),
                number: "YOU ARE HERE",
                pos: new THREE.Vector3(2.6, 1, 2.1),
                category: 5,
              },
              {
                name: t("scene.labelRemaining"),
                number: `${((s.life - s.age) * 52).toLocaleString()} WEEKS`,
                pos: new THREE.Vector3(5.7, -1.9, 1),
                category: 5,
              },
            ];
    if (s.mode === "result" && s.view === "film") return;
    if (s.mode === "step") {
      const index = s.step === 0 ? 0 : s.step;
      specs.splice(
        0,
        specs.length,
        {
          name: s.step === 0 ? t("scene.labelPast") : s.categories[index].name,
          number: `${s.distribution.values[index].toLocaleString()} WEEKS`,
          pos: new THREE.Vector3(-5, 2, 1),
          category: index,
        },
        {
          name: t("scene.labelChoices"),
          number: "SHAPES YOUR UNIVERSE",
          pos: new THREE.Vector3(5, -2, 1),
          category: 5,
        },
      );
    }
    for (const spec of specs) {
      const el = document.createElement(s.mode === "step" ? "span" : "button");
      el.className = "scene-tag";
      el.innerHTML = `<span class="tag-name">${spec.name}</span><span class="tag-number">${spec.number}</span>`;
      if (spec.color) el.style.setProperty("--tag-color", spec.color);
      el.setAttribute("aria-label", `${spec.name} ${spec.number}`);
      if (s.mode !== "step")
        el.addEventListener("click", () => this.onSelect(spec.category));
      container.appendChild(el);
      this.labels.push({ ...spec, el });
    }
  }
  updateRegion() {
    const s = this.getState(),
      el = this.journeyActive
        ? document.getElementById("expedition-space")
        : this.immersive
          ? document.getElementById("immersive-hitarea")
          : document.getElementById(
              s.mode === "result" ? "result-hitarea" : "scene-hitarea",
            );
    if (this.timeTunnel?.active) {
      this.camera.clearViewOffset();
      return;
    }
    if (!el) return;
    if (this.interaction !== el) {
      this.controls.disconnect();
      this.controls.domElement = el;
      this.controls.connect();
      this.interaction = el;
      this.attachRegion(el);
    }
    this.rect = el.getBoundingClientRect();
    const w = innerWidth,
      h = innerHeight,
      centerX = this.rect.left + this.rect.width * 0.5,
      centerY = this.rect.top + this.rect.height * 0.5;
    this.camera.setViewOffset(w, h, w * 0.5 - centerX, h * 0.5 - centerY, w, h);
    const desiredRadius =
      s.mode === "result" && s.view === "film"
        ? Math.min(w * 0.53, h * 0.49)
        : Math.min(
            this.rect.width * (s.mode === "result" ? 0.43 : 0.47),
            this.rect.height * (s.mode === "result" ? 0.47 : 0.49),
          );
    const pixelsPerUnit =
      h / (2 * Math.tan(THREE.MathUtils.degToRad(43 / 2)) * 26);
    const scale =
      desiredRadius /
      (pixelsPerUnit *
        (s.mode === "result"
          ? s.view === "grid"
            ? Math.max(
                (6 * this.rect.height) / this.rect.width,
                s.life * 0.065 + 0.32,
              )
            : s.view === "film"
              ? 7.8
              : Math.max((6.5 * this.rect.height) / this.rect.width, 4.9)
          : 7.8));
    this.root.scale.setScalar(scale);
    this.root.updateMatrixWorld(true);
  }
  bindInteractions() {
    this.boundPointer = (e) => {
      if (e.pointerType === "mouse") {
        this.pointerTarget.set(
          e.clientX / innerWidth - 0.5,
          e.clientY / innerHeight - 0.5,
        );
        if (!this.dragging) this.lens.inspect(e);
      }
    };
    document.addEventListener("pointermove", this.boundPointer, {
      passive: true,
    });
    this.attachRegion(this.interaction);
  }
  attachRegion(el) {
    if (el.dataset.bound3d) return;
    el.dataset.bound3d = "true";
    let multi = false,
      downX = 0,
      downY = 0;
    el.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary) {
        multi = true;
        return;
      }
      multi = false;
      downX = e.clientX;
      downY = e.clientY;
      this.lastInteraction = performance.now();
    });
    el.addEventListener("pointerup", (e) => {
      if (
        !multi &&
        e.isPrimary &&
        Math.hypot(e.clientX - downX, e.clientY - downY) < 5
      ) {
        this.lens.inspect(e, true);
      }
    });
    el.addEventListener("pointerleave", () => this.hideTooltip());
    el.addEventListener("keydown", (e) => {
      if (this.journeyActive) return;
      if (e.key === "Enter" && this.getState().mode === "result") {
        e.preventDefault();
        if (this.lens.pin >= 0) this.lens.focus();
        else this.lens.lock(Math.max(0, this.lens.hover));
        return;
      }
      if (["+", "=", "-", "Home"].includes(e.key)) {
        e.preventDefault();
        if (e.key === "Home") this.resetCamera();
        else this.zoom(e.key === "-" ? 1 : -1);
        return;
      }
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      if (this.journeyActive) return;
      this.cameraTween = null;
      const offset = this.camera.position.clone().sub(this.controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      if (e.key === "ArrowLeft") spherical.theta -= 0.11;
      if (e.key === "ArrowRight") spherical.theta += 0.11;
      if (e.key === "ArrowUp")
        spherical.phi = Math.max(0.2, spherical.phi - 0.11);
      if (e.key === "ArrowDown")
        spherical.phi = Math.min(Math.PI - 0.2, spherical.phi + 0.11);
      this.camera.position.copy(
        new THREE.Vector3()
          .setFromSpherical(spherical)
          .add(this.controls.target),
      );
      this.controls.update();
      this.dirty = true;
    });
  }

  hideTooltip() {
    this.lens?.clearHover();
  }
  zoom(direction) {
    if (this.failed) return;
    this.cameraTween = null;
    const offset = this.camera.position.clone().sub(this.controls.target),
      distance = THREE.MathUtils.clamp(
        offset.length() * Math.exp(direction * 0.13),
        8,
        44,
      );
    offset.setLength(distance);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.dirty = true;
  }
  resetCamera() {
    if (this.failed) return;
    const s = this.getState(),
      v =
        s.mode === "step"
          ? CHAPTERS[s.step].camera
          : [0, s.view === "grid" ? 0 : 2.5, 26];
    this.cameraTween = {
      from: this.camera.position.clone(),
      to: new THREE.Vector3(...v),
      start: this.elapsed,
      duration: s.paused ? 0 : 1.5,
    };
    this.cameraTween.lookFrom = this.controls.target.clone();
    this.cameraTween.lookTo = new THREE.Vector3();
    this.dirty = true;
  }
  setImmersive(value) {
    this.immersive = value;
    let el = document.getElementById("immersive-hitarea");
    if (value && !el) {
      el = document.createElement("div");
      el.id = "immersive-hitarea";
      el.className = "immersive-hitarea";
      el.setAttribute("role", "region");
      el.setAttribute(
        "aria-label",
        t("scene.immersiveLabel"),
      );
      el.tabIndex = 0;
      document.body.appendChild(el);
    }
    if (el) el.hidden = !value;
    this.updateRegion();
    this.resetCamera();
    this.dirty = true;
  }
  resize() {
    if (this.failed || !this.renderer) return;
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.composer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.updateRegion();
    this.dirty = true;
  }
  invalidate() {
    this.dirty = true;
    if (!this.failed && this.renderer) this.updateRegion();
  }
  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    if (this.failed || document.hidden) return;
    const s = this.getState(),
      dt = Math.min((now - this.last) / 1000 || 0.016, 0.05);
    if (now - this.last < (this.mobile ? 33 : 16)) return;
    this.last = now;
    this.frameTime = this.frameTime
      ? lerp(this.frameTime, dt * 1000, 0.04)
      : dt * 1000;
    if (!s.paused) this.elapsed += dt;
    if (
      (s.mode === "intro" && !this.journeyActive) ||
      (this.journeyActive && !this.timeTunnel.active)
    ) {
      if (!this.orbitShot.ready || (s.paused && !this.dirty && this.ready))
        return;
      this.renderer.info.reset();
      this.orbitShot.draw(
        this.renderer,
        this.elapsed,
        this.pointerTarget,
        s.mode === "intro" ? -1 : s.step,
        this.dialValue ?? 0.5,
        this.phase === "arrival",
        this.answerCharge || 0,
        s.paused,
      );
      this.dirty = false;
      if (!this.ready) {
        this.ready = true;
        this.onReady();
      }
      return;
    }
    if (
      this.timeTunnel.active &&
      this.timeTunnel.progress < 0.445 &&
      !this.timeTunnel.data.reduced
    ) {
      if (s.paused && !this.dirty && this.ready) return;
      this.timeTunnel.pose(this.timeTunnel.progress);
      if (this.timeTunnel.run <= 0.775) {
        this.renderer.info.reset();
        this.runner.draw(this.renderer, this.timeTunnel.run);
        this.dirty = false;
        return;
      }
    }
    this.controls.enableDamping = !s.paused;
    this.controls.autoRotate =
      !s.paused &&
      !this.cameraTween &&
      !this.dragging &&
      s.view === "orbit" &&
      this.lens.pin < 0 &&
      this.lens.hover < 0 &&
      !this.timeTunnel.active;
    if (this.cameraTween) {
      const tween = this.cameraTween,
        t = s.paused
          ? 1
          : Math.min(1, (this.elapsed - tween.start) / tween.duration);
      this.camera.position.lerpVectors(tween.from, tween.to, ease(t));
      if (tween.lookTo)
        this.controls.target.lerpVectors(tween.lookFrom, tween.lookTo, ease(t));
      if (!s.paused)
        this.camera.position.multiplyScalar(1 - Math.sin(t * Math.PI) * 0.1);
      if (t >= 1) this.cameraTween = null;
      this.dirty = true;
    }
    this.controls.update(dt);
    const travel = s.paused
      ? 0
      : Math.sin(
          Math.min(
            1,
            Math.max(0, (this.elapsed - (this.warpAt ?? -10)) / 2.5),
          ) * Math.PI,
        );
    this.flightMaterial.uniforms.uWarp.value = travel;
    this.flightMaterial.uniforms.uTime.value = this.elapsed;
    this.flight.visible = !this.timeTunnel.active && travel > 0.005;
    this.bloom.strength = this.timeTunnel.active
      ? 0.32
      : s.view === "grid"
        ? 0.12
        : 0.31;
    if (s.paused && !this.dirty && this.ready) return;
    this.pointer.lerp(this.pointerTarget, 0.025);
    this.sculpture.rotation.y =
      (s.view === "grid" ? 0 : this.pointer.x * 0.035) +
      (this.galaxy?.visible ? Math.sin(this.elapsed * 0.08) * 0.12 : 0);
    this.sculpture.rotation.x = s.view === "grid" ? 0 : this.pointer.y * 0.025;
    const smooth = s.paused ? 1 : 1 - Math.exp(-dt * 2.1);
    this.color.lerp(this.targetColor, smooth);
    this.sizeValue = lerp(this.sizeValue, this.sizeTarget, smooth);
    this.weekMaterial.uniforms.uTime.value = this.elapsed;
    this.weekMaterial.uniforms.uSize.value = this.sizeValue;
    this.weekMaterial.uniforms.uMorph.value = this.morphFactor(s);
    const pulse = s.paused
      ? 0
      : Math.exp(-(this.elapsed - (this.pulseAt ?? -10)) * 1.8);
    this.weekMaterial.uniforms.uPulse.value = pulse * 0.6;
    this.starMaterial.uniforms.uTime.value = this.elapsed;
    this.nebula.visible = this.stars.visible = !this.timeTunnel.active;
    this.nebula.rotation.z = Math.sin(this.elapsed * 0.015) * 0.025;
    this.stars.rotation.y = this.elapsed * 0.00055;
    this.updateRegion();
    if (this.timeTunnel.active) this.timeTunnel.pose(this.timeTunnel.progress);
    if (this.galaxy?.visible) {
      const u = this.galaxy.material.uniforms;
      u.time.value = this.elapsed;
      u.density.value =
        this.renderer.getPixelRatio() *
        Math.min(1.35, Math.max(0.42, innerWidth / 1400));
    }
    this.lens.frame(s);
    this.scene.updateMatrixWorld();
    const morph = this.morphFactor(s);
    for (const label of this.labels) {
      const p = label.pos.clone();
      this.sculpture.localToWorld(p);
      p.project(this.camera);
      const x = (p.x * 0.5 + 0.5) * innerWidth,
        y = (-p.y * 0.5 + 0.5) * innerHeight;
      label.el.style.left = `${x}px`;
      label.el.style.top = `${y}px`;
      const inViewport =
        x > 12 &&
        x < innerWidth - 60 &&
        y > 100 &&
        y < innerHeight - 80 &&
        p.z < 1;
      label.el.classList.toggle(
        "ready",
        !this.journeyActive && inViewport && morph > 0.65,
      );
      label.el.tabIndex =
        !this.journeyActive && s.mode !== "step" && inViewport && morph > 0.65
          ? 0
          : -1;
    }
    this.renderer.info.reset();
    this.prepareExposure(s);
    this.composer.render();
    if (this.timeTunnel.active && this.timeTunnel.run < 1)
      this.runner.draw(this.renderer, this.timeTunnel.run);
    this.dirty = false;
    if (!this.ready) {
      this.ready = true;
      this.onReady();
    }
  }
  prepareExposure(s) {
    const tunnel = this.timeTunnel,
      p = tunnel.stage;
    this.shutter.enabled = tunnel.active;
    this.iris.enabled = tunnel.active && p > 0.69;
    if (!tunnel.active) return;
    const shutter = this.shutter.uniforms;
    shutter.speed.value = tunnel.speed;
    shutter.flash.value = tunnel.flash;
    shutter.center.value.copy(tunnel.vanish);
    shutter.aspect.value = this.camera.aspect;
    if (!this.iris.enabled) return;
    const { renderer, preview, camera } = this;
    const u = this.iris.uniforms;
    // Project the final cross-section of the actual 3D rail into the lens.
    const end = tunnel.path.getPointAt(1).project(camera);
    u.center.value.set(0.5 + 0.5 * end.x, 0.5 + 0.5 * end.y);
    u.radius.value =
      (3.53 * camera.projectionMatrix.elements[5]) /
      camera.position.distanceTo(tunnel.path.getPointAt(1));
    u.aspect.value = camera.aspect;
    u.progress.value = p;
    u.tint.value.copy(tunnel.color);
    const old = renderer.getRenderTarget();
    // Allocate only once per approach, not at each intermediate aperture size.
    preview.setSize(this.canvas.width, this.canvas.height);
    renderer.setRenderTarget(preview);
    this.orbitShot.draw(
      renderer,
      this.elapsed,
      this.pointerTarget,
      s.step,
      this.dialValue ?? 0.5,
      true,
      0,
      s.paused,
    );
    renderer.setRenderTarget(old);
  }
  dissolve(duration = 860) {
    if (this.failed || this.timeTunnel.active || this.getState().paused) return;
    const canvas = document.getElementById("prologue-dissolve");
    // Rerender immediately, before WebGL discards the backbuffer. This copy is transient.
    const s = this.getState();
    if (s.mode === "result") this.composer.render();
    else
      this.orbitShot.draw(
        this.renderer,
        this.elapsed,
        this.pointerTarget,
        s.mode === "intro" ? -1 : s.step,
        this.dialValue ?? 0.5,
        this.phase === "arrival",
      );
    canvas.width = this.canvas.width;
    canvas.height = this.canvas.height;
    canvas.getContext("2d").drawImage(this.canvas, 0, 0);
    canvas.getAnimations().forEach((a) => a.cancel());
    canvas.animate(
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(1.26)" },
      ],
      { duration, easing: "cubic-bezier(.42,.02,.23,1)" },
    );
  }
  setJourneyActive(value) {
    this.journeyActive = value;
    if (this.controls) this.controls.enabled = !value;
    if (this.failed) return;
    this.updateRegion();
    this.dirty = true;
  }
  setAnswerCharge(value) {
    this.answerCharge = value;
    if (this.failed) return;
    this.dirty = true;
  }
  beginVoyage(data) {
    if (this.failed) return;
    this.cameraTween = null;
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.root.visible = false;
    document
      .getElementById("prologue-dissolve")
      .getAnimations()
      .forEach((a) => a.cancel());
    if (!data.reduced)
      this.runner.begin(data, this.elapsed, this.dialValue ?? 0.5);
    this.timeTunnel.begin(data);
    this.dirty = true;
  }
  setVoyageProgress(progress) {
    if (this.failed || !this.timeTunnel.active) return;
    this.timeTunnel.progress = progress;
    this.dirty = true;
  }
  finishVoyage() {
    if (this.failed || !this.timeTunnel?.active) return;
    this.timeTunnel.finish();
    this.runner.clear();
    this.shutter.enabled = false;
    this.iris.enabled = false;
    this.preview.setSize(1, 1);
    this.nebula.visible = this.stars.visible = true;
    this.root.visible = true;
    this.controls.enabled = !this.journeyActive;
    this.camera.position.set(
      ...(this.getState().mode === "step"
        ? CHAPTERS[this.getState().step].camera
        : [0, 4.3, 26]),
    );
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.updateRegion();
    this.dirty = true;
  }
  capture() {
    if (this.failed || !this.renderer) return null;
    this.renderer.info.reset();
    this.prepareExposure(this.getState());
    this.composer.render();
    const image = document.createElement("canvas");
    image.width = this.canvas.width;
    image.height = this.canvas.height;
    image.getContext("2d").drawImage(this.canvas, 0, 0);
    return image;
  }
  stats() {
    return {
      renderer: "Three.js WebGL",
      revision: THREE.REVISION,
      crystals: this.weekGeometry?.instanceCount,
      drawCalls: this.renderer?.info.render.calls,
      triangles: this.renderer?.info.render.triangles,
      points: this.renderer?.info.render.points,
      fps: Math.round(1000 / (this.frameTime || 16.7)),
    };
  }
}

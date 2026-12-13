import * as T from "three";
import { stride } from "./flight-rail.js";
import { memories } from "./memory-prints.js";
import { deck, ease } from "./stage-kit.js";
import { locations } from "./locations.js";
import { optics, atmosphere, Sunlight } from "./run-film.js";

// Sample the rail analytically so pause, reverse and the shutter never depend
// on the order of rendered frames. One unit is a metre, lens height 1.48 m.
function pose(cam, q, aspect, portrait) {
  const feet = stride(q),
    steps = feet * Math.PI;
  const rise = ease(q, 0.625, 1),
    build = ease(q, 0, 0.14),
    pace = build * (1 - ease(q, 0.58, 0.81));
  const sway = Math.sin(steps) * 0.062 * pace,
    bob = pace * (0.039 * Math.cos(steps * 2) - 0.009 * Math.cos(steps * 4));
  const travel = feet * 2.33 + rise * rise * 26;
  const tilt = 0.014 * pace * Math.sin(steps) + 0.135 * rise;
  const glance =
    pace * (0.12 - 0.036 * portrait) * Math.sin((q - 0.028) * Math.PI * 5.02);
  cam.aspect = aspect;
  cam.fov = 60 + portrait * 12 + build * 6 + rise * 11;
  cam.position.set(
    sway + 0.11 * pace * Math.sin(11 * q),
    1.48 + bob + rise * rise * 8.4,
    -travel,
  );
  cam.rotation.set(
    -0.048 + 0.0057 * pace * Math.sin(steps * 2) + rise * 0.21,
    0.008 * Math.sin(steps) * pace + glance,
    tilt,
    "YXZ",
  );
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return { rise, build, pace, sway, bob, tilt, glance, travel };
}
const palette = [
  [0xffce85, 0xc8b6ae],
  [0xb1e5ff, 0x7296c9],
  [0xffbe87, 0x98aabb],
  [0xffbc80, 0x637caf],
  [0xffb072, 0x8881b9],
];
export class FirstPerson {
  constructor(orbit) {
    this.sun = new Sunlight();
    this.sky = orbit;
    this.camera = new T.PerspectiveCamera(66, 1, 0.06, 100);
    this.previous = this.camera.clone();
    this.scene = new T.Scene();
    this.target = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1),
    });
    this.reflection = new T.WebGLRenderTarget(1, 1);
    this.quad = optics(this.target);
  }
  begin(data, epoch, dial) {
    this.clear();
    this.epoch = epoch;
    this.answer = dial;
    this.world = data.source;
    this.fromArrival = data.sourceArrival;
    const [sun, sky] = palette[this.world];
    const u = (this.u = {
      sunTransform: { value: this.sun.transform },
      sunDepth: { value: this.sun.target.depthTexture },
      contact: { value: new T.Vector4() },
      chapter: { value: this.world },
      field: this.sky.u.field,
      seconds: { value: 0 },
      mirror: { value: 1 },
      size: { value: new T.Vector2() },
      reflection: { value: this.reflection.texture },
      entrance: { value: 0 },
      keyColor: { value: new T.Color(sun).convertLinearToSRGB() },
      skyColor: { value: new T.Color(sky).convertLinearToSRGB() },
      lightDir: {
        value: new T.Vector3((dial - 0.52) * 0.9, 0.48, -1).normalize(),
      },
    });
    const lamps = [];
    this.moveSet = locations(
      this.scene,
      u,
      (x, y, z, power, color = 0, spark = false) =>
        lamps.push(x, y, z, power, spark ? 3 : color, 0),
    );
    this.moveMemories = memories(this.scene, u, this.world, data.reverse);
    this.deck = deck(this.scene, u);
    atmosphere(this.scene, u, lamps);
  }
  draw(renderer, q) {
    const cam = this.camera,
      sky = this.sky,
      aspect = innerWidth / innerHeight,
      portrait = 1 - ease(aspect, 0.56, 1.3);
    const { rise, build, pace, sway, bob, tilt, glance, travel } = pose(
      cam,
      q,
      aspect,
      portrait,
    );
    const { width, height } = renderer.domElement;
    // Keep the colour, depth and reflection passes within a 2.4 MP budget at high DPR.
    const quality = Math.min(1, Math.sqrt(2400000 / (width * height)));
    const w = Math.round(width * quality),
      h = Math.round(height * quality);
    const u = this.u,
      seconds = q * 5.5625;
    u.entrance.value = build * (1 - ease(q, 0.79, 0.997));
    u.seconds.value = seconds;
    u.size.value.set(w, h);
    this.moveSet(q);
    this.moveMemories(q, travel, portrait);
    this.target.setSize(w, h);
    this.reflection.setSize(Math.ceil(w * 0.375), Math.ceil(h * 0.375));
    const prev = renderer.getRenderTarget(),
      clear = renderer.autoClear;
    // Mirror only the above-ground set, never the reflecting surface itself.
    renderer.autoClear = true;
    this.sun.draw(renderer, this.scene, u, travel);
    this.deck.visible = false;
    u.mirror.value = -1;
    renderer.setRenderTarget(this.reflection);
    renderer.render(this.scene, cam);
    this.deck.visible = true;
    u.mirror.value = 1;
    renderer.setRenderTarget(this.target);
    sky.u.walk.value.set(sway, bob, tilt, q);
    sky.u.glance.value = glance;
    sky.draw(
      renderer,
      this.epoch + seconds,
      sky.u.mouse.value,
      this.world,
      this.answer,
      this.fromArrival,
      0,
      true,
    );
    sky.u.walk.value.set(0, 0, 0, 0);
    sky.u.glance.value = 0;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, cam);
    renderer.setRenderTarget(prev);
    const b = this.quad.material.uniforms;
    b.aspect.value = aspect;
    b.pixel.value.set(1 / w, 1 / h);
    b.clock.value = seconds;
    b.amount.value = u.entrance.value;
    b.rollout.value = ease(q, 0.775, 1);
    b.wake.value = pace * 0.35 + rise;
    // A soft pull of focus to each near subject, then out to the skyline.
    b.focus.value =
      T.MathUtils.clamp(
        9.94 +
          6.54 * ease(q, 0.192, 0.302) +
          8.25 * ease(q, 0.418, 0.51) -
          travel,
        3.4,
        10,
      ) +
      12 * rise;
    pose(this.previous, Math.max(0, q - 0.0026), aspect, portrait);
    b.reproject.value
      .copy(this.previous.projectionMatrix)
      .multiply(this.previous.matrixWorldInverse)
      .multiply(cam.matrixWorld)
      .multiply(cam.projectionMatrixInverse);
    renderer.render(this.quad, sky.camera);
    renderer.autoClear = clear;
  }
  clear() {
    const geometries = new Set(),
      materials = new Set();
    this.scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) geometries.add(o.geometry);
      if (o.material) materials.add(o.material);
    });
    for (const g of geometries) g.dispose();
    for (const mat of materials) mat.dispose();
    this.scene.clear();
    this.moveSet = this.moveMemories = this.deck = null;
    this.sun.target.setSize(1, 1);
    this.target.setSize(1, 1);
    this.reflection.setSize(1, 1);
  }
}

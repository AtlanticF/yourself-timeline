import * as THREE from "three";
import { score } from "./score.js";
import { atmosphere } from "./orbit-shot.js";
import { t as tr } from "./i18n.js";
const $ = (id) => document.getElementById(id);
// The visual lens and CPU picker share the same unwarped centre, including the
// camera view offset. Only the surrounding dust is displaced by the pointer.
export const lensGLSL = `
uniform vec2 uCursor,uViewport;uniform float uPin,uHot,uGrid,uPulseAge;uniform vec3 uOrigin;
float lens(vec4 clip){vec2 delta=(clip.xy/clip.w-uCursor)*uViewport*.5;return exp(-dot(delta,delta)/3700.);}
`;
export function lensUniforms() {
  return {
    uCursor: { value: new THREE.Vector2(5, 5) },
    uViewport: { value: new THREE.Vector2() },
    uPin: { value: -1 },
    uHot: { value: -1 },
    uGrid: { value: 0 },
    uPulseAge: { value: 10 },
    uOrigin: { value: new THREE.Vector3() },
  };
}
export const crystalVertex = `${lensGLSL}
attribute vec3 aFrom,aTarget,aColor,aSeed;attribute float aCategory;
uniform float uTime,uMorph,uSize,uSelected,uPulse;varying vec3 vColor,vNormal;varying float vAlpha;
void main(){
 vec3 p=mix(aFrom,aTarget,uMorph);vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
 float light=pow(lens(clip),1.75+uGrid*2.);float id=float(gl_InstanceID);
 float single=1.-step(.1,min(abs(id-uHot),abs(id-uPin)));
 float sel=uSelected<-.5?1.:1.-step(.1,abs(aCategory-uSelected));
 float echo=length(p-uOrigin)-uPulseAge*5.;float wave=exp(-echo*echo*9.-uPulseAge*1.45);
 float size=uSize*mix(.66+aSeed.y*.68,1.,uGrid)*(1.+light*.4+single*1.55+uPulse*sel*.18+wave*.64);
 float angle=uTime*.14+aSeed.x*6.28;mat2 rot=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
 vec3 crystal=position*size;crystal.xz=rot*crystal.xz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(crystal+p,1.);
 vNormal=normalize(normalMatrix*normal);
 vColor=aColor*(1.12+light*1.14+wave*1.04)+vec3(.92,.71,.42)*(wave*.22+light*.29+single*1.7);
 vAlpha=max(mix(.12,1.,sel),max(light,single));
}`;
// Turbulent, backlit gas centred at the actual cluster positions.
export function cloudBank(centers, palette, field, uniforms) {
  const group = new THREE.Group();
  centers.forEach((position, i) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        field: { value: field },
        tint: { value: new THREE.Color(palette[i].color) },
        index: { value: i },
        uSelected: uniforms.uSelected,
        uTime: uniforms.uTime,
        uCursor: uniforms.uCursor,
        uViewport: uniforms.uViewport,
        uMorph: uniforms.uMorph,
      },
      vertexShader: `varying vec2 v;void main(){v=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `${atmosphere} varying vec2 v;uniform vec3 tint;uniform float index,uTime,uMorph,uSelected;uniform vec2 uCursor,uViewport;
 void main(){float r=length(v);float phi=sin(3.*atan(v.y,v.x)+18.*r+index*3.+uTime*.06);vec2 uv=v*7.+index*7.;float dust=fb(uv+vec2(phi*.25,uTime*.009));float a=fb(uv*1.9+3.2*dust+phi*.1);
 float lit=.13+pow(max(.02,a*1.43),4.)*(1.+phi*.38);
 vec3 c=mix(tint,vec3(.19,.42,.83),.23)*lit*exp(-r*r*20.)*.51;
 c+=tint*exp(-r*r*350.)*.35;float f=uSelected<-.5||abs(index-uSelected)<.1?1.:.19;
 gl_FragColor=vec4(c*f*smoothstep(.28,.96,uMorph)*(1.-smoothstep(.38,.5,r)),1.);}`,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), mat);
    plane.position.copy(position);
    group.add(plane);
  });
  return group;
}
export class WeekLens {
  constructor(scene) {
    this.scene = scene;
    this.m = new THREE.Matrix4();
    this.ui = $("scene-tooltip");
    this.hold = $("week-focus");
    this.u = scene.weekMaterial.uniforms;
    this.reset();
    $("lens-reset").onclick = () => this.clear();
    $("lens-focus").onclick = () => this.focus();
    window.addEventListener("keydown", (e) => {
      if (
        this.scene.getState().mode !== "result" ||
        this.scene.immersive ||
        document.querySelector("dialog[open]")
      )
        return;
      if (e.key === "Escape") this.clear();
    });
  }
  reset() {
    this.clearHover();
    this.hold.hidden = true;
    this.at = -10;
    this.pin = -1;
    this.u.uPin.value = -1;
    this.hold.classList.remove("picked");
    this.lastTap = 0;
  }
  clearHover() {
    this.hover = -1;
    this.u.uCursor.value.set(5, 5);
    this.u.uHot.value = -1;
    this.ui.hidden = true;
    this.scene.interaction?.style.removeProperty("cursor");
    this.scene.dirty = true;
  }
  clear() {
    const s = this.scene.getState();
    this.reset();
    if (s.selected !== null) this.scene.onSelect(s.selected);
    this.scene.resetCamera();
  }
  project() {
    const s = this.scene;
    this.m
      .multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse)
      .multiply(s.sculpture.matrixWorld);
    return this.m;
  }
  nearest(x, y, range) {
    const s = this.scene,
      m = this.project().elements,
      t = s.weekMaterial.uniforms.uMorph.value;
    let best = range * range,
      hit = -1;
    for (let i = 0; i < s.weekGeometry.instanceCount; i++) {
      const j = i * 3;
      const X = s.from[j] * (1 - t) + s.to[j] * t,
        Y = s.from[j + 1] * (1 - t) + s.to[j + 1] * t,
        Z = s.from[j + 2] * (1 - t) + s.to[j + 2] * t;
      const w = X * m[3] + Y * m[7] + Z * m[11] + m[15];
      if (w < 0.1) continue;
      const dx =
        (0.5 + (0.5 * (X * m[0] + Y * m[4] + Z * m[8] + m[12])) / w) *
          innerWidth -
        x;
      if (dx * dx > best) continue;
      const dy =
        (0.5 - (0.5 * (X * m[1] + Y * m[5] + Z * m[9] + m[13])) / w) *
          innerHeight -
        y;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        hit = i;
      }
    }
    return hit;
  }
  describe(i) {
    const s = this.scene.getState(),
      k = this.scene.cats[i];
    const ordinal =
      i - s.distribution.values.slice(0, k).reduce((a, b) => a + b, 0) + 1;
    return tr("lens.describe", {
      name: s.categories[k].name,
      ordinal: ordinal.toLocaleString(),
      total: s.distribution.values[k].toLocaleString(),
    });
  }
  // Refresh the visible caption without touching the pick/hover state.
  localize() {
    if (this.hover >= 0)
      this.ui.innerHTML =
        this.describe(this.hover) +
        tr("lens.crystal", { n: String(this.hover + 1).padStart(4, "0") });
    if (this.pin >= 0) $("week-name").textContent = this.describe(this.pin);
  }
  inspect(e, commit = false) {
    const u = this.scene,
      s = u.getState(),
      r = u.rect;
    if (
      s.mode !== "result" ||
      u.journeyActive ||
      u.failed ||
      !r ||
      (!commit && u.dragging) ||
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom ||
      e.target !== u.interaction
    ) {
      if (this.hover >= 0) this.clearHover();
      return;
    }
    const x = e.clientX,
      y = e.clientY,
      i = this.nearest(
        x,
        y,
        e.pointerType === "touch"
          ? 34
          : s.view === "film"
            ? 38
            : s.view === "orbit"
              ? 23
              : 12,
      );
    if (i < 0) {
      this.clearHover();
      if (commit) this.clear();
      return;
    }
    this.u.uCursor.value.set(
      (x * 2) / innerWidth - 1,
      1 - (y * 2) / innerHeight,
    );
    this.u.uHot.value = i;
    u.dirty = true;
    if (i !== this.hover)
      this.ui.innerHTML =
        this.describe(i) +
        tr("lens.crystal", { n: String(i + 1).padStart(4, "0") });
    this.hover = i;
    u.interaction.style.cursor = "pointer";
    if (commit) {
      const now = performance.now(),
        double =
          now - this.lastTap < 420 && Math.hypot(x - this.tx, y - this.ty) < 18;
      this.lastTap = now;
      this.tx = x;
      this.ty = y;
      this.lock(i);
      if (double) this.focus();
      this.ui.hidden = true;
      return;
    }
    this.ui.hidden = false;
    this.ui.style.left = `${Math.max(6, Math.min(innerWidth - 224, x + 19))}px`;
    this.ui.style.top = `${Math.min(innerHeight - 90, y + 21)}px`;
  }
  lock(i) {
    const u = this.scene,
      s = u.getState();
    const k = u.cats[i];
    this.pin = i;
    this.u.uPin.value = i;
    this.u.uOrigin.value.fromArray(u.to, i * 3);
    this.at = u.elapsed;
    if (s.selected !== k) u.onSelect(k);
    u.dirty = true;
    score.touch(k * 2);
    this.hold.hidden = false;
    this.hold.classList.add("picked");
    $("week-name").textContent = this.describe(i);
    this.hold.style.setProperty("--tint", s.categories[k].color);
  }
  focus() {
    if (this.pin < 0) return;
    const u = this.scene;
    const target = this.u.uOrigin.value
      .clone()
      .applyMatrix4(u.sculpture.matrixWorld);
    const eye = u.camera.position
      .clone()
      .sub(u.controls.target)
      .setLength(12)
      .add(target);
    u.cameraTween = {
      from: u.camera.position.clone(),
      to: eye,
      start: u.elapsed,
      duration: 1.15,
      lookFrom: u.controls.target.clone(),
      lookTo: target,
    };
    u.dirty = true;
    this.clearHover();
  }
  frame(s) {
    this.u.uViewport.value.set(innerWidth, innerHeight);
    this.u.uGrid.value = Number(s.view === "grid");
    this.u.uPulseAge.value = s.paused
      ? 10
      : this.scene.elapsed - (this.at ?? -10);
  }
}

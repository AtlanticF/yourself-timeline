import { chronometer, threshold } from "./chronometer.js";
import { rail, travelClock } from "./flight-rail.js";
import { entropy } from "./orbit-shot.js";
import { nebulaFragment, debris } from "./passage.js";
import * as THREE from "three";

const hash = (n) =>
  THREE.MathUtils.euclideanModulo(Math.sin(n * 127.1 + 311.7) * 43758.5453, 1);

/** A traversable, curved 180-unit spacetime corridor, not a screen-space transition. */
export class TimeTunnel {
  constructor(scene, camera, mobile) {
    this.scene = scene;
    this.noise = entropy();
    this.camera = camera;
    this.mobile = mobile;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.active = false;
    this.progress = 0;
  }
  begin(data) {
    this.clear();
    this.data = data;
    this.active = true;
    this.progress = 0;
    this.group.visible = true;
    this.color = new THREE.Color(data.color);
    const control = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      control.push(
        new THREE.Vector3(
          Math.sin(t * Math.PI * (data.index === 3 ? 3 : 1.9)) *
            (data.index === 2 ? 1.4 : 5),
          Math.sin(t * Math.PI * (data.index === 1 ? 3.2 : 2.4)) *
            (data.index === 2 ? 1 : 3),
          25 - t * 180,
        ),
      );
    }
    this.path = new THREE.CatmullRomCurve3(control);
    this.frames = this.path.computeFrenetFrames(240, false);
    this.gate = {
      gatePosition: { value: this.path.getPointAt(threshold) },
      gateAxis: { value: this.path.getTangentAt(threshold).negate() },
    };
    this.tubeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        ...this.gate,
        chapter: { value: data.index },
        field: { value: this.noise },
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uColor: { value: this.color },
      },
      vertexShader: `varying vec2 vUv;varying vec3 vPos;void main(){vUv=uv;vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: nebulaFragment,
      side: THREE.BackSide,
    });
    // A physical throat with the exact radius and tangent of the dial.
    const wall = new THREE.TubeGeometry(
      this.path,
      240,
      6.8,
      this.mobile ? 32 : 48,
      false,
    );
    const sides = wall.parameters.radialSegments;
    const startRow = Math.round(threshold * 240);
    for (let row = startRow; row <= 240; row++) {
      const radius =
        3.7 + THREE.MathUtils.smoothstep(row, startRow, startRow + 27) * 3.1;
      const axis = this.path.getPointAt(row / 240);
      for (let col = 0; col <= sides; col++) {
        const k = row * (sides + 1) + col;
        const v = new THREE.Vector3()
          .fromBufferAttribute(wall.attributes.position, k)
          .sub(axis)
          .multiplyScalar(radius / 6.8)
          .add(axis);
        wall.attributes.position.setXYZ(k, v.x, v.y, v.z);
      }
    }
    wall.setDrawRange(startRow * sides * 6, (240 - startRow) * sides * 6);
    this.group.add(new THREE.Mesh(wall, this.tubeMaterial));
    this.clock = chronometer(this);
    debris(this, hash);
    this.trails();
    this.makeParticles();
    this.makeYears();
    this.pose(0);
  }
  // Each glint spans a short segment of its own world-space trajectory.
  // The ends project independently, so the shutter length changes with depth.
  trails() {
    const total = this.mobile ? 1350 : 2900,
      starts = [],
      ends = [],
      seeds = [];
    for (let i = 0; i < total; i++) {
      const t = 0.35 + 0.64 * hash(i + 9123),
        k = Math.round(t * 240),
        a = 6.283185 * hash(i + 490);
      const r = 1.12 + hash(i + 879) * 2.28;
      const pos = this.path
        .getPointAt(t)
        .addScaledVector(this.frames.normals[k], Math.cos(a) * r)
        .addScaledVector(this.frames.binormals[k], Math.sin(a) * r);
      starts.push(...pos.toArray());
      ends.push(...this.frames.tangents[k].toArray());
      seeds.push(hash(i + 932));
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0],
        3,
      ),
    );
    g.setIndex([0, 1, 2, 2, 1, 3]);
    for (const [k, a, n] of [
      ["tail", starts, 3],
      ["heading", ends, 3],
      ["randomness", seeds, 1],
    ])
      g.setAttribute(
        k,
        new THREE.InstancedBufferAttribute(new Float32Array(a), n),
      );
    g.instanceCount = total;
    this.streaks = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { rate: { value: 0 }, light: { value: this.color } },
        vertexShader: `attribute vec3 tail,heading;attribute float randomness;uniform float rate;
      varying vec2 edge; varying float energy;
      void main(){
       vec4 a=modelViewMatrix*vec4(tail,1.);
       vec4 b=a+modelViewMatrix*vec4(heading*(.35+randomness*2.95)*rate,0.);
       energy=smoothstep(.5,2.5,-a.z)*(1.-smoothstep(9.,33.,-a.z))*rate*(.2+.8*randomness);
       vec2 d=(b.xy*a.z-a.xy*b.z);vec2 side=normalize(vec2(d.y,-d.x)+.000001);
       vec4 p=mix(a,b,position.y);p.xy+=side*position.x*(.002+.009*randomness+.0005*abs(p.z));
       gl_Position=projectionMatrix*p;edge=position.xy;}`,
        fragmentShader: `varying vec2 edge;varying float energy;uniform vec3 light;
      void main(){float f=max(0.,1.-abs(edge.x));gl_FragColor=vec4(mix(light,vec3(.37,.7,1.),edge.y)*2.,energy*f*f*(1.-edge.y));}`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.streaks.material.forceSinglePass = true;
    this.streaks.frustumCulled = false;
    this.group.add(this.streaks);
  }
  makeParticles() {
    const count = Math.max(
        0,
        Math.min(
          5200,
          Math.round(this.data.reverse ? this.data.after : this.data.before),
        ),
      ),
      positions = new Float32Array(count * 3),
      normals = new Float32Array(count * 3),
      binormals = new Float32Array(count * 3),
      seed = new Float32Array(count * 3),
      indices = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = 0.03 + hash(i + 20) * 0.92,
        f = Math.min(240, Math.round(t * 240)),
        point = this.path.getPointAt(t);
      positions.set(point.toArray(), i * 3);
      normals.set(this.frames.normals[f].toArray(), i * 3);
      binormals.set(this.frames.binormals[f].toArray(), i * 3);
      seed.set([hash(i + 45), hash(i + 78), hash(i + 90)], i * 3);
      indices[i] = i;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aNormal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("aBinormal", new THREE.BufferAttribute(binormals, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    geometry.setAttribute("aIndex", new THREE.BufferAttribute(indices, 1));
    this.particleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uCount: { value: this.data.count },
        uReverse: { value: this.data.reverse ? 1 : 0 },
        uColor: { value: this.color },
        uDpr: { value: Math.min(devicePixelRatio, 1.65) },
      },
      vertexShader: `attribute vec3 aNormal,aBinormal,aSeed;attribute float aIndex;uniform float uProgress,uCount,uReverse,uDpr;varying float vSelected,vAlpha;void main(){float selected=1.-step(uCount,aIndex);float p=smoothstep(.12,.87,uProgress);if(uReverse>.5)p=1.-p;float angle=aSeed.x*6.28318+p*2.4;float radius=mix(.8+aSeed.y*2.1,6.15+aSeed.y*.55,selected*p);vec3 pos=position+aNormal*cos(angle)*radius+aBinormal*sin(angle)*radius;vec4 mv=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((.65+aSeed.z*.6)*65./max(1.,-mv.z),.6,7.)*uDpr;vSelected=selected;vAlpha=(.14+aSeed.y*.54)*(1.-smoothstep(12.,40.,-mv.z))*smoothstep(.2,1.2,-mv.z);}`,
      fragmentShader: `uniform vec3 uColor;varying float vSelected,vAlpha;void main(){float d=length(gl_PointCoord-.5),core=exp(-d*d*22.);vec3 color=mix(vec3(.6,.67,.8),uColor*1.6,vSelected);gl_FragColor=vec4(color,core*vAlpha);}`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, this.particleMaterial);
    points.frustumCulled = false;
    this.group.add(points);
  }
  makeYears() {
    this.years = [];
    for (let i = 0; i < 11; i++) {
      const fraction = i / 10,
        t = 0.07 + fraction * 0.84,
        year = Math.round(
          this.data.fromYear +
            (this.data.toYear - this.data.fromYear) * fraction,
        );
      const canvas = document.createElement("canvas");
      canvas.width = 768;
      canvas.height = 384;
      const ctx = canvas.getContext("2d");
      ctx.strokeStyle = "#d4c4a03d";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(18, 12);
      ctx.lineTo(70, 12);
      ctx.moveTo(18, 12);
      ctx.lineTo(18, 54);
      ctx.moveTo(750, 360);
      ctx.lineTo(698, 360);
      ctx.moveTo(750, 360);
      ctx.lineTo(750, 318);
      ctx.stroke();
      ctx.fillStyle = "#ede4d8";
      ctx.font = "200 154px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(year), 384, 214);
      ctx.fillStyle = "#bcb6ad";
      ctx.font = "17px sans-serif";
      ctx.fillText(
        `${Math.round(this.data.count * fraction).toLocaleString()} WEEKS / ${this.data.reverse ? "RETURNING" : "BECOMING"}`,
        384,
        277,
      );
      ctx.fillStyle = "#8c99aa";
      ctx.font = "13px sans-serif";
      ctx.fillText(
        this.data.index === 0
          ? "A YEAR THAT MADE YOU"
          : "A POSSIBLE YEAR OF YOUR LIFE",
        384,
        315,
      );
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(2.45, 1.225),
          material,
        ),
        index = Math.min(240, Math.round(t * 240));
      plane.position
        .copy(this.path.getPointAt(t))
        .addScaledVector(
          this.frames.normals[index],
          (i % 2 === 0 ? -1 : 1) * 4.15,
        )
        .addScaledVector(
          this.frames.binormals[index],
          Math.sin(i * 1.7) * 0.85,
        );
      this.group.add(plane);
      this.years.push(plane);
    }
  }
  pose(progress) {
    if (!this.active) return;
    this.progress = progress;
    const clock = travelClock(progress);
    this.run = this.data.reduced ? 1 : clock.run;
    const p = this.data.reduced ? 0.39 : clock.flight;
    const { position: t, speed } = rail(p),
      age = clock.amount;
    const { fromYear, toYear, reverse, reduced } = this.data;
    const smooth = THREE.MathUtils.smoothstep;
    this.clock(p, t, fromYear + (toYear - fromYear) * age);
    this.stage = p;
    this.speed = reduced ? 0 : smooth(speed, 0.6, 2.35);
    this.flash = reduced ? 0 : Math.exp(-(((p - 0.545) / 0.025) ** 2));
    this.streaks.visible = this.speed > 0.02 && p > 0.45;
    this.streaks.material.uniforms.rate.value = this.speed;
    this.tubeMaterial.uniforms.uProgress.value = t;
    this.tubeMaterial.uniforms.uTime.value = p * 10;
    this.particleMaterial.uniforms.uProgress.value = age;
    const position = this.path.getPointAt(t),
      look = this.path.getPointAt(Math.min(0.999, t + 0.043));
    const side = reverse ? -1 : 1,
      wide = smooth(this.camera.aspect, 0.56, 1.55);
    const aim = 1 - smooth(p, 0.39, 0.55),
      sway = smooth(p, 0.52, 0.74) * (1 - smooth(p, 0.81, 0.98));
    const arc = smooth(p, 0.05, 0.462) * Math.PI;
    position.x +=
      side * aim * (2.3 * Math.cos(arc) - 0.6) + sway * Math.sin(p * 17) * 0.76;
    position.y +=
      aim * (1.45 * Math.sin(arc) - 0.74) + sway * Math.cos(p * 19) * 0.65;
    const focus = this.path.getPointAt(threshold);
    focus.x -= (0.04 + 0.145 * wide) * (position.z - focus.z);
    focus.y += 0.045 * (position.z - focus.z);
    look.x += sway * Math.sin(p * 17 + 0.44) * 0.61;
    look.y += sway * Math.cos(p * 19 + 0.43) * 0.56;
    look.lerp(focus, aim);
    const bank =
      side *
      (aim * (-0.24 + 0.55 * Math.sin(arc)) +
        sway * (0.37 * Math.sin(15 * p) + 0.15 * Math.cos(28 * p)));
    this.camera.position.copy(position);
    this.camera.up.set(Math.sin(bank), Math.cos(bank), 0);
    this.camera.lookAt(look);
    this.camera.fov =
      47 +
      10 * aim +
      27 * this.speed +
      aim * (1 - wide) * 19 -
      4 * Math.sin(arc) +
      4 * this.flash;
    this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const vp = this.path
      .getPointAt(Math.min(0.999, t + 0.089))
      .project(this.camera);
    this.vanish ??= new THREE.Vector2();
    this.vanish.set(0.5 + vp.x * 0.5, 0.5 + vp.y * 0.5);
    for (const year of this.years) {
      year.quaternion.copy(this.camera.quaternion);
      const depth = this.camera.position.z - year.position.z;
      year.material.opacity =
        0.55 *
        (1 - smooth(p, 0.786, 0.89)) *
        THREE.MathUtils.smoothstep(depth, 3, 9) *
        (1 - THREE.MathUtils.smoothstep(depth, 17, 41));
    }
  }
  finish() {
    if (!this.active) return;
    this.active = false;
    this.group.visible = false;
    this.camera.up.set(0, 1, 0);
    this.camera.fov = 43;
    this.camera.updateProjectionMatrix();
  }
  clear() {
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set();
    this.group.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        const list = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (const mat of list) {
          materials.add(mat);
          if (mat.map) textures.add(mat.map);
        }
      }
    });
    this.group.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose();
    });
    this.group.clear();
    geometries.forEach((g) => g.dispose());
    textures.forEach((t) => t.dispose());
    materials.forEach((m) => m.dispose());
  }
}

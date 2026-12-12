import * as T from "three";
import { printMemory } from "./memory-prints.js";
import { stride } from "./flight-rail.js";
const smooth = T.MathUtils.smoothstep;
const hash = (i) =>
  T.MathUtils.euclideanModulo(Math.sin(i * 231.572 + 3.55) * 12752, 1);
const surfaceVS = `varying vec3 vP,vN,vC;varying float depth;
void main(){vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vC=instanceColor;vec4 mv=viewMatrix*w;depth=-mv.z;gl_Position=projectionMatrix*mv;}`;
const surfaceFS = `varying vec3 vP,vN,vC;varying float depth;uniform vec3 tint;uniform float world,enter,release;uniform sampler2D field;
float noise(vec2 p){return texture2D(field,(p+.5)/256.).r;}
void main(){vec3 n=normalize(vN);vec3 v=normalize(cameraPosition-vP);vec2 p=vP.xz;float w=world;
float grain=noise(p*vec2(8.,82.)+vP.y*15.);float mottling=noise(p*4.+grain*.19);
float wood=step(w,.5);float rough=mix(.67+.44*mottling,.54+grain*.56+mottling*.24,wood);
float rim=pow(max(0.,1.-dot(n,v)),4.);
float glint=pow(max(.0,dot(reflect(-v,n),normalize(vec3(.06,.19,-1.)))),30.);
float shine=glint*rough+rim*.16;
vec3 col=vC*(.28+.64*max(.0,n.y)+.28*max(.0,n.z))*rough;
col+=tint*shine*.35*max(.08,grain)*n.y;
float wet=exp(-abs(abs(p.x)-1.5)*2.9)*(.28+.8*mottling)*(.4+.6*grain);
col+=vec3(1.,.57,.17)*wet*(.45+.3*sin(p.y*1.04))*max(.0,n.y);
if(vC.r>1.||vC.b>1.)col=vC;
float fog=smoothstep(1.,45.,depth);col=mix(col,tint*.56,fog*.69);
if(w>1.5&&w<3.5&&n.y>.9&&abs(vP.y)<.1){
  float seam=1.-smoothstep(.004,.016,abs(fract(p.x*.71)-.5));
  float puddle=smoothstep(.42,.56,noise(p*1.46+grain*.1));
  col+=.15*tint*(.24+.76*puddle)*exp(-abs(abs(p.x)-1.66)*1.8)*(.6+.4*sin(p.y*3.));
  col*=1.-.52*seam;
 }
 float a=enter*(1.-smoothstep(26.,51.,depth))*smoothstep(.15,.74,depth);
if(w>3.5&&abs(vP.x)>1.49){
    float breakup=noise(floor(vP.xy*19.)+.5*floor(vP.zy*19.));
    float wind=release*1.35-.22*breakup-.1*grain;
    a*=1.-smoothstep(.13,.84,wind);col+=vec3(.75,.55,1.)*exp(-abs(wind-.46)*14.);
 }if(a<.01)discard;gl_FragColor=vec4(col,a);}`;
const blendFS = `uniform sampler2D shot;uniform vec2 center;uniform float aspect,rollout,wake;varying vec2 st;
void main(){vec2 delta=st-center;float d=length(delta*vec2(aspect,1.));float edge=length(st-.5);
float blur=(wake*.013+rollout*.087)*smoothstep(.06,.65,edge);vec3 c=texture2D(shot,st).rgb;
for(int i=1;i<6;i++)c+=texture2D(shot,st-delta*blur*(float(i)/5.)).rgb;c/=6.;
float radius=mix(-.13,length(vec2(aspect,.95))*.68+.38,pow(rollout,1.55));
float mask=smoothstep(radius-.11,radius+.11,d);float halo=exp(-abs(d-radius)*13.)*sin(rollout*3.14159);
c+=vec3(1.,.78,.51)*halo*1.3;c+=vec3(.7,.84,1.)*.15*exp(-abs(delta.y)*68.)*wake;
gl_FragColor=vec4(c,mask);}`;
// Normalised ramp ends in a rising crane move, centred on the light in the original sky.
export class FirstPerson {
  constructor(orbit) {
    this.sky = orbit;
    this.camera = new T.PerspectiveCamera(66, 1, 0.06, 100);
    this.scene = new T.Scene();
    this.target = new T.WebGLRenderTarget(1, 1);
    this.quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: {
          shot: { value: this.target.texture },
          center: { value: new T.Vector2() },
          aspect: { value: 1 },
          rollout: { value: 0 },
          wake: { value: 0 },
        },
        vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: blendFS,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.quad.frustumCulled = false;
  }
  begin(data, epoch, dial) {
    this.clear();
    this.epoch = epoch;
    this.answer = dial;
    this.world = data.source;
    this.reverse = data.reverse;
    this.fromArrival = data.sourceArrival;
    const w = this.world;
    const tint = new T.Color(
      ["#ffbf83", "#8cd9ff", "#ffb679", "#5895ee", "#a184e8"][w],
    ).convertLinearToSRGB();
    this.enter = { value: 0 };
    this.uniforms = {
      release: { value: 0 },
      enter: this.enter,
      tint: { value: tint },
      world: { value: w },
      field: this.sky.u.field,
    };
    const surfaces = [],
      bulbs = [];
    const box = (x, y, z, sx, sy, sz, rgb, ry = 0, rz = 0, rx = 0) =>
      surfaces.push({ x, y, z, sx, sy, sz, rgb, ry, rz, rx });
    const steel = [0.098, 0.117, 0.158],
      dark = [0.041, 0.057, 0.092],
      amber = [1.4, 0.79, 0.35],
      blue = [0.45, 0.81, 1.35];
    const lamp = (x, y, z, rgb, k = 0.42) => {
      box(x, y, z, 0.102, 0.155, 0.1, rgb);
      bulbs.push(x, y, z, k, ...rgb);
    };
    // Deck, rails and objects are world-sized. The viewer moves past them, never the reverse.
    if (w === 0) {
      for (let i = 0; i < 148; i++)
        box(
          0,
          -0.075,
          -i * 0.4,
          3.7,
          0.15,
          0.387,
          [0.23, 0.138, 0.1].map((v) => v * (0.68 + hash(i) * 0.55)),
        );
      for (const s of [-1, 1]) {
        for (let i = 0; i < 17; i++) {
          const z = -i * 3.45;
          box(s * 1.75, 0.1, z, 0.15, 2.27, 0.15, [0.138, 0.086, 0.059]);
          lamp(s * 1.75, 1.29, z, amber);
          for (let n = 0; n < 6; n++)
            box(
              s * 1.75,
              1.06 - 0.22 * Math.sin(((n + 0.5) * Math.PI) / 6),
              z - 0.575 * (n + 0.5),
              0.036,
              0.034,
              0.59,
              steel,
              0,
              0,
              -0.2 * Math.cos(((n + 0.5) * Math.PI) / 6),
            );
        }
      }
    } else if (w === 1) {
      for (let i = 0; i < 39; i++) {
        const z = -1.51 * i;
        box(
          0.28 * Math.sin(i * 0.6),
          -0.117,
          z,
          2.56,
          0.22,
          1.29,
          [0.084, 0.23, 0.33],
          0.126 * Math.sin(i),
        );
        box(0.28 * Math.sin(i * 0.6), -0.021, z + 0.66, 2.5, 0.021, 0.02, blue);
      }
      for (let i = 0; i < 46; i++) {
        const x = (i % 2 ? -1 : 1) * (4 + hash(i) * 13),
          y = hash(i + 4) * 6 - 2,
          z = -hash(i + 13) * 62;
        for (let j = 0; j < 4; j++)
          box(
            x,
            y - j * 0.41,
            z,
            3.45 - j * 0.81,
            0.46,
            2.7 - j * 0.48,
            [0.072, 0.12, 0.2],
            i + j * 0.45,
          );
        lamp(x, y + 0.38, z, blue, 1.08);
      }
    } else {
      for (let j = 0; j < 90; j++)
        box(
          0,
          -0.1,
          -j * 0.7,
          w === 4 ? 2.7 : 5.6,
          0.2,
          0.69,
          w === 3 ? [0.061, 0.07, 0.1] : steel,
        );
      for (let s of [-1, 1]) {
        if (w === 2) {
          for (let i = 0; i < 30; i++)
            box(s * 2.32, 0.015, -i * 2, 0.15, 0.02, 1.75, [0.93, 0.51, 0.087]);
          for (let i = 0; i < 12; i++) {
            const z = -i * 5;
            box(s * 3.5, 0.47, z, 0.18, 6.5, 0.2, steel);
            box(s * 4, 3.69, z, 3.5, 0.18, 4.96, dark);
            box(s * 2.53, 3.55, z, 0.082, 0.032, 4.44, amber);
            box(s * 6, 1.24, z, 2.38, 3.55, 4.95, steel);
            box(s * 4.75, 0.7, z, 0.1, 0.163, 5, [0.89, 0.26, 0.03]);
            for (let k = 0; k < 3; k++)
              box(
                s * 4.76,
                1.83,
                z + k * 1.53 - 1.35,
                0.14,
                1,
                1.33,
                k === 1 ? dark : amber,
              );
            lamp(s * 3.46, 3.57, z, amber, 0.9);
          }
        } else if (w === 3) {
          for (let i = 0; i < 16; i++) {
            const z = -i * 3.9;
            box(s * 5.23, 1, z, 3.9, 7 + hash(i) * 3, 3.86, dark);
            box(s * 3.23, 2.88, z, 0.63, 0.12, 3.86, steel, 0, s * 0.25);
            for (let j = 0; j < 4; j++) {
              box(
                s * 3.25,
                1.62,
                z - 1.35 + j * 0.89,
                0.09,
                1.56,
                0.79,
                hash(j + i) > 0.43 ? [0.95, 0.52, 0.21] : [0.12, 0.21, 0.27],
              );
              box(s * 3.15, 1.99, z, 0.058, 0.069, 3.72, dark);
            }
            box(s * 2.76, 1.55, z, 0.052, 3.1, 0.044, steel);
            lamp(s * 2.76, 3.16, z, amber, 1.42);
          }
        } else {
          for (let i = 0; i < 160; i++) {
            let z = -hash(i * 8) * 59,
              y = hash(i + 88) * 9 - 3,
              x = s * (2.69 + hash(i + 3) * 8),
              r = hash(i + 4) * 0.9 + 0.19;
            box(
              x,
              y,
              z,
              0.9 * r,
              1.71 * r,
              0.075,
              [0.11, 0.13, 0.24],
              -0.55 * s,
              0.16,
            );
            for (let k = 0; k < 7; k++)
              bulbs.push(
                x + r * (hash(i * k + 11) - 0.5),
                y + r * (hash(i * 6 + k) - 0.5) * 1.5,
                z + 0.15,
                0.115 + hash(i + 24 * k) * 0.17,
                ...(k % 4 ? blue : amber),
              );
            for (let j = 0; j < 4; j++)
              box(
                x - 0.056 * s,
                y + r * (0.49 - j * 0.27),
                z + 0.09,
                0.65 * r,
                0.08 * r,
                0.023,
                i % 4 ? blue : amber,
                -0.55 * s,
                0.16,
              );
          }
          for (let i = 0; i < 72; i++)
            box(
              s * 1.37,
              0,
              -i * 0.78,
              0.018,
              0.02,
              0.71,
              i % 4 ? blue : amber,
            );
        }
      }
    }
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: surfaceVS,
        fragmentShader: surfaceFS,
        transparent: true,
      }),
      surfaces.length,
    );
    const obj = new T.Object3D();
    surfaces.forEach(({ x, y, z, sx, sy, sz, rgb, ry, rz, rx }, i) => {
      obj.position.set(x, y, z);
      obj.scale.set(sx, sy, sz);
      obj.rotation.set(rx, ry, rz);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      mesh.setColorAt(i, new T.Color(...rgb));
    });
    mesh.renderOrder = -1;
    this.scene.add(mesh);
    this.frames = [0, 1, 2].map((i) => {
      const mat = new T.MeshBasicMaterial({
        map: printMemory(w, this.reverse ? 2 - i : i),
        transparent: true,
        toneMapped: false,
        side: T.DoubleSide,
        depthWrite: false,
      });
      const frame = new T.Mesh(new T.PlaneGeometry(1.6, 1), mat);
      this.scene.add(frame);
      return frame;
    });
    for (let i = 0; i < 420; i++)
      bulbs.push(
        (hash(i) - 0.5) * 21,
        hash(i + 24) * 8 - 1,
        -hash(i + 5) * 65,
        0.019 + hash(i + 18) * 0.06,
        ...(i % 3 ? amber : blue),
      );
    const dust = new T.BufferGeometry();
    const arr = new T.InterleavedBuffer(new Float32Array(bulbs), 7);
    dust.setAttribute("position", new T.InterleavedBufferAttribute(arr, 3, 0));
    dust.setAttribute("power", new T.InterleavedBufferAttribute(arr, 1, 3));
    dust.setAttribute("tone", new T.InterleavedBufferAttribute(arr, 3, 4));
    const lights = new T.Points(
      dust,
      new T.ShaderMaterial({
        uniforms: {
          ...this.uniforms,
          height: { value: 1 },
          clock: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute float power;attribute vec3 tone;uniform float height,enter,clock,world;varying vec3 c;varying float rain;void main(){vec3 p=position;rain=step(.5,1.-abs(world-3.))*step(power,.1);if(world>3.5&&power>.1){float f=smoothstep(2.62,4.08,clock);p.y+=f*(1.+mod(p.z,7.));p.x*=1.+.2*f;}if(power<.1){p.x+=.36*sin(clock*3.+p.z);p.y=mod(p.y+clock*mix(.25,-9.,rain),8.);}
 vec4 a=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*a;gl_PointSize=clamp(power*height/max(-a.z,1.),1.8,230.);c=tone*enter*(world>3.5&&power>.1?smoothstep(2.6,3.65,clock):1.)*(1.-smoothstep(23.,50.,-a.z))*smoothstep(.35,1.,-a.z);}`,
        fragmentShader: `varying vec3 c;varying float rain;void main(){vec2 q=gl_PointCoord*2.-1.;q.x*=1.+8.*rain;float r=length(q);gl_FragColor=vec4(c*(.55*exp(-6.*r)+.14*exp(-3.*r)+.82*exp(-r*33.)),1.);}`,
      }),
    );
    this.lights = lights;
    lights.renderOrder = 2;
    this.scene.add(lights);
  }
  draw(renderer, progress) {
    const q = progress,
      cam = this.camera,
      sky = this.sky,
      aspect = innerWidth / innerHeight;
    const portrait = 1 - smooth(aspect, 0.56, 1.3);
    const feet = stride(q),
      steps = feet * Math.PI;
    const rise = smooth(q, 0.625, 1),
      build = smooth(q, 0, 0.16),
      pace = build * (1 - smooth(q, 0.58, 0.81));
    const sway = Math.sin(steps) * 0.066 * pace,
      bob = pace * (0.043 * Math.cos(steps * 2) - 0.013 * Math.cos(steps * 4));
    const travel = feet * 2.33 + rise * rise * 26;
    const tilt = 0.021 * pace * Math.sin(steps) + 0.135 * rise;
    // Brief glances towards the nearest memory, returning to the vanishing point on lift-off.
    const glance =
      pace *
      (0.088 - 0.035 * portrait) *
      Math.sin((q - 0.028) * Math.PI * 5.02);
    this.uniforms.release.value = smooth(q, 0.47, 0.73);
    cam.aspect = aspect;
    cam.fov = 61 + portrait * 12 + build * 7 + rise * 8;
    cam.position.set(sway, 1.48 + bob + rise * rise * 8.4, -travel);
    cam.rotation.set(
      -0.043 + 0.008 * pace * Math.sin(steps * 2) + rise * 0.21,
      0.011 * Math.sin(steps) * pace + glance,
      tilt,
      "YXZ",
    );
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.enter.value = build * (1 - smooth(q, 0.79, 0.997));
    this.lights.material.uniforms.clock.value = q * 5;
    this.lights.material.uniforms.height.value = renderer.domElement.height;
    const u = sky.u;
    u.walk.value.set(sway, bob, tilt, q);
    u.glance.value = glance;
    const w = renderer.domElement.width,
      h = renderer.domElement.height;
    this.target.setSize(w, h);
    const prev = renderer.getRenderTarget(),
      clear = renderer.autoClear;
    renderer.setRenderTarget(this.target);
    sky.draw(
      renderer,
      this.epoch + q * 5,
      this.sky.u.mouse.value,
      this.world,
      this.answer,
      this.fromArrival,
      0,
      true,
    );
    u.walk.value.set(0, 0, 0, 0);
    u.glance.value = 0;
    for (let i = 0; i < 3; i++) {
      const plane = this.frames[i],
        s = i === 1 ? 1 : -1,
        z = [9.9, 16.4, 24.7][i],
        k = z - travel;
      const size = 2.6 - portrait * 1.2;
      plane.scale.setScalar(size);
      plane.rotation.set(
        0.054,
        -s * (0.32 + 0.13 * Math.sin(q * 7)),
        0.025 * s,
      );
      plane.position.set(
        s * (2.59 - portrait * 1.4),
        2.11 + 0.12 * Math.cos(q * 6 + i),
        -z,
      );
      plane.material.opacity =
        0.94 * build * smooth(k, 1.6, 4.6) * (1 - smooth(k, 8.8, 14.8));
      plane.visible = plane.material.opacity > 0.003;
    }
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, cam);
    renderer.setRenderTarget(prev);
    const b = this.quad.material.uniforms;
    b.center.value.set(0.5, 0.52);
    b.aspect.value = aspect;
    b.rollout.value = smooth(q, 0.775, 1);
    b.wake.value = pace * 0.35 + rise;
    renderer.render(this.quad, sky.camera);
    renderer.autoClear = clear;
  }
  clear() {
    this.scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    this.scene.clear();
    this.frames = null;
    this.lights = null;
    this.target.setSize(1, 1);
  }
}

import { lensGLSL } from "./lens.js";
import * as THREE from "three";

// Three logarithmic arms, viewed at a low angle. The dust has no numerical
// meaning; the larger, category-coloured crystal layer is one point per week.
export function spiral(r, arm, spread, height) {
  const theta = (arm * Math.PI * 2) / 3 + Math.log(1 + r * 0.57) * 3.3 + spread;
  const x = r * Math.cos(theta),
    y = 0.4 * r * Math.sin(theta) + height;
  return [
    0.98 * x - 0.2 * y,
    0.2 * x + 0.98 * y,
    0.88 * r * Math.sin(theta) - height * 0.4,
  ];
}
export function makeGalaxy(hash, mobile, u) {
  const count = mobile ? 27000 : 63000;
  const pos = [],
    colors = [],
    sizes = [];
  for (let i = 0; i < count; i++) {
    const f = hash(i * 7),
      u = hash(i * 7 + 1),
      v = hash(i * 7 + 2),
      h = hash(i * 7 + 3),
      k = hash(i * 7 + 4);
    const core = i % 4 === 0;
    const radius = core ? Math.pow(f, 1.7) * 2.3 : f * 7.65;
    const spread = core ? u * 6.28 : (u - v) * (0.38 + 1.5 * h * h);
    const thickness = (h - k) * (0.22 + 0.56 * Math.exp(-radius));
    pos.push(...spiral(radius, i % 3, spread, thickness));
    const color = new THREE.Color("#ffcb8d").lerp(
      new THREE.Color("#729cec"),
      Math.min(1, radius / 6.6),
    );
    color.multiplyScalar((0.18 + 0.85 * v) * (1 - Math.pow(radius / 7.65, 3)));
    colors.push(color.r, color.g, color.b);
    sizes.push(hash(i * 7 + 5));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("seed", new THREE.Float32BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCursor: u.uCursor,
      uViewport: u.uViewport,
      uOrigin: u.uOrigin,
      uPulseAge: u.uPulseAge,
      time: { value: 0 },
      density: { value: 1 },
    },
    vertexShader: `${lensGLSL} attribute float seed; attribute vec3 color; uniform float time,density; varying vec3 tint;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      float mist=step(.87,seed);
      float gain=.75+.25*sin(time*.55+seed*182.);
      gl_Position=projectionMatrix*mv;
      float lit=lens(gl_Position);
      float echo=length(position-uOrigin)-uPulseAge*4.;
      float ripple=exp(-echo*echo*2.-uPulseAge*1.24);
      gl_Position.xy+=(uCursor*gl_Position.w-gl_Position.xy)*lit*.29;
      gl_Position.xy+=ripple*normalize(gl_Position.xy+vec2(.0001))*.24;
      gain*=1.+lit*1.15+ripple*1.7;
      gl_PointSize=(1.+lit*.18+ripple*.23)*density*clamp((2.+seed*3.+mist*38.)*24./max(6.,-mv.z),1.,95.);
      tint=mix(color,vec3(.93,.49,.19),lit*.46)*mix(.26,.013,mist)*gain;
    }`,
    fragmentShader: `varying vec3 tint;void main(){vec2 v=gl_PointCoord-.5;gl_FragColor=vec4(tint*exp(-dot(v,v)*15.),1.);}`,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  return stars;
}

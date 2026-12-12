import * as THREE from "three";
import { atmosphere } from "./orbit-shot.js";
const tau = Math.PI * 2;
// The curved wall can project outside the mouth when seen obliquely. Clip
// rays on the dial plane, not a screen-space circle or the rotating gimbals.
const gateClip = `
uniform vec3 gatePosition,gateAxis;
void apertureTest(vec3 point) {
 vec3 eye=cameraPosition-gatePosition;
 float front=dot(eye,gateAxis);
 float back=dot(gatePosition-point,gateAxis);
 if(front>0. && back>0.){
   vec3 hit=eye+(point-cameraPosition)*front/(front+back);
   if(dot(hit,hit)>3.704*3.704)discard;
 }
}`;
// Use a continuous cylindrical chart: the angular seam cannot cut across a filament.
export const nebulaFragment = `
${atmosphere}
${gateClip}
varying vec2 vUv; varying vec3 vPos;
uniform float uTime,uProgress,chapter;uniform vec3 uColor;
void main(){
 apertureTest(vPos);
 float z=vUv.x,a=vUv.y*6.2831853,dist=length(cameraPosition-vPos);
 float t=uTime*.07;
 float swirl=z*(21.+chapter*2.4)+1.4*sin(z*14.+chapter)+t;
 if(chapter==1.)swirl=sin(z*13.+t)*2.;
 if(chapter==2.)swirl=z*5.;
 vec2 disk=vec2(cos(a+swirl),sin(a+swirl));
 vec2 p=disk*(3.9+cos(z*25.))+vec2(z*15.,z*23.-t);
 float field0=fb(p*.47+4.);
 vec2 wind=vec2(field0,fb(p*.55+t));
 float vapor=fb(p*1.46+wind*3.6);
 float cloud=fb(p*2.+wind*4.2+vapor*1.8);
 float fire=fb(p*4.+wind*6.+vec2(cloud,vapor)*2.);
 float lanes=pow(max(.0,1.-abs(vapor-.53)*2.),3.);
 float heat=max(.0,(vapor*.7+cloud*.55+field0*.4-.54));
 float arc=4.*sq(sq(heat))*lanes*(.3+fire);
 float depth=smoothstep(6.,88.,dist);
 vec3 dark=vec3(.0006,.004,.013);
 vec3 b=mix(vec3(.05,.32,.72),vec3(.32,.066,.19),smoothstep(.25,.86,field0));
 vec3 tint=mix(b,uColor*1.35,smoothstep(.37,.65,cloud));
 vec3 color=dark+arc*(.4+tint)*tint+sq(heat)*b*.34;
 float streak=bell(abs(vapor-.54)+.09*(fire-.5),.023);
 color+=streak*heat*heat*uColor*(.16+fire);
 color*=.24+.75*smoothstep(.22,.55,fire);
 if(chapter==1.){
 float veil=abs(disk.y-.41*sin(z*31.+disk.x*2.+t));
 color=mix(color,vec3(.008,.026,.133)*(.4+vapor),.42)+vec3(.02,.53,.51)*exp(-veil*5.)*(.29+fire*1.3)*n(vec2(z*415.+sin(a)*9.,cos(a)*5.+t));
 }
 if(chapter==2.){vec2 cells=vec2(vUv.y*177.,z*332.);float windows=step(.64,h(cells))*step(.27,fract(cells.x))*step(.35,fract(cells.y));color+=vec3(1.,.64,.32)*windows*heat*1.4;}
 if(chapter==3.)color=mix(color,vec3(.87,.22,.04)*pow(heat,3.)*(.42+fire)*2.,.65);
 if(chapter==4.)color=color.brg*vec3(.89,.25,1.35)*(.35+vapor);
 color+=stars(p,23.)*.85+stars(p*.25,360.)*.16;
 float flight=smoothstep(.31,.64,uProgress);
 color*=.54+.46*flight;
 color+=mix(vec3(.16,.48,1.),uColor,.6)*depth*depth*(.08+cloud*.43);
 float thread=fract(17.*vUv.y+z*6.+.24*wind.x+sin(z*9.)*.45);
 color+=(vec3(.12,.41,1.)+uColor)*bell(thread-.5,.018)*smoothstep(.56,.85,cloud)*flight*.43;
 gl_FragColor=vec4(color,1.);
}`;
// Rocks, planets and a distant luminous exit are separate meshes; parallax and
// occlusion are entirely camera-driven, including when scrubbing backwards.
export function debris(tunnel, rand) {
  const { path, frames, group, mobile, data, color, noise } = tunnel;
  const uniforms = {
    ...tunnel.gate,
    field: { value: noise },
    lightColor: { value: color },
  };
  const geo =
      data.index === 2
        ? new THREE.BoxGeometry(1, 1, 1)
        : new THREE.IcosahedronGeometry(1, data.index === 1 ? 0 : 3),
    a = geo.attributes.position;
  if (data.index !== 2)
    for (let i = 0; i < a.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(a, i);
      const n =
        1 +
        0.12 * Math.sin(v.x * 6 + v.y * 3) * Math.cos(v.z * 11) +
        0.14 * Math.cos(v.x * 3 - v.y + v.z * 5);
      a.setXYZ(i, v.x * n, v.y * n, v.z * n);
    }
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  for (let i = 0; i < a.count; i++) {
    const v = new THREE.Vector3()
      .fromBufferAttribute(normals, i)
      .lerp(new THREE.Vector3().fromBufferAttribute(a, i).normalize(), 0.74)
      .normalize();
    normals.setXYZ(i, v.x, v.y, v.z);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 pos,norm,local;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);pos=w.xyz;local=position;norm=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${atmosphere}
${gateClip}
uniform vec3 lightColor;varying vec3 pos,norm,local;
 void main(){apertureTest(pos);vec3 N=normalize(norm);vec3 V=normalize(cameraPosition-pos);
 float d=length(cameraPosition-pos);float fleck=fb(local.xy*11.+local.z*9.);N=normalize(N+vec3(fleck-.5,fb(local.xz*12.+fleck*4.)-.5,0.)*.72);
 float lighting=max(0.,dot(N,normalize(vec3(.53,.72,-.8))));
 float rim=pow(1.-clamp(dot(V,N),0.,1.),4.);
 vec3 c=vec3(.009,.018,.033)*(.3+fleck)+vec3(.04,.09,.14)*max(0.,N.y)*fleck;
 c+=lightColor*lighting*lighting*fleck*1.6+lightColor*rim*.34;
 gl_FragColor=vec4(mix(c,vec3(.045,.067,.11),smoothstep(7.,33.,d)),1.);}`,
  });
  const mesh = new THREE.InstancedMesh(
    geo,
    mat,
    data.index === 4 ? 230 : mobile ? 300 : 690,
  );
  const o = new THREE.Object3D();
  for (let i = 0; i < mesh.count; i++) {
    const t = 0.06 + 0.92 * rand(i + 62),
      f = Math.round(t * 240),
      theta = rand(i + 7) * tau,
      scale = 0.008 + 0.44 * Math.pow(rand(i + 31), 6);
    const r =
      2.55 + scale + rand(i + 75) * (3.7 - scale) + (t < 0.415 ? 3.2 : 0);
    o.position
      .copy(path.getPointAt(t))
      .addScaledVector(frames.normals[f], Math.cos(theta) * r)
      .addScaledVector(frames.binormals[f], Math.sin(theta) * r);
    o.rotation.set(rand(i + 3) * tau, rand(i + 9) * tau, theta);
    o.scale.set(scale, scale * (0.5 + rand(i + 2) * 0.75), scale * 0.86);
    if (data.index === 1) o.scale.set(scale * 0.42, scale * 1.61, scale * 0.43);
    if (data.index === 2) {
      o.rotation.set(0, 0, theta);
      o.scale.set(0.3 + scale, 0.18 + scale, 0.37 + scale * 4);
    }
    if (data.index === 3) o.scale.multiplyScalar(0.31);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.frustumCulled = false;
  group.add(mesh);
  const planetShader = `${atmosphere}
${gateClip}
 varying vec3 P,N;uniform vec3 lightColor;uniform float phase;
 void main(){apertureTest(P);vec3 v=normalize(cameraPosition-P);vec3 n0=normalize(N);
 vec3 sun=normalize(vec3(-sign(phase)*.71,.4,-.5));float at=dot(n0,sun);
 vec2 p=n0.xy*4.2+n0.z*2.;float ground=fb(p+fb(p*.8)*4.);
 float bands=fb(vec2(n0.y*32.+ground*1.8,n0.x*2.));
 float face=max(at,0.);float rim=pow(1.-clamp(dot(n0,v),0.,1.),4.);
 vec3 dust=mix(vec3(.015,.032,.054),lightColor*1.32,ground*bands);
 vec3 col=dust*(.08+face*3.9)+vec3(.37,.67,1.)*rim*(.15+face*1.97);
 col+=vec3(.98,.68,.4)*smoothstep(.35,.81,ground)*face*face*1.3;
 col=mix(col,vec3(.16,.23,.37),smoothstep(16.,53.,length(cameraPosition-P)));
 gl_FragColor=vec4(col,1.);}`;
  const planetVS = `varying vec3 P,N;void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
  for (const [t, side] of [
    [0.525, -1],
    [0.72, 1],
  ]) {
    if (
      data.index === 2 ||
      data.index === 4 ||
      (data.index === 1 && t !== 0.525)
    )
      continue;
    const radius = side > 0 ? 2.23 : 1.62;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 80, 48),
      new THREE.ShaderMaterial({
        uniforms: { ...uniforms, phase: { value: side } },
        vertexShader: planetVS,
        fragmentShader: planetShader,
      }),
    );
    sphere.position
      .copy(path.getPointAt(t))
      .add(new THREE.Vector3(side * (radius + 1.67), side * 0.91, 0));
    group.add(sphere);
    if (side < 0 || data.index === 2) continue;
    const belt = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.18, radius * 1.83, 144),
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        vertexShader: `varying vec3 P;varying float r;void main(){P=(modelMatrix*vec4(position,1.)).xyz;r=length(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `${atmosphere}
${gateClip}
varying vec3 P;varying float r;uniform vec3 lightColor;
 void main(){apertureTest(P);float b=n(vec2(r*96.,.2))*.5+.5*n(vec2(r*36.,3.));gl_FragColor=vec4(lightColor*(.24+1.5*b),b*(1.-bell(r-3.55,.04)));}`,
      }),
    );
    belt.rotation.set(1.32, 0, 0);
    belt.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), t > 0.5 ? 0.45 : -0.31);
    sphere.add(belt);
  }
  const exit = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 24),
    new THREE.ShaderMaterial({
      uniforms: tunnel.gate,
      side: THREE.DoubleSide,
      vertexShader: planetVS,
      fragmentShader: `${gateClip}
varying vec3 P;void main(){apertureTest(P);gl_FragColor=vec4(.003,.005,.014,1.);}`,
    }),
  );
  exit.position
    .copy(path.getPointAt(1))
    .addScaledVector(path.getTangentAt(1), 8.8);
  group.add(exit);
}
// A speed-driven radial shutter in linear colour space before the filmic transform.
export const shutter = {
  uniforms: {
    tDiffuse: { value: null },
    speed: { value: 0 },
    flash: { value: 0 },
    center: { value: new THREE.Vector2() },
    aspect: { value: 1 },
  },
  vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float speed,flash,aspect;uniform vec2 center;
void main(){
 vec2 d=v-center;
 vec2 metric=d*vec2(aspect,1.);
 float r=length(metric);
 float lens=exp(-abs(r-.245)*13.)*flash;
 vec2 uv=v-d*(lens*.37+flash*.075);
 vec2 q=d*min(dot(metric,metric),.75)*(speed*.96+flash*.8);
 vec3 c=vec3(0.);
 for(int i=0;i<8;i++)c+=texture2D(tDiffuse,uv-q*float(i)*.018).rgb;
 c*=.125;
 c.r=mix(c.r,texture2D(tDiffuse,uv+q*.024).r,.27);
 c.b=mix(c.b,texture2D(tDiffuse,uv-q*.031).b,.3);
 c+=vec3(.28,.55,1.)*flash*(exp(-r*3.5)*.72+exp(-abs(metric.y)*170.-r*3.5));
 c+=vec3(.45,.7,1.)*lens*.23;
 gl_FragColor=vec4(c,1.);
}`,
};

// This pass follows OutputPass. The destination and the composed flight now
// share the display encoding, so the last pixel is identical across the cut.
export const aperture = {
  uniforms: {
    tDiffuse: { value: null },
    land: { value: null },
    center: { value: new THREE.Vector2() },
    radius: { value: 0 },
    aspect: { value: 1 },
    progress: { value: 0 },
    tint: { value: new THREE.Color() },
  },
  vertexShader: shutter.vertexShader,
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse,land;uniform vec2 center;uniform float radius,aspect,progress;uniform vec3 tint;
 void main(){
 vec2 metric=vec2(aspect,1.);vec2 d=(v-center)*metric;
 float l=length(d),r=l/radius;
 float a=atan(d.y,d.x);float water=atan(d.x,d.y)*3.+progress*31.;
 float turbulence=.006*sin(a*17.+progress*27.)+.003*sin(49.*a-water);
 float delta=r-1.+turbulence;
 float ring=exp(-abs(delta)*13.),shear=exp(-abs(delta)*4.);
 float release=smoothstep(.87,.99,progress);
 float twist=.16*shear*(1.-release);
 vec2 rotor=mat2(cos(twist),-sin(twist),sin(twist),cos(twist))*d;
 vec2 exitUV=.5+rotor/(metric*(.40+radius*1.6))*(.92-.14*shear);
 exitUV=mix(exitUV,v,release);
 vec3 home=texture2D(land,exitUV).rgb;
 vec2 b=v-rotor*shear*.21/metric;
 vec3 exterior=texture2D(tDiffuse,b).rgb;
 exterior.r=texture2D(tDiffuse,b+.007*rotor*shear).r;
 vec3 c=mix(home,exterior,smoothstep(-.04,.055,delta));
 vec3 corona=mix(vec3(.25,.64,1.),vec3(1.,.68,.33),.5+.5*sin(a*2.+progress*22.));
 float flare=exp(-abs(delta)*135.)+ring*.49+shear*.12;
 c+=corona*flare*(1.-release)+tint*.13*ring;
 float x=abs(d.y-radius*.09); c+=corona*exp(-x*175.-abs(d.x-radius)*6.)*(1.-release)*.56;
 vec3 original=texture2D(tDiffuse,v).rgb;
 gl_FragColor=vec4(mix(original,mix(c,home,release),smoothstep(.69,.766,progress)),1.);
 }`,
};

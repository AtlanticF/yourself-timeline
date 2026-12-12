import * as THREE from "three";
import { atmosphere } from "./orbit-shot.js";

// A single rail coordinate for the mechanical iris, corridor entrance and focus pull.
export const threshold = 0.35;
const tau = Math.PI * 2;
const vertex = `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// The large foreground world is ray/sphere intersected, so the terminator and
// atmosphere retain their scale even as the camera passes over the pole.
const landscape = `${atmosphere}
varying vec3 ray;
uniform vec3 tint,center;
uniform float time,chapter;
void main(){
 vec3 dir=normalize(ray),oc=center-cameraPosition;
 vec3 sun=normalize(vec3(chapter==4.?.228:.34,chapter==4.?.29:.095,-1.));
 float a=dot(oc,dir),r=19.,b=length(oc-a*dir),edge=b-r;
 vec2 st=dir.xy/(1.25-dir.z);
 vec2 dust=mat2(.94,-.34,.34,.94)*st*vec2(3.,10.)+chapter*.4;
 float gas=fb(dust*1.3+fb(dust)*2.3),cloud=fb(dust*2.+gas*4.);
 float milky=pow(max(.0,gas+cloud*.6-.3),3.)*exp(-abs(dust.y-.15-chapter*.4)*1.15);
 vec3 sky=vec3(.001,.004,.012)+milky*mix(vec3(.08,.25,.62),tint*.86,cloud);
 sky+=stars(st,88.)*.86+stars(st,212.)*.27+stars(st,450.)*.11;
 float solar=length(dir-sun);
 vec3 gold=vec3(1.,.53,.195);
 if(chapter==1.)gold=vec3(.135,.38,.68);
 if(chapter==2.)gold=vec3(.96,.36,.12);
 if(chapter==3.)gold=vec3(.73,.17,.105);
 if(chapter==4.)gold=vec3(.39,.096,.19);
 sky+=gold*(.009/(.001+solar*solar)+.055*exp(-solar*4.));
 sky+=vec3(6.)*(1.-smoothstep(.006,.011,solar));
 // A moon seen from the umbra, and high-altitude luminous curtains.
 if(chapter==1. || chapter==4.){
   vec2 c=dir.xy-sun.xy;
   float radius=chapter==1.?.052:.096;
   float e=length(c)-radius;
   float rim=atan(c.y,c.x);
   vec3 normals=normalize(vec3(c,sqrt(max(.00001,radius*radius-dot(c,c)))));
   float storm=.58+.42*n(vec2(rim*13.,time*.22));
   vec3 sphere=vec3(.0006,.002,.009);
   if(chapter==1.)sphere+=vec3(.6,.88,1.)*pow(max(0.,dot(normals,normalize(vec3(-.8,.47,.11)))),1.5)*fb(c*136.+.2)*2.4;
   sky=mix(sphere,sky,smoothstep(-.001,.001,e));
   sky+=gold*(bell(e,.0018)*4.+exp(-abs(e)*46.)*1.6*storm);
 }
 if(chapter==1.){
   float arc=.18+.08*sin(4.*dir.x+time*.32)+.24*dir.x+.064*fb(dir.xy*11.);
   float aurora=dir.y-arc;
   float shaft=n(vec2(dir.x*215.-dir.y*41.,time*.5));
   sky+=mix(vec3(.06,.84,.56),vec3(.37,.18,.95),smoothstep(.0,.23,aurora))*(.15+shaft)*exp(-abs(aurora)*12.)*smoothstep(-.05,.023,aurora);
 }
 if(chapter==2.||chapter==3.){
   for(int j=0;j<5;j++){
     float id=float(j),x=dir.x+id*.24-.6+time*.055;
     float y=dir.y+dir.x*.38-.48+id*.14;
     sky+=vec3(.49,.81,1.)*(bell(y,.00085)*bell(x,.057)+bell(length(vec2(x+.048,y)),.0023));
   }
 }
 if(a>0.){
   vec3 normal=normalize((a-sqrt(max(0.,r*r-b*b)))*dir-oc);
   float facing=dot(normal,sun),day=smoothstep(-.085,.34,facing);
   float fresnel=1.-max(0.,dot(normal,-dir));
   if(edge<.015){
     vec2 p=vec2(atan(normal.x,normal.y),normal.z)*vec2(12.,10.)+vec2(1.,-time*.013)+chapter*8.;
     float land=fb(p+fb(p*.48)*2.);
     float elevation=fb(3.*p+land*2.);
     float coast=land+.12*elevation;
     vec3 albedo=mix(vec3(.004,.048,.125),vec3(.11,.126,.085)*(.35+elevation),smoothstep(.57,.61,coast));
     float wind=fb(p*1.23+vec2(fb(p*1.32+time*.005),land)*2.5);
     float cirrus=smoothstep(.45,.77,wind+.1*elevation);
     float lights=smoothstep(.49,.76,fb(p*11.))*bell(coast-.622,.047)*smoothstep(.48,.89,n(p*132.));
     
     if(chapter==2.)lights+=smoothstep(.57,.73,elevation)*step(.65,h(p*351.))*.41;
     vec3 night=vec3(.002,.006,.014)+gold*lights*(1.-cirrus)*3.2;
     vec3 ground=mix(albedo,vec3(.68,.755,.85)*(.4+elevation),cirrus)*(.06+day*1.34);
     ground+=vec3(.1,.38,.98)*sq(fresnel)*(.15+day);
     ground+=night*(1.-day)+vec3(1.,.7,.43)*pow(max(0.,dot(reflect(dir,normal),sun)),80.)*(1.-cirrus);
     sky=mix(ground,sky,smoothstep(-.015,.015,edge));
   }
   sky+=(vec3(.06,.37,1.)*(.36+day)+gold*exp(-solar*6.)*3.)*(.38*exp(-abs(edge)*1.75)+1.1*exp(-abs(edge)*12.));
 }
 float lens=exp(-solar*9.)*smoothstep(-.3,.4,length(oc-dot(oc,sun)*sun)-r);
 if(chapter==1.||chapter==4.)lens*=smoothstep(.08,.18,solar)*.35;
 sky+=lens*gold*(3.+1.3*bell(dir.y-sun.y,.0022));
 gl_FragColor=vec4(sky,1.);
}`;

// Machined brass, a lit inner bevel and finely divided escapement teeth.
const enamel = `${atmosphere}
varying vec2 st;uniform vec3 tint;uniform float time,band;
void main(){
 float a=st.x*6.283185, r=st.y, y=abs(r-.5);
 float key=.5+.5*cos(a*2.+band-time*.25);
 float grain=n(vec2(st.x*120.,r*67.));
 float brassy=.05+.95*pow(key,6.);
 vec3 bronze=mix(vec3(.03,.026,.025),vec3(.92,.48,.19),brassy*(.6+.4*grain));
 vec3 paint=bronze*(.21+.7*bell(y-.39,.043)+1.7*bell(y-.46,.018));
 float major=abs(fract(st.x*12.+.5)-.5);
 float minor=abs(fract(st.x*60.+.5)-.5);
 float mark=(1.-smoothstep(.012,.024,major))*(1.-smoothstep(.34,.4,y));
 mark+= (1.-smoothstep(.042,.077,minor))*step(.47,r)*step(r,.85);
 paint+=(tint+.36)*mark*(.65+brassy);
 paint+=vec3(1.,.59,.26)*bell(y-.485,.013)*2.1;
 paint+=vec3(.2,.47,.8)*bell(y-.294,.013)*.42;
 gl_FragColor=vec4(paint,1.);
}`;
const plasma = `${atmosphere}
varying vec2 st;uniform vec3 tint;uniform float time;
void main(){
 vec2 q=st*2.-1.;float r=length(q)*2.12;float d=r-1.;
 float a=atan(q.y,q.x)+1.3*log(r+.2)-time*.82;
 vec2 flow=vec2(cos(a),sin(a))*(1.8+d*2.);
 float turbulence=fb(flow*3.+vec2(d*8.,time*.43));
 float flame=fb(flow*6.+turbulence*2.5+d*40.);
 float wind=d+.032*(flame-.5)+.038*(turbulence-.5);
 float fine=bell(wind,.009)+.33*bell(d+.036,.004);
 vec3 c=mix(tint,vec3(.21,.59,1.),smoothstep(.22,.73,turbulence));
 c=c*(exp(-abs(wind)*12.)*(.36+flame*1.3)*turbulence+fine*2.8);
 c+=vec3(1.,.84,.57)*bell(d,.003)*4.;
 c+=vec3(1.,.56,.24)*bell(q.y-.09,.0013)*exp(-abs(q.x-.46)*4.);
 gl_FragColor=vec4(c,1.);
}`;
function ring(parent, r, width, mat) {
  const g = new THREE.RingGeometry(r - width / 2, r + width / 2, 256);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (i % 257) / 256, Math.floor(i / 257));
  const m = new THREE.Mesh(g, mat);
  parent.add(m);
  return m;
}
export function chronometer(tunnel) {
  const { group, gate, data, noise, color } = tunnel;
  const clock = new THREE.Group();

  clock.position.copy(gate.gatePosition.value);
  clock.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    gate.gateAxis.value,
  );
  group.add(clock);
  const time = { value: 0 },
    common = { time, field: { value: noise }, tint: { value: color } };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: {
        ...common,
        chapter: { value: data.index },
        center: { value: new THREE.Vector3(15, -14.4, 4) },
      },
      vertexShader: `varying vec3 ray;void main(){ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,.99999,1.);}`,
      fragmentShader: landscape,
      depthWrite: false,
      depthTest: false,
    }),
  );
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  group.add(sky);
  const vortex = new THREE.Mesh(
    new THREE.PlaneGeometry(15.7, 15.7),
    new THREE.ShaderMaterial({
      uniforms: common,
      vertexShader: vertex,
      fragmentShader: plasma,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  vortex.position.z = 0.08;
  clock.add(vortex);
  const hoops = [3.96, 4.5, 5.25, 6.23].map((r, i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...common, band: { value: i } },
      vertexShader: vertex,
      fragmentShader: enamel,
      side: THREE.DoubleSide,
    });
    const rim = ring(clock, r, [0.15, 0.46, 0.115, 0.24][i], mat);
    rim.position.z = [0.1, 0.39, -0.5, 1.36][i];
    return rim;
  });
  // Gimbals in different planes rather than a camera-facing clock face.
  const marks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.77, 0.365) }),
    144,
  );
  const o = new THREE.Object3D();
  for (let i = 0; i < 144; i++) {
    const a = (tau * i) / 144,
      d = i % 12 === 0 ? 0.46 : i % 3 === 0 ? 0.22 : 0.072;
    o.position.set(
      Math.cos(a) * (4.79 + d / 2),
      Math.sin(a) * (4.79 + d / 2),
      0.055,
    );
    o.rotation.z = a;
    o.scale.set(d, i % 12 === 0 ? 0.052 : 0.018, 0.071);
    o.updateMatrix();
    marks.setMatrixAt(i, o.matrix);
  }
  hoops[1].add(marks);
  const pointer = new THREE.Group();
  clock.add(pointer);
  const hand = new THREE.Mesh(
    new THREE.ConeGeometry(0.073, 2.08, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.34, 0.49) }),
  );
  hand.position.set(0, 4.87, 0.97);
  pointer.add(hand);
  const pin = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.8) }),
  );
  pin.position.set(0, 3.8, 0.96);
  pointer.add(pin);
  return (p, t, years) => {
    time.value = p * 10;
    clock.visible = t < 0.39;
    sky.visible = t < 0.406;
    const spin = (data.reverse ? -1 : 1) * p;
    hoops[0].rotation.z = spin * 0.68;
    hoops[1].rotation.z = -spin * 0.39;
    hoops[2].rotation.set(
      0.67 * Math.sin(p * 7 + 0.2),
      0.87 * Math.cos(p * 5),
      spin * 1.81,
    );
    hoops[3].rotation.set(
      -0.72 * Math.cos(p * 5),
      -0.92 * Math.sin(p * 5 + 0.38),
      -spin * 0.92,
    );
    pointer.rotation.z = (-tau * years) / 12;
  };
}

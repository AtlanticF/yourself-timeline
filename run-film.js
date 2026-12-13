import * as T from "three";
// Optical pass in display space. Depth is measured from the taking lens, not
// distance to screen centre. Motion uses a fixed shutter interval, even on seek.
const fs = `uniform sampler2D shot,zBuffer;uniform vec2 pixel;uniform float aspect,rollout,wake,focus,clock,world,amount;
uniform mat4 reproject;varying vec2 st;
float rng(vec2 v){vec3 p=fract(v.xyx*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec2 delta=st-vec2(.5,.52);float d=length(delta*vec2(aspect,1.));float edge=length(st-.5);
 float z=texture2D(zBuffer,st).r,depth=.06/(1.-z*.9994);
 vec4 prev=reproject*vec4(st*2.-1.,z*2.-1.,1.);
 vec2 flow=(prev.xy/max(.01,prev.w)*.5+.5)-st;
 if(z>.99998)flow=-delta*(.0009+.008*wake);
 float coc=clamp(abs(1.-focus/depth)*1.12,0.,4.5)*amount;
 flow=clamp(flow,vec2(-.028),vec2(.028))*.69;
 flow-=delta*rollout*.075;
 vec3 center=texture2D(shot,st).rgb;
 vec3 c=center*2.,bloom=vec3(0.);float total=2.;
 vec2 a=vec2(.919,.394);float rand=rng(gl_FragCoord.xy+floor(clock*24.));
 for(int i=0;i<10;i++){
  a=mat2(-.73737,.67549,-.67549,-.73737)*a;float t=(float(i)+rand)*.10;
  vec2 disk=a*sqrt(t)*pixel;
  vec2 uv=st+disk*coc+(t-.5)*flow;
  vec3 sampleC=texture2D(shot,uv).rgb;float wt=1.+.34*max(sampleC.r,sampleC.b);
  c+=sampleC*wt;total+=wt;
  vec3 l=texture2D(shot,st+disk*vec2(40.,17.)).rgb;
  bloom+=max(vec3(0.),l-.74)*.1;
 }
 c/=total;
 c+=bloom*vec3(.76,.53,.38)*amount;
 c+=vec3(.06,.023,.011)*max(.0,bloom.r-bloom.b);
 // Soft highlight rolloff, open blue shade, slight warm film shoulder.
 vec3 hi=max(vec3(.0),c-.67);c-=hi*hi/(hi+.33)*amount;
 c=mix(c,smoothstep(vec3(-.038),vec3(1.06),c),.19*amount);
 c+=vec3(.009,.017,.035)*amount*(1.-smoothstep(.0,.54,c.g));
 c*=1.-amount*.32*edge*edge;
 float radius=mix(-.13,length(vec2(aspect,.95))*.68+.38,pow(rollout,1.55));
 float mask=smoothstep(radius-.11,radius+.11,d);float halo=exp(-abs(d-radius)*13.)*sin(rollout*3.14159);
 c+=vec3(1.,.78,.51)*halo*1.3;c+=vec3(.7,.84,1.)*.15*exp(-abs(delta.y)*68.)*wake;
 c+=(rand-.5)*.023*amount;
 gl_FragColor=vec4(c,mask);
}`;
export function optics(target) {
  const uniforms = {
    shot: { value: target.texture },
    zBuffer: { value: target.depthTexture },
    aspect: { value: 1 },
    pixel: { value: new T.Vector2() },
    rollout: { value: 0 },
    wake: { value: 0 },
    focus: { value: 7 },
    clock: { value: 0 },
    amount: { value: 0 },
    reproject: { value: new T.Matrix4() },
  };
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: fs,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

// Rain has a velocity-projected streak. Ember, salt, steam and firefly layers
// share the same point buffer, but drift with individual phases in world space.
export function atmosphere(scene, u, lights) {
  const count = [740, 1350, 470, 3100, 1200][u.chapter.value];
  let seed = 84038;
  const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let i = 0; i < count; i++)
    lights.push(
      (rnd() - 0.5) * 17,
      rnd() * 10,
      -rnd() * 55,
      0.027 + rnd() * 0.052,
      u.chapter.value === 3 ? 4 : 5,
      rnd(),
    );
  const geom = new T.BufferGeometry(),
    buf = new T.InterleavedBuffer(new Float32Array(lights), 6);
  geom.setAttribute("position", new T.InterleavedBufferAttribute(buf, 3, 0));
  geom.setAttribute("params", new T.InterleavedBufferAttribute(buf, 3, 3));
  const points = new T.Points(
    geom,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 params;uniform float seconds,chapter,entrance;uniform vec2 size;varying vec3 col;varying float kind;
 void main(){float s=params.x;kind=params.y;float phase=params.z;vec3 p=position;float visibility=1.;
 if(kind==3.){float f=smoothstep(2.4,3.9,seconds);p.y+=f*(1.+mod(p.z,7.));p.x*=1.+.18*f;visibility=f;}
 if(kind==4.){p.y=mod(p.y-seconds*(9.+phase*5.),10.);p.x+=seconds*.34;s*=2.67;}
 if(kind==5.){p.y=mod(p.y+seconds*(.36+phase*.48),10.);p.x+=sin(seconds*1.8+p.z)*.6;visibility=.55+.45*sin(seconds*4.+phase*199.);}
 vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(s*size.y/max(1.,-v.z),1.7,244.);
 col=kind==2.?vec3(1.,.19,.052):kind==1.||kind==3.||kind==4.||(kind==5.&&chapter==1.)?vec3(.36,.79,1.):vec3(1.,.66,.27);
 col*=visibility*entrance*smoothstep(.26,1.1,-v.z)*(1.-smoothstep(19.,50.,-v.z));}`,
      fragmentShader: `varying vec3 col;varying float kind;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);
 float g=(.32*exp(-6.*d)+.072*exp(-3.*d)+.78*exp(-d*31.))*(1.-smoothstep(.73,1.,d));
 if(kind==4.)g=.39*exp(-abs(p.x+p.y*.123)*26.)*(1.-abs(p.y));
 else if(kind==5.)g=exp(-d*d*9.);
 else if(kind!=3.)g+=.19*exp(-abs(p.y)*104.-abs(p.x)*4.);
 gl_FragColor=vec4(col*g,1.);}`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);
}

// Track the active stretch of road with a texel-snapped orthographic sun camera.
// Only solid instances cast; exposure is applied separately in the main pass.
export class Sunlight {
  constructor() {
    this.camera = new T.OrthographicCamera(-16, 16, 11, -11, 0.15, 85);
    this.target = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1),
    });
    this.mat = new T.MeshBasicMaterial({
      side: T.DoubleSide,
      colorWrite: false,
    });
    this.camera.layers.set(2);
    this.transform = new T.Matrix4();
  }
  draw(renderer, scene, u, z) {
    const light = this.camera,
      n = innerWidth > 740 ? 1024 : 512;
    this.target.setSize(n, n);
    const center = new T.Vector3(0, 0, -z - 8);
    light.position.copy(center).addScaledVector(u.lightDir.value, 42);
    light.lookAt(center);
    light.updateMatrixWorld();
    const e = light.matrixWorldInverse.elements;
    e[12] = (Math.round((e[12] * n) / 32) * 32) / n;
    e[13] = (Math.round((e[13] * n) / 22) * 22) / n;
    this.transform.multiplyMatrices(
      light.projectionMatrix,
      light.matrixWorldInverse,
    );
    scene.overrideMaterial = this.mat;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, light);
    scene.overrideMaterial = null;
  }
}

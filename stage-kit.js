import * as THREE from "three";

export const TAU = 2 * Math.PI;
export const hash = (n) =>
  THREE.MathUtils.euclideanModulo(Math.sin(5.518 + n * 71.797) * 71357, 1);
export const ease = THREE.MathUtils.smoothstep;
// Palette operations are in display space; these passes are composited with the
// already exposed atmospheric shader. Materials can carry highlights above white.
// Finish indices are carried in one instance attribute: paint, metal, timber,
// emissive, glass, cloth, stone, skin, leaf, display, window and lantern.
const vertex = `
attribute float finish; uniform float mirror,seconds,chapter;
varying vec3 P,N,C,L; varying float D,F;
void main(){
 vec4 pos=modelMatrix*instanceMatrix*vec4(position,1.);
 mat3 M=mat3(modelMatrix*instanceMatrix);
 // Normal matrix for an orthogonal, non-uniformly scaled instance.
 vec3 normalWorld=normalize(M*(normal/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]))));
 N=normalWorld; F=finish; L=position; C=instanceColor;
 if((finish==9.||finish==1.)&&chapter==4.&&abs(pos.x)>2.8){
  pos.y+=.23*sin(seconds*2.2+pos.z*.4);
 }
 P=pos.xyz;pos.y*=mirror;
 vec4 mv=viewMatrix*pos;D=-mv.z;gl_Position=projectionMatrix*mv;
}`;
const common = `
uniform float seconds,mirror,chapter,entrance;uniform sampler2D field;
uniform vec3 keyColor,skyColor; uniform vec3 lightDir;
uniform sampler2D sunDepth;
 uniform mat4 sunTransform;
 float sunOcclusion(vec3 point){
  vec3 uv=(sunTransform*vec4(point,1.)).xyz*.5+.5;
  vec2 boundary=smoothstep(vec2(.0),vec2(.09),min(uv.xy,1.-uv.xy));
  float s=0.;vec2 texel=1./vec2(textureSize(sunDepth,0));
  for(int i=0;i<4;i++){
   vec2 offset=vec2(float(i%2)-.5,float(i/2)-.5);
   s+=.25*step(texture2D(sunDepth,uv.xy+offset*texel).r+.00142,uv.z);
  }
  return s*boundary.x*boundary.y;
 }
 float sat(float x){return clamp(x,0.,1.);}
float noise2(vec2 x){return texture2D(field,(x+.5)/256.).r;}
float fb(vec2 p){return .55*noise2(p)+.28*noise2(p*2.33)+.17*noise2(p*5.12);}
float pulse(float x,float k){return exp(-x*x*k);}
`;
const fragment = `${common}
uniform float reveal,hero; varying vec3 P,N,C,L; varying float D,F;
void main(){
 if(mirror<0.&&P.y<0.005)discard;
 vec3 v=normalize(cameraPosition*vec3(1.,mirror,1.)-P),n=normalize(N);if(dot(n,v)<0.)n=-n;
 vec2 uv=(P.xy+P.zy*vec2(.71,.11)+P.zx*.37);
 float grit=noise2(uv*112.);float rough=0.52;vec3 base=C;
 if(F==1.)rough=.21;
 if(F==2.){float knots=fb(uv*vec2(23.,2.3));float rings=noise2(uv*vec2(138.,3.)+knots*7.);base*=.56+.44*knots+.32*rings;rough=.56;}
 if(F==4.)rough=.10;
 if(F==5.)base*=.86+.14*grit;
 if(F==6.){float cracks=abs(fb(P.xz*2.6+P.y)-.48);base*=.35+.75*fb(uv*11.)+grit*.14+cracks;}
 if(F==7.){rough=.29;base*=.8+.35*fb(uv*24.);}
 float edge=pow(1.-sat(dot(n,v)),3.5);
 vec3 r=reflect(-v,n);float sun=dot(n,lightDir);float top=sat(n.y*.5+.5);
 vec3 hemi=mix(vec3(.17,.135,.16),skyColor*.76+.18,top);
 float shadow=sunOcclusion(P+.031*n);
 vec3 outC=base*(hemi*(.77-.13*shadow)+keyColor*(.11+.86*max(sun,0.)*(1.-shadow)));
 // Cool fill on the lens side, warm grazing sun on the far side.
 outC+=base*(.09+hero*.34)*max(0.,dot(n,normalize(vec3(-.45,.36,.82))));
 float glint=pow(sat(dot(r,lightDir)),mix(174.,11.,rough));
 outC+=keyColor*(1.-shadow*.94)*((.03+.33*edge)*sat(.9+sun)+glint*(1.-rough));
 if(F==1.||F==4.){
  vec3 env=mix(vec3(.05,.04,.045),skyColor*.9,smoothstep(-.12,.22,r.y));
  env+=keyColor*(.27*pulse(r.y-.16,66.)+1.1*pulse(r.y-.04,1620.));
  outC=outC*(F==1.?.72:.49)+env*(.36+edge*.65)*(F==1.?(.44+base):vec3(.84));
 }
 // Local pools of light; nearest luminaire in each repeating bay.
 float pitch=chapter==3.?4.3:chapter==2.?6.:3.6;
 vec3 toLamp=vec3(sign(P.x)*(chapter>=2.?2.74:1.79)-P.x,(chapter>=2.?2.92:1.24)-P.y,mod(-P.z+pitch*.5,pitch)-pitch*.5);
 float dist2=dot(toLamp,toLamp);vec3 l=toLamp*inversesqrt(dist2+.01);
 vec3 lamp=chapter==1.||chapter==4.?vec3(.35,.71,1.):vec3(1.,.61,.29);
 outC+=lamp*(base*max(.0,dot(n,l))+.42*pow(sat(dot(l,r)),35.))/(.38+dist2);
 if(F==3.)outC=base*(1.68+.09*grit);
 if(F==10.){
   float strips=cos(91.*L.z)*.06, blind=chapter==2.?smoothstep(.12,.51,L.y):smoothstep(-.5,.35,L.y);
   float sill=1.-smoothstep(.1,.4,L.y);
   float interior=noise2(vec2(floor(L.z*8.)+floor(P.z),floor(P.x+L.y*6.)));
   outC=base*(.29+.72*blind+.24*interior+strips-.22*sill*step(.45,interior))+.14*edge;
   outC+=skyColor*pulse(r.y-.16,48.)*.19;
 }
 if(F==11.){
  float joints=smoothstep(.90,.995,cos(L.y*21.7));
  outC=base*(1.48-.72*abs(L.y)+.084*cos(L.y*64.)-.5*edge-.64*joints);
 }
 if(F==9.){
  vec2 u=L.xy+.5;float scan=fract(u.y*4.+seconds*.61);float line=(1.-smoothstep(.11,.145,abs(scan-.54)))*step(.16,u.x)*step(u.x,.76);
  outC+=base*(.23+line*.92+.42*pulse(u.y-.9,750.));
 }
 outC+=hero*(.14+.65*edge)*keyColor*(.72+sin(P.y*16.+seconds*3.)*.08);
 float mist=smoothstep(3.,43.,D);outC=mix(outC,skyColor*.63+keyColor*.27,mist*.87);
 float opacity=entrance*smoothstep(.17,.65,D)*(1.-smoothstep(34.,60.,D));
 if(hero>.0||reveal<1.){
  float grain=fb(P.xz*12.+P.y*6.);float f=reveal*1.61-.45*grain-.23-.17*sin(2.33*P.y+P.z*.96);
  opacity*=smoothstep(-.22,.49,f);outC+=keyColor*pulse(f,42.)*1.13;
 }
 if(opacity<.01)discard;
 gl_FragColor=vec4(max(vec3(.001),outC),opacity);
}`;

// Rigid parts with a shared pivot are batched by primitive, including all the
// fittings, spokes and trim. The CPU moves joints, not thousands of vertices.
export class Assembly {
  constructor(parent, uniforms, hero = false) {
    this.node = new THREE.Group();
    parent.add(this.node);
    this.u = uniforms;
    this.hero = hero;
    this.batches = new Map();
    this.reveal = { value: 1 };
  }
  part(shape, color, material, x, y, z, sx, sy, sz, rotation) {
    let batch = this.batches.get(shape);
    if (!batch) this.batches.set(shape, (batch = []));
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    if (rotation?.isQuaternion) o.quaternion.copy(rotation);
    else if (rotation)
      o.rotation.set(rotation[0], rotation[1] ?? 0, rotation[2] ?? 0);
    o.updateMatrix();
    batch.push([o.matrix, color, material]);
  }
  box(color, x, y, z, w, h, d, m = 0, ...rot) {
    this.part("box", color, m, x, y, z, w, h, d, rot.length ? rot : null);
  }
  oval(color, x, y, z, w, h, d, m = 0, ...rot) {
    this.part("ball", color, m, x, y, z, w, h, d, rot.length ? rot : null);
  }
  ring(color, x, y, z, r, thick, m = 1, ...rot) {
    this.part(
      "ring:" + Math.round((thick / r) * 1000),
      color,
      m,
      x,
      y,
      z,
      r,
      r,
      r,
      rot.length ? rot : null,
    );
  }
  rod(color, a, b, r, m = 1, taper = 1) {
    const i = new THREE.Vector3(...a),
      j = new THREE.Vector3(...b),
      v = j.clone().sub(i);
    if (v.length() < 0.0001) return;
    this.part(
      "rod:" + taper,
      color,
      m,
      (i.x + j.x) / 2,
      (i.y + j.y) / 2,
      (i.z + j.z) / 2,
      r,
      v.length(),
      r,
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        v.normalize(),
      ),
    );
  }
  cable(color, points, r, m = 1, n = 12) {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
    );
    let a = points[0];
    for (let i = 1; i <= n; i++) {
      const b = curve.getPoint(i / n).toArray();
      this.rod(color, a, b, r, m);
      a = b;
    }
  }
  build() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.u,
        hero: { value: this.hero ? 1 : 0 },
        reveal: this.reveal,
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    for (let [shape, items] of this.batches) {
      let geo = shape.isBufferGeometry
        ? shape
        : shape === "box"
          ? new THREE.BoxGeometry()
          : shape === "ball"
            ? new THREE.SphereGeometry(
                1,
                this.hero ? 24 : 12,
                this.hero ? 14 : 8,
              )
            : shape.startsWith("rod:")
              ? new THREE.CylinderGeometry(
                  +shape.slice(4),
                  1,
                  1,
                  this.hero ? 14 : 8,
                )
              : shape.startsWith("ring:")
                ? new THREE.TorusGeometry(
                    1,
                    +shape.slice(5) / 1000,
                    this.hero ? 8 : 5,
                    this.hero ? 48 : 22,
                  )
                : shape;
      const model = new THREE.InstancedMesh(geo, mat, items.length),
        types = new Float32Array(items.length);
      items.forEach(([matrix, col, type], idx) => {
        model.setMatrixAt(idx, matrix);
        model.setColorAt(idx, new THREE.Color(col).convertLinearToSRGB());
        types[idx] = type;
      });
      geo.setAttribute("finish", new THREE.InstancedBufferAttribute(types, 1));
      model.layers.enable(2);
      model.renderOrder = this.hero ? 0 : -2;
      this.node.add(model);
    }
    this.batches.clear();
    return this.node;
  }
}
// A real reflected camera pass feeds wet surfaces. Perturb the lookup in world
// space so mineral grain, rain rings and the wood finish stay fixed to the run.
export function deck(scene, u) {
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    vertexShader: `varying vec3 P;varying float D;void main(){P=(modelMatrix*vec4(position,1.)).xyz;vec4 mv=viewMatrix*vec4(P,1.);D=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${common}
 varying vec3 P;varying float D;uniform sampler2D reflection; uniform vec4 contact;uniform vec2 size;
 void main(){vec2 p=P.xz;float x=abs(p.x);float z=-p.y;
 float grain=noise2(p*123.);float a=fb(p*3.7);float wet=smoothstep(.39,.69,fb(p*.97+a*.19));
 float r=0.;vec3 base;float shine=.24;float ao=1.;
 if(chapter==0.){
 float row=floor(z*2.65);float seed=noise2(vec2(row,34.));float joint=abs(fract(z*2.65)-.5);
 float knot=fb(p*vec2(.85,13.)+seed*71.);float fiber=fb(p*vec2(2.5,66.)+knot*4.3);
 base=mix(vec3(.109,.055,.033),vec3(.57,.346,.187),.32*seed+.27*knot+.37*fiber);
 base*=.54+.44*fiber+.25*grain;ao=1.-.94*smoothstep(.466,.498,joint);base+=.134*pulse(joint-.45,4400.);
 float nail=length(vec2(x-1.52,abs(fract(z*2.65)-.5)*.377-.11));base=mix(base,vec3(.047),1.-smoothstep(.009,.016,nail));
 float post=abs(mod(z+.8*x+1.8,3.6)-1.8);ao*=.69+.31*smoothstep(.0,.21,post);
 shine=.10+.15*wet;
 }else if(chapter==1.){
 float lane=floor(z/1.52);if(abs(p.x-.21*sin(lane*.79))>1.37||fract(z/1.52)>.948)discard;
 base=vec3(.055,.195,.27)*(.48+a);float line=abs(fract(z/1.52)-.94);
 base+=vec3(.2,.72,.99)*pulse(line,18800.);shine=.43;
 }else if(chapter==4.){
 base=vec3(.09,.083,.15);float vein=abs(fract(z*.66)-.5);base+=vec3(.17,.27,.46)*pulse(vein-.491,24000.);shine=.56;
 }else{
 vec2 slabs=p*vec2(1.65,1.33);if(chapter==3.)slabs*=vec2(2.5,1.33);
 slabs.x+=.5*mod(floor(slabs.y),2.);vec2 seam=abs(fract(slabs)-.5);
 float s=max(seam.x,seam.y);float width=min(.04,fwidth(s));ao=1.-.48*smoothstep(.464-width,.499,s);base=vec3(.142,.157,.166)*(.43+a*.35+grain*.36+.43*noise2(floor(slabs)));
 if(chapter==2.){if(abs(x-2.21)<.132){base=vec3(.94,.615,.065)*(.52+.4*a);base+=.15*sin(90.*x)*cos(98.*z);}if(x>2.66)base*=.36;shine=.21+wet*.18;}
 else{shine=.36+wet*.43;vec2 tile=p*1.48;vec2 b=fract(tile)-.5;float off=noise2(floor(tile));float life=fract(seconds*1.94+off*134.);float rho=length(b);r=sin((rho-life*.48)*117.)*pulse(rho-life*.48,183.)*(1.-life);if(abs(x-2.39)<.029)base*=.12;}
 }
 vec3 view=normalize(cameraPosition-P);float fres=pow(1.-sat(view.y),3.);
 vec2 uv=gl_FragCoord.xy/size;vec2 offset=vec2(grain-.5,a-.5)*(.005+.023*(1.-wet))+r*.024;
 vec3 reflected=texture2D(reflection,clamp(uv+offset,vec2(.001),vec2(.999))).rgb;
 float pitch=chapter==3.?4.3:chapter==2.?6.:3.6;float bay=mod(z+pitch*.5,pitch)-pitch*.5;
 float spill=pulse(x-(chapter>=2.?2.49:1.7),1.8)*pulse(bay,.56);
 vec3 lamp=chapter==4.||chapter==1.?vec3(.18,.6,1.):vec3(1.,.52,.15);
 vec3 color=base*(skyColor*.56+.43+lamp*spill*1.25)+lamp*spill*.084;
 float hot=exp(-abs(p.x-.07)*1.93)*(.35+.85*grain)*(.36+.6*wet);
 color+=keyColor*hot*(.11+.71*fres);
 color*=1.-sunOcclusion(P)*vec3(.47,.421,.35);
 color=mix(color,reflected,min(.9,shine+fres*.32))*ao;
 vec2 ds=(vec2(p.x,z)-contact.xy)/max(.01,contact.w);
 float shadow=exp(-dot(ds*vec2(.69,1.7),ds*vec2(.69,1.7)));
 color*=1.-contact.z*.68*shadow;
 color=mix(color,skyColor*.55+keyColor*.39,smoothstep(6.,49.,D)*.79);
 gl_FragColor=vec4(color,entrance*(1.-smoothstep(32.,54.,D)));
 }`,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry([3.7, 3.48, 5.6, 5.74, 2.87][u.chapter.value], 72),
    mat,
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = -33;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

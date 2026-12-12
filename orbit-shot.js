import * as THREE from "three";

// A table of independent random variables, generated once, not an image asset.
export function entropy() {
  let x = 19139;
  const a = Uint8Array.from({ length: 256 * 256 * 4 }, () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x & 255;
  });
  const t = new THREE.DataTexture(a, 256, 256);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export const atmosphere = `
uniform sampler2D field;
float n(vec2 p){vec2 f=fract(p);return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;}
float h(vec2 p){return texture2D(field,(floor(p)+.5)/256.).g;}
const mat2 octave=mat2(.8,.6,-.6,.8);
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=octave*p*2.09+32.1;a*=.5;}return s;}
float sq(float x){return x*x;}
float bell(float x,float k){return exp(-sq(x/k));}
vec3 stars(vec2 p,float size){vec2 q=p*size;vec4 r=texture2D(field,(floor(q)+.5)/256.);vec2 st=fract(q)-.15-r.xy*.7;
float d=length(st);float m=pow(r.z,24.);return mix(vec3(.45,.68,1.),vec3(1.,.75,.5),r.w)*m*(.028/(.009+d*d*16.)+.15*exp(-d*9.));}
`;
const shot = `varying vec2 uv0;uniform float t,aspect,world,answer,charge,arrival;uniform vec2 mouse;uniform vec4 walk;uniform float glance;
${atmosphere}
// Project a disc twice: the distant face is curved around the silhouette;
// its near face obscures part of the photon ring.
vec3 plasma(float r,float a,float y){
 float shear=a+t*.14/(.7+r*r)+log(1.+r)*2.9;
 vec2 g=vec2(shear*2.,r*23.);
 float w=n(g*.4)*.2+n(g*1.2)*.055;
 float f=fb(g*vec2(2.,1.5)+w*6.);
 float bands=.55*n(vec2(r*89.+w*6.,shear*1.5))+.3*n(g*vec2(3.,14.))+.15*n(g*vec2(5.,25.));
 float rad=max(.03,r-.92);
 float a0=exp(-rad*1.44)*(f*.6+bands*1.6);
 float filaments=pow(max(.01,1.3*f+.93*bands-.39),3.);
 float lum=(.45+filaments*1.7)*a0*(1.+.38*sin(a));
 return vec3(1.4,.53,.18)*lum+vec3(.58,.81,1.)*lum*lum*.53;
}
vec3 singularity(vec2 p){
 p=mat2(.986,-.167,.167,.986)*p;
 float d=length(p),a=atan(p.y,p.x),x=p.x,y=p.y;
 float edge=d-1.;float rim=max(.0,edge);
 vec2 warp=p*(1.-.51/(.21+d*d));
 float mist=fb(warp*1.4+fb(warp*2.5));
 float milk=fb(warp*vec2(2.,4.)+3.*mist);
 vec3 c=vec3(.003,.009,.022)+vec3(.06,.143,.248)*pow(mist*1.7,3.)*(.25+milk)*(.24+exp(-abs(y)*.8));
 c+=stars(warp,22.)*.63+stars(warp,62.)*.32+stars(warp,128.)*.12;
 c+=vec3(.4,.19,.06)*exp(-rim*1.5)*(.07+mist*.3);
 // Different image widths for the primary and secondary gravitational arcs.
 float k=y>0.?1.:.29;
 float arc=rim/(.073+.16*abs(y)/max(d,.01)*k);
 float offset=smoothstep(-.1,.35,arc);
 c+=plasma(1.+arc*.37,a+1.4,y)*exp(-arc*.7)*k*(.36+offset*.68);
 c+=vec3(2.5,1.7,.85)*bell(edge-.022,.0075)+vec3(1.,.56,.27)*exp(-abs(edge)*21.);
 c*=smoothstep(-.018,.012,edge);
 c+=vec3(.63,.27,.1)*exp(-abs(edge)*10.)*.22;
 // Half an ellipse is in front of the observer.
 float yy=y+.084/(.7+abs(x));
 float r=length(vec2(x,yy*7.5));
 float disc=1.-smoothstep(-.016,.013,yy+.061*sqrt(max(.0,1.-x*x)));
 vec3 shine=plasma(max(r,.9),atan(x,max(.001,-yy*6.)),y);
 float f=disc*smoothstep(.92,1.17,r);
 c=mix(c,shine*1.68,f*(1.-smoothstep(1.8,4.6,r)));
 c+=shine*.45*bell(yy,.12)*smoothstep(.85,1.3,abs(x));
 c+=vec3(.52,.21,.07)*exp(-abs(yy)*3.1)*(.17+.7*exp(-abs(abs(x)-1.2)*1.2));
 c+=vec3(1.5,.62,.24)*bell(y+.15,.012)*bell(x+1.34,.82);
 c+=vec3(.75,.3,.1)*exp(-length(p+vec2(1.24,.17))*3.);
 return c;
}
float terrain(float x,float seed){
 vec2 q=vec2(x,seed);float a=.55,v=0.;
 for(int i=0;i<8;i++){v+=a*abs(.5-n(q))*1.85;a*=.54;q=q*2.14+vec2(4.62,10.);}
 return v;
}
// Relief shading in the mountain silhouettes. Use a separate noise scale for rock faces.
vec3 ridge(vec3 sky,vec2 p,float base,float height,float layer,vec3 fog,vec3 light,float sun){
 float x=p.x*3.+layer;float peak=base+terrain(x,layer)*height;
 if(p.y>peak)return sky;
 float slope=(terrain(x+.007,layer)-terrain(x-.007,layer))*5.;
 vec2 rock=vec2(x*17.+p.y*16.,p.y*25.);
 float f=fb(rock+layer+3.*fb(rock*.2));
 float lit=clamp(.49+sign(x-layer-sun*3.)*slope+(f-.5)*3.,0.,1.);
 float ice=smoothstep(.54,.91,f+.29*(p.y-base)/height);
 vec3 c=vec3(.006,.015,.027)*(.4+f)+light*(.026+.42*ice)*lit*lit;
 c+=light*(.04+.18*lit)*exp(-abs(peak-p.y)*820.);
 return c+fog*(.42+.7*exp(-abs(x-layer-sun*3.))+.4*f);
}
vec3 opening(vec2 u,vec2 p){
 bool tall=aspect<=1.;float sx=tall?.5:.716;float sy=tall?.43:.57;
 float scale=tall?min(aspect*.264,.185):min(.196,.133*aspect);
 vec2 q=(p-vec2((sx-.5)*aspect,sy)+mouse*.009+vec2(0.,.004*sin(t*.13)))/scale;
 vec3 sky=singularity(q*(1.+.014*cos(t*.127)));
 float x=(sx-.5)*aspect;
 float m=fb(p*vec2(5.,19.)+vec2(t*.007,0.));
 vec3 air=mix(vec3(.12,.268,.43),vec3(1.,.42,.15),exp(-abs(p.x-x)*2.7));
 sky+=air*exp(-abs(p.y-.225)*10.)*(.35+m);
 float lift=tall?-.038:0.;
 p+=vec2(mouse.x*.014,-lift);
 sky=ridge(sky,p,.184,.20,6.9,air*.26,air,x);
 sky=ridge(sky,p,.12,.22,12.6,air*.115,air,x);
 sky=ridge(sky,p,.063,.205,19.,air*.04,air,x);
 float dx=p.x-x+mouse.x*.018;
 float base=.192+.087*min(1.,abs(dx))-.108*smoothstep(.03,.16,-dx)+.03*terrain(dx*14.,32.);
 if(p.y<base){
 float rocks=fb(p*vec2(78.,120.)+3.*fb(p*31.));
 sky=vec3(.002,.004,.009)+vec3(.045,.076,.102)*pow(rocks,4.);
 sky+=air*exp((p.y-base)*77.)*pow(rocks,3.5)*2.;
 }
 if(!tall)sky*=.25+.75*smoothstep(.22,.61,u.x);
 else sky*=.32+.68*(1.-smoothstep(.57,.86,u.y));
 return sky;
}
vec3 metropolis(vec3 c,vec2 p,float y,float sun,vec3 haze,float dusk){
 for(int j=0;j<4;j++){
 float k=float(j),w=42.-k*9.;float x=p.x*w+.06*t*(.1+k)+4.4+mouse.x*k*.36;
 float rnd=h(vec2(floor(x),k+22.));float b=y+.01+(.04+.13*pow(rnd,4.))*(1.25-.22*k);
 float edge=abs(fract(x)-.5);
 if(p.y<b&&edge<.463||edge<.007&&p.y<b+.021&&rnd>.7){
 vec2 grid=vec2(x*14.,(p.y-b)*w*11.);
 float lit=h(floor(grid)+11.*k);float pane=step(.42,fract(grid.y))*step(.25,fract(grid.x));
 c=vec3(.006,.012,.025)*(1.+rnd)+haze*exp(-k*1.2)*(.14+.34*exp(-abs(p.x-sun)*4.));
 c*=.51+step(.71,fract(x))*.49;c+=vec3(.17,.09,.02)*bell(fract(x)-.87,.009)*rnd; c+=mix(vec3(.5,.77,1.),vec3(1.,.55,.21),rnd)*pane*step(.965-.38*dusk,lit)*pow(lit,4.)*dusk;
 c+=vec3(1.,.13,.03)*bell(edge,.02)*bell(p.y-b-.02,.002)*step(.7,rnd)*(.5+.5*sin(t*2.+rnd*8.));
 }
 }
 return c;
}
vec3 seascape(vec2 p){
 float w=world;float v=answer;
 float horizon=.54;float phase=mix(v*.94,.64,arrival);
 float sun=(phase-.48)*min(aspect*.69,.85)+mouse.x*.018;
 float y=.115+.095*sin(v*3.1416)-arrival*.066;
 bool moon=w==1.||w==4.||w==3.;bool city=w==2.||w==3.;
 vec3 light=w==1.?vec3(.58,.85,1.):w==4.?vec3(1.,.51,.21):vec3(1.,.422,.159);
 vec3 high=w==1.?vec3(.005,.02,.068):w==2.?vec3(.063,.141,.237):w==3.?vec3(.002,.009,.031):w==4.?vec3(.017,.009,.053):vec3(.028,.093,.204);
 vec3 haze=w==3.?vec3(.07,.16,.32):moon?light*.23:mix(vec3(.31,.41,.53),light,.72);
 p.y-=horizon;vec2 raw=p;float wave=0.;float day=moon?.22:1.;
 if(p.y<0.){
 float d=-p.y;vec2 sea=vec2(p.x*.7,(.13/d+walk.w*1.8))*18.;
 float a=fb(sea*vec2(1.,3.)+vec2(0.,t*.63));
 float b=fb(sea*vec2(2.,6.)-vec2(0.,t*.55)+a);
 wave=(a+b-1.)*sqrt(d);p.y=d+wave*.73;p.x+=wave*.18;
 }
 vec2 delta=p-vec2(sun,y);float r=length(delta);float rad=w==4.?.103:w==3.?.021:moon?.055:.031;
 float halo=exp(-r*(moon?7.:4.));float air=exp(-abs(p.y)*8.);
 vec3 sky=mix(high,haze,air)+light*halo*(moon?.21:1.3);
 if(w==4.)sky+=smoothstep(.41,.74,walk.w)*(stars(p,27.)*2.+stars(p,59.)*1.2);
 sky+=stars(p,94.)*(moon?1.:.05)+stars(p,148.)*.3;
 vec2 cloud=vec2(p.x*2.1,p.y*5.)+vec2(.013*t,w*21.2);
 float a=fb(cloud);float f=fb(cloud*2.+a*2.9);
 float density=smoothstep(.32,.79,f*.74+a*.26)*(.54+.45*smoothstep(.07,.38,r));
 vec2 disc=delta/rad;
 if(moon){float height=sqrt(max(0.,1.-dot(disc,disc)));vec3 norm=vec3(disc,height);
 float moonLight=max(.05,dot(norm,normalize(vec3(-.72+.51*v,.4,.83))));
 sky=mix(sky,light*(.14+moonLight*(.44+fb(disc*6.)*2.6)),1.-smoothstep(rad-.001,rad+.001,r));
 if(w==1.){float bend=.33+sin(p.x*5.+t*.15)*.052+.067*fb(vec2(7.*p.x,t*.1));
 sky+=vec3(.052,.52,.38)*exp(-abs(p.y-bend)*13.)*(.25+.75*n(vec2(141.*p.x-p.y*35.,t*.21)))*(.5+.5*sin(7.*p.x));}
 }else sky+=vec3(2.,1.55,.98)*(1.-smoothstep(rad-.002,rad+.002,r))*4.+light*exp(-r*29.)*2.;
 sky=mix(sky,high*.44+light*(.09*day+.58*halo)*smoothstep(.25,.58,1.-f),density);
 if(w==4.){
 float shadow=length(delta-vec2(rad*1.65*(1.-sqrt(v)),.004))-.102;
 sky+=vec3(1.,.31,.08)*exp(-abs(r-rad)*48.)*.8;
 sky=mix(vec3(.0004,.001,.003),sky,smoothstep(-.0009,.001,shadow));
 sky+=vec3(1.,.45,.15)*exp(-abs(shadow)*250.)*bell(r-rad,.031);
 }
 if(w!=4.)sky+=light*bell(delta.y,.0017)*bell(delta.x,.52)*.14;
 if(city)sky=metropolis(sky,p,0.,sun,haze,.27+v*.73);
 else{sky=ridge(sky,p,-.012,.21,6.3+w,haze*.27,light*.72,sun);
 sky=ridge(sky,p,-.04,.153,10.+w,haze*.085,light*.5,sun);}
 if(raw.y<0.){
 sky*=max(.11,.68+wave*.59+raw.y*.8);
 sky+=light*bell(delta.x,.018+abs(raw.y)*.32)*pow(max(.001,.59+wave*1.8),6.)*exp(raw.y*2.5);
 }
 if(w==3.){
 sky*=.54;vec2 q=raw*vec2(18.,22.);float gleam=0.;
 for(int j=0;j<3;j++){float f=float(j);vec2 b=q*(1.+f*.58)+vec2(16.72*f,.0);vec2 id=floor(b);
 vec4 r0=texture2D(field,(id+.5)/256.);vec2 g=fract(b)-.5+(r0.xy-.5)*.6;
 float radius=.045+.208*r0.z;float l=length(g);float k=bell(l-radius,.013)+.38*(1.-smoothstep(radius*.75,radius,l));
 float strength=step(.65,r0.w)*smoothstep(-.1,.14,-raw.y+.15*(v+.32));
 sky+=mix(vec3(.6,.23,.045),vec3(.28,.57,1.),step(.74,r0.x))*k*strength*.39;}
 vec2 drops=raw*vec2(47.,24.);drops.y+=t*.27;vec2 g=fract(drops)-.5;float seed=h(drops);
 float z=length(g+vec2(seed-.5,0.)*.6);float mask=step(.74,seed);sky+=mask*vec3(.86,.91,1.)*bell(z-.13,.017)*max(.0,-g.y)*2.;sky*=1.-mask*.3*(1.-smoothstep(.05,.135,z));}
 return sky;
}
void main(){vec2 p=vec2((uv0.x-.5)*aspect,uv0.y);p.x+=mouse.x*.007;
 if(walk.w>0.){
 float q=walk.w;float fly=smoothstep(.61,1.,q);
 vec2 a=vec2((mix(answer*.94,.64,arrival)-.48)*min(aspect*.69,.85)+mouse.x*.018,.655+.095*sin(answer*3.1416)-arrival*.066);
 float lu=smoothstep(0.,.72,q);float turn=walk.z;
 vec2 view=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*vec2(p.x,p.y-.5);
 vec2 center=mix(vec2(0.,.5),vec2(a.x,.532),lu);center=mix(center,a,fly);
 p=center+(view-vec2(glance*.76,0.))/(1.+.49*lu+4.7*fly*fly)+walk.xy*.075;
 }
 if(world>=0.)p=vec2(p.x,(p.y-.61)*(.999-charge*.16)+.61)-vec2(p.x*charge*.18,0.);
 vec3 col=world<0.?opening(uv0,p):seascape(p);
 col+=vec3(.53,.36,.195)*smoothstep(.62,.97,walk.w)*exp(-length(uv0-.5)*5.);
 float vign=1.-.62*dot(uv0-.5,uv0-.5);
 col*=vign;col+=charge*charge*vec3(1.,.69,.37)*.33*bell(p.y-.52,.1);
 if(charge>.01){float light=fb(vec2(p.x*20.,p.y*4.+charge*4.));col+=vec3(.24,.42,.59)*charge*light*light*2.;}
 col=max(vec3(.00001),col);
 col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
 col=pow(clamp(col,0.,1.),vec3(.455));
 float grain=h(gl_FragCoord.xy+floor(t*23.))-.5;
 gl_FragColor=vec4(col+grain*.032,1.);
}`;
export class OrbitShot {
  constructor() {
    this.ready = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    const uniforms = (this.u = {
      glance: { value: 0 },
      walk: { value: new THREE.Vector4(0, 0, 0, 0) },
      field: { value: entropy() },
      aspect: { value: 1 },
      mouse: { value: new THREE.Vector2() },
      world: { value: -1 },
      answer: { value: 0.4 },
      charge: { value: 0 },
      arrival: { value: 0 },
      t: { value: 0 },
    });
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: shot,
        depthTest: false,
        depthWrite: false,
      }),
    );
    plane.frustumCulled = false;
    this.scene.add(plane);
  }
  draw(
    renderer,
    t,
    mouse,
    world = -1,
    answer = 0.4,
    arrival = false,
    charge = 0,
    frozen = false,
  ) {
    const u = this.u;
    u.t.value = t;
    u.aspect.value = innerWidth / innerHeight;
    u.mouse.value.lerp(mouse, frozen ? 0 : 0.04);
    u.world.value = world;
    u.answer.value = answer;
    u.arrival.value = arrival ? 1 : 0;
    u.charge.value = charge;
    renderer.render(this.scene, this.camera);
  }
}

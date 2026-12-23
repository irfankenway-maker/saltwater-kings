// The drawing. The world is real 3D, drawn small (about 360 pixels tall) in several steps and then enlarged:
// 1 shadows seen from the sun, 2 colour + facing + owner of every pixel, 3 lamps and headlights, 4 light, shadow and
// outlines put together, 5 glow, 6 enlarge with sharp pixels. All shaders are here.
import * as THREE from 'three';
import { clamp, hash2, lerp, mix3, rgb, smooth } from './util.js';

const V3 = THREE.Vector3, V4 = THREE.Vector4;
const COMMON = `precision highp float; precision highp int; precision highp sampler2D;
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
const VERT = (shadow) => `${COMMON}
in vec3 position,normal,aCol,aK; in vec4 iP,iQ,iA,iB; uniform mat4 uVP; uniform float uTime,uWind;
out vec3 vN,vC,vW; out vec3 vK; flat out vec4 vA; flat out vec4 vB; flat out vec3 vO;
vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  vec3 p=position; float k=mod(aK.x,64.),dm=iB.w<64.?fract(iB.w):0.;
  if(dm>.02){ vec3 q=floor(p*2.6+iA.w); float n=h21(q.xz+q.y*7.3)-.5,m=h21(q.zy+q.x*3.1); p-=normal*dm*.34*max(0.,m-.25)*step(.35,p.y); p.y+=n*dm*.16*step(.5,p.y); }
  vec3 w=iP.xyz+rot(iQ,p*iP.w); vec3 n=rot(iQ,normal);
  float s=uTime*1.7+iP.x*.23+iP.z*.17;
  if(k==3.||k==27.){ float a=clamp(p.y*.13,0.,1.)*uWind; w.x+=(sin(s)+.4*sin(s*2.7+p.x*2.))*.13*a; w.z+=cos(s*.8+p.z)*.07*a; w.y+=sin(s*1.9+p.x*1.3+p.z)*.03*a; if(k==27.) w.y+=sin(s*1.4+aK.y*3.+aK.z*2.)*.12*uWind; }
  if(k==28.){ w.x+=sin(s*1.3+p.x*4.)*.1*p.y*uWind; }
  if(k==22.){ w.z+=sin(uTime*6.+p.x*5.)*.1*uWind; w.y+=sin(uTime*5.+p.x*4.)*.05*uWind; }
  vN=n; vC=aCol; vW=w; vK=aK; vA=iA; vB=iB; vO=iP.xyz; gl_Position=uVP*vec4(w,1.); ${shadow ? 'gl_Position.z=max(gl_Position.z,-gl_Position.w);' : ''}
}`;
const FRAG_G = `${COMMON}
in vec3 vN,vC,vW,vK; flat in vec4 vA,vB; flat in vec3 vO; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec3 uSunDir,uCam,uWaterA,uWaterB; uniform float uTime,uNight,uLit,uFade; uniform vec4 uHero; uniform vec2 uHeroY; uniform sampler2D uShore; uniform vec4 uShoreR;
vec2 oct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return e*.5+.5; }
float ln(float x,float per,float w){ return step(fract(x/per),w); }
void main(){
  float kk=vK.x+.01,k=mod(floor(kk),64.),S=vB.w,bits=S<64.?floor(S):0.; vec2 uv=vK.yz; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 c=vC; if(kk>=128.) c*=vB.rgb; else if(kk>=64.) c*=vA.rgb;
  if(S>=64. && bayer(gl_FragCoord.xy)>S-64.) discard;
  if(uFade>0.&&vW.y>uHeroY.x){ float d=distance(gl_FragCoord.xy,uHero.xy)/uHero.z; if(d<1.&&gl_FragCoord.z<uHero.w){ float a=smoothstep(.55,1.,d)*.92+.06; if(bayer(gl_FragCoord.xy)>a) discard; } }
  float id=vA.w,em=0.,fl=0.; vec3 w=vW;
  if(k==1.){ // house and shop windows
    float r=h21(floor(vO.xz*3.)+floor(n.xz*2.+3.)+floor(w.y*.35)); float on=step(r,uLit); float d=step(.62,fract((uv.x+uv.y)*.55+r)); c=mix(vec3(.27,.38,.47),vec3(.55,.72,.78),d); vec3 lit=mix(vec3(1.,.86,.52),vec3(1.,.72,.42),step(.7,fract(r*7.))); lit*=.82+.18*step(.35,fract(uv.y*.9+r)); c=mix(c,lit,on*uNight); em=on*uNight*.85; }
  else if(k==2.){ float on=uNight*(1.-step(.5,bits)); c=mix(c*vec3(.86,.86,.9),vec3(1.,.95,.78),on); em=on; }
  else if(k==3.){ // leaves: the light and dark tufts are painted here, with a ragged edge between them
    float g=vn(w.xz*2.6+w.y*1.9)*.62+vn(w.xz*5.7-w.y*4.3)*.38,l=dot(n,normalize(uSunDir+vec3(0,.55,0)))+(g-.5)*1.05; vec3 lo=c*vec3(.42,.66,.74),mi=c*vec3(.74,.93,.84),hi=c*vec3(1.13,1.05,.9); if(c.r>c.g){ lo=c*vec3(.6,.45,.62); mi=c*vec3(.88,.9,.95); hi=c*vec3(1.06,1.3,1.1); } c=l>.66?hi:l>.22?mi:lo; if(l>.22&&l<.34) c=mix(lo,mi,.45); fl=1.; n=vec3(0,1,0); }
  else if(k==27.){ float g=ln(uv.y+uv.x*.6,.34,.42); c*=mix(1.,.8,g); fl=1.; n=normalize(n+vec3(0,1.4,0)); }
  else if(k==28.){ fl=1.; n=vec3(0,1,0); }
  else if(k==26.){ c*=1.-.16*ln(w.y+vn(w.xz*4.)*.2,.42,.25); }
  else if(k==5.){ float f=1.-step(h21(vec2(floor(uTime*.7),floor(vB.x*97.)+floor(vO.x))),.04)*step(h21(vec2(floor(uTime*13.),3.)),.5); em=mix(.12,.9*f,uNight); }
  else if(k==6.){ float b=mod(bits,2.),h=mod(floor(bits/2.),2.); em=max(b*1.,h*.55); c=mix(c,vec3(1.,.16,.14),em); }
  else if(k==7.){ float h=mod(floor(bits/2.),2.); em=h; c=mix(c,vec3(1.,.97,.84),h); }
  else if(k==31.){ em=mod(floor(bits/4.),2.); }
  else if(k==30.){ em=mod(floor(bits/8.),2.); c=mix(c*.8,vec3(.45,.6,1.),em); }
  else if(k==29.){ em=mod(floor(bits/16.),2.); c=mix(c*.8,vec3(1.,.4,.36),em); }
  else if(k>=35.&&k<=37.){ float on=mod(floor(bits/(k==35.?1.:k==36.?2.:4.)),2.); em=on*.95; c=on>.5?c:c*.32; }
  else if(k==21.){ em=mix(.2,1.,uNight)*(c.g>.6?1.:step(.5,fract(uTime*.7))); }
  else if(k==8.) c*=1.-.13*ln(uv.y,.36,.24);
  else if(k==9.){ float r=floor(uv.y/.46); c*=1.-.17*max(ln(uv.y,.46,.22),ln(uv.x+mod(r,2.)*.45,.9,.09)); c*=.96+.08*h21(vec2(floor((uv.x+mod(r,2.)*.45)/.9),r)); }
  else if(k==10.){ float r=floor(uv.x/.42); c*=(.9+.16*h21(vec2(r,floor(vO.x))))*(1.-.24*ln(uv.x,.42,.13)); }
  else if(k==11.){ if(fract(uv.x/.3)>.34&&fract(uv.y/.3)>.34) discard; }
  else if(k==12.){ float d=step(.68,fract((uv.x*.8+uv.y)*.75+vO.x*.13+vO.z*.13)); c=mix(vec3(.17,.2,.3),vec3(.42,.56,.66),d); }
  else if(k==24.){ float r=floor(uv.y/.3); c*=1.-.14*max(ln(uv.y,.3,.24),ln(uv.x+mod(r,2.)*.35,.7,.12)); }
  else if(k==25.) c*=1.-.1*ln(uv.x,.5,.35);
  else if(k==15.) c=mix(vec3(.95,.93,.88),vec3(.85,.28,.24),step(.5,fract((w.x+w.y+w.z)*.8)));
  else if(k==32.) c*=1.-.09*max(ln(uv.x,.8,.1),ln(uv.y,.8,.1));
  else if(k==33.){ vec2 q=abs(uv-vec2(0)); c*=.98+.04*step(.5,h21(floor(w.xz*2.))); }
  else if(k==34.){ float f=vn(w.xz*2.2+uTime*.35)+vn(w.zx*2.9-uTime*.3); c=mix(c,vec3(.8,.97,.96),step(1.24,f)); em=uNight*.35; fl=2.; }
  else if(k==16.){ float a=vn(w.xz*.085+3.),b=vn(w.xz*.7+9.); c=mix(c,c*vec3(.9,.95,.94),step(.55,a+(b-.5)*.3)); c*=1.-.05*step(.93,h21(floor(w.xz*4.))); }
  else if(k==17.){ float sd=(texture(uShore,(w.xz-uShoreR.xy)*uShoreR.zw).r-.5)*32.,wet=smoothstep(4.4,3.4,sd+vn(w.xz*.4)*1.2+sin(uTime*.8)*.5); c*=1.-.05*step(.9,h21(floor(w.xz*3.4)))-.03*step(.62,vn(w.xz*vec2(.16,.5))); c=mix(c,c*vec3(.78,.74,.76),wet); }
  else if(k==18.){ float a=vn(w.xz*.22),b=h21(floor(w.xz*3.)); c*=1.-.045*step(.6,a)-.035*step(.955,b); }
  else if(k==19.){ c*=1.-.035*step(.93,h21(floor(w.xz*2.6)))-.06*max(ln(w.x+w.z*.02,2.6,.035),0.); }
  else if(k==13.){ // the sea
    float sd=(texture(uShore,(w.xz-uShoreR.xy)*uShoreR.zw).r-.5)*32.,d=-sd; vec2 q=w.xz; float wv=vn(q*vec2(.05,.13)+vec2(uTime*.05,uTime*.11)),r=vn(q*vec2(.34,.9)+vec2(uTime*.1,-uTime*.35));
    float dist=distance(w,uCam),fine=smoothstep(420.,60.,dist); c=mix(uWaterA,uWaterB,smoothstep(1.,11.,d+(wv-.5)*5.)); c*=1.+(.055*step(.66,r)-.045*step(.7,vn(q*vec2(.28,.7)+31.-uTime*.09)))*fine; float t=uTime*.55; float e=d+(vn(q*.5+uTime*.12)-.5)*1.6; for(int i=0;i<3;i++){ float ph=fract(t*.22+float(i)/3.),x=mix(6.5,-.6,ph); float a=step(abs(e-x),.17+.16*(1.-ph))*step(.28,vn(q*.8+float(i)*9.))*smoothstep(0.,.25,ph); c=mix(c,vec3(.9,.97,.93),a*.85*step(d,9.)); } n=vec3(0,1,0); id=1.; fl=2.; }
  o0=vec4(clamp(c,0.,1.),em); o1=vec4(oct(n),id/255.,fl/4.+.02);
}`;
const FRAG_S = `${COMMON} in vec3 vK; flat in vec4 vB; out vec4 o; void main(){ o=vec4(1.); if(mod(vK.x+.01,64.)>=11.&&mod(vK.x+.01,64.)<12.&&bayer(gl_FragCoord.xy)>.5) discard; if(vB.w>=64.) discard; }`;
const QUAD = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const LVERT = `${COMMON} in vec3 position; in vec4 iP,iC,iD; uniform mat4 uVP; flat out vec4 vP,vC,vD; void main(){ vP=iP; vC=iC; vD=iD; vec3 o=iP.xyz; float r=iP.w; if(iC.w>0.){ o+=iD.xyz*r*.5; r*=.62; } gl_Position=uVP*vec4(o+position*r*2.,1.); }`;
const LFRAG = `${COMMON} flat in vec4 vP,vC,vD; out vec4 o; uniform sampler2D tN,tD; uniform vec2 uRes; uniform mat4 uInv;
vec3 deo(vec2 e){ e=e*2.-1.; vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return normalize(n); }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; float d=texture(tD,uv).r; if(d>=1.) discard; vec4 w=uInv*vec4(vec3(uv,d)*2.-1.,1.); w.xyz/=w.w; vec3 v=vP.xyz-w.xyz; float r=length(v)/vP.w; if(r>=1.) discard; vec4 nn=texture(tN,uv); vec3 n=deo(nn.xy); v=normalize(v); float a=(1.-r)*(1.-r)*1.5; 
  if(vC.w>0.){ float c=dot(-v,vD.xyz); a=smoothstep(vC.w,vC.w+.09,c)*(1.-r)*1.25; a*=mix(1.,.35+.65*max(0.,dot(n,v)),.6); } else { float nl=nn.w>.2&&nn.w<.45?.8:dot(n,v); a*=clamp(nl*1.2+.35,0.,1.); }
  a=min(a,1.); float q=a*5.+(bayer(gl_FragCoord.xy)-.5)*.75; a=floor(max(q,0.)+.5)/5.; if(a<=0.) discard; o=vec4(vC.rgb*a*.5,1.); }`;
const FRAG_C = `${COMMON} in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D tC,tN,tD,tL; uniform highp sampler2D tS; uniform vec2 uRes; uniform mat4 uInv,uSVP; uniform vec3 uSunDir,uSun,uShade,uInk,uFogC,uSky0,uSky1,uSky2,uCloud,uCam,uSunSky; uniform vec4 uFog; uniform float uTime,uNight,uLine,uFlash,uSTexel;
vec3 deo(vec2 e){ e=e*2.-1.; vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return normalize(n); }
vec3 sky(vec3 d){ float h=clamp(d.y,0.,1.),b=bayer(gl_FragCoord.xy)-.5; float q=floor(h*26.+b)/26.; vec3 c=mix(uSky0,uSky1,smoothstep(0.,.2,q)); c=mix(c,uSky2,smoothstep(.14,.62,q)); vec3 S=normalize(uSunSky); float s=max(dot(d,S),0.); c+=uSun*(.55*floor(pow(s,9.)*7.+b+.5)/7.)*(1.-uNight*.9); if(s>.9975) c=mix(uSun*1.25,vec3(1.,.98,.9),.6)*(1.-uNight*.25);
  vec2 p=d.xz/(d.y+.12)*1.25; p.x*=.42; float t=uTime*.012,n=vn(p*2.2+t)*.55+vn(p*5.1-t)*.3+vn(p*11.)*.15; float cl=smoothstep(.02,.12,h)*step(.56-uFog.w*.1,n+b*.05); vec3 cc=mix(uCloud,uCloud*vec3(.72,.62,.8),step(.67,n)); c=mix(c,cc,cl*.8);
  if(uNight>.4&&uSunSky.y>.2){ vec2 g=floor(d.xz/(d.y+.3)*150.); c+=vec3(.8,.85,1.)*step(.994,h21(g))*(1.-cl)*(.5+.5*sin(uTime*2.+h21(g+3.)*40.)); } return c; }
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),M=ivec2(uRes)-1; float d=texelFetch(tD,P,0).r; vec4 w4=uInv*vec4((gl_FragCoord.xy/uRes)*2.-1.,d*2.-1.,1.); vec3 w=w4.xyz/w4.w; vec3 ray=normalize(w-uCam);
  if(d>=1.){ o=vec4(sky(ray),0.); return; }
  vec4 C=texelFetch(tC,P,0),N=texelFetch(tN,P,0); vec3 n=deo(N.xy); float id=floor(N.z*255.+.5),fl=floor(N.w*4.),em=C.a;
  float nl=dot(n,uSunDir),sh=1.; vec4 s4=uSVP*vec4(w+n*.09+uSunDir*.05,1.); vec3 sp=s4.xyz*.5+.5; if(all(greaterThan(sp.xy,vec2(.002)))&&all(lessThan(sp.xy,vec2(.998)))) sh=step(sp.z-uSTexel,texture(tS,sp.xy).r);
  float lit=(nl>.5?1.:nl>.06?.84:0.); if(fl==1.) lit=1.; lit*=sh; vec3 amb=uShade*(n.y>.6?1.06:n.y<-.2?.8:.94+.06*n.x);
  vec3 L=texelFetch(tL,P,0).rgb*2.; vec3 c=C.rgb*(mix(amb,uSun,lit)+L*(1.05-.35*lit))+L*L*.05*(1.-lit*.6)+uShade*vec3(.05,.035,.075)*(1.-lit);
  // outlines: a pixel is inked when its neighbour belongs to something else further away
  float ink=0.,hi=0.; ivec2 D[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1)); if(uLine>0.) for(int i=0;i<4;i++){ ivec2 q=clamp(P+D[i],ivec2(0),M); vec4 m=texelFetch(tN,q,0); float j=floor(m.z*255.+.5); float e=texelFetch(tD,q,0).r; if(j!=id&&id>1.){ if(j<1.5||d<e) ink=1.; } else if(j==id&&id>1.&&fl!=1.){ vec3 a=deo(m.xy); if(i==3&&n.y>.5&&a.y<.4) hi=1.; if(i==2&&n.y<.4&&a.y>.5) hi=max(hi,.0); } }
  if(id==1.||fl==2.){ // glints on the water, brightest under the sun
    vec3 r=reflect(ray,vec3(0,1,0)); vec3 S=normalize(uSunSky); float s=max(dot(normalize(r*vec3(1.,1.,.55)),normalize(S*vec3(1.,1.,.55))),0.); float g=vn(w.xz*vec2(.9,2.4)+vec2(uTime*.5,-uTime*1.2)); float path=pow(s,24.); c+=uSun*step(1.-path*.72,g)*path*1.2*sh; c+=vec3(1.)*step(.93,g*vn(w.xz*.07+uTime*.05)*1.35)*.25*(1.-uNight*.6)*sh; c+=L*.35*step(.55,g); }
  c=mix(c,C.rgb*1.12,em); c=c*(1.+hi*.16*(1.-em)); c=mix(c,mix(c*.2,uInk,.55),ink*uLine*(1.-em*.75));
  float f=1.-exp(-max(0.,length(w-uCam)-uFog.x)*uFog.y); f=clamp(f,0.,uFog.z); vec3 fc=mix(uFogC,uSky0,smoothstep(.05,-.02,ray.y)*0.+.5); c=mix(c,fc,f); c=mix(c,vec3(1.,.95,.85),uFlash); o=vec4(c,em*max(max(C.r,C.g),C.b)*(1.-f));
}`;
const FRAG_BR = `${COMMON} in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uD; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec4 t=texture(tA,vUv+uD*(vec2(float(i&1),float(i>>1))-.5)*2.); c+=t.rgb*t.a+max(t.rgb-1.05,0.)*.5; } o=vec4(c*.25,1.); }`;
const FRAG_BL = `${COMMON} in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uD; void main(){ vec3 c=texture(tA,vUv).rgb*.227; c+=(texture(tA,vUv+uD*1.385).rgb+texture(tA,vUv-uD*1.385).rgb)*.316; c+=(texture(tA,vUv+uD*3.23).rgb+texture(tA,vUv-uD*3.23).rgb)*.0703; o=vec4(c,1.); }`;
const FRAG_F = `${COMMON} in vec2 vUv; out vec4 o; uniform sampler2D tA,tB,tB2; uniform vec2 uLow,uOff,uOut; uniform float uK,uGlow,uVig,uHurt,uGrey; uniform vec3 uGrade; void main(){ vec2 p=(gl_FragCoord.xy/uK+uOff)/uLow; vec3 c=texture(tA,p).rgb; c+=(texture(tB,p).rgb*.75+texture(tB2,p).rgb*.8)*uGlow; vec2 q=vUv-.5; float v=dot(q*vec2(.9,1.),q)*2.; c*=1.-uVig*v*v; c=pow(max(c,0.),uGrade); c=mix(c,vec3(.75,.08,.08),uHurt*smoothstep(.12,.5,v)); c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.92,.86,1.),uGrey); o=vec4(c,1.); }`;

/** many copies of one shape, drawn in one go */
export class Batch {
  constructor(gfx, geo, cap = 16, o = {}) {
    this.cap = cap; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aCol', 'aK']) g.setAttribute(k, geo.attributes[k]); g.instanceCount = 0; this.alloc(cap);
    this.mesh = new THREE.Mesh(g, o.still ? gfx.mFade : gfx.mG); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; gfx.sceneG.add(this.mesh); if (o.cast !== false) { let sg = g; if (o.shade) { sg = this.sg = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aCol', 'aK']) sg.setAttribute(k, o.shade.attributes[k]); this.link(sg); } this.sh = new THREE.Mesh(sg, gfx.mS); this.sh.frustumCulled = false; this.sh.matrixAutoUpdate = false; gfx.sceneS.add(this.sh); }
  }
  alloc(cap) { const old = this.a; this.a = new Float32Array(cap * 16); if (old) this.a.set(old); this.cap = cap; if (this.buf) this.g.dispose(); this.buf = new THREE.InstancedInterleavedBuffer(this.a, 16, 1); this.buf.setUsage(THREE.DynamicDrawUsage); this.link(this.g); if (this.sg) { this.sg.dispose(); this.link(this.sg); } }
  link(g) { ['iP', 'iQ', 'iA', 'iB'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); }
  clear() { this.n = 0; }
  put(x, y, z, q, s, t1, t2, id, st = 0) { if (this.n >= this.cap) this.alloc(this.cap * 2); const a = this.a, i = this.n++ * 16; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = s; a[i + 4] = q[0]; a[i + 5] = q[1]; a[i + 6] = q[2]; a[i + 7] = q[3]; a[i + 8] = t1[0]; a[i + 9] = t1[1]; a[i + 10] = t1[2]; a[i + 11] = id; a[i + 12] = t2[0]; a[i + 13] = t2[1]; a[i + 14] = t2[2]; a[i + 15] = st; }
  done() { const on = this.n > 0; this.g.instanceCount = this.n; if (this.sg) this.sg.instanceCount = this.n; this.mesh.visible = on; if (this.sh) this.sh.visible = on; if (on) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 16); this.buf.needsUpdate = true; } }
}

// ---- light at each time of day ----
const hx = (h) => rgb(h), KEY = [ // hour, towards the sun, sunlight, shade, sky low/mid/high, cloud, near and deep water, fog, lamps, ink, grade
  [0, [.35, .82, .3], [.31, .36, .62], [.16, .17, .37], 0x1b2350, 0x121739, 0x080b22, 0x222a5c, 0x1c6670, 0x0d3355, 0x101a40, 1, 0x05040f, [1, 1, .96]],
  [5.2, [.35, .82, .3], [.31, .36, .62], [.16, .17, .37], 0x1b2350, 0x121739, 0x080b22, 0x222a5c, 0x1c6670, 0x0d3355, 0x101a40, 1, 0x05040f, [1, 1, .96]],
  [6.4, [.78, .42, .3], [1, .74, .62], [.44, .4, .62], 0xffb48a, 0xc98ab8, 0x5e6cb4, 0xffc9b0, 0x4fa3a6, 0x2f6f93, 0xe0a0a0, .35, 0x17102a, [1, 1, .98]],
  [8, [.6, .72, .4], [1.02, .98, .9], [.47, .46, .66], 0xcfeae6, 0x7cc4de, 0x3f8fc9, 0xffffff, 0x45b0a6, 0x2f9fa0, 0xbfe3e2, 0, 0x140f24, [1, 1, 1]],
  [12, [-.32, .86, .4], [1.05, 1.03, .97], [.47, .46, .66], 0xcfeae6, 0x6fc0de, 0x3a8acb, 0xffffff, 0x46b3a8, 0x2f9f9c, 0xbfe3e2, 0, 0x140f24, [1, 1, 1]],
  [16, [-.55, .74, .38], [1.05, 1, .92], [.46, .44, .65], 0xe0ecd8, 0x7cc4d6, 0x4a92c6, 0xfffaf0, 0x48b3a6, 0x2f9d9a, 0xcfe3d4, 0, 0x150f24, [1, 1, 1]],
  [17.8, [-.74, .52, .3], [1.12, .88, .62], [.46, .38, .6], 0xffd98a, 0xf0a06a, 0x8a78b8, 0xffe0b0, 0x55a89c, 0x3a8790, 0xf0c090, .1, 0x1a0f26, [.98, 1.02, 1.04]],
  [18.9, [-.82, .36, .1], [1.14, .73, .55], [.44, .31, .58], 0xffb04a, 0xf0567a, 0x5a3a92, 0xff8a7a, 0x8a7f92, 0x554a80, 0xe87a6a, .62, 0x1c0c28, [.96, 1.04, 1.02]],
  [19.8, [-.8, .4, .1], [.62, .38, .56], [.28, .22, .47], 0xb04a7a, 0x5a3a86, 0x221f55, 0x8a4a86, 0x3a6a80, 0x28406a, 0x5a3a70, .95, 0x100820, [1, 1.02, .98]],
  [20.8, [.35, .82, .3], [.31, .36, .62], [.16, .17, .37], 0x1b2350, 0x121739, 0x080b22, 0x222a5c, 0x1c6670, 0x0d3355, 0x101a40, 1, 0x05040f, [1, 1, .96]],
  [24, [.35, .82, .3], [.31, .36, .62], [.16, .17, .37], 0x1b2350, 0x121739, 0x080b22, 0x222a5c, 0x1c6670, 0x0d3355, 0x101a40, 1, 0x05040f, [1, 1, .96]],
].map((k) => ({ h: k[0], dir: k[1], sun: k[2], shade: k[3], s0: hx(k[4]), s1: hx(k[5]), s2: hx(k[6]), cloud: hx(k[7]), wa: hx(k[8]), wb: hx(k[9]), fog: hx(k[10]), night: k[11], ink: hx(k[12]), grade: k[13] }));

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.setPixelRatio(1);
    this.sceneG = new THREE.Scene(); this.sceneS = new THREE.Scene(); this.sceneL = new THREE.Scene(); for (const s of [this.sceneG, this.sceneS, this.sceneL]) s.matrixWorldAutoUpdate = false;
    this.cam = new THREE.PerspectiveCamera(26, 2, 4, 500); this.dummy = new THREE.Camera(); this.lines = 1; this.want = 360; this.glow = 1; this.pixel = 0;
    const m4 = () => ({ value: new THREE.Matrix4() }), v3 = (x = 0, y = 0, z = 0) => ({ value: new V3(x, y, z) }), f = (v = 0) => ({ value: v });
    const U = this.U = { uVP: m4(), uTime: f(), uWind: f(1), uSunDir: v3(0, 1, 0), uCam: v3(), uWaterA: v3(), uWaterB: v3(), uNight: f(), uLit: f(.7), uFade: f(1), uHero: { value: new V4(0, 0, 60, 0) }, uHeroY: { value: new THREE.Vector2(1.3, 0) }, uShore: f(null), uShoreR: { value: new V4() } };
    const raw = (vs, fs, u, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: u, side: THREE.DoubleSide, ...o });
    this.mG = raw(VERT(false), FRAG_G, { ...U, uFade: f(0) }); this.mFade = raw(VERT(false), FRAG_G, U); this.uSVP = m4(); this.mS = raw(VERT(true), FRAG_S, { uVP: this.uSVP, uTime: U.uTime, uWind: U.uWind });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.sceneQ = new THREE.Scene(); this.sceneQ.add(this.quad);
    const tx = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() }), Q = (fs, u) => raw(QUAD, fs, u, { depthTest: false, depthWrite: false });
    this.uRes = v2(); this.uInv = m4(); this.Uc = { tC: tx(), tN: tx(), tD: tx(), tL: tx(), tS: tx(), uRes: this.uRes, uInv: this.uInv, uSVP: this.uSVP, uSunDir: U.uSunDir, uSunSky: v3(), uSun: v3(), uShade: v3(), uInk: v3(), uFogC: v3(), uSky0: v3(), uSky1: v3(), uSky2: v3(), uCloud: v3(), uCam: U.uCam, uFog: { value: new V4(120, .002, .9, 0) }, uTime: U.uTime, uNight: U.uNight, uLine: f(1), uFlash: f(), uSTexel: f(.0012) };
    this.mC = Q(FRAG_C, this.Uc); this.mBr = Q(FRAG_BR, { tA: tx(), uD: v2() }); this.mBl = Q(FRAG_BL, { tA: tx(), uD: v2() }); this.mF = Q(FRAG_F, { tA: tx(), tB: tx(), tB2: tx(), uLow: v2(), uOff: v2(), uOut: v2(), uK: f(1), uGlow: f(1), uVig: f(.5), uHurt: f(), uGrey: f(), uGrade: v3(1, 1, 1) });
    // lamps
    const box = new THREE.BoxGeometry(1, 1, 1), lg = this.lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', box.attributes.position); lg.setIndex(box.index); this.la = new Float32Array(96 * 12); this.lb = new THREE.InstancedInterleavedBuffer(this.la, 12, 1); this.lb.setUsage(THREE.DynamicDrawUsage); ['iP', 'iC', 'iD'].forEach((k, i) => lg.setAttribute(k, new THREE.InterleavedBufferAttribute(this.lb, 4, i * 4))); this.ln = 0;
    this.mL = raw(LVERT, LFRAG, { uVP: U.uVP, tN: this.Uc.tN, tD: this.Uc.tD, uRes: this.uRes, uInv: this.uInv }, { side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation }); const lm = new THREE.Mesh(lg, this.mL); lm.frustumCulled = false; this.sceneL.add(lm);
    this.shadowSize(2048); this.sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400); this.sm = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.off = [0, 0]; this.tod(15);
  }
  shadowSize(n) { this.sT?.dispose(); const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.sT = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.sN = n; this.Uc.tS.value = d; }
  shore(data, w, h, x0, z0, ww, hh) { const t = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.U.uShore.value = t; this.U.uShoreR.value.set(x0, z0, 1 / ww, 1 / hh); }
  size(W, H, detail = this.want) {
    this.want = detail; const k = this.k = Math.max(1, Math.round(H / detail)), lw = Math.ceil(W / k) + 2, lh = Math.ceil(H / k) + 2; if (this.W === W && this.H === H && this.lw === lw && this.lh === lh) return; Object.assign(this, { W, H, lw, lh }); this.r.setSize(W, H, false); for (const t of [this.tG, this.tLt, this.tC, this.tB1, this.tB2, this.tB3, this.tB4]) t?.dispose();
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }, lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, d = new THREE.DepthTexture(lw, lh, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.tG = new THREE.WebGLRenderTarget(lw, lh, { count: 2, depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.tLt = new THREE.WebGLRenderTarget(lw, lh, near); this.tC = new THREE.WebGLRenderTarget(lw, lh, near); const bw = lw >> 1, bh = lh >> 1; this.tB1 = new THREE.WebGLRenderTarget(bw, bh, lin); this.tB2 = new THREE.WebGLRenderTarget(bw, bh, lin); this.tB3 = new THREE.WebGLRenderTarget(bw >> 2, bh >> 2, lin); this.tB4 = new THREE.WebGLRenderTarget(bw >> 2, bh >> 2, lin);
    const c = this.Uc; c.tC.value = this.tG.textures[0]; c.tN.value = this.tG.textures[1]; c.tD.value = d; c.tL.value = this.tLt.texture; this.uRes.value.set(lw, lh); const F = this.mF.uniforms; F.tA.value = this.tC.texture; F.tB.value = this.tB1.texture; F.tB2.value = this.tB3.texture; F.uLow.value.set(lw, lh); F.uK.value = k;
  }
  /** sets the light for an hour of the day, 0 to 24 */
  tod(h) {
    let i = 0; while (i < KEY.length - 2 && h >= KEY[i + 1].h) i++; const a = KEY[i], b = KEY[i + 1], t = smooth(0, 1, clamp((h - a.h) / (b.h - a.h))), m = (k) => mix3(a[k], b[k], t), S = (u, v) => u.value.set(v[0], v[1], v[2]), u = this.Uc, night = lerp(a.night, b.night, t); this.hour = h; this.night = night;
    const d = new V3(...m('dir')).normalize(); this.U.uSunDir.value.copy(d); S(u.uSun, m('sun')); S(u.uShade, m('shade')); S(u.uInk, m('ink')); S(u.uFogC, m('fog')); S(u.uSky0, m('s0')); S(u.uSky1, m('s1')); S(u.uSky2, m('s2')); S(u.uCloud, m('cloud')); S(this.U.uWaterA, m('wa')); S(this.U.uWaterB, m('wb')); S(this.mF.uniforms.uGrade, m('grade')); this.U.uNight.value = clamp(night * 1.15); this.U.uLit.value = h > 22 || h < 5 ? .38 : .66; u.uSunSky.value.set(d.x * 1.2, night > .5 && h < 20 ? .05 : Math.max(.03, d.y - .32), -Math.abs(d.z) - .35).normalize();
    this.mF.uniforms.uGlow.value = this.glow * lerp(.35, 1.15, clamp(night)); this.mF.uniforms.uVig.value = lerp(.22, .6, night);
  }
  /** the usual view: high up, looking north and down at a spot; `wide` is how many metres fit across the screen */
  view(x, y, z, wide, pitch = .94, yaw = 0, fov = 26, snap = true) {
    const c = this.cam, asp = this.lw / this.lh; c.fov = fov * this.lh / (this.H / this.k); c.aspect = asp; const vis = wide / (this.W / this.H), D = vis / 2 / Math.tan(fov * Math.PI / 360), cp = Math.cos(pitch), sp = Math.sin(pitch), fx = -Math.sin(yaw) * cp, fz = -Math.cos(yaw) * cp, fy = -sp; let ox = 0, oy = 0;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), ux = -Math.sin(yaw) * sp, uy = cp, uz = -Math.cos(yaw) * sp; // screen right and up, in the world
    if (snap) { const px = vis / (this.H / this.k), a = (x * rx + z * rz) / px, b = (x * ux + y * uy + z * uz) / px, da = a - Math.floor(a), db = b - Math.floor(b); x -= (rx * da + ux * db) * px; y -= uy * db * px; z -= (rz * da + uz * db) * px; ox = da; oy = db; }
    this.off = [ox + .5, oy + .5]; if (!snap) this.off = [1, 1]; c.near = Math.max(1, D * .25); c.far = D * 2.6 + 60; c.position.set(x - fx * D, y - fy * D, z - fz * D); c.up.set(0, 1, 0); c.lookAt(x, y, z); this.look = [x, y, z]; this.wide = wide; this.ready();
  }
  free(px, py, pz, tx, ty, tz, fov = 40, far = 1400) { const c = this.cam; c.fov = fov; c.aspect = this.lw / this.lh; c.near = 1.5; c.far = far; c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(tx, ty, tz); this.off = [1, 1]; this.look = [tx, ty, tz]; this.ready(); }
  ready() { const c = this.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.U.uVP.value.copy(this.vp); this.uInv.value.copy(this.vp).invert(); this.U.uCam.value.copy(c.position); }
  /** which part of the ground is in view: [west, north, east, south] */
  ground(max = 400) { const inv = this.uInv.value, o = this.cam.position, b = [1e9, 1e9, -1e9, -1e9], v = this.tmp ??= new V3(); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a, c, .5).applyMatrix4(inv).sub(o).normalize(); const t = v.y < -.01 ? Math.min(max, -o.y / v.y) : max, x = o.x + v.x * t, z = o.z + v.z * t; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } b[0] = Math.min(b[0], o.x); b[2] = Math.max(b[2], o.x); return b; }
  /** where a spot in the world is on the screen, in pixels of the page */
  project(x, y, z) { const v = (this.tmp ??= new V3()).set(x, y, z).applyMatrix4(this.vp); return [((v.x * .5 + .5) * this.lw - this.off[0]) * this.k, this.H - ((v.y * .5 + .5) * this.lh - this.off[1]) * this.k, v.z]; }
  hero(x, y, z, r) { const v = (this.tmp ??= new V3()).set(x, y + .9, z).applyMatrix4(this.vp); this.U.uHero.value.set((v.x * .5 + .5) * this.lw, (v.y * .5 + .5) * this.lh, r, v.z * .5 + .5 - .00002); this.U.uHeroY.value.x = y + 1.7; }
  light(x, y, z, r, c, k = 1, dir, cone = 0) { if (this.ln >= 96) return; const a = this.la, i = this.ln++ * 12; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = r; a[i + 4] = c[0] * k; a[i + 5] = c[1] * k; a[i + 6] = c[2] * k; a[i + 7] = cone; if (dir) { a[i + 8] = dir[0]; a[i + 9] = dir[1]; a[i + 10] = dir[2]; } }
  pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.sceneQ, this.dummy); }
  render(time, range) {
    const r = this.r, U = this.U; U.uTime.value = time % 1000; r.info.reset(); this.Uc.uLine.value = this.lines; // the sun's own picture, for shadows
    const d = U.uSunDir.value, R = range ?? clamp(this.wide * .72 + 14, 40, 90), [lx, , lz] = this.look, s = this.sun, tex = R * 2 / this.sN; s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = R * 2 + 160; s.position.set(d.x, d.y, d.z).multiplyScalar(R + 80); s.up.set(0, 1, .001); s.lookAt(0, 0, 0); s.updateMatrixWorld(); s.updateProjectionMatrix(); const v = (this.tmp ??= new V3()).set(lx, 0, lz).applyMatrix4(s.matrixWorldInverse), ax = Math.round(v.x / tex) * tex, ay = Math.round(v.y / tex) * tex; s.left += ax; s.right += ax; s.top += ay; s.bottom += ay; s.near += -v.z - (R + 80); s.far += -v.z - (R + 80); s.updateProjectionMatrix(); this.uSVP.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse); this.Uc.uSTexel.value = .09 / (s.far - s.near);
    r.setClearColor(0, 0); r.setRenderTarget(this.sT); r.clear(true, true, false); r.render(this.sceneS, this.dummy); r.setRenderTarget(this.tG); r.clear(true, true, false); r.render(this.sceneG, this.dummy);
    r.setRenderTarget(this.tLt); r.clear(true, false, false); this.lg.instanceCount = this.ln; if (this.ln) { this.lb.clearUpdateRanges(); this.lb.addUpdateRange(0, this.ln * 12); this.lb.needsUpdate = true; r.render(this.sceneL, this.dummy); }
    this.pass(this.mC, this.tC); const B = this.mBr.uniforms, L = this.mBl.uniforms, w = this.tB1.width, h = this.tB1.height, w2 = this.tB3.width, h2 = this.tB3.height; B.tA.value = this.tC.texture; B.uD.value.set(.5 / this.lw, .5 / this.lh); this.pass(this.mBr, this.tB1); const bl = (a, b, x, y) => { L.tA.value = a.texture; L.uD.value.set(x, y); this.pass(this.mBl, b); }; bl(this.tB1, this.tB2, 1 / w, 0); bl(this.tB2, this.tB1, 0, 1 / h); bl(this.tB1, this.tB3, 1 / w2, 0); bl(this.tB3, this.tB4, 0, 1 / h2); bl(this.tB4, this.tB3, 1.6 / w2, 0);
    this.mF.uniforms.uOff.value.set(this.off[0], this.off[1]); this.pass(this.mF, null); this.ln = 0;
  }
  get stats() { const i = this.r.info.render; return { calls: i.calls, tris: i.triangles }; }
}
export { hash2 };

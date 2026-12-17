import { ATLAS_DIMS, SLAB_POWER, SLAB_THICK, VOL_BOUND } from './sdf';

export const WALL_Z = 3.3;

export const DEFAULT_STUDIO_UNIFORMS = {
  lampIntensity: [30, 29, 28] as [number, number, number],
  stripIntensity: [9, 9.2, 9.6] as [number, number, number],
  ambientFloor: 0.02,
  backdropTextAlpha: 1.0,
};

export const QUAD_VERT = `#version 300 es
layout(location=0) in vec2 p; out vec2 vN;
void main(){ vN=p; gl_Position=vec4(p,0.,1.); }`;

export function Ca(fast: boolean): string {
  const full = (code: string, fallback = '') => (fast ? fallback : code);
  return `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
in vec2 vN; out vec4 o;

layout(std140) uniform Jelly { vec4 J[208]; };
#define B(i,k) J[(i)*18+(k)]
#define BOUND(i) B(i,12)
#define SIG(i) B(i,13)
#define SCA(i) B(i,14)
#define BUB(i,k) J[144+(i)*8+(k)]

${full(
  `uniform int uN, uBN, uRN;
uniform vec4 uBr[42];
uniform vec4 uTouch;
uniform vec4 uRip[4];
uniform float uRipA[4];
uniform sampler3D uVol;`,
  `const int uN=1;`,
)}
uniform vec3 uL;
uniform float uWave;
uniform float uTime;
uniform int uMatMode;
uniform float uMatParam;
uniform vec3 uLamp;
uniform vec3 uStrip;
uniform float uFloor;

int gM, gB; vec2 gR;
int gWho; float gLo;
bool gDye; vec3 gSig, gSca; float gW;

float smin(float a,float b,float k){ k=max(k,1e-3); float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }

float slab(vec3 x){
  float r=length(x.xy), a=r>1e-4?atan(x.y,x.x):0., w=1.+smoothstep(.1,.8,r)*(.011*sin(3.*a+uWave)+.003*sin(5.*a-uWave*.8+1.3)+.013*sin(2.*a-uWave*.5));
  float u=max(r/w,1e-3), v=max(abs(x.z)/${SLAB_THICK},1e-3), k=pow(pow(u,${SLAB_POWER})+pow(v,${SLAB_POWER}),1./${SLAB_POWER});
  float g=pow(k,1.-${SLAB_POWER})*length(vec2(pow(u,${SLAB_POWER}-1.)/w,pow(v,${SLAB_POWER}-1.)/${SLAB_THICK})), s=1./g;
  return (k-1.)*(k<1.?mix(s,min(s,.56),smoothstep(.1,.3,1.-k)):s*.95);
}
${full(`float mould(float slot, vec3 x){
  vec3 c=clamp(x,vec3(-${VOL_BOUND}),vec3(${VOL_BOUND}));
  int s=int(slot+.5);
  vec3 u=((c/${VOL_BOUND}*.5+.5)*63.+.5)/64.;
  float d=textureLod(uVol,(vec3(s&3,(s>>2)&3,s>>4)+u)/vec3(${ATLAS_DIMS.join('.,')}.),0.).r, out_=length(x-c);
  return out_>0.?length(vec2(max(d,0.),out_)):d;
}`)}
vec3 unplace(int i, vec3 p){ vec4 a=B(i,0),b=B(i,1),c=B(i,2); return vec3(dot(a.xyz,p)+a.w,dot(b.xyz,p)+b.w,dot(c.xyz,p)+c.w); }
float body(int i, vec3 p){
  vec3 r=unplace(i,p), c=r/max(1.,length(r)/${VOL_BOUND});
  vec4 q0=B(i,6), q1=B(i,7), r0=B(i,3), r1=B(i,4), r2=B(i,5);
  r-=q0.xyz*c.x*c.x+q1.xyz*c.y*c.y+B(i,8).xyz*c.z*c.z+B(i,9).xyz*c.x*c.y+B(i,10).xyz*c.y*c.z+B(i,11).xyz*c.z*c.x;
  vec3 x=vec3(dot(r0.xyz,r),dot(r1.xyz,r),dot(r2.xyz,r));
${full(
  `  bool set=abs(r2.w-1.)<=.001; float ball=0., d;
  if(r1.w<-.5||q1.w>.001||(!set&&r0.w<-.5)) ball=slab(x);
  if(r1.w<-.5) d=ball; else d=mould(r1.w,x);
  if(!set){ float was=ball; if(r0.w>-.5) was=mould(r0.w,x); d=mix(was,d,r2.w); }
  return mix(d,ball+.09,q1.w)*q0.w;`,
  `  return slab(x)*q0.w;`,
)}
}
float rod(vec3 p, vec4 a, vec4 b){
  vec3 ba=b.xyz-a.xyz, pa=p-a.xyz; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.);
  return length(pa-ba*h)-mix(a.w,b.w,h);
}
float map(vec3 p){
  float d=50.; gLo=50.; gWho=0;
  for(int i=0;i<uN;i++) if((gM>>i&1)==1){
    float b=body(i,p); if(b<gLo){ gLo=b; gWho=i; }
    if(gDye){ float w=exp(-max(b,0.)/(.22*SIG(i).w+.012)); gSig+=w*SIG(i).rgb; gSca+=w*SCA(i).rgb; gW+=w; }
    d=smin(d,b,SIG(i).w);
  }
${full(`  for(int j=0;j<uBN;j++) if((gB>>j&1)==1) d=smin(d,rod(p,uBr[j*3],uBr[j*3+1]),uBr[j*3+2].x);
  if(uTouch.w>0.) d=-smin(-d,length(p-uTouch.xyz)-uTouch.w,.16);
  for(int j=0;j<uRN;j++){ float r=length(p-uRip[j].xyz), t=uRip[j].w; d+=uRipA[j]*exp(-4.*t-r*1.3)*sin(15.*r-19.*t)*smoothstep(0.,.35,r+.2); }`)}
  return d;
}
void meet(vec4 s, vec3 ro, vec3 rd, int bit, inout int mask){
  vec3 q=ro-s.xyz; float b=dot(q,rd), h=b*b-dot(q,q)+s.w*s.w;
  if(h>0.){ h=sqrt(h); if(h>b){ mask|=1<<bit; gR=vec2(min(gR.x,max(-b-h,0.)),max(gR.y,-b+h)); } }
}
bool aim(vec3 ro, vec3 rd){
  gM=0; gB=0; gR=vec2(1e3,-1.);
  for(int i=0;i<uN;i++) meet(BOUND(i),ro,rd,i,gM);
${full(`  for(int j=0;j<uBN;j++){ vec4 a=uBr[j*3], b=uBr[j*3+1]; vec3 c=(a.xyz+b.xyz)*.5; meet(vec4(c,length(a.xyz-c)+max(a.w,b.w)+.12),ro,rd,j,gB); }`)}
  return (gM|gB)!=0;
}
${full(
  `uniform sampler2D uW0, uW1;
uniform vec4 uR0, uR1;
uniform vec2 uD;
uniform vec3 uM0, uI0, uM1, uI1;
uniform vec4 uWipe;
uniform float uShock, uInkScale;
uniform vec3 uWallWord;`,
  `uniform vec3 uM1;`,
)}
uniform vec3 uEye, uRt, uUp, uFw;
uniform vec4 uLens;
uniform float uPix;
uniform vec3 uMilk;

float hash(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float box(vec2 p, vec2 b, float s){ vec2 d=smoothstep(b+s,b-s,abs(p)); return d.x*d.y; }
vec3 studio(vec3 r, float blur){
  vec3 c=mix(uMilk*.92,uMilk*.46+uFloor,smoothstep(-.05,.8,r.y));
  c=mix(c,uMilk*.8,smoothstep(0.,-.5,r.y));
  if(r.y>.03){
    vec2 p=r.xz/r.y-vec2(-.62,.36);
    p=vec2(p.x*.96+p.y*.27,-p.x*.27+p.y*.96);
    c+=uLamp*mix(1.,.13,blur)*box(p,vec2(.50,.34)*(1.-.4*blur),.05+1.05*blur);
  }
  vec2 s=vec2(atan(r.x,r.z),r.y);
  c+=uStrip*mix(1.,.12,blur)*box(s-vec2(1.22,.22),vec2(.07,.46),.05+.5*blur);
  c+=vec3(4.2,4.,4.)*mix(1.,.3,blur)*box(s-vec2(-2.35,.42),vec2(.5,.22),.16+.5*blur);
  return c;
}
${full(`float letters(sampler2D w, vec4 R, float density, vec2 p, float px){
  vec2 u=(p-R.xy)/R.zw;
  return abs(u.x)>1.||abs(u.y)>1.?0.:textureLod(w,vec2(u.x*.5+.5,.5-u.y*.5),log2(max(px*density,1.))).r;
}`)}
vec3 backdrop(vec3 ro, vec3 rd, float px, float ink){
  float t=rd.z<-1e-4?(-${WALL_Z}-ro.z)/rd.z:1e3;
  if(t>50.) return studio(rd,1.);
  vec2 q=(ro+rd*t).xy, far=(q-vec2(-.6,.8))*vec2(.72,.86);
  float deep=.5*smoothstep(1.2,8.5,length(far));
  vec3 tint=vec3(1.);
  for(int i=0;i<uN;i++){ vec4 h=B(i,17); vec2 e=(q-h.xy)/h.z; tint*=mix(vec3(1.),.5+.5*SCA(i).rgb,h.w*exp(-dot(e,e))); }
${full(
  `  px*=max(t,1.);
  vec2 d=q-uWipe.xy; float l=length(d), a=atan(d.y,d.x);
  float x=l-uWipe.z*(1.+.045*sin(3.*a+uWipe.z*.9)+.03*sin(5.*a-uWipe.z*1.3+1.)+.016*sin(9.*a+uWipe.z*2.));
  float k=smoothstep(px*1.2,-px*1.2,x), ring=exp(-x*x*5.)*uWipe.w;
  vec2 p=q-d/max(l,.01)*ring*.34;
  p.y+=uShock*sin(p.x*3.1+uTime*21.)*.05*exp(-abs(p.x)*.12)+.014*sin(p.x*1.1+uTime*1.1);
  if(uMatMode==4){
    p.x+=.012*sin(p.y*5.2-uTime*3.6)*cos(p.x*2.4+uTime*1.3);
    p.y+=.008*cos(p.x*4.6-uTime*2.8);
  }
  vec3 c0=uM0*mix(vec3(1.),uM0,deep), c1=uM1*mix(vec3(1.),uM1,deep);
  c0*=tint; c1*=tint;
  vec3 i1=dot(uWallWord,uWallWord)>0.?uWallWord:uI1;
  if(k<1.) c0=mix(c0,uI0,ink*uInkScale*letters(uW0,uR0,uD.x,p,px));
  if(k>0.) c1=mix(c1,i1,ink*uInkScale*letters(uW1,uR1,uD.y,p,px));
  vec3 c=mix(c0,c1,k)*(1.+.10*ring*sign(-x));
  if(uMatMode==1){
    float rad=length(q*vec2(.72,1.));
    float sheen=exp(-rad*rad*.18)*.14+.025*sin(rad*48.)*exp(-rad*.4);
    c*=mix(.86,1.12,exp(-rad*rad*.22));
    c+=vec3(sheen);
  } else if(uMatMode==4){
    float vig=smoothstep(1.8,5.8,length(q*vec2(.65,.9)));
    float embers=pow(max(sin(q.x*9.+uTime*1.4)*sin(q.y*9.-uTime*3.2),0.),14.);
    c=mix(c,c*vec3(.32,.14,.10)+vec3(.16,.025,.004),vig*.75);
    c+=vec3(.95,.32,.04)*embers*(.25+.45*vig);
  } else if(uMatMode==5){
    vec2 gq=q*1.8+vec2(0.,-uTime*.22);
    vec2 grid=abs(fract(gq-.5)-.5)/max(fwidth(gq),vec2(1e-4));
    float line=1.-min(min(grid.x,grid.y),1.);
    vec2 major=abs(fract(gq*.25-.5)-.5)/max(fwidth(gq*.25),vec2(1e-4));
    float mline=1.-min(min(major.x,major.y),1.);
    float pulse=.7+.3*sin(q.y*2.5-uTime*2.4);
    vec3 gridCol=mix(i1,vec3(.12,.85,1.),.5);
    c+=gridCol*(line*.09+mline*.18)*pulse;
  }`,
  `  vec3 c=uM1*mix(vec3(1.),uM1,deep)*tint;`,
)}
  return mix(c,vec3(dot(c,vec3(.3,.6,.1))),(1.-ink)*1.9);
}

void main(){
  vec2 n=vN+uLens.zw;
  vec3 first=normalize(uFw+uRt*n.x*uLens.x+uUp*n.y*uLens.y), ro=uEye, rd=first;
  vec3 col=vec3(0.), thr=vec3(1.), sig=vec3(0.), sca=vec3(0.);
  float cover=1., way=1., size=1.; int who=0, turns=0, layers=0;
  bool live=aim(ro,rd); gDye=false;

  for(int leg=0;leg<9;leg++){
    if(!live) break;
    bool in_=way<0.;
    float u=in_?.02:max(gR.x,.004), end=in_?8.:gR.y, best=1e3, at=u, lo=50.; bool hit=in_; int near=0;
    for(int k=0;k<76;k++){
      float d=way*map(ro+rd*u);
      if(d<(in_?.003:.0012+u*.00025)){ hit=true; near=gWho; lo=gLo; break; }
      if(leg==0){ float r=d/(u*uPix); if(r<best){ best=r; at=u; near=gWho; lo=gLo; } }
      u+=d*.94+(in_?.0015:0.);
      if(u>end) break;
    }
    if(!hit){ if(leg>0||best>=1.) break; u=at; cover=1.-smoothstep(0.,1.,best); }
    vec3 P=ro+rd*u;
    bool loose=false;
    if(!in_){
      turns=0; who=near; size=max(B(who,6).w,.08);
${full(`      loose=lo>6.9*(.22*SIG(who).w+.012);
      if(loose){ sig=SIG(who).rgb; sca=SCA(who).rgb; for(int j=0;j<uBN;j++) if((gB>>j&1)==1){
        vec4 a=uBr[j*3], b=uBr[j*3+1], k=uBr[j*3+2]; int ia=int(k.y+.5), ib=int(k.z+.5);
        float h=clamp(length(P-a.xyz)/max(length(b.xyz-a.xyz),.01),0.,1.);
        sig=mix(SIG(ia).rgb,SIG(ib).rgb,h)*k.w; sca=mix(SCA(ia).rgb,SCA(ib).rgb,h); who=h<.5?ia:ib; size=max(a.w,.03);
      } }`)}
    }

    float stopAt=u, hide=0.; vec3 bead=vec3(0.), pick=vec3(0.), dim=vec3(1.);
    if(in_){
      for(int i=0;i<uN;i++) if((gM>>i&1)==1){
        vec3 q=unplace(i,ro), w=vec3(dot(B(i,0).xyz,rd),dot(B(i,1).xyz,rd),dot(B(i,2).xyz,rd));
        float happy=B(i,9).w; vec3 sq=vec3(1.,mix(.76,9.,B(i,10).w),1.);
        for(int k=0;k<2;k++){
          vec4 E=B(i,15+k); vec3 c=(q-E.xyz)*sq, d=w*sq;
          float a=dot(d,d), b=dot(c,d)/a, m=sqrt(max(dot(c,c)-b*b*a,0.));
          if(m<E.w&&b<0.&&-b<u+E.w*2.){
            float h=-b-sqrt((E.w*E.w-m*m)/a), v=smoothstep(E.w,E.w*.86,m); vec3 e=(c+d*h)/E.w;
            v*=mix(1.,smoothstep(.2,.1,abs(length(e.xy-vec2(0.,-.42))-.86))*smoothstep(-.12,.02,e.y),happy);
            vec3 ink=vec3(.006,.001,.003)+sca*.008+(smoothstep(.90,.945,dot(e,normalize(vec3(-.42,.5,.76))))+.55*smoothstep(.972,.985,dot(e,normalize(vec3(.42,-.36,.83)))))*(1.-happy);
            if(v>hide){ bead=ink; stopAt=max(h,0.); hide=v; }
          }
        }
        for(int k=0;k<8;k++){
          vec4 b4=BUB(i,k); if(b4.w<=0.) continue; vec3 c=q-b4.xyz;
          float a=dot(w,w), b=dot(c,w)/a, m=sqrt(max(dot(c,c)-b*b*a,0.))/b4.w;
          if(m<1.&&b<0.&&-b<u){ float ring=smoothstep(.45,.86,m)*smoothstep(1.,.9,m); vec3 e=(c-w*b)/b4.w; dim*=1.-.42*ring; pick+=(.55*smoothstep(.5,.1,length(e.xy-vec2(-.3,.36)))+.28*ring*smoothstep(.1,-.9,e.y))*exp(sig*b*.8); }
        }
      }
    }

    float e=clamp(size*.04,.006,.04), l=0., deep=0.; vec3 N=vec3(0.);
    gDye=!in_&&!loose; gSig=gSca=vec3(0.); gW=0.;
    for(int s=in_?0:12;s<16;s++){
      int k=s>>2, j=s&3; float f=(k==0?.12:k==1?.44:.80)*u; vec3 c=vec3(((j+3)>>1)&1,(j>>1)&1,j&1)*2.-1.;
      float d=map(k<3?ro+rd*f+uL*(size*.44*float(j)):P+c*e);
      if(k>2){ N+=c*d; continue; }
      if(j==0){ deep=max(-d,0.); l=0.; } else l+=clamp(.5-d/(size*.3),0.,1.)*size*.44;
      if(j<3) continue;
      vec3 lit=.36*exp(-sig*l*.45)*(1.+8.*pow(clamp(l/(size*1.32),0.,1.),2.))+.14*uMilk*exp(-sig*deep*1.1);
      pick+=lit*sca*exp(-sig*f*.55)*(f<stopAt?1.:1.-hide)*(1.-exp(-u*1.25))*(k==1?.21:.15)*(1.+3.*B(who,11).w);
    }
    if(gDye){ sig=gSig/max(gW,1e-3); sca=gSca/max(gW,1e-3); gDye=false; }
    N=normalize(N);

    if(in_){
      col+=thr*pick;
      if(hide>0.){ col+=thr*dim*exp(-sig*stopAt*.5)*bead*hide; dim*=1.-hide; }
      thr*=dim*exp(-sig*u*(uMatMode==3?.45:1.));
    }

    if(!in_){
      float eyeHit=0., eyeRim=0.; vec3 eyeLocal=vec3(0.,0.,1.), eyeN=N;
      if(!loose&&(uMatMode==1||uMatMode==2||uMatMode==4||uMatMode==5)){
        vec3 qp=unplace(who,P), wp=vec3(dot(B(who,0).xyz,rd),dot(B(who,1).xyz,rd),dot(B(who,2).xyz,rd));
        float happy=B(who,9).w; vec3 sq=vec3(1.,mix(.76,9.,B(who,10).w),1.);
        for(int k=0;k<2;k++){
          vec4 E=B(who,15+k); if(E.w<=0.) continue;
          vec3 c=(qp-E.xyz)*sq, d=wp*sq;
          float a=dot(d,d), b=dot(c,d)/a, m=sqrt(max(dot(c,c)-b*b*a,0.));
          if(m<E.w&&b<0.&&-b<1.8){
            float h=-b-sqrt((E.w*E.w-m*m)/a), v=smoothstep(E.w,E.w*.86,m); vec3 e=(c+d*h)/E.w;
            v*=mix(1.,smoothstep(.2,.1,abs(length(e.xy-vec2(0.,-.42))-.86))*smoothstep(-.12,.02,e.y),happy);
            if(v>eyeHit){
              eyeHit=v; eyeRim=smoothstep(.45,.92,m/E.w); eyeLocal=e;
              eyeN=normalize(e.x*vec3(B(who,0).x,B(who,1).x,B(who,2).x)+e.y*vec3(B(who,0).y,B(who,1).y,B(who,2).y)+e.z*vec3(B(who,0).z,B(who,1).z,B(who,2).z));
            }
          }
        }
      }

      if(uMatMode==1){
        N=normalize(N+(sin(P.yzx*vec3(6.8,7.9,6.2)/size+vec3(0.,1.7,3.4)+uTime*2.1)+.4*sin(P.zxy*vec3(13.,11.,15.)/size-uTime*1.6))*.008);
        float nv=-dot(N,rd); if(nv<.02){ N=normalize(N-rd*(.02-nv)); nv=.02; }
        float F=mix(.72,1.,pow(1.-nv,4.));
        vec3 R=reflect(rd,N);
        vec3 metalTint=mix(vec3(.88,.91,.96),normalize(sca+vec3(.35))*1.15,.42);
        vec3 env=studio(R,0.)*(smoothstep(-.24,.14,R.y)*.84+.16);
        vec3 chrome=min(env*metalTint*F*(loose?1.18:1.),vec3(2.4));
        if(eyeHit>0.){
          vec3 glint=(smoothstep(.88,.94,dot(eyeLocal,normalize(vec3(-.42,.5,.76))))+.6*smoothstep(.96,.985,dot(eyeLocal,normalize(vec3(.42,-.36,.83)))))*vec3(1.85,1.9,2.);
          vec3 eyeCol=vec3(.014,.016,.024)+studio(reflect(rd,eyeN),0.)*.22+glint*(1.-B(who,9).w);
          chrome=mix(chrome,eyeCol,eyeHit);
        }
        col+=thr*chrome; thr=vec3(0.); break;
      } else if(uMatMode==2){
        vec3 cg=P*(38./max(size,.15));
        float grain=sin(cg.x)*cos(cg.y)*sin(cg.z)*.5+sin(cg.x*2.1+1.3)*cos(cg.z*2.3)*.5;
        N=normalize(N+vec3(grain,sin(cg.y*1.9+2.),cos(cg.z*1.7))*.018);
        float nv=-dot(N,rd); if(nv<.02){ N=normalize(N-rd*(.02-nv)); nv=.02; }
        float ndl=dot(N,uL), wrapDiff=clamp((ndl+.45)/1.45,0.,1.), oren=1.-.22*(1.-nv)*(1.-max(ndl,0.));
        vec3 clayBase=mix(sca,uMilk,.14)*(.96+.04*grain);
        float fuzz=pow(1.-nv,2.5);
        float ao=mix(.54,1.,smoothstep(-.7,.4,N.y))*(.82+.18*smoothstep(-.5,.6,N.z));
        float matteSpec=pow(max(dot(reflect(rd,N),uL),0.),14.)*.08;
        vec3 clay=clayBase*(wrapDiff*oren*.88+.16+uFloor*1.5)*ao+uMilk*.14*ao+mix(clayBase,vec3(1.),.5)*fuzz*.34+vec3(matteSpec);
        if(eyeHit>0.){
          float eyeWrap=clamp((dot(eyeN,uL)+.35)/1.35,0.,1.);
          vec3 clayEye=(vec3(.012,.010,.015)+sca*.01)*(.35+.65*eyeWrap);
          clay=mix(clay,clayEye,eyeHit);
        }
        col+=thr*clay; thr=vec3(0.); break;
      } else if(uMatMode==3){
        N=normalize(N+sin(P.yzx*vec3(4.2,5.1,4.6)/size+uTime*1.1)*.005);
        float nv=-dot(N,rd); if(nv<.02){ N=normalize(N-rd*(.02-nv)); nv=.02; }
        float F=.043+.957*pow(1.-nv,4.2);
        vec3 irid=.5+.5*cos(6.2831*(nv*2.1+.22*sin(P.y*4.5+P.x*2.2+uTime))+vec3(0.,2.094,4.188));
        vec3 refl=min(studio(reflect(rd,N),0.)*mix(vec3(1.),irid*1.65+.25,.82)*(F*1.85+.10),vec3(2.4));
        col+=thr*(refl+pow(1.-nv,2.3)*irid*.58);
        thr*=(1.-F)*mix(vec3(1.),irid*.42+.72,.35);
        rd=refract(rd,N,1./1.52); ro=P; way=-1.;
      } else if(uMatMode==4){
        vec3 mp=P/max(size,.25);
        float g1=sin(mp.x*5.+uTime)*cos(mp.y*5.-uTime*.7)+sin(mp.z*6.+uTime*.5);
        float g2=sin(mp.y*11.-uTime*1.1)*cos(mp.z*10.+uTime*.8)+sin(mp.x*12.+uTime*.6);
        float gy=abs(g1+.42*g2);
        float stress=clamp(length(B(who,6).xyz)+length(B(who,7).xyz)+B(who,13).w*1.4+B(who,11).w*1.8,0.,1.);
        float crack=1.-smoothstep(.04,.28+stress*.18,gy);
        float coreHeat=1.-smoothstep(0.,.10+stress*.08,gy);
        N=normalize(N+vec3(g2,sin(mp.z*13.),cos(mp.x*14.))*.028*(1.-crack*.7));
        float nv=-dot(N,rd); if(nv<.02){ N=normalize(N-rd*(.02-nv)); nv=.02; }
        vec3 basalt=vec3(.04,.035,.04)*(.45+.55*max(dot(N,uL),0.))+min(studio(reflect(rd,N),.35),vec3(1.2))*(.04+.18*pow(1.-nv,4.))*(1.-crack);
        vec3 crimson=mix(vec3(.75,.04,.02),sca*.9,.22);
        vec3 orange=mix(vec3(1.5,.42,.02),sca*1.3+vec3(.4,.15,0.),.18);
        vec3 gold=vec3(2.4,1.7,.55);
        vec3 magma=mix(mix(crimson,orange,smoothstep(0.,.65,crack)),gold,coreHeat);
        float emberRim=pow(1.-nv,2.8)*(.55+.45*sin(P.y*4.-uTime*2.5));
        vec3 surf=mix(basalt,magma,crack)+orange*emberRim*.45+magma*stress*.25;
        if(eyeHit>0.){
          vec3 lavaEye=mix(vec3(.02,.01,.01),gold*.9,eyeRim*.85+.15);
          surf=mix(surf,lavaEye,eyeHit);
        }
        col+=thr*surf; thr=vec3(0.); break;
      } else if(uMatMode==5){
        float nv=-dot(N,rd); if(nv<.02){ N=normalize(N-rd*(.02-nv)); nv=.02; }
        float scan=.55+.45*sin(P.y*55.-uTime*8.);
        float fine=.85+.15*sin(P.y*160.+uTime*14.);
        float holoRim=pow(1.-nv,2.2);
        vec3 holoCol=max(sca,vec3(.08,.45,1.));
        vec3 shell=holoCol*(holoRim*2.2+.18)*scan*fine+holoCol*(.12+.12*scan)*(1.-holoRim);
        if(eyeHit>0.){
          vec3 holoEye=mix(holoCol*.35,holoCol*2.4+vec3(.4),eyeRim)*(.8+.2*scan);
          shell=mix(shell,holoEye,eyeHit);
        }
        col+=thr*shell;
        thr*=mix(vec3(.58),vec3(.22),holoRim)*mix(vec3(1.),holoCol*.65+.45,.35);
        rd=normalize(rd+N*(.055*(1.-nv)+.012*sin(P.y*32.-uTime*6.)));
        ro=P; layers=1; break;
      } else {
        N=normalize(N+(sin(P.yzx*vec3(5.1,6.3,4.7)/size+vec3(0.,2.,4.))+.5*sin(P.zxy*vec3(11.,9.,13.)/size))*.011);
        float nv=-dot(N,rd); if(nv<.02){ N=normalize(N-rd*(.02-nv)); nv=.02; }
        float F=.036+.964*pow(1.-nv,5.);
        vec3 reflDir=reflect(rd,N);
        float keyGlint=pow(max(dot(reflDir,uL),0.),96.)*(.35+.65*F);
        float skinGlow=pow(1.-nv,3.)*(.14+.32*B(who,11).w)*(.5+.5*max(dot(N,uL),0.));
        col+=thr*(min(studio(reflDir,0.)*F,vec3(2.1))+vec3(1.,.98,.96)*keyGlint+sca*skinGlow);
        thr*=1.-F; rd=refract(rd,N,1./1.35); ro=P; way=-1.;
      }
    } else {
      float ior=uMatMode==3?1.52:1.35;
      vec3 D=refract(rd,-N,ior); bool leaves=dot(D,D)>.2;
      col+=thr*.05*min(studio(reflect(rd,-N),.35),vec3(14.))*exp(-sig*size*.7);
      if(!leaves&&turns<1){ rd=reflect(rd,-N); ro=P+rd*.02; turns++; }
      else {
        if(leaves) rd=normalize(D);
        ro=P; way=1.; layers++;
        live=layers<3&&max(thr.r,max(thr.g,thr.b))>.015&&aim(ro,rd);
        if(live) ro+=rd*.004;
      }
    }
  }
  float spread=min(length(fwidth(rd))*.8,.5);
  int looks=cover<1.?2:1;
  for(int k=0;k<looks;k++){
    bool thru=k==0&&layers>0;
    if(k==0&&max(thr.r,max(thr.g,thr.b))<=1e-4) continue;
    float pxK=thru?max(uPix,spread):uPix;
    vec3 b;
    if(thru&&uMatMode==3){
      vec3 disp=(rd-first)*.075;
      float br=backdrop(ro,normalize(rd-disp),pxK,.78).r;
      float bg=backdrop(ro,rd,pxK,.78).g;
      float bb=backdrop(ro,normalize(rd+disp),pxK,.78).b;
      b=vec3(br,bg,bb);
    } else {
      b=backdrop(k==0?ro:uEye,k==0?rd:first,k==0?pxK:uPix,thru?.72:1.);
    }
    if(k==0) col+=thr*b; else col=mix(b,col,cover);
  }
  col=mix(col,.9+.1*tanh((col-.9)*10.),step(vec3(.9),col));
  col=pow(max(col,0.),vec3(1./2.2))+(hash(gl_FragCoord.xy)-.5)/255.;
  o=vec4(col,dot(col,vec3(.299,.587,.114)));
}`;
}

export const RAYMARCH_FULL_FRAG = Ca(false);
export const RAYMARCH_FAST_FRAG = Ca(true);

// Ea: Morphological luma-edge anti-aliasing post-pass
export const POST_AA_FRAG = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform vec2 uS;
void main(){
  vec2 u=vN*.5+.5; vec4 m=textureLod(uT,u,0.);
  float nw=textureLodOffset(uT,u,0.,ivec2(-1,1)).a, ne=textureLodOffset(uT,u,0.,ivec2(1,1)).a, sw=textureLodOffset(uT,u,0.,ivec2(-1,-1)).a, se=textureLodOffset(uT,u,0.,ivec2(1,-1)).a;
  float lo=min(m.a,min(min(nw,ne),min(sw,se))), hi=max(m.a,max(max(nw,ne),max(sw,se)));
  if(hi-lo>max(.035,hi*.09)){
    vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float r=max((nw+ne+sw+se)*.03125,.0078);
    d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)/uS;
    vec3 a=.5*(textureLod(uT,u-d/6.,0.).rgb+textureLod(uT,u+d/6.,0.).rgb), b=a*.5+.25*(textureLod(uT,u-d*.5,0.).rgb+textureLod(uT,u+d*.5,0.).rgb);
    float l=dot(b,vec3(.299,.587,.114)); m.rgb=l<lo||l>hi?a:b;
  }
  o=vec4(m.rgb,1.);
}`;

export interface ProgramInfo {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export function compileProgram(gl: WebGL2RenderingContext, vertSrc: string, fragSrc: string): WebGLProgram {
  const prog = gl.createProgram();
  if (!prog) throw new Error('Unable to create WebGLProgram');
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertSrc],
    [gl.FRAGMENT_SHADER, fragSrc],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Unable to create WebGLShader');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(prog);
  return prog;
}

export function linkProgramInfo(gl: WebGL2RenderingContext, prog: WebGLProgram): ProgramInfo {
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = [
      ...(gl.getAttachedShaders(prog) ?? []).map((s) => gl.getShaderInfoLog(s)),
      gl.getProgramInfoLog(prog),
    ]
      .filter(Boolean)
      .join('\n');
    throw new Error(logs || 'shader link failed');
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (info) u[info.name.replace('[0]', '')] = gl.getUniformLocation(prog, info.name);
  }
  return { p: prog, u };
}

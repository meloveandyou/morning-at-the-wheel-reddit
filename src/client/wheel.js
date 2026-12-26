/* The game itself, unchanged from the original page. Saving goes through the store passed in. */
/* eslint-disable */
// @ts-nocheck
export function startWheel(localStorage) {

(function(){
'use strict';
var cv=document.getElementById('c'),ui=document.getElementById('ui');
function fail(){document.getElementById('no').hidden=false;ui.hidden=true;cv.hidden=true;document.getElementById('order').hidden=true;document.getElementById('bench').hidden=true;document.getElementById('shop').hidden=true;document.getElementById('gal').hidden=true;}
var gl=null;
try{var o={antialias:true,alpha:false,depth:true,powerPreference:'high-performance'};gl=cv.getContext('webgl',o)||cv.getContext('experimental-webgl',o);}catch(e){}
if(!gl){fail();return;}
var mq=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
var COARSE=!!(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches);
var HOVER=!!(window.matchMedia&&window.matchMedia('(hover: hover)').matches);

/* ---------- shaders ---------- */
var PRE='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

var GLAZEFN=[
'uniform mediump vec4 uG;',            /* pour, edge height, pot height, glazed */
'uniform mediump float uSeed;',
'float gBead;float gGlint;',
'float wrapA(float a){return atan(sin(a),cos(a));}',
'float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}',
'float edgeY(float th){float s=uSeed;return uG.y+.040*sin(2.*th+s)+.022*sin(5.*th+s*2.3)+.008*sin(9.*th+s*3.7);}',
/* a run of glaze: flaring neck, ending in a fat bead above the base */
'float drip(float th,float y,float r,float ang,float frac,float w){',
' float x=wrapA(th-ang)*r;float e=edgeY(ang);float rb=w*1.85;',
' float low=uG.y*.38+rb;',
' float cy=e-max(e-low,.05)*frac;',
' float k=clamp((e-y)/(e-cy),0.,1.);',
' float wn=w*(.68+.9*(1.-k)*(1.-k)*(1.-k));',
' float neck=length(vec2(x,y-clamp(y,cy,e)))-wn;',
' vec2 b=vec2(x,(y-cy)*(y>cy?.7:1.));',
' float q=length(b)/rb;',
' gBead=max(gBead,max(1.-q*q,0.));',
' vec2 gp=vec2(x-rb*.3,y-cy-rb*.22)/(rb*.24);',
' gGlint=max(gGlint,exp(-dot(gp,gp)));',
' return smin(neck,(q-1.)*rb,.028);}',
'float cover(float th,float y,float r){',
' float s=uSeed;gBead=0.;gGlint=0.;',
' float d=edgeY(th)-y;',
' float cnt=2.+floor(fract(s*1.618)*2.999);',
' for(int i=0;i<4;i++){float f=float(i);',
'  if(f<cnt){',
'   float h1=fract(s*2.137+f*.618),h2=fract(s*3.371+f*.414);',
'   float at=f<.5?-.55:(f<1.5?.5:(f<2.5?2.35:-2.45));',
'   d=smin(d,drip(th,y,r,s*1.7+1.35+at+(h1-.5)*.7,.35+.65*h2,.019+.012*fract(h1*5.3)),.04);',
'  }}',
' float front=mix(uG.z+.26,-.36,uG.x)+.11*sin(3.*th+uSeed)+.065*sin(7.*th+1.3);',
' float shown=1.-smoothstep(-.02,.02,front-y);gBead*=shown;gGlint*=shown;',
' return max(d,front-y);}',
'float rollH(float sd){float q=sd+.045;return (1.-smoothstep(-.045,.008,sd))*(.008+.012*exp(-q*q/.0022));}',
'float surfH(float th,float y,float r){float s=cover(th,y,r);return rollH(s)+gBead*.024;}'
].join('\n');

var POTVS=[
'attribute vec4 aV;',
'uniform vec4 uP[32];uniform vec4 uQ[32];',
'uniform mat4 uVP;uniform mat4 uM;uniform vec4 uDef;uniform float uScale;',
'varying vec3 vW;varying vec3 vRel;varying vec3 vN;varying vec3 vT;varying vec3 vC;varying vec4 vA;varying vec4 vB;',
GLAZEFN,
'void main(){',
' int i=int(aV.x+.5);vec4 P=uP[i];vec4 Q=uQ[i];',
' float r=P.x,y=P.y,nr=P.z,ny=P.w,c=aV.y,s=aV.z,th=aV.w;',
' float h=clamp(y/uG.z,0.,1.);',
' float ph=y*52.+th+1.6*sin(y*7.);',
' float disp=Q.z*.0062*sin(ph)*(1.-.35*uG.w);',
' if(uG.w>.5&&Q.y<.3)disp+=surfH(th,y,r);',
' float k=step(.001,r);',
' float rr=(r*(1.+uDef.y*h*cos(2.*th+.8))+nr*disp)*k;',
' vec3 p=vec3(rr*c,y+ny*disp+uDef.x*h*h*h*cos(th-.6),rr*s);',
' float w=h*h+.35*sin(h*5.)*h;',
' p.x+=uDef.z*w;p.z+=uDef.w*w;',
' vec4 wp=uM*vec4(p,1.);vW=wp.xyz;',
' vRel=(uM*vec4(p,0.)).xyz/uScale;',
' vN=(uM*vec4(nr*c,ny,nr*s,0.)).xyz/uScale;',
' vT=(uM*vec4(-ny*c,nr,-ny*s,0.)).xyz/uScale;',
' vC=(uM*vec4(-s,0.,c,0.)).xyz/uScale;',
' vA=vec4(th,y,Q.x,Q.y);vB=vec4(Q.z,Q.w,max(r,.08),0.);',
' gl_Position=uVP*wp;}'
].join('\n');

var TILEVS=[
'attribute vec3 aP;attribute vec3 aN;',
'uniform mat4 uVP;uniform mat4 uM;',
'varying vec3 vW;varying vec3 vRel;varying vec3 vN;varying vec3 vT;varying vec3 vC;varying vec4 vA;varying vec4 vB;',
GLAZEFN,
'void main(){',
' vec3 p=aP;float th=p.x/.8;',
' p.z+=surfH(th,p.y,.8)*1.2;',
' vec4 wp=uM*vec4(p,1.);vW=wp.xyz;vRel=(uM*vec4(p,0.)).xyz;',
' vN=(uM*vec4(aN,0.)).xyz;vT=(uM*vec4(0.,1.,0.,0.)).xyz;vC=(uM*vec4(1.,0.,0.,0.)).xyz;',
' float ed=max(abs(p.x)/.36,abs(p.y-.65)/.65);',
' vA=vec4(th,p.y,uG.z-p.y,0.);vB=vec4(.85,smoothstep(.74,1.,ed)*.6,.8,0.);',
' gl_Position=uVP*wp;}'
].join('\n');

var ENVFN=[
'vec3 env(vec3 p,vec3 d,float rough){',
' vec3 dd=d+vec3(.00013,.00017,.00011);',
' vec3 t=(mix(vec3(-3.2,-2.6,-5.),vec3(5.,5.2,7.),step(0.,dd))-p)/dd;',
' float tm=min(t.x,min(t.y,t.z));vec3 q=p+dd*tm;vec3 col;',
' float w=.028+rough*rough*2.3+rough*.32;',
' if(t.x<=tm+.0001){',
'  if(dd.x<0.){',
'   col=vec3(.12,.135,.115);',
'   float m=smoothstep(-1.5-w,-1.5+w,q.z)*(1.-smoothstep(1.95-w,1.95+w,q.z))*smoothstep(-.55-w,-.55+w,q.y)*(1.-smoothstep(3.9-w,3.9+w,q.y));',
'   float pz=(q.z+1.5)/3.45*3.,py=(q.y+.55)/4.45*4.;',
'   float bz=abs(fract(pz+.5)-.5)*1.15,by=abs(fract(py+.5)-.5)*1.11;',
'   float bar=max(1.-smoothstep(.06-w*.5,.06+w*.5,bz),1.-smoothstep(.05-w*.5,.05+w*.5,by));',
'   bar*=clamp(.13/w,0.,1.);',
'   vec3 sky=mix(vec3(2.5,2.8,2.25),vec3(6.4,7.,7.7),smoothstep(-.1,2.4,q.y+.25*sin(q.z*2.7)));',
'   col=mix(col,sky*(1.-.9*bar),m);',
'  }else col=vec3(.13,.12,.10);',
' }else if(t.y<=tm+.0001){col=dd.y>0.?vec3(.34,.33,.30):vec3(.055,.040,.027);}',
' else if(dd.z<0.){',
'  col=vec3(.88,1.,.90)*mix(.23,.075,smoothstep(-3.,4.,q.x))*(.75+.25*smoothstep(-2.,3.,q.y));',
'  float sh=smoothstep(.9,1.,q.y)*(1.-smoothstep(1.08,1.2,q.y));col=mix(col,vec3(.09,.05,.025),sh*.8);',
' }else col=vec3(.15,.135,.11)*(1.+.5*smoothstep(0.,4.,q.y));',
' return mix(col,vec3(.34,.36,.33),rough*rough*.6);}'
].join('\n');

var OUTFN=[
'uniform vec2 uRes;uniform float uVig;',
'vec3 finish(vec3 c){',
' c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);',
' c=pow(clamp(c,0.,1.),vec3(.4545));',
' vec2 uv=gl_FragCoord.xy/uRes;',
' c*=1.-uVig*.32*smoothstep(.32,.82,length(uv-vec2(.45,.54)));',
' c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43.758)-.5)/150.;',
' return c;}',
'vec3 glowC(float h){',
' vec3 g=mix(vec3(0.),vec3(.10,.004,0.),smoothstep(.02,.25,h));',
' g=mix(g,vec3(.55,.032,0.),smoothstep(.25,.5,h));',
' g=mix(g,vec3(1.7,.24,.006),smoothstep(.5,.75,h));',
' g=mix(g,vec3(3.4,.92,.07),smoothstep(.75,1.,h));',
' return g;}'
].join('\n');

var POTFS=PRE+[
'varying vec3 vW;varying vec3 vRel;varying vec3 vN;varying vec3 vT;varying vec3 vC;varying vec4 vA;varying vec4 vB;',
'uniform vec3 uCam;uniform vec3 uL;uniform float uLight;uniform vec4 uMat;',
'uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform vec3 uRawC;',
'uniform vec2 uGlz;uniform float uRawWet;uniform vec2 uSel;uniform float uRimR;uniform float uEnvYaw;uniform float uTile;',
'uniform vec3 uClD;uniform vec3 uClW;uniform vec3 uClB;uniform float uSpD;',
'uniform sampler2D uNoise;',
GLAZEFN,ENVFN,OUTFN,
'float speck(vec2 q){vec2 id=floor(q),f=fract(q)-.5;id.x=mod(id.x,64.);',
' float h=fract(sin(dot(id,vec2(12.9898,78.233)))*437.585);',
' if(h>=uSpD)return 0.;',
' float k=h/uSpD;vec2 off=vec2(fract(k*13.17),fract(k*57.31))-.5;float s=fract(k*7.73);float sz=.06+.16*s*s;',
' return 1.-smoothstep(sz*.5,sz,length(f-off*.45));}',
'void main(){',
' float th=vA.x,y=vA.y,arc=vA.z,reg=vA.w,H=uG.z,ridge=vB.x,curv=vB.y,rad=vB.z;',
' vec3 N=normalize(vN),T=normalize(vT),C=normalize(vC),V=normalize(uCam-vW);',
' vec3 Nb=N;',
' float u=th*.1591549;',
' vec4 n1=texture2D(uNoise,vec2(u*3.,y*.85));',
' vec4 n2=texture2D(uNoise,vec2(u*5.,y*1.7+.37));',
' vec4 n3=texture2D(uNoise,vec2(u+.13,y*3.1));',
' float sp=speck(vec2(u*64.,y*11.));',
' float type=uGlz.x;',
' float sd=1.,gm=0.,bead=0.,glint=0.;',
' if(uG.w>.5){if(reg<.3){sd=cover(th,y,rad);bead=gBead;glint=gGlint;}else sd=(.13-uG.x)*3.;gm=1.-smoothstep(-.006,.006,sd);}',
' float fired=uMat.y,wet=uMat.x;',
' float ph=y*52.+th+1.6*sin(y*7.);float g=sin(ph);',
' float amp=ridge*.0064*(1.-gm*.3);',
' float ph2=y*168.+th*2.+n1.g*7.;',
' float slope=amp*cos(ph)*(52.+11.2*cos(y*7.))+(1.-gm)*ridge*.08*cos(ph2)*(.4+n2.r);',
' vec3 Pr=T*slope*T.y+C*amp*cos(ph)/rad;',
' vec3 Pn=vec3(0.);',
' if(gm>0.&&reg<.3&&sd>-.15){',
'  float e=.008,h0=rollH(sd)+bead*.024,hy=surfH(th,y+e,rad),hx=surfH(th+e/rad,y,rad);',
'  Pn=T*((hy-h0)/e*T.y)+C*((hx-h0)/e);}',
' N=normalize(Nb-Pr*(1.-(type>3.5?.5*gm:0.))-Pn);',
/* glaze settles level over the throwing lines, so reflections bend smoothly */
' vec3 Nr=normalize(Nb-Pr*.16-Pn*.85);',
/* clay */
' vec3 rawClay=mix(uClD,uClW,wet)*(.74+.52*n3.a)*(.88+.24*n2.g);',
' vec3 body=uClB*(.84+.32*n1.g);',
' body=mix(body,vec3(.07,.04,.022),sp*.85);',
' if(uG.w>.5)body=mix(body,vec3(.37,.14,.045),(1.-smoothstep(0.,.1,sd))*.75);',
' vec3 alb=mix(rawClay,body,fired);',
' float rough=mix(mix(.82,.34,wet),.66,fired);',
' float F0=mix(mix(.025,.035,wet),.03,fired);',
' float NV=clamp(dot(N,V),0.,1.);',
/* glaze thickness */
' float Tg=1.;',
' Tg*=mix(.16,1.,smoothstep(.015,.22,arc));',
' float rk=clamp(ridge,0.,1.);',
' float crest=smoothstep(.25,1.,g),groove=smoothstep(.3,1.,-g);',
' if(type<.5)crest=1.2*smoothstep(.5,1.,g);',
' float rs=type<.5?1.:(type<1.5?.65:(type<2.5?.55:(type<3.5?.35:0.)));',
' Tg*=1.-rk*rs*(.56*crest-.5*groove);',
' Tg*=1.-curv*(type>3.5?.3:1.);',
' Tg*=mix(1.24,.84,clamp((y-uG.y)/max(H-uG.y,.1),0.,1.));',
' if(reg<.3)Tg+=1.3*smoothstep(-.2,-.038,sd);',
' else Tg+=(1.-smoothstep(.18,.6,y/H))*smoothstep(.5,1.,reg)*.9;',
' float hole=0.,halo=0.,riv=0.;',
' float sag=(n1.g-.5)*.05;',
' vec4 r1=texture2D(uNoise,vec2(u*3.+sag,y*.14+uSeed*.21));',
' vec4 r2=texture2D(uNoise,vec2(u*2.,y*.2+.5));',
' if(type<.5){Tg*=1.18;}',
' else if(type<1.5){Tg*=.92+.16*n1.g;}',
' else if(type<2.5){Tg*=(.86+.28*n1.g)*(.87+.26*r1.r);}',
' else if(type<3.5){',
'  Tg*=.92+.16*n1.g;',
'  vec2 q=vec2(u*86.,y*16.);vec2 id=floor(q),f=fract(q)-.5;',
'  float hs=fract(sin(dot(id,vec2(12.9898,78.233)))*437.585);',
'  vec2 off=vec2(fract(hs*13.17),fract(hs*57.31))-.5;float d=length(f-off*.55);',
'  if(fract(hs*91.7)<.12){float sz=.07+.13*fract(hs*7.3);hole=1.-smoothstep(sz*.6,sz,d);halo=1.-smoothstep(sz,sz*2.2,d);}',
' }else{',
/* rivulets: pairs run down from the rim, join, and gather darker */
'  float dn=clamp((H-y)/max(H-uG.y,.1),0.,1.);',
'  float f=u*26.+.17*sin(dn*5.+th*5.+uSeed)+.09*sin(dn*13.+th*11.);',
'  float cid=mod(floor(f),26.),x=fract(f)-.5;',
'  float h1=fract(cid*.618+uSeed*.37),h2=fract(cid*.4142+uSeed*.71);',
'  float m=smoothstep(.12+.45*h1,.5+.45*h1,dn);',
'  float wd=.065+.05*m+.07*dn*dn+.04*h2;',
'  riv=(1.-smoothstep(wd*.3,wd+.09,abs(abs(x)-.25*(1.-m))))*(.4+.6*h2)*smoothstep(0.,.14,dn);',
'  Tg*=mix(.55,1.02,smoothstep(0.,.9,dn))+.72*riv+.45*smoothstep(.6,1.,dn);',
' }',
' float te=Tg*(1.+.34*(1.-NV)*(1.-NV));',
' vec3 gc=mix(uC0,uC1,smoothstep(.2,.58,te));',
' gc=mix(gc,uC2,smoothstep(.58,1.12,te));',
' gc=mix(gc,uC3,smoothstep(1.2,2.15,te));',
' float gr=uGlz.y;',
' if(type<.5){}',
' else if(type<1.5){gc=mix(gc,vec3(.035,.032,.02),sp*.45);}',
' else if(type<2.5){}',
' else if(type<3.5){',
'  float bl=texture2D(uNoise,vec2(u+uSeed*.13,y*.3+.61)).g;',
'  gc=mix(gc,vec3(.40,.155,.055),smoothstep(.46,.92,bl)*.8*(1.-smoothstep(1.6,2.4,te)));',
'  gc=mix(gc,vec3(.42,.17,.05),halo*.5);gc=mix(gc,vec3(.08,.042,.022),hole);gr+=.05*n2.g;',
' }else{',
'  gc=mix(gc,vec3(.11,.088,.064),smoothstep(.34,.72,r2.g)*.8*(1.-riv)*(1.-smoothstep(1.3,2.,te)));',
' }',
' if(gm>0.){',
'  vec3 gAlb;float gRough,gF;',
'  if(fired<.5){',
'   float front=y-(mix(H+.26,-.36,uG.x)+.11*sin(3.*th+uSeed)+.065*sin(7.*th+1.3));',
'   float ww=max(uRawWet,uG.x<.99?1.-smoothstep(0.,.35,front):0.);',
'   gAlb=uRawC*(.88+.24*n2.g)*(1.-.22*ww);',
'   gAlb=mix(rawClay,gAlb,clamp(.25+Tg*.9,0.,1.));',
'   gRough=mix(.88,.13,ww);gF=mix(.02,.042,ww);',
'  }else{gAlb=gc;gRough=gr+.07*(1.-smoothstep(.2,.7,Tg));gF=.045;',
'   if(type>2.5&&type<3.5){vec3 op=(T*(n1.a-.5)+C*(n1.r-.5))*.07-T*hole*.3;N=normalize(N+op);Nr=normalize(Nr+op*.6);}',
'  }',
'  alb=mix(alb,gAlb,gm);rough=mix(rough,gRough,gm);F0=mix(F0,gF,gm);',
' }',
/* light */
' float ndl=dot(N,uL);',
' float dif=pow(clamp((ndl+.22)/1.22,0.,1.),1.5);',
' float ao=1.,sh=1.;',
' if(uTile<.5){',
'  if(reg>.3){',
'   float k=smoothstep(.3,.8,reg);',
'   float dp=clamp((H-y)/max(H-.17,.3),0.,1.);',
'   ao=mix(1.,mix(.7,.1,smoothstep(0.,.85,dp)),k);',
'   float a=max(dot(uL.xz,uL.xz),.001),b=2.*dot(vRel.xz,uL.xz),c=dot(vRel.xz,vRel.xz)-uRimR*uRimR;',
'   float tt=(-b+sqrt(max(b*b-4.*a*c,0.)))/(2.*a);',
'   sh=mix(1.,smoothstep(-.12,.14,vRel.y+tt*uL.y-H),k);',
'  }else ao=mix(.42,1.,smoothstep(0.,.26,y));',
' }',
' if(uG.w>.5&&sd>0.)ao*=mix(.68,1.,smoothstep(0.,.075,sd));',
' vec3 amb=mix(vec3(.075,.062,.048),vec3(.34,.36,.35),N.y*.5+.5)+vec3(.06,.085,.066)*max(-N.z,0.)+vec3(.11,.092,.072)*max(N.x,0.);',
' vec3 col=alb*(vec3(2.25,2.15,1.98)*dif*sh+amb*ao)*uLight;',
' vec3 Nf=normalize(mix(N,Nr,gm));',
' float NVr=clamp(dot(Nf,V),0.,1.);',
' vec3 R=reflect(-V,Nf);',
' float cy=cos(uEnvYaw),sy=sin(uEnvYaw);R=vec3(R.x*cy+R.z*sy,R.y,-R.x*sy+R.z*cy);',
' float fr=F0+(1.-F0)*pow(1.-max(NVr,.1),5.)*(1.-rough*.8);',
' vec3 spec=env(vRel,R,rough)*fr*(1.-rough*.4);',
' float wetR=wet*(1.-fired)*(1.-gm);',
/* wet clay: one soft streak, smeared round the pot by the spin */
' if(wetR>.01){',
'  float w1=sin(y*10.+1.1*sin(th*2.+uSeed)+.5*sin(th*3.-y*3.));',
'  vec3 Nw=normalize(Nb-Pr*.3+T*.03*w1);',
'  vec3 Rw=reflect(-V,Nw);',
'  float rip=.15*sin(ph+.9)*min(ridge*1.4,1.)+.07*w1;',
'  vec3 s=vec3(0.);',
COARSE?'  for(int i=0;i<3;i++){float f=float(i)-1.;float a=rip+f*.2,ca=cos(a),sa=sin(a);':'  for(int i=0;i<5;i++){float f=float(i)-2.;float a=rip+f*.12,ca=cos(a),sa=sin(a);',
COARSE?'   s+=env(vRel,vec3(Rw.x*ca+Rw.z*sa,Rw.y,-Rw.x*sa+Rw.z*ca),.24)*(2.-abs(f));}':'   s+=env(vRel,vec3(Rw.x*ca+Rw.z*sa,Rw.y,-Rw.x*sa+Rw.z*ca),.2)*(3.-abs(f));}',
COARSE?'  s/=4.;':'  s/=9.;',
'  float water=smoothstep(-.6,1.,w1*.5-g*.45*min(ridge*1.5,1.)+.35*sin(y*4.3+sin(th+uSeed)));',
'  float fw=(.03+.9*pow(1.-max(dot(Nw,V),.2),5.))*(.45+1.15*water);',
'  spec=mix(spec,s*fw,wetR);',
' }',
' col=col*(1.-fr*(1.-wetR))+spec*mix(ao*ao,1.,.12)*mix(1.,sh,.4)*mix(.25,1.,smoothstep(-.8,.05,Nb.y))*uLight;',
' if(gm>0.&&bead>0.)col+=vec3(.95,1.,1.05)*glint*gm*smoothstep(-.4,.5,dot(Nb,uL))*mix(.5,1.,fired)*uLight*(1.-uTile*.4);',
/* heat */
' float heat=uMat.z;',
' if(heat>.001){',
'  float ex=1.+uMat.w*clamp(1.35-(gm>0.?Tg:1.),-.3,1.2)*.85;',
'  float hl=pow(heat,ex)*(.93+.14*n1.r);',
'  vec3 em=glowC(clamp(hl,0.,1.))*(.48+.52*NV)*(.8+.4*n2.g)*(1.+.1*g*ridge);',
'  if(reg>.5)em*=1.1+.2*(1.-y/H);',
'  col+=em;}',
' if(uSel.y>0.&&reg<.3)col+=vec3(.6,.62,.55)*uSel.y*(1.-smoothstep(.007,.017,abs(y-uSel.x)));',
' if(uTile>.5){',
'  vec2 hp=vec2(th*.8,y-(H-.13));float d=length(hp);',
'  if(d<.062){col=vec3(.006,.005,.004);}',
'  vec2 np=(hp-vec2(0.,.006))/.043;float nd=dot(np,np);',
'  if(nd<1.){vec3 nn=vec3(np,sqrt(1.-nd));col=vec3(.05,.045,.04)*(.4+2.*max(dot(nn,uL),0.))+vec3(1.6)*pow(max(dot(nn,normalize(uL+vec3(0.,0.,1.))),0.),30.);}',
' }',
' gl_FragColor=vec4(finish(col),1.);}'
].join('\n');

var OBJVS=[
'attribute vec3 aP;attribute vec3 aN;uniform mat4 uVP;uniform mat4 uM;',
'varying vec3 vW;varying vec3 vN;varying vec3 vO;',
'void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=(uM*vec4(aN,0.)).xyz;vO=aP;gl_Position=uVP*w;}'
].join('\n');

var OBJFS=PRE+[
'varying vec3 vW;varying vec3 vN;varying vec3 vO;',
'uniform vec3 uCam;uniform vec3 uL;uniform float uLight;uniform float uHeat;uniform float uMode;uniform float uPH;uniform float uShad;uniform vec3 uTint;',
'uniform sampler2D uNoise;uniform sampler2D uProf;',
ENVFN,OUTFN,
'float prof(float u){return texture2D(uProf,vec2(clamp(u,0.,1.)*.984+.008,.5)).r*1.6;}',
'float potShadow(vec3 p){float s=1.;',
COARSE?' for(int i=1;i<=9;i++){float t=float(i*i)*.052;vec3 q=p+uL*t;float u=q.y/uPH;':' for(int i=1;i<=15;i++){float t=float(i*i)*.019;vec3 q=p+uL*t;float u=q.y/uPH;',
'  if(u<1.02&&u>-.03){float d=length(q.xz)-prof(u);s=min(s,smoothstep(-.04-t*.08,.05+t*.24,d));}}',
' return s;}',
'void main(){',
' vec3 p=vW,N=normalize(vN),V=normalize(uCam-vW);float rc=length(p.xz);',
' vec3 alb=vec3(.1);float F0=.04,rough=.4,ao=1.,sh=1.;',
' if(uMode<.5){',
'  vec4 a=texture2D(uNoise,vO.xz*.11+.31);',
'  vec4 rg=texture2D(uNoise,vec2(rc*.55+a.g*.03,.27));',
'  float foot=prof(0.);',
'  float an=atan(vO.z,vO.x+.0001);',
'  if(N.y>.8&&rc>.02){float sl=sin(rc*70.+rg.r*5.)*.04;N=normalize(N+vec3(p.x/rc,0.,p.z/rc)*sl);}',
'  alb=vec3(.13,.132,.125)*(.9+.2*rg.r);F0=.2;rough=.44;',
'  float slip=(1.-smoothstep(foot,foot+.55,rc))*.85*uShad+smoothstep(.3,.9,rg.g)*.42;',
'  slip=clamp(slip*(.84+.16*sin(an*2.+rc*5.)),0.,1.)*(1.-smoothstep(1.25,1.52,rc));',
'  alb=mix(alb,vec3(.10,.09,.077),slip);F0=mix(F0,.04,slip);rough=mix(rough,.2,slip);',
'  if(uShad>.5){ao=mix(.3,1.,smoothstep(foot*.97,foot+.42,rc));sh=potShadow(p);}',
' }else if(uMode<1.5){',
'  alb=vec3(.036,.052,.045);rough=.27;F0=.045;',
'  if(p.y<-.45){',
'   vec4 a=texture2D(uNoise,p.xz*.09+.2);',
'   float water=1.-smoothstep(1.5,2.35,rc+(a.g-.5)*.6);',
'   alb=mix(alb,vec3(.078,.079,.068),water*.7);rough=mix(rough,.12,water);',
'  }',
'  if(p.y>-.4){float drop=0.;',
'   for(int i=0;i<9;i++){float f=float(i);float an=f*2.39996+.55;float s=fract(f*.4142+.2);',
'    vec2 c=vec2(cos(an),sin(an))*(2.68+.09*fract(f*.618));float sz=.018+.036*s*s;',
'    drop=max(drop,1.-smoothstep(sz*.65,sz*1.2,length(p.xz-c)));}',
'   alb=mix(alb,vec3(.105,.095,.078),drop*.85);rough=mix(rough,.16,drop);',
'  }',
'  if(p.y<-.4&&rc<2.5){ao=mix(.28,1.,smoothstep(1.5,2.25,rc));',
'   vec3 q=p+uL*(-p.y/uL.y);sh=mix(.3,1.,smoothstep(1.4,1.85,length(q.xz)));}',
'  if(uShad>.5)sh*=mix(.45,1.,potShadow(p));',
' }else if(uMode<2.5){',
'  float z=vO.z+vO.y*1.1;',
'  vec4 a=texture2D(uNoise,vec2(vO.x*.055,z*.34)),b=texture2D(uNoise,vec2(vO.x*.16+.4,z*2.6)),c=texture2D(uNoise,vec2(vO.x*.5,z*5.));',
'  float ring=.5+.5*sin(z*23.+a.g*17.+a.r*5.);',
'  alb=mix(vec3(.115,.058,.025),vec3(.31,.175,.082),clamp(.25+.5*ring*ring+.6*(b.r-.5),0.,1.));',
'  alb*=1.-.45*smoothstep(.62,.8,c.b);rough=.42+.2*b.g;F0=.035;',
'  N=normalize(N+vec3(0.,0.,(b.a-.5)*.12));',
'  if(uShad>.5){float foot=prof(0.);ao=mix(.28,1.,smoothstep(foot*.96,foot+.36,rc));if(p.y>-.01)sh=potShadow(p);}',
' }else{alb=uTint;rough=.1;F0=.05;}',
' float dif=pow(clamp((dot(N,uL)+.15)/1.15,0.,1.),1.4);',
' vec3 amb=mix(vec3(.07,.058,.045),vec3(.33,.35,.34),N.y*.5+.5)+vec3(.09,.075,.06)*max(N.x,0.);',
' vec3 col=alb*(vec3(2.1,2.02,1.86)*dif*sh+amb*ao)*uLight;',
' float NV=clamp(dot(N,V),0.,1.);float fr=F0+(1.-F0)*pow(1.-NV,5.)*(1.-rough*.85);',
' col=col*(1.-fr)+env(p,reflect(-V,N),rough)*fr*(1.-rough*.4)*ao*mix(.55,1.,sh)*uLight;',
' if(uHeat>.001){vec3 tp=vec3(0.,uPH*.5,0.)-p;float d2=dot(tp,tp);',
'  float f=max(dot(N,tp*inversesqrt(d2+.001))*.75+.25,0.);',
'  col+=glowC(uHeat)*(alb*2.2+.035)*f/(.35+d2*.55);}',
' gl_FragColor=vec4(finish(col),1.);}'
].join('\n');

var QUADVS='attribute vec2 aV;varying vec2 vU;void main(){vU=aV*.5+.5;gl_Position=vec4(aV,0.,1.);}';

var ROOMFS=PRE+[
'varying vec2 vU;',
'uniform vec3 uEye;uniform vec3 uF;uniform vec3 uRt;uniform vec3 uUp;uniform float uShift;uniform float uHW;uniform float uScene;uniform float uShelfY;uniform float uSpan;',
'uniform vec4 uSlot[8];uniform sampler2D uNoise;',
OUTFN,
'void main(){',
' vec2 n=vU*2.-1.;vec3 d=uF+uRt*n.x+uUp*(n.y-uShift);',
' float t=(-5.3-uEye.z)/d.z;vec3 q=uEye+d*t;vec3 col;',
' float tf=(d.y<0.&&uScene<.5)?(-3.6-uEye.y)/d.y:1e5;',
' if(tf<t){vec3 f=uEye+d*tf;vec4 a=texture2D(uNoise,f.xz*.13);',
'  col=vec3(.075,.052,.033)*(.6+.8*a.r)*mix(1.2,.35,smoothstep(-4.,4.,f.x));}',
' else{',
'  float hw=uHW,lx=q.x/hw;',
'  vec4 a=texture2D(uNoise,q.xy*.11),b=texture2D(uNoise,q.xy*.47+.3);',
'  vec3 wall=vec3(.158,.195,.168)*(.86+.28*a.g)*(.93+.14*b.r)*(.97+.06*b.b);',
'  float E=mix(1.75,.36,smoothstep(-1.05,.95,lx+(a.r-.5)*.22));',
'  E*=mix(.58,1.08,smoothstep(-2.6,2.6,q.y));',
'  float s=lx+(q.y-1.)*.16;',
'  float patch_=smoothstep(-1.05,-.7,s)*(1.-smoothstep(-.3,.12,s));',
'  patch_*=mix(1.,smoothstep(-2.4,-.9,q.y),uScene);',
'  float bars=(1.-.3*exp(-pow((s+.52)*15.,2.)))*(1.-.24*exp(-pow((q.y-lx*.5-1.7)*4.,2.)));',
'  E+=patch_*.62*bars;',
'  E*=1.-uScene*.5*(1.-smoothstep(-5.,-1.,q.y));',
'  vec3 tint=mix(vec3(.96,1.,1.04),vec3(1.12,1.02,.9),patch_);',
'  if(uScene<.5){',
'   float below=uShelfY-.12-q.y;',
'   if(below>0.)E*=1.-.52*(1.-smoothstep(0.,.85,below))*(1.-smoothstep(uSpan-.2,uSpan+.5,abs(q.x-.15)));',
'   for(int i=0;i<8;i++){vec4 k=uSlot[i];if(k.y>0.){',
'    vec2 e=vec2((q.x-k.x-k.y*.9)/(k.y*1.25),(q.y-uShelfY-k.z*.42)/(k.z*.72));',
'    E*=1.-.32*(1.-smoothstep(.55,1.35,length(e)));}}',
'  }',
'  col=wall*E*tint;',
'  float edge=uScene<.5?-.93:-.5;',
'  float wx=lx-edge;',
'  if(wx<.13&&(uScene<.5||q.y>-1.1)){',
'   if(wx<0.){',
'    float px=-wx*hw;float gx=abs(fract(px/.95+.5)-.5)*.95,gy=abs(fract((q.y+.3)/1.25+.5)-.5)*1.25;',
'    vec4 o=texture2D(uNoise,q.xy*.19+.6);',
'    vec3 out_=mix(vec3(.55,.72,.42),vec3(2.3,2.5,2.65),smoothstep(-.6,2.3,q.y+(o.r-.5)*4.));',
'    out_*=.75+.5*o.a;',
'    float bar=max(1.-smoothstep(.03,.085,gx),1.-smoothstep(.03,.085,gy));',
'    bar=max(bar,1.-smoothstep(.08,.16,px));',
'    vec3 win=mix(out_,vec3(.16,.15,.13),bar);',
'    float sill=smoothstep(-1.05,-.85,q.y);col=mix(col*.9,win,sill);',
'    col=mix(col,vec3(.55,.52,.45),(1.-smoothstep(.07,.13,abs(q.y+.98)))*.8);',
'   }else col=mix(vec3(.52,.51,.44),col,smoothstep(.04,.13,wx));',
'  }',
' }',
' gl_FragColor=vec4(finish(col),1.);}'
].join('\n');

var BLURFS=PRE+[
'varying vec2 vU;uniform sampler2D uT;uniform vec2 uR;',
'void main(){vec3 s=vec3(0.);float ws=0.;',
' for(int i=0;i<48;i++){float f=float(i);float r=sqrt((f+.5)/48.);float a=f*2.39996;',
'  vec3 c=texture2D(uT,vU+vec2(cos(a),sin(a))*r*uR).rgb;float l=dot(c,vec3(.3,.6,.1));float w=1.+l*l*l*l*2.5;s+=c*w;ws+=w;}',
' gl_FragColor=vec4(s/ws,1.);}'
].join('\n');

var COMPFS=PRE+[
'varying vec2 vU;uniform sampler2D uA;uniform sampler2D uB;uniform float uMix;uniform float uDim;uniform vec4 uGlow;uniform vec2 uRes;',
'void main(){vec3 c=mix(texture2D(uA,vU).rgb,texture2D(uB,vU).rgb,uMix)*uDim;',
' vec2 d=(gl_FragCoord.xy-uGlow.xy)/uGlow.w;c+=vec3(.42,.15,.035)*uGlow.z*exp(-dot(d,d)*7.);',
' c*=1.-.32*smoothstep(.32,.82,length(vU-vec2(.45,.54)));',
' c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43.758)-.5)/60.;',
' gl_FragColor=vec4(c,1.);}'
].join('\n');

var FADEFS='precision mediump float;uniform float uA;void main(){gl_FragColor=vec4(.045,.05,.043,uA);}';

/* ---------- maths ---------- */
function clamp(x,a,b){return x<a?a:x>b?b:x;}
function sm(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
function lerp(a,b,t){return a+(b-a)*t;}
function mul(a,b){var o=new Float32Array(16),i,j;for(i=0;i<4;i++)for(j=0;j<4;j++)o[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];return o;}
function model(x,y,z,a,s,sy,sz){var c=Math.cos(a),n=Math.sin(a);if(sy===undefined)sy=s;if(sz===undefined)sz=s;
  return new Float32Array([c*s,0,-n*s,0, 0,sy,0,0, n*sz,0,c*sz,0, x,y,z,1]);}
var TAN=Math.tan(14*Math.PI/180);
var LIGHT=(function(){var v=[-.82,.52,.38],l=Math.hypot(v[0],v[1],v[2]);return [v[0]/l,v[1]/l,v[2]/l];})();
var TLIGHT=(function(){var v=[-.6,.5,.62],l=Math.hypot(v[0],v[1],v[2]);return [v[0]/l,v[1]/l,v[2]/l];})();

function makeCam(kind,asp,mr){
  var el=kind?0.185:0.325,ty=kind?0.9:0.8;
  var d=kind?Math.max(7.7,clamp((mr||1.1)*1.15,1.16,1.42)/(TAN*asp)):Math.max(7.9,1.36/(TAN*asp));
  var base=asp<0.8?(kind?-0.25:-0.27):(kind?-0.43:-0.45);
  var eye=[0,ty+d*Math.sin(el),d*Math.cos(el)];
  var f=[0,-Math.sin(el),-Math.cos(el)],r=[1,0,0],u=[0,Math.cos(el),-Math.sin(el)];
  var view=new Float32Array([r[0],u[0],-f[0],0, r[1],u[1],-f[1],0, r[2],u[2],-f[2],0,
    0, -(u[1]*eye[1]+u[2]*eye[2]), f[1]*eye[1]+f[2]*eye[2], 1]);
  var c={eye:eye,f:f,r:r,u:u,asp:asp,shift:0,d:d};
  c.shift=base-project(c,0,0,0)[1];
  if(!kind){
    /* on short screens, keep the wheel head clear of the words below it */
    var low=project(c,0,-.17,1.55)[1],need=-1+(cssW<=600&&cssH>cssW?118:64)/Math.max(cssH,200);
    if(low<need)c.shift+=need-low;
  }
  var n=0.5,fa=60;
  var P=new Float32Array([1/(TAN*asp),0,0,0, 0,1/TAN,0,0, 0,-c.shift,(fa+n)/(n-fa),-1, 0,0,2*fa*n/(n-fa),0]);
  c.vp=mul(P,view);
  return c;
}
function project(c,x,y,z){
  var dx=x-c.eye[0],dy=y-c.eye[1],dz=z-c.eye[2];
  var zf=dx*c.f[0]+dy*c.f[1]+dz*c.f[2],xr=dx*c.r[0],yu=dy*c.u[1]+dz*c.u[2];
  return [xr/zf/(TAN*c.asp), yu/zf/TAN+c.shift];
}
function rayDir(c,nx,ny){
  var a=nx*TAN*c.asp,b=(ny-c.shift)*TAN;
  return [c.f[0]+c.r[0]*a+c.u[0]*b, c.f[1]+c.u[1]*b, c.f[2]+c.u[2]*b];
}

/* ---------- shapes ---------- */
var NS=48,WALL=0.105,M=187;
function catmull(a,u){
  var n=a.length,x=clamp(u,0,1)*(n-1),i=Math.min(n-2,Math.floor(x)),t=x-i;
  var p1=a[i],p2=a[i+1],p0=i>0?a[i-1]:2*p1-p2,p3=i<n-2?a[i+2]:2*p2-p1;
  return p1+0.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)));
}
function makeForm(H,ctrl){var r=new Float32Array(NS);for(var i=0;i<NS;i++)r[i]=catmull(ctrl,i/(NS-1));return {H:H,r:r};}
var FORMS=[
  makeForm(1.68,[.73,.90,.985,.955,.85,.70,.665,.755]),
  makeForm(1.18,[.58,.78,.95,1.06,1.13,1.17]),
  makeForm(2.12,[.64,.83,.88,.80,.60,.38,.33,.45]),
  makeForm(1.74,[.69,.715,.70,.705,.735,.795]),
  makeForm(1.45,[.64,.93,1.08,1.04,.84,.68,.73])
];
var MOUND=makeForm(.72,[1.03,1.02,.96,.86,.74,.66]);
function newRidge(){var a=new Float32Array(NS);for(var i=0;i<NS;i++)a[i]=.56+.2*Math.sin(i*.47+1)+.12*Math.sin(i*1.31);return a;}
function newShape(f){return {H:f.H,r:new Float32Array(f.r),ridge:newRidge()};}
function footY(H){return clamp(H*.22,.3,.42);}

function buildProfile(sh,d){
  var H=sh.H,t=WALL,pr=new Float32Array(M),py=new Float32Array(M),reg=new Float32Array(M),rdg=new Float32Array(M),cur=new Float32Array(M);
  var n=0,i,k,y,R=function(v){return catmull(sh.r,v);};
  function add(r,y,g,ri,c){pr[n]=r;py[n]=y;reg[n]=g;rdg[n]=ri;cur[n]=c;n++;}
  var r0=R(0);
  add(Math.max(.1,r0-.06),0,0,0,0);add(r0-.018,.01,0,0,.35);add(R(.03/H)-.002,.03,0,0,.2);
  var top=H-t*.5;
  for(i=0;i<104;i++){
    y=.055+(i/103)*(top-.055);var u=y/H,e=.055;
    var uc=clamp(u,e,1-e),c=-(R(uc+e)+R(uc-e)-2*R(uc))/(e*e*H*H);
    add(R(u),y,0,catmull(sh.ridge,u)*sm(.04,.14,u)*(1-sm(.92,.98,u)),clamp(c*.11,-.4,.42));
  }
  var rc=R(top/H)-t*.5;
  for(i=0;i<12;i++){var a=(i+1)/12*Math.PI;add(rc+Math.cos(a)*t*.52,top+Math.sin(a)*t*.5,i<2?.15:(i<10?.45:.7),0,.2);}
  var yf=.17,yc=yf+.1;
  function rin(y){return Math.max(.07,R(y/H)-t*(1+.45*clamp(1-y/(.55*H),0,1)));}
  for(i=0;i<56;i++){k=(i+1)/56;y=lerp(top,yc,k);add(rin(y),y,1,catmull(sh.ridge,y/H)*.55*sm(0,.1,k),0);}
  var re=rin(yc),cr=Math.min(.1,re*.6),rr=re-cr;
  for(i=0;i<12;i++){
    k=(i+1)/12;
    if(k<=.5){var b=k*Math.PI;add(rr+Math.cos(b)*cr,yc-Math.sin(b)*.1,1,0,-.2);}
    else{var q=1-(k-.5)*2;add(rr*q,yf-.012*(1-q),1,.5*q*(1-q)*4,0);}
  }
  var cum=new Float32Array(M);
  for(i=1;i<M;i++)cum[i]=cum[i-1]+Math.hypot(pr[i]-pr[i-1],py[i]-py[i-1]);
  var mid=cum[3+104+5];
  var P=d.P,Q=d.Q,mx=0;
  for(i=0;i<M;i++){
    var w=(i>=5&&i<105)?2:1;
    var a0=Math.max(0,i-w),a1=Math.min(M-1,i+w),tr=pr[a1]-pr[a0],ty=py[a1]-py[a0],l=Math.hypot(tr,ty)||1;
    P[i*4]=pr[i];P[i*4+1]=py[i];P[i*4+2]=ty/l;P[i*4+3]=-tr/l;
    Q[i*4]=Math.abs(cum[i]-mid);Q[i*4+1]=reg[i];Q[i*4+2]=rdg[i];Q[i*4+3]=cur[i];
    if(pr[i]>mx)mx=pr[i];
  }
  d.H=H;d.foot=footY(H);d.rimR=rc-t*.5;d.maxR=mx;
  return d;
}
function potData(){return {P:new Float32Array(M*4),Q:new Float32Array(M*4),H:1,foot:.3,rimR:.5,maxR:1,seed:0,glaze:-1,clay:0,fire:2,def:[.036,.017]};}

/* ---------- glazes ---------- */
var GLAZES=[
 {name:'Tenmoku',type:0,hex:'#3a1d0c',rough:.045,raw:[.17,.072,.036],c:[[.21,.064,.013],[.10,.029,.008],[.0095,.0055,.0038],[.0032,.0023,.0021]]},
 {name:'Celadon',type:1,hex:'#9fb5a2',rough:.1,raw:[.31,.27,.22],c:[[.31,.31,.255],[.20,.25,.215],[.115,.175,.16],[.012,.054,.053]]},
 {name:'Copper red',type:2,hex:'#8e1f1a',rough:.06,raw:[.34,.39,.33],c:[[.40,.34,.27],[.21,.048,.033],[.088,.0065,.0075],[.027,.0038,.0048]]},
 {name:'Shino',type:3,hex:'#d8b48a',rough:.31,raw:[.70,.63,.52],c:[[.30,.11,.03],[.43,.245,.115],[.50,.42,.285],[.49,.44,.33]]},
 {name:'Ash green',type:4,hex:'#6b6a2c',rough:.06,raw:[.21,.22,.155],c:[[.17,.096,.033],[.255,.20,.082],[.082,.088,.028],[.010,.027,.012]]},
 {name:'Cobalt blue',type:0,hex:'#24408e',rough:.05,raw:[.30,.32,.36],c:[[.13,.17,.32],[.035,.06,.21],[.012,.02,.095],[.004,.006,.03]]},
 {name:'Matte white',type:1,hex:'#e6e2d8',rough:.4,raw:[.72,.70,.66],c:[[.38,.35,.29],[.54,.52,.46],[.62,.61,.56],[.60,.59,.55]]},
 {name:'Honey amber',type:2,hex:'#a8641c',rough:.05,raw:[.36,.30,.20],c:[[.44,.26,.07],[.30,.13,.025],[.16,.06,.012],[.05,.018,.005]]},
 {name:'Jade',type:1,hex:'#3f7a55',lock:'g-jade',price:140,note:'a deep, glassy green',rough:.07,raw:[.30,.33,.28],c:[[.24,.30,.22],[.10,.20,.13],[.04,.11,.07],[.008,.04,.025]]},
 {name:'Turquoise',type:0,hex:'#2f9e9a',lock:'g-turq',price:160,note:'bright blue-green that breaks pale on edges',rough:.1,raw:[.33,.40,.40],c:[[.18,.34,.33],[.06,.24,.25],[.02,.12,.13],[.006,.04,.045]]},
 {name:'Plum',type:2,hex:'#5e1f45',lock:'g-plum',price:180,note:'a mottled purple-red',rough:.06,raw:[.34,.30,.33],c:[[.30,.16,.20],[.14,.035,.09],[.05,.01,.035],[.012,.004,.012]]},
 {name:'Midnight',type:4,hex:'#1d2850',lock:'g-mid',price:200,note:'dark blue that runs in streaks',rough:.05,raw:[.22,.23,.27],c:[[.10,.11,.16],[.05,.07,.15],[.015,.022,.06],[.004,.006,.016]]}
];
/* clay bodies: raw dry, raw wet, fired colour, speck density; soft = how far a stroke moves the wall, wob = how easily it wobbles */
var CLAYS=[
 {name:'Stoneware',hex:'#8a6a4c',dry:[.25,.225,.195],wet:[.078,.071,.064],body:[.36,.25,.155],spd:.065,soft:1,wob:1,heat:[2,3],note:'Stoneware: steady and all-round, fire it mid or high'},
 {name:'Porcelain',hex:'#e6e2da',dry:[.43,.43,.41],wet:[.16,.16,.155],body:[.66,.64,.60],spd:0,soft:1.3,wob:1.4,heat:[3],note:'Porcelain: smooth and white, moves easily, fire it high'},
 {name:'Terracotta',hex:'#b4532a',dry:[.36,.19,.115],wet:[.13,.058,.035],body:[.44,.15,.06],spd:.03,soft:1.1,wob:1,heat:[1],note:'Terracotta: warm red earthenware, fire it low'},
 {name:'Speckled buff',hex:'#c8a77a',dry:[.34,.30,.23],wet:[.11,.095,.072],body:[.50,.39,.24],spd:.18,soft:.85,wob:.6,heat:[2],note:'Speckled buff: gritty and stiff, holds tall shapes, fire it mid'},
 {name:'Black clay',hex:'#2b2522',dry:[.115,.105,.098],wet:[.038,.035,.033],body:[.07,.058,.05],spd:.04,soft:1,wob:1,heat:[2],note:'Black clay: dark and dramatic, fire it mid'},
 {name:'Red stoneware',hex:'#7a3420',lock:'c-red',price:220,dry:[.30,.17,.12],wet:[.10,.05,.035],body:[.30,.10,.05],spd:.05,soft:1,wob:.9,heat:[2,3],note:'Red stoneware: rich and iron-dark, fire it mid or high'},
 {name:'Paper clay',hex:'#d4d0c6',lock:'c-paper',price:260,dry:[.40,.39,.36],wet:[.15,.145,.14],body:[.58,.56,.52],spd:.01,soft:1.5,wob:.7,heat:[2],note:'Paper clay: light and very soft to throw, fire it mid'}
];
/* kiln heats; a clay fired too low leaves the glaze dry and chalky, too high and the pot warps */
var HEATS=[null,{name:'low',temp:'1000°C',glow:.8},{name:'mid',temp:'1220°C',glow:.92},{name:'high',temp:'1300°C',glow:1}];
function heatWords(c){return joinList(c.heat.map(function(h){return HEATS[h].name;})).replace(' and ',' or ');}

/* ---------- GL setup ---------- */
var R={};
function program(vs,fs,attrs){
  var p=gl.createProgram();
  [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(function(s){
    var h=gl.createShader(s[0]);gl.shaderSource(h,s[1]);gl.compileShader(h);
    if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(h));
    gl.attachShader(p,h);
  });
  attrs.forEach(function(a,i){gl.bindAttribLocation(p,i,a);});
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));
  var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(var i=0;i<n;i++){var nm=gl.getActiveUniform(p,i).name;u[nm.replace('[0]','')]=gl.getUniformLocation(p,nm);}
  return {p:p,u:u};
}
function buffer(data,target){var b=gl.createBuffer();target=target||gl.ARRAY_BUFFER;gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
function mesh(verts,idx){return {v:buffer(new Float32Array(verts)),i:buffer(new Uint16Array(idx),gl.ELEMENT_ARRAY_BUFFER),n:idx.length};}
function grid(idx,rows,cols){for(var i=0;i<rows-1;i++)for(var j=0;j<cols-1;j++){var a=i*cols+j,b=a+cols;idx.push(a,b,a+1,a+1,b,b+1);}}
function lathe(path,seg){
  var v=[],idx=[],i,j,n=path.length;
  for(i=0;i<n;i++){
    var a=path[Math.max(0,i-1)],b=path[Math.min(n-1,i+1)],tr=b[0]-a[0],ty=b[1]-a[1],l=Math.hypot(tr,ty)||1;
    var nr=ty/l,ny=-tr/l;
    for(j=0;j<=seg;j++){var th=j/seg*Math.PI*2,c=Math.cos(th),s=Math.sin(th);v.push(path[i][0]*c,path[i][1],path[i][0]*s,nr*c,ny,nr*s);}
  }
  grid(idx,n,seg+1);return mesh(v,idx);
}
function board(z0,z1,th,len){
  var cs=[[z0,0],[z1-.05,0],[z1-.012,-.012],[z1,-.05],[z1,-th+.03],[z1-.03,-th],[z0,-th]];
  var v=[],idx=[],base=0;
  for(var i=0;i<cs.length-1;i++){
    var a=cs[i],b=cs[i+1],dz=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dz,dy),ny=dz/l,nz=-dy/l;
    v.push(-len,a[1],a[0],0,ny,nz, len,a[1],a[0],0,ny,nz, -len,b[1],b[0],0,ny,nz, len,b[1],b[0],0,ny,nz);
    idx.push(base,base+2,base+1,base+1,base+2,base+3);base+=4;
  }
  return mesh(v,idx);
}
function tileMesh(){
  var v=[],idx=[],NX=30,NY=48,W=.36,Hh=.65,rc=.1;
  function zAt(x,y){
    var qx=Math.abs(x)-(W-rc),qy=Math.abs(y-Hh)-(Hh-rc);
    var sd=Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-rc;
    var k=clamp(-sd/.085,0,1);
    return (.035+.085*(1-(x/W)*(x/W)))*Math.sin(k*Math.PI/2);
  }
  for(var j=0;j<=NY;j++)for(var i=0;i<=NX;i++){
    var a=i/NX*2-1,b=j/NY*2-1;
    a=Math.sign(a)*Math.pow(Math.abs(a),.8);b=Math.sign(b)*Math.pow(Math.abs(b),.85);
    var x=a*W,y=b*Hh,dx=Math.abs(x)-(W-rc),dy=Math.abs(y)-(Hh-rc);
    if(dx>0&&dy>0){var k=Math.max(dx,dy)/Math.hypot(dx,dy);x=Math.sign(x)*(W-rc+dx*k);y=Math.sign(y)*(Hh-rc+dy*k);}
    y+=Hh;
    var e=.008,nx=-(zAt(x+e,y)-zAt(x-e,y))/(2*e),ny=-(zAt(x,y+e)-zAt(x,y-e))/(2*e),l=Math.hypot(nx,ny,1);
    v.push(x,y,zAt(x,y),nx/l,ny/l,1/l);
  }
  grid(idx,NY+1,NX+1);return mesh(v,idx);
}
function noiseTex(){
  var N=256,d=new Uint8Array(N*N*4),T=new Float32Array(4096),s=12345,i;
  for(i=0;i<4096;i++){s=(s*16807)%2147483647;T[i]=s/2147483647;}
  function vn(x,y,p,o){
    var xi=x|0,yi=y|0,xf=x-xi,yf=y-yi;xf=xf*xf*(3-2*xf);yf=yf*yf*(3-2*yf);
    var x0=xi%p,x1=(xi+1)%p,y0=(yi%p)*67+o,y1=((yi+1)%p)*67+o;
    var a=T[(x0+y0)&4095],b=T[(x1+y0)&4095],c=T[(x0+y1)&4095],e=T[(x1+y1)&4095];
    return a+(b-a)*xf+(c-a)*yf+(a-b-c+e)*xf*yf;
  }
  var base=[8,4,48,16];
  for(var y=0;y<N;y++)for(var x=0;x<N;x++)for(var c=0;c<4;c++){
    var p=base[c],v=0,amp=.58,o=c*911+17;
    for(var k=0;k<3;k++){var q=p<<k;v+=amp*vn(x*q/N,y*q/N,q,o+k*353);amp*=k?0.5:0.49;}
    v/=1.0062;
    d[(y*N+x)*4+c]=clamp((v-.5)*1.45+.5,0,1)*255;
  }
  return d;
}
var NOISE=noiseTex();
function texture(unit,w,h,data,wrap,mip){
  var t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}
  else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  return t;
}
function target(w,h,depth){
  var t={w:w,h:h,tex:texture(4,w,h,null,gl.CLAMP_TO_EDGE,false),fb:gl.createFramebuffer()};
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);
  if(depth){t.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,t.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,t.rb);}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return t;
}
function freeTarget(t){if(!t)return;gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb);if(t.rb)gl.deleteRenderbuffer(t.rb);}
function initGL(){
  R={};
  R.pot=program(POTVS,POTFS,['aV']);
  R.tile=program(TILEVS,POTFS,['aP','aN']);
  R.obj=program(OBJVS,OBJFS,['aP','aN']);
  R.room=program(QUADVS,ROOMFS,['aV']);
  R.blur=program(QUADVS,BLURFS,['aV']);
  R.comp=program(QUADVS,COMPFS,['aV']);
  R.fade=program(QUADVS,FADEFS,['aV']);
  R.quad=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
  var v=[],idx=[],S=160,i,j;
  for(i=0;i<32;i++)for(j=0;j<=S;j++){var th=j/S*Math.PI*2;v.push(i,Math.cos(th),Math.sin(th),th);}
  grid(idx,32,S+1);R.grid=mesh(v,idx);
  R.head=lathe([[1.45,-.19],[1.53,-.17],[1.56,-.13],[1.56,-.035],[1.545,-.008],[1.52,0],[1.2,0],[.7,0],[.3,0],[0,0]],128);
  R.axle=lathe([[.62,-.64],[.55,-.58],[.55,-.19],[1.45,-.19]],48);
  R.pan=lathe([[2.5,-1.35],[2.74,-.62],[2.82,-.27],[2.8,-.17],[2.72,-.125],[2.64,-.16],[2.59,-.25],[2.5,-.5],[2.4,-.59],[2.2,-.62],[1.4,-.63],[.4,-.64]],128);
  R.stream=lathe([[.001,0],[.1,.002],[.055,.012],[.036,.04],[.033,.3],[.042,.7],[.05,1]],14);
  R.shelf=board(-1.5,1.42,.26,8);
  R.back=board(-.6,.48,.14,9);
  R.tileM=tileMesh();
  R.noise=texture(0,256,256,NOISE,gl.REPEAT,true);
  R.profData=new Uint8Array(64*4);
  R.prof=texture(1,64,1,R.profData,gl.CLAMP_TO_EDGE,false);
}
function attribs(n){gl.enableVertexAttribArray(0);if(n>1)gl.enableVertexAttribArray(1);else gl.disableVertexAttribArray(1);}
function quad(){attribs(1);gl.bindBuffer(gl.ARRAY_BUFFER,R.quad);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);}
function bindPN(m){attribs(2);gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);}

/* ---------- state ---------- */
var W=0,Hpx=0,cssW=0,cssH=0,scaleQ=1,camW,camS,shelfY=1.2,span=3;
var bg=[null,null],scene_=null,tmp=null,bgCur=0,bgMix=0,slotU=new Float32Array(32);
var state='throw',scene=0,time=0,stateT=0,ang=2.2,spin=4.2,spinV=0;
var shape=newShape(FORMS[0]),cur=potData(),dirty=true;
cur.seed=2.15;
var glaze=-1,pour=0,rawWet=0,wet=1,fired=0,heat=0,cooling=0,light=1;
var wob=0,wobA=1,drag=null,spinDrag=null,settle=0,K=1,pending=new Float32Array(NS),pendingOn=0;
var selU=.45,selA=0,kbd=false;
var drift={on:true,i:0,t:0,from:{H:FORMS[0].H,r:new Float32Array(FORMS[0].r)}};
var rise=null,flight=null,fade=null,formN=0;
var shelfPots=[];
(function(){
  [[3,3,.7,0],[1,1,4.1,1],[2,0,1.2,2],[4,2,3.3,3]].forEach(function(s){
    var d=potData();buildProfile(newShape(FORMS[s[0]]),d);d.glaze=s[1];d.seed=s[2];d.def=[.028,.014];d.clay=s[3];shelfPots.push(d);
  });
})();

/* ---------- drawing ---------- */
function setCommon(u,w,h,vig){gl.uniform2f(u.uRes,w,h);gl.uniform1f(u.uVig,vig);}
function setGlaze(u,id){
  var g=GLAZES[id<0?0:id];
  gl.uniform3fv(u.uC0,g.c[0]);gl.uniform3fv(u.uC1,g.c[1]);gl.uniform3fv(u.uC2,g.c[2]);gl.uniform3fv(u.uC3,g.c[3]);
  gl.uniform3fv(u.uRawC,g.raw);gl.uniform2f(u.uGlz,id<0?0:g.type,g.rough);
}
function setClay(u,id){
  var c=CLAYS[id]||CLAYS[0];
  gl.uniform3fv(u.uClD,c.dry);gl.uniform3fv(u.uClW,c.wet);gl.uniform3fv(u.uClB,c.body);gl.uniform1f(u.uSpD,c.spd);
}
function drawPot(cam,d,m,scale,o){
  var P=R.pot,u=P.u;gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP,false,cam.vp);gl.uniformMatrix4fv(u.uM,false,m);gl.uniform1f(u.uScale,scale);
  gl.uniform4f(u.uDef,d.def[0],d.def[1],o.wx||0,o.wz||0);
  gl.uniform4f(u.uG,o.pour,d.foot,d.H,o.glaze>=0?1:0);gl.uniform1f(u.uSeed,d.seed);
  gl.uniform3fv(u.uCam,cam.eye);gl.uniform3fv(u.uL,LIGHT);gl.uniform1f(u.uLight,o.light);
  gl.uniform4f(u.uMat,o.wet,o.fired,o.heat||0,o.cooling||0);
  setGlaze(u,o.glaze);setClay(u,d.clay|0);
  if(d.fire===1&&o.glaze>=0&&o.fired>.5){var gg=GLAZES[o.glaze];gl.uniform2f(u.uGlz,gg.type,Math.min(.62,gg.rough+.4));}gl.uniform1f(u.uRawWet,o.rawWet||0);
  gl.uniform2f(u.uSel,o.selY||0,o.selA||0);gl.uniform1f(u.uRimR,d.rimR);
  gl.uniform1f(u.uEnvYaw,0);gl.uniform1f(u.uTile,0);gl.uniform1i(u.uNoise,0);
  setCommon(u,o.rw,o.rh,o.vig);
  var m_=R.grid;attribs(1);gl.bindBuffer(gl.ARRAY_BUFFER,m_.v);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m_.i);
  for(var b=0;b<6;b++){
    var a=b*31*4;
    gl.uniform4fv(u.uP,d.P.subarray(a,a+128));gl.uniform4fv(u.uQ,d.Q.subarray(a,a+128));
    gl.drawElements(gl.TRIANGLES,m_.n,gl.UNSIGNED_SHORT,0);
  }
}
function drawObj(cam,m,mat,mode,o){
  var P=R.obj,u=P.u;gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP,false,cam.vp);gl.uniformMatrix4fv(u.uM,false,mat);
  gl.uniform3fv(u.uCam,cam.eye);gl.uniform3fv(u.uL,LIGHT);gl.uniform1f(u.uLight,o.light);
  gl.uniform1f(u.uHeat,o.heat||0);gl.uniform1f(u.uMode,mode);gl.uniform1f(u.uPH,o.ph||1);gl.uniform1f(u.uShad,o.shad||0);
  if(o.tint)gl.uniform3fv(u.uTint,o.tint);
  gl.uniform1i(u.uNoise,0);gl.uniform1i(u.uProf,1);
  setCommon(u,o.rw,o.rh,o.vig);
  bindPN(m);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);
}
function slots(){
  var maxN=camW.asp<0.8?4:6;
  var list=shelfPots.slice(-maxN),zs=-4.55;
  var dist=Math.hypot(camW.eye[2]-zs,camW.eye[1]-shelfY);
  var hw=TAN*camW.asp*dist,spread=Math.min(hw*.92,4.4),sp=2*spread/maxN;
  return list.map(function(d,i){
    var s=Math.min(.54,sp*.86/(2*d.maxR),1.15/d.H);
    var x=(i-(list.length-1)/2)*sp+Math.sin(d.seed*9.1)*sp*.09;
    return {d:d,x:x,y:shelfY,z:zs+Math.sin(d.seed*4.7)*.18,s:s,a:d.seed*1.7+1.1-Math.PI/2+Math.sin(d.seed*3)*.4};
  });
}
function renderBG(idx){
  var cam=scene?camS:camW,t=scene_,i;
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);gl.viewport(0,0,t.w,t.h);
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
  var list=scene?[]:slots();
  var P=R.room,u=P.u;gl.useProgram(P.p);
  gl.uniform3fv(u.uEye,cam.eye);gl.uniform3fv(u.uF,cam.f);
  gl.uniform3f(u.uRt,TAN*cam.asp,0,0);gl.uniform3f(u.uUp,0,cam.u[1]*TAN,cam.u[2]*TAN);
  gl.uniform1f(u.uShift,cam.shift);
  gl.uniform1f(u.uHW,TAN*cam.asp*Math.hypot(cam.eye[2]+5.3,cam.eye[1]-1));
  gl.uniform1f(u.uScene,scene);gl.uniform1f(u.uShelfY,shelfY);gl.uniform1f(u.uSpan,span);
  slotU.fill(0);
  for(i=0;i<list.length&&i<8;i++){var q=list[i],w=(cam.eye[2]+5.3)/(cam.eye[2]-q.z);
    slotU[i*4]=q.x*w;slotU[i*4+1]=q.d.maxR*q.s;slotU[i*4+2]=q.d.H*q.s;}
  gl.uniform4fv(u.uSlot,slotU);gl.uniform1i(u.uNoise,0);setCommon(u,t.w,t.h,0);
  quad();
  gl.enable(gl.DEPTH_TEST);
  if(!scene){
    drawObj(cam,R.back,model(0,shelfY,-4.6,0,1,1,1),2,{light:.92,rw:t.w,rh:t.h,vig:0});
    for(i=0;i<list.length;i++){
      var s=list[i];
      drawPot(cam,s.d,model(s.x,s.y,s.z,s.a,s.s),s.s,{pour:1,glaze:s.d.glaze,wet:0,fired:1,light:1.08,rw:t.w,rh:t.h,vig:0});
    }
  }
  gl.disable(gl.DEPTH_TEST);
  var rad=t.h*(scene?.014:.0105);
  P=R.blur;gl.useProgram(P.p);gl.uniform1i(P.u.uT,4);
  gl.activeTexture(gl.TEXTURE4);
  gl.bindFramebuffer(gl.FRAMEBUFFER,tmp.fb);gl.bindTexture(gl.TEXTURE_2D,t.tex);
  gl.uniform2f(P.u.uR,rad/t.w,rad/t.h);quad();
  gl.bindFramebuffer(gl.FRAMEBUFFER,bg[idx].fb);gl.bindTexture(gl.TEXTURE_2D,tmp.tex);
  gl.uniform2f(P.u.uR,rad*.3/t.w,rad*.3/t.h);quad();
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
/* drawing resolution only: cheap enough to change mid-game, the blurred room keeps its own size */
function sizeCanvas(){
  var dpr=Math.min(window.devicePixelRatio||1,2);
  if(COARSE)dpr=Math.min(dpr,Math.sqrt(1.1e6/(cssW*cssH)));
  dpr*=scaleQ;
  W=Math.max(2,Math.round(cssW*dpr));Hpx=Math.max(2,Math.round(cssH*dpr));
  cv.width=W;cv.height=Hpx;
}
var sizeSeen='',sizeAt=0;
function resize(force){
  var w=cv.clientWidth||window.innerWidth,h=cv.clientHeight||window.innerHeight;
  if(!force){
    if(w===cssW&&h===cssH){sizeSeen='';return;}
    /* wait for rotation and sliding browser bars to settle */
    var key=w+'x'+h;
    if(key!==sizeSeen){sizeSeen=key;sizeAt=performance.now();return;}
    if(performance.now()-sizeAt<150)return;
  }
  cssW=w;cssH=h;
  sizeCanvas();
  var asp=W/Hpx;camW=makeCam(0,asp);camS=makeCam(1,asp,cur.maxR);
  var yn=asp<0.8?.47:.53,d=rayDir(camW,0,yn),t=(-4.55-camW.eye[2])/d[2];
  shelfY=camW.eye[1]+t*d[1];
  span=Math.min(TAN*asp*16,5.6);
  var k=Math.min(.5,640/Math.max(W,Hpx)),fw=Math.max(2,Math.round(W*k)),fh=Math.max(2,Math.round(Hpx*k));
  [scene_,tmp,bg[0],bg[1]].forEach(freeTarget);
  scene_=target(fw,fh,true);tmp=target(fw,fh);bg[0]=target(fw,fh);bg[1]=target(fw,fh);
  bgCur=0;
  if(flight){flight=null;}
  bgMix=0;
  renderBG(0);
}
function updateProfile(){
  buildProfile(shape,cur);
  for(var i=0;i<64;i++){var v=clamp(catmull(shape.r,i/63)/1.6,0,1)*255;R.profData[i*4]=v;R.profData[i*4+3]=255;}
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,R.prof);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,64,1,gl.RGBA,gl.UNSIGNED_BYTE,R.profData);
  dirty=false;
}
var tileBtns=[];
function render(){
  if(dirty)updateProfile();
  var cam=scene?camS:camW;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hpx);
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
  var P=R.comp,u=P.u;gl.useProgram(P.p);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bg[bgCur].tex);
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,bg[1-bgCur].tex);
  gl.uniform1i(u.uA,2);gl.uniform1i(u.uB,3);gl.uniform1f(u.uMix,bgMix);
  gl.uniform1f(u.uDim,Math.pow(light,.55));
  var pc=project(cam,0,shape.H*.5,0);
  gl.uniform4f(u.uGlow,(pc[0]*.5+.5)*W,(pc[1]*.5+.5)*Hpx,heat*heat,Math.min(Hpx,W*1.8));
  setCommon(u,W,Hpx,1);
  quad();
  gl.enable(gl.DEPTH_TEST);
  var grow=1;
  if(flight)grow=sm(.2,.5,flight.t);
  var o={light:light,heat:heat,rw:W,rh:Hpx,vig:1,ph:shape.H,shad:grow>.5?1:0};
  var wx=wob*Math.cos(wobA),wz=wob*Math.sin(wobA);
  if(grow>.01){
    drawPot(cam,cur,model(0,0,0,ang,grow),grow,{pour:pour,glaze:glaze,wet:wet,fired:fired,heat:heat,cooling:cooling,light:light,rawWet:rawWet,
      wx:wx,wz:wz,selY:selU*shape.H,selA:state==='throw'?Math.min(1,selA)*.55:0,rw:W,rh:Hpx,vig:1});
  }
  if(!scene){
    drawObj(cam,R.head,model(0,0,0,ang,1),0,o);
    drawObj(cam,R.axle,model(0,0,0,ang,1),0,{light:light*.5,heat:0,rw:W,rh:Hpx,vig:1,shad:0});
    drawObj(cam,R.pan,model(0,0,0,0,1),1,o);
  }else drawObj(cam,R.shelf,model(0,0,0,0,1),2,o);
  if(flight){
    var f=flight,e=sm(0,1,clamp(f.t/1,0,1)),to=f.to,s=lerp(1,to.s,e);
    if(f.t<1)drawPot(cam,f.d,model(to.x*e,to.y*e+Math.sin(Math.PI*e)*1.1,to.z*e,f.a0+(to.a-f.a0)*e,s),s,{pour:1,glaze:f.d.glaze,wet:0,fired:1,light:1,rw:W,rh:Hpx,vig:1});
  }
  if(state==='pour'&&!mq.matches&&stateT<2.3){
    var floor=.2,top=6.5;
    var yb=lerp(top,floor,sm(0,.35,stateT)),yt=lerp(top,floor,sm(1.6,2.3,stateT));
    if(yt-yb>.02)drawObj(cam,R.stream,model(.1+.012*Math.sin(time*11),yb,0,time*3,1,yt-yb,1),3,{light:light,rw:W,rh:Hpx,vig:1,tint:GLAZES[glaze].raw});
  }
  if(state==='choose')drawTiles();
  if(fade){
    var a=fade.t<.4?sm(0,.4,fade.t):1-sm(.4,.95,fade.t);
    gl.viewport(0,0,W,Hpx);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(R.fade.p);gl.uniform1f(R.fade.u.uA,a);quad();gl.disable(gl.BLEND);
  }
}
function drawTiles(){
  var P=R.tile,u=P.u,cr=cv.getBoundingClientRect(),k=W/cssW;
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
  gl.useProgram(P.p);
  gl.uniform3f(u.uCam,0,.65,6);gl.uniform3fv(u.uL,TLIGHT);gl.uniform1f(u.uLight,1.15);
  gl.uniform4f(u.uMat,0,1,0,0);gl.uniform1f(u.uRawWet,0);gl.uniform2f(u.uSel,0,0);gl.uniform1f(u.uRimR,1);
  gl.uniform1f(u.uEnvYaw,-1.12);gl.uniform1f(u.uTile,1);gl.uniform1i(u.uNoise,0);setCommon(u,W,Hpx,0);
  var vp=new Float32Array([2/.8,0,0,0, 0,2/1.38,0,0, 0,0,-.6,0, 0,-.65*2/1.38,0,1]);
  gl.uniformMatrix4fv(u.uVP,false,vp);
  bindPN(R.tileM);
  tileBtns.forEach(function(b,i){
    if(b.hidden)return;
    var r=b.getBoundingClientRect(),x=(r.left-cr.left)*k,y=(r.top-cr.top)*k,w=r.width*k,h=r.height*k;
    var e=mq.matches?1:sm(0,1,clamp((stateT-i*.07)/.55,0,1));
    var lift=((kbd&&b===document.activeElement)||(HOVER&&b.matches(':hover')))?6*k:0;
    var tw=Math.min(w,h*.8/1.38),th=tw*1.38/.8;
    gl.viewport(Math.round(x+(w-tw)/2),Math.round(Hpx-(y+(h+th)/2)-(1-e)*(h+40*k)+lift),Math.round(tw),Math.round(th));
    gl.uniformMatrix4fv(u.uM,false,model(0,0,0,mq.matches?0:.13*Math.sin(time*.8+i*1.4),1));
    gl.uniform4f(u.uG,1,.33,1.3,1);gl.uniform1f(u.uSeed,3.05+(i-2)*.11);
    setGlaze(u,i);setClay(u,cur.clay|0);
    gl.drawElements(gl.TRIANGLES,R.tileM.n,gl.UNSIGNED_SHORT,0);
  });
  gl.viewport(0,0,W,Hpx);
}

/* ---------- shaping ---------- */
function meanP(){var m=0;for(var i=0;i<NS;i++)m+=Math.pow(shape.r[i],1.4);return m/NS;}
function keepVolume(dt){
  var want=K/meanP();
  shape.H=clamp(shape.H+(want-shape.H)*Math.min(1,dt*5),.72,2.5);
}
function relax(amount){
  var r=shape.r,dh=shape.H/(NS-1),mx=1.15*dh,i,it;
  for(it=0;it<3;it++)for(i=1;i<NS;i++){
    var d=r[i]-r[i-1],ex=Math.abs(d)-mx;
    if(ex>0){var e=ex*.5*(d>0?1:-1);r[i]-=e;r[i-1]+=e;}
  }
  if(amount>0){
    var prev=r[0];
    for(i=1;i<NS-1;i++){var c=r[i];r[i]+=(prev+r[i+1]-2*c)*amount;prev=c;}
  }
  for(i=0;i<NS;i++){
    var lo=i<4?.46:.23,hi=i<4?1.08:1.28;
    r[i]=clamp(r[i],lo,hi);
  }
}
/* the turning wheel eases any tight crease into a curve */
function soften(rate){
  var r=shape.r,dh=shape.H/(NS-1),lim=1.7*dh*dh,i,it,did=false;
  for(it=0;it<10;it++)for(i=2;i<NS-1;i++){
    var c=(r[i-1]+r[i+1])*.5-r[i],ex=Math.abs(c)-lim;
    if(ex>1e-5){r[i]+=(c>0?ex:-ex)*rate;did=true;}
  }
  return did;
}
function kernel(i,u){
  var d=(i/(NS-1)-u)/clamp(.43/shape.H,.2,.36),g=Math.exp(-d*d);
  if(i<6)g*=.35+.65*i/6;
  return g;
}
function stopLife(){drift.on=false;rise=null;}
function pointerWorld(e){
  var b=cv.getBoundingClientRect();
  var nx=(e.clientX-b.left)/b.width*2-1,ny=1-(e.clientY-b.top)/b.height*2;
  var d=rayDir(camW,nx,ny),t=-camW.eye[2]/d[2];
  return [camW.eye[0]+d[0]*t,camW.eye[1]+d[1]*t];
}
function updateDrag(dt){
  var g=drag,k=1-Math.exp(-dt*12),ox=g.fx,oy=g.fy;
  g.fx+=(g.tx-g.fx)*k;g.fy+=(g.ty-g.fy)*k;
  var dx=g.fx-ox,dy=g.fy-oy,sp=Math.hypot(dx,dy)/Math.max(dt,.001);
  if(!g.moved)return;
  if(sp>.05){var v=Math.abs(dy)/(Math.abs(dx)+Math.abs(dy)+1e-5);g.vert+=(v-g.vert)*Math.min(1,dt*9);}
  var vw=sm(.5,.85,g.vert),i;
  if(vw>0&&Math.abs(dy)>1e-4&&tool==='hands'){
    var nh=clamp(shape.H+dy*vw*(dy>0?.78:.68),.72,2.5);
    if(dy>0&&shape.H>2.44&&dy>.004)wob=Math.min(.1,wob+dy*.25);
    var f=Math.pow(shape.H/nh,.32);
    for(i=0;i<NS;i++)shape.r[i]*=i<5?lerp(1,f,i/5):f;
    shape.H=nh;K=nh*meanP();
  }
  var u=clamp(g.fy/shape.H,.02,1),raw=g.side*g.fx+g.off;
  /* one stroke only moves the wall so far; another stroke goes further */
  var was=catmull(g.r0,u),want=clamp(clamp(raw,was-.4,was+.4),.23,1.28);
  var now=catmull(shape.r,u),diff=want-now;
  var moving=1-.82*vw*sm(.1,.5,sp),cl=CLAYS[cur.clay]||CLAYS[0];
  var step=diff*(1-Math.exp(-dt*6.5))*moving*cl.soft*(tool==='rib'?.5:tool==='comb'?.12:1);
  for(i=0;i<NS;i++){
    var w=kernel(i,u);
    shape.r[i]+=step*w;
    /* the rib scrapes the throwing lines away, the comb cuts deep rings */
    if(tool==='rib')shape.ridge[i]=Math.max(.03,shape.ridge[i]-w*dt*(1.6+Math.min(sp,2)));
    else if(tool==='comb')shape.ridge[i]=Math.min(2.2,shape.ridge[i]+w*w*dt*(2+Math.min(sp,2)));
    else shape.ridge[i]=Math.min(Math.max(1,shape.ridge[i]),shape.ridge[i]+w*w*dt*(.35+Math.min(sp,2)));
  }
  if(tool==='rib'){var rr=shape.r,pv=rr[0],sk=Math.min(.5,dt*9);for(i=1;i<NS-1;i++){var c0=rr[i];rr[i]+=(pv+rr[i+1]-2*c0)*kernel(i,u)*sk;pv=c0;}}
  var excess=Math.max(0,raw-1.4)+Math.max(0,.08-raw)+Math.max(0,Math.abs(raw-now)-.5)*.6+Math.max(0,sp-4)*.07;
  if(excess>0){if(wob<.008)wobA=Math.random()*6.28;wob=Math.min(.11,wob+excess*dt*.42*cl.wob);}
  relax(Math.min(.14,dt*6));
  soften(Math.min(.5,dt*10));
  keepVolume(dt);
  cur.def[0]=lerp(cur.def[0],.018,Math.min(1,dt*.6));
  dirty=true;
}

/* ---------- flow ---------- */
var $=function(id){return document.getElementById(id);};
var hint=$('hint'),tilesEl=$('tiles'),bGlaze=$('bGlaze'),bChange=$('bChange'),bFire=$('bFire'),bNew=$('bNew'),bBack=$('bBack');
var heatBtns=[$('bLow'),$('bMid'),$('bHigh')],heatPick=0;
GLAZES.forEach(function(g,i){
  var b=document.createElement('button');b.type='button';b.setAttribute('aria-label',g.name+' glaze');
  b.addEventListener('click',function(){if(state!=='choose')return;glaze=i;pour=0;rawWet=1;setState('pour');});
  var tg=document.createElement('span');tg.className='tag';tg.textContent=g.name;tg.hidden=true;tg.setAttribute('aria-hidden','true');b.appendChild(tg);
  tilesEl.appendChild(b);tileBtns.push(b);
});

/* ---------- orders ---------- */
/* a customer asks for a pot: a shape with sizes, a clay, sometimes a finish, and a glaze. A reference drawing shows the kind of pot, with yours dashed over it. Sizes: 1 unit = 15 cm. */
var CM=15;
function measure(){
  var mx=0,belly=0,neck=9,lo=9,hi=0,ring=0,i;
  for(var j=0;j<=40;j++){
    var u=j/40,v=catmull(shape.r,u);
    if(v>mx)mx=v;
    if(u<=.75&&v>belly)belly=v;
    if(u>=.55&&v<neck)neck=v;
    if(u>=.08){if(v<lo)lo=v;if(v>hi)hi=v;}
  }
  for(i=6;i<=42;i++)ring+=shape.ridge[i];
  return {H:shape.H,top:catmull(shape.r,1),max:mx,belly:belly,neck:neck,spread:hi-lo,ring:ring/37};
}
var KINDS=[
 {name:'a tall vase',spec:'over 27 cm tall, with a neck narrower than the belly',ref:FORMS[2],
  fits:function(m){return m.H>=1.8&&m.neck<=.8*m.belly;},
  tip:function(m){return m.H<1.8?'pull it up taller':'squeeze the neck in';}},
 {name:'a wide bowl',spec:'under 21 cm tall, widest at the rim, over 28 cm across',ref:FORMS[1],
  fits:function(m){return m.H<=1.4&&m.top>=.95*m.max&&m.top>=.95;},
  tip:function(m){return m.H>1.4?'press it down lower':'open the rim out wider';}},
 {name:'a straight cylinder',spec:'over 21 cm tall, with straight walls',ref:FORMS[3],
  fits:function(m){return m.H>=1.4&&m.spread<=.16;},
  tip:function(m){return m.H<1.4?'pull it up taller':'make the walls straight';}},
 {name:'a round-bellied jar',spec:'under 27 cm tall, a belly over 30 cm wide and a narrow neck',ref:FORMS[4],
  fits:function(m){return m.belly>=1&&m.neck<=.8*m.belly&&m.H<=1.8;},
  tip:function(m){return m.H>1.8?'press it down lower':m.belly<1?'swell the belly out':'squeeze the neck in';}},
 {name:'a tall, slim pot',spec:'over 30 cm tall and under 26 cm wide',ref:makeForm(2.25,[.62,.70,.72,.68,.60,.54,.52,.58]),
  fits:function(m){return m.H>=2&&m.max<=.85;},
  tip:function(m){return m.H<2?'pull it up taller':'squeeze it slimmer';}},
 {name:'a low, wide dish',spec:'under 16 cm tall and over 31 cm wide',ref:makeForm(.92,[.90,1.05,1.16,1.22,1.25]),
  fits:function(m){return m.H<=1.05&&m.max>=1.05;},
  tip:function(m){return m.H>1.05?'press it down lower':'swell it out wider';}}
];
var FINISHES=[null,
 {name:'smooth',spec:'Smooth walls, no throwing lines (rib)',fits:function(m){return m.ring<=.3;},tip:'smooth the walls with the rib'},
 {name:'with rings',spec:'Deep rings round the body (comb)',fits:function(m){return m.ring>=1.4;},tip:'cut rings with the comb'}
];
var WHO=['Ana','Mr Sato','Lena','Rafa','Iris','Theo','Joon','Marta','Wren','Mrs Okafor'];
var coins=0,own=[],swapUsed=false,STORE='wheel-orders-v1',done=0,order=null,nextOrder=null,result=null,judged=null,orderT=0,orderShown='',clayPick=0,open=true,mode='orders',gallery=[],pieceMsg='',ideaMsg='';
function pick(n){return Math.floor(Math.random()*n);}
function makeOrder(prev){
  var k,w;
  do{k=pick(KINDS.length);}while(prev&&k===prev.k);
  do{w=pick(WHO.length);}while(prev&&w===prev.w);
  var gs=ownedList(GLAZES,true),cs=ownedList(CLAYS,true);
  return {k:k,g:gs[pick(gs.length)],w:w,c:cs[pick(cs.length)],f:done<1?0:[0,0,0,1,1,2,2][pick(7)],t:0};
}
function cleanOrder(o){
  if(!o||!(o.k>=0&&o.k<KINDS.length&&o.g>=0&&o.g<GLAZES.length&&o.w>=0&&o.w<WHO.length))return null;
  var c=o.c===undefined?-1:o.c|0,f=o.f|0;
  return {k:o.k|0,g:o.g|0,w:o.w|0,c:c>=-1&&c<CLAYS.length?c:-1,f:f>=0&&f<=2?f:0,t:Math.max(0,o.t|0)};
}
function saveOrders(){try{localStorage.setItem(STORE,JSON.stringify({done:done,order:nextOrder||order,clay:clayPick,open:open,coins:coins,own:own,mode:mode}));}catch(e){}}
(function(){
  try{var s=JSON.parse(localStorage.getItem(STORE)||'null');
    if(s){done=Math.max(0,s.done|0);order=cleanOrder(s.order);
      if(s.clay>=0&&s.clay<CLAYS.length)clayPick=s.clay|0;
      if(s.open===false)open=false;
      coins=Math.max(0,Math.floor(+s.coins||0));
      if(s.mode==='free')mode='free';
      if(Array.isArray(s.own))own=s.own.filter(function(x){return typeof x==='string';}).slice(0,40);
      if(mode!=='free'&&!owned(CLAYS[clayPick],true))clayPick=0;}
  }catch(e){}
  if(!order)order=makeOrder(null);
  cur.clay=clayPick;
  saveOrders();
})();
function cap(t){return t.charAt(0).toUpperCase()+t.slice(1);}
function joinList(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];}
function filledLine(){return (done===1?'1 order filled':done+' orders filled')+' · '+coins+' coins';}
/* the studio's money: filled orders pay by how much they ask for, with a tip when you get it right first time */
function hasItem(id){return own.indexOf(id)>=0;}
/* in the free studio every glaze and clay can be tried; orders only use what you have bought */
function owned(x,strict){return !x.lock||hasItem(x.lock)||(!strict&&mode==='free');}
function ownedList(a,strict){var r=[];a.forEach(function(x,i){if(owned(x,strict))r.push(i);});return r;}
function payFor(n){return Math.round((20+12*n)*(hasItem('u-sign')?1.25:1)/5)*5;}
function orderSentence(o){
  return WHO[o.w]+' would like '+KINDS[o.k].name+(o.c>=0?' in '+CLAYS[o.c].name.toLowerCase():'')+
    (o.f?', '+FINISHES[o.f].name:'')+', glazed '+GLAZES[o.g].name+'. '+cap(KINDS[o.k].spec)+'.';
}
function specRows(m,g,c,fire){
  var kd=KINDS[order.k],rows=[{t:cap(kd.name)+': '+kd.spec,ok:kd.fits(m),tip:kd.tip(m)}];
  if(order.c>=0)rows.push({t:CLAYS[order.c].name+' clay',ok:c===order.c,tip:'throw it in '+CLAYS[order.c].name.toLowerCase()});
  if(order.f)rows.push({t:FINISHES[order.f].spec,ok:FINISHES[order.f].fits(m),tip:FINISHES[order.f].tip});
  rows.push({t:GLAZES[order.g].name+' glaze',ok:g===order.g,tip:'glaze it '+GLAZES[order.g].name});
  var cl=CLAYS[c]||CLAYS[0];
  rows.push({t:'Fired at the right heat for the clay',ok:fire===2,tip:'fire '+cl.name.toLowerCase()+' '+heatWords(cl)});
  return rows;
}
function say(t){var l=$('oLive');l.textContent='';setTimeout(function(){l.textContent=t;},60);}
function judge(){
  var rows=specRows(measure(),glaze,cur.clay,cur.fire),miss=rows.filter(function(r){return !r.ok;}),who=WHO[order.w];
  var kiln=cur.fire===3?'It warped in the kiln. ':cur.fire===1?'The glaze came out dry and chalky. ':'';
  judged=rows;
  if(!miss.length){
    var pay=payFor(rows.length),tip=order.t?0:10;
    coins+=pay+tip;done++;nextOrder=makeOrder(order);
    result=who+' loves it and paid '+pay+' coins'+(tip?', plus a '+tip+' coin tip for getting it right first time':'')+'.';
  }else{
    order.t=(order.t|0)+1;
    result=kiln+'Not quite what '+who+' asked for. Next time, '+joinList(miss.map(function(r){return r.tip;}))+'.';
  }
  saveOrders();
}
/* the reference drawing: the kind of pot asked for, in its glaze over its clay, with your pot dashed on top */
function n2(v){return (Math.round(v*1000)/1000).toString();}
function outline(H,r,u0){
  var R=[],L=[],j;
  for(j=0;j<=28;j++){var u=u0+(1-u0)*j/28,x=catmull(r,u),y=-u*H;R.push(n2(x)+' '+n2(y));L.unshift(n2(-x)+' '+n2(y));}
  return 'M'+R.join('L')+'L'+L.join('L')+'Z';
}
function refSvg(withYours){
  var kd=KINDS[order.k],f=kd.ref,ft=footY(f.H)/f.H,gz=GLAZES[order.g].hex,cl=order.c>=0?CLAYS[order.c].hex:'#8a6a4c';
  var o='<line x1="-1.42" y1="0" x2="1.42" y2="0" stroke="#efece2" stroke-opacity=".35" stroke-width=".03"/>'+
    '<path d="'+outline(f.H,f.r,0)+'" fill="'+cl+'"/>'+
    '<path d="'+outline(f.H,f.r,ft)+'" fill="'+gz+'"/>';
  if(order.f===2)for(var y=.2;y<.93;y+=.11){var x=catmull(f.r,y)+.02;o+='<line x1="'+n2(-x)+'" y1="'+n2(-y*f.H)+'" x2="'+n2(x)+'" y2="'+n2(-y*f.H)+'" stroke="#000" stroke-opacity=".32" stroke-width=".035"/>';}
  if(order.f===1)o+='<path d="M'+n2(-catmull(f.r,.55)*.6)+' '+n2(-.85*f.H)+'Q0 '+n2(-.95*f.H)+' '+n2(catmull(f.r,.6)*.5)+' '+n2(-.8*f.H)+'" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".05" stroke-linecap="round"/>';
  if(withYours)o+='<path d="'+outline(shape.H,shape.r,0)+'" fill="none" stroke="#f6f4ec" stroke-opacity=".9" stroke-width=".035" stroke-dasharray=".09 .06"/>';
  return o;
}
function showOrder(){
  var box=$('order'),away=state==='fire'||state==='admire';
  box.style.opacity=away?'0':'';box.style.pointerEvents=away?'none':'';
  if(away)return;
  $('oMode').hidden=state!=='throw';
  if(mode==='free'){showFree();return;}
  $('oFree').hidden=true;
  if(state==='throw'&&result){result=null;judged=null;if(nextOrder){order=nextOrder;nextOrder=null;say('New order. '+orderSentence(order));}}
  var m=measure(),fin=state==='shelf'&&judged;
  var rows=fin?judged:specRows(m,state==='throw'?-1:glaze,cur.clay,0);
  var you=fin?filledLine():'Yours, dashed: '+Math.round(m.H*CM)+' cm tall, '+Math.round(m.max*2*CM)+' cm wide · '+filledLine();
  var svg=refSvg(true);
  var swapOn=state==='throw'&&hasItem('u-board')&&!swapUsed;
  var key=['orders',state,open,result,you,svg,order.w,swapOn].concat(rows.map(function(r){return r.t+r.ok;})).join('|');
  if(key!==orderShown){
    orderShown=key;
    $('oWho').textContent=WHO[order.w]+'’s order';
    $('oMode').textContent='Free studio';$('oMode').setAttribute('aria-label','Switch to the free studio');
    $('oChev').textContent=open?'Hide':'Show';
    $('oHead').setAttribute('aria-expanded',open?'true':'false');
    var msg=$('oMsg');msg.hidden=!(fin&&result);msg.textContent=fin&&result?result:'';
    $('oBody').hidden=!open;
    $('oRef').innerHTML=svg;
    var host=$('oRows');host.textContent='';
    rows.forEach(function(r){
      var p=document.createElement('p'),mk=document.createElement('span'),sr=document.createElement('span');
      p.className='spec'+(r.ok?' ok':fin?' miss':'');
      mk.className='mk';mk.setAttribute('aria-hidden','true');mk.textContent=r.ok?'✓':fin?'✗':'○';
      sr.className='sr';sr.textContent=r.ok?'Met: ':fin?'Missed: ':'Not yet: ';
      p.appendChild(mk);p.appendChild(sr);p.appendChild(document.createTextNode(r.t));host.appendChild(p);
    });
    $('oYou').textContent=you;
    $('oSwap').hidden=!swapOn;
  }
  tileBtns.forEach(function(b,i){
    var on=i===order.g,t=b.firstChild;
    b.hidden=!owned(GLAZES[i]);
    if(t&&t.hidden===on)t.hidden=!on;
    var lab=GLAZES[i].name+' glaze'+(on?', the one '+WHO[order.w]+' asked for':'');
    if(b.getAttribute('aria-label')!==lab)b.setAttribute('aria-label',lab);
  });
}
$('oHead').addEventListener('click',function(){open=!open;saveOrders();showOrder();});

/* ---------- tools and clay ---------- */
var TOOLS=[
 {id:'hands',name:'Hands',tip:'Drag the clay to shape it'},
 {id:'rib',name:'Rib',tip:'Run the rib along the wall to smooth it'},
 {id:'comb',name:'Comb',tip:'Run the comb along the wall to cut rings'},
 {id:'needle',name:'Needle',tip:'Tap the pot where the rim should be cut'}
];
var tool='hands',tipT=0,benchEl=$('bench'),bClay=$('bClay'),toolBtns=[];
TOOLS.forEach(function(t,i){
  var b=document.createElement('button');b.type='button';b.textContent=t.name;
  b.setAttribute('aria-pressed',i?'false':'true');b.setAttribute('aria-keyshortcuts',String(i+1));
  b.addEventListener('click',function(){setTool(t.id);});
  benchEl.insertBefore(b,bClay);toolBtns.push(b);
});
function sayTip(t){hinted=true;hint.textContent=t;hint.hidden=false;hint.style.opacity='1';tipT=3.2;}
function setTool(id){
  tool=id;
  TOOLS.forEach(function(t,i){toolBtns[i].setAttribute('aria-pressed',t.id===id?'true':'false');if(t.id===id)sayTip(t.tip);});
  if(id!=='needle')selA=0;
}
function showClay(){
  var c=CLAYS[clayPick];
  $('clayName').textContent=c.name;$('clayDot').style.background=c.hex;
  bClay.setAttribute('aria-label','Clay: '+c.name+'. Change clay');
}
function nextClay(){
  if(state!=='throw')return;
  do{clayPick=(clayPick+1)%CLAYS.length;}while(!owned(CLAYS[clayPick]));cur.clay=clayPick;
  showClay();sayTip(CLAYS[clayPick].note);saveOrders();showOrder();
}
bClay.addEventListener('click',nextClay);
/* ---------- shop ---------- */
var UPGRADES=[
 {lock:'u-board',name:'Order board',price:120,note:'Swap one order for another, free, with each new clay'},
 {lock:'u-sign',name:'Shop sign',price:300,note:'Customers pay a quarter more for every order'}
];
var shopEl=$('shop'),shopOpen=false,shopFrom=null;
function shopRow(x,swatch){
  var row=document.createElement('div'),dot=document.createElement('span'),txt=document.createElement('div'),b=document.createElement('b'),sm_=document.createElement('small');
  row.className='item';dot.className='dot';dot.setAttribute('aria-hidden','true');
  if(swatch)dot.style.background=swatch;else dot.style.boxShadow='none';
  b.textContent=x.name;sm_.textContent=(x.note.indexOf(x.name+':')===0?x.note.slice(x.name.length+2):x.note)+'. '+x.price+' coins.';
  txt.appendChild(b);txt.appendChild(sm_);row.appendChild(dot);row.appendChild(txt);
  if(hasItem(x.lock)){var o=document.createElement('span');o.className='own';o.textContent='Owned';row.appendChild(o);}
  else{
    var btn=document.createElement('button');btn.type='button';btn.className='main';btn.textContent='Buy';
    btn.disabled=coins<x.price;btn.setAttribute('aria-label','Buy '+x.name+' for '+x.price+' coins');
    btn.addEventListener('click',function(){buy(x);});row.appendChild(btn);
  }
  return row;
}
function drawShop(){
  var list=$('shopList');list.textContent='';
  $('shopCoins').textContent=coins+' coins';
  [['Glazes',GLAZES,1],['Clays',CLAYS,1],['Studio',UPGRADES,0]].forEach(function(gr){
    var h=document.createElement('h3');h.textContent=gr[0];list.appendChild(h);
    gr[1].forEach(function(x){if(x.lock)list.appendChild(shopRow(x,gr[2]?x.hex:null));});
  });
  if(coins<120){var p=document.createElement('p');p.style.cssText='margin:12px 0 0;font-size:13px;color:#c9c6b9';p.textContent='Fill orders to earn coins. Each spec in an order adds to the price.';list.appendChild(p);}
}
function buy(x){
  if(hasItem(x.lock)||coins<x.price)return;
  coins-=x.price;own.push(x.lock);saveOrders();
  drawShop();orderShown='';showOrder();
  say(x.name+' bought. '+coins+' coins left.');
  var f=shopEl.querySelector('.item button:not(:disabled)')||$('shopClose');f.focus();
}
function openShop(){
  if(state!=='throw'||shopOpen)return;
  shopOpen=true;shopFrom=document.activeElement;drag=null;
  drawShop();shopEl.hidden=false;
  setTimeout(function(){$('shopClose').focus();},30);
}
function closeShop(){
  if(!shopOpen)return;
  shopOpen=false;shopEl.hidden=true;
  if(shopFrom&&shopFrom.focus)shopFrom.focus();
}
$('bShop').addEventListener('click',openShop);
$('shopClose').addEventListener('click',closeShop);
shopEl.addEventListener('pointerdown',function(e){if(e.target===shopEl)closeShop();});
$('oSwap').addEventListener('click',function(){
  if(state!=='throw'||!hasItem('u-board')||swapUsed)return;
  swapUsed=true;order=makeOrder(order);saveOrders();orderShown='';showOrder();
  say('New order. '+orderSentence(order));
});

/* ---------- free studio ---------- */
/* no customer and no checks: what you make is yours, and each fired piece goes into a gallery that is kept between visits */
var GSTORE='wheel-gallery-v1';
function saveGallery(){try{localStorage.setItem(GSTORE,JSON.stringify(gallery));}catch(e){}}
(function(){
  try{var a=JSON.parse(localStorage.getItem(GSTORE)||'[]');
    if(Array.isArray(a))gallery=a.filter(function(p){
      return p&&+p.H>.5&&+p.H<2.6&&Array.isArray(p.r)&&p.r.length===12&&p.r.every(function(v){return +v>.1&&+v<1.4;})&&
        p.g>=0&&p.g<GLAZES.length&&p.c>=0&&p.c<CLAYS.length;
    }).slice(0,60);
  }catch(e){}
})();
function finishWord(ring){return ring<=.3?'smooth walls':ring>=1.4?'deep rings':'throwing lines';}
function kilnWord(f){return f===3?'warped in a kiln that was too hot':f===1?'underfired, the glaze dry':'fired at the right heat';}
function pieceName(p){return (p.kind>=0&&KINDS[p.kind]?KINDS[p.kind].name:'a shape of your own')+' in '+CLAYS[p.c].name.toLowerCase()+', glazed '+GLAZES[p.g].name;}
function pieceSvg(H,r,g,c,ring){
  var ft=footY(H)/H,o='<line x1="-1.42" y1="0" x2="1.42" y2="0" stroke="#efece2" stroke-opacity=".35" stroke-width=".03"/>'+
    '<path d="'+outline(H,r,0)+'" fill="'+CLAYS[c].hex+'"/>';
  if(g>=0)o+='<path d="'+outline(H,r,ft)+'" fill="'+GLAZES[g].hex+'"/>';
  if(ring>=1.4)for(var y=.2;y<.93;y+=.11){var x=catmull(r,y)+.02;o+='<line x1="'+n2(-x)+'" y1="'+n2(-y*H)+'" x2="'+n2(x)+'" y2="'+n2(-y*H)+'" stroke="#000" stroke-opacity=".32" stroke-width=".035"/>';}
  return o;
}
function logPiece(){
  var m=measure(),kd=-1,j,r=[];
  for(j=0;j<KINDS.length;j++)if(KINDS[j].fits(m)){kd=j;break;}
  for(j=0;j<12;j++)r.push(Math.round(catmull(shape.r,j/11)*1000)/1000);
  var p={n:(gallery.length?gallery[0].n|0:0)+1,H:Math.round(shape.H*1000)/1000,r:r,g:glaze<0?0:glaze,c:cur.clay|0,f:cur.fire|0,ring:Math.round(m.ring*100)/100,kind:kd,t:Date.now()};
  gallery.unshift(p);if(gallery.length>60)gallery.length=60;saveGallery();
  pieceMsg='Piece '+p.n+' is in your gallery: '+pieceName(p)+'.'+(p.f===3?' It warped in the kiln, which can be lovely too.':p.f===1?' The kiln was too cool, so the glaze came out dry.':'');
  ideaMsg='';
}
function newIdea(){
  var gs=ownedList(GLAZES),cs=ownedList(CLAYS),kd=KINDS[pick(KINDS.length)],fin=['',' with deep rings',' with smooth walls'][pick(3)];
  ideaMsg='Idea: '+kd.name+' in '+CLAYS[cs[pick(cs.length)]].name.toLowerCase()+fin+', glazed '+GLAZES[gs[pick(gs.length)]].name+'.';
  orderShown='';showOrder();say(ideaMsg);
}
function showFree(){
  if(state==='throw'&&pieceMsg)pieceMsg='';
  var m=measure(),shelfNow=state==='shelf'&&gallery.length&&pieceMsg;
  var g=state==='throw'?-1:glaze,cl=CLAYS[cur.clay]||CLAYS[0];
  var rows=['Clay: '+cl.name+' (fire it '+heatWords(cl)+')','Glaze: '+(g>=0?GLAZES[g].name:'not chosen yet'),'Finish: '+finishWord(m.ring)];
  if(shelfNow)rows.push('Kiln: '+kilnWord(gallery[0].f));
  var msg=shelfNow?pieceMsg:ideaMsg;
  var you='Your piece: '+Math.round(m.H*CM)+' cm tall, '+Math.round(m.max*2*CM)+' cm wide · '+(gallery.length===1?'1 piece':gallery.length+' pieces')+' in your gallery';
  var svg=pieceSvg(shape.H,shape.r,g,cur.clay|0,m.ring);
  var key=['free',state,open,msg,you,svg].concat(rows).join('|');
  if(key!==orderShown){
    orderShown=key;
    $('oWho').textContent='Free studio';
    $('oChev').textContent=open?'Hide':'Show';
    $('oHead').setAttribute('aria-expanded',open?'true':'false');
    $('oMode').textContent='Orders';$('oMode').setAttribute('aria-label','Switch to customer orders');
    var mm=$('oMsg');mm.hidden=!msg;mm.textContent=msg;
    $('oBody').hidden=!open;
    $('oRef').innerHTML=svg;
    var host=$('oRows');host.textContent='';
    rows.forEach(function(t){
      var p=document.createElement('p'),mk=document.createElement('span');
      p.className='spec';mk.className='mk';mk.setAttribute('aria-hidden','true');mk.textContent='·';
      p.appendChild(mk);p.appendChild(document.createTextNode(t));host.appendChild(p);
    });
    $('oYou').textContent=you;
    $('oSwap').hidden=true;
    $('oFree').hidden=!(state==='throw'||state==='shelf');
    $('oIdea').hidden=state!=='throw';
  }
  tileBtns.forEach(function(b,i){
    var t=b.firstChild;
    b.hidden=!owned(GLAZES[i]);
    if(t&&!t.hidden)t.hidden=true;
    var lab=GLAZES[i].name+' glaze'+(owned(GLAZES[i],true)?'':', from the shop, free to try here');
    if(b.getAttribute('aria-label')!==lab)b.setAttribute('aria-label',lab);
  });
}
function setMode(md){
  if(state!=='throw'||md===mode)return;
  mode=md;ideaMsg='';pieceMsg='';
  if(mode==='orders'&&!owned(CLAYS[clayPick],true)){clayPick=0;cur.clay=0;showClay();}
  saveOrders();orderShown='';showOrder();
  say(mode==='free'?'Free studio. No orders, and each fired piece goes into your gallery.':'Back to orders. '+orderSentence(order));
}
$('oMode').addEventListener('click',function(){setMode(mode==='free'?'orders':'free');});
$('oIdea').addEventListener('click',function(){if(state==='throw')newIdea();});
var galEl=$('gal'),galOpen=false,galFrom=null;
function drawGallery(){
  var list=$('galList');list.textContent='';
  if(!gallery.length){var e=document.createElement('p');e.style.cssText='margin:12px 0;font-size:14px;color:#c9c6b9';e.textContent='Pieces you fire in the free studio will be kept here.';list.appendChild(e);return;}
  gallery.forEach(function(p){
    var row=document.createElement('div'),sv=document.createElementNS('http://www.w3.org/2000/svg','svg'),tx=document.createElement('div'),b=document.createElement('b'),sm_=document.createElement('small');
    row.className='gitem';sv.setAttribute('viewBox','-1.45 -2.6 2.9 2.7');sv.setAttribute('aria-hidden','true');
    var mx=0;p.r.forEach(function(v){if(+v>mx)mx=+v;});
    sv.innerHTML=pieceSvg(+p.H,p.r.map(Number),p.g,p.c,+p.ring);
    b.textContent='Piece '+(p.n|0);
    var d=new Date(+p.t||0);
    sm_.textContent=cap(pieceName(p))+'. '+Math.round(p.H*CM)+' cm tall, '+Math.round(mx*2*CM)+' cm wide, '+finishWord(+p.ring)+', '+kilnWord(p.f|0)+(p.t?'. '+d.toLocaleDateString():'')+'.';
    tx.appendChild(b);tx.appendChild(sm_);row.appendChild(sv);row.appendChild(tx);list.appendChild(row);
  });
}
function openGallery(){
  if(galOpen||shopOpen||!(state==='throw'||state==='shelf'))return;
  galOpen=true;galFrom=document.activeElement;drag=null;
  drawGallery();galEl.hidden=false;
  setTimeout(function(){$('galClose').focus();},30);
}
function closeGallery(){
  if(!galOpen)return;
  galOpen=false;galEl.hidden=true;
  if(galFrom&&galFrom.focus)galFrom.focus();
}
$('oGal').addEventListener('click',openGallery);
$('galClose').addEventListener('click',closeGallery);
galEl.addEventListener('pointerdown',function(e){if(e.target===galEl)closeGallery();});
/* the needle cuts the rim off at height y; the wall below keeps its shape */
function cutAt(y){
  var H=shape.H;
  if(y<.72||y>H-.04)return false;
  var k=y/H,r=new Float32Array(NS),rg=new Float32Array(NS);
  for(var i=0;i<NS;i++){var u=i/(NS-1)*k;r[i]=catmull(shape.r,u);rg[i]=catmull(shape.ridge,u);}
  shape.r=r;shape.ridge=rg;shape.H=y;K=y*meanP();relax(0);
  wob=Math.min(.06,wob+.015);wobA=time;selA=0;dirty=true;
  return true;
}
var hinted=false;
function setState(s){
  state=s;stateT=0;
  tilesEl.hidden=s!=='choose';
  bGlaze.hidden=s!=='throw';
  bChange.hidden=bFire.hidden=s!=='glazed';
  bBack.hidden=s!=='kiln';heatBtns.forEach(function(b){b.hidden=s!=='kiln';});
  bNew.hidden=s!=='shelf';
  hint.hidden=!(s==='throw'&&!hinted);
  if(kbd){
    var f=s==='throw'?bGlaze:s==='choose'?tileBtns[glaze<0?0:glaze]:s==='glazed'?bFire:s==='kiln'?heatBtns[1]:s==='shelf'?bNew:null;
    if(f)setTimeout(function(){if(state===s)f.focus();},30);
  }
  benchEl.hidden=s!=='throw';
  if(s!=='throw')closeShop();
  if(s!=='throw'&&s!=='shelf')closeGallery();
  showOrder();
}
bGlaze.addEventListener('click',function(){
  if(state!=='throw'||fade||flight)return;
  stopLife();drag=null;pending.fill(0);pendingOn=0;selA=0;
  setState('choose');
});
bChange.addEventListener('click',function(){if(state==='glazed')setState('choose');});
bFire.addEventListener('click',function(){
  if(state!=='glazed')return;
  setState('kiln');
  hint.textContent='How hot? Low 1000°C, mid 1220°C, high 1300°C. Each clay has its own heat.';
  hint.hidden=false;hint.style.opacity='1';tipT=0;
});
bBack.addEventListener('click',function(){if(state==='kiln')setState('glazed');});
heatBtns.forEach(function(b){
  b.addEventListener('click',function(){
    if(state!=='kiln')return;
    var h=+b.getAttribute('data-h'),ok=(CLAYS[cur.clay]||CLAYS[0]).heat;
    heatPick=h;cur.fire=ok.indexOf(h)>=0?2:h<ok[0]?1:3;
    rawWet=0;if(mode==='free')logPiece();else judge();setState('fire');
  });
});
bNew.addEventListener('click',function(){
  if(state!=='shelf'||fade)return;
  fade={t:0,done:false,fn:newLump};
  bNew.hidden=true;
});
function toShelf(){
  scene=1;
  camS=makeCam(1,W/Hpx,cur.maxR);
  ang=cur.seed*1.7+1.1-Math.PI/2+.25;spin=0;spinV=0;
  bgCur=0;bgMix=0;renderBG(0);
  setState('shelf');
}
function newLump(){
  var old=potData();
  old.P.set(cur.P);old.Q.set(cur.Q);old.H=cur.H;old.foot=cur.foot;old.rimR=cur.rimR;old.maxR=cur.maxR;old.seed=cur.seed;old.glaze=cur.glaze=glaze;old.clay=cur.clay;old.fire=cur.fire;old.def=cur.def.slice();
  scene=0;bgCur=0;bgMix=0;
  renderBG(0);
  shelfPots.push(old);if(shelfPots.length>6)shelfPots.shift();
  renderBG(1);
  var list=slots(),to=list[list.length-1];
  ang=ang%(Math.PI*2);
  var a0=ang,ta=to.a;while(ta-a0>Math.PI)ta-=Math.PI*2;while(ta-a0<-Math.PI)ta+=Math.PI*2;
  to.a=ta;
  if(mq.matches){bgCur=1;}
  else flight={t:0,d:old,to:to,a0:a0};
  formN=(formN+1)%FORMS.length;
  var seed=cur.seed+1.93;
  cur=potData();cur.fire=0;cur.clay=clayPick;swapUsed=false;cur.seed=seed%6.283;cur.def=[.032+.012*Math.sin(seed*5),.016];
  shape=newShape(MOUND);
  rise={t:0,to:FORMS[formN]};
  drift={on:true,i:formN,t:0,from:{H:FORMS[formN].H,r:new Float32Array(FORMS[formN].r)}};
  glaze=-1;pour=0;rawWet=0;fired=0;heat=0;cooling=0;wet=1;wob=0;light=1;spin=4.2;dirty=true;
  setState('throw');
}

function update(dt){
  var red=mq.matches;
  time+=dt;stateT+=dt;
  var base=state==='throw'?4.2:state==='choose'?.55:state==='pour'?1.5:state==='glazed'||state==='kiln'?.5:state==='shelf'?.32:.3;
  if(red)base*=state==='throw'?.22:.4;
  if(state==='shelf'){
    if(!spinDrag){ang+=(base+spinV)*dt;spinV*=Math.exp(-dt*1.8);}
  }else{spin+=(base-spin)*(1-Math.exp(-dt*2.2));ang+=spin*dt;}
  var wantWet=state==='throw'?1:state==='choose'&&glaze<0?.3:0;
  wet+=(wantWet-wet)*(1-Math.exp(-dt*1.6));
  selA=Math.max(0,selA-dt*.45);
  wob*=Math.exp(-dt*(state==='throw'?.75:3));
  if(wob<.0004)wob=0;

  if(state==='throw'){
    var i;
    if(rise){
      rise.t+=dt/(red?3.4:2.4);
      var e=sm(0,1,Math.min(1,rise.t));
      shape.H=lerp(MOUND.H,rise.to.H,e);
      for(i=0;i<NS;i++)shape.r[i]=lerp(MOUND.r[i],rise.to.r[i],e);
      dirty=true;
      if(rise.t>=1){rise=null;drift.t=0;}
    }else if(drift.on){
      drift.t+=dt*(red?.35:1);
      var hold=3.5,dur=12;
      if(drift.t>hold){
        var q=clamp((drift.t-hold)/dur,0,1),ee=.5-.5*Math.cos(Math.PI*q);
        var nx=FORMS[(drift.i+1)%FORMS.length];
        shape.H=lerp(drift.from.H,nx.H,ee);
        for(i=0;i<NS;i++)shape.r[i]=lerp(drift.from.r[i],nx.r[i],ee);
        dirty=true;
        if(q>=1){drift.i=(drift.i+1)%FORMS.length;drift.t=0;drift.from={H:nx.H,r:new Float32Array(nx.r)};}
      }
    }
    if(drag)updateDrag(dt);
    if(pendingOn>0){
      pendingOn-=dt;
      var k=1-Math.exp(-dt*8);
      for(i=0;i<NS;i++){var s=pending[i]*k;shape.r[i]+=s;pending[i]-=s;}
      relax(Math.min(.06,dt*2));keepVolume(dt);dirty=true;
    }else if(!drag&&settle>0){
      settle-=dt;
      relax(Math.min(.05,dt*2));keepVolume(dt);dirty=true;
    }
    if(!drift.on&&!rise&&!drag&&soften(Math.min(.3,dt*3)))dirty=true;
  }else if(state==='pour'){
    var p=clamp((stateT-(red?0:.35))/2.6,0,1);
    pour=lerp(p,sm(0,1,p),.5);
    rawWet=1;
    if(p>=1)setState('glazed');
  }else if(state==='glazed'||state==='kiln'||(state==='choose'&&glaze>=0)){
    rawWet=Math.max(0,rawWet-dt*.42);
  }else if(state==='fire'){
    var t=stateT/(red?5.8:4.4)*4.4;
    var low=red?.28:.045;
    light=t<2.7?lerp(1,low,sm(0,.6,t)):lerp(low,1,sm(2.7,4.4,t));
    var up=clamp((t-.25)/1.55,0,1),down=1-clamp((t-2.35)/1.9,0,1);
    heat=Math.min(up,down)*(red?.82:1)*(HEATS[heatPick]?HEATS[heatPick].glow:1);
    if(!red&&heat>.9)heat*=.985+.015*Math.sin(time*21)*Math.sin(time*7.3);
    fired=t>2.05?1:0;
    /* too hot: the rim warps and the body goes oval as it softens */
    if(cur.fire===3&&t>1.4){var q=Math.min(1,dt*2.2);cur.def[0]=lerp(cur.def[0],.13,q);cur.def[1]=lerp(cur.def[1],.055,q);}
    cooling=sm(2.3,2.75,t);
    if(t>=4.4){light=1;heat=0;cooling=0;fired=1;setState('admire');}
  }else if(state==='admire'){
    if(stateT>1.5&&!fade)fade={t:0,done:false,fn:toShelf};
  }

  if(flight){
    flight.t+=dt/1.15;
    bgMix=sm(.72,1.06,flight.t);
    if(flight.t>=1.08){flight=null;bgCur=1;bgMix=0;}
  }
  if(fade){
    fade.t+=dt;
    if(!fade.done&&fade.t>=.4){fade.done=true;fade.fn();}
    if(fade&&fade.t>=.95)fade=null;
  }
  if(state==='throw'){orderT-=dt;if(orderT<=0){orderT=.3;showOrder();}}
  if(tipT>0){tipT-=dt;if(tipT<=0)hint.style.opacity='0';}
}

/* ---------- input ---------- */
var tap=null;
function hideHint(){if(!hinted){hinted=true;hint.style.opacity='0';}}
function backFromChoose(){
  if(glaze<0){pour=0;setState('throw');}
  else setState('glazed');
}
cv.addEventListener('pointerdown',function(e){
  kbd=false;e.preventDefault();
  if(fade||e.button>0)return;
  if(state==='throw'){
    if(drag)return;
    var p=pointerWorld(e);
    if(p[1]<-.75||p[1]>shape.H+.95||Math.abs(p[0])>2.6)return;
    stopLife();pending.fill(0);pendingOn=0;selA=0;
    if(tool==='needle'){hideHint();if(!cutAt(p[1])){wob=Math.min(.08,wob+.02);wobA=time;}return;}
    var side=p[0]>=0?1:-1,d=catmull(shape.r,clamp(p[1]/shape.H,0,1))-Math.abs(p[0]);
    drag={id:e.pointerId,fx:p[0],fy:p[1],tx:p[0],ty:p[1],cx:e.clientX,cy:e.clientY,side:side,
      off:clamp(d,-.6,.6),near:Math.abs(d)<.32,vert:0,moved:false,r0:new Float32Array(shape.r)};
    K=shape.H*meanP();
  }else if(state==='shelf'){
    spinDrag={id:e.pointerId,x:e.clientX,t:performance.now()};spinV=-.32;
  }else if(state==='choose'){
    tap={id:e.pointerId,x:e.clientX,y:e.clientY};
  }
  try{cv.setPointerCapture(e.pointerId);}catch(err){}
});
cv.addEventListener('pointermove',function(e){
  if(drag&&e.pointerId===drag.id&&state==='throw'){
    var p=pointerWorld(e);
    drag.tx=p[0];drag.ty=p[1];
    if(!drag.moved&&Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)>5){drag.moved=true;hideHint();}
    if(drag.moved&&drag.near)drag.off*=.9;
  }else if(!drag&&state==='throw'&&tool==='needle'&&e.pointerType!=='touch'){
    var q=pointerWorld(e);
    if(q[1]>0&&q[1]<shape.H+.3&&Math.abs(q[0])<2.6){selU=clamp(q[1]/shape.H,.05,1);selA=1.3;}
  }else if(spinDrag&&e.pointerId===spinDrag.id){
    var now=performance.now(),dx=(e.clientX-spinDrag.x)/Math.min(cssW,cssH)*4.2;
    var el=Math.max(.008,(now-spinDrag.t)/1000);
    ang+=dx;spinV=clamp(dx/el,-9,9)-.32;
    spinDrag.x=e.clientX;spinDrag.t=now;
  }
});
function release(e){
  if(drag&&e.pointerId===drag.id){drag=null;settle=.8;}
  if(spinDrag&&e.pointerId===spinDrag.id){
    if(performance.now()-spinDrag.t>90)spinV=-.32;
    spinDrag=null;
  }
  if(tap&&e.pointerId===tap.id){
    if(e.type==='pointerup'&&state==='choose'&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<10)backFromChoose();
    tap=null;
  }
}
cv.addEventListener('pointerup',release);
cv.addEventListener('pointercancel',release);
cv.addEventListener('lostpointercapture',release);
cv.addEventListener('contextmenu',function(e){e.preventDefault();});

window.addEventListener('keydown',function(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  kbd=true;
  var k=e.key,arrow=k.indexOf('Arrow')===0,i;
  if(shopOpen||galOpen){
    var dl=shopOpen?shopEl:galEl;
    if(k==='Escape'){e.preventDefault();if(shopOpen)closeShop();else closeGallery();}
    else if(k==='Tab'){
      var fs=[].slice.call(dl.querySelectorAll('button:not(:disabled)')),ix=fs.indexOf(document.activeElement);
      if(fs.length){e.preventDefault();fs[(ix+(e.shiftKey?-1:1)+fs.length)%fs.length].focus();}
    }
    return;
  }
  if(arrow)e.preventDefault();
  if(fade)return;
  if(k==='Enter'){
    var a=document.activeElement;
    if(a&&a.tagName==='BUTTON')return;
    e.preventDefault();
    var b=state==='throw'?bGlaze:state==='glazed'?bFire:state==='shelf'?bNew:null;
    if(state==='kiln'){heatBtns[1].focus();return;}
    if(b){b.focus();b.click();}else if(state==='choose')tileBtns[0].focus();
    return;
  }
  if(k==='Escape'&&state==='choose'){backFromChoose();return;}
  if(k==='Escape'&&state==='kiln'){setState('glazed');return;}
  if((k==='g'||k==='G')&&(state==='throw'||state==='shelf')){openGallery();return;}
  if(state==='throw'&&!arrow){
    var ti='1234'.indexOf(k);
    if(ti>=0){setTool(TOOLS[ti].id);return;}
    if(k==='c'||k==='C'){nextClay();return;}
    if(k==='s'||k==='S'){openShop();return;}
    if(k==='m'||k==='M'){setMode(mode==='free'?'orders':'free');return;}
  }
  if(!arrow)return;
  if(state==='throw'){
    stopLife();hideHint();
    var dir=(k==='ArrowUp'||k==='ArrowRight')?1:-1;
    if(k==='ArrowUp'||k==='ArrowDown'){
      if(e.shiftKey){
        var nh=clamp(shape.H+dir*.09,.72,2.5),f=Math.pow(shape.H/nh,.32);
        if(nh===shape.H&&dir>0){wob=Math.min(.09,wob+.025);wobA=time;}
        for(i=0;i<NS;i++)shape.r[i]*=i<5?lerp(1,f,i/5):f;
        shape.H=nh;K=nh*meanP();relax(0);settle=.3;dirty=true;
      }else selU=clamp(selU+dir*.1,.05,1);
    }else if(tool==='needle'){
      if(!cutAt(selU*shape.H)){wob=Math.min(.08,wob+.025);wobA=time;}
    }else if(tool==='rib'||tool==='comb'){
      for(i=0;i<NS;i++){var w2=kernel(i,selU);shape.ridge[i]=tool==='rib'?Math.max(.03,shape.ridge[i]-w2*.25):Math.min(2.2,shape.ridge[i]+w2*w2*.35);}
      dirty=true;
    }else{
      if(pendingOn<=0)K=shape.H*meanP();
      var now=catmull(shape.r,selU);
      if((dir>0&&now>1.2)||(dir<0&&now<.3)){wob=Math.min(.1,wob+.035);wobA=time;}
      for(i=0;i<NS;i++){var w=kernel(i,selU);pending[i]+=dir*.08*w;shape.ridge[i]=Math.max(shape.ridge[i],Math.min(1,shape.ridge[i]+w*.12));}
      pendingOn=.8;
    }
    selA=3;
  }else if(state==='choose'){
    var vis=tileBtns.filter(function(b){return !b.hidden;}),j=vis.indexOf(document.activeElement);
    var step=(k==='ArrowLeft'||k==='ArrowUp')?-1:1;
    vis[j<0?0:(j+step+vis.length)%vis.length].focus();
  }else if(state==='shelf'){
    if(k==='ArrowLeft')spinV-=1.6;else if(k==='ArrowRight')spinV+=1.6;
  }
});

/* ---------- loop ---------- */
var raf=0,last=null,acc=0,cnt=-20,before=0,oldQ=1,holdUntil=0,lost=false;
/* average 30 frames; lower the resolution if slow, and go back if that did not help (e.g. a 30 fps battery saver) */
function pace(s,now){
  if(s<=0||s>.6||state==='fire'||flight||fade)return;
  if(++cnt<=0)return;
  acc+=s;if(cnt<30&&acc<2)return;
  var avg=acc/cnt;acc=0;cnt=0;
  if(before){
    var helped=avg<before*.9;before=0;
    if(!helped){scaleQ=oldQ;holdUntil=now+20000;sizeCanvas();cnt=-5;return;}
  }
  if(avg>.022&&scaleQ>.62&&now>holdUntil){before=avg;oldQ=scaleQ;scaleQ*=.82;sizeCanvas();cnt=-5;}
}
function frame(now){
  raf=requestAnimationFrame(frame);
  var raw=last===null?.016:(now-last)/1000;last=now;
  var dt=clamp(raw,0,.05);
  resize(false);
  update(dt);
  pace(raw,now);
  render();
}
function start(){if(!raf&&!lost&&!document.hidden){last=null;raf=requestAnimationFrame(frame);}}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
document.addEventListener('visibilitychange',function(){
  if(document.hidden){stop();drag=null;spinDrag=null;}else start();
});
cv.addEventListener('webglcontextlost',function(e){e.preventDefault();lost=true;stop();});
cv.addEventListener('webglcontextrestored',function(){
  lost=false;initGL();scene_=null;tmp=null;bg=[null,null];dirty=true;flight=null;
  resize(true);start();
});

try{
  initGL();
  resize(true);
  showClay();showOrder();
  render();
}catch(err){
  if(window.console)console.warn(err);
  fail();return;
}
start();
})();

}

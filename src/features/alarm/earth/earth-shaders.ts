/** WebGL 2 shaders for the Earth. The canvas is drawn by `earth-renderer.ts`. */

/** A rectangle given in clip space, so only the pixels around the Earth are worked out. */
export const BOX_VERTEX = /* glsl */ `#version 300 es
in vec2 p;uniform vec4 box;void main(){gl_Position=vec4(mix(box.xy,box.zw,p),0,1);}`;

/** Turns the flat maps into cube maps, so there is no seam and no pinching at the poles. */
export const CUBE_MAP_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;uniform sampler2D a,b;uniform int face,mode;uniform float n;out vec4 o;
void main(){vec2 s=gl_FragCoord.xy/n*2.-1.;vec3 d=face==0?vec3(1,-s.y,-s.x):face==1?vec3(-1,-s.y,s.x):face==2?vec3(s.x,1,s.y):face==3?vec3(s.x,-1,-s.y):face==4?vec3(s.x,-s.y,1):vec3(-s.x,-s.y,-1);d=normalize(d);
vec2 u=vec2(atan(d.y,d.x)/6.2831853+.5,.5-asin(d.z)/3.14159265);vec4 A=textureLod(a,u,0.),B=textureLod(b,u,0.);o=mode==0?vec4(A.rgb,B.r):mode==1?vec4(A.r,B.rgb):vec4(A.r);}`;

/** Grass, sea, clouds, shadows, air and city lights, worked out for every pixel. */
export const EARTH_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;precision highp samplerCube;
uniform samplerCube A,B,N,G;uniform vec2 C;uniform float R,ex,drift,lod,ga,ready,nt,city,ll,calm;uniform mat3 M;uniform vec3 sunD,sunC,keyD,keyC,rimD,rimC,sky,glow,sun2;out vec4 o;
const float HT=.05,D=7.6;
float H(vec3 p,float l){return HT*textureLod(A,p,l).a;}
vec3 tone(vec3 c){c*=exp2(ex);float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p>.76){float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;c=mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float shade(vec3 p,vec3 l,float s){float k=1.,t=.0035*(.7+.6*s);for(int i=0;i<9;i++){vec3 q=p+l*t;float g=length(q)-1.-H(q,lod+1.);k=min(k,1.+g*110./(1.+float(i)*.5));if(length(q)>1.047)break;t*=1.48;}return clamp(k,0.,1.);}
/* the colour of city light, from dim to bright, measured from the reference picture */
vec3 lamp(float x){vec3 c=vec3(1.,.44+.33*x,.13+.33*x*x)*min(x,1.);return mix(c,vec3(1.,.90,.68),smoothstep(1.,1.8,x));}
/* keeps evening colours between gold and blue, never pink or purple */
vec3 clean(vec3 c,float w,float b){float g=c.r>c.b?c.b+w*(c.r-c.b):c.r+b*(c.b-c.r);return vec3(c.r,mix(c.g,max(c.g,g),calm),c.b);}
/* the thin blue line of air around the Earth, and its short fade into black space */
vec3 air(float q){float x=q-1.;return x>0.?vec3(.50,.62,.72)*exp(-x*x*14000.)+vec3(.075,.17,.29)*exp(-x*21.)+vec3(.012,.018,.03)*exp(-x*5.):vec3(.50,.62,.72)*exp(x*44.)+vec3(.075,.17,.29)*exp(x*11.);}
/* small separate lamps, more of them where the satellite map is bright */
float spark(vec3 d,float n,float p){vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*d*n;q+=.9*sin(q.yzx*.71+1.3)+.5*sin(q.zxy*1.37);float o=0.,r=max(.27,.85*n/R);
 for(int i=0;i<2;i++){vec3 w=q+float(i)*vec3(.5,.37,.61),c=floor(w),f=w-c;c+=float(i)*57.;vec3 h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453);o=max(o,(1.-smoothstep(r*.3,r,length(f-.24-.52*h)))*step(fract(h.x*7.+h.y*13.),p*.8)*(.3+.7*h.z*h.z));}return o;}
void main(){
 vec2 q=(gl_FragCoord.xy-C)/R;float qr=length(q);
 float TL=1.03/sqrt(D*D-1.03*1.03);vec3 ro=M*vec3(0,0,D),rd=M*normalize(vec3(q*TL,-1));
 float hs=.55+.45*dot(q/max(qr,.01),normalize(sun2.xy+1e-4));float hal=ga*hs*(exp(-max(qr-.968,0.)*9.)*.55+exp(-max(qr-.968,0.)*3.4)*.35)*smoothstep(1.62,1.1,qr);vec4 back=vec4(glow*hal,hal);
 float up=dot(q/max(qr,.01),vec2(-.52,.854)),edge=smoothstep(-.12,.85,up);
 edge*=smoothstep(.95,1.,nt);
 if(nt>0.){vec3 a=air(qr+.024)*edge;back=mix(back,vec4(a,max(a.b,a.r)),nt);}

 float b=dot(ro,rd),k=b*b-D*D,d1=k+1.045*1.045,d0=k+1.;
 if(d1<0.){o=back*ready;return;}
 bool sea=d0>0.;float t=-b-sqrt(d1),end=sea?-b-sqrt(d0):-b+sqrt(d1),px=1.05/R,last=t,mg=9.,mt=t;bool hit=false;t+=px*hash(gl_FragCoord.xy)*.5;
 for(int i=0;i<56;i++){if(t>end)break;vec3 p=ro+rd*t;float h=H(p,lod),g=length(p)-1.-h;if(g<mg){mg=g;mt=t;}if(g<0.){hit=true;break;}last=t;t+=max(g*.6,px*.55);}
 float al=1.;
 if(hit){float a=last,c=t;for(int i=0;i<5;i++){float m=.5*(a+c);vec3 p=ro+rd*m;if(length(p)-1.-H(p,lod)<0.)c=m;else a=m;}t=c;}
 else if(!sea){al=1.-smoothstep(0.,px*1.6,mg);if(al<=0.){o=back*ready;return;}t=mt;hit=true;}
 vec3 p=ro+rd*t,d=normalize(p),V=-rd,col;vec4 tx=textureLod(A,p,lod);
 if(hit&&tx.a<.05)hit=false;
 float J=hash(gl_FragCoord.xy+7.);
 if(hit){
  vec3 u=normalize(cross(vec3(.001,.002,1),d)),v=cross(d,u);float e=.0024,E=.02;
  vec2 g1=vec2(H(d+u*e,lod)-H(d-u*e,lod),H(d+v*e,lod)-H(d-v*e,lod))/(2.*e),g2=vec2(H(d+u*E,4.)-H(d-u*E,4.),H(d+v*E,4.)-H(d-v*E,4.))/(2.*E);
  vec3 n=normalize(d-(u*g1.x+v*g1.y)*.50-(u*g2.x+v*g2.y)*.70);
  vec3 al2=pow(tx.rgb,vec3(2.2));al2=mix(al2,mix(vec3(dot(al2,vec3(.3,.59,.11))),al2,.30)*vec3(1.16,1.,.94),nt);float sh=shade(p+d*.0012,sunD,J);
  float tip=smoothstep(.45,.85,tx.a);
  float s=clamp((dot(n,sunD)+.22)/1.22,0.,1.)*mix(.10,1.,sh),ke=clamp((dot(n,keyD)+.3)/1.3,0.,1.)*mix(.45,1.,sh),ri=max(dot(n,rimD),0.);
  col=al2*(sky*(.65+.35*dot(n,d))+sunC*s+keyC*ke*.62+rimC*ri)*mix(.42,1.,smoothstep(.05,.62,tx.a))*(.80+.34*tip);
  col+=al2*sunC*pow(clamp(dot(rd,sunD)*.5+.5,0.,1.),4.)*.35*sh;
 }else{
  t=-b-sqrt(max(d0,0.));p=ro+rd*t;d=normalize(p);vec3 c2=textureLod(B,d,0.).gba;float nv=max(dot(d,V),0.),x=c2.b*.35;
  /* one deep blue right up to the land, with only soft, slow changes in the open sea */
  vec3 a=mix(vec3(0,.085,.25),vec3(0,.19,.42),smoothstep(.12,.30,x));
  a=mix(a,vec3(.03,.36,.62),pow(1.-nv,2.2)*.45*(1.-calm));
  a=mix(a,vec3(.006,.010,.021)+a*.018,nt);
  float sh=shade(p+d*.0004,sunD,J);vec3 cs=d+sunD*.011;float ca=drift;mat2 r2=mat2(cos(ca),-sin(ca),sin(ca),cos(ca));cs.xy=r2*cs.xy;sh*=1.-.5*textureLod(B,cs,1.).r;
  float s=max(dot(d,sunD),0.)*mix(.12,1.,sh),ke=clamp((dot(d,keyD)+.15)/1.15,0.,1.)*mix(.55,1.,sh);
  vec3 rf=reflect(rd,d);float F=.03+.6*pow(1.-nv,5.);
  col=a*(sky+sunC*s*.9+keyC*ke*.7+rimC*max(dot(d,rimD),0.));
  col+=(sky*F*1.1+rimC*pow(1.-nv,5.)*.25)*(1.-.85*nt)*.3*(1.-.7*calm);
 }
 float cover=0.;
 float dc=k+1.0055*1.0055;
 if(dc>0.){float tc=-b-sqrt(dc);if(tc<t){vec3 c=normalize(ro+rd*tc),w=c;mat2 r2=mat2(cos(drift),-sin(drift),sin(drift),cos(drift));w.xy=r2*w.xy;float m=textureLod(B,w,0.).r,m2=textureLod(B,w+vec3(r2*sunD.xy,sunD.z)*.012,1.).r;float s=clamp((dot(c,sunD)+.15)/1.15,0.,1.);
  vec3 cc=vec3(.93,.96,1.)*(sky*1.05+sunC*s*(1.-.35*m2)*mix(.35,1.,shade(c*1.0055,sunD,J))*.62+keyC*max(dot(c,keyD),0.)*.4+rimC*max(dot(c,rimD),0.)*.5);col=mix(col,cc,m*mix(.96,.80,nt));cover=m;}}
 float nv=max(dot(d,V),0.);col+=mix(glow*glow*pow(1.-nv,4.)*(hit?.05:.03)*ga*(.4+.6*max(dot(d,sunD)*.5+.5,0.)),vec3(0.),nt);
 vec3 c=tone(max(col,0.));
 if(city>0.){float w=max(nv,.12),l=textureLod(N,d,max(0.,ll-.45+.5*log2(1./w))).r,g=textureLod(G,d,0.).r;g*=g;
  float tuft=hit?.62+.38*smoothstep(.35,.9,tx.a):.4,s=pow(l,.6),p=clamp(s*.75+g*.8+max(sqrt(g)-.06,0.)*.55,0.,.93),k=hit?spark(d,150.,p)+.7*spark(d.yzx,235.,p)*smoothstep(150.,330.,R):0.,x=(.40*s*tuft+1.05*k*(.34+p*.9)+.26*g+.34*s*s*g)*1.14*city;
  vec3 e=lamp(x)*(1.-.82*cover)+vec3(1.,.46,.13)*g*city*(hit?.14:.12)*(1.-.4*cover);e*=smoothstep(.02,.22,nv);
  c=1.-(1.-c)*(1.-clamp(e,0.,1.));}
 if(nt>0.){vec3 a=air(hit?qr:qr+.024)*edge*nt;c=1.-(1.-c)*(1.-a);}
 if(calm>0.)c=clean(c,.46,.30);o=(vec4(c*al,al)+back*(1.-al))*ready;}`;

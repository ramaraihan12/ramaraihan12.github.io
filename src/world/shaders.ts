// Every surface's light was path-traced ahead of time, one image per lamp group. The shaders only add the groups up.
export const head = (ldr: boolean) => `#version 300 es
precision highp float; precision highp sampler2D;
uniform mat4 uVP; uniform vec3 uCam; uniform vec4 uGrid, uBike; uniform vec3 uFlash; uniform float uT, uMirror; uniform sampler2D tSky;
/* how much picture a metre fills at distance 1, whichever way the camera looks */
float tall(){ return length(vec3(uVP[0][1],uVP[1][1],uVP[2][1])); }
float broad(){ return length(vec3(uVP[0][0],uVP[1][0],uVP[2][0])); }
float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec2 skyUV(vec3 d){ float e=max(asin(clamp(d.z,-1.,1.)),0.)/1.11701; return vec2((atan(d.x,d.y)+.297)/1.95477*.5+.5,(-.65+sqrt(.4225+1.4*e))/.7); }
vec3 dec(vec3 c){ c*=c; return c*mix(vec3(.62,.66,.78),vec3(1.05,.92,.82),smoothstep(.12,.55,c.r-c.b*.55)); }
vec3 haze(vec3 d){ return dec(textureLod(tSky,skyUV(normalize(vec3(d.xy,.05))),5.).rgb)*.46+vec3(.030,.018,.010)*uGrid.z+uFlash*.10; }
// the power: uGrid is since when, which way (1 on, -1 off), how amber the sky is, and where the visitor stood when it turned.
// Out it goes from there up the street and over the hill, house by house. Back it comes the other way round (delayAt() in index.ts).
float grid(float delay){ float a=smoothstep(delay,delay+.10,uGrid.x); return uGrid.y>0.?a*(1.-.6*step(delay+.17,uGrid.x)*step(uGrid.x,delay+.24)):1.-a; }
float gridAt(float y){ float r=min(9.,floor(abs(y-uGrid.w)/8.4)); return grid(uGrid.y>0.?1.4+(9.-r)*.1:.2+r*.14); }
vec3 fog(vec3 c,vec3 p){ vec3 d=p-uCam; float l=length(d); float f=1.-exp(-l*.0036-smoothstep(22.,-6.,p.z)*max(0.,l-50.)*.0026); return mix(c,haze(d),clamp(f,0.,.9)); }
vec3 bike(vec3 p){ if(uBike.w<=0.)return vec3(0.); vec3 d=p-uBike.xyz; float l=length(d); d/=l; vec3 t=p-uBike.xyz-vec3(0.,1.40,-.25); return vec3(1.,.90,.70)*uBike.w*smoothstep(.62,.99,dot(d,vec3(-.06,-.995,-.085)))/(1.+l*l*.06)*smoothstep(13.,5.,l)+vec3(1.,.045,.02)*uBike.w*.42*smoothstep(-.1,.5,t.y)/(1.+dot(t,t)*1.6); }
vec3 octo(vec2 e){ e=e*2.-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
vec3 wet(vec3 n,vec3 w,float g){ vec3 v=normalize(w-uCam); float k=1.-max(0.,dot(-v,n)); vec3 r=reflect(v,n); r.z=max(r.z,.02); return dec(textureLod(tSky,skyUV(r),3.).rgb)*(.05+.95*k*k*k*k)*g*(.25+.75*smoothstep(.0,.35,n.z)); }
vec4 put(vec3 c){ return vec4(${ldr ? "sqrt(clamp(c/6.,0.,1.))" : "c"},1.); }
${ldr ? "vec4 glow(vec3 c){ return vec4(sqrt(clamp(c/6.,0.,1.))*.8,0.); }" : "vec4 glow(vec3 c){ return vec4(c,0.); }"}
`;
const SWAY = `vec3 sway(vec3 p,float s){ if(s<=0.)return p; float a=uT*1.1+p.x*1.7+p.y*2.3; return p+vec3(sin(a)*.045,cos(a*.83+1.)*.035,sin(a*1.4)*.012)*s*(.7+.6*sin(uT*.23+p.y)); }`;
// people: every vertex follows two of fifteen bones. A thing that moves as one piece has a single bone.
const SKIN = `layout(location=5) in vec3 aJ; uniform mat4 uB[15]; mat4 skin(){ return uB[int(aJ.x*255.+.5)]*aJ.z+uB[int(aJ.y*255.+.5)]*(1.-aJ.z); }`;
export const src = {
  atlasV: `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aE; layout(location=3) in vec2 aU; uniform vec3 uLo,uHi; out vec2 u; out vec3 w,n; flat out vec3 e;
void main(){ w=mix(uLo,uHi,aP); u=aU; e=aE.xyz; n=octo(aN); vec3 p=w; if(uMirror>0.)p.z=-p.z; gl_Position=uVP*vec4(p,1.); }`,
  atlasF: `in vec2 u; in vec3 w,n; flat in vec3 e; uniform sampler2D tA,tL; uniform vec3 uLS[4],uEm[6]; out vec4 o;
void main(){ if(uMirror>0.&&w.z<.0)discard; vec3 al=texture(tA,u).rgb; al*=al; vec4 l=texture(tL,u); l*=l; float g=gridAt(w.y); vec3 N=normalize(n);
 float wetness=e.z;
 /* the pavement: slabs that never lie quite level, so each holds its own bit of sky */ if(N.z>.97&&w.z>.095&&w.z<.107&&abs(w.x)>3.4&&abs(w.x)<5.){ vec2 q=w.xy*2.5; q.y+=.5*mod(floor(q.x),2.); vec2 id=floor(q), f=abs(fract(q)-.5); float px=max(fwidth(w.x),fwidth(w.y))*2.5, far=smoothstep(.45,.12,px), h=hash(id.x*7.3+id.y*3.1), h2=hash(id.x*1.7+id.y*11.9+4.), j=smoothstep(.455-px,.475+px*.3,max(f.x,f.y))*far; al*=mix(1.,.62+.62*h,far)*(1.-.62*j); N=normalize(N+vec3(h-.5,h2-.5,0.)*.11*far); wetness*=mix(.55,.22+.75*h2*h2,far)*(1.-.8*j); }
 vec3 a=uLS[2]*l.z; a*=1.25/(1.+max(a.g,a.r)*.85); vec3 E=uLS[0]*l.x+uLS[1]*l.y*g+a+uLS[3]*l.w+uFlash*l.x+bike(w)*max(.15,-N.y); vec3 c=al*E+wet(N,w,wetness)*l.x*.9;
 int i=int(e.x*255.+.5); if(i>0) c+=al*uEm[i]*e.y*16.*(i==1?g*(.6+.5*hash(floor(w.y*.31)+floor(w.x))):1.); o=put(fog(c,w)); }`,
  vertV:
    SWAY +
    `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aE; layout(location=3) in vec3 aC; layout(location=4) in vec4 aL; uniform vec3 uLo,uHi,uLS[4],uEm[6]; out vec3 c,n,w; out float g_; flat out float rim_;
void main(){ rim_=aE.z>.97?1.:0.; w=sway(mix(uLo,uHi,aP),aE.w); n=octo(aN); vec3 al=aC*aC; vec4 l=aL*aL; float g=gridAt(w.y); c=al*(uLS[0]*l.x+uLS[1]*l.y*g+uLS[2]*l.z+uLS[3]*l.w+uFlash*l.x+bike(w)*max(.15,-n.y)); int i=int(aE.x*255.+.5); if(i>0)c+=al*uEm[i]*aE.y*16.*(i==1?g:1.); g_=aE.z*l.x; vec3 p=w; if(uMirror>0.)p.z=-p.z; gl_Position=uVP*vec4(p,1.); }`,
  vertF: `in vec3 c,n,w; in float g_; flat in float rim_; out vec4 o; void main(){ if(uMirror>0.&&w.z<.0)discard; vec3 N=normalize(n); vec3 k=vec3(0.); if(g_>.01){ if(rim_>.5){ vec3 v=normalize(uCam-w); float r=1.-max(0.,dot(N,v)); k=dec(textureLod(tSky,skyUV(normalize(vec3(-v.xy,.12))),5.).rgb)*r*r*r*(.35+.65*smoothstep(-.6,.5,N.z))*rim_*1.1; } else k=wet(N,w,g_*.8); } o=put(fog(c+k,w)); }`,
  // the same light, on somebody who moves
  manV:
    SKIN +
    `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aE; layout(location=3) in vec3 aC; layout(location=4) in vec4 aL; uniform vec3 uLo,uHi,uLS[4],uEm[6]; out vec3 c,n,w; out float g_; flat out float rim_;
void main(){ rim_=aE.z>.97?1.:0.; mat4 M=skin(); w=(M*vec4(mix(uLo,uHi,aP),1.)).xyz; n=normalize(mat3(M)*octo(aN)); vec3 al=aC*aC; vec4 l=aL*aL; float g=gridAt(w.y); c=al*(uLS[0]*l.x+uLS[1]*l.y*g+uLS[2]*l.z+uLS[3]*l.w+uFlash*l.x+bike(w)*max(.15,-n.y)); int i=int(aE.x*255.+.5); if(i>0)c+=al*uEm[i]*aE.y*16.*(i==1?g:1.); g_=aE.z*l.x; vec3 p=w; if(uMirror>0.)p.z=-p.z; gl_Position=uVP*vec4(p,1.); }`,
  // things that move carry no baked light: they borrow the sky, the lamps they pass, and the place they stand at
  partV:
    SKIN +
    `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aE; layout(location=3) in vec3 aC; layout(location=4) in vec4 aL; uniform vec3 uLo,uHi,uSkyL,uP1[4],uC1[4]; uniform vec3 uWind; uniform float uGlow; out vec3 c,n,w; out float g_; flat out float rim_;
void main(){ rim_=uGlow>.5?aE.z:1.; mat4 M=skin(); vec3 l0=mix(uLo,uHi,aP); vec4 q=M*vec4(l0,1.); w=q.xyz; n=normalize(mat3(M)*octo(aN)); if(aE.w>0.){ float f=sin(l0.x*6.+uT*17.)*.65+sin(l0.y*4.-uT*23.+l0.x*3.)*.35; w+=(uWind*(.55+.45*f)+vec3(.5,0.,1.)*f*.055)*aE.w; n=normalize(n+vec3(.25,.5,.2)*f*aE.w); }
 float ao=aL.x*aL.x*1.25; vec3 E=(uSkyL*(.55+.45*n.z)*(.75+.35*dot(n,vec3(.25,.96,.05)))+uFlash)*ao; for(int i=0;i<4;i++){ vec3 d=uP1[i]-w; float l=length(d); E+=uC1[i]*max(0.,dot(n,d/l)*.85+.15)/(1.+l*l*.22)*(.35+.65*ao); } if(uGlow<.5)E+=bike(w)*max(.1,-n.y); vec3 al=aC*aC; c=al*E; int k=int(aE.x*255.+.5); if(k>0)c+=al*aE.y*16.*uGlow; g_=aE.z*(.2+.8*ao); vec3 p=w; if(uMirror>0.)p.z=-p.z; gl_Position=uVP*vec4(p,1.); }`,
  // wet paint: the lamps it passes run along it
  partF: `in vec3 c,n,w; in float g_; flat in float rim_; uniform vec3 uP1[4],uC1[4]; out vec4 o; void main(){ if(uMirror>0.&&w.z<.0)discard; vec3 N=normalize(n), v=normalize(uCam-w); if(dot(N,v)<0.)N=-N; float r=1.-max(0.,dot(N,v)); vec3 k=dec(textureLod(tSky,skyUV(normalize(vec3(-v.xy,.12))),5.).rgb)*r*r*r*(.35+.65*smoothstep(-.6,.5,N.z))*rim_*rim_*.95; vec3 R=reflect(-v,N); for(int i=0;i<4;i++){ vec3 d=uP1[i]-w; float l=length(d); float s=max(0.,dot(R,d/l)); k+=uC1[i]*(pow(s,90.)*2.2+pow(s,14.)*.10)*g_*g_/(1.+l*l*.12); } k+=dec(textureLod(tSky,skyUV(vec3(R.xy,max(R.z,.02))),2.).rgb)*(.04+.5*r*r*r*r)*g_*smoothstep(-.1,.3,R.z); o=put(fog(c+k,w)); }`,
  farV: `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec3 aK; layout(location=3) in vec3 aI; layout(location=4) in vec4 aJ; layout(location=5) in vec2 aS; uniform vec3 uSkyL; uniform vec4 uAsk[13]; uniform float uAsking,uWalk; out vec3 c; out float wz;
const vec3 W[8]=vec3[8](vec3(.27,.57,.38),vec3(.68,.38,.10),vec3(.69,.28,.24),vec3(.16,.37,.51),vec3(.21,.42,.12),vec3(.62,.59,.49),vec3(.70,.68,.60),vec3(.40,.32,.55)); const vec3 R[5]=vec3[5](vec3(.27,.075,.036),vec3(.18,.055,.026),vec3(.31,.10,.050),vec3(.14,.155,.165),vec3(.21,.065,.034));
void main(){ vec3 l=aP*3.-1.; float y=aJ.x*6.28319, sx=aJ.y*12.75, sz=aJ.z*12.75; vec2 cs=vec2(cos(y),sin(y)); vec3 q=vec3(l.xy*sx,l.z*sz); q.xy=vec2(q.x*cs.x-q.y*cs.y,q.x*cs.y+q.y*cs.x); vec3 w=aI*65535./vec3(80.,80.,400.)-vec3(400.,200.,50.)+q; vec3 n=octo(aN); n.xy=vec2(n.x*cs.x-n.y*cs.y,n.x*cs.y+n.y*cs.x);
 int col=int(aJ.w*255.+.5); float sd=aS.x*255., id=aS.y*255., kind=aK.x*255./40.; float sk=aK.y*aK.y, po=aK.z*aK.z; vec2 bk=floor(w.xy/19.); float bd=min(1.2,floor(length(w.xy-vec2(0.,uGrid.w))/26.)*.12), bh=.24*hash(bk.x*7.+bk.y*13.), g=grid(bh+(uGrid.y>0.?1.2-bd:1.1+bd));
 vec3 al=kind<.5?W[col>>4]:kind<1.5?R[col&15]:kind>3.5?mix(vec3(.030,.066,.020),vec3(.075,.105,.028),hash(sd)):vec3(.10,.095,.085); al*=.75+.4*hash(sd*3.1);
 vec3 E=uSkyL*sk*(.72+.5*max(0.,dot(n,vec3(.40,.90,.1))))+uFlash*sk; float lit=step(.28,hash(sd*1.7)); vec3 warm=mix(vec3(1.,.55,.20),vec3(.78,1.,.88),step(.72,hash(sd*5.3))); vec3 pc=E*al+al*warm*po*g*lit*1.25;
 if(kind>1.5&&kind<2.5){ /* people come home: more windows the further you've walked */ float on=smoothstep(0.,.012,hash(sd*2.3+floor(l.x*7.)+floor(l.z*2.6)*3.)-mix(.56,.32,uWalk)); pc=mix(E*.05,warm*1.5*(.5+.6*hash(sd*9.)),on*g); if(uGrid.y<0.) pc+=vec3(1.,.42,.12)*.5*on*step(hash(sd*4.1),.22)*smoothstep(0.,.8,uGrid.x-3.2-4.*hash(sd*6.7)); }
 if(id>.5&&uAsking>0.){ int i=int(id+.5)-1; float s=uAsk[i>>2][i&3]; pc=mix(pc,(kind>1.5&&kind<2.5?vec3(1.,.80,.42)*3.6*s:(al*.9+.05)*vec3(1.,.72,.36)*1.35)*s*s+pc*(kind>1.5&&kind<2.5?.025:.3),uAsking); } else if(kind<2.5) pc*=1.-uAsking*(kind>1.5?.95:.62);
 c=fog(pc,w); if(kind>1.5&&kind<2.5)c=mix(c,pc,.45); wz=w.z; if(uMirror>0.)w.z=-w.z; gl_Position=uVP*vec4(w,1.); }`,
  farF: `in vec3 c; in float wz; out vec4 o; void main(){ if(uMirror>0.&&wz<-.1)discard; o=put(c); }`,
  terV: `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform vec3 uSkyL; out vec3 c; out float wz; void main(){ float k=hash(floor(aP.x*.3)+floor(aP.y*.3)*7.); vec3 al=mix(vec3(.028,.052,.018),vec3(.060,.085,.028),k); c=fog(al*(uSkyL*(.7+.3*aN.z)+uFlash),aP); vec3 p=aP; wz=p.z; if(uMirror>0.)p.z=-p.z; gl_Position=uVP*vec4(p,1.); }`,
  skyV: `out vec2 q; void main(){ q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(q,.99999,1.); }`,
  skyF: `in vec2 q; uniform vec3 uR,uU,uF; uniform vec4 uP; uniform sampler2D tGlow; out vec4 o; vec3 S(vec2 u){ return dec(textureLod(tSky,u,0.).rgb); }
void main(){ vec3 d=normalize(uF+uR*(q.x+uP.z)*uP.x+uU*(q.y+uP.w)*uP.y); if(uMirror>0.)d.z=-d.z; vec2 u=skyUV(d); float up=smoothstep(.20,.42,u.y); /* clouds creep, the mountain stays */ float a=fract(uT*.006), b=fract(a+.5); vec2 f=vec2(.030,.004)*up; vec3 c=mix(S(u+f*(a-.5)),S(u+f*(b-.5)),abs(a*2.-1.));
 float g=textureLod(tGlow,u+f*(a-.5)*.0,0.).r; c+=vec3(1.,.56,.24)*g*.34*uGrid.z; c+=uFlash*(.25+1.5*g); c=mix(haze(d),c,smoothstep(-.03,.02,d.z)); o=put(c); }`,
  roadV: `uniform vec3 uRd; out vec3 w; out vec2 u; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); w=vec3(mix(-uRd.z,uRd.z,q.x),mix(uRd.x,uRd.y,q.y),0.); u=q; gl_Position=uVP*vec4(w,1.); }`,
  roadF: `in vec3 w; in vec2 u; uniform sampler2D tG,tR,tL,tO1,tO2; uniform vec3 uLS[4],uO1[2],uO2[2]; uniform vec4 uOy; uniform vec2 uRes; uniform float uRain,uMip,uCheap; out vec4 o;
vec2 ring(vec2 p,float s){ vec2 c=floor(p),f=fract(p)-.5; float h=hash(c.x*3.1+c.y*17.7+s), T=uT*(.55+.4*h)+h*7., t=fract(T), k=floor(T); vec2 r=f-(vec2(hash(h*91.+k),hash(h*37.+k))-.5)*.5; float l=length(r); return r/(l+.001)*sin((l-t*.42)*62.)*smoothstep(.06,.0,abs(l-t*.42))*(1.-t); }
vec3 own(sampler2D t,vec3 c[2],vec2 y){ float v=(w.y-y.x)/(y.y-y.x); if(v<=0.||v>=1.)return vec3(0.); vec2 a=vec2(texture(t,vec2(u.x*.5,v)).r,texture(t,vec2(u.x*.5+.5,v)).r); a*=a*smoothstep(0.,.08,v)*smoothstep(1.,.92,v); return c[0]*a.x+c[1]*a.y; }
void main(){ vec3 d=uCam-w; float L=length(d); d/=L; vec3 g=texture(tG,w.xy*.42).rgb, p2=texture(tG,w.xy*.052+vec2(.13,.37)).rgb, p3=texture(tG,w.xy*.17).rgb;
 float wheel=smoothstep(.55,.0,abs(abs(w.x)-1.25)); float pud=smoothstep(.50,.59,p2.g*.62+p3.g*.38+wheel*.05); pud=max(pud,smoothstep(2.75,3.35,abs(w.x))*.85);
 vec3 al=mix(vec3(.060,.062,.066),vec3(.024,.026,.029),p3.b)*(.5+1.0*g.r*g.r); al=mix(al,al*.42,pud); vec4 l=texture(tL,u); l*=l;
 vec3 E=uLS[0]*l.x+uLS[1]*l.y*gridAt(w.y)+uLS[2]*l.z+uFlash*l.x+own(tO1,uO1,uOy.xy)+own(tO2,uO2,uOy.zw)+bike(w)*1.5; vec3 c=al*E;
 vec2 n=(vec2(g.r,texture(tG,w.xy*.42+.31).r)-.5)*mix(.80,.05,pud)+(vec2(p3.b,g.b)-.5)*.05; if(uRain>0.&&L<16.){ vec2 r=ring(w.xy*3.1,1.); if(uCheap<.5) r+=ring(w.xy*4.3+.5,5.); n+=r*uRain*mix(.05,.26,pud)*smoothstep(16.,5.,L); }
 float rough=mix(.80,.09,pud), cs=max(d.z,0.), F=mix(.05,1.,pow(1.-cs,3.9))*mix(.62,.98,pud); vec2 uv=gl_FragCoord.xy/uRes; float k=min(1.,3.2/L); vec2 off=vec2(n.x*.055,n.y*.16)*(.35+k)*mix(1.,.8,pud); float lod=rough*uMip*.60; vec3 r=vec3(0.); float sw=0.;
 int N=uCheap>.5?1:2; for(int i=-N;i<=N;i++){ float fi=float(i)*(uCheap>.5?1.6:1.); float wt=exp(-fi*fi*.32); vec2 s=uv+off+vec2(0.,fi*.030*rough*(.4+k)); vec3 t=textureLod(tR,clamp(s,.002,.998),lod+abs(fi)*rough*.6).rgb; GETR r+=t*wt; sw+=wt; }
 r=min(r/sw,vec3(9.)); c+=r*F; o=put(fog(c,w)); }`,
  // small boxes and tubes. kind 1 is a fluorescent tube with dark ends
  dynV: `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in mat4 aM; layout(location=6) in vec4 aC; uniform vec3 uSkyL,uP1[4],uC1[4]; out vec3 c,lp; out float wz; out vec4 col;
void main(){ vec4 w=aM*vec4(aP,1.); vec3 n=normalize(mat3(aM)*aN); vec3 E=uSkyL*(.6+.4*n.z)+uFlash; for(int i=0;i<4;i++){ vec3 d=uP1[i]-w.xyz; float l=length(d); E+=uC1[i]*max(0.,dot(n,d/l)*.8+.2)/(1.+l*l*.22); } c=fog(aC.rgb*E,w.xyz); col=aC; lp=aP; wz=w.z; if(uMirror>0.)w.z=-w.z; gl_Position=uVP*vec4(w.xyz,1.); }`,
  dynF: `in vec3 c,lp; in vec4 col; in float wz; uniform int uKind; out vec4 o; void main(){ if(uMirror>0.&&wz<0.)discard; vec3 r=c; if(uKind==1){ float e=min(lp.z,1.-lp.z), x=col.a; vec3 on=col.rgb*x*mix(.25,1.,smoothstep(.0,.035,e)); r=x<.02?vec3(.20,.21,.20)*(.3+c*3.):on+vec3(.9,.32,.06)*smoothstep(.05,.0,e)*min(1.,x)*.8; } else r=c+col.rgb*col.a; o=put(r); }`,
  ropeV: `layout(location=0) in vec3 aP; layout(location=1) in vec3 aD; layout(location=2) in vec3 aS; uniform vec2 uPx; out float a,wz; out vec3 wp;
void main(){ vec3 p=aP; p.x+=sin(uT*.9+aS.z)*aS.y*.05; p.z+=sin(uT*1.3+aS.z*2.)*aS.y*.02; wz=p.z; wp=p; vec3 q=p+aD*.02; if(uMirror>0.){p.z=-p.z;q.z=-q.z;} vec4 A=uVP*vec4(p,1.),B=uVP*vec4(q,1.); vec2 t=(B.xy/B.w-A.xy/A.w)*uPx; t=length(t)>1e-6?normalize(t):vec2(1.,0.); float w=abs(aS.x)*tall()/A.w*uPx.y, ww=max(w,.62); a=clamp(w/ww,.25,1.); A.xy+=vec2(-t.y,t.x)*sign(aS.x)*ww/uPx*A.w; gl_Position=A; }`,
  ropeF: `in float a,wz; in vec3 wp; uniform vec4 uCol; out vec4 o; void main(){ if(uMirror>0.&&wz<0.)discard; o=vec4(put(fog(uCol.rgb,wp)).rgb,a*uCol.a); }`,
  signV: `layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec2 aV; out vec2 u,v; out vec3 w; void main(){ u=aU; v=aV; w=aP; vec3 p=aP; if(uMirror>0.)p.z=-p.z; gl_Position=uVP*vec4(p,1.); }`,
  signF: `in vec2 u,v; in vec3 w; uniform sampler2D tX,tL; uniform vec3 uLS[4]; uniform float uSelf; out vec4 o; void main(){ vec3 a=texture(tX,u).rgb; a*=a*(.3+.7*a); vec4 l=texture(tL,v); l*=l; vec3 E=uLS[0]*l.x+uLS[1]*l.y*gridAt(w.y)+uLS[2]*l.z+uLS[3]*l.w+uFlash*l.x; o=put(fog(uSelf>0.?a*uSelf:a*E,w)); }`,
  // the street further on (cards.ts): a picture that already has its light in it. uK is how much of each is there.
  cardV: `layout(location=0) in vec3 aP; layout(location=1) in vec3 aU; uniform float uK[20]; out vec2 u; out vec3 w; flat out float k; void main(){ u=aU.xy; w=aP; k=uK[int(aU.z+.5)]; vec3 p=aP; if(uMirror>0.)p.z=-p.z; gl_Position=k>0.?uVP*vec4(p,1.):vec4(2.,2.,2.,1.); }`,
  cardF: `in vec2 u; in vec3 w; flat in float k; uniform sampler2D tX; out vec4 o; void main(){ vec4 t=texture(tX,u); if(t.a<.5||(uMirror>0.&&w.z<0.)||hash(dot(floor(gl_FragCoord.xy),vec2(1.,57.31)))>=k)discard; vec3 c=t.rgb*t.rgb*6.; c=mix(c*vec3(.05,.065,.10),c,gridAt(w.y))+uFlash*.06; o=put(fog(c,w)); }`,
  rainV: `layout(location=0) in vec4 aR; uniform vec2 uPx; uniform vec4 uLamp; out float a; out vec3 tint; void main(){ vec3 box=vec3(15.,17.,8.); vec3 v=vec3(-.5,-.25,-8.6-aR.w*2.4); vec3 p=mod(aR.xyz*box+v*uT-uCam+box*.5,box)-box*.5+uCam; p.z+=1.2; float e=float(gl_VertexID&1), s=float(gl_VertexID>>1)*2.-1.; vec3 q=p+v*.030*e; vec4 A=uVP*vec4(q,1.); float dd=length(q-uCam); A.x+=s*max(.55,.0011*broad()/A.w*uPx.x)/uPx.x*A.w; a=(1.-e*.8)*smoothstep(.8,2.4,dd)*smoothstep(9.,5.,dd); float ld=length(q-uLamp.xyz); tint=vec3(.30,.35,.42)+vec3(.8,1.,.9)*uLamp.w/(1.+ld*ld*.35)+bike(q)*3.2; if(q.z<0.||(abs(q.x)>4.&&q.y>3.))a=0.; gl_Position=A; }`,
  rainF: `in float a; in vec3 tint; out vec4 o; void main(){ o=glow(tint*a*.30); }`,
  // kind 0 a lamp's halo, 1 steam, 2 a moth
  spotV: `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec2 aK; uniform vec2 uPx; out vec2 q; out vec4 c; flat out vec2 k; void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 p=aP.xyz; if(uMirror>0.)p.z=-p.z; vec4 A=uVP*vec4(p,1.); float s=max(aP.w*tall()/A.w*uPx.y,1.2); A.xy+=q*s/uPx*A.w; A.z-=.004*A.w; c=aC; k=aK; gl_Position=A; }`,
  spotF: `in vec2 q; in vec4 c; flat in vec2 k; uniform sampler2D tG; out vec4 o; void main(){ float r=length(q), h=max(0.,1.-r); float v; if(k.x<.5) v=h*h*h*.6+smoothstep(.15,.04,r)*1.6; else if(k.x<1.5){ float n=texture(tG,q*.16+vec2(k.y,-uT*.05+k.y)).g; v=h*smoothstep(.36,.74,n)*1.6*h; } else v=smoothstep(1.,.3,r); o=glow(c.rgb*c.a*v); }`,
};
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
`;
export const post = {
  v: `#version 300 es
out vec2 u; void main(){ u=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(u*2.-1.,0.,1.); }`,
  pack:
    FS +
    `in vec2 u; uniform sampler2D a; out vec4 o; void main(){ vec2 h=u*.5; o=vec4(texture(a,h).r,texture(a,h+vec2(.5,0.)).r,texture(a,h+vec2(0.,.5)).r,texture(a,h+.5).r); }`,
  down: (l: boolean) =>
    FS +
    `in vec2 u; uniform sampler2D a; uniform vec2 px; uniform float first; uniform vec4 uPart; out vec4 o; vec3 s(vec2 d){ vec3 c=texture(a,min((u+d*px)*uPart.xy,uPart.zw)).rgb; ${l ? "if(first>0.)c*=c*6.;" : ""} if(first>0.){ c=min(c,vec3(14.)); float m=max(c.r,max(c.g,c.b)); c*=smoothstep(.7,2.2,m);} return c;} void main(){ vec3 c=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.))+s(vec2(0.)))*.2; o=vec4(${l ? "first>0.?c/6.:c" : "c"},1.); }`,
  up:
    FS +
    `in vec2 u; uniform sampler2D a; uniform vec2 px; out vec4 o; void main(){ vec3 c=vec3(0.); for(int i=0;i<8;i++){ float t=float(i)*.7854; c+=texture(a,u+vec2(cos(t),sin(t))*px*1.6).rgb; } o=vec4(c*.119,1.); }`,
  comp: (l: boolean) =>
    FS +
    `in vec2 u; uniform sampler2D a,b; uniform float uExp,uT,uAsp,uFade; uniform vec3 uDark; uniform vec4 uPart; out vec4 o;
vec3 tone(vec3 x){ x*=.72; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(a,min(u*uPart.xy,uPart.zw)).rgb; ${l ? "c*=c*6.;" : ""} c+=texture(b,u).rgb*${l ? ".34" : ".055"}; c*=uExp; c*=1.-uDark.x*smoothstep(uDark.y+.25,uDark.y,u.x)*smoothstep(uDark.z+.17,uDark.z,u.y); vec2 v=(u-.5)*vec2(min(uAsp,1.4),1.); c*=1.-.40*dot(v,v); float m=dot(c,vec3(.25,.6,.15)); c=max(mix(vec3(m),c,1.12),0.); c=pow(tone(c),vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5; o=vec4((c+g*.020*(1.-c*.6))*uFade,1.); }`,
};

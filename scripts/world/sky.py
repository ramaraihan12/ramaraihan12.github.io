"""The evening sky, rendered once and shipped as two small images: colour, and how much of the town's own light each cloud catches.
View: 0 deg is down the street (bearing 215). Merbabu stands at bearing 205, 15 km off, 9.4 deg high. The sun has just set at bearing 246.
"""

import asyncio, base64, io, sys, numpy as np
from PIL import Image
from paths import OUT, WORK

W, H = 2560, 832
AZ, EL = 112.0, 64.0
FS = """#version 300 es
precision highp float; out vec4 o; uniform vec2 R; uniform vec4 T; uniform int M;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 m3=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p,int k){float a=.5,s=0.;for(int i=0;i<k;i++){s+=a*n3(p);p=m3*p*2.03+3.1;a*=.5;}return s;}
float rid(vec2 p,int k){float a=.5,s=0.,w=1.;for(int i=0;i<k;i++){float n=1.-abs(n3(vec3(p,1.7+float(i)))*2.-1.);n*=n*w;w=clamp(n*1.6,0.,1.);s+=a*n;p=mat2(1.62,1.18,-1.18,1.62)*p;a*=.5;}return s;}
/* km. x right, y ahead, z up */
float ter(vec2 p,int k){ vec2 c=vec2(-2.6,14.9), d=p-c; float r=length(d*vec2(.92,1.)); float cone=2.75*exp(-pow(r/3.5,.92)); float a=atan(d.y,d.x); float g=rid(vec2(a*2.6,r*.34)+4.,k)*(.18+.62*smoothstep(0.,3.,r))*exp(-r*.20);
 float top=.34*exp(-dot(d-vec2(.75,.0),d-vec2(.75,.0))*3.)-.16*exp(-dot(d-vec2(.25,.2),d-vec2(.25,.2))*9.)+.30*exp(-dot(d+vec2(.75,.1),d+vec2(.75,.1))*5.); float cz=cone*(.74+.50*g)+top*(.7+.5*rid(p*1.7,k));
 vec2 e=p-vec2(6.6,11.8); float tel=1.02*exp(-pow(length(e)/2.0,1.35))*(.8+.45*rid(p*.8+9.,k)); float hills=.24*rid(p*.32+2.,k)*smoothstep(2.,8.,p.y)+.05; return max(max(cz,tel),0.)+hills*.6-.05; }
float dens(vec3 p,int k){ vec3 q=p*vec3(.78,.78,1.7)+vec3(13.1,4.7,.2); float cov=fbm(vec3(p.xy*.17+vec2(2.3,8.2),.4),4); float base=1.35+.35*(fbm(vec3(p.xy*.2,3.),2)-.5); float hh=(p.z-base)/1.15; float sh=smoothstep(0.,.10,hh)*smoothstep(1.,.28,hh);
 float d=fbm(q+vec3(0.,0.,fbm(q*.7,2)*.8),k); float gap=smoothstep(.30,.80,dot(normalize(p.xy),vec2(sin(.42),cos(.42))))*smoothstep(8.,24.,length(p.xy))*.16; d=(d-(.63-cov*.36+gap))*sh; if(k>4&&d>0.) d-=(1.-smoothstep(0.,.16,d))*.085*fbm(q*4.3+2.,4); 
 float ma=acos(clamp(dot(normalize(p.xy),vec2(-.172,.985)),-1.,1.)); d-=exp(-ma*ma/.10)*smoothstep(.40,.19,p.z/length(p.xy))*.85; float cap=exp(-pow(length((p.xy-vec2(-2.4,14.2))*vec2(.62,1.))/2.7,2.))*smoothstep(1.08,1.28,p.z)*smoothstep(1.85,1.42,p.z); d=max(d,(fbm(q*1.5+9.,k)-.60)*cap*.9); return clamp(d*6.,0.,1.); }
vec3 dome(vec3 d){ float h=max(d.z,0.); float w=max(0.,dot(normalize(vec3(d.xy,0.)),vec3(sin(.54),cos(.54),0.))); vec3 z=vec3(.045,.080,.170),m=vec3(.115,.175,.290),hz=mix(vec3(.23,.255,.33),vec3(.95,.55,.27),pow(w,5.)); vec3 c=mix(m,z,smoothstep(.15,.8,h)); c=mix(hz,c,1.-exp(-h*mix(9.,5.2,pow(w,4.)))); c+=vec3(.55,.20,.10)*pow(w,14.)*exp(-h*7.); return c; }
void main(){ vec2 uv=(gl_FragCoord.xy+T.xy)/R; float az=(uv.x*2.-1.)*radians(112.), el=uv.y*uv.y*.35+uv.y*.65; el*=radians(64.); vec3 rd=vec3(sin(az)*cos(el),cos(az)*cos(el),sin(el)); vec3 ro=vec3(0.,0.,.03); vec3 S=normalize(vec3(sin(.54),cos(.54),-.035));
 vec3 sky=dome(rd); /* thin high cloud, lit pink from far below the horizon */ if(rd.z>.01){ vec2 p=rd.xy/(rd.z+.05)*.9; float c=fbm(vec3(p*vec2(1.1,2.6)+vec2(p.y*.7,0.),2.),7); float w=pow(max(0.,dot(normalize(vec3(rd.xy,0.)),vec3(sin(.54),cos(.54),0.))),2.); sky=mix(sky,mix(vec3(.17,.20,.29),vec3(.95,.46,.34),w*exp(-rd.z*2.3)),smoothstep(.50,.86,c)*.55*smoothstep(.02,.16,rd.z)); }
 float tT=1e9; vec3 col=sky; { float t=2.5; for(int i=0;i<1100;i++){ vec3 p=ro+rd*t; float g=p.z-ter(p.xy,3); if(g<.002*t*.2){tT=t;break;} t+=max(.02,g*.42); if(t>38.||p.z>3.4)break; } if(tT<1e8){ for(int i=0;i<5;i++){vec3 p=ro+rd*tT;tT+=(p.z-ter(p.xy,7))*.4;} vec3 p=ro+rd*tT; vec2 e=vec2(.03,0.); vec3 n=normalize(vec3(ter(p.xy-e,8)-ter(p.xy+e,8),ter(p.xy-e.yx,8)-ter(p.xy+e.yx,8),.06)); vec3 al=mix(vec3(.030,.048,.034),vec3(.060,.060,.048),smoothstep(1.4,2.4,p.z)); col=al*(vec3(.75,.95,1.35)*(.35+.65*n.z)+vec3(3.2,1.35,.55)*max(0.,dot(n,normalize(vec3(S.xy,.16))))*smoothstep(.5,1.7,p.z)); float f=1.-exp(-tT*.050*exp(-max(0.,p.z)*.30)); col=mix(col,dome(normalize(vec3(rd.xy,.05)))*vec3(.72,.78,.92),f); } }
 float tr=1.,am=0.; vec3 L=vec3(0.); float t0=1.05/max(rd.z,.022), t1=min(min(2.75/max(rd.z,.001),52.),tT); t0=min(t0,8.); 
 if(rd.z>.0&&t1>t0){ const int N=190; float j=h3(vec3(gl_FragCoord.xy+T.xy,1.)); float acc=0.; for(int i=0;i<N;i++){ float a=(float(i)+j)/float(N); float t=mix(t0,t1,a*a*.45+a*.55), dt=(t1-t0)*(.55+.9*a)/float(N); vec3 p=ro+rd*t; float d=dens(p,t<16.?7:5); if(d<.004)continue; float s=0.; float q=.09; for(int k=0;k<6;k++){ s+=dens(p+S*q,4)*q; q*=1.75; } float sun=exp(-s*3.4)*.8+exp(-s*.8)*.2; float up=0.; for(int k=1;k<4;k++) up+=dens(p+vec3(0.,0.,.16*float(k)),3); float dn=0.; for(int k=1;k<3;k++) dn+=dens(p-vec3(0.,0.,.15*float(k)),3);
   float w=max(0.,dot(normalize(p.xy),S.xy)); vec3 lit=vec3(3.6,1.45,.62)*sun*(.10+.90*pow(w,3.5))*smoothstep(-4.,26.,p.y+p.x*.4)*1.05; vec3 amb=mix(vec3(.060,.075,.118),vec3(.27,.36,.55),exp(-up*.85)); vec3 c=lit+amb; float fg=1.-exp(-t*.030); c=mix(c,dome(normalize(vec3(rd.xy,.07)))*.95,fg*.8);
   float ext=d*dt*7.5; float al=1.-exp(-ext); L+=tr*al*c; am+=tr*al*exp(-dn*1.6)*exp(-length(p.xy)*.085); tr*=1.-al; if(tr<.01)break; } }
 col=col*tr+L; col=mix(col,dome(normalize(vec3(rd.xy,.02)))*.82,exp(-rd.z*30.)*.42*(tT<1e8?.55:1.)); if(M==1) o=vec4(vec3(am+tr*.10*exp(-rd.z*5.)),1.); else o=vec4(sqrt(clamp(col/1.6,0.,1.)),1.); }"""
JS = """async([fs,W,H,M])=>{const c=document.createElement('canvas');const S=256;c.width=c.height=S;const g=c.getContext('webgl2',{preserveDrawingBuffer:true});const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,`#version 300 es
void main(){vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(q,0.,1.);}`],[g.FRAGMENT_SHADER,fs]]){const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));g.attachShader(p,o)}g.linkProgram(p);g.useProgram(p);const u=n=>g.getUniformLocation(p,n);g.uniform2f(u('R'),W,H);g.uniform1i(u('M'),M);const out=document.createElement('canvas');out.width=W;out.height=H;const x=out.getContext('2d');
for(let ty=0;ty<H;ty+=S)for(let tx=0;tx<W;tx+=S){g.viewport(0,0,S,S);g.uniform4f(u('T'),tx,ty,0,0);g.drawArrays(g.TRIANGLES,0,3);const b=new Uint8Array(4);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b);x.drawImage(c,tx,H-ty-S);await new Promise(r=>setTimeout(r,4))}return out.toDataURL('image/png')}"""


async def main():
    import playwright.async_api as P

    async with P.async_playwright() as pw:
        b = await pw.chromium.launch(
            channel="chromium", args=["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--force_high_performance_gpu"]
        )
        p = await b.new_page()
        s = 1 if "--full" in sys.argv else 2
        for m, n in ((0, "sky"), (1, "glow")):
            d = await p.evaluate(JS, [FS, W // s, H // s, m])
            im = Image.open(io.BytesIO(base64.b64decode(d.split(",")[1]))).convert("RGB")
            im.save(f"{WORK}/{n}.png")
            if s == 1:
                for w, x in ((2048, ""), (1024, "-s")):
                    k = im.resize((w if m == 0 else w // 2, w * H // W if m == 0 else w * H // W // 2), Image.LANCZOS).transpose(
                        Image.FLIP_TOP_BOTTOM
                    )
                    (k if m == 0 else k.convert("L").convert("RGB")).save(f"{OUT}/{n}{x}.webp", quality=93, method=6)
        await b.close()


asyncio.run(main())

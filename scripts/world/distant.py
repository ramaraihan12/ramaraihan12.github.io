"""The street seen from further down: a picture of every place, straight from the scene, on a coarse relief of what's in it.
It's what stands there until you're close enough for the real one (src/world/cards.ts), so the street is never empty and a
visitor only downloads the places they walk to. Run it after baking a place, with the site running:

    python scripts/world/distant.py http://localhost:3000 [--look=folder]

The scene draws them itself, with the fog, the road and the hill left out: once for the light, once for how far away things are."""

import asyncio, base64, gzip, json, os, struct, sys
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "world")
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
import layout

PLACES = [*layout.STOPS, "ronda"]
# where the camera stands: this far down the street from the plot, in the middle. The first two are in the phone's picture of
# the gate, so they're taken from there.
BACK, FAR = 20.0, 80.0
PHONE_GATE = [-0.2, -11.6, 1.35]
# pixels for something one metre wide and one metre away. On a phone the first two are all there is at the gate, so they're sharper.
U = [1900, 1900] + [1000] * 18
SMALL = 0.72  # a phone's picture, next to this
OVER = 3
CELL = [18, 18] + [9] * 18  # of the relief, in pixels

PATCH = """(()=>{const P=WebGL2RenderingContext.prototype,s=P.shaderSource,c=P.clear;
P.shaderSource=function(o,x){
 x=x.replace(/vec3 fog\\(vec3 c,vec3 p\\)\\{/,'vec3 fog(vec3 c,vec3 p){ return c;');
 if(/tSky;/.test(x)&&!/gl_Position/.test(x)){
  x=x.replace(/vec4 put\\(vec3 c\\)\\{/,'uniform float uCap; vec4 put(vec3 c){ if(uCap>.5){ float z=gl_FragCoord.z*2.-1., d=2.*520.*.12/(520.12-z*519.88), q=floor(clamp(d/80.,0.,1.)*65535.); return vec4(floor(q/256.)/255.,mod(q,256.)/255.,0.,1.); }');
  if(/uniform vec3 uR,uU,uF|uO1\\[2\\]|in float a; in vec3 tint|in vec4 c; flat in vec2 k|in float a,wz|in vec3 c; in float wz; out vec4 o;/.test(x)) x=x.replace(/void main\\(\\)\\{/,'void main(){ discard;');
 }
 return s.call(this,o,x)};
P.clear=function(m){this.clearColor(0,0,0,0);return c.call(this,m|this.COLOR_BUFFER_BIT)}})()"""

SHOOT = """([name,eye,box,W,H])=>{const d=world.dbg,G=d.G,gl=G.gl;d.halt();
const c=d.chunks.find(c=>c.name===name);d.chunks.forEach(x=>x.up=false);d.chunks.splice(0,d.chunks.length,c);c.up=true;d.actors.bikeY=1e3;d.actors.walkY=1e3;
G.size(W,H,{px:0,ms:0,ref:.05,cheap:true});
const f=2*Math.atan((box[3]-box[2])/2),k=(box[3]-box[2])/2,h=(box[1]-box[0])/2;
d.stand(eye,[eye[0],eye[1]+10,eye[2]],f,[-(box[0]+box[1])/2/h,-(box[2]+box[3])/2/k]);
for(let i=0;i<30;i++)d.step(1/60);
const take=v=>{for(const p of Object.values(G.P)){gl.useProgram(p);const l=gl.getUniformLocation(p,'uCap');l&&gl.uniform1f(l,v)}
 d.frame();gl.bindFramebuffer(gl.FRAMEBUFFER,G.RT.main.fb);const a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);
 let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(s)};
return [take(0),take(1),[...c.meta.signs.map(s=>s.p),c.meta.anchors?.sign??[]].filter(q=>q.length===4)]}"""


async def shoot(url):
    got = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chromium", args=["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"])
        for i, n in enumerate(PLACES):
            side, y = layout.plot(layout.RONDA if n == "ronda" else i)
            eye = PHONE_GATE if i < 2 else [0, y - BACK, 1.6]
            near = y - eye[1]
            # as wide as what shows past the house before it, and all of the watch post at the end
            a, z = (2.0 / (near + 8), 6.3 / near) if n != "ronda" else (-5.0 / near, 6.0 / near)
            box = [a, z] if side > 0 or n == "ronda" else [-z, -a]
            box += [-eye[2] / near, (5.9 if n != "ronda" else 7.5) / near - eye[2] / near]
            w, h = (round((box[k + 1] - box[k]) * U[i] / CELL[i]) for k in (0, 2))
            box[1], box[3] = box[0] + w * CELL[i] / U[i], box[2] + h * CELL[i] / U[i]
            W, H = w * CELL[i] * OVER, h * CELL[i] * OVER
            p = await b.new_page(viewport=dict(width=1200, height=800))
            await p.add_init_script(PATCH)
            await p.route("**/world/street*", lambda r: r.fulfill(status=404))
            await p.goto(f"{url}/?ldr&q=0&dbg#{n}")
            await p.wait_for_function("n=>window.world?.dbg?.chunks.some(c=>c.name===n&&c.view)&&document.documentElement.dataset.world==='on'", arg=n, timeout=90000)
            await p.wait_for_timeout(2500)
            r = await p.evaluate(SHOOT, [n, eye, box, W, H])
            im = [np.frombuffer(base64.b64decode(x), "u1").reshape(H, W, 4).astype("f8") for x in r[:2]]
            d = (im[1][..., 0] * 256 + im[1][..., 1]) / 65535 * FAR
            got[n] = dict(cell=CELL[i], eye=eye, box=box, g=[w, h], c=(im[0][..., :3] / 255) ** 2, d=d, a=(im[0][..., 3] > 0) & (d > 1), signs=r[2])
            print(n, W, H, f"{got[n]['a'].mean():.2f} full", flush=True)
            await p.close()
        await b.close()
    return got


def shrink(x, k):
    h, w = x.shape[0] // k, x.shape[1] // k
    return x[: h * k, : w * k].reshape(h, k, w, k, *x.shape[2:]).mean((1, 3))


def relief(q):
    """how far away the picture is at every corner of a coarse net, and which of its squares have anything in them"""
    w, h = q["g"]
    s = q["cell"] * OVER
    a = q["a"]
    d = np.full((h + 1, w + 1), np.nan)
    for y in range(h + 1):
        for x in range(w + 1):
            r = slice(max(0, y * s - s // 2), y * s + s // 2), slice(max(0, x * s - s // 2), x * s + s // 2)
            if a[r].any():
                d[y, x] = np.median(q["d"][r][a[r]])
    full = a.reshape(h, s, w, s).any((1, 3))
    # corners in the open take the distance of whoever is next to them
    while np.isnan(d).any():
        e = np.pad(d, 1, constant_values=np.nan)
        near = np.stack([e[:-2, 1:-1], e[2:, 1:-1], e[1:-1, :-2], e[1:-1, 2:]])
        ok = ~np.isnan(near)
        m = np.where(ok, near, 0).sum(0) / np.maximum(ok.sum(0), 1)
        d = np.where(np.isnan(d) & ok.any(0), m, d)
    return d, full


def spread(c, a):
    """paint runs on past the edges, so no black creeps in when it's drawn small"""
    c, w = c * a[..., None], a.astype("f8")
    for _ in range(8):
        e, f = np.pad(c, ((1, 1), (1, 1), (0, 0))), np.pad(w, 1)
        s = sum(e[1 + j : e.shape[0] - 1 + j, 1 + i : e.shape[1] - 1 + i] for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0)))
        n = sum(f[1 + j : f.shape[0] - 1 + j, 1 + i : f.shape[1] - 1 + i] for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0)))
        new = (w == 0) & (n > 0)
        c[new], w[new] = (s[new] / n[new][:, None]), 1
    return c


def enc(a):
    bits = 16 if a.dtype == np.uint16 else 8
    d = np.diff(a.reshape(-1).astype("i8"), prepend=0) & ((1 << bits) - 1)
    d = ((d << 1) ^ -(d >> (bits - 1))) & ((1 << bits) - 1)
    return (d & 255).astype("u1").tobytes() + ((d >> 8).astype("u1").tobytes() if bits == 16 else b"")


def main():
    look = next((a[7:] for a in sys.argv if a.startswith("--look=")), None)
    got = asyncio.run(shoot(sys.argv[1].rstrip("/")))
    # tallest first, in rows
    W, x, y, row, at = 1024, 0, 0, 0, {}
    for n in sorted(got, key=lambda n: -got[n]["g"][1] * got[n]["cell"]):
        w, h = (k * got[n]["cell"] + 4 for k in got[n]["g"])
        if x + w > W:
            x, y, row = 0, y + row, 0
        at[n] = (x, y)
        x, row = x + w, max(row, h)
    H = (y + row + 7) // 8 * 8
    big = np.zeros((H * OVER, W * OVER, 4))
    meta, st = [], []
    for n in PLACES:
        q = got[n]
        w, h = (k * q["cell"] for k in q["g"])
        x, y = at[n]
        big[(y + 2) * OVER : (y + 2 + h) * OVER, (x + 2) * OVER : (x + 2 + w) * OVER] = np.concatenate([q["c"], q["a"][..., None]], 2)
        d, full = relief(q)
        st += [enc((np.clip(d / FAR, 0, 1) * 65535).astype("u2") & 0xFFF0), enc(full.astype("u1"))]
        meta.append(dict(name=n, eye=q["eye"], box=[round(v, 5) for v in q["box"]], g=q["g"], signs=q["signs"],
                         uv=[round(v, 5) for v in ((x + 2) / W, (y + 2) / H, (x + 2 + w) / W, (y + 2 + h) / H)]))
    for f, name in ((1, "street"), (SMALL, "street-s")):
        c, a = shrink(big[..., :3] * big[..., 3:], OVER), shrink(big[..., 3], OVER)
        c = spread(c / np.maximum(a, 1e-6)[..., None], a > 0)
        im = Image.fromarray((np.concatenate([np.sqrt(c), a[..., None]], 2) * 255).round().astype("u1"), "RGBA")
        if f < 1:
            im = Image.merge("RGBA", [b.resize((round(W * f), round(H * f)), Image.LANCZOS) for b in im.split()])
        # four steps are enough for an edge, and small
        im.putalpha(im.getchannel("A").point(lambda v: round(v / 85) * 85))
        im.save(f"{OUT}/{name}.webp", quality=66 if f == 1 else 60, alpha_quality=50, method=6, exact=True)
        print(name, im.size, os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB")
        if look:
            im.convert("RGB").save(f"{look}/{name}.png")
    j = json.dumps(dict(places=meta), separators=(",", ":")).encode()
    open(OUT + "/street.geo", "wb").write(gzip.compress(struct.pack("<I", len(j)) + j + b"".join(st), 9))
    print("street.geo", os.path.getsize(OUT + "/street.geo") // 1024, "KB")


main()

"""What stands in until the scene is up, straight from the scene: two pictures of the gate before its name comes on, and the
name itself as lines (src/content/gate-name.json), which the page draws over them.
Needs the site running: python scripts/world/stills.py http://localhost:3000

Both hang on one rule, the camera's own (pose() in src/world/index.ts): a length L at distance 1 is L * u pixels, where
u = min(a * height, b * width), measured from a fixed point of the picture. So page, picture and scene agree at every size."""

import asyncio, io, json, math, os, sys
from PIL import Image
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "world")
# per picture: which camera, the free part of the frame (and on a phone on its side: free() in src/world/index.ts), u in image pixels, how far the image reaches from the point, in u
SHOTS = dict(
    wide=dict(cam="", free=(0.28, 0.96, 0.02, 0.66), u=1360, reach=(0.815, 0.50, 0.305, 0.67), dpr=1, q=74, low=(0.48, 0.98, 0.03, 0.84)),
    tall=dict(cam="phone", free=(0, 1, 0, 1), u=443, reach=(0.53, 0.53, 0.425, 0.425), dpr=2, q=70),
)


async def main(url):
    name = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chromium", args=["--ignore-gpu-blocklist", "--enable-gpu"])
        for k, s in SHOTS.items():
            l, r, t, d = (round(x * s["u"]) for x in s["reach"])
            W, H = l + r, t + d
            p = await b.new_page(viewport=dict(width=W, height=H), device_scale_factor=s["dpr"])
            await p.goto(url + "/?q=3&dbg")
            await p.wait_for_function('document.documentElement.dataset.world==="on"')
            await p.add_style_tag(
                content="body *{visibility:hidden!important}.scene-canvas{visibility:visible!important;position:fixed!important;"
                f"inset:0!important;width:{W}px!important;height:{H}px!important}}"
            )
            await p.wait_for_timeout(2500)
            # f so that u comes out right, and the lens shift that puts the point where it belongs
            f, sx, sy = 2 * math.atan(H / 2 / s["u"]), 2 * l / W - 1, 1 - 2 * t / H
            r = await p.evaluate(
                """([cam,f,sx,sy])=>{const d=world.dbg,g=cam?d.gate[cam]:d.gate;d.halt();d.unlit();d.actors.bikeY=40;d.actors.walkY=9;for(let i=0;i<90;i++)d.step(1/60);
                world.resize();d.stand(g.eye,g.at,f,[sx,sy]);d.frame();d.frame();
                return {eye:g.eye,at:g.at,w:g.w,h:g.h,tubes:d.chunks.find(c=>c.name==='gate').meta.tubes.filter(t=>t.k!=null).map(t=>[t.a,t.b,t.r])}}""",
                [s["cam"], f, sx, sy],
            )
            im = Image.open(io.BytesIO(await p.screenshot())).convert("RGB")
            o = os.path.join(OUT, f"still-{k}.webp")
            im.save(o, quality=s["q"], method=6)
            print(k, im.size, os.path.getsize(o) // 1024, "KB")
            e, a = r["eye"], r["at"]
            D = math.dist(e, a)
            F = [(a[i] - e[i]) / D for i in range(3)]
            n = math.hypot(F[0], F[1])
            S = [F[1] / n, -F[0] / n, 0]
            U = [S[1] * F[2] - S[2] * F[1], S[2] * F[0] - S[0] * F[2], S[0] * F[1] - S[1] * F[0]]
            dot = lambda x, y: sum(i * j for i, j in zip(x, y))

            def see(q):
                v = [q[i] - e[i] for i in range(3)]
                z = dot(v, F)
                return round(dot(v, S) / z * 1000, 1), round(-dot(v, U) / z * 1000, 1)

            def fit(x0, x1, y0, y1):
                a, b = round(D * (y1 - y0) / r["h"] * 100, 2), round(D * (x1 - x0) / r["w"] * 100, 2)
                return dict(a=a, b=b, at=[round((x0 + x1) * 50, 2), round((y0 + y1) * 50, 2)])

            name[k] = dict(
                **fit(*s["free"]),
                still=[round(v, 4) for v in (-l / s["u"], -t / s["u"], W / s["u"], H / s["u"])],
                r=round(r["tubes"][0][2] / D * 1000 * 2, 1),
                **(dict(low=fit(*s["low"])) if "low" in s else {}),
                d="".join("M%g %gL%g %g" % (*see(p0), *see(p1)) for p0, p1, _ in r["tubes"]),
            )
        await b.close()
    json.dump(name, open(os.path.join(HERE, "..", "..", "src", "content", "gate-name.json"), "w"), indent=1)


asyncio.run(main(sys.argv[1]))

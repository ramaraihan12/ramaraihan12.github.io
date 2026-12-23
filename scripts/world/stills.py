"""The two pictures that stand in until the scene is up (and if it never comes up): the gate, straight from the scene.
Needs the site running: python scripts/world/stills.py http://localhost:3000"""

import asyncio, io, os, sys
from PIL import Image
from playwright.async_api import async_playwright

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "world")


async def main(url):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chromium", args=["--ignore-gpu-blocklist", "--enable-gpu"])
        for name, w, h, k, q in (("wide", 1600, 900, 1, 78), ("tall", 390, 844, 2, 74)):
            p = await b.new_page(viewport=dict(width=w, height=h), device_scale_factor=k)
            await p.goto(url + "/?q=3")
            await p.wait_for_function('document.documentElement.dataset.world==="on"')
            await p.wait_for_timeout(3200)
            await p.add_style_tag(
                content="body *{visibility:hidden!important}.scene,.scene-canvas{visibility:visible!important}.scene::before,.scene::after{display:none!important}"
            )
            box = await p.evaluate(
                '(({x,y,width,height})=>({x,y,width,height}))(document.querySelector(".scene-canvas").getBoundingClientRect())'
            )
            im = Image.open(io.BytesIO(await p.screenshot(clip=box))).convert("RGB")
            f = os.path.join(OUT, f"still-{name}.webp")
            im.save(f, quality=q, method=6)
            print(name, im.size, os.path.getsize(f) // 1024, "KB")
        await b.close()


asyncio.run(main(sys.argv[1]))

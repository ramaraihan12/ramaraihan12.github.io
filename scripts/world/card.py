"""The link preview card, public/og.png: the gate as the site shows it, with one sentence instead of the buttons.
Run it after anything at the gate changed, with the site running:

    python scripts/world/card.py http://localhost:3000 [--out=file.png --size=1200x630 --scale=1]

A shared link is often shown small and some apps skip a heavy picture, so it's saved with 256 colours."""

import asyncio, io, os, sys
from PIL import Image
from playwright.async_api import async_playwright

opt = dict(a[2:].split("=", 1) for a in sys.argv[2:])
OUT = opt.get("out", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "og.png"))
W, H = map(int, opt.get("size", "1200x630").split("x"))


async def main(url):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chromium", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        p = await b.new_page(viewport=dict(width=W, height=H), device_scale_factor=float(opt.get("scale", 1)))
        await p.goto(url + "/?q=3")
        await p.wait_for_function("document.documentElement.dataset.world==='on'", timeout=60000)
        await p.add_style_tag(content=".bar, .gate-acts, .gate-clock, .gate-status, nextjs-portal { display: none !important }")
        await p.evaluate("document.querySelector('.gate-intro').textContent = document.querySelector('meta[name=description]').content.replace(/^.*?\\. /, '')")
        # the tubes come on one by one
        await p.wait_for_timeout(9000)
        im = Image.open(io.BytesIO(await p.screenshot())).convert("RGB")
        await b.close()
    # quantize() only dithers towards a palette it's given
    im.quantize(palette=im.quantize(256, kmeans=3), dither=Image.Dither.FLOYDSTEINBERG).save(OUT, optimize=True)
    print(im.size, os.path.getsize(OUT) // 1024, "KB")


asyncio.run(main(sys.argv[1]))

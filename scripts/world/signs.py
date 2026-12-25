"""Painted things that belong in the albedo: posters, pole stickers, cloth, packets."""

from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, random
from paths import WORK

H = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(H, "fonts", "Overpass-wght.ttf")
rnd = random.Random(3)


def font(s, w=800):
    f = ImageFont.truetype(F, s)
    f.set_variation_by_axes([w])
    return f


def new(w, h, bg):
    im = Image.new("RGB", (w, h), bg)
    return im, ImageDraw.Draw(im)


def txt(d, w, t, y, s, c, wt=900, x=None):
    f = font(int(s), wt)
    b = d.textbbox((0, 0), t, font=f)
    while b[2] - b[0] > w * 0.92:
        s *= 0.95
        f = font(int(s), wt)
        b = d.textbbox((0, 0), t, font=f)
    d.text(((w - b[2] + b[0]) / 2 - b[0] if x is None else x, y - (b[1] + b[3]) / 2), t, font=f, fill=c)


def wear(im, k=60):
    d = ImageDraw.Draw(im)
    w, h = im.size
    for _ in range(k):
        x, y = rnd.random() * w, rnd.random() * h
        r = rnd.random() ** 3 * w * 0.03
        c = im.getpixel((int(x), int(y)))
        d.ellipse((x - r, y - r, x + r, y + r), fill=tuple(int(v * 0.8 + 30) for v in c))
    return im.filter(ImageFilter.GaussianBlur(0.6))


def save(im, n):
    im.save(f"{WORK}/tex/{n}.png")


def make():
    im, d = new(900, 240, (222, 222, 206))
    txt(d, 900, "PELAN-PELAN", 85, 110, (176, 30, 28))
    txt(d, 900, "BANYAK ANAK KECIL", 180, 58, (30, 40, 60))
    save(wear(im, 200), "pelan")
    im, d = new(420, 260, (226, 60, 44))
    txt(d, 420, "SEDOT WC", 90, 100, (255, 240, 60))
    txt(d, 420, "24 JAM", 190, 80, (255, 255, 255))
    save(wear(im, 120), "wc")
    im, d = new(360, 480, (240, 238, 226))
    txt(d, 360, "LES PRIVAT", 70, 60, (30, 70, 150))
    txt(d, 360, "SD · SMP", 140, 46, (180, 40, 40))
    [d.line((40, 200 + i * 34, 320 - rnd.randint(0, 90), 200 + i * 34), fill=(120, 120, 120), width=7) for i in range(7)]
    save(wear(im, 150), "les")
    im, d = new(420, 300, (250, 214, 40))
    txt(d, 420, "DIKONTRAKKAN", 100, 70, (20, 20, 20))
    txt(d, 420, "hub. Pak RT", 200, 54, (20, 20, 20), 700)
    save(wear(im, 120), "kontrak")
    im, d = new(380, 520, (20, 90, 140))
    txt(d, 380, "BADMINTON", 80, 64, (255, 255, 255))
    txt(d, 380, "ANTAR RT", 150, 58, (250, 220, 60))
    d.ellipse((110, 230, 270, 390), outline=(255, 255, 255), width=12)
    d.line((190, 390, 190, 490), fill=(255, 255, 255), width=14)
    save(wear(im, 160), "bulutangkis")
    im, d = new(360, 300, (240, 240, 236))
    d.rectangle((0, 0, 360, 70), fill=(190, 40, 36))
    txt(d, 360, "DESEMBER", 36, 44, (255, 255, 255))
    for i in range(31):
        d.text(
            (24 + (i + 2) % 7 * 46, 86 + (i + 2) // 7 * 40),
            str(i + 1),
            font=font(26, 700),
            fill=(200, 40, 40) if (i + 2) % 7 == 0 else (30, 30, 30),
        )
    save(im, "kalender")
    im, d = new(300, 200, (236, 228, 214))
    d.rectangle((20, 20, 280, 180), outline=(150, 30, 30), width=8)
    txt(d, 300, "BU SRI", 72, 64, (150, 30, 30))
    txt(d, 300, "BUKA", 140, 56, (20, 90, 60))
    save(wear(im, 60), "busri")
    # instant noodle, coffee, shampoo: made-up packets, stripes and a word
    for n, (a, b, t) in dict(
        p1=((212, 48, 36), (250, 210, 60), "MI"),
        p2=((30, 120, 70), (250, 240, 220), "TEH"),
        p3=((88, 48, 30), (240, 200, 120), "KOPI"),
        p4=((40, 90, 170), (255, 255, 255), "SABUN"),
        p5=((240, 150, 40), (140, 30, 30), "SAUS"),
        p6=((130, 60, 140), (255, 255, 255), "BISKUIT"),
    ).items():
        im, d = new(128, 160, a)
        d.ellipse((-20, 60, 148, 200), fill=b)
        txt(d, 128, t, 40, 44, b)
        d.rectangle((0, 0, 128, 7), fill=(210, 210, 210))
        d.rectangle((0, 152, 128, 160), fill=(210, 210, 210))
        save(im, n)
    im, d = new(256, 256, (206, 198, 176))
    for i in range(4):
        for j in range(4):
            x, y = i * 64, j * 64
            d.rectangle((x + 4, y + 4, x + 60, y + 60), fill=(28, 26, 24))
            d.line((x + 4, y + 4, x + 60, y + 60), fill=(206, 198, 176), width=12)
            d.line((x + 60, y + 4, x + 4, y + 60), fill=(206, 198, 176), width=12)
    save(im, "roster")
    im, d = new(256, 256, (230, 226, 214))
    for i in range(0, 256, 32):
        d.line((i, 0, i, 256), fill=(60, 90, 150), width=10)
        d.line((0, i, 256, i), fill=(170, 50, 50), width=6)
    save(im, "handuk")
    im, d = new(256, 256, (92, 34, 46))
    for i in range(0, 256, 42):
        d.rectangle((i, 0, i + 16, 256), fill=(40, 60, 96))
    for i in range(0, 256, 42):
        d.rectangle((0, i, 256, i + 14), fill=(58, 50, 84))
        d.line((0, i + 26, 256, i + 26), fill=(214, 196, 140), width=4)
        d.line((i + 28, 0, i + 28, 256), fill=(214, 196, 140), width=4)
    save(im, "sarung")


if __name__ == "__main__":
    make()

"""paid-downloads: a paper stall under one giant sheet of its own paper, curling over the roof. Sheets with different rulings hang on
a line on both sides. The counter's front is a green cutting mat with a price board and the slot a paid file comes out of.
A = the lamps in the stall (street power), B = the battery lamp when they go out."""

import math
import houses as H, sdf, signs, lib

lib.MAT.update(
    pdMat=("#17614f", "#124f41", 3, 0.05, 0.05, 0.1, 0.25),
    pdDeep=("#0f3d33", "#0b2e27", 3, 0.1, 0.1, 0.1, 0.25),
    pdPaper=("#f6f3e8", "#e9e5d6", 3, 0, 0.05, 0, 0.1),
    pdRed=("#b3231c", "#931a15", 5, 0, 0.05, 0, 0.35),
)
C, HW, F = 3.10, 1.22, 0.46  # the middle, half the width, the front of the counter
ZC = 1.02  # the counter's front edge
LINE = 2.16  # the line the sheets hang on
SHEET = (0.50, 0.70)
SHEETS = (0.56, 1.10, 1.64, 4.56, 5.10, 5.64)
RULES = ("iso", "hex", "mm", "log", "staff", "dots")


def ruled(n, w, h, k=1.0):
    """one sheet: white, a red margin at the left, and its ruling"""
    im, d = signs.new(w, h, (247, 245, 236))
    m = 0.1 * w
    if n == "iso":
        s = w / 6 * k
        for i in range(-30, 40):
            x = i * s
            d.line((x, 0, x, h), fill=(104, 160, 214), width=max(2, w // 130))
            for q in (-1, 1):
                d.line((0, i * s * 1.1547, w, i * s * 1.1547 + q * w * 0.57735), fill=(104, 160, 214), width=max(2, w // 130))
    elif n == "hex":
        s = w / 8 * k
        for r in range(-1, int(h / s / 1.5) + 2):
            for c in range(-1, int(w / s / 1.732) + 2):
                x, y = (c + 0.5 * (r % 2)) * s * 1.732, r * 1.5 * s
                p = [(x + s * math.sin(a), y + s * math.cos(a)) for a in [q * math.pi / 3 for q in range(7)]]
                d.line(p, fill=(146, 104, 178), width=max(2, w // 110))
    elif n == "mm":
        s = w / 25 * k
        for i in range(int(max(w, h) / s) + 1):
            t = max(1, w // 260) if i % 5 else max(3, w // 75)
            c = (240, 178, 120) if i % 5 else (226, 118, 40)
            d.line((i * s, 0, i * s, h), fill=c, width=t)
            d.line((0, i * s, w, i * s), fill=c, width=t)
    elif n == "log":
        for ax, N, L in ((0, 2, w), (1, 3, h)):
            for q in range(N):
                for v in range(1, 10):
                    p = (q + math.log10(v)) / N * L
                    t = max(4, w // 70) if v == 1 else max(1, w // 200)
                    c = (40, 130, 88) if v == 1 else (112, 178, 144)
                    d.line((p, 0, p, h) if ax == 0 else (0, h - p, w, h - p), fill=c, width=t)
    elif n == "staff":
        for r in range(6):
            for i in range(5):
                y = h * (0.09 + r * 0.155) + i * h * 0.019
                d.line((w * 0.08, y, w * 0.92, y), fill=(40, 44, 48), width=max(2, w // 130))
    else:
        s = w / 9 * k
        for i in range(1, int(w / s) + 1):
            for j in range(1, int(h / s) + 1):
                r = w / 75
                d.ellipse((i * s - r, j * s - r, i * s + r, j * s + r), fill=(120, 132, 140))
    return im, d, m


def pictures():
    for n in RULES:
        signs.save(ruled(n, 400, 560)[0], "pd-" + n)
    signs.save(ruled("hex", 1200, 1500, 0.8)[0], "pd-roof")
    # the cutting mat: fine grid, ruler along the top and the left
    im, d = signs.new(1600, 440, (23, 97, 79))
    s = 1600 / 40
    for i in range(41):
        d.line((i * s, 40, i * s, 440), fill=(62, 142, 120) if i % 5 else (150, 204, 186), width=2 if i % 5 else 4)
    for j in range(11):
        d.line((0, 40 + j * s, 1600, 40 + j * s), fill=(62, 142, 120) if j % 5 else (150, 204, 186), width=2 if j % 5 else 4)
    for i in range(200):
        x = i * s / 5
        d.line((x, 40, x, 40 - (22 if i % 25 == 0 else 14 if i % 5 == 0 else 8)), fill=(226, 240, 232), width=2)
    signs.save(im, "pd-mat")


def roof(t):
    """the giant sheet from the side: up behind the stall, over, and a curl at its lip. (d, z) for t in 0..1"""
    P = [(-1.05, 1.9), (-1.22, 2.9), (-1.10, 3.75), (-0.45, 4.12), (0.40, 3.92), (1.02, 3.50), (1.36, 3.36), (1.56, 3.50), (1.50, 3.72)]
    x = t * (len(P) - 1)
    i = min(len(P) - 2, int(x))
    f = x - i
    p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
    return tuple(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f**3) for a, b, c, e in zip(p0, p1, p2, p3))


def build(K):
    pictures()
    Q = K.quad
    Q((0.0, -2.9, 0.105), (0.0, 0.62, 0.105), (8.4, 0.62, 0.105), (8.4, -2.9, 0.105), "pave", dens=0.27)
    a, b = C - HW, C + HW
    # ---- the counter: a cutting mat for a front, a sloping mat on top
    K.lbox(a - 0.06, b + 0.06, -1.05, F + 0.06, 0.10, 0.20, "conc", "u", dens=0.5)
    Q((a, F, 0.20), (b, F, 0.20), (b, F, ZC), (a, F, ZC), "img:pd-mat", dens=1.2)
    Q((a, -0.95, 0.2), (a, F, 0.2), (a, F, ZC), (a, -0.95, ZC), "pdMat", dens=0.5)
    Q((b, F, 0.2), (b, -0.95, 0.2), (b, -0.95, ZC), (b, F, ZC), "pdMat", dens=0.5)
    Q((a, F, ZC), (b, F, ZC), (b, -0.12, ZC + 0.20), (a, -0.12, ZC + 0.20), "img:pd-mat", dens=1.0)
    K.lbox(a - 0.03, b + 0.03, F, F + 0.03, ZC - 0.03, ZC + 0.03, "woodL", "", dens=0.8)
    # ---- posts, back wall with shelves of paper
    for u in (a + 0.04, b - 0.04):
        K.lbox(u - 0.04, u + 0.04, F - 0.10, F - 0.02, ZC, 3.0, "woodL", "u", dens=0.6)
        K.lbox(u - 0.04, u + 0.04, -1.03, -0.95, 0.2, 3.0, "woodL", "u", dens=0.6)
    Q((a, -0.95, 0.2), (b, -0.95, 0.2), (b, -0.95, 2.6), (a, -0.95, 2.6), "woodL", dens=0.6)
    for z in (1.35, 1.72, 2.09):
        K.lbox(a + 0.05, b - 0.05, -0.95, -0.68, z - 0.02, z, "woodD", "b", dens=0.6)
        for i in range(9):
            u = a + 0.16 + i * 0.255
            K.lbox(u - 0.10, u + 0.10, -0.92, -0.70, z, z + 0.05 + 0.05 * ((i * 7) % 4), "pdPaper", "bu", vc=True)
    # ---- the giant sheet
    n, m = 30, 10
    g = [[(a - 0.42 + (2 * HW + 0.84) * j / m, *roof(i / n)) for j in range(m + 1)] for i in range(n + 1)]
    K.patch(g, "img:pd-roof", dens=0.8, smooth=True)
    K.patch([[(p[0], p[1] - 0.004, p[2] - 0.012) for p in r] for r in g][::-1], "img:pd-roof", dens=0.8, smooth=True)
    # ---- the name
    x0, x1, z0, z1 = C - 1.62, C + 1.62, 2.46, 3.10
    K.sign(
        "paid-downloads", (x0, F + 0.18, z0), (x1, F + 0.18, z0), (x1, F + 0.13, z1), (x0, F + 0.13, z1),
        dens=1.1, title="paid-downloads", line="ruled paper, as files", bg="#f3f0e4", ink="#0f3d33", edge="#a81f1a",
    )
    K.lbox(x0 - 0.03, x1 + 0.03, F + 0.06, F + 0.125, z0 - 0.03, z1 + 0.03, "pdDeep", dens=0.6)
    # ---- the lines of sheets
    for s, (u0, u1) in ((-1, (0.24, a)), (1, (b, 5.96))):
        e = u0 if s < 0 else u1
        K.tube((e, 0.40, 0.1), (e, 0.40, LINE + 0.28), 0.035, "woodL", 8, caps=True)
        K.tube((u0, 0.40, LINE + 0.02), (u1, 0.40, LINE + 0.02), 0.006, "black", 4)
    w, h = SHEET
    for n_, u in zip(RULES, SHEETS):
        for f in (1, -1):
            p = [(u - w / 2, 0.41, LINE - h), (u + w / 2, 0.41, LINE - h), (u + w / 2, 0.41, LINE), (u - w / 2, 0.41, LINE)]
            Q(*(p if f > 0 else [(x, 0.405, z) for x, _, z in (p[1], p[0], p[3], p[2])]), "img:pd-" + n_, dens=1.2)
        for q in (-0.16, 0.16):
            K.lbox(u + q - 0.012, u + q + 0.012, 0.39, 0.435, LINE - 0.05, LINE + 0.05, "pdRed", "", vc=True)
    # ---- the price board and the slot
    K.lbox(a + 0.12, a + 1.22, F, F + 0.05, 0.34, 0.88, "pdDeep", "b", dens=1.0)
    K.lbox(b - 1.00, b - 0.12, F, F + 0.05, 0.34, 0.88, "pdPaper", "b", dens=1.0)
    K.lbox(b - 0.90, b - 0.22, F + 0.05, F + 0.055, 0.52, 0.70, "black", "b", vc=True)
    K.lbox(b - 0.96, b - 0.16, F, F + 0.42, 0.38, 0.40, "woodL", "b", dens=0.8)
    # ---- lamps
    for u in (-0.6, 0.6):
        K.bulb((C + u, -0.2, 2.36), "A", 16, em=4)
    K.light("A", (C, -0.2, 3.1), 30, 0.25)
    for u in (1.1, 5.1):
        K.bulb((u, 0.75, LINE + 0.42), "A", 10, em=4)
    K.light("A", (C, 1.35, 1.9), 9, 0.2)
    K.lathe((b - 0.2, -0.35, ZC + 0.18), [(0.05, 0), (0.05, 0.05), (0.06, 0.08), (0.05, 0.2), (0.03, 0.24)], "glass", 12, em=5, es=2.4)
    K.light("B", (b - 0.24, -0.25, ZC + 0.34), 16, 0.05)
    # ---- who sells it, and the green around
    K.mesh(sdf.stand("#d9a441", "#2c3140", None, R=((0.25, 0.10, 1.10), (0.12, 0.34, 1.16)), L=((-0.25, 0.10, 1.10), (-0.12, 0.34, 1.14)), tris=0.7), (C - 0.25, -0.50, 0.12), 0.0, 1.0, name="keeper")
    H.yard(K, 6.3, 8.2, "banana")
    for u, d, r, h_, k in ((0.35, -0.5, 0.2, 0.34, 1), (5.7, -0.35, 0.2, 0.36, 1), (6.3, 0.2, 0.17, 0.30, 2)):
        K.pot(u, d, r, h_, k)
    K.META.update(slot=K.pt(b - 0.56, F + 0.06, 0.61), mat=K.pt(C, 0.17, ZC + 0.12))

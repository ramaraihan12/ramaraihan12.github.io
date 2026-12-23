"""chaBubbleTwitch: a woodcarver who streams the work. Every chat message is cut into a small wooden bubble and hung on the rail under the
eaves, newest on the left; the oldest drops into the basket. The sign is the biggest bubble of all, standing on the roof.
A = the lamps under the roof (street power), B = the oil lamp on the bench when they go out."""

import math
import numpy as np
import houses as H, sdf, signs, lib
from kit import R

lib.MAT.update(
    cbDark=("#5a3015", "#40210e", 5, 0.1, 0.3, 0.5, 0.25),
    cbMid=("#80481c", "#6a3a16", 4, 0.1, 0.2, 0.3, 0.25),
    cbLight=("#c08a4c", "#a06c36", 6, 0, 0.1, 0.4, 0.2),
    cbFresh=("#e0b577", "#cb9a5a", 7, 0, 0, 0.3, 0.1),
    cbGold=("#d9a441", "#b98328", 7, 0, 0.1, 0.1, 0.5),
    cbCream=("#f0e4c8", "#d8c8a4", 4, 0.1, 0.1, 0.1, 0.2),
    cbRed=("#8c2a1c", "#6d2016", 5, 0.1, 0.1, 0.2, 0.3),
)
U0, U1, FL = 0.85, 7.55, 0.30  # the posts, and the terrace floor
UB, DB = 6.22, -0.62  # the carver


def pictures():
    # one carved panel: a stem with leaves curling off both sides, the way they cut them in Jepara
    im, d = signs.new(320, 640, (112, 62, 26))
    lo, hi, mid = (58, 29, 12), (214, 156, 78), (160, 98, 44)
    d.rectangle((14, 14, 306, 626), outline=hi, width=6)
    d.rectangle((26, 26, 294, 614), fill=(74, 38, 16))

    def curl(cx, cy, r, s, up):
        p = []
        for i in range(40):
            t = i / 39
            a = up + s * t * 5.2
            q = r * (1 - t * 0.86)
            p.append((cx + s * q * math.cos(a), cy - q * math.sin(a)))
        d.line([(x + 3, y + 4) for x, y in p], fill=lo, width=17, joint="curve")
        d.line(p, fill=mid, width=15, joint="curve")
        d.line(p, fill=hi, width=6, joint="curve")
        x, y = p[-1]
        d.ellipse((x - 11, y - 11, x + 11, y + 11), fill=hi)

    d.line((160, 600, 160, 60), fill=mid, width=14)
    d.line((160, 600, 160, 60), fill=hi, width=5)
    for k in range(5):
        for s in (-1, 1):
            curl(160 + s * 62, 540 - k * 104, 52, s, -1.6)
    for k in range(4):
        y = 488 - k * 104
        d.polygon([(160, y - 24), (184, y), (160, y + 24), (136, y)], fill=hi, outline=lo)
    signs.save(im, "cbpanel")


def carver():
    """cross-legged behind a low bench, a checked sarong, sleeves rolled, a mallet hand and a chisel hand"""
    n = np.sin
    fd = lambda P: 0.004 * n(P[..., 0] * 44 + P[..., 2] * 20)
    fm = lambda P: 0.006 * n(P[..., 0] * 24 + P[..., 1] * 18)
    sh = lambda P: sdf.hexc("#e9e2d0") * (1 + 0.10 * n(P[:, 0] * 44 + P[:, 2] * 16))[:, None]
    sa = sdf.plaid("#1f5e66", "#12333c", "#d9c48a", 24)
    s, g, k, h, q = (sdf.Body() for _ in range(5))
    s.ell((0, 0, 0.36), (0.182, 0.132, 0.29), sh, 0.05, fd).cap((-0.145, 0, 0.605), (0.145, 0, 0.605), 0.068, 0.068, sh, 0.05, fd)
    g.ell((0, 0.04, 0.10), (0.21, 0.17, 0.11), sa, 0.05, fm)
    for x in (-1, 1):
        g.cap((x * 0.13, 0.06, 0.11), (x * 0.36, 0.26, 0.10), 0.10, 0.085, sa, 0.06, fm).cap((x * 0.36, 0.26, 0.09), (x * 0.02, 0.38, 0.07), 0.080, 0.060, sa, 0.05, fm)
        s.cap((x * 0.186, 0, 0.585), (x * 0.245, 0.06, 0.40), 0.060, 0.056, sh, 0.03, fd)
        k.cap((x * 0.245, 0.06, 0.40), (x * 0.150, 0.290, 0.42), 0.040, 0.028, sdf.SK, 0.02).ell((x * 0.140, 0.342, 0.425), (0.034, 0.045, 0.030), sdf.SK, 0.015)
    k.cap((0, -0.005, 0.60), (0, 0.012, 0.73), 0.052, 0.052, sdf.SK, 0.02)
    sdf.face(h, 0.03, 0.815, brow="#241c18", lip="#8a5647")
    q.ell((0, -0.020, 0.842), (0.082, 0.090, 0.084), "#1b1714", 0.008)
    for x in (-1, 1):  # headphones: this is a stream, after all
        q.ell((x * 0.086, 0.020, 0.810), (0.020, 0.034, 0.042), "#8c2a1c", 0.004)
    for i in range(8):
        a, b = math.pi * i / 8, math.pi * (i + 1) / 8
        q.cap((0.094 * math.cos(a), 0.018, 0.835 + 0.100 * math.sin(a)), (0.094 * math.cos(b), 0.018, 0.835 + 0.100 * math.sin(b)), 0.009, 0.009, "#2a2320", 0.003)
    return sdf.join(
        s.mesh(0.0130, 1500),
        g.mesh(0.0150, 1500),
        k.mesh(0.0072, 1500),
        h.mesh(0.0062, 2300),
        q.mesh(0.0075, 1300),
        rig=sdf.rig((0.186, 0, 0.585), (0.245, 0.06, 0.40), (0.140, 0.332, 0.425), waist=(0, 0, 0.22), sit=True),
    )


def rounded(w, h, r, n=7):
    """corners of a rounded board round (0,0), counter-clockwise from the lower right"""
    p = []
    for k, (x, z) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        for i in range(n + 1):
            a = -math.pi / 2 + (k + i / n) * math.pi / 2
            p.append((x * (w / 2 - r) + r * math.cos(a), z * (h / 2 - r) + r * math.sin(a)))
    return p + p[:1]


def turned(K, u, d, z0, z1):
    """a post off the lathe, with a carved foot and head"""
    h = z1 - z0
    K.lbox(u - 0.13, u + 0.13, d - 0.13, d + 0.13, z0, z0 + 0.34, "cbDark", "u", vc=True)
    K.lbox(u - 0.15, u + 0.15, d - 0.15, d + 0.15, z0 + 0.34, z0 + 0.38, "cbGold", "", vc=True)
    K.lathe((u, d, z0 + 0.38), [(0.12, 0), (0.12, 0.03), (0.07, 0.08), (0.11, 0.20), (0.115, 0.28), (0.08, 0.42), (0.062, 0.50), (0.085, 0.54), (0.085, 0.58), (0.066, 0.62), (0.066, h - 1.10), (0.085, h - 1.06), (0.085, h - 1.02), (0.06, h - 0.98), (0.105, h - 0.80), (0.12, h - 0.74)], "cbMid", 14, gloss=0.4)
    K.lbox(u - 0.13, u + 0.13, d - 0.13, d + 0.13, z1 - 0.38, z1, "cbDark", "", vc=True)


def build(K):
    pictures()
    Q = K.quad
    db, zc = -2.1, 2.78
    # ---- the terrace, its step, the carved wall behind
    K.lbox(U0 - 0.25, U1 + 0.25, db, 0.78, 0.08, FL, "tileF", "bu", dens=0.7)
    K.lbox(U0 - 0.28, U1 + 0.28, 0.78, 0.82, 0.08, FL + 0.01, "cbRed", "b", dens=0.7)
    K.lbox(3.3, 5.1, 0.82, 1.08, 0.08, 0.19, "tileF", "bu", dens=0.7)
    Q((U0 - 0.1, db, FL), (U1 + 0.1, db, FL), (U1 + 0.1, db, zc), (U0 - 0.1, db, zc), "cbMid", dens=0.7)
    Q((U0, 0.78, FL), (U0, db, FL), (U0, db, zc), (U0, 0.2, zc), "cbMid", dens=0.5)
    Q((U1, db, FL), (U1, 0.2, FL), (U1, 0.2, zc), (U1, db, zc), "cbMid", dens=0.5)
    Q((U0 - 0.1, 0.8, zc), (U0 - 0.1, db, zc), (U1 + 0.1, db, zc), (U1 + 0.1, 0.8, zc), "cbDark", dens=0.5)
    for i in range(7):
        u = U0 + 0.30 + i * 0.90
        Q((u, db + 0.03, FL + 0.55), (u + 0.70, db + 0.03, FL + 0.55), (u + 0.70, db + 0.03, FL + 1.95), (u, db + 0.03, FL + 1.95), "img:cbpanel", dens=1.1)
        for a in ((u - 0.05, u, FL + 0.50, FL + 2.0), (u + 0.70, u + 0.75, FL + 0.50, FL + 2.0), (u, u + 0.70, FL + 0.50, FL + 0.55), (u, u + 0.70, FL + 1.95, FL + 2.0)):
            K.lbox(a[0], a[1], db, db + 0.07, a[2], a[3], "cbLight", "b", vc=True)
        K.lbox(u, u + 0.70, db, db + 0.05, FL + 0.08, FL + 0.44, "cbDark", "b", dens=0.6)
    for u in (U0, U1):
        turned(K, u, 0.52, FL, zc)
    K.lbox(U0 - 0.2, U1 + 0.2, 0.42, 0.62, zc - 0.12, zc + 0.06, "cbDark", "", dens=0.6)
    # the rail they hang from
    zr = 2.62
    K.tube((U0, 0.40, zr), (U1, 0.40, zr), 0.028, "cbGold", 8)
    # ---- the roof, a carved fringe along its edge
    K.tiles(0.35, 8.05, -1.5, 4.02, 1.02, 2.94, tw=0.27, tl=0.36)
    K.tiles(0.35, 8.05, -1.5, 4.02, -3.3, 3.2, tw=0.5, tl=0.6)
    K.tube((0.30, -1.5, 4.06), (8.10, -1.5, 4.06), 0.085, "tile", 8, caps=True)
    m = 128
    K.patch([[(0.35 + 7.7 * i / m, 1.03, z) for z in (2.80 - 0.075 * abs(math.sin(i / m * math.pi * 32)), 2.97)] for i in range(m + 1)], "cbMid", vc=True)
    K.lbox(0.35, 8.05, 0.99, 1.045, 2.93, 2.985, "cbGold", "b", vc=True)
    for i in range(32):
        ring(K, 0.35 + 7.7 * (i + 0.5) / 32, 1.032, 2.845, [(0.026, 0), (0.018, 0.010), (0, 0.012)], "cbGold", 8)
    for s, u in ((-1, 0.35), (1, 8.05)):
        a = [(u, -1.5, 3.9), (u, 0.98, 2.84), (u, 0.98, 2.98), (u, -1.5, 4.06)]
        Q(*(a if s > 0 else [a[1], a[0], a[3], a[2]]), "cbDark", dens=0.5)
    # ---- the sign: a bubble with its tail toward the carver
    cu, cz, w, h, ds = 4.20, 3.74, 5.30, 1.36, 1.10
    rim = rounded(w, h, 0.34)
    K.patch([[(cu + x * k, ds + o, cz + z * k) for k, o in ((1.0, -0.16), (1.0, -0.01), (0.985, 0.0), (0.93, 0.0), (0.5, 0.0), (0.001, 0.0))] for x, z in rim], "cbMid", dens=0.8, vc=True)
    K.patch([[(cu + x, ds + o, cz + z) for o in (-0.16, -0.01)] for x, z in rim][::-1], "cbDark", vc=True)
    for a, b in zip(rim, rim[1:]):
        if math.dist(a, b) > 1e-4:
            K.tube((cu + a[0], ds, cz + a[1]), (cu + b[0], ds, cz + b[1]), 0.045, "cbGold", 7)
    t0, t1, tip = (5.55, cz - h / 2 + 0.03), (6.20, cz - h / 2 + 0.03), (6.36, 2.74)
    mid = lambda a, b, k: (a[0] + (b[0] - a[0]) * k + 0.10 * math.sin(k * math.pi) * (-1 if a is t0 else -0.6), a[1] + (b[1] - a[1]) * k)
    L, Rr = [mid(t0, tip, i / 6) for i in range(7)], [mid(t1, tip, i / 6) for i in range(7)]
    K.patch([[(L[6 - i][0], ds + 0.002, L[6 - i][1]), (Rr[6 - i][0], ds + 0.002, Rr[6 - i][1])] for i in range(7)][::-1], "cbMid", vc=True)
    for p in (L, Rr):
        for a, b in zip(p, p[1:]):
            K.tube((a[0], ds, a[1]), (b[0], ds, b[1]), 0.040, "cbGold", 7)
    a, b, z0, z1 = cu - 2.42, cu + 2.42, cz - 0.52, cz + 0.52
    K.sign(
        "chaBubbleTwitch",
        (a, ds + 0.012, z0),
        (b, ds + 0.012, z0),
        (b, ds + 0.012, z1),
        (a, ds + 0.012, z1),
        dens=0.9,
        title="chaBubbleTwitch",
        line="Twitch chat, hung up as wooden bubbles",
        bg="#80481c",
        ink="#fff5e0",
        edge="#ffd97a",
    )
    for u in (2.6, 5.6):
        K.tube((u, 0.3, 3.2), (u, ds - 0.14, 3.7), 0.025, "iron", 6)
    for u in (2.3, 4.2, 6.1):
        K.tube((u, ds - 0.05, cz + h / 2), (u, ds + 0.48, cz + h / 2 + 0.22), 0.013, "iron", 5)
        K.lathe((u, ds + 0.50, cz + h / 2 + 0.08), [(0.11, 0), (0.05, 0.09), (0.02, 0.13)], "cbGold", 10)
        K.light("A", (u, ds + 0.56, cz + h / 2 + 0.05), 13, 0.05)
    # ---- the bench: low, thick, full of chips
    K.lbox(UB - 0.72, UB + 0.62, DB + 0.26, DB + 0.82, FL + 0.24, FL + 0.32, "cbLight", "", dens=1.0)
    for x in (-0.62, 0.52):
        for y in (0.30, 0.76):
            K.lbox(UB + x - 0.04, UB + x + 0.04, DB + y - 0.03, DB + y + 0.03, FL, FL + 0.24, "cbDark", "u", vc=True)
    K.lbox(UB - 0.55, UB + 0.55, DB - 0.35, DB + 0.24, FL, FL + 0.035, "cloth1", "u", dens=0.7)
    K.mesh(carver(), (UB, DB, FL + 0.03), 0.42, 1.12, name="carver")
    for i in range(6):
        u, L0 = UB + 0.28 + i * 0.048, R.uniform(0.15, 0.2)
        K.tube((u, DB + 0.40, FL + 0.332), (u + 0.02, DB + 0.40 + L0 * 0.6, FL + 0.332), 0.010, ["cbRed", "cbGold", "cbDark"][i % 3], 5)
        K.tube((u + 0.02, DB + 0.40 + L0 * 0.6, FL + 0.332), (u + 0.034, DB + 0.40 + L0 * 1.25, FL + 0.330), 0.006, "steel", 4)
    for i in range(46):  # chips, curled
        a, r = R.uniform(0, 6.28), R.uniform(0.2, 1.0)
        u, d = UB + r * 0.95 * math.cos(a), DB + 0.62 + r * 0.60 * math.sin(a)
        if d > 0.7:
            continue
        on = abs(u - UB + 0.05) < 0.62 and DB + 0.28 < d < DB + 0.8
        z = FL + (0.325 if on else 0.008)
        c, s = math.cos(a * 3) * 0.032, math.sin(a * 3) * 0.032
        K.patch([[(u + c * x - s * y * 0.5, d + s * x + c * y * 0.5, z + 0.016 * abs(x)) for y in (-1, 1)] for x in (-1, 0, 1)][::-1], "cbFresh", vc=True)
    # the oil lamp
    ul, dl = UB + 0.47, DB + 0.50
    K.lathe((ul, dl, FL + 0.32), [(0.05, 0), (0.055, 0.02), (0.02, 0.035), (0.045, 0.06), (0.045, 0.085), (0.025, 0.10)], "brass", 12)
    K.lathe((ul, dl, FL + 0.42), [(0.024, 0), (0.040, 0.04), (0.034, 0.09), (0.020, 0.14), (0.020, 0.18)], "glass", 12, em=5, es=2.6)
    K.light("B", (ul - 0.05, dl - 0.02, FL + 0.56), 20, 0.05)
    # ---- the stream: a telephone in the middle of a ring lamp, on three legs
    ur, dr, zz = 5.02, -0.42, 1.18
    for q in range(3):
        a = 0.5 + q * 2.094
        K.tube((ur + 0.27 * math.cos(a), dr + 0.27 * math.sin(a), FL), (ur, dr, 0.86), 0.011, "iron", 5)
    K.tube((ur, dr, 0.86), (ur, dr, zz - 0.17), 0.013, "iron", 5)
    ax, ay = math.cos(0.60), math.sin(0.60)  # the way it looks: at the carver, and a little at us
    P = lambda r, a, o=0.0: (ur + ax * o - ay * r * math.cos(a), dr + ay * o + ax * r * math.cos(a), zz + r * math.sin(a))
    g = [[P(r, a, o) for r, o in ((0.175, 0.0), (0.175, 0.03), (0.115, 0.03), (0.115, 0.0))] for a in [i / 24 * 2 * math.pi for i in range(25)]]
    K.patch(g, "enamel", vc=True, em=4, es=2.6)
    K.patch(g[::-1], "enamel", vc=True, em=4, es=2.6)
    f = lambda x, z, o: (ur + ax * o - ay * x, dr + ay * o + ax * x, zz + z)
    for o, sgn in ((0.022, 1), (0.008, -1)):
        a = [f(-0.04, -0.082, o), f(0.04, -0.082, o), f(0.04, 0.082, o), f(-0.04, 0.082, o)]
        K.quad(*(a if sgn < 0 else [a[1], a[0], a[3], a[2]]), "black", vc=True)
    K.light("A", (ur + ax * 0.12, dr + ay * 0.12, zz), 9, 0.12)
    # ---- the basket the old ones end in, blanks along the wall, a carved horse
    ubk, dbk = 1.38, 0.10
    K.lathe((ubk, dbk, FL), [(0.30, 0), (0.36, 0.22), (0.40, 0.42), (0.42, 0.45), (0.40, 0.46), (0.36, 0.40), (0.33, 0.24), (0, 0.24)], "cbLight", 20)
    for i in range(5):
        K.lathe((ubk, dbk, FL + 0.06 + i * 0.08), [(0.318 + i * 0.019, 0), (0.330 + i * 0.019, 0.012), (0.318 + i * 0.019, 0.024)], "cbGold", 20)
    for u, d, a, wd, hd in ((1.22, 0.02, 0.5, 0.42, 0.24), (1.50, 0.12, -0.35, 0.44, 0.24), (1.36, 0.28, 0.15, 0.40, 0.22)):
        plank(K, u, d, FL + 0.47, wd, hd, a)
    for i in range(7):
        K.lbox(2.35 + i * 0.09, 2.41 + i * 0.09, db + 0.08, db + 0.34, FL, FL + 1.0 + 0.25 * R.random(), ["cbFresh", "cbLight"][i % 2], "u", vc=True)
    K.lbox(3.25, 4.55, -1.75, -1.25, FL, FL + 0.44, "cbDark", "u", dens=0.7)
    K.lbox(3.20, 4.60, -1.80, -1.20, FL + 0.44, FL + 0.49, "cbLight", "", dens=0.7)
    horse(K, 3.92, -1.48, FL + 0.49)
    # ---- lamps
    for u in (2.3, 4.2, 6.1):
        K.tube((u, -0.55, 2.40), (u, -0.55, zc), 0.007, "iron", 4)
        K.lathe((u, -0.55, 2.22), [(0.02, 0), (0.10, 0.03), (0.13, 0.10), (0.10, 0.17), (0.02, 0.20)], "curtain", 14, em=4, es=2.0)
        K.light("A", (u, -0.55, 2.16), 22, 0.10)
    K.light("A", (4.2, 1.6, 2.55), 16, 0.25)
    # ---- outside
    for i in range(3):
        K.lathe((8.05, 0.55 + i * 0.02, 0.1 + i * 0.27), [(0.21, 0), (0.22, 0.26), (0, 0.262)], "cbDark" if i % 2 else "cbMid", 14)
    K.lathe((7.98, 0.98, 0.1), [(0.17, 0), (0.18, 0.24), (0, 0.242)], "cbLight", 14)
    K.pot(0.28, 0.70, 0.16, 0.30, 1)
    K.pot(0.60, 0.95, 0.11, 0.2, 2)
    H.sandal(K, 3.72, 1.20, 0.3, 0.1, "g3")
    H.sandal(K, 3.86, 1.22, 0.2, 0.1, "g3")
    K.META.update(
        rail=[K.pt(U1 - 0.1, 0.46, zr), K.pt(U0 + 0.1, 0.46, zr)],
        bench=K.pt(UB - 0.16, DB + 0.56, FL + 0.36),
        phone=K.pt(ur, dr + 0.03, zz),
        basket=K.pt(ubk, dbk + 0.05, FL + 0.45),
        flame=K.pt(ul, dl, FL + 0.50),
        tail=K.pt(tip[0], ds, tip[1]),
        ears=[K.pt(UB, DB + 0.5, 1.0), K.pt(4.2, 0.4, 2.2)],
    )


def plank(K, u, d, z, w, h, a):
    """an old bubble, thrown in the basket"""
    o, c, s = K.tf, math.cos(a), math.sin(a)
    K.tf = lambda x, y, q: o(u + x * c - q * s * 0.9, d + y + q * 0.25, z + x * s * 0.9 + q * c)
    p = rounded(w, h, 0.07, 3)
    K.patch([[(x * k, y, q * k) for k, y in ((1, -0.02), (1, 0.02), (0.86, 0.026), (0.001, 0.026))] for x, q in p], "cbLight", vc=True)
    K.tf = o


def horse(K, u, d, z):
    """a small carved horse, still pale"""
    b = sdf.Body()
    W = "#d8ab6c"
    b.ell((0, 0, 0.30), (0.085, 0.20, 0.095), W, 0.04).cap((0, 0.15, 0.34), (0, 0.25, 0.53), 0.065, 0.045, W, 0.05).cap((0, 0.25, 0.54), (0, 0.36, 0.48), 0.045, 0.030, W, 0.03)
    b.cap((0, -0.19, 0.33), (0, -0.28, 0.16), 0.030, 0.018, W, 0.03).cap((0, 0.13, 0.42), (0, 0.23, 0.60), 0.022, 0.020, "#a06c36", 0.02)
    for x in (-1, 1):
        b.cap((x * 0.045, 0.13, 0.26), (x * 0.050, 0.15 + 0.05 * (x > 0), 0.02), 0.036, 0.020, W, 0.03).cap((x * 0.045, -0.13, 0.26), (x * 0.050, -0.16 - 0.03 * x, 0.02), 0.040, 0.020, W, 0.03)
        b.cap((x * 0.022, 0.235, 0.57), (x * 0.026, 0.235, 0.63), 0.012, 0.005, W, 0.01)
    K.mesh(sdf.join(b.mesh(0.013, 900)), (u, d, z), 1.25, 1.0)


def ring(K, u, d, z, prof, mat, seg=18):
    """a round fitting on an upright face: prof is (radius, how far out)"""
    g = [[(u + r * math.cos(a), d + o, z + r * math.sin(a)) for r, o in prof] for a in [i / seg * 2 * math.pi for i in range(seg + 1)]]
    K.patch(g, mat, vc=True, smooth=True)

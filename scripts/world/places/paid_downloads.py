"""paid-downloads: a paper stall under one giant sheet of its own paper, lifted at the front like a page being turned. Six sheets hang on
a line, three on each side; the view draws those. On the counter a cutting mat slopes down to a slit: a paid sheet goes in there and comes
out of the mouth in the front, between twelve lamps, onto a chute.
A = the bulbs (street power), B = the battery lamp on the counter when they go out."""

import math
import numpy as np
import houses as H, sdf, signs, lib
from places.shop_support_bot import cut_apron

lib.MAT.update(
    pdMat=("#1a6b57", "#14574a", 3, 0.05, 0.05, 0.05, 0.25),
    pdDeep=("#0f3d33", "#0b2e27", 3, 0.1, 0.1, 0.1, 0.25),
    pdPaper=("#f6f3e8", "#ece8da", 3, 0, 0, 0, 0.1),
    pdRed=("#b3231c", "#9a1b16", 5, 0, 0.05, 0, 0.35),
    pdKraft=("#9c7040", "#8a6136", 5, 0, 0, 0.1, 0.05),
    pdBlue=("#35628f", "#2b5179", 5, 0, 0, 0, 0.35),
    pdYel=("#e2ac35", "#cc9526", 5, 0, 0, 0, 0.35),
    pdBack=("#8a6038", "#70492a", 4, 0, 0, 0.3, 0.05),
)
C, HW, F = 3.10, 1.28, 0.46  # the middle, half the width, the front of the counter
PU, PW, PH = 3.74, 0.44, 0.616  # where a paid sheet is worked on, and how large it is there
ZF, ZB, DB = 0.98, 1.24, -0.14  # the cutting mat: its front edge, its back edge
SL = 2.58  # left of here the counter is flat, for the payment box
LINE = 2.16  # the line the sheets hang on
SHEET = (0.50, 0.70)
SHEETS = (0.52, 1.04, 1.56, 4.64, 5.16, 5.68)
INK, GRID = (226, 240, 232), (74, 156, 132)


def mat(name, w, h, px, edge=0.0):
    """a cutting mat, w by h metres. With an edge, a ruler runs along the side towards you and up its left."""
    W, H_ = round(w * px), round(h * px)
    im, d = signs.new(W, H_, (24, 100, 82))
    x0, y0, s = edge * px, H_ - edge * px, 0.05 * px
    for i in range(int((W - x0) / s) + 1):
        d.line((x0 + i * s, 0, x0 + i * s, y0), fill=INK if i % 5 == 0 else GRID, width=round(px * (0.006 if i % 5 == 0 else 0.0035)))
    for j in range(int(y0 / s) + 1):
        d.line((x0, y0 - j * s, W, y0 - j * s), fill=INK if j % 5 == 0 else GRID, width=round(px * (0.006 if j % 5 == 0 else 0.0035)))
    if edge:
        f = signs.font(round(px * 0.062), 900)
        for ax, n in ((0, int((W - x0) / s) + 1), (1, int(y0 / s) + 1)):
            for i in range(n):
                t = (0.014 if i % 5 else edge) * px
                d.line((x0 + i * s, y0, x0 + i * s, y0 + t) if ax == 0 else (x0 - t, y0 - i * s, x0, y0 - i * s), fill=INK, width=round(px * 0.005))
                if i % 5 == 0:
                    d.text((x0 + (i * s if ax == 0 else 0) + px * 0.010 - (px * 0.062 if ax else 0), y0 + px * 0.004 - (i * s + px * 0.07 if ax else 0)), str(i), font=f, fill=INK)
    signs.save(im, name)


def pictures():
    # the giant sheet: hexagons, and a red margin down its left side
    w, h = 1190, 1330  # 350 to the metre
    im, d = signs.new(w, h, (247, 244, 234))
    s = 76
    for r in range(-1, int(h / s / 1.5) + 2):
        for c in range(-1, int(w / s / 1.732) + 2):
            x, y = (c + 0.5 * (r % 2)) * s * 1.732, r * 1.5 * s
            d.line([(x + s * math.sin(q * math.pi / 3), y + s * math.cos(q * math.pi / 3)) for q in range(7)], fill=(128, 98, 176), width=9)
    d.rectangle((0, 0, 126, h), fill=(247, 244, 234))
    d.line((126, 0, 126, h), fill=(190, 34, 28), width=14)
    signs.save(im, "pd-roof")
    mat("pd-mat", b_ - SL, math.hypot(F - DB, ZB - ZF), 800, 0.112)
    mat("pd-front", 2 * HW, ZF - 0.2, 620)
    im, d = signs.new(560, 420, (236, 230, 212))
    d.rectangle((0, 0, 560, 120), fill=(53, 98, 143))
    signs.txt(d, 560, "TEST", 62, 104, (246, 243, 232))
    signs.txt(d, 560, "PAYMENTS", 208, 104, (24, 48, 76))
    d.rectangle((90, 296, 470, 330), fill=(28, 32, 36))
    signs.save(im, "pd-box")


a_, b_ = C - HW, C + HW
BACK = [(-1.02, 2.76), (-0.60, 2.94), (-0.08, 3.06), (0.40, 3.20)]
LEFT = BACK + [(0.76, 3.42), (0.94, 3.70), (0.95, 3.98), (0.80, 4.18)]
RIGHT = BACK + [(0.72, 3.38), (0.84, 3.66), (0.74, 3.95), (0.46, 4.02)]


def roof(t, v):
    """the giant sheet: from the back wall up and forward, and its lip turned up like a page. The right corner has curled further."""
    k = v * v * (3 - 2 * v)
    P = [((1 - k) * p[0] + k * q[0], (1 - k) * p[1] + k * q[1]) for p, q in zip(LEFT, RIGHT)]
    x = t * (len(P) - 1)
    i = min(len(P) - 2, int(x))
    f = x - i
    p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
    d, z = (0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f**3) for a, b, c, e in zip(p0, p1, p2, p3))
    return (a_ - 0.40 + (2 * HW + 0.80) * v, d, z + 0.03 * math.sin(v * 5.2 + 0.6) * t)


def keeper():
    """short dark hair under a red band, a blue shirt with the sleeves pushed up, a cream apron. Nobody sees her below the counter."""
    n = np.sin
    fd = lambda P: 0.004 * n(P[..., 0] * 44 + P[..., 2] * 21) * n(P[..., 2] * 13 + P[..., 1] * 30 + 1)
    sh = lambda P: sdf.hexc("#3a6ea8") * (1 + 0.12 * n(P[:, 0] * 42 + P[:, 2] * 17))[:, None]
    HA, SK = "#1d1512", sdf.SK
    s, k, h, q, r = (sdf.Body() for _ in range(5))
    s.ell((0, 0, 1.17), (0.152, 0.106, 0.23), sh, 0.05, fd).ell((0, 0.004, 0.99), (0.148, 0.110, 0.15), sh, 0.05, fd)
    s.cap((-0.118, -0.004, 1.355), (0.118, -0.004, 1.355), 0.057, 0.057, sh, 0.05, fd).collar(-0.001, 1.437, 0.0595, 0.075, "#e4e9ee")
    for x in (-1, 1):
        s.cap((x * 0.160, -0.004, 1.335), (x * 0.255, 0.045, 1.130), 0.052, 0.047, sh, 0.03, fd)
        s.cap((x * 0.255, 0.045, 1.130), (x * 0.262, 0.140, 1.090), 0.046, 0.043, sh, 0.02, fd)
        k.cap((x * 0.260, 0.110, 1.100), (x * 0.268, 0.318, 1.012), 0.033, 0.023, SK, 0.02).ell((x * 0.268, 0.362, 0.996), (0.034, 0.045, 0.019), SK, 0.015)
        k.cap((x * 0.244, 0.345, 1.002), (x * 0.226, 0.380, 0.992), 0.011, 0.009, SK, 0.008)
        for f in (-1.4, -0.45, 0.45, 1.4):
            k.cap((x * 0.268 + f * 0.016, 0.385, 0.990), (x * 0.266 + f * 0.018, 0.428, 0.972), 0.0092, 0.0080, SK, 0.005)
    k.cap((0, 0.0, 1.39), (0, 0.016, 1.50), 0.046, 0.046, SK, 0.02)
    sdf.face(h, 0.030, 1.582, brow="#241a16", lip="#9a5a50")
    # a bob: round behind, down past the ears, open at the face
    q.ell((0, -0.004, 1.614), (0.086, 0.094, 0.088), HA, 0.012).ell((0, -0.030, 1.540), (0.088, 0.070, 0.084), HA, 0.03)
    q.hole((0, 0.112, 1.552), (0.066, 0.100, 0.076)).hole((0, 0.03, 1.435), (0.2, 0.2, 0.028))
    for i in range(12):  # the band, over the top from ear to ear
        u, v = (math.pi * (0.06 + 0.88 * t / 12) for t in (i, i + 1))
        r.cap(*((0.0885 * math.cos(w), 0.022, 1.598 + 0.108 * math.sin(w)) for w in (u, v)), 0.011, 0.011, "#b3231c", 0.004)
    ms = [s.mesh(0.0128, 1900), k.mesh(0.0068, 1700), h.mesh(0.0062, 2300), q.mesh(0.0085, 900), r.mesh(0.0055, 420)]
    m = sdf.join(*ms, rig=sdf.rig((0.160, -0.004, 1.335), (0.255, 0.045, 1.130), (0.268, 0.355, 1.000), waist=(0, 0, 0.97)))
    return cut_apron(m, "#e9dfc6", 0.152, 1.0)


def stamp(k):
    """a rubber stamp, on its foot at the origin"""
    k.box(-0.075, 0.075, -0.036, 0.036, 0.0, 0.016, "pdRed", skip="b")
    k.box(-0.080, 0.080, -0.040, 0.040, 0.016, 0.044, "woodD")
    k.lathe((0, 0, 0.044), [(0.026, 0), (0.014, 0.018), (0.014, 0.040), (0.027, 0.062), (0.026, 0.080), (0, 0.092)], "woodL", 12)


def slope(d):
    return ZF + (F - d) / (F - DB) * (ZB - ZF)


def build(K):
    pictures()
    Q = K.quad
    a, b = a_, b_
    vc = dict(vc=True)
    Q((0.0, -2.9, 0.105), (0.0, 0.62, 0.105), (8.4, 0.62, 0.105), (8.4, -2.9, 0.105), "pave", dens=0.27)
    # ---- the counter: a cutting mat for a front, and a sloping one on top
    K.lbox(a - 0.06, b + 0.06, -1.05, F + 0.06, 0.10, 0.20, "conc", "u", dens=0.5)
    Q((a, F, 0.20), (b, F, 0.20), (b, F, ZF), (a, F, ZF), "img:pd-front", dens=1.3)
    Q((a, -0.95, 0.2), (a, F, 0.2), (a, F, ZF), (a, -0.95, ZF), "pdMat", dens=0.4)
    Q((b, F, 0.2), (b, -0.95, 0.2), (b, -0.95, ZF), (b, F, ZF), "pdMat", dens=0.4)
    Q((SL, F, ZF), (b, F, ZF), (b, DB, ZB), (SL, DB, ZB), "img:pd-mat", dens=1.9)
    for u, w in ((SL, 1), (b, -1)):  # its cheeks
        p = [(u, DB, ZF), (u, F, ZF), (u, F, ZF + 0.001), (u, DB, ZB)]
        Q(*(p if w > 0 else [p[1], p[0], p[3], p[2]]), "pdMat", dens=0.7)
    Q((b, DB, ZF), (SL, DB, ZF), (SL, DB, ZB), (b, DB, ZB), "pdMat", dens=0.4)
    Q((a, F, ZF), (SL, F, ZF), (SL, DB, ZF), (a, DB, ZF), "woodL", dens=0.9)
    K.lbox(a - 0.03, b + 0.03, F, F + 0.03, ZF - 0.035, ZF + 0.012, "woodL", "", dens=0.8)
    K.lbox(PU - PW / 2 - 0.03, PU + PW / 2 + 0.03, F - 0.034, F - 0.006, ZF + 0.012, ZF + 0.017, "black", "", **vc)  # the slit
    # ---- posts and the back wall
    for u in (a + 0.04, b - 0.04):
        K.lbox(u - 0.04, u + 0.04, F - 0.10, F - 0.02, ZF, 3.13, "woodL", "u", dens=0.6)
        K.lbox(u - 0.04, u + 0.04, -1.03, -0.95, 0.2, 2.74, "woodL", "u", dens=0.6)
    K.lbox(a, b, 0.33, 0.39, 3.06, 3.12, "woodL", "", dens=0.5)
    Q((a, -0.95, 0.9), (b, -0.95, 0.9), (b, -0.95, 2.72), (a, -0.95, 2.72), "pdBack", dens=0.6)
    Q((b, -0.96, 0.2), (a, -0.96, 0.2), (a, -0.96, 2.72), (b, -0.96, 2.72), "pdBack", dens=0.3)
    shelves(K, a, b)
    # ---- the giant sheet, both of its faces and the thin edge between them
    n, m = 34, 12
    g = np.array([[roof(i / n, j / m) for j in range(m + 1)] for i in range(n + 1)])
    nn = -np.cross(np.gradient(g, axis=0), np.gradient(g, axis=1))
    nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    top, low = g + nn * 0.005, g - nn * 0.005
    tup = lambda G: [[tuple(p) for p in r] for r in G]
    K.patch(tup(top), "img:pd-roof", dens=0.75, smooth=True, em=4, es=0.13)
    K.patch(tup(low[::-1]), "img:pd-roof", dens=1.0, smooth=True, em=4, es=0.13)
    for e, f in ((top[-1], low[-1]), (low[0], top[0]), (low[:, 0], top[:, 0]), (top[:, -1], low[:, -1])):
        K.patch([[tuple(p), tuple(q)] for p, q in zip(e, f)], "pdPaper", em=4, es=0.13, **vc)
    # ---- the name
    x0, x1, z0, z1 = C - 1.66, C + 1.66, 2.46, 3.11
    K.sign(
        "paid-downloads", (x0, F + 0.18, z0), (x1, F + 0.18, z0), (x1, F + 0.13, z1), (x0, F + 0.13, z1),
        dens=1.1, title="paid-downloads", line="ruled paper, as files", bg="#f3f0e4", ink="#0f3d33", edge="#a81f1a",
    )
    K.lbox(x0 - 0.03, x1 + 0.03, F + 0.06, F + 0.125, z0 - 0.03, z1 + 0.03, "pdDeep", dens=0.6)
    # ---- the two lines the sheets hang on, and a bulb over each
    for u0, u1, e in ((0.22, a, 0.22), (b, 5.98, 5.98)):
        K.tube((e, 0.40, 0.1), (e, 0.40, 2.72), 0.034, "woodL", 8, caps=True)
        K.tube((u0, 0.40, LINE + 0.02), (u1, 0.40, LINE + 0.02), 0.006, "black", 4)
        q = [(u0 + (u1 - u0) * i / 6, 0.40, 2.68 - 0.10 * 4 * (i / 6) * (1 - i / 6)) for i in range(7)]
        for p, r in zip(q, q[1:]):
            K.tube(p, r, 0.006, "black", 4)
        u = (u0 + u1) / 2
        K.lathe((u, 0.40, 2.50), [(0.018, 0), (0.022, 0.03), (0.012, 0.08)], "black", 8)
        K.bulb((u, 0.40, 2.44), "A", 9, em=4)
        K.light("A", (u, 1.25, 2.1), 5, 0.2)
    # ---- the price board: the view hangs its flaps in this frame
    x0, x1, z0, z1 = a + 0.08, a + 1.32, 0.29, 0.87
    K.lbox(x0, x1, F, F + 0.03, z0, z1, "black", "b", dens=0.7)
    for p in ((x0 - 0.02, x1 + 0.02, z1, z1 + 0.04), (x0 - 0.02, x1 + 0.02, z0 - 0.04, z0), (x0 - 0.03, x0 + 0.02, z0, z1), (x1 - 0.02, x1 + 0.03, z0, z1)):
        K.lbox(p[0], p[1], F, F + 0.07, p[2], p[3], "pdPaper", "b", dens=0.9)
    # ---- the mouth a paid file comes out of, its panel, and the chute below
    K.lbox(PU - 0.52, PU + 0.52, F, F + 0.04, 0.44, 0.955, "pdDeep", "b", dens=0.8)
    K.lbox(PU - 0.25, PU + 0.25, F + 0.04, F + 0.043, 0.70, 0.815, "black", "b", **vc)
    K.lbox(PU - 0.275, PU + 0.275, F + 0.04, F + 0.055, 0.815, 0.835, "pdDeep", "b", **vc)
    lamps = [(-0.445, 0.555 + 0.105 * i) for i in range(3)] + [(-0.275 + 0.11 * i, 0.892) for i in range(6)] + [(0.445, 0.765 - 0.105 * i) for i in range(3)]
    for x, z in lamps:
        ring(K, PU + x, F + 0.04, z, [(0.036, 0), (0.034, 0.012), (0.026, 0.012), (0.024, 0.004), (0, 0.004)], "brass", 12)
    r0, r1 = (F + 0.04, 0.705), (0.93, 0.285)
    hw = PW / 2 + 0.035
    Q((PU - hw, *r1), (PU + hw, *r1), (PU + hw, *r0), (PU - hw, *r0), "woodL", dens=1.0)
    for s in (-1, 1):
        u = PU + s * hw
        for w in (0.0, 0.022):
            x = u + s * w
            p = [(x, F + 0.04, 0.50), (x, r1[0] + 0.025, r1[1] - 0.045), (x, r1[0] + 0.025, r1[1] + 0.06), (x, F + 0.04, 0.775)]
            f = (s > 0) == (w == 0)  # inner faces look inwards
            Q(*(p if f else [p[1], p[0], p[3], p[2]]), "pdDeep", dens=0.7)
        e0, e1 = sorted((u, u + s * 0.022))
        Q((e0, r1[0] + 0.025, r1[1] + 0.06), (e1, r1[0] + 0.025, r1[1] + 0.06), (e1, F + 0.04, 0.775), (e0, F + 0.04, 0.775), "pdRed", **vc)
        Q((e0, r1[0] + 0.025, r1[1] - 0.045), (e1, r1[0] + 0.025, r1[1] - 0.045), (e1, r1[0] + 0.025, r1[1] + 0.06), (e0, r1[0] + 0.025, r1[1] + 0.06), "pdRed", **vc)
    K.lbox(PU - hw, PU + hw, r1[0], r1[0] + 0.025, r1[1] - 0.045, r1[1] + 0.035, "pdRed", "", **vc)
    K.light("A", (PU, 1.25, 1.05), 5, 0.15)
    # ---- on the counter: the payment box, and what lies on the mat
    ub, db = 2.16, 0.06
    K.lbox(ub - 0.21, ub + 0.21, db - 0.15, db + 0.15, ZF, ZF + 0.33, "pdBlue", "uf", dens=0.8)
    Q((ub - 0.21, db + 0.15, ZF), (ub + 0.21, db + 0.15, ZF), (ub + 0.21, db + 0.15, ZF + 0.33), (ub - 0.21, db + 0.15, ZF + 0.33), "img:pd-box", dens=2.2)
    K.lathe((ub, db, ZF + 0.33), [(0.045, 0), (0.045, 0.014), (0.032, 0.018)], "steel", 12)
    on = lambda u, d, e=0.0: (u, d, slope(d) + e)
    flat = lambda pts, m: Q(*[on(u, d, 0.006) for u, d in pts], m, **vc)
    flat([(2.72, 0.30), (3.36, 0.36), (3.355, 0.41), (2.715, 0.35)], "pdYel")  # a ruler
    K.tube(on(2.80, 0.16, 0.012), on(3.02, 0.02, 0.012), 0.009, "pdRed", 6, caps=True)
    K.tube(on(3.02, 0.02, 0.012), on(3.045, 0.004, 0.012), 0.009, "pdKraft", 6, r2=0.001)
    K.lbox(4.06, 4.24, 0.05, 0.17, slope(0.17) - 0.02, slope(0.11) + 0.012, "black", "u", **vc)  # the ink pad
    c, s = math.cos(math.atan2(ZB - ZF, F - DB)), math.sin(math.atan2(ZB - ZF, F - DB))
    old = K.tf
    st = (4.15, 0.11, slope(0.11) + 0.013)
    K.tf = lambda x, y, z: old(st[0] + x, st[1] + y * c + z * s, st[2] - y * s + z * c)
    K.part("stamp", stamp)
    K.tf = old
    # ---- lamps
    for u in (-0.62, 0.62):
        K.tube((C + u, -0.25, 3.0), (C + u, -0.25, 2.50), 0.006, "black", 4)
        K.bulb((C + u, -0.25, 2.42), "A", 10, em=4)
    K.light("A", (C, 0.1, 2.85), 16, 0.25)
    K.light("A", (C - 0.9, 1.7, 3.0), 13, 0.2)
    K.light("A", (C + 0.9, 1.7, 3.0), 13, 0.2)
    K.light("A", (C, 1.6, 1.3), 6, 0.2)
    ul, dl = 2.47, -0.03
    K.lathe((ul, dl, ZF), [(0.05, 0), (0.05, 0.05), (0.035, 0.06)], "black", 12)
    K.lathe((ul, dl, ZF + 0.06), [(0.040, 0), (0.046, 0.05), (0.046, 0.16), (0.036, 0.19)], "glass", 12, em=5, es=2.4)
    K.lathe((ul, dl, ZF + 0.25), [(0.050, 0), (0.030, 0.03), (0, 0.035)], "black", 12)
    K.light("B", (ul, dl + 0.12, ZF + 0.30), 12, 0.05)
    # ---- who sells it, and the green around
    K.mesh(keeper(), (PU, -0.36, 0.24), 0.0, 1.0, name="keeper")
    H.yard(K, 6.3, 8.2, "banana")
    for u, d, r, h_, k in ((0.42, -0.5, 0.2, 0.34, 1), (5.5, -0.45, 0.2, 0.36, 1), (6.25, 0.2, 0.17, 0.30, 2)):
        K.pot(u, d, r, h_, k)
    K.META.update(
        sheets=[K.pt(u, 0.40, LINE) for u in SHEETS],
        # the way a sheet goes: down the mat, into the slit, out of the mouth and down the chute
        way=[K.pt(PU, d, z) for d, z in ((DB, ZB + 0.008), (F - 0.030, ZF + 0.020), (F - 0.030, 0.86), (F + 0.005, 0.765), (F + 0.06, 0.70), (r1[0] - 0.008, r1[1] + 0.014))],
        flaps=[K.pt(x0 + 0.02, F + 0.042, z0 + 0.02), K.pt(x1 - 0.02, F + 0.042, z1 - 0.02)],
        lamps=[K.pt(PU + x, F + 0.052, z) for x, z in lamps],
        mouth=K.pt(PU, F + 0.05, 0.757),
        box=K.pt(ub, db, ZF + 0.33),
        flame=K.pt(ul, dl, ZF + 0.17),
        bulbs=[K.pt(C - 0.62, -0.25, 2.42), K.pt(C + 0.62, -0.25, 2.42), K.pt(1.02, 0.4, 2.44), K.pt(5.18, 0.4, 2.44)],
    )


def ring(K, u, d, z, prof, mat_, seg=18):
    """a round fitting on an upright face: prof is (radius, how far out)"""
    K.patch([[(u + r * math.cos(t), d + o, z + r * math.sin(t)) for r, o in prof] for t in [i / seg * 2 * math.pi for i in range(seg + 1)]], mat_, vc=True, smooth=True)


def shelves(K, a, b):
    """reams in their wrappers, rolls, a jar of pencils, and the drawing tools on their nails"""
    vc = dict(vc=True)
    D = -0.95
    for z in (1.42, 1.80, 2.20):
        K.lbox(a + 0.05, b - 0.05, D, -0.66, z - 0.022, z, "woodL", "b", dens=0.6)

    def ream(u, z, w, h, m, label=True):
        K.lbox(u, u + w, D, -0.70, z, z + h, m, "bu", **vc)
        if label:
            K.quad((u + w * 0.24, -0.698, z + h * 0.22), (u + w * 0.76, -0.698, z + h * 0.22), (u + w * 0.76, -0.698, z + h * 0.78), (u + w * 0.24, -0.698, z + h * 0.78), "pdPaper", **vc)

    def roll(u, z, r=0.048, m="pdPaper"):
        K.tube((u, D, z + r), (u, -0.69, z + r), r, m, 9)
        ring(K, u, -0.69, z + r, [(r, 0), (r * 0.42, 0.0), (r * 0.40, -0.03), (0, -0.03)], "pdKraft", 9)

    def pile(u, z, w, ms, h=0.062):
        for i, m in enumerate(ms):
            ream(u + (0.012 if i % 2 else 0), z + i * (h + 0.004), w, h, m)

    pile(a + 0.12, 2.20, 0.30, ("pdKraft", "pdMat", "pdKraft"))
    for i in range(4):
        roll(a + 0.52 + i * 0.099, 2.20)
    for i in range(3):
        roll(a + 0.57 + i * 0.099, 2.284)
    pile(a + 1.00, 2.20, 0.30, ("pdBlue", "pdKraft"))
    pile(a + 1.36, 2.20, 0.30, ("pdKraft", "pdRed", "pdKraft"))
    for i in range(3):
        roll(a + 1.80 + i * 0.099, 2.20, m=("pdPaper", "pdYel", "pdPaper")[i])
    pile(a + 2.12, 2.20, 0.30, ("pdMat", "pdKraft"))
    pile(a + 0.12, 1.80, 0.30, ("pdKraft", "pdRed"))
    pile(a + 0.48, 1.80, 0.30, ("pdBlue", "pdKraft", "pdPaper"))
    for i in range(3):
        roll(a + 0.90 + i * 0.099, 1.80, m=("pdYel", "pdPaper", "pdPaper")[i])
    pile(a + 2.14, 1.80, 0.30, ("pdKraft", "pdYel", "pdKraft"))
    pile(a + 0.12, 1.42, 0.30, ("pdMat", "pdKraft", "pdKraft"))
    pile(a + 0.50, 1.42, 0.30, ("pdKraft", "pdBlue"))
    pile(a + 2.14, 1.42, 0.30, ("pdRed", "pdKraft"))
    u = a + 1.05  # the jar of pencils
    K.lathe((u, -0.80, 1.42), [(0.05, 0), (0.055, 0.12), (0.048, 0.12), (0.045, 0.03), (0, 0.03)], "pdDeep", 12)
    for i, m in enumerate(("pdYel", "pdRed", "pdBlue", "pdYel", "pdMat")):
        q = i * 1.256
        p, r = (u + 0.02 * math.cos(q), -0.80 + 0.02 * math.sin(q), 1.44), (u + 0.055 * math.cos(q), -0.80 + 0.05 * math.sin(q), 1.60 + 0.02 * (i % 3))
        K.tube(p, r, 0.0085, m, 5)
        K.tube(r, tuple(r[j] + (r[j] - p[j]) * 0.14 for j in range(3)), 0.0085, "pdKraft", 5, r2=0.001)

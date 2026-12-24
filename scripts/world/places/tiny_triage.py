"""tiny-triage: the smallest shop in the street, a doll's house with its front swung open. A slip goes in at the left, past the little
machine in the middle and down one of four slides into its drawer. The wire comes in over a pole of its own size and plugs in at the gable.
A = the bulbs along the gable and the room (street power), B = the lamp the keeper lights when they go out."""

import math
import numpy as np
import houses as H, sdf, signs, lib
from kit import R

lib.MAT.update(
    ttMint=("#8fd2c0", "#74b9a6", 1.8, 0.3, 0.35, 0.3, 0.2),
    ttDeep=("#2f7f74", "#256a61", 2.0, 0.2, 0.2, 0.3, 0.2),
    ttTrim=("#f3efdf", "#d9d3bd", 3, 0.1, 0.3, 0.1, 0.3),
    ttRoof=("#8a2b30", "#6b1f26", 5, 0.1, 0.3, 0.5, 0.5),
    ttWall=("#45586a", "#33424f", 0.8, 0.9, 0.9, 1.0, 0.0),
    ttRed=("#c23a34", "#a82f2b", 9, 0, 0, 0, 0.5),
    ttYel=("#e9b43a", "#cf9a28", 9, 0, 0, 0, 0.5),
    ttBlu=("#3d7fc0", "#316aa4", 9, 0, 0, 0, 0.5),
    ttGrn=("#4d9a58", "#3f8349", 9, 0, 0, 0, 0.5),
    ttCream=("#efe6cc", "#ddd2b2", 5, 0, 0.1, 0, 0.2),
)
C, HW, F = 3.95, 1.50, 0.10  # the middle, half the width, the front
Z0, Z1, ZE, ZA = 0.55, 1.74, 2.42, 4.10  # sill, head, eaves, ridge
OV = 1.80  # half the width at the eaves
WW, TH = 1.36, (0.20, 0.42)  # the two halves of the front, and how far each is swung round
DU = (-1.08, -0.36, 0.36, 1.08)


def pictures():
    im, d = signs.new(512, 256, (242, 226, 190))
    for j in range(9):
        for i in range(17):
            x, y = i * 32 + (16 if j % 2 else 0), j * 32
            for a in range(5):
                q = a * 1.2566
                d.ellipse((x + 5 * math.cos(q) - 3, y + 5 * math.sin(q) - 3, x + 5 * math.cos(q) + 3, y + 5 * math.sin(q) + 3), fill=(206, 110, 88))
            d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(240, 196, 80))
            d.line((x + 8, y + 9, x + 14, y + 15), fill=(110, 150, 110), width=2)
    signs.save(im, "ttpaper")
    im, d = signs.new(660, 576, (243, 236, 216))
    d.rectangle((14, 14, 646, 562), outline=(47, 127, 116), width=6)
    d.line((190, 76, 220, 108, 276, 40), fill=(32, 120, 66), width=20, joint="curve")
    d.line((430, 44, 490, 104), fill=(176, 44, 40), width=20)
    d.line((490, 44, 430, 104), fill=(176, 44, 40), width=20)
    for i in range(0, 51, 5):
        y = 520 - i * 7.7
        d.line((318, y, 342 if i % 10 else 356, y), fill=(60, 70, 70), width=4)
        if i % 10 == 0:
            signs.txt(d, 660, str(i), y, 30, (40, 50, 52), 800, x=(300 if i < 10 else 282) - 18)
    signs.save(im, "ttcount")
    im, d = signs.new(1200, 96, (47, 127, 116))
    for i, w in enumerate(("BUG", "FEATURE", "QUESTION", "DOCS")):
        f = signs.font(58, 900)
        b = d.textbbox((0, 0), w, font=f)
        d.text((150 + i * 300 - (b[2] - b[0]) / 2 - b[0], 48 - (b[1] + b[3]) / 2), w, font=f, fill=(255, 246, 222))
    signs.save(im, "ttnames")


def keeper():
    """white-haired, sleeves rolled, a green apron, a loupe pushed up on the forehead"""
    n = np.sin
    B = "#d9c7a4"
    fd = lambda P: 0.004 * n(P[..., 0] * 44 + P[..., 2] * 20)
    ft = lambda P: 0.005 * n(P[..., 0] * 30 + P[..., 2] * 9)
    sh = lambda P: sdf.hexc(B) * np.where(np.sin(P[:, 0] * 150) > 0.7, 0.72, 1.0)[:, None]
    ap = lambda P: sdf.hexc("#1f5a4a") * (1 + 0.14 * n(P[:, 0] * 40 + P[:, 2] * 14))[:, None]
    tr = lambda P: sdf.hexc("#4b4038") * (1 + 0.16 * n(P[:, 0] * 40 + P[:, 2] * 18))[:, None]
    s, g, k, h, q = (sdf.Body() for _ in range(5))
    s.ell((0, 0, 1.07), (0.170, 0.128, 0.27), sh, 0.05, fd).cap((-0.130, 0, 1.29), (0.130, 0, 1.29), 0.064, 0.064, sh, 0.05, fd).hem(0.85, 0.97, 0.020)
    g.ell((0, 0.056, 0.98), (0.140, 0.116, 0.225), ap, 0.04, ft).hole((0, 0.1, 1.23), (0.4, 0.4, 0.10)).cap((-0.07, 0.065, 0.80), (-0.075, 0.075, 0.50), 0.105, 0.110, ap, 0.06, ft)
    g.cap((0.07, 0.065, 0.80), (0.075, 0.075, 0.50), 0.105, 0.110, ap, 0.06, ft)
    for x in (-1, 1):
        g.cap((x * 0.072, 0, 0.86), (x * 0.080, 0.005, 0.12), 0.092, 0.064, tr, 0.03, ft)
        s.cap((x * 0.168, 0, 1.28), (x * 0.222, 0.05, 1.09), 0.055, 0.050, sh, 0.03, fd)
        k.cap((x * 0.222, 0.05, 1.09), (x * 0.140, 0.285, 1.05), 0.036, 0.025, sdf.SK, 0.02).ell((x * 0.130, 0.335, 1.05), (0.031, 0.048, 0.020), sdf.SK, 0.015)
        q.ell((x * 0.080, 0.045, 0.045), (0.046, 0.115, 0.045), "#241a16", 0.01)
    k.cap((0, -0.005, 1.30), (0, 0.012, 1.42), 0.048, 0.048, sdf.SK, 0.02)
    sdf.face(h, 0.03, 1.505, brow="#c9c4ba", lip="#8a5647")
    q.ell((0, -0.030, 1.530), (0.083, 0.078, 0.068), "#d8d4ca", 0.012).ell((0, -0.055, 1.49), (0.075, 0.055, 0.06), "#d8d4ca", 0.012)
    q.cap((-0.080, 0.02, 1.565), (0.080, 0.02, 1.565), 0.007, 0.007, "#17120f", 0.002).cap((-0.055, 0.085, 1.568), (0.055, 0.085, 1.568), 0.006, 0.006, "#17120f", 0.004)
    q.cap((0.030, 0.095, 1.570), (0.034, 0.138, 1.585), 0.017, 0.021, "#17120f", 0.002).ell((0.0345, 0.141, 1.586), (0.016, 0.004, 0.016), "#a9d4e0", 0.001)
    return sdf.join(
        s.mesh(0.0130, 1300),
        g.mesh(0.0150, 1300),
        k.mesh(0.0072, 1500),
        h.mesh(0.0062, 2300),
        q.mesh(0.0062, 1300),
        rig=sdf.rig((0.168, 0, 1.28), (0.222, 0.05, 1.09), (0.130, 0.325, 1.05), (0.075, 0, 0.84), (0.078, 0.01, 0.48), (0.080, 0.005, 0.09), waist=(0, 0, 0.94)),
    )


def drawer(i):
    """a drawer pulled by its picture: a beetle, a star, a question mark, an open book. Its origin is the foot of its front."""
    m = ("ttRed", "ttYel", "ttBlu", "ttGrn")[i]

    def build(k):
        w, h = 0.33, 0.36
        b = lambda *a, **q: k.box(*a, vc=True, **q)
        b(-w, w, -0.03, 0, 0, h, m, skip="n")
        k.quad((w - 0.03, 0, 0.03), (0.03 - w, 0, 0.03), (0.03 - w, 0, h - 0.03), (w - 0.03, 0, h - 0.03), m, n=(8, 5), vc=True)
        for x in (-1, 1):
            b(x * w - 0.03 * (x > 0), x * w + 0.03 * (x < 0), 0, 0.022, 0, h, "ttTrim")
        for z in (0, h - 0.03):
            b(-w + 0.03, w - 0.03, 0, 0.022, z, z + 0.03, "ttTrim")
        for x in (-1, 1):
            b(x * (w - 0.03) - 0.008, x * (w - 0.03) + 0.008, -0.42, -0.03, 0.02, 0.28, "woodL")
        b(-w + 0.03, w - 0.03, -0.42, -0.03, 0.02, 0.035, "woodL")
        z = h / 2 - (0.018 if i == 0 else 0)
        g0 = 1.2 if i == 0 else 1.28  # the pictures do the work on a phone, where the names are too small to read
        k.tf = lambda x, y, zz: (x * g0, y, z + (zz - z) * g0)
        t = lambda a, c, r, mm="ttCream": k.tube(a, c, r, mm, 7, caps=True)
        el = lambda x, zz, rx, rz, ry, mm: k.patch(
            [[(x + rx * math.cos(v) * math.cos(u), 0.004 + ry * math.sin(v), zz + rz * math.cos(v) * math.sin(u)) for v in [q / 5 * 1.5708 for q in range(6)]] for u in [q / 16 * 6.28319 for q in range(17)]][::-1],
            mm,
            smooth=True,
            vc=True,
        )
        if i == 0:
            el(0, z - 0.012, 0.066, 0.092, 0.05, "ttCream")
            el(0, z + 0.092, 0.038, 0.030, 0.036, "ttCream")
            b(-0.004, 0.004, 0.02, 0.058, z - 0.10, z + 0.075, "black")
            for s in (-1, 1):
                for a, c in ((0.05, 0.085), (0.0, 0.0), (-0.05, -0.085)):
                    t((s * 0.055, 0.015, z - 0.012 + a), (s * 0.122, 0.015, z - 0.012 + c), 0.009)
                t((s * 0.015, 0.02, z + 0.11), (s * 0.045, 0.02, z + 0.142), 0.006)
        elif i == 1:
            P = [(0.125 * r * math.cos(a), 0, z + 0.125 * r * math.sin(a)) for r, a in [((1, 0.42)[q % 2], 1.5708 + q * 0.62832) for q in range(11)]]
            k.patch([[(x, 0.006, zz), (x * 0.92, 0.024, z + (zz - z) * 0.92), (0, 0.044, z)] for x, _, zz in P][::-1], "ttCream", vc=True)
        elif i == 2:
            pts = [(0.058 * math.cos(a), 0.02, z + 0.055 + 0.055 * math.sin(a)) for a in [math.radians(q) for q in range(170, -91, -26)]] + [(0, 0.02, z - 0.045)]
            for p, q in zip(pts, pts[1:]):
                t(p, q, 0.0175)
            el(0, z - 0.098, 0.022, 0.022, 0.03, "ttCream")
        else:
            for s in (-1, 1):
                g = [[(s * 0.135 * u, 0.012 + 0.030 * math.sin(u * 2.6) + 0.006, z - 0.075 + v * 0.15 + 0.018 * math.sin(u * 2.6)) for v in (0, 1)] for u in [q / 6 for q in range(7)]]
                k.patch(g if s < 0 else g[::-1], "ttCream", smooth=True, vc=True)
                for q in range(3):
                    b(min(s * 0.03, s * 0.105), max(s * 0.03, s * 0.105), 0.044, 0.050, z - 0.035 + q * 0.036, z - 0.025 + q * 0.036, "ttDeep")
            b(-0.006, 0.006, 0.0, 0.03, z - 0.075, z + 0.085, "ttDeep")

    return build


def turned(K, u, d, a):
    """step into a frame turned by a around (u, d); returns the way back"""
    o, c, s = K.tf, math.cos(a), math.sin(a)
    K.tf = lambda x, y, z: o(u + x * c - y * s, d + x * s + y * c, z)
    return o


def build(K):
    pictures()
    Q = K.quad
    # ---- a blank flank of the big house next door, so the small one stands out against it
    Q((-0.1, -2.75, 0.05), (8.5, -2.75, 0.05), (8.5, -2.75, 6.3), (-0.1, -2.75, 6.3), "ttWall", dens=0.25)
    K.lbox(-0.1, 8.5, -2.80, -2.60, 6.3, 6.42, "conc", "b", dens=0.23)
    K.tube((1.0, -2.68, 0.1), (1.0, -2.68, 6.3), 0.05, "conc", 7)
    for z in (1.2, 3.0, 4.8):
        K.lbox(0.93, 1.07, -2.74, -2.61, z, z + 0.05, "iron", "b", vc=True)
    # somebody is home up there: one big window over the small roof
    K.window(6.15, 3.95, 1.05, 1.25, -2.75, glow=1, es=1.1, cur="curtain")
    K.window(0.95 + 0.55, 4.55, 0.75, 1.0, -2.75, glow=1, es=0.5, cur="curtainB")
    # a knob for the street's own wire
    K.tube((3.4, F, 3.0), (3.4, 0.33, 3.0), 0.012, "iron", 5)
    K.lathe((3.4, 0.345, 2.96), [(0.02, 0), (0.032, 0.02), (0.022, 0.04), (0.032, 0.06), (0, 0.08)], "ttTrim", 10)
    # ---- the garden it stands in
    Q((0.0, -2.75, 0.105), (0.0, 0.62, 0.105), (8.4, 0.62, 0.105), (8.4, -2.75, 0.105), "pave", dens=0.27)
    # ---- plinth and step
    K.lbox(C - HW - 0.10, C + HW + 0.10, -1.45, F + 0.10, 0.10, Z0 - 0.09, "keram", "bu", dens=0.62)
    K.lbox(C - HW - 0.16, C + HW + 0.16, -1.50, F + 0.17, Z0 - 0.09, Z0 - 0.03, "ttTrim", "b", dens=0.62)
    K.lbox(C - 0.42, C + 0.42, F + 0.10, F + 0.34, 0.10, 0.25, "keram", "bu", dens=0.62)
    # ---- the room: back wall with its flowered paper, sides, ceiling, floor
    a, b, db = C - HW, C + HW, -0.92
    Q((a, db, Z0), (b, db, Z0), (b, db, Z1), (a, db, Z1), "img:ttpaper", dens=1)
    Q((a + 0.05, F, Z0), (a + 0.05, db, Z0), (a + 0.05, db, Z1), (a + 0.05, F, Z1), "ttCream", dens=0.94)
    Q((b - 0.05, db, Z0), (b - 0.05, F, Z0), (b - 0.05, F, Z1), (b - 0.05, db, Z1), "ttCream", dens=0.94)
    Q((a, F, Z1), (a, db, Z1), (b, db, Z1), (b, F, Z1), "ttTrim", dens=0.62)
    Q((a, db, Z0), (a, F, Z0), (b, F, Z0), (b, db, Z0), "woodL", dens=0.62)
    # outside walls, corner posts, head
    for s in (-1, 1):
        u = C + s * HW
        P = [(u, -1.4), (u, F)] if s > 0 else [(u, F), (u, -1.4)]
        P = P[::-1]
        Q((*P[0], 0.45), (*P[1], 0.45), (*P[1], ZE + 0.1), (*P[0], ZE + 0.1), "ttMint", dens=0.47)
        K.lbox(u - 0.06, u + 0.06, F - 0.05, F + 0.05, Z0 - 0.03, ZE, "ttTrim", "b", dens=0.78)
    K.lbox(a, b, F - 0.04, F + 0.02, Z1, ZE + 0.02, "ttMint", "b", dens=0.62)
    # ---- the gable: battens, a round window, a board with scallops, bulbs all along it
    sl = (ZA - ZE) / OV
    top = lambda u: ZA - abs(u - C) * sl
    n = 16
    K.patch([[(C - OV + 2 * OV * i / n, F, z) for z in (ZE, max(ZE + 0.001, top(C - OV + 2 * OV * i / n)))] for i in range(n + 1)], "ttMint", dens=0.62)
    for i in range(-7, 8):
        u = C + i * 0.215
        if top(u) - 0.2 > ZE:
            K.lbox(u - 0.014, u + 0.014, F, F + 0.016, ZE, top(u) - 0.12, "ttMint", "bu", vc=True)
    for s in (-1, 1):
        m = 40
        g = []
        for i in range(m + 1):
            t = i / m
            u, z = C + s * (OV + 0.10) * t, ZA + 0.10 - (OV + 0.10) * t * sl
            g.append([(u, F + 0.20, z - 0.17 - 0.055 * abs(math.sin(t * math.pi * 10))), (u, F + 0.20, z)])
        K.patch(g if s > 0 else g[::-1], "ttTrim", vc=True)
        r = []
        for i in range(15):  # courses of shingles, seen edge on
            t0 = i / 15
            for t, h in ((t0, 0.0), (t0 + 0.0655, 0.035)):
                u, z = C + s * (OV + 0.14) * t, ZA + 0.13 + h - (OV + 0.14) * t * sl
                r.append([(u, -1.6, z), (u, F + 0.26, z)])
        K.patch(r[::-1] if s > 0 else r, "ttRoof", dens=0.62)
        Q(*[(C + s * x, y, z) for x, y, z in ([(0, -1.5, ZA + 0.02), (0, F + 0.2, ZA + 0.02), (OV, F + 0.2, ZE + 0.02), (OV, -1.5, ZE + 0.02)][:: (-1 if s > 0 else 1)])], "woodL", dens=0.31)
        for i in range(9):
            t = (i + 0.55) / 9.2
            u, z = C + s * (OV + 0.08) * t, ZA + 0.02 - (OV + 0.08) * t * sl
            K.lathe((u, F + 0.245, z), [(0, -0.040), (0.026, -0.022), (0.029, 0.0), (0.014, 0.028), (0.013, 0.05)], "bulb", 8, em=4, es=4.5)
            if i % 2 == 0:
                K.light("A", (u, F + 0.36, z - 0.04), 1.7, 0.04)
    K.lathe((C, F + 0.02, ZA + 0.12), [(0.05, 0), (0.03, 0.05), (0.055, 0.10), (0.055, 0.14), (0.02, 0.19), (0.012, 0.30), (0, 0.36)], "ttTrim", 10)
    zp = 2.98
    ring(K, C, F, zp, [(0.29, 0.0), (0.29, 0.05), (0.25, 0.065), (0.20, 0.05), (0.20, 0.0)], "ttTrim", 28)
    # the socket the wire plugs into, on its bracket
    us = C + 0.62
    K.lbox(us - 0.055, us + 0.055, F, F + 0.09, zp - 0.075, zp + 0.075, "ttTrim", "b", vc=True)
    ring(K, us, F + 0.09, zp, [(0.040, 0.0), (0.040, 0.03), (0.022, 0.03), (0.022, 0.0), (0, 0.0)], "black", 14)
    # ---- the sign, right across the eaves
    x0, x1, z0, z1 = C - 1.80, C + 1.80, 1.79, 2.44
    K.sign(
        "tiny-triage",
        (x0, F + 0.17, z0),
        (x1, F + 0.17, z0),
        (x1, F + 0.13, z1),
        (x0, F + 0.13, z1),
        dens=1.1,
        title="tiny-triage",
        line="sorts issues right in your browser",
        bg="#9adccb",
        ink="#0a2f2d",
        edge="#5c0c07",
    )
    K.lbox(x0 - 0.04, x1 + 0.04, F + 0.05, F + 0.125, z0 - 0.04, z1 + 0.04, "ttRoof", dens=0.7)
    # ---- the drawers, their names, and the counter over them
    zd = Z0 + 0.03
    K.lbox(a + 0.05, b - 0.05, -0.62, -0.10, zd + 0.375, zd + 0.40, "woodL", "b", dens=1.0)
    Q((a + 0.06, -0.088, zd + 0.352), (b - 0.06, -0.088, zd + 0.352), (b - 0.06, -0.092, zd + 0.425), (a + 0.06, -0.092, zd + 0.425), "img:ttnames", dens=2.4)
    K.lbox(a + 0.05, b - 0.05, -0.60, -0.56, zd, zd + 0.38, "woodD", "b", dens=0.6)
    for i, u in enumerate(DU):
        K.part(f"drawer{i}", drawer(i), at=(C + u, -0.07, zd - 0.005))
    # ---- the machine: a brass case no bigger than a lunch box, with a round window
    zm = 1.49
    K.lbox(C - 0.23, C + 0.23, -0.58, -0.24, zm - 0.21, zm + 0.19, "brass", "", vc=True)
    K.lbox(C - 0.26, C + 0.26, -0.61, -0.21, zm + 0.19, zm + 0.215, "woodD", "", vc=True)
    K.lbox(C - 0.26, C + 0.26, -0.61, -0.21, zm - 0.235, zm - 0.21, "woodD", "", vc=True)
    ring(K, C, -0.24, zm, [(0.165, 0.0), (0.165, 0.02), (0.145, 0.03), (0.135, 0.012), (0.135, 0.0)], "ttTrim", 24)
    ring(K, C, -0.24, zm, [(0.135, 0.002), (0, 0.002)], "black", 24)
    for s in (-1, 1):
        for z in (-0.165, 0.15):
            ring(K, C + s * 0.195, -0.24, zm + z, [(0.014, 0), (0.014, 0.008), (0, 0.010)], "steel", 8)
    K.tube((C, -0.40, zm + 0.215), (C, -0.40, Z1), 0.075, "glass", 14)
    # the way in: two brass rails from the left
    for d in (-0.34, -0.22):
        K.tube((a + 0.12, d, zm - 0.06), (C - 0.23, d, zm - 0.06), 0.008, "brass", 5)
    for u in (a + 0.12, a + 0.24):  # and a short chute out to the street, where a slip is handed in
        K.tube((u, 0.16, zm - 0.02), (u, -0.28, zm - 0.06), 0.008, "brass", 5)
    for u in (a + 0.16, C - 0.42):
        K.tube((u, -0.28, zm - 0.06), (u, -0.28, zd + 0.40), 0.010, "brass", 5)
        K.tube((u, -0.35, zm - 0.06), (u, -0.21, zm - 0.06), 0.009, "brass", 5)
    # four slides down
    for i, du in enumerate(DU):
        for d in (-0.33, -0.21):
            p = [slide(du, t) for t in [q / 7 for q in range(8)]]
            for q, w in zip(p, p[1:]):
                K.tube((C + q[0], d, q[1]), (C + w[0], d, w[1]), 0.0075, ("ttRed", "ttYel", "ttBlu", "ttGrn")[i], 5)
    # small things on the back wall: a clock, three jars, a shelf
    ring(K, C + 0.85, db, 1.44, [(0.13, 0), (0.13, 0.03), (0.11, 0.035), (0.105, 0.02), (0, 0.02)], "ttDeep", 22)
    ring(K, C + 0.85, db, 1.44, [(0.103, 0.024), (0, 0.024)], "ttTrim", 22)
    K.tube((C + 0.85, db + 0.032, 1.44), (C + 0.85, db + 0.032, 1.52), 0.006, "black", 4)
    K.tube((C + 0.85, db + 0.032, 1.44), (C + 0.905, db + 0.032, 1.47), 0.007, "black", 4)
    K.lbox(C - 1.30, C - 0.62, db, db + 0.13, 1.52, 1.54, "woodD", "b", vc=True)
    for i, m in enumerate(("g6", "ttBlu", "ttGrn", "ttRed")):
        u = C - 1.20 + i * 0.16
        K.lathe((u, db + 0.065, 1.54), [(0.042, 0), (0.046, 0.05), (0.040, 0.085), (0.030, 0.10)], m, 10, gloss=0.6)
        K.lathe((u, db + 0.065, 1.64), [(0.034, 0), (0.034, 0.018), (0, 0.022)], "ttTrim", 10)
    # ---- the two halves of the front, swung open
    o = turned(K, C - HW - 0.02 - WW * math.cos(TH[0]), F + WW * math.sin(TH[0]), -TH[0])
    leaf(K)
    Q((0.05, 0.004, Z0 + 0.05), (WW - 0.05, 0.004, Z0 + 0.05), (WW - 0.05, 0.004, Z1 - 0.05), (0.05, 0.004, Z1 - 0.05), "ttDeep", dens=1.0)
    tools(K)
    K.tf = o
    o = turned(K, C + HW + 0.02, F, TH[1])
    leaf(K)
    Q((0.05, 0.004, Z0 + 0.05), (WW - 0.05, 0.004, Z0 + 0.05), (WW - 0.05, 0.004, Z1 - 0.05), (0.05, 0.004, Z1 - 0.05), "img:ttcount", dens=1.8)
    zs = Z0 + 0.05 + 1.09 * (1 - 520 / 576) - 0.012
    K.lbox(0.10, WW - 0.10, 0, 0.17, zs - 0.022, zs, "woodL", "b", dens=1.0)
    stacks = [K.pt(WW * x, 0.09, zs) for x in (0.345, 0.70)]
    turn = -TH[1]
    K.tf = o
    # ---- lamps
    K.light("A", (C, -0.05, Z1 - 0.03), 15, kind="AREA", size=(0.18, 2.5))
    K.light("A", (C, 1.35, 2.55), 13, 0.18)
    K.light("A", (C - 1.0, -2.0, 1.4), 26, 0.3)
    K.light("A", (C + 1.3, -2.0, 1.7), 26, 0.3)
    # the lamp for a dark evening: a glass chimney on the counter
    ul, dl = C + 1.22, -0.34
    K.lathe((ul, dl, zd + 0.40), [(0.06, 0), (0.065, 0.02), (0.03, 0.04), (0.055, 0.07), (0.055, 0.10), (0.03, 0.12)], "brass", 12)
    K.lathe((ul, dl, zd + 0.52), [(0.028, 0), (0.048, 0.05), (0.040, 0.11), (0.024, 0.17), (0.024, 0.22)], "glass", 12, em=5, es=2.4)
    K.light("B", (ul - 0.03, dl + 0.05, zd + 0.62), 15, 0.05)
    # ---- the pole of its own size
    up, dp, zt = 6.52, 0.82, 3.42
    K.tube((up, dp, 0.1), (up, dp, zt), 0.045, "woodL", 9, r2=0.034, caps=True)
    for z, w in ((zt - 0.12, 0.26), (zt - 0.34, 0.18)):
        K.lbox(up - w, up + w, dp + 0.03, dp + 0.075, z - 0.025, z + 0.025, "woodD", vc=True)
        for x in (-1, 1):
            K.lathe((up + x * (w - 0.04), dp + 0.05, z + 0.025), [(0.024, 0), (0.028, 0.02), (0.018, 0.035), (0.024, 0.05), (0, 0.065)], "ttTrim", 8)
    # ---- the keeper, the cat, the little garden
    K.mesh(keeper(), (1.98, F + 0.52, 0.10), -1.22, 1.0, name="keeper")
    K.mesh(sdf.cat("#8f8a84", "#e8e2d6", sit=True), (5.92, 0.98, 0.10), 0.35, 1.1, name="cat")
    for i in range(23):  # a fence as high as your shin
        u = 0.18 + i * 0.105
        if u > 1.30 and i < 60:
            break
        picket(K, u, 0.72)
    for i in range(12):
        picket(K, 7.05 + i * 0.105, 0.72)
    for u0, u1 in ((0.12, 1.30), (7.0, 8.26)):
        for z in (0.2, 0.33):
            K.lbox(u0, u1, 0.695, 0.712, z, z + 0.025, "ttTrim", "b", vc=True)
    for u, d, r, h, k in ((0.55, 0.25, 0.17, 0.30, 2), (1.05, -0.15, 0.20, 0.34, 1), (7.25, 0.3, 0.18, 0.30, 0), (7.7, -0.2, 0.22, 0.36, 1)):
        K.pot(u, d, r, h, k)
    H.yard(K, 0.0, 1.5, "banana")
    H.sandal(K, 2.55, 0.86, 0.2, 0.1, "g3")
    H.sandal(K, 2.68, 0.88, 0.1, 0.1, "g3")
    ax = -0.27
    K.META.update(
        drawer=[K.pt(C + u, -0.07, zd - 0.005) for u in DU],
        slides=[[K.pt(C + p[0], ax, p[1] + 0.05) for p in [slide(du, t) for t in [q / 7 for q in range(8)]]] for du in DU],
        rail=[K.pt(a + 0.16, ax, zm + 0.01), K.pt(C - 0.25, ax, zm + 0.01)],
        feed=K.pt(a + 0.18, 0.17, zm + 0.02),
        core=K.pt(C, -0.215, zm),
        port=K.pt(C, F + 0.02, zp),
        socket=K.pt(us, F + 0.12, zp),
        mast=K.pt(up, dp + 0.05, zt - 0.04),
        pole=K.pt(7.8, 1.08, 5.5),
        stacks=stacks,
        turn=turn,
        queue=K.pt(1.98, 0.42, 1.10),
        flame=K.pt(ul, dl, zd + 0.60),
        ears=[K.pt(C, F + 0.3, 1.2), K.pt(C, F + 0.3, 1.9)],
    )


def slide(du, t):
    """(u from the middle, z) along a slide: out of the machine's foot, round, and down over its drawer"""
    z = 1.49 - 0.235
    return du * (0.18 + 0.82 * (t * t * (3 - 2 * t))), z - 0.20 * t - 0.05 * t * t


def leaf(K):
    """one half of the front, seen from inside: a frame, a panel"""
    K.lbox(0, WW, -0.05, 0, Z0, Z1, "ttMint", dens=1.0)
    for x0, x1, z0, z1 in ((0, 0.06, Z0, Z1), (WW - 0.06, WW, Z0, Z1), (0.06, WW - 0.06, Z0, Z0 + 0.06), (0.06, WW - 0.06, Z1 - 0.06, Z1)):
        K.lbox(x0, x1, 0, 0.025, z0, z1, "ttTrim", "b", vc=True)


def tools(K):
    """the keeper's tools in a row, each on its own nail, and a shelf of finished small houses"""
    z = Z1 - 0.20
    for i in range(6):
        x = 0.46 + i * 0.145
        K.tube((x, 0.004, z), (x, 0.035, z), 0.006, "steel", 5)
        m = ("ttRed", "woodL", "ttYel", "woodL", "ttBlu", "woodL")[i]
        L = (0.16, 0.20, 0.14, 0.22, 0.18, 0.15)[i]
        K.tube((x, 0.028, z - L), (x, 0.028, z - L * 0.45), 0.013, m, 7, caps=True)
        K.tube((x, 0.028, z - L * 0.45), (x, 0.028, z + 0.01), 0.006, "steel", 5)
        if i % 2:
            K.lbox(x - 0.045, x + 0.03, 0.012, 0.045, z - 0.03, z + 0.012, "steel", vc=True)
    zs = Z0 + 0.42
    K.lbox(0.42, WW - 0.08, 0, 0.13, zs - 0.02, zs, "woodL", "b", vc=True)
    for i, (w, h, m, r) in enumerate(((0.10, 0.12, "ttYel", "ttRoof"), (0.13, 0.17, "ttCream", "ttBlu"), (0.09, 0.14, "ttRed", "ttDeep"), (0.12, 0.10, "ttMint", "ttRoof"))):
        x = 0.53 + i * 0.195
        K.lbox(x - w / 2, x + w / 2, 0.02, 0.11, zs, zs + h, m, "b", vc=True)
        K.patch([[(x + s * (w / 2 + 0.02), d, zs + h - 0.01 + (0.0 if s else 0.085)) for d in (0.01, 0.125)] for s in (-1, 0, 1)][::-1], r, vc=True)
        K.quad((x - w / 2, 0.111, zs + h), (x + w / 2, 0.111, zs + h), (x, 0.111, zs + h + 0.07), (x, 0.111, zs + h + 0.07), m, vc=True)
        K.lbox(x - 0.014, x + 0.014, 0.11, 0.114, zs + 0.0, zs + 0.055, "woodD", "b", vc=True)


def picket(K, u, d):
    K.lbox(u - 0.030, u + 0.030, d - 0.008, d + 0.010, 0.1, 0.40, "ttTrim", "bu", vc=True)
    K.quad((u - 0.030, d + 0.010, 0.40), (u + 0.030, d + 0.010, 0.40), (u, d + 0.010, 0.445), (u, d + 0.010, 0.445), "ttTrim", vc=True)


def ring(K, u, d, z, prof, mat, seg=18):
    """a round fitting on an upright face: prof is (radius, how far out)"""
    g = [[(u + r * math.cos(a), d + o, z + r * math.sin(a)) for r, o in prof] for a in [i / seg * 2 * math.pi for i in range(seg + 1)]]
    K.patch(g, mat, vc=True, smooth=True)

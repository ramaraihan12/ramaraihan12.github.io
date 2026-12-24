"""llm-gateway: a small telephone exchange from the fifties. Four coloured lines leave the roof, one plug decides which one is used.
A = the room's lamps (street power), B = the storm lantern beside the operator,
which she lights when they go out. The board's own lamps go dark with the street; only a line in use still shows, on the telephone's own current."""

import math
import numpy as np
import houses as H, sdf, signs, lib
from kit import R

COL = ["#ffc21f", "#22b8a4", "#f0553a", "#a884e6"]  # line 1 to 4, tried in this order
CU = [4.95, 4.29, 3.63, 2.97]  # the four columns on the board
RU = [6.50, 5.35, 4.20, 3.05]  # and their insulators on the roof

lib.MAT.update(
    exBlue=("#2756bd", "#1d439c", 1.6, 0.55, 0.45, 0.4, 0.2),
    exCream=("#e9dcb6", "#cdbb8e", 1.4, 0.5, 0.4, 0.4, 0.1),
    exRoom=("#e8cf94", "#d2b374", 1.6, 0.2, 0.1, 0.3, 0.0),
    exEdge=("#efe9d6", "#cfc8b2", 3, 0.1, 0.45, 0.2, 0.2),
    **{f"ex{i + 1}": (c, c, 9, 0, 0, 0, 0.4) for i, c in enumerate(COL)},
)


def pictures():
    """the face of the board, and the poster with the rates"""
    im, d = signs.new(1120, 640, (24, 52, 122))
    d.rectangle((14, 14, 1106, 626), outline=(214, 190, 120), width=8)
    for i in range(4):
        x = 168 + i * 264
        c = tuple(int(COL[i][k : k + 2], 16) for k in (1, 3, 5))
        d.rounded_rectangle((x - 112, 44, x + 112, 596), 26, fill=(236, 226, 196))
        d.rectangle((x - 112, 250, x + 112, 330), fill=c)
        signs.txt(d, 1120, str(i + 1), 292, 84, (20, 26, 48), 900, x=x - 22)
        d.ellipse((x - 74, 74, x + 74, 222), fill=(58, 54, 46))
        d.ellipse((x - 86, 376, x + 86, 548), fill=(178, 144, 74))
        d.ellipse((x - 66, 396, x + 66, 528), fill=(60, 48, 34))
        for a in (-88, 88):
            for b in (66, 574):
                d.ellipse((x + a - 6, b - 6, x + a + 6, b + 6), fill=(120, 104, 70))
    signs.save(im, "exboard")
    im, d = signs.new(420, 560, (246, 236, 206))
    d.rectangle((0, 0, 420, 130), fill=(24, 52, 122))
    signs.txt(d, 420, "WARTEL", 66, 92, (255, 206, 60))
    for i, t in enumerate(("TARIF", "MALAM", "MURAH")):
        signs.txt(d, 420, t, 200 + i * 78, 50, (24, 40, 90))
    signs.txt(d, 420, "BUKA 24 JAM", 480, 56, (190, 40, 30))
    signs.save(signs.wear(im, 90), "extarif")
    im, d = signs.new(1500, 190, (39, 86, 189))
    signs.txt(d, 1500, "LOKAL  ·  INTERLOKAL  ·  SLJJ", 98, 128, (246, 232, 190))
    signs.save(im, "exdado")


def phone(K, u, d, z, m, yaw=0.0, lifted=False):
    """a rotary telephone, a little bigger than life"""
    o = K.tf
    c, s = math.cos(yaw), math.sin(yaw)
    K.tf = lambda x, y, q: o(u + x * c - y * s, d + x * s + y * c, z + q)
    pr = [(0.0, 1.0, 1.0), (0.05, 1.0, 1.0), (0.10, 0.86, 0.80), (0.17, 0.62, 0.52), (0.20, 0.50, 0.42)]
    g = []
    for i in range(17):
        a = i / 16 * 2 * math.pi
        k = 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.72
        g.append([(0.155 * k * f * math.cos(a), 0.135 * k * e * math.sin(a) - (0.03 * (h / 0.2)), h) for h, f, e in pr] + [(0, -0.03, 0.2)])
    K.patch(g[::-1], m, vc=True, smooth=True, gloss=0.8)
    for r, h, mm in ((0.088, 0, "enamel"), (0.05, 0.008, m)):  # the dial leans back on the sloped front
        K.patch(
            [
                [(q * math.cos(a), 0.118 - 0.62 * (0.105 + q * math.sin(a) * 0.8) + 0.05 + h, 0.105 + q * math.sin(a) * 0.8 + h) for q in (r, 0)]
                for a in [i / 14 * 2 * math.pi for i in range(15)]
            ],
            mm,
            vc=True,
        )
    for x in (-0.09, 0.09):
        K.tube((x, -0.04, 0.18), (x, -0.04, 0.245), 0.02, m, 6)
    if lifted:
        K.tf = o
        return
    K.tube((-0.15, -0.04, 0.262), (0.15, -0.04, 0.262), 0.024, m, 8, gloss=0.8)
    for x in (-0.16, 0.16):
        K.lathe((x, -0.04, 0.20), [(0, 0), (0.046, 0.004), (0.05, 0.03), (0.032, 0.062), (0.02, 0.085), (0, 0.09)], m, 10, gloss=0.8)
    K.tf = o


def operator():
    """at the board, headset on, one hand on her ledger and one near the cords"""
    B = "#2f5fc0"
    fd = lambda P: 0.004 * R_np(P[..., 0] * 46 + P[..., 2] * 18)
    sh = lambda P: sdf.hexc(B) * (1 + 0.14 * R_np(P[:, 0] * 40 + P[:, 2] * 16))[:, None]
    hair = lambda P: sdf.hexc("#1c1512") * (1 + 0.5 * R_np(P[:, 0] * 120 + P[:, 2] * 30))[:, None]
    s, k, h, q = sdf.Body(), sdf.Body(), sdf.Body(), sdf.Body()
    s.ell((0, 0, 0.98), (0.165, 0.120, 0.29), sh, 0.05, fd).cap((-0.125, 0, 1.20), (0.125, 0, 1.20), 0.066, 0.066, sh, 0.05, fd)
    s.ell((0, 0.02, 0.72), (0.18, 0.17, 0.12), "#22407f", 0.03, fd)
    for x in (-1, 1):
        s.cap((x * 0.168, 0, 1.185), (x * 0.225, 0.07, 1.0), 0.056, 0.052, sh, 0.03, fd)
    # one arm forward on the desk, one up at the board
    k.cap((0.225, 0.07, 1.0), (0.17, 0.30, 0.985), 0.038, 0.026, sdf.SK, 0.02).ell((0.155, 0.355, 0.985), (0.032, 0.050, 0.019), sdf.SK, 0.015)
    k.cap((-0.225, 0.07, 1.0), (-0.20, 0.29, 1.12), 0.038, 0.026, sdf.SK, 0.02).ell((-0.195, 0.345, 1.155), (0.028, 0.046, 0.026), sdf.SK, 0.015)
    k.cap((0, -0.005, 1.20), (0, 0.012, 1.33), 0.047, 0.047, sdf.SK, 0.02)
    sdf.face(h, 0.03, 1.415, brow="#221713", lip="#9a4b42")
    q.ell((0, 0.004, 1.448), (0.083, 0.094, 0.090), hair, 0.01).ell((0, -0.100, 1.435), (0.052, 0.048, 0.055), hair, 0.012)
    q.ell((0, 0.10, 1.40), (0.055, 0.06, 0.085), hair, 0.001) if 0 else None
    q.cap((-0.088, 0.02, 1.43), (-0.06, 0.02, 1.528), 0.0085, 0.0085, "#101216", 0.002).cap(
        (-0.06, 0.02, 1.528), (0.06, 0.02, 1.528), 0.0085, 0.0085, "#101216", 0.002
    ).cap((0.06, 0.02, 1.528), (0.088, 0.02, 1.43), 0.0085, 0.0085, "#101216", 0.002)
    for x in (-1, 1):
        q.ell((x * 0.086, 0.022, 1.405), (0.018, 0.034, 0.036), "#15171c", 0.003)
    q.cap((-0.088, 0.03, 1.39), (-0.045, 0.125, 1.352), 0.005, 0.005, "#101216", 0.002).ell(
        (-0.036, 0.130, 1.352), (0.013, 0.010, 0.010), "#c23a2c", 0.002
    )
    return sdf.join(
        s.mesh(0.0135, 1200),
        k.mesh(0.0075, 1200),
        h.mesh(0.0066, 2100),
        q.mesh(0.0072, 1300),
        rig=sdf.rig((0.168, 0, 1.185), (0.225, 0.07, 1.0), (0.155, 0.355, 0.985), L=dict(hand=(-0.195, 0.345, 1.155)), waist=(0, 0, 0.84)),
    )


def caller():
    """someone on the other telephone, in profile, the receiver at her ear"""
    n = R_np
    T, SKT = "#d9694a", "#3a3346"
    fd = lambda P: 0.004 * n(P[..., 0] * 44 + P[..., 2] * 20)
    ft = lambda P: 0.008 * n(np.arctan2(P[..., 0], P[..., 1]) * 9 + P[..., 2] * 2)
    sh = lambda P: sdf.hexc(T) * (1 + 0.14 * n(P[:, 0] * 42 + P[:, 2] * 17))[:, None]
    sk = lambda P: sdf.hexc(SKT) * (1 + 0.30 * n(np.arctan2(P[:, 0], P[:, 1]) * 9 + P[:, 2] * 2))[:, None]
    hair = lambda P: sdf.hexc("#17110f") * (1 + 0.5 * n(P[:, 0] * 110 + P[:, 1] * 40))[:, None]
    s, g, k, h, q = (sdf.Body() for _ in range(5))
    s.ell((0, 0, 1.10), (0.160, 0.112, 0.28), sh, 0.05, fd).cap((-0.118, 0, 1.315), (0.118, 0, 1.315), 0.062, 0.062, sh, 0.05, fd)
    s.ell((0, 0, 0.98), (0.166, 0.118, 0.12), sh, 0.05, fd).hem(0.885, 0.97, 0.014)
    g.ell((0, 0, 0.88), (0.152, 0.106, 0.13), sk, 0.05, ft).cap((0, 0, 0.84), (0, 0.01, 0.20), 0.112, 0.205, sk, 0.05, ft)
    for x in (-1, 1):
        k.cap((x * 0.075, 0.03, 0.22), (x * 0.075, 0.02, 0.07), 0.036, 0.030, sdf.SK, 0.01).ell((x * 0.078, 0.085, 0.045), (0.038, 0.105, 0.030), sdf.SK, 0.012)
        k.ell((x * 0.078, 0.085, 0.013), (0.045, 0.122, 0.014), "#2a1c18", 0.004)
        s.cap((x * 0.158, 0, 1.30), (x * 0.205, 0.05, 1.12), 0.054, 0.050, sh, 0.03, fd)
    k.cap((0.205, 0.05, 1.12), (0.115, 0.115, 1.475), 0.036, 0.024, sdf.SK, 0.02).ell((0.108, 0.098, 1.525), (0.026, 0.036, 0.046), sdf.SK, 0.012)
    k.cap((-0.205, 0.05, 1.12), (-0.17, 0.28, 1.06), 0.036, 0.024, sdf.SK, 0.02).ell((-0.165, 0.33, 1.06), (0.030, 0.046, 0.019), sdf.SK, 0.012)
    k.cap((0, -0.005, 1.33), (0, 0.012, 1.45), 0.045, 0.045, sdf.SK, 0.02)
    sdf.face(h, 0.03, 1.545, brow="#1e1512", lip="#9a4b42")
    q.ell((0, 0.002, 1.580), (0.083, 0.095, 0.088), hair, 0.01).cap((0, -0.092, 1.575), (0, -0.115, 1.30), 0.040, 0.020, hair, 0.02)
    q.cap((0.106, 0.045, 1.575), (0.082, 0.135, 1.462), 0.0165, 0.0165, "#dcd6c4", 0.003).ell((0.098, 0.035, 1.565), (0.022, 0.030, 0.028), "#dcd6c4", 0.004)
    q.ell((0.070, 0.140, 1.458), (0.022, 0.028, 0.024), "#dcd6c4", 0.004)
    return sdf.join(
        s.mesh(0.0135, 1000),
        g.mesh(0.017, 1000),
        k.mesh(0.0078, 1500),
        h.mesh(0.0066, 1700),
        q.mesh(0.0075, 1000),
        rig=sdf.rig(
            (0.158, 0, 1.30), (0.205, 0.05, 1.12), (0.108, 0.098, 1.51), (0.08, 0, 0.86), (0.078, 0.02, 0.48), (0.076, 0.015, 0.08),
            L=dict(hand=(-0.165, 0.32, 1.06)), waist=(0, 0, 0.96),
        ),
    )


def R_np(x):
    return np.sin(x)


def build(K):
    pictures()
    lo = lambda z: 1.22 - 0.115 * z  # the side walls lean out, as in the houses of the fifties
    hi = lambda z: 5.98 + 0.115 * z
    F = 0.28  # the front wall
    Q = K.quad
    # ---- shell
    K.lbox(1.0, 6.2, -2.6, F + 0.42, 0.1, 0.17, "tileF", "bu", dens=0.7)
    Q((lo(0.17), F, 0.17), (hi(0.17), F, 0.17), (hi(0.98), F, 0.98), (lo(0.98), F, 0.98), "exBlue", dens=1.1)
    Q((lo(0.30), F + 0.006, 0.30), (hi(0.30), F + 0.006, 0.30), (hi(0.36), F + 0.006, 0.36), (lo(0.36), F + 0.006, 0.36), "exEdge", dens=0.6)
    for a, b in ((0.0, 0.30), (-0.30, 0.0)):  # corner piers
        f = lo if a >= 0 else hi
        Q((f(0.98) + a, F, 0.98), (f(0.98) + b, F, 0.98), (f(2.84) + b, F, 2.84), (f(2.84) + a, F, 2.84), "exBlue")
        e = f(0.98) + (b if a >= 0 else a)
        g = f(2.84) + (b if a >= 0 else a)
        P = [(e, F, 0.98), (e, F - 0.2, 0.98), (g, F - 0.2, 2.84), (g, F, 2.84)]
        Q(*(P if a >= 0 else [P[1], P[0], P[3], P[2]]), "exBlue", dens=0.7)
    Q((lo(0.1), -2.6, 0.1), (lo(0.1), F, 0.1), (lo(2.84), F, 2.84), (lo(2.84), -2.6, 2.84), "exBlue", dens=0.7)
    Q((hi(0.1), F, 0.1), (hi(0.1), -2.6, 0.1), (hi(2.84), -2.6, 2.84), (hi(2.84), F, 2.84), "exBlue", dens=0.7)
    # the room
    Q((1.0, -1.7, 0.17), (6.2, -1.7, 0.17), (6.2, -1.7, 2.84), (1.0, -1.7, 2.84), "exRoom", dens=0.8)
    Q((lo(0.17) + 0.05, F, 0.17), (lo(0.17) + 0.05, -1.7, 0.17), (lo(2.8) + 0.05, -1.7, 2.8), (lo(2.8) + 0.05, F, 2.8), "exRoom", dens=0.6)
    Q((hi(0.17) - 0.05, -1.7, 0.17), (hi(0.17) - 0.05, F, 0.17), (hi(2.8) - 0.05, F, 2.8), (hi(2.8) - 0.05, -1.7, 2.8), "exRoom", dens=0.8)
    # the thin flat canopy on its V posts
    K.lbox(0.42, 6.86, -2.7, 1.30, 2.84, 2.97, "exEdge", "b", dens=0.8)
    for u in (0.78, 6.46):
        for a in (-0.34, 0.34):
            K.tube((u, 0.98, 0.1), (u + a, 1.16, 2.84), 0.034, "frameW", 8)
        K.lathe((u, 0.98, 0.1), [(0.11, 0), (0.11, 0.05), (0.05, 0.10)], "conc", 10)
    # the lopsided gable behind the sign, with pierced blocks in it
    r, a0, b0 = (4.15, 4.78), (0.70, 3.32), (6.62, 3.62)
    Q((a0[0], 0.1, 2.97), (r[0], 0.1, 2.97), (r[0], 0.1, r[1]), (a0[0], 0.1, a0[1]), "exCream", dens=0.7)
    Q((r[0], 0.1, 2.97), (b0[0], 0.1, 2.97), (b0[0], 0.1, b0[1]), (r[0], 0.1, r[1]), "exCream", dens=0.7)
    for i in range(3):
        for j in range(2 if i != 1 else 3):
            x, z = 3.72 + i * 0.28, 3.98 + j * 0.27
            K.lbox(x, x + 0.25, 0.1, 0.13, z, z + 0.25, "exBlue", "b", vc=True)
            Q((x + 0.02, 0.135, z + 0.02), (x + 0.23, 0.135, z + 0.02), (x + 0.23, 0.135, z + 0.23), (x + 0.02, 0.135, z + 0.23), "img:roster", em=4, es=0.25)
    for (x0, z0), (x1, z1) in (((0.30, 3.215), r), (r, (7.0, 3.445))):
        n = 22
        g = [[(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n + 0.10 + 0.025 * (i % 2)) for y in (-2.6, 0.55)] for i in range(n + 1)]
        K.patch(g[::-1], "tile", dens=0.7)
        Q((x0, 0.55, z0 - 0.06), (x1, 0.55, z1 - 0.06), (x1, 0.55, z1 + 0.13), (x0, 0.55, z0 + 0.13), "exEdge")
        Q((x0, 0.55, z0 - 0.02), (x0, 0.1, z0 - 0.02), (x1, 0.1, z1 - 0.02), (x1, 0.55, z1 - 0.02), "exEdge", dens=0.5)
    # ---- the sign stands on the canopy
    a, b, z0, z1 = 1.02, 6.28, 3.02, 3.94
    K.sign(
        "llm-gateway",
        (a, 1.24, z0),
        (b, 1.24, z0),
        (b, 1.20, z1),
        (a, 1.20, z1),
        dens=0.9,
        title="llm-gateway",
        line="one endpoint, four ways out",
        bg="#1b3f94",
        ink="#ffffff",
        edge="#ffcd3c",
    )
    K.lbox(a - 0.05, b + 0.05, 1.12, 1.19, z0 - 0.05, z1 + 0.05, "steelY", "", dens=0.5)
    for u in (1.7, 3.65, 5.6):
        K.tube((u, 1.16, z1), (u, 1.55, z1 + 0.20), 0.013, "iron", 5)
        K.lathe((u, 1.57, z1 + 0.06), [(0.12, 0), (0.05, 0.09), (0.02, 0.13)], "iron", 10)
        K.light("A", (u, 1.60, z1 + 0.04), 11, 0.05)
    # ---- the rack on the roof: one big glazed insulator per line
    zr = 4.98
    for u in (2.75, 6.72):
        K.tube((u, 0.85, 2.97), (u, 0.85, zr + 0.03), 0.032, "steel", 6)
        K.tube((u, 0.85, zr - 0.1), (u + (0.45 if u < 4 else -0.45), 0.85, zr - 0.5), 0.016, "steel", 4)
    K.tube((2.6, 0.85, zr), (6.84, 0.85, zr), 0.036, "steel", 6, caps=True)
    K.tube((2.6, 0.85, zr - 0.5), (6.84, 0.85, zr - 0.5), 0.022, "steel", 5)
    for i, u in enumerate(RU):
        K.lathe(
            (u, 0.85, zr + 0.03),
            [(0.05, 0), (0.115, 0.03), (0.12, 0.06), (0.07, 0.10), (0.105, 0.13), (0.105, 0.16), (0.06, 0.20), (0.075, 0.23), (0.05, 0.29), (0, 0.30)],
            f"ex{i + 1}",
            14,
            gloss=0.95,
        )
        # its own pipe, from the roof down behind the sign
        K.tube((u, 0.80, zr), (u, 0.80, 2.97), 0.028, f"ex{i + 1}", 7)
    # ---- the switchboard: number 1 on the left, tried first
    f = -0.86
    K.lbox(2.50, 5.42, f - 0.34, f, 0.17, 2.64, "woodD", "b", dens=0.8)
    K.lbox(2.44, 5.48, f - 0.36, f + 0.06, 2.64, 2.70, "woodL", "b")
    Q((2.56, f + 0.012, 1.10), (5.36, f + 0.012, 1.10), (5.36, f + 0.012, 2.58), (2.56, f + 0.012, 2.58), "img:exboard", dens=2.4)
    zl, zj = 2.24, 1.50
    for i, u in enumerate(CU):
        ring(K, u, f, zj, [(0.128, 0.012), (0.128, 0.05), (0.085, 0.055), (0.07, 0.016)], "brass")
        ring(K, u, f, zl, [(0.165, 0.012), (0.165, 0.055), (0.135, 0.06), (0.125, 0.016)], "steel")
        K.tube((u, f - 0.10, 2.70), (u, f - 0.10, 2.84), 0.034, f"ex{i + 1}", 8)
    # the shelf in front of it, with the cords' holes
    K.lbox(2.44, 5.48, f, f + 0.42, 0.88, 0.94, "woodL", "b")
    K.lbox(2.50, 5.42, f, f + 0.36, 0.17, 0.88, "woodD", "bu", dens=0.6)
    # ---- the cache: pigeonholes, one per remembered answer
    cu, cw, cz = 1.47, 0.205, 1.14
    K.lbox(cu, cu + 0.90, f - 0.32, f - 0.28, 1.06, 2.46, "woodD", "b")
    for i in range(5):
        K.lbox(cu - 0.02 + i * 0.22, cu + 0.02 + i * 0.22, f - 0.28, f, 1.06, 2.46, "woodL", "b", vc=True)
    for j in range(6):
        K.lbox(cu - 0.02, cu + 0.90, f - 0.28, f, 1.04 + j * 0.276, 1.075 + j * 0.276, "woodL", "b", vc=True)
    K.lbox(cu - 0.02, cu + 0.90, f - 0.32, f, 0.17, 1.04, "woodD", "bu", dens=0.6)
    # ---- the sill, where people call from
    K.lbox(lo(1) + 0.02, hi(1) - 0.02, F - 0.32, F + 0.30, 0.98, 1.04, "woodL", "", dens=0.9)
    for u in (2.0, 3.6, 5.2):
        K.tube((u, F, 0.70), (u, F + 0.26, 0.97), 0.014, "iron", 4)
    phone(K, 2.42, F + 0.06, 1.04, "g2", 0.12)
    phone(K, 1.72, F + 0.06, 1.04, "g4", 0.12, lifted=True)
    # the slip machine: a brass drum the cost log comes out of
    K.lbox(4.75, 5.15, F - 0.06, F + 0.24, 1.04, 1.08, "woodD", "u")
    K.tube((4.79, F + 0.12, 1.17), (5.11, F + 0.12, 1.17), 0.085, "brass", 14, caps=True)
    K.tube((5.11, F + 0.12, 1.17), (5.18, F + 0.12, 1.17), 0.016, "iron", 5)
    K.tube((5.18, F + 0.12, 1.17), (5.18, F + 0.12, 1.26), 0.012, "iron", 5)
    # the operator
    K.lathe((5.42, -0.18, 0.17), [(0.17, 0), (0.17, 0.03), (0.03, 0.05), (0.03, 0.44), (0.18, 0.46), (0.18, 0.52), (0, 0.52)], "woodD", 14)
    K.mesh(operator(), (5.50, -0.14, 0.16), 1.20, 1.05, name="operator")
    K.mesh(caller(), (1.13, F + 0.52, 0.10), -2.35, 1.0, name="caller")
    # ---- lamps
    for u in (2.3, 4.1):
        K.tl((u, -0.45, 2.80), (u + 1.2, -0.45, 2.80), "A")
        K.lbox(u - 0.05, u + 1.25, -0.49, -0.41, 2.815, 2.84, "enamel", vc=True)
        K.light("A", (u + 0.6, -0.35, 2.74), 40, kind="AREA", size=(0.25, 1.3))
    K.light("A", (3.6, 0.95, 2.72), 16, kind="AREA", size=(0.2, 4.4))
    # the storm lantern, on a hook by the operator's shoulder
    lu, ld, lz = 5.86, -0.02, 1.72
    K.tube((lu, ld, lz + 0.33), (lu, ld, 2.84), 0.006, "iron", 4)
    K.lathe((lu, ld, lz - 0.02), [(0, 0), (0.085, 0), (0.09, 0.06), (0.055, 0.085), (0.04, 0.10)], "g1", 12)
    K.lathe((lu, ld, lz + 0.08), [(0.04, 0), (0.07, 0.05), (0.062, 0.11), (0.04, 0.15)], "glass", 12, em=5, es=2.6)
    K.lathe((lu, ld, lz + 0.23), [(0.052, 0), (0.056, 0.02), (0.03, 0.07), (0, 0.075)], "g1", 12)
    for x in (-0.085, 0.085):
        K.tube((lu + x, ld, lz + 0.03), (lu + x, ld, lz + 0.27), 0.006, "steel", 4)
        K.tube((lu + x, ld, lz + 0.27), (lu, ld, lz + 0.35), 0.006, "steel", 4)
    K.light("B", (lu - 0.16, ld + 0.10, lz + 0.42), 34, 0.05)
    # ---- outside: rates, a mast for the lines, a yard
    Q((1.62, F + 0.008, 0.46), (4.70, F + 0.008, 0.46), (4.70, F + 0.008, 0.85), (1.62, F + 0.008, 0.85), "img:exdado", dens=1.5)
    H.poster(K, "extarif", 5.38, 0.42, 0.36, 0.48, F + 0.008, 0.02)
    onthel(K, 7.55, 0.30)
    H.yard(K, 6.75, 8.4, "banana")
    K.pot(0.42, 0.42, 0.19, 0.32, 2)
    K.pot(0.16, 0.62, 0.13, 0.24, 0)
    H.sandal(K, 1.95, 0.86, 0.2, 0.1, "g1")
    H.sandal(K, 2.09, 0.90, 0.1, 0.1, "g1")
    K.META.update(
        ins=[K.pt(u, 0.85, zr + 0.18) for u in RU],
        far=[K.pt(*p) for p in ((13.5, -11, 16.5), (8.2, -14, 21.5), (1.2, -14, 21.5), (-4.6, -10, 16.5))],
        jack=[K.pt(u, f + 0.03, zj) for u in CU],
        lamp=[K.pt(u, f + 0.05, zl) for u in CU],
        pipe=[K.pt(u, f - 0.10, 2.76) for u in CU],
        hole=K.pt(3.96, f + 0.30, 0.94),
        phone=[K.pt(2.42, F + 0.06, 1.36), K.pt(1.72, F + 0.06, 1.36)],
        tokens=[K.pt(2.42, F + 0.305, 1.01), K.pt(1.72, F + 0.305, 1.01)],
        desk=K.pt(2.07, F + 0.06, 1.04),
        cache=K.pt(cu + 0.11, f - 0.10, 1.13),
        tape=K.pt(4.95, F + 0.315, 1.02),
        mic=K.pt(5.2, 0, 1.4),
        flame=K.pt(lu, ld, lz + 0.15),
        stand=K.pt(5.50, -0.14, 0.0),
    )


def ring(K, u, d, z, prof, mat, seg=18):
    """a round fitting on an upright face: prof is (radius, how far out)"""
    g = [[(u + r * math.cos(a), d + o, z + r * math.sin(a)) for r, o in prof] for a in [i / seg * 2 * math.pi for i in range(seg + 1)]]
    K.patch(g, mat, vc=True, smooth=True)


def onthel(K, u, d):
    """her old upright bicycle, leaning by the wall"""
    t = lambda r, a, b, m="black": K.tube((u + a[0], d + a[1], a[2] + 0.1), (u + b[0], d + b[1], b[2] + 0.1), r, m, 6)
    for x in (-0.54, 0.54):
        g = []
        for i in range(25):
            a = i / 24 * 2 * math.pi
            g.append(
                [
                    (u + x + (0.33 + 0.018 * math.cos(b)) * math.cos(a), d + 0.018 * math.sin(b), 0.45 + (0.33 + 0.018 * math.cos(b)) * math.sin(a))
                    for b in [k / 5 * 2 * math.pi for k in range(6)]
                ]
            )
        K.patch(g, "black", vc=True, smooth=True)
        for i in range(12):
            a = i * 0.5236
            K.tube((u + x, d, 0.45), (u + x + 0.32 * math.cos(a), d, 0.45 + 0.32 * math.sin(a)), 0.0035, "steel", 3)
        n = [(u + x + 0.375 * math.cos(a), d, 0.45 + 0.375 * math.sin(a)) for a in [0.25 + i * 0.33 for i in range(9)]]
        for a, b in zip(n, n[1:]):
            K.tube(a, b, 0.022, "exBlue", 5)
    s, h, c = (-0.16, 0, 0.88), (0.36, 0, 0.86), (-0.04, 0, 0.30)
    for a, b in ((s, h), (c, (0.38, 0, 0.74)), (c, s), (c, (-0.54, 0, 0.35)), (s, (-0.54, 0, 0.35)), (h, (0.54, 0, 0.35))):
        t(0.017, a, b)
    t(0.013, (0.35, 0, 0.86), (0.33, 0, 1.02), "steel")
    for q in (-1, 1):
        t(0.012, (0.33, 0, 1.02), (0.26, q * 0.25, 1.03), "steel")
        t(0.017, (0.26, q * 0.25, 1.03), (0.12, q * 0.26, 1.0))
    t(0.012, s, (-0.18, 0, 0.98), "steel")
    K.lathe((u - 0.20, d, 1.08), [(0, 0), (0.085, 0.012), (0.10, 0.045), (0.05, 0.06), (0, 0.06)], "woodD", 9)
    K.lathe((u + 0.43, d, 0.99), [(0, -0.05), (0.05, -0.03), (0.055, 0.02), (0, 0.05)], "steel", 8)
    K.lbox(u - 0.72, u - 0.34, d - 0.07, d + 0.07, 0.87, 0.885, "steel", vc=True)

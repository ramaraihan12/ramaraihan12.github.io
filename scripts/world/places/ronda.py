"""The pos ronda at the head of the street, and what the street ends in: a low wall, steps up the hill, the hill itself (far.py).
grid = the bulb under the roof and the lamps up the steps. A = the watchmen's own lantern and the satay seller's lamp: they burn all night."""

import math
import houses as H, sdf
import layout
from kit import R

Y = layout.END
HUT = (-1.7, Y + 4.0)  # its middle
W, D = 1.30, 1.10  # half its width and half its depth
Z = 0.46  # the floor


def hut(K):
    cx, cy = HUT
    x0, x1, y0, y1 = cx - W, cx + W, cy - D, cy + D
    K.box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, 0, 0.16, "stone", "b", dens=0.8)
    K.box(x0, x1, y0, y1, 0.16, Z - 0.05, "wallTeal", "bu", dens=0.9)
    K.box(x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, Z - 0.05, Z, "woodL", "", dens=1.2)
    for x in (x0 + 0.05, x1 - 0.05):
        for y in (y0 + 0.05, y1 - 0.05):
            K.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, Z, 2.42, "plankG", "bu", dens=0.7)
    # half walls of woven bamboo at the back and on the far side; the front and the road side stay open
    K.box(x0 + 0.1, x1 - 0.1, y1 - 0.075, y1 - 0.045, Z, 1.42, "curtain", "b", dens=1.3)
    K.box(x0 + 0.035, x0 + 0.065, y0 + 0.1, y1 - 0.1, Z, 1.42, "curtain", "b", dens=1.3)
    for z in (Z + 0.03, 0.94, 1.42):
        K.box(x0 + 0.1, x1 - 0.1, y1 - 0.10, y1 - 0.02, z - 0.025, z + 0.025, "woodD", "", vc=True)
        K.box(x0 + 0.01, x0 + 0.09, y0 + 0.1, y1 - 0.1, z - 0.025, z + 0.025, "woodD", "", vc=True)
    for i in range(1, 8):
        x = x0 + (x1 - x0) * i / 8
        K.tube((x, y1 - 0.085, Z), (x, y1 - 0.085, 1.42), 0.012, "woodL", 5)
    # tie beams, rafters, a hipped tile roof with an upturned ridge
    for y in (y0 + 0.05, y1 - 0.05):
        K.box(x0 - 0.25, x1 + 0.25, y - 0.045, y + 0.045, 2.36, 2.47, "woodD", "", dens=0.6)
    for x in (x0 + 0.05, x1 - 0.05):
        K.box(x - 0.045, x + 0.045, y0 - 0.25, y1 + 0.25, 2.40, 2.51, "woodD", "", dens=0.6)
    e, zt, ze, rr = 0.52, 3.42, 2.44, 0.42
    a = (x0 - e, y0 - e, ze), (x1 + e, y0 - e, ze), (x1 + e, y1 + e, ze), (x0 - e, y1 + e, ze)
    p, q = (cx - rr, cy, zt), (cx + rr, cy, zt)
    lift = lambda c, n: (c[0], c[1], c[2] + n)

    def slope(A, B, C, E, n):
        """one tiled face, A-B along the eave, E-C along the ridge: rows of tiles that overlap"""
        m = 9
        for i in range(m):
            t0, t1 = i / m, (i + 1.12) / m
            P = lambda s, t: tuple(
                (A[k] + (B[k] - A[k]) * s) * (1 - t) + (E[k] + (C[k] - E[k]) * s) * t for k in range(3)
            )
            g = []
            for j in range(n * 2 + 1):
                s = j / (n * 2)
                w = 0.018 * (j % 2)
                g.append([lift(P(s, min(1, t0)), 0.035 + w), lift(P(s, min(1, t1)), 0.008 + w)])
            K.patch(g, "tile", dens=0.9, vc=True, smooth=True)

    slope(a[0], a[1], q, p, 13)
    slope(a[2], a[3], p, q, 13)
    slope(a[1], a[2], q, q, 11)
    slope(a[3], a[0], p, p, 11)
    for A, B in ((a[0], p), (a[1], q), (a[2], q), (a[3], p), (p, q)):
        K.tube(lift(A, 0.05), lift(B, 0.05), 0.045, "tile", 7)
    for s, c in ((-1, p), (1, q)):
        K.tube(lift(c, 0.05), (c[0] + s * 0.16, c[1], c[2] + 0.22), 0.045, "tile", 7, 0.012)
    K.quad(*[lift(c, -0.02) for c in (a[3], a[2], a[1], a[0])], "woodL", dens=0.5)  # the ceiling under it
    for A, B in zip(a, a[1:] + a[:1]):
        n = 16
        K.patch(
            [
                [
                    (A[0] + (B[0] - A[0]) * i / (2 * n), A[1] + (B[1] - A[1]) * i / (2 * n), ze - 0.10 - 0.05 * (i % 2)),
                    (A[0] + (B[0] - A[0]) * i / (2 * n), A[1] + (B[1] - A[1]) * i / (2 * n), ze + 0.05),
                ]
                for i in range(2 * n + 1)
            ],
            "white",
            vc=True,
        )
    # its name on the front, over the way in
    K.sign(
        "ronda",
        (x0 - 0.06, y0 - 0.34, 2.50),
        (x1 + 0.06, y0 - 0.34, 2.50),
        (x1 + 0.06, y0 - 0.30, 3.06),
        (x0 - 0.06, y0 - 0.30, 3.06),
        title="POS RONDA",
        line="the night watch",
        bg="#1c4a86",
        ink="#f6ecd0",
        edge="#f0b732",
        dens=1.0,
    )
    K.quad((x1 + 0.06, y0 - 0.32, 2.50), (x0 - 0.06, y0 - 0.32, 2.50), (x0 - 0.06, y0 - 0.28, 3.06), (x1 + 0.06, y0 - 0.28, 3.06), "woodD", vc=True)
    # the rota on the back wall
    K.sign(
        "rota",
        (cx - 0.10, y1 - 0.12, 1.52),
        (cx + 0.86, y1 - 0.12, 1.52),
        (cx + 0.86, y1 - 0.12, 2.16),
        (cx - 0.10, y1 - 0.12, 2.16),
        title="JADWAL RONDA",
        line="malam ini: RT 03",
        bg="#e7e2cf",
        ink="#1c3d66",
        edge="#a3342b",
    )
    return x0, x1, y0, y1


def mat(K, x0, x1, y0, y1):
    """a checkered mat, and on it what a night needs: thermos, glasses, fried bananas, a board with a game half played"""
    n, m = 9, 6
    a, b, c, d = x0 + 0.28, x1 - 0.22, y0 + 0.30, y1 - 0.20
    for i in range(n):
        for j in range(m):
            u, v = a + (b - a) * i / n, c + (d - c) * j / m
            K.quad(
                (u, v, Z + 0.006),
                (u + (b - a) / n, v, Z + 0.006),
                (u + (b - a) / n, v + (d - c) / m, Z + 0.006),
                (u, v + (d - c) / m, Z + 0.006),
                "white",
                vc=True,
                col="#e3dcc2" if (i + j) % 2 else "#2f7f5a",
            )
    x, y = x0 + 0.62, y0 + 0.52
    K.lathe((x, y, Z), [(0, 0), (0.062, 0.0), (0.064, 0.03), (0.064, 0.25), (0.050, 0.285), (0.044, 0.30)], "g1", 16, gloss=0.7)
    K.lathe((x, y, Z + 0.075), [(0.0655, 0), (0.0655, 0.10)], "g4", 16)
    K.lathe((x, y, Z + 0.295), [(0.043, 0), (0.046, 0.055), (0.030, 0.075), (0, 0.077)], "steel", 14)
    K.tube((x + 0.062, y, Z + 0.24), (x + 0.115, y, Z + 0.20), 0.009, "black", 5)
    K.tube((x + 0.115, y, Z + 0.20), (x + 0.062, y, Z + 0.10), 0.009, "black", 5)
    K.META["thermos"] = K.pt(x, y, Z + 0.38)
    for q, (u, v) in enumerate(((0.80, 0.44), (0.92, 0.62))):
        K.lathe((x0 + u, y0 + v, Z), [(0, 0.004), (0.028, 0.004), (0.036, 0.095), (0.031, 0.095), (0.028, 0.07), (0, 0.07)], "glass", 11, col="#5a3219")
    x, y = x0 + 1.24, y0 + 0.64
    K.lathe((x, y, Z), [(0, 0.006), (0.09, 0.008), (0.135, 0.03), (0.138, 0.034)], "potW", 16)
    for i in range(6):
        t = i * 1.05
        K.tube(
            (x + 0.055 * math.cos(t), y + 0.055 * math.sin(t), Z + 0.035),
            (x + 0.055 * math.cos(t) + 0.07 * math.cos(t + 0.9), y + 0.055 * math.sin(t) + 0.07 * math.sin(t + 0.9), Z + 0.055),
            0.019,
            "krupuk",
            6,
            0.012,
            caps=True,
            col="#b9752e",
        )
    x, y = x0 + 1.72, y0 + 1.10
    K.box(x - 0.2, x + 0.2, y - 0.2, y + 0.2, Z + 0.008, Z + 0.045, "woodD", "b", vc=True)
    for i in range(8):
        for j in range(8):
            if (i + j) % 2:
                u, v = x - 0.18 + i * 0.045, y - 0.18 + j * 0.045
                K.quad((u, v, Z + 0.0465), (u + 0.045, v, Z + 0.0465), (u + 0.045, v + 0.045, Z + 0.0465), (u, v + 0.045, Z + 0.0465), "white", vc=True, col="#e8dcb8")
    for i, j, c in ((1, 0, 0), (3, 2, 0), (4, 1, 0), (6, 1, 0), (2, 5, 1), (4, 6, 1), (5, 4, 1), (6, 7, 1), (1, 7, 1), (0, 1, 0)):
        K.lathe(
            (x - 0.1575 + i * 0.045, y - 0.1575 + j * 0.045, Z + 0.047),
            [(0.014, 0), (0.010, 0.012), (0.006, 0.03), (0.009, 0.04), (0, 0.05)],
            "white",
            7,
            col="#efe6cc" if c else "#2b2320",
        )


def lantern(K, x, y, z):
    """a hurricane lantern, lit"""
    K.lathe((x, y, z), [(0, 0), (0.085, 0), (0.088, 0.03), (0.070, 0.065), (0.030, 0.075)], "g3", 14, gloss=0.6)
    K.lathe((x, y, z + 0.08), [(0.030, 0), (0.056, 0.045), (0.054, 0.09), (0.030, 0.135)], "glass", 14, em=4, es=2.6)
    K.lathe((x, y, z + 0.215), [(0.034, 0), (0.052, 0.012), (0.038, 0.045), (0.018, 0.06), (0, 0.062)], "g3", 14, gloss=0.6)
    for s in (-1, 1):
        K.tube((x + s * 0.078, y, z + 0.05), (x + s * 0.074, y, z + 0.23), 0.006, "g3", 5)
        K.tube((x + s * 0.074, y, z + 0.23), (x + s * 0.03, y, z + 0.265), 0.006, "g3", 5)
    for i in range(8):
        t0, t1 = math.pi * i / 8, math.pi * (i + 1) / 8
        K.tube((x + 0.09 * math.cos(t0), y, z + 0.16 + 0.17 * math.sin(t0)), (x + 0.09 * math.cos(t1), y, z + 0.16 + 0.17 * math.sin(t1)), 0.0035, "steel", 4)


def satay(K, x, y):
    """a satay seller's barrow with its grill at the near end, a striped cloth over it and its own lamp"""
    c, s = math.cos(-0.5), math.sin(-0.5)
    o = K.tf
    K.tf = lambda a, b, z: (x + a * c - b * s, y + a * s + b * c, z)
    K.box(-0.72, 0.72, -0.34, 0.34, 0.52, 0.98, "boxR", "", dens=1.0)
    K.box(-0.80, 0.80, -0.40, 0.40, 0.98, 1.02, "woodL", "", dens=0.8)
    K.sign(
        "sate", (-0.62, -0.355, 0.60), (0.62, -0.355, 0.60), (0.62, -0.355, 0.92), (-0.62, -0.355, 0.92),
        title="SATE AYAM", bg="#f1e4bd", ink="#a5261d", dens=0.9,
    )
    for a in (-0.72, 0.72):
        for b in (-0.34, 0.34):
            K.tube((a, b, 1.0), (a, b, 1.98), 0.018, "woodD", 5)
    for i in range(8):
        a0, a1 = -0.92 + 0.23 * i, -0.92 + 0.23 * (i + 1)
        f = lambda b: 2.14 - 0.42 * abs(b) ** 1.6
        K.patch([[(a, b, f(b)) for b in (-0.56, -0.35, -0.12, 0.12, 0.35, 0.56)] for a in (a0, a1)], "white", vc=True, smooth=True, col="#d8382c" if i % 2 else "#efe7d0", gloss=0.5)
        K.patch([[(a, b, f(b)) for b in (-0.56, -0.56)][:1] + [(a, -0.57, f(0.56) - 0.10)] for a in (a0, a1)][::-1], "white", vc=True, col="#d8382c" if i % 2 else "#efe7d0")
    for u in (-0.30, 0.30):
        t = K.tf
        K.tf = lambda a, b, z, t=t, u=u: t(u + a, b + 0.40, z)
        H.K_wheel(K, 0, 0)
        K.tf = lambda a, b, z, t=t, u=u: t(u + a, b - 0.40, z)
        H.K_wheel(K, 0, 0)
        K.tf = t
    # the grill: coals, and skewers across it
    K.box(-0.70, -0.06, -0.30, -0.06, 1.02, 1.10, "iron", "", vc=True)
    for i in range(16):
        a, b = -0.66 + (i % 8) * 0.078 + R.uniform(-0.01, 0.01), -0.24 + 0.10 * (i // 8)
        K.lathe((a, b, 1.085), [(0, 0), (0.03, 0.01), (0.022, 0.03), (0, 0.038)], "g1", 5, em=4, es=1.6 + R.random() * 1.6, col="#ff5a1c")
    for i in range(9):
        a = -0.65 + i * 0.066
        K.tube((a, -0.40, 1.135), (a, -0.02, 1.135), 0.004, "woodL", 4)
        for q in range(4):
            K.tube((a, -0.27 + q * 0.055, 1.135), (a, -0.235 + q * 0.055, 1.135), 0.016, "woodD", 5, caps=True, col="#7d3d1c")
    K.META["coals"] = K.pt(-0.38, -0.18, 1.14)
    for i, m in enumerate(("g2", "g6", "potW")):
        K.lathe((0.18 + i * 0.17, 0.05, 1.02), [(0, 0), (0.055, 0), (0.055, 0.16), (0.03, 0.20), (0.026, 0.23), (0, 0.235)], m, 11)
    K.tube((0.12, 0, 2.10), (0.12, 0, 1.80), 0.006, "iron", 4)
    K.lathe((0.12, 0, 1.64), [(0, 0), (0.045, 0.02), (0.055, 0.08), (0.03, 0.14)], "bulb", 11, em=4, es=4.2)
    K.lathe((0.12, 0, 1.76), [(0.13, 0), (0.05, 0.05), (0, 0.07)], "enamel", 12)
    K.META["satelamp"] = K.pt(0.12, 0, 1.70)
    K.light("A", (0.12, 0, 1.58), 15, 0.06)
    K.light("A", (-0.38, -0.18, 1.24), 5, 0.12)
    # behind it, fanning the coals
    K.mesh(sdf.stand("#8c6a3c", "#2c3140", None, R=((0.27, 0.10, 1.12), (0.16, 0.36, 1.18)), tris=0.5), (-0.32, 0.46, 0.0), math.pi, 1.0, name="sate")
    K.META["fan"] = K.pt(-0.42, -0.02, 1.26)
    K.tf = o


def steps(K):
    """concrete steps through the gap in the wall and up the hill, with a lamp at every turn"""
    path = [(1.55, Y + 13.4), (2.3, Y + 19), (5.4, Y + 25), (6.2, Y + 32), (11.0, Y + 39), (12.4, Y + 47)]
    n = 0
    at = lambda q: tuple(path[int(q)][k] + (path[min(len(path) - 1, int(q) + 1)][k] - path[int(q)][k]) * (q % 1) for k in (0, 1))
    N = 64
    for i in range(N):
        x, y = at(i / N * (len(path) - 1))
        z = max(0.0, layout.ground(x, y)) + 0.10
        w = 0.85
        K.box(x - w, x + w, y, y + 0.80, z - 0.5, z, "concP", "b", dens=0.35, vc=True, col="#b9b4a6")
    for q in (0.9, 1.9, 2.9, 3.9, 4.8):
        x, y = at(q)
        s = 1 if int(q) % 2 else -1
        z = max(0.0, layout.ground(x, y))
        K.tube((x + s * 1.1, y, z), (x + s * 1.1, y, z + 2.5), 0.05, "steel", 6)
        K.lathe((x + s * 1.1, y, z + 2.5), [(0, 0), (0.12, 0.05), (0.13, 0.14), (0.06, 0.24), (0, 0.26)], "bulb", 9, em=1, es=6)
        K.light("grid", (x + s * 1.0, y - 0.2, z + 2.45), 150, 0.15)
        K.META.setdefault("lamps", []).append(K.pt(x + s * 1.1, y, z + 2.62))


def build(K):
    K.world()
    K.tf = lambda x, y, z: (x, y, z)
    x0, x1, y0, y1 = hut(K)
    mat(K, x0, x1, y0, y1)
    # the bulb under the roof (street power) and the lantern on the floor (its own)
    cx, cy = HUT
    K.tube((cx + 0.2, cy - 0.1, 2.44), (cx + 0.2, cy - 0.1, 2.16), 0.005, "black", 3)
    K.bulb((cx + 0.2, cy - 0.1, 2.05), "grid", 17)
    lantern(K, x1 - 0.20, y0 + 0.22, Z)
    K.META["flame"] = K.pt(x1 - 0.20, y0 + 0.22, Z + 0.14)
    K.light("A", (x1 - 0.20, y0 + 0.22, Z + 0.30), 11, 0.05)
    # the kentongan: a split log as long as a man's arm, hung from the beam
    kx, ky = x1 - 0.02, y0 - 0.17
    prof = [(0, 0), (0.075, 0.01), (0.105, 0.06), (0.108, 0.40), (0.100, 0.74), (0.070, 0.80), (0.030, 0.83), (0.034, 0.88), (0, 0.90)]

    def log(K):
        K.lathe((0, 0, -0.98), prof, "woodL", 20, col="#9a6430", gloss=0.6)
        K.box(-0.016, 0.016, -0.112, -0.060, -0.84, -0.32, "black", "", vc=True)
        K.lathe((0, 0, -0.80), [(0.110, 0), (0.111, 0.03)], "g1", 20)
        K.lathe((0, 0, -0.34), [(0.107, 0), (0.105, 0.03)], "g1", 20)
        K.tube((0, 0, -0.10), (0, 0, 0.0), 0.007, "black", 4)

    K.part("kentongan", log, (kx, ky, 2.36))
    K.META["hits"] = dict(kentongan=dict(p=K.pt(kx, ky, 1.80), r=0.42))
    K.META["slit"] = K.pt(kx + 0.15, ky + 0.02, 1.70)

    def stick(K):
        K.tube((0, 0, -0.05), (0, 0, 0.34), 0.014, "woodL", 6, 0.017, caps=True)

    # who is on tonight: one at the kentongan with his sarong over his shoulder, one on the edge of the floor with his coffee
    K.part("beater", stick, (kx + 0.50, ky + 0.10, 0.90))
    K.mesh(
        sdf.stand("#3f4a55", "#2a2c33", "knit", sash="#7b2f36", R=((0.262, 0.02, 1.09), (0.215, 0.20, 0.98)), tris=0.62),
        (kx + 0.62, ky + 0.16, 0.0),
        1.95,
        1.0,
        name="watch",
    )
    K.mesh(sdf.bapak("#c9b48c", "#2f4a63", None, tris=0.6), (cx - 0.28, y0 - 0.02, Z - 0.50), math.pi - 0.18, 1.0, name="friend")
    K.mesh(sdf.cat("#3a3733", "#d9d2c2", tris=0.55), (cx + 0.25, cy + 0.52, Z + 0.01), 2.4, 1.0, name="cat")
    for i, x in enumerate((-0.55, -0.30)):
        H.sandal(K, cx + 0.55 + x * 0.6, y0 - 0.42, 0.3 + i * 0.4, 0.0, ["g3", "g5"][i])
    # pots, a banana clump at the back, paving under it all
    for p in ((x0 - 0.35, y0 - 0.2, 0.17, 0.30, 1), (x0 - 0.30, y0 + 0.5, 0.15, 0.26, 0), (x1 + 0.55, y1 + 0.3, 0.20, 0.34, 2)):
        K.pot(*p[:4], p[4], z=0.0)
    K.banana((x0 - 1.0, y1 + 0.6, 0), 2.9, 10)
    K.banana((x0 - 1.9, y1 - 0.8, 0), 2.3, 8)
    K.tree((-7.4, Y + 9.5, 0), 6.2, 2.2, 150)
    K.quad((-9, Y - 4.2, 0.004), (-3.6, Y - 4.2, 0.004), (-3.6, Y + 13.2, 0.004), (-9, Y + 13.2, 0.004), "pave", dens=0.4)
    K.quad((-3.6, Y + 8.9, 0.004), (9, Y + 8.9, 0.004), (9, Y + 13.2, 0.004), (-3.6, Y + 13.2, 0.004), "pave", dens=0.6)
    K.quad((4.7, Y, 0.004), (9, Y, 0.004), (9, Y + 8.9, 0.004), (4.7, Y + 8.9, 0.004), "pave", dens=0.35)
    # the low wall that ends the street, open where the steps begin
    e = Y + 13.2
    for a, b in ((-9.5, 0.55), (2.55, 9.5)):
        K.box(a, b, e, e + 0.18, -0.1, 0.82, "wallWhite", "bk", dens=0.8)
        K.box(a, b, e - 0.05, e + 0.23, 0.82, 0.90, "conc", "bk", dens=0.6)
    for x in (0.45, 2.65):
        K.box(x - 0.17, x + 0.17, e - 0.08, e + 0.26, 0, 1.22, "wallTeal", "b", dens=0.8)
        K.box(x - 0.22, x + 0.22, e - 0.13, e + 0.31, 1.22, 1.30, "conc", "b", dens=0.6)
    for i in range(11):  # flowers over the wall
        K.leaf((3.2 + i * 0.55, e + 0.4, 0.6), R.uniform(0, 6.28), R.uniform(0.7, 1.2), 1.1, 0.16, ["leafR", "leaf", "leafD"][i % 3], 4)
        K.leaf((-1.0 - i * 0.62, e + 0.4, 0.6), R.uniform(0, 6.28), R.uniform(0.6, 1.1), 1.1, 0.15, ["leaf", "leafD", "leafY"][i % 3], 4)
    steps(K)
    satay(K, 3.15, Y + 7.4)

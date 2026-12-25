"""The bebek that passes through the street, and who rides it. x runs forward, y to the left, z up; the wheels stand on z = 0."""

import math, numpy as np
from sdf import Body, SK, face, hexc, join, rig

R = 0.285  # wheel
AX = 0.62  # axles sit at x = +-AX
RED, CHROME, DARK, PONCHO = "#c0221c", "#b9bfc2", "#141518", "#c8952a"
GRIP = (0.235, 0.315, 1.035)
PEG = (0.03, 0.225, 0.315)


def wheel(K):
    """tyre, chromed rim, crossed spokes, drum: round its own axle"""

    def ring(r, a, b, mat, n=32, m=7):
        g = [
            [
                ((r + a * math.cos(v)) * math.cos(u), b * math.sin(v), (r + a * math.cos(v)) * math.sin(u))
                for v in [2 * math.pi * j / m for j in range(m + 1)]
            ]
            for u in [2 * math.pi * i / n for i in range(n + 1)]
        ]
        K.patch(g, mat, vc=True, smooth=True, gloss=0.22 if mat == "black" else 1.0)

    ring(R - 0.031, 0.031, 0.034, "black")
    ring(R - 0.066, 0.011, 0.026, "steel", 28, 5)
    for i in range(24):
        a = 2 * math.pi * i / 24
        s = 1 if i % 2 else -1
        b = a + (0.55 if (i // 2) % 2 else -0.55)
        K.tube(
            (0.05 * math.cos(b), s * 0.034, 0.05 * math.sin(b)), ((R - 0.07) * math.cos(a), 0, (R - 0.07) * math.sin(a)), 0.0032, "steel", 3, gloss=1.0
        )
    K.tube((0, -0.042, 0), (0, 0.042, 0), 0.052, "steel", 12, caps=True)
    K.tube((0, -0.095, 0), (0, 0.095, 0), 0.012, "steel", 6, caps=True)


def shield(z):
    """the leg shield's front line, its half width, at height z"""
    t = (z - 0.33) / 0.60
    return 0.335 + 0.10 * t - 0.05 * math.sin(math.pi * t), 0.205 + 0.055 * math.sin(math.pi * min(1, t * 1.05)) - 0.10 * max(0, t - 0.62) / 0.38


def frame(K):
    """everything but the wheels and the rider"""
    t = lambda r, a, b, m="steel", n=8, **k: K.tube(a, b, r, m, n, gloss=k.pop("gloss", 1.0), **k)
    paint = lambda P: np.where((P[:, 2] < 0.545 + P[:, 0] * -0.10)[:, None], hexc("#e6e2d6"), hexc(RED))
    # headset, front fender, body, tail: moulded plastic
    b = Body()
    b.ell((0.395, 0, 0.985), (0.105, 0.120, 0.075), RED, 0.03).ell((0.355, 0.10, 1.0), (0.055, 0.075, 0.042), RED, 0.04).ell(
        (0.355, -0.10, 1.0), (0.055, 0.075, 0.042), RED, 0.04
    ).ell((0.40, 0, 0.90), (0.07, 0.075, 0.085), RED, 0.04)
    K.mesh(b.mesh(0.0085, 1500), (0, 0, 0), gloss=1.0)
    b = Body()
    for s in (-1, 1):
        b.cap((-0.02, s * 0.052, 0.555), (-0.40, s * 0.080, 0.630), 0.062, 0.076, paint, 0.03).cap(
            (-0.40, s * 0.080, 0.640), (-0.80, s * 0.040, 0.755), 0.072, 0.040, RED, 0.03
        )
    b.cap((0.36, 0, 0.74), (0.02, 0, 0.525), 0.050, 0.060, RED, 0.05)
    K.mesh(b.mesh(0.010, 2200), (0, 0, 0), gloss=1.0)
    b = Body()  # seat: two hollows, a raised tail
    b.ell((-0.21, 0, 0.758), (0.25, 0.118, 0.046), "#1d1e21", 0.03).ell((-0.53, 0, 0.785), (0.20, 0.108, 0.046), "#1d1e21", 0.03).cap(
        (-0.02, 0, 0.72), (-0.62, 0, 0.745), 0.05, 0.05, "#1d1e21", 0.03
    )
    K.mesh(b.mesh(0.012, 700), (0, 0, 0), gloss=0.7)
    # leg shield: curved round the shins, painted in front, pale behind, with a rolled edge
    zs = [0.33 + 0.60 * i / 9 for i in range(10)]
    ys = [-1, -0.92, -0.7, -0.4, 0, 0.4, 0.7, 0.92, 1]

    def sh(z, y, off=0.0):
        x, w = shield(z)
        return (x + off - 0.085 * abs(y) ** 2.2, y * w, z)

    K.patch([[sh(z, y, 0.006) for z in zs] for y in ys], "white", vc=True, smooth=True, gloss=1.0, col=RED)
    K.patch([[sh(z, y, -0.006) for z in zs] for y in ys[::-1]], "white", vc=True, smooth=True, gloss=0.6, col="#b9b6aa")
    for s in (-1, 1):
        for i in range(9):
            t(0.0075, sh(zs[i], s), sh(zs[i + 1], s), col=CHROME)
        # pale flash along the shield
        K.patch(
            [[sh(z, s * y, 0.010) for z in (0.42, 0.52, 0.62, 0.72)] for y in ((0.52, 0.66) if s > 0 else (0.66, 0.52))],
            "white",
            vc=True,
            smooth=True,
            gloss=1.0,
            col="#efeadb",
        )
        t(0.019, (AX, s * 0.078, R), (0.445, s * 0.066, 0.86), col=CHROME)  # fork
        t(0.027, (AX, s * 0.078, R), (0.555, s * 0.074, 0.50), col="#8f9598")
        t(0.011, (0.36, s * 0.13, 1.015), (GRIP[0] + 0.03, s * 0.27, 1.045), col=CHROME)  # bar, grip, lever, mirror
        t(0.0175, (GRIP[0] + 0.035, s * 0.262, 1.045), (GRIP[0] - 0.012, s * 0.372, 1.030), "black", gloss=0.4, caps=True)
        t(0.005, (GRIP[0] + 0.065, s * 0.235, 1.04), (GRIP[0] + 0.045, s * 0.36, 1.028), col=CHROME)
        t(0.0055, (0.325, s * 0.19, 1.03), (0.315, s * 0.255, 1.15), "black", 5)
        t(0.0055, (0.315, s * 0.255, 1.15), (0.31, s * 0.285, 1.235), "black", 5)
        m = Body()
        m.ell((0.318, s * 0.29, 1.262), (0.020, 0.062, 0.042), DARK, 0.01)
        K.mesh(m.mesh(0.007, 220), (0, 0, 0), gloss=1.0)
        K.patch(
            [
                [(0.2965, s * 0.29 + r * 0.054 * math.cos(a), 1.262 + r * 0.035 * math.sin(a)) for r in ((0, 1) if s > 0 else (0, 1))]
                for a in [-2 * math.pi * i / 14 for i in range(15)]
            ],
            "glass",
            vc=True,
            gloss=1.0,
        )
        i = Body()
        i.ell((0.455, s * 0.112, 0.955), (0.026, 0.036, 0.021), "#e08a1e", 0.01)
        K.mesh(i.mesh(0.007, 160), (0, 0, 0), gloss=1.0)
        i = Body()
        i.ell((-0.815, s * 0.098, 0.735), (0.022, 0.028, 0.020), "#e08a1e", 0.01)
        K.mesh(i.mesh(0.007, 140), (0, 0, 0), gloss=1.0)
        # shock absorber with its spring, rear rack rail, foot pegs
        a, c = np.array((-0.585, s * 0.125, 0.335)), np.array((-0.43, s * 0.135, 0.655))
        t(0.012, a, c, col=CHROME)
        P = [
            a
            + (c - a) * (0.22 + 0.62 * k / 48)
            + 0.027 * np.array((math.cos(k * 0.94) * 0.9, math.sin(k * 0.94), -math.cos(k * 0.94) * 0.43))
            for k in range(49)
        ]
        for u, v in zip(P, P[1:]):
            t(0.0048, u, v, n=4, col=CHROME)
        t(0.010, (-0.47, s * 0.098, 0.812), (-0.86, s * 0.075, 0.835), col=CHROME)
        t(0.010, (-0.62, s * 0.09, 0.82), (-0.60, s * 0.095, 0.72), col=CHROME)
        t(0.014, (PEG[0], s * 0.10, PEG[2]), (PEG[0], s * 0.275, PEG[2]), "black", gloss=0.4, caps=True)
        t(0.012, (-0.36, s * 0.12, 0.36), (-0.36, s * 0.215, 0.37), "black", gloss=0.4, caps=True)
    for x in (-0.60, -0.70, -0.80):
        t(0.007, (x, -0.085, 0.822), (x, 0.085, 0.822), col=CHROME)
    t(0.010, (-0.86, -0.075, 0.835), (-0.86, 0.075, 0.835), col=CHROME)

    # fenders hug the tyres
    def arc(cx, r, a0, a1, w, mat, col, n=14):
        A = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
        q = [-1, -0.8, -0.35, 0.35, 0.8, 1]
        p = lambda a, y, o: (
            cx + (r + o - 0.022 * abs(y) ** 3) * math.cos(math.radians(a)),
            y * w,
            R + (r + o - 0.022 * abs(y) ** 3) * math.sin(math.radians(a)),
        )
        K.patch([[p(a, y, 0.004) for y in q] for a in A], mat, vc=True, smooth=True, gloss=1.0, col=col)
        K.patch([[p(a, y, -0.004) for y in q[::-1]] for a in A], "black", vc=True, smooth=True, gloss=0.4)

    arc(AX, R + 0.028, 12, 168, 0.062, "g1", RED)
    arc(-AX, R + 0.030, 35, 185, 0.068, "black", DARK)
    # engine, underbone, swing arm, chain cover on the left
    e = Body()
    e.cap((-0.02, -0.10, 0.325), (-0.02, 0.105, 0.325), 0.088, 0.088, "#9a9fa1", 0.02).cap(
        (-0.13, -0.075, 0.335), (-0.13, 0.085, 0.335), 0.070, 0.070, "#8b9092", 0.03
    ).cap((0.05, 0, 0.35), (0.215, 0, 0.385), 0.058, 0.050, "#74797c", 0.02)
    K.mesh(e.mesh(0.0095, 1100), (0, 0, 0), gloss=0.8)
    for k in range(5):
        x = 0.085 + k * 0.027
        K.tube((x, 0, 0.357 + k * 0.006), (x + 0.007, 0, 0.3585 + k * 0.006), 0.074, "steel", 12, caps=True)
    t(0.022, (0.34, 0, 0.73), (0.03, 0, 0.47), "black", gloss=0.4)
    for s in (-1, 1):
        t(0.016, (-0.13, s * 0.09, 0.335), (-AX, s * 0.098, R), "black", gloss=0.5)
    c = Body()
    c.cap((-0.15, 0.118, 0.335), (-AX + 0.02, 0.118, R + 0.004), 0.046, 0.046, CHROME, 0.02)
    m = c.mesh(0.008, 500)
    m[0][:, 1] = 0.118 + (m[0][:, 1] - 0.118) * 0.42
    K.mesh(m, (0, 0, 0), gloss=1.0)
    # exhaust on the right
    P = [(0.20, -0.02, 0.33), (0.245, -0.045, 0.255), (0.17, -0.09, 0.185), (0.02, -0.125, 0.175), (-0.22, -0.150, 0.205)]
    for u, v in zip(P, P[1:]):
        t(0.0145, u, v, col=CHROME)
    x = Body()
    x.cap((-0.24, -0.158, 0.215), (-0.78, -0.168, 0.320), 0.036, 0.047, CHROME, 0.02)
    K.mesh(x.mesh(0.008, 500), (0, 0, 0), gloss=1.0)
    t(0.018, (-0.80, -0.168, 0.324), (-0.845, -0.169, 0.333), "black", caps=True)
    K.patch(
        [
            [(u, -0.158 - 0.052 * math.cos(a) * 1.05, 0.215 + (-0.24 - u) * 0.194 + 0.052 * math.sin(a) * 1.05) for u in (-0.33, -0.45, -0.58)]
            for a in (-0.7, -0.35, 0, 0.35, 0.7, 1.05)
        ],
        "black",
        vc=True,
        smooth=True,
        gloss=0.8,
    )
    # round headlight in a chrome bezel, tail light, number plates
    ring = lambda x, y, z, r, mat, d, em=0, es=0, dome=0.012, **k: K.patch(
        [
            [(x + d * dome * (1 - q * q), y - d * r * q * math.cos(a), z + r * q * math.sin(a)) for q in (0, 0.5, 0.85, 1)]
            for a in [2 * math.pi * i / 20 for i in range(21)]
        ],
        mat,
        vc=True,
        smooth=True,
        em=em,
        es=es,
        **k,
    )
    t(0.078, (0.455, 0, 0.985), (0.502, 0, 0.978), n=20, col=CHROME)
    ring(0.500, 0, 0.978, 0.071, "bulb", 1, 5, 3.2, 0.02)
    l = Body()
    l.ell((-0.845, 0, 0.752), (0.030, 0.062, 0.034), "#ff2413", 0.01)
    m = l.mesh(0.007, 260)
    K.mesh(m, (0, 0, 0), gloss=0.5)
    K.VC[-1].update(em=6, es=2.2)
    K.quad((-0.905, 0.10, 0.55), (-0.905, -0.10, 0.55), (-0.875, -0.10, 0.635), (-0.875, 0.10, 0.635), "white", vc=True, col="#ece9df")
    K.quad((-0.904, -0.10, 0.55), (-0.904, 0.10, 0.55), (-0.874, 0.10, 0.635), (-0.874, -0.10, 0.635), "black", vc=True)
    for i, w in enumerate((0.016, 0.006, 0.014, 0.016, 0.016, 0.014, 0.015)):  # letters nobody can read at this size
        y = 0.078 - i * 0.0245
        K.quad((-0.903, y, 0.572), (-0.903, y - w, 0.572), (-0.887, y - w, 0.617), (-0.887, y, 0.617), "black", vc=True)
    K.quad((-0.79, -0.07, 0.70), (-0.79, 0.07, 0.70), (-0.89, 0.07, 0.54), (-0.89, -0.07, 0.54), "black", vc=True)


def rider():
    """someone of ordinary build in a rain poncho, both hands on the grips. Body frame: x right, y forward; he sits at bike x = -0.2"""
    P0, T0 = PONCHO, "#343943"
    fd = lambda P: (0.007 * np.sin(P[..., 0] * 27 + P[..., 2] * 9) + 0.006 * np.sin(P[..., 1] * 31 + P[..., 2] * 13)) * np.clip(
        1.9 - (P[..., 2] - 0.8) * 1.7, 0.5, 1.6
    )
    cl = lambda P: hexc(P0) * (1 + 0.20 * np.sin(P[:, 0] * 27 + P[:, 2] * 9) + 0.16 * np.sin(P[:, 1] * 31 + P[:, 2] * 13))[:, None]
    s, g, k, f, h = Body(), Body(), Body(), Body(), Body()
    gx, gy, gz = GRIP[1], GRIP[0] + 0.2, GRIP[2]
    # cheap and loose: narrow at the neck, wide at the hem, with cloth hanging between arm and body and the hood down behind
    s.cap((0, 0.015, 1.30), (0, -0.015, 0.96), 0.150, 0.215, cl, 0.05, fd).cap((-0.13, 0.045, 1.365), (0.13, 0.045, 1.365), 0.072, 0.072, cl, 0.06, fd).ell(
        (0, 0.0, 0.93), (0.255, 0.225, 0.13), cl, 0.06, fd
    ).cap((0, 0.055, 1.40), (0, 0.075, 1.45), 0.066, 0.062, cl, 0.02)
    s.ell((0, -0.055, 1.405), (0.105, 0.070, 0.062), cl, 0.03, fd).cap((-0.07, 0.03, 1.455), (0.07, 0.03, 1.455), 0.040, 0.040, cl, 0.03, fd)
    for x in (-1, 1):
        s.cap((x * 0.17, 0.045, 1.335), (x * 0.262, 0.215, 1.145), 0.074, 0.074, cl, 0.03, fd).cap(
            (x * 0.262, 0.215, 1.145), (x * 0.292, 0.345, 1.080), 0.074, 0.082, cl, 0.03, fd
        ).ell((x * 0.215, 0.13, 1.085), (0.055, 0.135, 0.125), cl, 0.07, fd)
        # the poncho lies over the thighs
        s.cap((x * 0.10, 0.06, 0.90), (x * 0.130, 0.30, 0.855), 0.112, 0.088, cl, 0.06, fd)
        k.ell((x * gx, gy, gz + 0.006), (0.044, 0.036, 0.032), SK, 0.01)
        for q in range(4):
            k.cap(
                (x * (gx - 0.030 + q * 0.021), gy + 0.022, gz + 0.020), (x * (gx - 0.030 + q * 0.021), gy + 0.030, gz - 0.018), 0.0100, 0.009, SK, 0.004
            )
        k.cap((x * 0.303, 0.365, 1.068), (x * gx, gy - 0.02, gz + 0.004), 0.026, 0.026, SK, 0.01)
        g.cap((x * 0.095, 0.0, 0.875), (x * 0.135, 0.400, 0.775), 0.085, 0.066, T0, 0.03).cap(
            (x * 0.135, 0.400, 0.775), (x * 0.205, 0.215, 0.43), 0.062, 0.046, T0, 0.02
        )
        f.ell((x * 0.215, 0.285, 0.362), (0.043, 0.125, 0.036), SK, 0.02).cap((x * 0.205, 0.215, 0.45), (x * 0.21, 0.225, 0.39), 0.036, 0.034, SK, 0.02).ell(
            (x * 0.215, 0.285, 0.337), (0.050, 0.140, 0.014), "#26282c", 0.004
        ).cap((x * 0.175, 0.30, 0.385), (x * 0.255, 0.30, 0.385), 0.017, 0.017, "#26282c", 0.004)
    zk, yk = 1.580, 0.105
    h.cap((0, 0.055, 1.42), (0, 0.085, 1.52), 0.049, 0.050, SK, 0.02)
    face(h, yk, zk, brow="#241c18")
    m = Body()  # helmet shell: open at the front, down over the ears
    W, S = "#ecebe4", "#c0221c"
    st = lambda P: np.where((np.abs(P[:, 0]) < 0.022)[:, None], hexc(S), hexc(W))
    m.ell((0, yk - 0.012, zk + 0.045), (0.120, 0.138, 0.112), st, 0.03).ell((0, yk - 0.040, zk - 0.010), (0.117, 0.108, 0.100), st, 0.03)
    for x in (-1, 1):
        m.ell((x * 0.096, yk + 0.004, zk - 0.030), (0.024, 0.056, 0.062), W, 0.02)
        h.cap((x * 0.070, yk + 0.012, zk - 0.075), (0, yk + 0.040, zk - 0.112), 0.007, 0.007, "#1c1d20", 0.003)
    m.ell((0, yk + 0.118, zk + 0.050), (0.092, 0.030, 0.011), "#17191c", 0.004)
    j = rig(
        (0.18, 0.045, 1.345), (0.262, 0.215, 1.150), (gx, gy - 0.01, gz + 0.006), (0.095, 0, 0.875), (0.135, 0.40, 0.775), (0.205, 0.215, 0.41), waist=(0, 0, 0.95), sit=True
    )
    return join(
        s.mesh(0.0125, 3600), g.mesh(0.013, 900), k.mesh(0.0075, 1300), f.mesh(0.0095, 900), h.mesh(0.0068, 2400), m.mesh(0.0085, 1500), rig=j
    )


def visor(K):
    """round the skull, x right, y forward: tipped up, so there is a person to see"""
    n = 13
    g = [
        [
            (0.128 * 1.02 * math.sin(a) * w, 0.150 * math.cos(a) * w + 0.012 + dy, z)
            for z, w, dy in ((-0.040, 1.02, 0.022), (-0.005, 1.03, 0.014), (0.03, 1.02, 0.006), (0.062, 0.97, 0.0))
        ]
        for a in [math.radians(-74 + 148 * i / n) for i in range(n + 1)]
    ]
    K.patch(g[::-1], "glass", vc=True, smooth=True, gloss=1.0, col="#39454d")
    K.patch([[(x * 0.985, y - 0.004, z) for x, y, z in q] for q in g], "glass", vc=True, smooth=True, gloss=1.0, col="#2a343b")


def flaps(K):
    """the poncho's loose cloth, in the bike's frame: a tail behind and a wing over each leg. sway grows toward the hem."""
    col = PONCHO

    def sheet(g, sw):
        K.patch(g, "cloth3", vc=True, smooth=True, col=col, sway=sw, gloss=0.8)

    n = 14
    rows = [(-0.345, 1.32, 0.13), (-0.385, 1.16, 0.18), (-0.43, 1.01, 0.225), (-0.52, 0.90, 0.26), (-0.65, 0.845, 0.285), (-0.79, 0.80, 0.30)]
    sheet(
        [
            [(x + 0.055 * abs(q) ** 2, q * w, z - 0.10 * abs(q) ** 2.4 * (k / 5) + 0.012 * math.sin(q * 9 + k)) for k, (x, z, w) in enumerate(rows)]
            for q in [-1 + 2 * i / n for i in range(n + 1)]
        ],
        [0, 0.03, 0.12, 0.35, 0.68, 1.0],
    )
    for s in (-1, 1):
        rows = [(1.02, 0.185), (0.93, 0.235), (0.83, 0.262), (0.73, 0.285), (0.64, 0.305)]
        g = [
            [(-0.30 + 0.46 * i / 8 - 0.05 * k * 0.6, s * (y + 0.012 * math.sin(i * 1.9 + k)), z + 0.02 * math.sin(i * 1.2)) for k, (z, y) in enumerate(rows)]
            for i in range(9)
        ]
        sheet(g if s < 0 else g[::-1], [0, 0.10, 0.3, 0.62, 1.0])

"""Street vocabulary: a Salatiga row house and the clutter in front of it."""

import math
from kit import R

WALLS = ["wallMint", "wallOchre", "wallPink", "wallBlue", "wallGreen", "wallWhite", "wallTeal", "wallLilac"]


def window(K, u, z, w, h, ch=1, es=1.0, cur="curtain", bars=True, lou=False):
    """set 11 cm into the wall. ch 1: street power"""
    if lou:
        for i in range(int(h / 0.1)):
            K.quad(
                (u, -0.10, z + i * 0.1),
                (u + w, -0.10, z + i * 0.1),
                (u + w, -0.05, z + i * 0.1 + 0.085),
                (u, -0.05, z + i * 0.1 + 0.085),
                "louvre",
                em=ch,
                es=es,
                dens=0.7,
            )
    else:
        K.quad((u, -0.11, z), (u + w, -0.11, z), (u + w, -0.11, z + h), (u, -0.11, z + h), cur, em=ch, es=es, dens=1.2)
    if es > 0.3:
        K.light("grid", (u + w / 2, 0.42, z + h * 0.45), 7 * es, 0.35)  # what the room throws on the sill, the wall and the pavement
    f = 0.05
    for a in (
        (u, u + w, z, z + f),
        (u, u + w, z + h - f, z + h),
        (u, u + f, z + f, z + h - f),
        (u + w - f, u + w, z + f, z + h - f),
        (u + w / 2 - 0.025, u + w / 2 + 0.025, z + f, z + h - f),
    ):
        K.lbox(a[0], a[1], -0.11, -0.055, a[2], a[3], "frameW", "b")
    K.lbox(u - 0.1, u + w + 0.1, -0.02, 0.09, z - 0.07, z, "conc", "b")
    if bars:
        for i in range(1, int(w / 0.13)):
            K.tube((u + i * 0.13, -0.02, z), (u + i * 0.13, -0.02, z + h), 0.007, "iron", 4)
        for q in (0.3, 0.7):
            K.tube((u, -0.02, z + h * q), (u + w, -0.02, z + h * q), 0.007, "iron", 4)


def door(K, u, w=0.86, h=2.05, z=0.14, mat=None, openg=0):
    mat = mat or R.choice(["doorB", "doorG", "doorR"])
    K.lbox(u + 0.05, u + w - 0.05, -0.12, -0.08, z, z + h - 0.05, mat, "b")
    for a in ((u, u + 0.05, z, z + h), (u + w - 0.05, u + w, z, z + h), (u + 0.05, u + w - 0.05, z + h - 0.05, z + h)):
        K.lbox(a[0], a[1], -0.12, 0.02, a[2], a[3], "frameW", "b")
    for k in (0, 1):
        K.lbox(u + 0.15, u + w - 0.15, -0.08, -0.065, z + 0.14 + k * 0.95, z + 0.92 + k * 0.93, mat, "b")
    K.lathe((u + w - 0.14, -0.05, z + 1.0), [(0.0, -0.03), (0.03, -0.02), (0.03, 0.02), (0, 0.03)], "brass", 6)
    K.lbox(u - 0.15, u + w + 0.15, 0, 0.32, 0.1, z, "keramR", "bu")
    K.quad((u + 0.1, 0.34, 0.106), (u + w - 0.1, 0.34, 0.106), (u + w - 0.1, 0.72, 0.106), (u + 0.1, 0.72, 0.106), "cloth3") if 0 else None
    for q in (0, 0.13):
        sandal(K, u + 0.2 + q + R.uniform(-0.03, 0.03), 0.48 + R.uniform(-0.08, 0.08), R.uniform(-0.4, 0.4))


def sandal(K, u, d, a, z=0.105, col=None):
    m = col or R.choice(["g1", "g3", "g5", "black"])
    o = K.tf
    c, s = math.cos(a), math.sin(a)
    K.tf = lambda x, y, q: o(u + x * c - y * s, d + x * s + y * c, z + q)
    K.lathe((0, 0, 0), [(0.045, 0), (0.048, 0.018), (0, 0.02)], m, 7)
    K.lathe((0, 0.09, 0), [(0.04, 0), (0.043, 0.018), (0, 0.02)], m, 7)
    K.tube((-0.03, 0.10, 0.02), (0, 0.14, 0.045), 0.006, m, 4)
    K.tube((0.03, 0.10, 0.02), (0, 0.14, 0.045), 0.006, m, 4)
    K.tf = o


def meter(K, u, z=1.5, tilt=0.09):
    o = K.tf
    c, s = math.cos(tilt), math.sin(tilt)
    K.tf = lambda x, d, y: o(u + x * c - y * s, d, z + x * s + y * c)
    K.lbox(-0.12, 0.12, 0, 0.10, -0.2, 0.2, "meter", "b")
    K.lbox(-0.08, 0.08, 0.10, 0.112, 0.02, 0.13, "black", "b")
    K.lbox(-0.05, 0.05, 0.10, 0.125, -0.14, -0.06, "g3", "b")
    K.tf = o
    K.tube((u, 0.04, z + 0.2), (u + 0.02, 0.04, z + 1.1), 0.012, "black", 4)
    K.tube((u + 0.05, 0.03, z + 0.2), (u + 0.09, 0.03, z + 1.1), 0.008, "potW", 4)


def poster(K, n, u, z, w, h, d=0.006, tilt=0):
    c, s = math.cos(tilt), math.sin(tilt)
    q = lambda x, y: (u + x * c - y * s, d, z + x * s + y * c)
    K.quad(q(0, 0), q(w, 0), q(w, h), q(0, h), "img:" + n, dens=2.6)


def laundry(K, u0, u1, d, z, drop=0.14):
    n = 12
    sag = lambda t: z - drop * 4 * t * (1 - t)
    P = [(u0 + (u1 - u0) * i / n, d, sag(i / n)) for i in range(n + 1)]
    for a, b in zip(P, P[1:]):
        K.tube(a, b, 0.005, "cloth2", 3)
    u = u0 + 0.18
    while u < u1 - 0.55:
        w = R.uniform(0.34, 0.62)
        h = R.uniform(0.5, 0.85)
        m = R.choice(["cloth1", "cloth2", "cloth3", "cloth4", "img:handuk", "img:sarung", "cloth2"])
        t0 = (u - u0) / (u1 - u0)
        g = []
        shirt = not m.startswith("img") and R.random() < 0.7
        for i in range(9):
            x = i / 8
            row = []
            for j in range(6):
                y = j / 5
                ww = w * (1 if not shirt or y < 0.3 else 0.74)
                xx = u + w / 2 + (x - 0.5) * ww
                row.append(
                    (
                        xx,
                        d + 0.02 * math.sin(x * 9 + u * 7) * (0.3 + y),
                        sag(min(1, (xx - u0) / (u1 - u0))) - h * y * (1 if not shirt or 0.16 < x < 0.84 or y < 0.32 else 0.42),
                    )
                )
            g.append(row[::-1])
        cl = {"img:handuk": "#a9b0c4", "img:sarung": "#5b3346"}.get(m)
        K.patch(g, "cloth2" if cl else m, vc=True, sway=0.8, smooth=True, col=cl)
        K.patch(g[::-1], "cloth2" if cl else m, vc=True, sway=0.8, smooth=True, col=cl)
        u += w + R.uniform(0.05, 0.22)


def birdcage(K, u, d, z):
    K.tube((u, d, z + 0.52), (u, d, z + 0.75), 0.006, "iron", 4)
    K.lathe((u, d, z), [(0.15, 0), (0.16, 0.02), (0.16, 0.05), (0, 0.05)], "woodL", 12)
    K.lathe((u, d, z + 0.40), [(0.155, 0), (0.10, 0.08), (0.03, 0.12), (0, 0.13)], "woodL", 12)
    for i in range(14):
        a = i * 0.4488
        K.tube(
            (u + 0.15 * math.cos(a), d + 0.15 * math.sin(a), z + 0.05),
            (u + 0.15 * math.cos(a), d + 0.15 * math.sin(a), z + 0.41),
            0.004,
            "woodL",
            3,
        )
    K.lathe((u, d, z + 0.15), [(0, 0), (0.03, 0.03), (0.035, 0.06), (0.02, 0.1), (0, 0.115)], "g4", 7)


def dish(K, u, d, z, r=0.42):
    K.tube((u, d, z), (u, d, z + 0.55), 0.022, "steel", 6)
    o = K.tf
    K.tf = lambda x, y, q: o(u + x, d + y * 0.82 + q * 0.57, z + 0.7 - y * 0.57 + q * 0.82)
    K.lathe((0, 0, 0), [(0, 0), (r * 0.5, 0.03), (r * 0.85, 0.09), (r, 0.14), (r * 0.98, 0.15), (r * 0.8, 0.10), (0, 0.012)], "zincB", 16)
    K.tube((0, 0, 0), (0, 0, 0.36), 0.008, "steel", 4)
    K.tf = o


def bucket(K, u, d, m="g3", z=0.1):
    K.lathe((u, d, z), [(0.11, 0), (0.15, 0.26), (0.155, 0.27), (0.14, 0.265), (0.105, 0.02), (0, 0.02)], m, 12)


def moto(K, m="g1", z=0.0, part=None):
    """a parked bebek, nose toward +u, at the origin of the current frame; d is its side"""
    t = lambda r, a, b, mm, **k: K.tube(a, b, r, mm, 8, **k)
    W = lambda u: (K_wheel(K, u, z))
    for u in (-0.62, 0.62):
        W(u)
    t(0.03, (0.62, 0.05, 0.3 + z), (0.44, 0.06, 0.86 + z), "steel")
    t(0.03, (0.62, -0.05, 0.3 + z), (0.44, -0.06, 0.86 + z), "steel")
    t(0.045, (-0.62, 0.09, 0.3 + z), (-0.12, 0.08, 0.36 + z), "steel")
    t(0.03, (-0.58, -0.11, 0.34 + z), (-0.46, -0.13, 0.66 + z), "g2")
    t(0.09, (-0.2, 0, 0.40 + z), (0.14, 0, 0.42 + z), "steel")
    t(0.10, (0.02, 0, 0.38 + z), (0.20, 0, 0.5 + z), "black")
    t(0.035, (-0.15, 0.13, 0.26 + z), (-0.78, 0.15, 0.33 + z), "steel", r2=0.05)

    def shell(pr, mm, wd):  # side profile extruded with rounded edges
        for s in (-1, 1):
            K.patch(
                (
                    [[(p[0], s * wd * q, p[1] + z) for q in ((0, 0.55, 0.9, 1)[::1])] for p in pr]
                    if 0
                    else [
                        [
                            (p[0] + (pc[0] - p[0]) * f, s * wd * g, p[1] + (pc[1] - p[1]) * f + z)
                            for f, g in ((0, 0.62), (0.10, 0.92), (0.4, 1), (1, 1.02))
                        ][::s]
                        for p in pr + [pr[0]]
                        for pc in [(sum(a[0] for a in pr) / len(pr), sum(a[1] for a in pr) / len(pr))]
                    ]
                ),
                mm,
                vc=True,
                smooth=True,
                gloss=0.6,
            )
        K.patch([[(p[0], -wd * 0.62, p[1] + z), (p[0], wd * 0.62, p[1] + z)] for p in pr + [pr[0]]][::-1], mm, vc=True, gloss=0.6)

    shell([(-0.95, 0.72), (-0.6, 0.56), (-0.15, 0.52), (-0.02, 0.62), (-0.1, 0.72), (-0.6, 0.80), (-0.92, 0.82)], m, 0.12)
    shell([(0.10, 0.42), (0.30, 0.38), (0.50, 0.62), (0.52, 0.92), (0.40, 0.98), (0.30, 0.70), (0.08, 0.55)], m, 0.14)
    shell([(0.36, 0.96), (0.54, 0.92), (0.56, 1.06), (0.44, 1.13), (0.34, 1.08)], m, 0.12)
    shell([(-0.88, 0.80), (-0.1, 0.72), (0.02, 0.76), (-0.05, 0.82), (-0.5, 0.86), (-0.86, 0.90)], "black", 0.13)
    shell([(0.38, 0.66), (0.62, 0.67), (0.80, 0.56), (0.84, 0.50), (0.62, 0.60), (0.40, 0.60)], m, 0.06)
    shell([(-0.62, 0.68), (-0.86, 0.62), (-0.95, 0.40), (-0.99, 0.40), (-0.94, 0.70), (-0.7, 0.74)], "black", 0.06)
    t(0.014, (0.40, -0.32, 1.06 + z), (0.42, 0.32, 1.06 + z), "black")
    for s in (-1, 1):
        t(0.020, (0.40, s * 0.20, 1.06 + z), (0.36, s * 0.34, 1.04 + z), "black")
        t(0.006, (0.42, s * 0.18, 1.07 + z), (0.40, s * 0.25, 1.24 + z), "black")
        K.lathe((0.39, s * 0.27, 1.23 + z), [(0, -0.05), (0.045, -0.03), (0.045, 0.03), (0, 0.05)], "black", 7)
    K.lathe((0.565, 0, 0.99 + z), [(0, -0.06), (0.05, -0.04), (0.055, 0.04), (0, 0.06)], "glass", 8, em=0)
    t(0.03, (-0.97, -0.05, 0.78 + z), (-0.97, 0.05, 0.78 + z), "g1")
    K.lbox(-1.02, -1.0, -0.07, 0.07, 0.52 + z, 0.62 + z, "black", vc=True)


def K_wheel(K, u, z):
    o = K.tf
    K.tf = lambda x, y, q: o(u + x, q, y + 0.3 + z)
    K.flip = not K.flip
    g = []
    for i in range(19):
        a = i / 18 * 2 * math.pi
        g.append(
            [
                ((0.265 + 0.035 * math.cos(b)) * math.cos(a), (0.265 + 0.035 * math.cos(b)) * math.sin(a), 0.035 * math.sin(b))
                for b in [k / 6 * 2 * math.pi for k in range(7)]
            ]
        )
    K.patch(g[::-1], "black", vc=True, smooth=True)
    K.tf = o
    K.flip = not K.flip
    for i in range(9):
        a = i * 0.698
        K.tube((u, 0, 0.3 + z), (u + 0.24 * math.cos(a), 0, 0.3 + z + 0.24 * math.sin(a)), 0.006, "steel", 3)
    K.tube((u, -0.06, 0.3 + z), (u, 0.06, 0.3 + z), 0.05, "steel", 8, caps=True)


def eave(K, u0, u1, over, z, mat="white"):
    """lisplang: the scalloped board under the tiles"""
    n = int((u1 - u0) / 0.11)
    g = []
    for i in range(n * 2 + 1):
        u = u0 + (u1 - u0) * i / (n * 2)
        g.append([(u, over, z - 0.13 - (0.05 if i % 2 else 0)), (u, over, z + 0.04)])
    K.patch(g, mat, dens=0.8)


def house(
    K,
    w,
    h,
    wall,
    plan="dw",
    ridge=1.5,
    depth=5.0,
    over=0.72,
    lit=(1, 1, 1),
    canopy=None,
    two=None,
    plinth="keram",
    lamp=True,
    props=True,
    u0=0.0,
):
    """one row house from u0 to u0+w. plan letters: d door, w window, l louvres, s shutter, b blank"""
    o0 = K.tf
    K.tf = lambda u, d, z: o0(u + u0, d, z)
    n = max(1, len(plan))
    cw = w / n
    holes = []
    todo = []
    for i, c in enumerate(plan):
        u = i * cw
        es = lit[i % len(lit)] * R.uniform(0.7, 1.1)
        if c in "wl":
            ww = min(1.5, cw - 0.45)
            holes.append((u + (cw - ww) / 2, 1.02, ww, 1.2))
            todo.append((c, u + (cw - ww) / 2, ww, es))
        elif c == "d":
            holes += [(u + (cw - 0.86) / 2, 0.14, 0.86, 2.05)]
            todo.append((c, u + (cw - 0.86) / 2, 0.86, es))
        elif c == "s":
            holes.append((u + 0.15, 0.14, cw - 0.3, 2.3))
            todo.append((c, u + 0.15, cw - 0.3, es))
    K.wall(
        0,
        w,
        0.9 if plinth else 0,
        h,
        0,
        wall,
        [(a, max(0.9, b) if plinth else b, c, d - (max(0.9, b) - b) if plinth else d) for a, b, c, d in holes],
    )
    if plinth:
        K.wall(0, w, 0, 0.9, 0.015, plinth, [(a, b, c, 0.9 - b) for a, b, c, d in holes if b < 0.9])
        K.lbox(0, w, 0, 0.03, 0.9, 0.93, "white", "b")
    K.lbox(0, w, -depth, -0.2, 0, h, wall, "bfu", dens=0.55)
    K.quad((0, -0.2, 0), (0, 0, 0), (0, 0, h), (0, -0.2, h), wall)
    K.quad((w, 0, 0), (w, -0.2, 0), (w, -0.2, h), (w, 0, h), wall)
    K.lbox(-0.03, w + 0.03, -0.02, 0.08, 0, 0.16, "stone", "bu")
    k = ridge / (depth / 2)
    for u, f in ((0, 1), (w, 0)):
        a, b, c = (u, 0, h), (u, -depth, h), (u, -depth / 2, h + ridge)
        K.quad(*((b, a, c, c) if f else (a, b, c, c)), wall, dens=0.7)
    q = 0.32
    ze = h - over * k + 0.08
    K.tiles(-q, w + q, -depth / 2, h + ridge + 0.08, over, ze, dens=0.8)
    K.tiles(-q, w + q, -depth / 2, h + ridge + 0.08, -depth - 0.3, h - 0.3 * k + 0.08, dens=0.25)
    K.lbox(-q, w + q, -depth / 2 - 0.11, -depth / 2 + 0.11, h + ridge + 0.09, h + ridge + 0.21, "tile")
    eave(K, -q, w + q, over - 0.01, ze - 0.03)
    K.quad((-q, over - 0.03, ze - 0.10), (-q, 0.0, ze - 0.02), (w + q, 0.0, ze - 0.02), (w + q, over - 0.03, ze - 0.10), "white", dens=0.5)
    K.tube((-q, over + 0.07, ze - 0.04), (w + q, over + 0.07, ze - 0.09), 0.06, "zincB", 7)
    K.tube((w + q - 0.1, over + 0.06, ze - 0.1), (w - 0.06, 0.07, ze - 0.4), 0.035, "potW", 6)
    K.tube((w - 0.06, 0.07, ze - 0.4), (w - 0.06, 0.07, 0.1), 0.035, "potW", 6)
    for c, u, ww, es in todo:
        if c == "w":
            window(K, u, 1.02, ww, 1.2, es=es, cur=R.choice(["curtain", "curtainB", "curtainG", "curtainW"]))
        elif c == "l":
            window(K, u, 1.02, ww, 1.2, es=es, lou=True)
        elif c == "d":
            door(K, u, ww)
        else:
            K.shutter(u, u + ww, 0.14, 2.44, -0.10, R.choice(["zincB", "zincG", "steelB"]))
            K.lbox(u - 0.06, u + ww + 0.06, 0, 0.17, 2.44, 2.66, "steelB", "b")
        if c in "wdl" and h > 2.75:
            K.quad(
                (u + ww / 2 - 0.4, 0.004, 2.38),
                (u + ww / 2 + 0.4, 0.004, 2.38),
                (u + ww / 2 + 0.4, 0.004, 2.62),
                (u + ww / 2 - 0.4, 0.004, 2.62),
                "img:roster",
                em=1,
                es=0.10 * es,
                dens=1.4,
            )
    if canopy:
        z = h - 0.6
        K.corr(0.1, w - 0.1, 0.02, z, canopy, z - 0.32, "zinc")
        for u in (0.25, w - 0.25):
            K.tube((u, canopy - 0.12, 0.1), (u, canopy - 0.12, z - 0.3), 0.03, "steel", 6)
    if two:
        z = h
        K.tf = lambda u, d, zz: o0(u + u0, d - 1.0, zz + z)
        ww = w - 0.7
        K.wall(0.4, 0.4 + ww, 0, two, 0, wall, [(0.8, 0.1, 0.8, 2.0), (2.2, 0.85, 1.3, 1.15)])
        door(K, 0.8, 0.8, 2.0, 0.1)
        window(K, 2.2, 0.85, 1.3, 1.15, es=lit[0])
        K.lbox(0.4, 0.4 + ww, -depth + 1.2, -0.0, 0, two, wall, "bfu", dens=0.5)
        K.corr(0.2, w, -0.2, two + 0.12, 1.5, two - 0.2, "zinc")
        K.lbox(0.2, w, -0.3, 1.35, -0.02, 0.1, "conc")
        for i in range(int((w - 0.3) / 0.15)):
            K.tube((0.3 + i * 0.15, 1.28, 0.1), (0.3 + i * 0.15, 1.28, 0.95), 0.010, "iron", 3)
        K.tube((0.2, 1.28, 0.97), (w, 1.28, 0.97), 0.028, "iron", 6)
        laundry(K, 0.5, w - 0.4, 1.15, 1.75)
        K.tf = lambda u, d, z: o0(u + u0, d, z)
    if lamp:
        K.tube((w * 0.5, 0, h - 0.42), (w * 0.5, 0.24, h - 0.36), 0.012, "iron", 4)
        K.bulb((w * 0.5, 0.30, h - 0.5), "grid", 30)
        K.lathe((w * 0.5, 0.30, h - 0.47), [(0.11, 0), (0.05, 0.07), (0.02, 0.10)], "enamel", 10)
    if props:
        meter(K, 0.28, 1.5, R.uniform(-0.14, 0.14))
        for i in range(R.randint(2, 5)):
            K.pot(R.uniform(0.2, w - 0.2), R.uniform(0.4, 0.7), R.uniform(0.11, 0.18), R.uniform(0.18, 0.32), R.choice([0, 1, 2]))
        c = R.random()
        poster(
            K,
            R.choice(["wc", "les", "kontrak", "bulutangkis"]),
            R.uniform(0.45, 0.7),
            R.uniform(1.2, 1.6),
            0.26,
            0.34,
            0.008,
            R.uniform(-0.07, 0.07),
        )
        if c < 0.4:
            birdcage(K, R.uniform(0.6, w - 0.6), 0.42, h - 1.0)
        elif c < 0.7:
            laundry(K, 0.4, min(w - 0.3, 3.4), 0.62, h - 0.45)
        if R.random() < 0.5:
            dish(K, R.uniform(1, w - 1), -1.0, h + ridge * 0.55)
        if R.random() < 0.5:
            bucket(K, R.uniform(0.5, w - 0.5), 0.5, R.choice(["g1", "g3", "g5"]))
    K.tf = o0


def yard(K, u0, u1, kind):
    """the gap beside a house"""
    m = (u0 + u1) / 2
    K.lbox(u0, u1, -1.3, -1.18, 0, 1.7, "wallMoss", "bu")
    K.lbox(u0 - 0.03, u1 + 0.03, -1.34, -1.14, 1.7, 1.77, "conc", "b")
    if kind == "banana":
        K.banana((m, -2.1, 0), 2.3, 9)
        K.banana((m + 0.5, -0.5, 0.1), 1.0, 7)
    elif kind == "laundry":
        laundry(K, u0 + 0.1, u1 - 0.1, -0.4, 1.95)
        K.pot(m, 0.2, 0.18, 0.3, 1)
    elif kind == "toren":
        K.toren(m, -2.4, 0.9, R.choice(["orange", "blueT"]))
    elif kind == "tree":
        t = K.tf(m, -2.6, 0)
        o, f = K.tf, K.flip
        K.world()
        K.tree(t, 5.6, 2.1, 240)
        K.tf, K.flip = o, f


def pole(K, x, y, lamp, box=False):
    s = -1 if x > 0 else 1
    K.world()
    K.tube((x, y, 0), (x, y, 7.6), 0.13, "concP", 10, 0.085)
    for z, w in ((7.1, 0.75), (6.6, 0.55)):
        K.tube((x - w, y, z), (x + w, y, z), 0.04, "woodD", 5, caps=True)
    for q in (-0.65, -0.3, 0.3, 0.65):
        K.lathe((x + q, y, 7.14), [(0.035, 0), (0.05, 0.05), (0.03, 0.09), (0, 0.12)], "potW", 6)
    for i in range(3):
        a = R.uniform(0, 6)
    for i, (n, z) in enumerate((("wc", 1.5), ("kontrak", 1.95), ("wc", 2.3))):
        a = -1.57 + R.uniform(-0.7, 0.7)
        K.patch(
            [[(x + 0.133 * math.cos(a + t), y + 0.133 * math.sin(a + t), z + v) for v in (0, 0.24)] for t in (0, 0.55, 1.1, 1.65, 2.2)],
            "img:" + n,
            dens=2.4,
        )
    for i in range(7):
        K.tube(
            (x + R.uniform(-0.1, 0.1), y - 0.1, 6.55 - R.uniform(0, 0.4)),
            (x + R.uniform(-0.15, 0.15), y - 0.16, 5.5 - R.uniform(0, 0.8)),
            0.009,
            "black",
            3,
        )
    K.lathe((x, y - 0.16, 5.75), [(0.10, 0), (0.12, 0.05), (0.12, 0.12), (0.10, 0.16)], "black", 10)
    K.lathe((x + 0.05, y - 0.18, 5.5), [(0.14, 0), (0.16, 0.05), (0.16, 0.1), (0.13, 0.14)], "black", 10)
    if lamp:
        K.tube((x, y, 5.5), (x + s * 1.3, y, 5.98), 0.03, "steel", 6)
        K.lathe((x + s * 1.42, y, 5.9), [(0.0, 0.0), (0.13, 0.0), (0.17, 0.05), (0.12, 0.12), (0, 0.14)], "steel", 10)
        K.lathe((x + s * 1.42, y, 5.86), [(0, 0), (0.09, 0.015), (0.12, 0.04)], "bulb", 10, em=1, es=14)
    if box:
        K.box(x - 0.27, x + 0.27, y - 0.46, y - 0.12, 5.0, 5.9, "steel", "")

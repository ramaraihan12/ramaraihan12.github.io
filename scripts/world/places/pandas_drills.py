"""pandas-drills: evening lessons in a pendopo, the open hall of a Javanese house, under its tall two-step joglo roof.
A = the hanging lamps, the board and the sign (street power), B = the students' own laptops, which run on their batteries."""

import math
import numpy as np
from PIL import Image, ImageDraw
import antre, houses as H, lib, sdf, signs
from kit import R
from paths import WORK

lib.MAT.update(
    pdMaroon=("#7d161c", "#5e0f14", 4, 0.1, 0.1, 0.2, 0.35),
    pdGold=("#dba22f", "#b57f1c", 6, 0, 0, 0.1, 0.55),
    pdWood=("#6a3a1c", "#4c2711", 5, 0, 0.1, 0.4, 0.3),
    pdPanel=("#8a5128", "#6b3b1a", 5, 0, 0.1, 0.4, 0.3),
    pdTile=("#8f3d2a", "#5a2a20", 5, 0, 0.3, 0.4, 0.55),
    pdStone=("#a9a497", "#838073", 2.5, 0.4, 0.4, 0.6, 0.2),
    pdSlate=("#26282c", "#1b1d20", 5, 0, 0, 0, 0.4),
)
FL = 0.46


def pictures():
    S = lambda im, n: im.save(f"{WORK}/tex/{n}.png")
    rnd = signs.rnd
    # old cement tiles with a star in every fourth
    im = Image.new("RGB", (960, 480), (186, 150, 104))
    d = ImageDraw.Draw(im)
    for i in range(20):
        for j in range(10):
            x, y, k = i * 48, j * 48, rnd.uniform(0.88, 1.06)
            c = (196, 160, 112) if (i + j) % 2 else (134, 46, 36)
            d.rectangle((x + 1, y + 1, x + 46, y + 46), fill=tuple(int(v * k) for v in c))
            if (i + j) % 2:
                d.polygon([(x + 24, y + 8), (x + 40, y + 24), (x + 24, y + 40), (x + 8, y + 24)], fill=(120, 40, 32))
    S(im, "pd-floor")
    # a woven mat
    im = Image.new("RGB", (600, 260), (190, 152, 84))
    d = ImageDraw.Draw(im)
    for x in range(0, 600, 12):
        for y in range(0, 260, 12):
            k = 1.08 if (x // 12 + y // 12) % 2 else 0.86
            d.rectangle((x, y, x + 10, y + 10), fill=tuple(int(v * k) for v in (190, 152, 84)))
    for q in (16, 26):
        d.rectangle((q, q, 599 - q, 259 - q), outline=(140, 34, 36), width=5)
    S(im, "pd-mat")
    # a carved door with light behind the lattice
    im = Image.new("RGB", (300, 640), (84, 44, 20))
    d = ImageDraw.Draw(im)
    d.rectangle((14, 14, 286, 626), outline=(214, 160, 52), width=5)
    d.rectangle((34, 40, 266, 330), fill=(250, 190, 96))
    for i in range(-8, 14):
        d.line((34 + i * 29, 40, 34 + i * 29 + 290, 330), fill=(84, 44, 20), width=9)
        d.line((34 + i * 29 + 290, 40, 34 + i * 29, 330), fill=(84, 44, 20), width=9)
    d.rectangle((0, 40, 33, 330), fill=(84, 44, 20))
    d.rectangle((267, 40, 300, 330), fill=(84, 44, 20))
    d.rectangle((14, 14, 286, 626), outline=(214, 160, 52), width=5)
    d.rectangle((44, 370, 256, 596), outline=(214, 160, 52), width=4)
    d.polygon([(150, 392), (232, 483), (150, 574), (68, 483)], outline=(214, 160, 52), width=5)
    d.ellipse((120, 453, 180, 513), fill=(214, 160, 52))
    S(im, "pd-door")


def pupil(kind, shirt, trousers, veil=None):
    """sits on the mat with crossed legs, hands on a laptop"""
    z = 0.10
    f = antre.folds(0.004, 30)
    g, k = sdf.Body(), sdf.Body()
    g.ell((0, -0.01, 0.11), (0.19, 0.16, 0.11), trousers, 0.04, f)
    for x in (-1, 1):
        g.cap((x * 0.09, 0.02, 0.12), (x * 0.31, 0.24, 0.10), 0.085, 0.068, trousers, 0.03, f).cap((x * 0.31, 0.24, 0.09), (x * -0.02, 0.34, 0.07), 0.064, 0.05, trousers, 0.03, f)
        k.ell((x * -0.10, 0.36, 0.06), (0.09, 0.045, 0.038), sdf.SK, 0.01)
    s, a = antre.torso(z, False, "desk")
    m = sdf.join(
        g.mesh(0.017, 560),
        k.mesh(0.014, 120),
        s,
        a,
        *antre.head(kind, 0, z + 0.54, False),
        rig=sdf.rig((0.175, -0.004, z + 0.485), (0.232, 0.085, z + 0.27), (0.14, 0.40, z + 0.158), waist=(0, 0, z + 0.03), neck=(0, 0, z + 0.56), sit=True),
    )
    for old, new in (("#10d010", shirt), ("#d01010", veil or shirt)):
        m[2][np.abs(m[2] - sdf.hexc(old)).sum(1) < 0.02] = sdf.hexc(new)
    return m


def slope(K, a, b, c, d, rows, cols, mat="pdTile"):
    """a hipped side of the roof. a to b is the eave as you face it from outside, d to c the edge above it"""
    a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
    n = np.cross(b - a, d - a)
    n = n / np.linalg.norm(n)
    n = n if n[2] > 0 else -n
    pr = (0.0, 0.035, 0.045, 0.02)
    g = []
    for i in range(cols * 4 + 1):
        t = i / (cols * 4)
        lo, hi = a + (b - a) * t, d + (c - d) * t
        g.append([tuple(lo + (hi - lo) * ((r + e * 0.985) / rows) + n * (pr[i % 4] + (0.035 if not e else 0.0))) for r in range(rows) for e in (0, 1)])
    K.patch(g, mat, dens=0.45)


def build(K):
    pictures()
    g = K.lbox
    # ---------------- the raised floor
    K.quad((0.3, 0.72, FL), (8.1, 0.72, FL), (8.1, -2.7, FL), (0.3, -2.7, FL), "img:pd-floor", dens=1.1)
    g(0.22, 8.18, 0.66, 0.78, 0.1, FL + 0.004, "pdStone", "b", dens=0.9)
    g(0.22, 8.18, 0.60, 0.80, FL - 0.05, FL + 0.006, "pdStone", "b", dens=0.6)
    g(0.22, 0.3, -4.4, 0.66, 0.1, FL, "pdStone", "bu", dens=0.4)
    g(8.1, 8.18, -4.4, 0.66, 0.1, FL, "pdStone", "bu", dens=0.4)
    for i in range(2):
        g(3.1, 5.3, 0.78, 1.08 - i * 0.15, 0.1 + i * 0.12, 0.22 + i * 0.12, "pdStone", "bu", dens=0.9)
    # ---------------- the carved partition at the back, doors either side of the board
    BK = -2.7
    K.quad((0.3, BK, FL), (8.1, BK, FL), (8.1, BK, 3.5), (0.3, BK, 3.5), "pdPanel", dens=0.8, n=(4, 1))
    for u in (0.36, 1.46, 2.02, 6.40, 6.94, 8.0):
        g(u - 0.05, u + 0.05, BK, BK + 0.07, FL, 3.4, "pdMaroon", "bu", dens=0.6)
        g(u - 0.018, u + 0.018, BK + 0.07, BK + 0.078, FL, 3.4, "pdGold", "bu", vc=True)
    for z in (FL + 0.02, 3.22):
        g(0.3, 8.1, BK, BK + 0.09, z, z + 0.12, "pdMaroon", "b", dens=0.6)
        g(0.3, 8.1, BK + 0.09, BK + 0.098, z + 0.045, z + 0.075, "pdGold", "b", vc=True)
    for u in (0.47, 7.05):
        K.quad((u, BK + 0.02, FL + 0.14), (u + 0.88, BK + 0.02, FL + 0.14), (u + 0.88, BK + 0.02, FL + 2.06), (u, BK + 0.02, FL + 2.06), "img:pd-door", dens=1.4, em=4, es=0.7)
    # the board: painted at runtime
    b0, b1, z0, z1 = 2.14, 6.28, 1.46, 3.08
    g(b0 - 0.07, b1 + 0.07, BK + 0.07, BK + 0.13, z0 - 0.07, z1 + 0.07, "pdGold", "b", dens=0.6)
    K.META["board"] = [K.pt(u, BK + 0.142, z) for u, z in ((b0, z0), (b1, z0), (b1, z1), (b0, z1))]
    K.META["face"] = [b0, b1, z0, z1, BK + 0.142]
    g(b0, b1, BK + 0.13, BK + 0.22, z0 - 0.10, z0 - 0.07, "pdWood", "b", vc=True)
    for i, m in enumerate(("g4", "g2", "g1")):
        g(5.2 + i * 0.13, 5.28 + i * 0.13, BK + 0.16, BK + 0.18, z0 - 0.07, z0 - 0.05, m, "b", vc=True)
    # its own lamp, a long tube under a brass hood
    g(b0 + 0.5, b1 - 0.5, BK + 0.42, BK + 0.52, 3.32, 3.38, "pdGold", "", vc=True)
    K.tl((b0 + 0.55, BK + 0.47, 3.30), (b1 - 0.55, BK + 0.47, 3.30), "A")
    K.light("A", (4.2, BK + 0.62, 3.2), 46, kind="AREA", size=(0.2, 3.2))
    # ---------------- posts: the four that carry the roof, and the small ones along the edge
    for u, d, w in ((1.16, -0.95, 0.13), (7.24, -0.95, 0.13), (0.50, 0.50, 0.085), (7.90, 0.50, 0.085)):
        g(u - w * 1.7, u + w * 1.7, d - w * 1.7, d + w * 1.7, FL, FL + 0.20, "pdStone", "u", vc=True)
        g(u - w, u + w, d - w, d + w, FL + 0.20, 3.45, "pdMaroon", "tu", dens=0.9)
        for z in (FL + 0.36, FL + 0.44, 1.75, 1.83, 2.98, 3.06):
            g(u - w - 0.012, u + w + 0.012, d - w - 0.012, d + w + 0.012, z, z + 0.04, "pdGold", "btu", vc=True)
        # carved brackets at the top
        for s in (-1, 1):
            K.patch([[(u + s * (w + 0.02), d + o, 2.62), (u + s * (w + 0.10), d + o, 2.90), (u + s * (w + 0.34), d + o, 3.2)] if (o > 0) == (s > 0) else [(u + s * (w + 0.34), d + o, 3.2), (u + s * (w + 0.10), d + o, 2.90), (u + s * (w + 0.02), d + o, 2.62)] for o in (-0.03, 0.03)], "pdGold", vc=True)
            K.quad(*([(u + s * w, d + 0.03, 2.62), (u + s * (w + 0.12), d + 0.03, 2.90), (u + s * (w + 0.36), d + 0.03, 3.22), (u + s * w, d + 0.03, 3.22)][:: 1 if s > 0 else -1]), "pdGold", vc=True)
    g(0.36, 8.04, 0.42, 0.58, 3.16, 3.34, "pdMaroon", "", dens=0.6)
    g(0.36, 8.04, 0.58, 0.588, 3.23, 3.27, "pdGold", "b", vc=True)
    g(1.0, 7.4, -1.03, -0.87, 3.24, 3.45, "pdMaroon", "", dens=0.5)
    # ---------------- the joglo: a wide skirt and a steep crown
    e0, e1, f, bk, ez = -0.12, 8.52, 1.12, -4.9, 3.32
    r0, r1, rf, rb, rz = 1.95, 6.45, -0.75, -3.4, 4.35
    t0, t1, td, tz = 3.25, 5.15, -1.95, 7.35
    slope(K, (e0, f, ez), (e1, f, ez), (r1, rf, rz), (r0, rf, rz), 6, 21)
    slope(K, (e1, f, ez), (e1, bk, ez), (r1, rb, rz), (r1, rf, rz), 6, 9)
    slope(K, (e0, bk, ez), (e0, f, ez), (r0, rf, rz), (r0, rb, rz), 6, 9)
    slope(K, (r0, rf, rz + 0.05), (r1, rf, rz + 0.05), (t1, td, tz), (t0, td, tz), 10, 13)
    slope(K, (r1, rf, rz + 0.05), (r1, rb, rz + 0.05), (t1, td, tz), (t1, td - 0.02, tz), 8, 6)
    slope(K, (r0, rb, rz + 0.05), (r0, rf, rz + 0.05), (t0, td, tz), (t0, td - 0.02, tz), 8, 6)
    # ceiling
    K.quad((e0, bk, ez - 0.05), (e1, bk, ez - 0.05), (e1, f, ez - 0.05), (e0, f, ez - 0.05), "pdWood", dens=0.3)
    H.eave(K, e0, e1, f + 0.02, ez + 0.02, "pdGold")
    ends = [((e0, f, ez), (r0, rf, rz)), ((e1, f, ez), (r1, rf, rz)), ((r0, rf, rz), (t0, td, tz)), ((r1, rf, rz), (t1, td, tz)), ((t0, td, tz), (t1, td, tz)), ((r0, rf, rz + 0.04), (r1, rf, rz + 0.04))]
    for a, b in ends:
        K.tube((a[0], a[1], a[2] + 0.05), (b[0], b[1], b[2] + 0.05), 0.07, "pdTile", 6)
    for u in (t0, t1):
        K.lathe((u, td, tz + 0.05), [(0.10, 0), (0.12, 0.08), (0.05, 0.16), (0.09, 0.26), (0, 0.44)], "pdGold", 10)
    # ---------------- the sign stands on the eave
    s0, s1, y0, y1 = 1.95, 6.45, 3.46, 4.50
    g(s0 - 0.07, s1 + 0.07, 1.10, 1.21, y0 - 0.07, y1 + 0.07, "pdGold", "b", dens=0.7)
    K.META["sign"] = [K.pt(u, 1.225, z) for u, z in ((s0, y0), (s1, y0), (s1, y1), (s0, y1))]
    for u in (2.2, 4.2, 6.2):
        K.tube((u, 1.1, y1 - 0.2), (u, 0.1, 3.85), 0.02, "iron", 5)
        K.tube((u, 1.16, y1 + 0.05), (u, 1.72, y1 + 0.24), 0.014, "iron", 5)
        K.lathe((u, 1.74, y1 + 0.09), [(0.13, 0), (0.05, 0.10), (0.02, 0.14)], "pdGold", 12)
        K.lathe((u, 1.74, y1 + 0.07), [(0, -0.03), (0.05, 0), (0.05, 0.05)], "bulb", 8, em=4, es=7)
    K.light("A", (4.2, 1.95, 3.1), 30, r=0.5)
    # ---------------- three brass lamps under the beams
    for u in (1.15, 4.2, 7.25):
        d, z = -0.2, 2.86
        K.tube((u, d, 3.28), (u, d, z + 0.24), 0.008, "pdGold", 4)
        K.lathe((u, d, z), [(0.05, -0.12), (0.12, -0.08), (0.03, 0.0), (0.05, 0.02)], "pdGold", 12)
        K.lathe((u, d, z + 0.02), [(0.045, 0), (0.075, 0.06), (0.06, 0.13), (0.035, 0.18)], "bulb", 12, em=4, es=7)
        K.lathe((u, d, z + 0.20), [(0.19, 0), (0.08, 0.06), (0.02, 0.09)], "pdGold", 14)
        K.light("A", (u, d, z - 0.18), 40, r=0.16)
    # ---------------- mats, low desks, laptops, the people
    K.quad((1.95, 0.30, FL + 0.01), (6.5, 0.30, FL + 0.01), (6.5, -1.45, FL + 0.01), (1.95, -1.45, FL + 0.01), "img:pd-mat", dens=1.0)
    K.META["laptops"] = []
    who = (
        ("short", "#e8e4d8", "#7a2027", None, 2.62, 0.34),
        ("hijab", "#d8dfe4", "#27406b", "#efe9dc", 4.12, 0.10),
        ("short", "#3f8f72", "#33343a", None, 5.72, -0.34),
    )
    for i, (kind, sh, tr, veil, u, t) in enumerate(who):
        yaw = math.pi + t
        du, dd = -math.sin(yaw), math.cos(yaw)
        P = lambda x, y, z: (u + x * math.cos(yaw) - y * math.sin(yaw), -0.30 + x * math.sin(yaw) + y * math.cos(yaw), FL + z)
        K.mesh(pupil(kind, sh, tr, veil), (u, -0.30, FL + 0.01), yaw, 0.94, name=f"pupil{i + 1}")
        # desk
        old = K.tf
        K.tf = lambda x, y, z, o=old, P=P: o(*P(x, y, z))
        K.box(-0.46, 0.46, 0.26, 0.86, 0.185, 0.215, "pdWood", "", vc=True)
        for x in (-0.42, 0.42):
            for y in (0.31, 0.81):
                K.box(x - 0.025, x + 0.025, y - 0.025, y + 0.025, 0.0, 0.185, "pdWood", "tb", vc=True)
        K.box(-0.17, 0.17, 0.30, 0.52, 0.215, 0.232, "pdSlate", "b", vc=True)
        K.box(-0.17, 0.17, 0.53, 0.545, 0.225, 0.46, "pdSlate", "", vc=True)
        # a book and a pencil
        K.box(0.24, 0.40, 0.36, 0.58, 0.215, 0.235, ("g3", "g2", "g1")[i], "b", vc=True)
        K.tf = old
        K.META["laptops"].append(dict(lid=[K.pt(*P(x, 0.527, z)) for x, z in ((0.155, 0.245), (-0.155, 0.245), (-0.155, 0.445), (0.155, 0.445))], keys=[round(v, 3) for v in P(0.0, 0.40, 0.25)]))
        q = P(0.0, 0.42, 0.42)
        K.light("B", q, 3.2, r=0.08)
    K.mesh(antre.someone("bun", "#e6d3a2", "#4a2417", arms="ease"), (1.84, -2.08, FL), -0.3, 1.0, name="guru")
    # ---------------- the internet: a mast on the eave, a cable down to a box under it
    mu = 7.22
    K.tube((mu, 0.92, 3.36), (mu, 0.92, 5.0), 0.028, "steel", 6)
    for o in (-0.5, 0.5):
        K.tube((mu + o, 0.75, 3.42), (mu, 0.92, 4.3), 0.008, "iron", 4)
    g(mu - 0.13, mu + 0.13, 0.86, 1.02, 4.86, 5.06, "g4", "", vc=True)
    K.META["mast"] = [mu, 1.03, 4.92]
    g(mu - 0.17, mu + 0.17, 0.59, 0.70, 2.62, 2.86, "g4", "", vc=True)
    K.tube((mu, 0.60, 2.86), (mu, 0.56, 3.18), 0.012, "iron", 4)
    K.META["router"] = [mu, 0.705, 2.74]
    # sandals at the steps, pots, a drum of water to wash your feet
    for i, (u, d) in enumerate(((2.72, 1.0), (2.84, 0.98), (5.52, 0.98), (5.64, 1.02), (5.95, 0.96), (6.07, 0.98), (2.3, 0.97), (2.42, 1.0))):
        H.sandal(K, u, d, R.uniform(2.9, 3.4), 0.105, ["g3", "g3", "g1", "g1", "black", "black", "g5", "g5"][i])
    K.pot(0.75, 1.0, 0.18, 0.34, 1)
    K.pot(7.55, 0.98, 0.18, 0.32, 1)
    K.pot(1.2, 1.02, 0.13, 0.22, 2)
    # fifteen paper lanterns, one an exercise. The view lights them
    K.META["lanterns"] = []
    for i in range(15):
        u = 0.98 + i * (5.7 / 14)
        z = 2.98 - 0.05 * math.sin(i / 14 * math.pi * 3) ** 2
        K.tube((u, 0.62, 3.2), (u, 0.62, z + 0.07), 0.004, "black", 3)
        K.META["lanterns"].append([round(u, 3), 0.62, round(z, 3)])

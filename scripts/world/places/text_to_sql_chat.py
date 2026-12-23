"""text-to-sql-chat: a fruit stall whose crates stack up into the chart, and a store room with a steel shutter.
It stands on the right side of the road, so build() turns the frame round: v runs left to right as you look at it.
A = the bulbs under the eave (street power), B = the store room. Crates, fruit, papers and the shutter are the view's."""

import math
import houses as H, lib, signs
from kit import R
from places.shop_support_bot import folk, sack, turned
from places.webhook_inbox import parts, tex

lib.MAT.update(
    wallJambu=("#e8988f", "#cc7a74", 1.5, 0.7, 0.6, 0.5, 0.0),
    wallManggis=("#5e1730", "#451023", 1.6, 0.5, 0.5, 0.4, 0.0),
    jambu=("#f2a09c", "#ea9490", 1.2, 0, 0.1, 0.1, 0.1),
    kulit=("#2f7d3f", "#1f5c2d", 7, 0, 0.1, 0.1, 0.4),
    putih=("#f4ecd6", "#e3d9bd", 3, 0, 0.1, 0, 0.1),
    maroon=("#7a0f2c", "#5c0b21", 3, 0.2, 0.3, 0.2, 0.3),
    lantai=("#a59a8c", "#857a6c", 2.4, 0.5, 0.4, 0.5, 0.3),
)
CODES = ["JKT", "BDG", "SBY", "DPS", "SMG", "YOG", "MKS", "MDN", "MLG", "SLT"]
V0, STEP, BENCH = 0.62, 0.415, 0.38  # the first column, the distance to the next, the top of the bench
CRATE = 0.17  # one crate stands for Rp 370,000
MIL = CRATE * 1e6 / 370000
SC, STOP_, SHW, SHD = 3.80, 4.72, 2.92, 1.62  # the slice: middle, top, half its width, its depth


def rim(k=0.0, n=44):
    """the slice's edge, left to right, k metres inside the skin"""
    o = []
    for i in range(n + 1):
        a = math.pi * i / n
        o.append((SC - (SHW - k) * math.cos(a), STOP_ - (SHD - k) * abs(math.sin(a)) ** 0.9))
    return o


def melon(K, u, d, z, r):
    n = 12
    for i in range(n):
        a = [2 * math.pi * (i + j) / n for j in (0, 1)]
        g = [[(u + r * math.sin(p) * math.cos(t), d + r * math.sin(p) * math.sin(t), z + r * 0.92 * (1 - math.cos(p))) for p in [math.pi * q / 6 for q in range(6, -1, -1)]] for t in a]
        K.patch(g, "kulit", vc=True, smooth=True, col="#1d5a2b" if i % 2 else "#4f9a4a")


def bananas(K, u, d, z, n=9, col="#e6c02f"):
    K.tube((u, d, z), (u, d, z + 0.14), 0.014, "leafD", 5)
    for row in range(3):
        for i in range(n):
            a = 2 * math.pi * i / n + row * 0.3
            c, s = math.cos(a), math.sin(a)
            p = [(0.03, 0.0), (0.085, -0.02), (0.115, 0.035), (0.112, 0.10)]
            q = [(u + r * c, d + r * s, z - row * 0.10 + h) for r, h in p]
            for j in range(3):
                K.tube(q[j], q[j + 1], (0.012, 0.019, 0.017)[j], "banana", 5, (0.019, 0.017, 0.007)[j], col=col)


def build(K):
    o0, f0 = K.tf, K.flip
    K.tf = lambda v, d, z: o0(8.4 - v, d, z)
    K.flip = not f0
    try:
        stall(K)
    finally:
        K.tf, K.flip = o0, f0


def stall(K):
    for c in CODES:
        tex("kota" + c, 190, 100, (250, 240, 214), [(c, 52, 78, (122, 15, 44))], (122, 15, 44), 14)
    for i in range(1, 5):
        tex(f"juta{i}", 170, 90, (94, 23, 48), [(f"{i} jt", 46, 70, (255, 214, 190))], None, 8)
    tex("gudang", 620, 190, (250, 240, 214), [("SALES DATA", 64, 92, (122, 15, 44)), ("3,748 orders", 142, 66, (58, 12, 25))], (122, 15, 44), 30)
    tex("baca", 420, 190, (122, 15, 44), [("READ ONLY", 72, 74, (255, 236, 214)), ("HANYA BACA", 138, 54, (242, 160, 156))], (255, 236, 214), 30)
    tex("jeruk", 330, 250, (226, 178, 110), [("JERUK", 70, 70, (120, 30, 20)), ("MANIS", 140, 70, (120, 30, 20)), ("tanpa pestisida", 205, 34, (70, 40, 20))], None, 20)
    v0, v1, dv = 0.10, 8.30, 4.72  # the stall, and the wall between the chart and the store
    back, face_ = -0.62, -0.28
    # ---- floor and walls
    K.lbox(v0, v1, -2.4, 0.62, 0.0, 0.14, "lantai", "bu", dens=0.7)
    K.quad((v0, back, 0.14), (dv, back, 0.14), (dv, back, 2.92), (v0, back, 2.92), "wallManggis", dens=0.95)
    K.quad((v0, 0.55, 0.14), (v0, back, 0.14), (v0, back, 2.9), (v0, 0.55, 2.7), "wallManggis", dens=0.4)
    K.quad((v0, back, 0.14), (v0, 0.55, 0.14), (v0, 0.55, 2.7), (v0, back, 2.9), "wallJambu", dens=0.3)
    door = (4.86, 0.14, 1.24, 2.10)
    K.wall(dv, v1, 0.14, 2.95, face_, "wallJambu", [door], rev=0.12)
    K.quad((dv, back, 0.14), (dv, face_, 0.14), (dv, face_, 2.92), (dv, back, 2.92), "wallJambu", dens=0.6)
    for a, b in ((dv, door[0]), (door[0] + door[2], v1)):
        K.lbox(a, b, face_, face_ + 0.03, 0.14, 0.60, "maroon", "blr", dens=0.7)
        K.lbox(a, b, face_, face_ + 0.045, 0.60, 0.64, "putih", "blr", dens=0.6)
    # the chart's lines: a batten for every million rupiah
    for i in range(1, 5):
        z = BENCH + MIL * i
        K.lbox(v0 + 0.02, dv, back, back + 0.03, z - 0.011, z + 0.011, "putih", "blr", dens=0.6)
        K.quad((dv - 0.36, back + 0.034, z + 0.02), (dv - 0.05, back + 0.034, z + 0.02), (dv - 0.05, back + 0.034, z + 0.184), (dv - 0.36, back + 0.034, z + 0.184), f"img:juta{i}", dens=2.4)
    # the bench, a step for each city
    K.lbox(v0 + 0.02, dv - 0.02, back, -0.02, BENCH - 0.05, BENCH, "woodL", "b", dens=1.0)
    K.lbox(v0 + 0.06, dv - 0.06, back, -0.06, 0.14, BENCH - 0.05, "maroon", "bu", dens=0.6)
    for i, c in enumerate(CODES):
        v = V0 + i * STEP
        K.quad((v - 0.185, 0.005, 0.165), (v + 0.185, 0.005, 0.165), (v + 0.185, -0.018, 0.362), (v - 0.185, -0.018, 0.362), "img:kota" + c, dens=2.2)
    K.META["cols"] = [K.pt(V0 + i * STEP, -0.27, BENCH) for i in range(10)]
    # ---- the store room behind the shutter
    a, z, w, h = door
    r0, r1, rb = a - 0.15, a + w + 0.25, -2.35
    dk = face_ - 0.12
    K.quad((r0, rb, 0.14), (r1, rb, 0.14), (r1, rb, 2.5), (r0, rb, 2.5), "white", dens=0.6)
    K.quad((r0, dk, 0.14), (r0, rb, 0.14), (r0, rb, 2.5), (r0, dk, 2.5), "white", dens=0.5)
    K.quad((r1, rb, 0.14), (r1, dk, 0.14), (r1, dk, 2.5), (r1, rb, 2.5), "white", dens=0.5)
    K.quad((r0, rb, 2.5), (r1, rb, 2.5), (r1, dk, 2.5), (r0, dk, 2.5), "white", dens=0.3)
    for q in (0.62, 1.12, 1.62, 2.10):  # shelves full of ledgers and crates: nothing in here ever goes missing
        K.lbox(r0, r1, rb, rb + 0.42, q - 0.03, q, "steelB", "b", dens=0.6)
        x = r0 + 0.04
        while x < r1 - 0.12:
            c = R.choice(["#2f6fb0", "#e8e2d0", "#7a0f2c", "#e07a2a", "#2f8a63", "#f0c22e"])
            t = R.choice([0.07, 0.07, 0.09, 0.26])
            if x + t > r1 - 0.02:
                break
            hh = R.uniform(0.27, 0.36) if t < 0.2 else 0.24
            K.lbox(x, x + t - 0.008, rb + 0.06, rb + 0.36, q, q + hh, "g4", "blu", vc=True, col=c)
            K.lbox(x + t * 0.25, x + t * 0.75, rb + 0.36, rb + 0.363, q + hh * 0.45, q + hh * 0.75, "g4", "blrtu", vc=True, col="#f7f0dc")
            x += t
    K.tl((a + 0.10, -1.25, 2.42), (a + w - 0.10, -1.25, 2.42), "B", 0.015)
    K.light("B", (a + w / 2, -1.15, 2.36), 15, kind="AREA", size=(0.12, 1.0))
    # shutter box, guide rails, the two lamps and the boards
    K.lbox(a - 0.10, a + w + 0.10, face_, face_ + 0.26, z + h, z + h + 0.30, "steelB", "b", dens=0.8)
    for q in (a - 0.07, a + w):
        K.lbox(q, q + 0.07, face_, face_ + 0.09, z, z + h, "steelB", "b", dens=0.7)
    pile = []
    for d in (-1.62, -1.24, -0.86):  # where the crates stand when nobody has asked for them
        for q in range(5):
            for x in range(3):
                pile.append(K.pt(a + 0.22 + x * 0.40, d, 0.14 + q * CRATE))
    K.META["pile"] = pile
    K.META["shutter"] = dict(a=K.pt(a, face_ + 0.045, z), b=K.pt(a + w, face_ + 0.045, z + h))
    K.quad((a + 0.02, face_ + 0.265, z + h + 0.015), (a + w - 0.02, face_ + 0.265, z + h + 0.015), (a + w - 0.02, face_ + 0.265, z + h + 0.285), (a + 0.02, face_ + 0.265, z + h + 0.285), "img:gudang", dens=2.2)
    lx = a + w + 0.24
    K.lbox(lx - 0.09, lx + 0.09, face_, face_ + 0.07, 1.86, 2.24, "black", "b", vc=True)
    K.META["lens"] = [K.pt(lx, face_ + 0.075, 2.14), K.pt(lx, face_ + 0.075, 1.96)]
    K.quad((6.55, face_ + 0.012, 1.98), (7.25, face_ + 0.012, 1.98), (7.25, face_ + 0.012, 2.30), (6.55, face_ + 0.012, 2.30), "img:baca", dens=2.0)
    # ---- the clerk's desk, and the rail that takes a paper through the door
    K.lbox(6.36, 6.86, 0.02, 0.44, 0.98, 1.02, "woodL", "", dens=0.9)
    for x in (6.40, 6.80):
        for d in (0.06, 0.40):
            K.tube((x, d, 0.14), (x, d, 0.98), 0.018, "woodD", 5)
    K.lbox(6.38, 6.84, 0.04, 0.42, 0.86, 0.90, "woodL", "", vc=True)
    K.lbox(6.50, 6.71, 0.10, 0.40, 1.02, 1.032, "g4", "u", vc=True, col="#fbf4e0")
    K.lbox(6.49, 6.72, 0.09, 0.13, 1.03, 1.045, "maroon", "u", vc=True)
    K.META["pad"] = K.pt(6.60, 0.24, 1.04)
    path = [(6.30, 0.12), (5.90, 0.12), (5.72, 0.115), (5.58, 0.06), (5.50, -0.05), (5.485, -0.30), (5.48, -1.45)]
    path = [(x, d, 0.98) for x, d in path]
    for s in (-1, 1):
        q = []
        for i, p in enumerate(path):
            b, c = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            tx, ty = c[0] - b[0], c[1] - b[1]
            l = math.hypot(tx, ty)
            q.append((p[0] - ty / l * 0.055 * s, p[1] + tx / l * 0.055 * s, p[2]))
        [K.tube(i, j, 0.011, "steel", 5) for i, j in zip(q, q[1:])]
    for p in (path[0], path[2], path[4], path[6]):
        K.tube((p[0], p[1], 0.14), (p[0], p[1], 0.97), 0.014, "iron", 5)
        K.tube((p[0] - 0.05, p[1] + 0.02, 0.965), (p[0] + 0.05, p[1] - 0.02, 0.965), 0.010, "iron", 4)
    K.META["rail"] = [K.pt(*p) for p in path]
    K.META["floor"] = K.pt(5.66, 0.46, 0.15)
    # ---- posts, roof, bulbs
    for v in (v0 + 0.04, dv - 0.02, v1 - 0.04):
        K.tube((v, 0.55, 0.14), (v, 0.55, 2.74), 0.034, "putih", 7)
    K.lbox(v0 - 0.05, v1 + 0.05, 0.52, 0.58, 2.70, 2.78, "steel", "", dens=0.5)
    K.corr(v0 - 0.10, v1 + 0.10, -2.5, 3.32, 0.98, 2.84, "zincB", dens=0.5)
    K.lbox(v0 - 0.12, v1 + 0.12, 0.965, 0.995, 2.66, 2.93, "maroon", "", dens=0.8)
    K.lbox(v0 - 0.12, v1 + 0.12, 0.995, 1.004, 2.69, 2.72, "jambu", "b", dens=0.6)
    n = 11
    bulbs = [(v0 + 0.30 + i * (v1 - v0 - 0.6) / (n - 1), 0.80, 2.53 + 0.05 * abs(math.sin(i * 1.7))) for i in range(n)]
    prev = (v0, 0.80, 2.70)
    for i, (v, d, z_) in enumerate(bulbs):
        mid = ((prev[0] + v) / 2, d, min(prev[2], z_ + 0.13) - 0.015)
        K.tube(prev, mid, 0.006, "black", 3), K.tube(mid, (v, d, z_ + 0.13), 0.006, "black", 3)
        K.tube((v, d, z_ + 0.05), (v, d, z_ + 0.13), 0.018, "black", 5)
        K.lathe((v, d, z_), [(0, -0.05), (0.034, -0.035), (0.042, 0), (0.028, 0.035), (0.014, 0.06)], "bulb", 8, em=4, es=5)
        K.light("A", (v, d + 0.02, z_ - 0.08), 8.5, 0.05)
        prev = (v, d, z_ + 0.13)
    # ---- the sign: a slice of watermelon the width of the roof
    D = 1.02
    band = lambda k0, k1, mt, d: K.patch([[(p[0], d, p[1]), (q[0], d, min(q[1], STOP_))] for p, q in zip(rim(k0), rim(k1))], mt, dens=0.8)
    band(0, 0.13, "kulit", D)
    band(0.13, 0.20, "putih", D)
    K.patch([[(u, D, zz), (u, D, STOP_)] for u, zz in rim(0.20)], "jambu", dens=0.8)
    K.patch([[(u, D, zz), (u, D - 0.20, zz)] for u, zz in rim()][::-1], "kulit", dens=0.6)
    K.patch([[(u, D - 0.20, zz), (u, D - 0.20, STOP_)] for u, zz in rim()][::-1], "kulit", dens=0.2)
    K.lbox(SC - SHW, SC + SHW, D - 0.20, D, STOP_, STOP_ + 0.02, "jambu", "bu", dens=0.4)
    for u, zz, t in ((SC - 2.42, 4.22, 0.5), (SC + 2.42, 4.22, -0.5), (SC - 1.25, 3.44, 0.2), (SC + 1.25, 3.44, -0.2), (SC - 0.45, 3.34, 0.1), (SC + 0.45, 3.34, -0.1), (SC - 2.55, 4.52, 0.6), (SC + 2.55, 4.52, -0.6)):
        g = []
        for i in range(13):  # seeds
            q = 2 * math.pi * i / 12
            x, y = 0.045 * math.sin(q), 0.085 * math.cos(q)
            x *= 1 - 0.45 * (y / 0.085)
            g.append([(u + (x * k) * math.cos(t) - y * k * math.sin(t), D + e, zz + x * k * math.sin(t) + y * k * math.cos(t)) for k, e in ((1, 0.004), (0.7, 0.02), (0, 0.026))])
        K.patch(g[::-1], "black", vc=True, smooth=True, col="#2a0a12")
    s0, s1, z0, z1 = SC - 2.28, SC + 2.28, 3.72, 4.62
    K.sign("text-to-sql-chat", (s0, D + 0.012, z0), (s1, D + 0.012, z0), (s1, D + 0.012, z1), (s0, D + 0.012, z1), dens=0.95,
           title="text-to-sql-chat", line="ask in plain words, get the numbers", bg="#f2a09c", ink="#3a0c19")  # fmt: skip
    for x in (-2.0, 0, 2.0):
        K.tube((SC + x, D - 0.05, STOP_), (SC + x, D + 0.42, STOP_ + 0.17), 0.013, "iron", 5)
        K.lathe((SC + x, D + 0.44, STOP_ + 0.04), [(0.12, 0), (0.05, 0.09), (0.02, 0.13)], "kulit", 12)
        K.lathe((SC + x, D + 0.44, STOP_ + 0.02), [(0, 0), (0.04, 0.01), (0.05, 0.05)], "bulb", 8, em=4, es=3)
        K.light("A", (SC + x, D + 0.48, STOP_ - 0.03), 8, 0.05)
    for x in (-2.3, -0.8, 0.8, 2.3):
        K.tube((SC + x, D - 0.22, 4.4), (SC + x, -0.6, 3.05), 0.02, "steel", 5)
    # ---- fruit that isn't in the chart
    for i, (v, d, r) in enumerate(((0.02, 0.84, 0.17), (0.37, 0.88, 0.16), (0.71, 0.86, 0.17), (0.20, 0.86, 0.16), (0.54, 0.87, 0.155))):
        melon(K, v, d, 0.10 if i < 3 else 0.36, r)
    for v in (7.52, 8.0):
        bananas(K, v, 0.10, 2.20, 7, R.choice(["#e6c02f", "#cfae2a", "#9aa83e"]))
        K.tube((v, 0.10, 2.34), (v, 0.10, 2.78), 0.005, "woodL", 3)
    K.lbox(7.00, v1 - 0.03, face_, face_ + 0.34, 1.02, 1.05, "woodL", "b", dens=0.7)  # a shelf of pineapples
    for i in range(6):
        v = 7.12 + i * 0.205
        K.lathe((v, face_ + 0.18, 1.05), [(0.045, 0), (0.075, 0.05), (0.078, 0.13), (0.05, 0.20), (0, 0.215)], "orange", 9, col=R.choice(["#c98a2a", "#b87722", "#a88a2e"]))
        for q in range(6):
            K.leaf((v, face_ + 0.18, 1.24), q * 1.05 + i, 0.17, 1.15, 0.014, "leafD", 2, 0.6, sway=0)
    for i in range(3):  # crates of oranges on the floor by the customer
        a_ = 7.28 + (i % 2) * 0.46 + (0.23 if i == 2 else 0)
        z_ = 0.14 + (0.26 if i == 2 else 0)
        K.lbox(a_, a_ + 0.42, face_ + 0.06, face_ + 0.36, z_, z_ + 0.24, "woodL", "bu", vc=True)
        for q in range(8):
            K.lathe((a_ + 0.06 + (q % 4) * 0.10, face_ + 0.14 + (q // 4) * 0.13, z_ + 0.21), [(0, 0), (0.045, 0.02), (0.045, 0.055), (0, 0.08)], "g6", 7)
    H.poster(K, "jeruk", 7.36, 0.17, 0.27, 0.20, face_ + 0.362)
    H.bucket(K, 8.05, 0.78, "g1")
    # people
    K.mesh(folk("#3f6f9a", "#2b2a2e", "hair", "#8d8a86", sleeve="short", grey="#8d8a86", tuck=True, girth=1.08, legs=True,
                RA=((0.225, 0.07, 1.10), (0.10, 0.36, 1.09)), LA=((-0.235, 0.06, 1.10), (-0.17, 0.31, 1.06))), (6.20, 0.02, 0.14), -0.98, 0.98, gloss=0.7, name="juru")  # fmt: skip
    K.mesh(folk("#d9572f", "#4a2a3c", "bun", "#17120f", sleeve="long", skirt=True, lip="#94594c",
                RA=((0.215, -0.04, 1.11), (0.22, 0.12, 0.93)), LA=((-0.225, 0.06, 1.12), (-0.13, 0.30, 1.14))), (7.62, 0.50, 0.14), 1.30, 0.94, gloss=0.7, name="mbakyu")  # fmt: skip
    K.part("basket", _basket, (7.7, 0.62, 0.8))
    # nobody sees the back of the house. It takes up a dark corner of the atlas, which keeps the files small
    K.quad((v1, -2.6, 0), (v0, -2.6, 0), (v0, -2.6, 3.2), (v1, -2.6, 3.2), "black", dens=1.4)
    parts("text-to-sql-chat", PARTS)


def _basket(k):
    n = 14
    for (r0, z0), (r1, z1), c in (((0.13, -0.30), (0.165, -0.21), "#b9803f"), ((0.165, -0.21), (0.175, -0.12), "#d9572f"), ((0.175, -0.12), (0.18, -0.05), "#c99650")):
        k.patch([[(r0 * math.cos(2 * math.pi * i / n), r0 * 0.7 * math.sin(2 * math.pi * i / n), z0), (r1 * math.cos(2 * math.pi * i / n), r1 * 0.7 * math.sin(2 * math.pi * i / n), z1)] for i in range(n + 1)], "woodL", vc=True, smooth=True, col=c)
    k.lathe((0, 0, -0.10), [(0.16, 0), (0.08, 0.03), (0, 0.04)], "leaf", 10)
    P = [(0.17 * math.cos(a), 0, -0.06 + 0.11 * math.sin(a)) for a in [math.pi * i / 8 for i in range(9)]]
    [k.tube(p, q, 0.010, "woodL", 5) for p, q in zip(P, P[1:])]


FRUIT = [  # two tones, and how round
    ("#f08a1e", "#ffa62e", 1.0), ("#c81f33", "#e23a48", 0.85), ("#b9c23a", "#e8b53a", 1.2), ("#5a2140", "#743055", 0.95), ("#f2cf3a", "#ffe066", 1.05),
    ("#7a4a26", "#96602f", 0.95), ("#e7c43c", "#d6a92c", 1.25), ("#7d3a8c", "#93509f", 1.0), ("#7fb344", "#c9402e", 1.0), ("#d42a6c", "#ea4a86", 1.15),
]  # fmt: skip


def _crate(i):
    c = FRUIT[i][0]

    def f(k):
        w, d, h = 0.19, 0.15, CRATE - 0.008
        k.quad((w - 0.01, d - 0.022, 0.0), (-w + 0.01, d - 0.022, 0.0), (-w + 0.01, d - 0.022, h - 0.012), (w - 0.01, d - 0.022, h - 0.012), "g4", vc=True, col=c)
        k.quad((-w, -d, h - 0.012), (w, -d, h - 0.012), (w, d - 0.01, h - 0.012), (-w, d - 0.01, h - 0.012), "g4", vc=True, col=c)
        for z0, z1 in ((0.004, 0.050), (0.100, 0.146)):
            k.box(-w, w, d - 0.012, d, z0, z1, "woodL", "ewsb", vc=True, col=R.choice(["#a8804e", "#99723f", "#b48c58"]))
        for s in (-1, 1):
            k.box(min(s * w, s * (w - 0.028)), max(s * w, s * (w - 0.028)), d, d + 0.010, 0, h, "woodL", "sb", vc=True, col="#8f6a3a")
            x = s * w
            q = [(x, -d, 0), (x, d, 0), (x, d, h), (x, -d, h)]
            k.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]), "woodL", vc=True, col="#87622f")

    return f


def _heap(i):
    c1, c2, t = FRUIT[i]

    def f(k):
        r = 0.052
        for n, (x, y, z) in enumerate(((-0.125, 0.08, 0), (0, 0.09, 0.004), (0.125, 0.08, 0), (-0.125, -0.05, 0.004), (0, -0.04, 0), (0.125, -0.05, 0), (-0.062, 0.02, 0.062), (0.066, 0.025, 0.060))):
            k.lathe((x, y, z + r * t * 0.3), [(0, -r * t), (r * 0.80, -r * 0.55 * t), (r, 0.05 * r), (r * 0.72, r * 0.68 * t), (0, r * t)], "g4", 7, col=c2 if n % 3 == 1 else c1)

    return f


def _paper(col, ink, bar):
    def f(k):
        w, h = 0.105, 0.148
        k.box(-w, w, -0.0015, 0.0015, -h, h, "g4", vc=True, col=col)
        for s in (1, -1):
            q = lambda x0, x1, z0, z1, m: k.quad(*([(x1, s * 0.003, z0), (x0, s * 0.003, z0), (x0, s * 0.003, z1), (x1, s * 0.003, z1)] if s > 0 else [(x0, s * 0.003, z0), (x1, s * 0.003, z0), (x1, s * 0.003, z1), (x0, s * 0.003, z1)]), "g4", vc=True, col=m)
            if bar:
                q(-w + 0.02, w - 0.02, 0.0, 0.055, ink)
                q(-w + 0.02, w - 0.05, -0.05, -0.035, ink)
            else:
                for i, l in enumerate((0.15, 0.12, 0.165, 0.09, 0.14, 0.06)):
                    q(-w + 0.02, -w + 0.02 + l, h - 0.05 - i * 0.036, h - 0.037 - i * 0.036, ink if i % 2 else "#7a0f2c")

    return f


def _trolley(k):
    k.box(-0.075, 0.075, -0.05, 0.05, 0.022, 0.036, "maroon", vc=True, col="#7a0f2c")
    k.box(-0.06, 0.06, -0.012, 0.012, 0.036, 0.060, "steel", vc=True)
    for x in (-0.05, 0.05):
        k.tube((x, -0.062, 0.018), (x, 0.062, 0.018), 0.018, "black", 7, caps=True)


PARTS = {f"crate{i}": _crate(i) for i in range(10)} | {f"heap{i}": _heap(i) for i in range(10)} | dict(
    paper=_paper("#fbf4e0", "#4d5a72", False),
    bad=_paper("#e8301f", "#fff0dc", True),
    trolley=_trolley,
    pen=lambda k: k.tube((0, 0, -0.02), (0.02, -0.04, 0.10), 0.006, "blueT", 5, caps=True),
)

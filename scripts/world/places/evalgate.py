"""evalgate: the gate of a narrow lane, with a barrier, a guard's post beside it and fifty bulbs over the opening, one per question.
A = the lamps in the lane, at the post and on the sign (street power), B = the red alarm over the barrier."""

import math
from PIL import Image, ImageDraw
import antre, houses as H, lib, sdf, signs
from kit import R
from paths import WORK

lib.MAT.update(
    evStone=("#c9c5b6", "#a9a595", 1.5, 0.7, 0.6, 0.6, 0.15),
    evBand=("#93201a", "#6d1510", 4, 0.3, 0.3, 0.2, 0.3),
    evDark=("#1f1e1a", "#2b2924", 4, 0.1, 0.1, 0.1, 0.35),
    evBrick=("#8c4c36", "#6b3626", 6, 0.6, 0.5, 1.0, 0.2),
    evCream=("#d9c79a", "#bda878", 1.6, 0.8, 0.7, 0.5, 0.12),
    evGreen=("#5d8f7c", "#447061", 1.6, 0.8, 0.7, 0.5, 0.12),
    evWood=("#7b4a27", "#5d3518", 5, 0, 0.1, 0.4, 0.25),
    evPave=("#77746c", "#55524b", 2.2, 0.2, 0, 0.8, 0.85),
)
# the opening, the pillars, the crown
L0, L1, P0, P1 = 4.98, 7.72, 4.36, 8.32


def pictures():
    S = lambda im, n: im.save(f"{WORK}/tex/{n}.png")
    for n, t in (("ev-unit", "unit tests"), ("ev-ans", "answers"), ("ev-before", "before"), ("ev-after", "after")):
        im, d = signs.new(300, 84, (31, 30, 26))
        signs.txt(d, 300, t, 42, 58, (246, 242, 226))
        S(im, n)
    # a wall of old brick with the plaster gone in places
    im = Image.new("RGB", (900, 420), (120, 66, 46))
    d = ImageDraw.Draw(im)
    for r in range(21):
        for c in range(-1, 19):
            x = c * 50 + (25 if r % 2 else 0)
            k = signs.rnd.uniform(0.72, 1.12)
            d.rectangle((x + 2, r * 20 + 2, x + 47, r * 20 + 17), fill=(int(150 * k), int(84 * k), int(60 * k)))
    S(signs.wear(im, 90), "ev-brick")


def build(K):
    pictures()
    g = K.lbox
    BK = -8.6

    def wall(u, face, d0, d1, z0, z1, mat, **k):
        """a wall along the lane. face 1 looks to higher u"""
        q = [(u, d0, z0), (u, d1, z0), (u, d1, z1), (u, d0, z1)]
        K.quad(*(q if face < 0 else [q[1], q[0], q[3], q[2]]), mat, **k)

    # ---------------- the lane
    K.quad((L0 - 1.4, 0.0, 0.114), (L1, 0.0, 0.114), (L1, BK, 0.114), (L0 - 1.4, BK, 0.114), "evPave", dens=0.6, n=(2, 6))
    K.quad((L0, 1.1, 0.114), (L1, 1.1, 0.114), (L1, 0.0, 0.114), (L0, 0.0, 0.114), "evPave", dens=0.8)
    # right side: brick, then a green house with a lit window and a door
    wall(L1, -1, -2.6, 0.5, 0.1, 2.6, "img:ev-brick", dens=0.6)
    g(L1 - 0.03, L1 + 0.2, -2.6, 0.5, 2.6, 2.7, "conc", "b", dens=0.5)
    wall(L1 - 0.10, -1, BK, -2.6, 0.1, 3.5, "evGreen", dens=0.55, n=(3, 1))
    K.quad((L1 - 0.10, -2.6, 0.1), (L1 + 0.1, -2.6, 0.1), (L1 + 0.1, -2.6, 3.5), (L1 - 0.10, -2.6, 3.5), "evGreen", dens=0.5)
    x = L1 - 0.115
    wall(x, -1, -4.5, -3.5, 1.05, 2.25, "curtain", em=1, es=1.5, dens=0.8)
    for z in (1.0, 2.25):
        g(x - 0.05, x, -4.58, -3.42, z, z + 0.06, "frameW", "r", vc=True)
    for d in (-4.56, -4.03, -3.48):
        g(x - 0.05, x, d, d + 0.05, 1.0, 2.3, "frameW", "r", vc=True)
    wall(x, -1, -6.5, -5.6, 0.12, 2.15, "doorR", dens=0.7)
    K.light("grid", (x - 0.5, -4.0, 1.6), 14, 0.3)
    # left side: a cream house, and past it the lane turns off
    wall(L0, 1, -6.4, 0.4, 0.1, 3.2, "evCream", dens=0.55, n=(3, 1))
    y = L0 + 0.015
    wall(y, 1, -2.7, -1.85, 0.12, 2.15, "doorB", dens=0.7)
    wall(y, 1, -5.2, -4.2, 1.05, 2.2, "curtainG", em=1, es=1.2, dens=0.8)
    for z in (1.0, 2.2):
        g(y, y + 0.05, -5.28, -4.12, z, z + 0.06, "frameW", "l", vc=True)
    for d in (-5.26, -4.73, -4.17):
        g(y, y + 0.05, d, d + 0.05, 1.0, 2.25, "frameW", "l", vc=True)
    # the house at the end, with its lamp on
    K.quad((L0 - 1.4, BK, 0.1), (L1, BK, 0.1), (L1, BK, 3.6), (L0 - 1.4, BK, 3.6), "wallOchre", dens=0.5)
    K.quad((6.1, BK + 0.02, 0.1), (7.0, BK + 0.02, 0.1), (7.0, BK + 0.02, 2.1), (6.1, BK + 0.02, 2.1), "doorG", dens=0.6)
    K.quad((5.1, BK + 0.02, 1.0), (5.8, BK + 0.02, 1.0), (5.8, BK + 0.02, 1.9), (5.1, BK + 0.02, 1.9), "curtain", em=1, es=1.8, dens=0.6)
    K.tiles(L0 - 1.6, L1 + 0.3, BK - 1.6, 4.5, BK + 0.5, 3.4)
    # lane lamps on brackets
    for u, s, d in ((L1 - 0.12, -1, -2.9), (L0, 1, -5.7), (6.5, 0, BK + 0.1)):
        e = (u + s * 0.42, d + (0.4 if not s else 0), 2.75)
        K.tube((u, d, 2.55), (e[0], e[1], 2.86), 0.014, "iron", 5)
        K.lathe((e[0], e[1], 2.74), [(0.16, 0), (0.06, 0.08), (0.02, 0.13)], "evDark", 10)
        K.lathe((e[0], e[1], 2.72), [(0, -0.05), (0.05, -0.02), (0.05, 0.03)], "bulb", 8, em=4, es=8)
        K.light("A", (e[0], e[1], 2.62), 40, r=0.12)
    # things people leave in a lane
    for u, d, r, h, k in ((7.36, -0.35, 0.17, 0.3, 1), (7.34, -0.85, 0.14, 0.24, 2), (7.40, -1.3, 0.16, 0.28, 0), (5.22, -3.2, 0.15, 0.26, 1), (5.22, -3.6, 0.13, 0.22, 0)):
        K.pot(u, d, r, h, k)
    H.bucket(K, 7.38, -5.1, "g3")
    K.tube((L0, -3.5, 2.95), (L1 - 0.1, -3.7, 2.95), 0.006, "black", 3)
    for i, (m, w, h) in enumerate((("g1", 0.42, 0.55), ("g4", 0.5, 0.62), ("g3", 0.4, 0.5), ("g2", 0.46, 0.6))):
        u = 5.25 + i * 0.56
        for o in ((0, 1), (1, 0)):
            a, b = (u, u + w)[o[0]], (u, u + w)[o[1]]
            K.patch([[(a, -3.6, 2.94), (a, -3.6, 2.94 - h)], [(b, -3.6, 2.94), (b, -3.6, 2.94 - h)]][:: 1], m, vc=True, sway=0.25)
    # ---------------- the gate
    for a, b in ((P0, L0), (L1, P1)):
        g(a, b, 0.45, 1.05, 0.1, 3.05, "evStone", "u", dens=0.9)
        g(a - 0.06, b + 0.06, 0.40, 1.10, 0.1, 0.55, "evStone", "u", dens=0.7)
        g(a - 0.03, b + 0.03, 0.42, 1.08, 0.55, 0.63, "evBand", "b", dens=0.5)
        g(a - 0.05, b + 0.05, 0.42, 1.09, 2.86, 3.02, "evBand", "b", dens=0.5)
    z0, z1, z2 = 3.02, 4.12, 5.42
    g(P0 - 0.12, P1 + 0.12, 0.42, 1.14, z0, z2 + 0.12, "evStone", "", dens=0.9)
    # the crown: a low roof of tiles in two steps
    K.tiles(P0 - 0.35, P1 + 0.35, 0.78, z2 + 0.72, 1.62, z2 + 0.12, tw=0.24)
    K.tiles(P0 - 0.35, P1 + 0.35, 0.78, z2 + 0.72, -0.06, z2 + 0.12, tw=0.24)
    K.lbox(P0 - 0.4, P1 + 0.4, 0.70, 0.86, z2 + 0.68, z2 + 0.82, "evBand", "", dens=0.5)
    for u in (P0 - 0.36, P1 + 0.36):
        K.lathe((u, 0.78, z2 + 0.80), [(0.10, 0), (0.12, 0.10), (0.05, 0.20), (0.07, 0.28), (0, 0.46)], "evBand", 10)
    for u, s in ((P0 - 0.35, 1), (P1 + 0.35, -1)):
        q = [(u, -0.06, z2 + 0.1), (u, 1.62, z2 + 0.1), (u, 0.78, z2 + 0.7), (u, 0.78, z2 + 0.7)]
        K.quad(*(q if s < 0 else [q[1], q[0], q[3], q[2]]), "evWood", dens=0.5)
        K.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]), "evWood", dens=0.5)
    # the painted board and the fifty bulbs under it
    s0, s1 = P0 - 0.02, P1 + 0.02
    g(s0 - 0.05, s1 + 0.05, 1.14, 1.27, z1 - 0.02, z2 + 0.06, "evDark", "b", dens=0.5)
    K.META["sign"] = [K.pt(u, 1.285, z) for u, z in ((s0, z1 + 0.03), (s1, z1 + 0.03), (s1, z2), (s0, z2))]
    g(s0 - 0.05, s1 + 0.05, 1.14, 1.22, z0 + 0.0, z1 - 0.02, "evDark", "b", dens=0.6)
    K.META["bulbs"] = dict(u=4.60, z=z1 - 0.18, du=0.285, dz=0.185, d=1.25)
    for n, u in (("ev-before", 7.43), ("ev-after", 7.43)):
        z = z1 - 0.27 if n == "ev-before" else z1 - 0.76
        K.quad((u - 0.06, 1.224, z - 0.02), (u + 0.4, 1.224, z - 0.02), (u + 0.4, 1.224, z + 0.13), (u - 0.06, 1.224, z + 0.13), f"img:{n}", dens=1.6, em=4, es=0.5)
    K.META["count"] = dict(u=8.08, d=1.235, before=z1 - 0.21, after=z1 - 0.70)
    for u in (5.2, 7.4):
        K.tube((u, 1.2, z2 + 0.05), (u, 1.86, z2 + 0.24), 0.014, "iron", 5)
        K.lathe((u, 1.88, z2 + 0.08), [(0.13, 0), (0.05, 0.1), (0.02, 0.14)], "evDark", 12)
        K.lathe((u, 1.88, z2 + 0.06), [(0, -0.03), (0.05, 0), (0.05, 0.05)], "bulb", 8, em=4, es=7)
    # the signal on the left pillar: unit tests above, answers below
    a, b = P0 + 0.06, L0 - 0.06
    g(a, b, 1.05, 1.16, 1.30, 2.76, "evDark", "b", dens=0.7)
    K.META["signal"] = [[(a + b) / 2, 1.17, 2.44], [(a + b) / 2, 1.17, 1.78]]
    for n, z in (("ev-unit", 2.13), ("ev-ans", 1.46)):
        K.quad((a + 0.02, 1.163, z), (b - 0.02, 1.163, z), (b - 0.02, 1.163, z + 0.13), (a + 0.02, 1.163, z + 0.13), f"img:{n}", dens=2.0, em=4, es=0.4)
    for z in (2.44, 1.78):
        K.patch([[(q[0], 1.16 + e, z + q[1]) for e in (0, 0.13)] for q in [(((a + b) / 2) + 0.17 * math.cos(t), 0.17 * math.sin(t)) for t in [i / 8 * math.pi for i in range(9)]]][::-1], "evDark", vc=True, smooth=True)
        K.patch([[(q[0], 1.16 + e, z + q[1]) for e in (0, 0.13)] for q in [(((a + b) / 2) + 0.165 * math.cos(t), 0.165 * math.sin(t)) for t in [i / 8 * math.pi for i in range(9)]]], "evDark", vc=True, smooth=True)
    K.light("B", (6.35, 1.9, 2.7), 170, r=0.25)
    # ---------------- the barrier's stand; its arm moves, so the view draws it
    g(5.00, 5.30, 0.02, 0.36, 0.1, 0.96, "evBand", "u", vc=True)
    g(4.985, 5.33, -0.01, 0.39, 0.96, 1.02, "evDark", "", vc=True)
    K.META["pivot"] = [5.15, 0.44, 0.88]
    g(7.50, 7.62, 0.38, 0.50, 0.1, 0.78, "evDark", "u", vc=True)
    for d in (0.37, 0.50):
        g(7.50, 7.62, d, d + 0.015, 0.78, 0.95, "evDark", "u", vc=True)

    # ---------------- the guard's post
    h0, h1 = 0.28, 2.42
    g(h0 - 0.1, 3.72, -2.3, 0.62, 0.1, 0.2, "conc", "bu", dens=0.6)
    K.quad((h0, -0.02, 0.2), (h1, -0.02, 0.2), (h1, -0.02, 2.62), (h0, -0.02, 2.62), "evWood", dens=1.0, n=(2, 2))
    for i in range(11):
        u = h0 + (h1 - h0) * i / 10
        g(u - 0.015, u + 0.015, -0.02, 0.0, 0.2, 2.62, "evWood", "bu", vc=True)
    wall(h1, 1, -2.2, -0.02, 0.2, 2.62, "evWood", dens=0.8)
    K.quad((h1, -2.2, 0.2), (3.95, -2.2, 0.2), (3.95, -2.2, 2.62), (h1, -2.2, 2.62), "img:ev-brick", dens=0.6)
    wall(3.95, -1, -2.2, -0.3, 0.1, 2.62, "evCream", dens=0.5)
    K.quad((3.95, -0.3, 0.1), (L0 - 0.4, -0.3, 0.1), (L0 - 0.4, -0.3, 3.2), (3.95, -0.3, 3.2), "evCream", dens=0.5)
    g(0.02, 0.24, -4.5, -0.3, 0.1, 3.0, "evCream", "b", dens=0.35)
    # its roof: one long slope toward the street, tiles
    K.tiles(-0.05, 4.02, -2.3, 3.42, 1.02, 2.52, tw=0.24)
    H.eave(K, -0.05, 4.02, 1.03, 2.55, "evBand")
    for u in (0.14, 3.72):
        g(u - 0.05, u + 0.05, 0.50, 0.60, 0.1, 2.68, "evWood", "u", dens=0.8)
    g(0.0, 3.9, 0.50, 0.60, 2.60, 2.70, "evWood", "", dens=0.6)
    # the notice board: painted at runtime
    n0, n1, m0, m1 = 0.42, 2.30, 1.06, 2.26
    g(n0 - 0.05, n1 + 0.05, 0.0, 0.05, m0 - 0.05, m1 + 0.05, "evBand", "b", dens=0.8)
    K.META["board"] = [K.pt(u, 0.062, z) for u, z in ((n0, m0), (n1, m0), (n1, m1), (n0, m1))]
    K.tl((0.7, 0.42, 2.46), (2.0, 0.42, 2.46), "A")
    K.light("A", (1.35, 0.44, 2.38), 34, kind="AREA", size=(0.2, 1.3))
    # a bench under it, a flask and a glass of tea
    g(0.55, 2.1, 0.18, 0.50, 0.50, 0.55, "evWood", "", vc=True)
    for u in (0.68, 1.97):
        for d in (0.21, 0.45):
            g(u - 0.02, u + 0.02, d - 0.02, d + 0.02, 0.2, 0.5, "evWood", "tu", vc=True)
    K.lathe((0.80, 0.34, 0.55), [(0.05, 0), (0.055, 0.02), (0.055, 0.2), (0.04, 0.23), (0.04, 0.28), (0, 0.29)], "g1", 10)
    K.lathe((1.02, 0.36, 0.55), [(0.028, 0), (0.034, 0.09), (0.03, 0.09), (0.027, 0.02), (0, 0.02)], "glass", 8)
    # the lever, in a slotted box
    K.META["lever"] = [3.12, 0.42, 0.55]
    g(2.94, 3.30, 0.30, 0.54, 0.2, 0.56, "evDark", "u", vc=True)
    g(3.30, 4.50, 0.38, 0.46, 0.2, 0.28, "evDark", "u", vc=True)
    # the lamp over the man at the lever
    K.tube((3.12, 0.2, 2.95), (3.12, 0.2, 2.5), 0.008, "black", 4)
    K.lathe((3.12, 0.2, 2.42), [(0.18, 0), (0.07, 0.08), (0.02, 0.14)], "evBand", 12)
    K.lathe((3.12, 0.2, 2.40), [(0, -0.06), (0.045, -0.04), (0.05, 0), (0.02, 0.05)], "bulb", 8, em=4, es=9)
    K.light("A", (3.12, 0.2, 2.28), 34, r=0.14)
    K.mesh(antre.someone("grey", "#2f5a8c", "#23262c", arms="ease"), (3.12, -0.02, 0.2), 0.0, 1.0, name="guard")
    # a cat that lives here
    K.mesh(sdf.cat("#4a4540", "#cfc8ba", sit=True), (7.45, 1.2, 0.1), 0.5, 1.1, name="cat")

    # ---------------- two handcarts, one per pull request on its way
    def cart(K):
        g = K.box
        g(-0.40, 0.40, -0.42, 0.50, 0.46, 0.50, "evWood", "", vc=True)
        for a in ((-0.40, -0.37, -0.42, 0.50), (0.37, 0.40, -0.42, 0.50), (-0.37, 0.37, 0.47, 0.50), (-0.37, 0.37, -0.42, -0.39)):
            g(*a, 0.50, 0.74, "g3", "b", vc=True)
        for x in (-0.32, 0.32):
            K.tube((x, -0.40, 0.64), (x * 0.9, -0.98, 0.98), 0.018, "steel", 5)
        K.tube((-0.29, -0.98, 0.98), (0.29, -0.98, 0.98), 0.02, "black", 6, caps=True)
        for x in (-0.46, 0.46):
            n = 14
            for r, w in ((0.30, 0.026),):
                P = [(x, 0.05 + r * math.cos(i / n * 6.2832), 0.32 + r * math.sin(i / n * 6.2832)) for i in range(n + 1)]
                [K.tube(p, q, w, "black", 4) for p, q in zip(P, P[1:])]
            for i in range(4):
                t = i / 4 * math.pi
                K.tube((x, 0.05 - 0.29 * math.cos(t), 0.32 - 0.29 * math.sin(t)), (x, 0.05 + 0.29 * math.cos(t), 0.32 + 0.29 * math.sin(t)), 0.006, "steel", 3)
        K.tube((-0.46, 0.05, 0.32), (0.46, 0.05, 0.32), 0.02, "steel", 5)
        g(-0.31, 0.31, -0.30, 0.38, 0.52, 1.02, "woodL", "b", vc=True)
        g(-0.315, 0.315, 0.0, 0.08, 0.52, 1.025, "g4", "b", vc=True)

    for i in (0, 1):
        K.part(f"cart{i}", cart, (6.35, 2.2 + i * 1.7, 0.0), 0.0)
    K.META["people"] = antre.crowd({"stand": antre.standing(), **{k: [(m, 0) for m in antre.head(k)] for k in ("short", "bun")}})

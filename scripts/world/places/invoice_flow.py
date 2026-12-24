"""invoice-flow: the back office of a building-supply shop, under a barrel roof. Invoices hang from a wire and are pulled from left to right:
the reading lamp, the balance that weighs each line, the clerk with the stamp, the barrier, the way out.
A = the lamps over the wire (street power), B = the hurricane lantern the clerk lights when they go out."""

import math
import numpy as np
import houses as H, sdf, signs, lib
from kit import R

lib.MAT.update(
    ivTeal=("#0e6f75", "#0a5458", 1.6, 0.5, 0.5, 0.4, 0.2),
    ivRoom=("#2b7376", "#1d5a5e", 1.5, 0.35, 0.15, 0.4, 0.0),
    ivRib=("#d9dcd0", "#a9b0a4", 3, 0.1, 0.5, 0.2, 0.3),
    ivSack=("#b9b3a2", "#9c9584", 7, 0.1, 0, 0.5, 0.0),
    ivPipe=("#c9cdc8", "#aab0ab", 6, 0, 0.1, 0.0, 0.4),
    ivBamboo=("#c7a552", "#9c7c36", 9, 0, 0, 0.0, 0.3),
    ivShade=("#1f7f7c", "#176562", 5, 0, 0.1, 0.0, 0.6),
)
C = 4.10  # the middle of the arch
Rw, Zs, Rh = 3.32, 2.86, 2.10  # half the span, where it springs from, how high it rises
F = 0.12  # the front


def pictures():
    im, d = signs.new(420, 260, (170, 166, 152))
    d.rectangle((0, 70, 420, 176), fill=(16, 100, 106))
    signs.txt(d, 420, "SEMEN", 122, 92, (250, 240, 214))
    signs.txt(d, 420, "40 KG", 216, 44, (60, 58, 50))
    signs.save(im, "ivsemen")
    cols = [(196, 48, 40), (240, 196, 50), (40, 120, 180), (60, 150, 90), (240, 236, 224), (226, 120, 48)]
    im, d = signs.new(960, 160, (230, 228, 216))
    for i in range(6):
        d.rectangle((i * 160, 0, i * 160 + 159, 160), fill=cols[i])
        d.rectangle((i * 160, 96, i * 160 + 159, 128), fill=(245, 242, 230))
        signs.txt(d, 960, "CAT", 52, 58, (255, 255, 255) if i not in (1, 4) else (40, 40, 40), x=i * 160 + 26)
    signs.save(im, "ivcat")
    im, d = signs.new(640, 420, (246, 238, 214))
    d.rectangle((0, 0, 640, 104), fill=(14, 111, 117))
    signs.txt(d, 640, "BESI · PIPA · CAT", 52, 62, (255, 220, 90))
    signs.txt(d, 640, "PASIR · SEMEN", 176, 66, (30, 60, 62))
    signs.txt(d, 640, "PAKU · SENG", 262, 66, (30, 60, 62))
    signs.txt(d, 640, "ANTAR SAMPAI RUMAH", 356, 44, (180, 44, 34), 800)
    signs.save(signs.wear(im, 90), "ivdaftar")


def arch(a, k=1.0, dr=0.0):
    """a point on the arch; a runs from 0 at the right foot to pi at the left one"""
    return C - (Rw * k + dr) * math.cos(a), Zs + (Rh * k + dr) * math.sin(a)


def clerk():
    """behind his desk, glasses on, a stamp hand and a pen hand"""
    n = np.sin
    B = "#efe3c6"
    fd = lambda P: 0.004 * n(P[..., 0] * 44 + P[..., 2] * 20)
    sh = lambda P: sdf.hexc(B) * (1 + 0.12 * n(P[:, 0] * 44 + P[:, 2] * 16))[:, None]
    s, k, h, q = (sdf.Body() for _ in range(4))
    s.ell((0, 0, 0.98), (0.178, 0.130, 0.29), sh, 0.05, fd).cap((-0.140, 0, 1.215), (0.140, 0, 1.215), 0.068, 0.068, sh, 0.05, fd)
    tie = sdf.Body().ell((0, 0.095, 1.17), (0.038, 0.030, 0.016), "#0e6f75", 0.004).cap((0, 0.115, 1.15), (0, 0.128, 0.90), 0.014, 0.024, "#0e6f75", 0.004)
    s.over.append((tie, 0.005, 360))
    for x in (-1, 1):
        s.cap((x * 0.180, 0, 1.20), (x * 0.235, 0.06, 1.01), 0.058, 0.055, sh, 0.03, fd)
        k.cap((x * 0.235, 0.06, 1.01), (x * 0.150, 0.29, 0.935), 0.039, 0.027, sdf.SK, 0.02).ell((x * 0.140, 0.345, 0.925), (0.033, 0.050, 0.020), sdf.SK, 0.015)
        k.cap((x * 0.115, 0.33, 0.935), (x * 0.100, 0.368, 0.928), 0.011, 0.009, sdf.SK, 0.008)
    k.cap((0, -0.005, 1.21), (0, 0.012, 1.34), 0.050, 0.050, sdf.SK, 0.02)
    sdf.face(h, 0.03, 1.425, brow="#2a2320", lip="#8a5647")
    q.ell((0, -0.004, 1.462), (0.0815, 0.092, 0.078), "#211b18", 0.008)
    for x in (-1, 1):  # reading glasses
        for i in range(8):
            a, b = i * 0.7854, (i + 1) * 0.7854
            f = lambda t: (x * 0.033 + 0.026 * math.cos(t), 0.121 - 0.006 * abs(math.cos(t)), 1.424 + 0.020 * math.sin(t))
            q.cap(f(a), f(b), 0.0034, 0.0034, "#141210", 0.001)
        q.cap((x * 0.060, 0.112, 1.428), (x * 0.075, 0.02, 1.428), 0.0032, 0.0032, "#141210", 0.001)
    return sdf.join(
        s.mesh(0.0130, 1700),
        k.mesh(0.0072, 1700),
        h.mesh(0.0062, 2700),
        q.mesh(0.0050, 1700),
        rig=sdf.rig((0.180, 0, 1.20), (0.235, 0.06, 1.01), (0.140, 0.335, 0.925), waist=(0, 0, 0.84), sit=True),
    )


def shade(K, u, d, z, w=30, r=0.24):
    """a wide enamel lamp on its cord"""
    K.tube((u, d, z + 0.18), (u, d, 3.3), 0.007, "iron", 4)
    K.lathe((u, d, z), [(r, 0), (r * 0.86, 0.06), (r * 0.42, 0.13), (0.045, 0.16), (0.04, 0.22), (0, 0.22)], "ivShade", 20)
    K.lathe((u, d, z + 0.005), [(0.03, 0.12), (r * 0.40, 0.115), (r * 0.84, 0.05), (r * 0.99, 0)], "enamel", 20, em=4, es=0.22)
    K.lathe((u, d, z + 0.02), [(0, -0.02), (0.05, 0.0), (0.055, 0.04), (0.03, 0.09)], "bulb", 10, em=4, es=6)
    K.light("A", (u, d, z - 0.03), w, 0.07)


def build(K):
    pictures()
    Q = K.quad
    # ---- floor, back wall, sides
    K.lbox(C - Rw, C + Rw, -2.9, F + 0.42, 0.08, 0.15, "conc", "bu", dens=0.56)
    Q((C - Rw, -2.3, 0.15), (C + Rw, -2.3, 0.15), (C + Rw, -2.3, 2.95), (C - Rw, -2.3, 2.95), "ivRoom", dens=0.64)
    Q((C - Rw, F, 2.93), (C - Rw, -2.3, 2.93), (C + Rw, -2.3, 2.93), (C + Rw, F, 2.93), "ivRoom", dens=0.48)
    for u, s in ((C - Rw, 0), (C + Rw, 1)):
        for off, m in ((0.0, "ivTeal"), (0.10 if not s else -0.10, "ivRoom")):
            P = [(u + off, -2.9 if m == "ivTeal" else F, 0.1), (u + off, F if m == "ivTeal" else -2.9, 0.1)]
            if s:
                P = P[::-1]
            Q(P[0], P[1], (*P[1][:2], Zs), (*P[0][:2], Zs), m, dens=0.56)
        a, b = (u, u + 0.46) if not s else (u - 0.46, u)
        K.lbox(a, b, F - 0.12, F, 0.1, Zs, "ivTeal", "u", dens=0.8)
        K.lbox(a - 0.04, b + 0.04, F - 0.16, F + 0.05, 0.1, 0.42, "ivRib", "bu", dens=0.56)
    # ---- the barrel roof: a ribbed skin, a deep front rim, and the wall inside the arch
    n = 40
    g = [[(*(lambda p: (p[0], d))(arch(math.pi * i / n, 1, 0.10 + 0.030 * (i % 2))), arch(math.pi * i / n, 1, 0.10 + 0.030 * (i % 2))[1]) for d in (-3.2, F + 0.42)] for i in range(n + 1)]
    K.patch(g[::-1], "zinc", smooth=False, dens=0.48)
    K.patch([[(arch(math.pi * i / n)[0], d, arch(math.pi * i / n)[1]) for d in (F + 0.42, F)] for i in range(n + 1)][::-1], "ivRib", dens=0.56)
    K.patch([[(*arch(math.pi * i / n, 1, r)[:1], F + 0.42, arch(math.pi * i / n, 1, r)[1]) for r in (0.0, 0.17)] for i in range(n + 1)], "ivRib", dens=0.72)
    K.patch([[(arch(math.pi * i / n)[0], F, max(Zs, z)) for z in (Zs, arch(math.pi * i / n)[1])] for i in range(n + 1)], "ivTeal", dens=0.72)
    K.lbox(C - Rw - 0.12, C + Rw + 0.12, F - 0.10, F + 0.46, Zs - 0.10, Zs + 0.04, "ivRib", "b", dens=0.64)
    # rays of glass in the top of the arch, lit from the loft
    for i in range(7):
        a0, a1 = math.pi * (0.235 + i * 0.076), math.pi * (0.235 + (i + 1) * 0.076)
        p = [arch(a0, 0.79), arch(a1, 0.79), arch(a1, 0.95), arch(a0, 0.95)]
        K.quad(*[(x, F + 0.012, z) for x, z in p], "curtainW", em=4, es=0.75, dens=0.8)
        K.tube((p[0][0], F + 0.03, p[0][1]), (p[3][0], F + 0.03, p[3][1]), 0.018, "ivRib", 4)
        K.tube((p[0][0], F + 0.03, p[0][1]), (p[1][0], F + 0.03, p[1][1]), 0.018, "ivRib", 4)
    K.tube((p[1][0], F + 0.03, p[1][1]), (p[2][0], F + 0.03, p[2][1]), 0.018, "ivRib", 4)
    # ---- the sign, across the arch
    a, b, z0, z1 = C - 2.62, C + 2.62, 2.98, 4.14
    K.sign(
        "invoice-flow",
        (a, F + 0.50, z0),
        (b, F + 0.50, z0),
        (b, F + 0.44, z1),
        (a, F + 0.44, z1),
        dens=0.9,
        title="invoice-flow",
        line="checks the math before you approve",
        bg="#0a5d63",
        ink="#fff6dc",
        edge="#ffd23e",
    )
    K.lbox(a - 0.05, b + 0.05, F + 0.36, F + 0.43, z0 - 0.05, z1 + 0.05, "woodD", dens=0.5)
    for u in (C - 1.8, C, C + 1.8):
        K.tube((u, F + 0.40, z1 + 0.02), (u, F + 0.86, z1 + 0.22), 0.013, "iron", 5)
        K.lathe((u, F + 0.88, z1 + 0.08), [(0.12, 0), (0.05, 0.09), (0.02, 0.13)], "iron", 10)
        K.light("A", (u, F + 0.92, z1 + 0.05), 12, 0.05)
    # ---- the wire the invoices hang from, and its wheels
    zw, dw = 2.42, F - 0.34
    ends = (C + Rw - 0.30, C - Rw + 0.30)
    for u in ends:
        o, f = K.tf, K.flip
        ring(K, u, dw - 0.02, zw + 0.10, [(0.13, 0.02), (0.13, 0.045), (0.10, 0.03), (0.03, 0.03), (0.03, 0.05), (0, 0.05)], "g1", 16)
        ring(K, u, dw - 0.02, zw + 0.10, [(0, -0.05), (0.13, -0.045), (0.13, 0.02)], "g1", 16)
        K.tube((u, dw, zw + 0.10), (u, dw, Zs - 0.02), 0.018, "iron", 5)
    # ---- station 1, the reader: a brass arm with a big lens and its own little lamp
    ur = 6.10
    K.lbox(ur - 0.42, ur + 0.42, -0.62, -0.10, 0.92, 0.97, "woodL", dens=0.9)
    for u in (ur - 0.38, ur + 0.38):
        for d in (-0.58, -0.14):
            K.lbox(u - 0.025, u + 0.025, d - 0.025, d + 0.025, 0.15, 0.92, "woodD", vc=True)
    K.lathe((ur + 0.27, -0.40, 0.97), [(0.12, 0), (0.12, 0.03), (0.03, 0.05), (0, 0.05)], "brass", 14)
    K.tube((ur + 0.27, -0.40, 1.0), (ur + 0.36, -0.44, 1.62), 0.015, "brass", 6)
    K.tube((ur + 0.36, -0.44, 1.62), (ur + 0.30, -0.10, 1.98), 0.013, "brass", 6)
    for i, m in enumerate(("g4", "g2", "g3")):
        K.lbox(ur - 0.34, ur - 0.06, -0.52 + i * 0.01, -0.20, 0.97 + i * 0.035, 1.0 + i * 0.035, m, vc=True)
    # ---- station 2, the balance: post, foot, and the plate it swings in front of
    ub = 4.45
    K.lbox(ub - 0.80, ub + 0.80, -0.70, -0.08, 0.80, 0.86, "woodL", dens=0.9)
    K.lbox(ub - 0.74, ub + 0.74, -0.66, -0.14, 0.15, 0.80, "ivTeal", "bu", dens=0.8)
    for i in range(3):
        K.lbox(ub - 0.70 + i * 0.48, ub - 0.26 + i * 0.48, -0.14, -0.125, 0.22, 0.74, "ivRib", "b", dens=0.6)
        K.lathe((ub - 0.48 + i * 0.48, -0.11, 0.55), [(0, -0.025), (0.022, -0.01), (0.022, 0.01), (0, 0.025)], "brass", 8)
    K.lathe((ub, -0.40, 0.86), [(0.20, 0), (0.20, 0.03), (0.11, 0.05), (0.05, 0.10), (0.035, 0.20), (0.030, 0.88), (0.05, 0.92), (0, 0.98)], "brass", 16)
    # ---- station 3, the clerk's desk
    ud = 2.45
    K.lbox(ud - 0.78, ud + 0.78, -0.86, -0.16, 0.88, 0.94, "woodL", dens=1.0)
    K.lbox(ud - 0.72, ud + 0.72, -0.20, -0.17, 0.30, 0.88, "woodD", "b", dens=0.8)
    for u in (ud - 0.72, ud + 0.66):
        K.lbox(u, u + 0.06, -0.82, -0.18, 0.15, 0.88, "woodD", "u", dens=0.5)
    K.mesh(clerk(), (ud + 0.10, -1.08, -0.02), 0.0, 1.08, name="clerk")
    K.lbox(ud + 0.36, ud + 0.62, -0.72, -0.48, 0.94, 0.965, "black", vc=True)  # the ink pad
    K.lbox(ud + 0.38, ud + 0.60, -0.70, -0.50, 0.965, 0.972, "g5", "u", vc=True)
    for i in range(4):
        K.lbox(ud - 0.75, ud - 0.56, -0.70 + i * 0.008, -0.40, 0.94 + i * 0.022, 0.958 + i * 0.022, ["g3", "g4", "cloth4", "g4"][i], vc=True)
    K.lathe((ud - 0.30, -0.30, 0.94), [(0.045, 0), (0.05, 0.10), (0.044, 0.10), (0.04, 0.02), (0, 0.02)], "enamel", 10)
    for i in range(3):
        K.tube((ud - 0.30, -0.30, 0.97), (ud - 0.33 + i * 0.035, -0.31 + i * 0.01, 1.13), 0.006, ["g1", "g3", "black"][i], 4)

    # the small stamp is his own: he picks it up. The slips he stamps lie in front of him
    K.part("stamp", lambda k: k.lathe((0, 0, 0), [(0.04, 0), (0.04, 0.02), (0.015, 0.03), (0.014, 0.07), (0.025, 0.09), (0, 0.11)], "woodL", 12, gloss=0.7), at=(ud + 0.48, -0.60, 0.974))
    for i in range(3):
        K.lbox(ud + 0.02 + i * 0.006, ud + 0.24 + i * 0.006, -0.66, -0.46, 0.94 + i * 0.006, 0.945 + i * 0.006, "cloth4", "u", vc=True)

    def press(k):
        """the big stamp: it hangs from the beam on an arm and swings down onto the sheet"""
        k.tube((0, 0, 0), (0, 0, -0.60), 0.017, "steelY", 6)
        k.tube((-0.09, 0, 0), (0.09, 0, 0), 0.026, "iron", 8, caps=True)
        for prof, m in (
            ([(0, -0.13), (0.045, -0.12), (0.055, -0.08), (0.032, -0.03), (0.030, 0.14)], "woodL"),
            ([(0.030, 0.14), (0.15, 0.17), (0.165, 0.20), (0.165, 0.29)], "g6"),
            ([(0.155, 0.29), (0.155, 0.325), (0, 0.325)], "g5"),
        ):
            k.patch([[(r * math.cos(t), -y, r * math.sin(t) - 0.60) for r, y in prof] for t in [i / 20 * 2 * math.pi for i in range(21)]], m, vc=True, smooth=True, gloss=0.7)

    K.part("press", press, at=(ud, F + 0.02, 2.74))
    # a hurricane lantern by his elbow
    lx, ly = ud - 0.45, -0.57
    K.lathe((lx, ly, 0.94), [(0.075, 0), (0.08, 0.05), (0.05, 0.075), (0.035, 0.09)], "g1", 12)
    K.lathe((lx, ly, 1.03), [(0.035, 0), (0.062, 0.05), (0.055, 0.11), (0.035, 0.14)], "glass", 12, em=5, es=2.2)
    K.lathe((lx, ly, 1.17), [(0.045, 0), (0.05, 0.02), (0.03, 0.06), (0, 0.065)], "g1", 12)
    K.tube((lx - 0.075, ly, 0.99), (lx - 0.075, ly, 1.21), 0.006, "steel", 4)
    K.tube((lx + 0.075, ly, 0.99), (lx + 0.075, ly, 1.21), 0.006, "steel", 4)
    K.light("B", (lx - 0.10, ly + 0.18, 1.44), 24, 0.05)  # beside the glass, not inside it, or its own chimney shades the room
    # ---- station 4, the way out: a post for the barrier, and a brass letter slot in the pier
    ug = 1.52
    K.lbox(ug - 0.05, ug + 0.05, dw - 0.32, dw - 0.22, 0.15, Zs - 0.1, "steelY", vc=True)
    K.lbox(C - Rw + 0.06, C - Rw + 0.40, F, F + 0.035, 1.66, 1.98, "brass", "b", vc=True)
    K.lbox(C - Rw + 0.10, C - Rw + 0.36, F + 0.035, F + 0.04, 1.80, 1.86, "black", "b", vc=True)
    # ---- the shop behind: paint, pipes, rope, buckets
    for sh in range(3):
        z = 1.05 + sh * 0.52
        K.lbox(1.0, 7.1, -2.28, -1.92, z - 0.04, z, "woodD", "b", dens=0.7)
        u = 1.12
        while u < 6.9:
            c = R.random()
            if c < 0.55:
                m = R.randint(3, 6)
                for q in range(m):
                    can(K, u + 0.10 + q * 0.21, -2.08, z, R.randint(0, 5))
                    if R.random() < 0.5 and sh != 1:
                        can(K, u + 0.10 + q * 0.21, -2.08, z + 0.19, R.randint(0, 5))
                u += m * 0.21 + 0.12
            elif c < 0.8:
                w = R.uniform(0.3, 0.45)
                K.lbox(u, u + w, -2.26, -1.98, z, z + R.uniform(0.16, 0.3), R.choice(["woodL", "g4", "cloth3", "krupuk"]), "bu", dens=0.5)
                u += w + 0.08
            else:
                for q in range(3):
                    torus(K, u + 0.16, -2.06, z + 0.045 + q * 0.07, 0.115, 0.036, R.choice(["g2", "g6", "g5", "cloth2"]))
                u += 0.42
    for i, (u, m) in enumerate(((5.3, "g1"), (5.62, "g3"), (3.48, "g6"), (3.2, "g5"))):  # buckets hung from the beam
        z = 2.30 - 0.05 * (i % 2)
        K.lathe((u, -1.35, z), [(0.09, 0), (0.13, 0.22), (0.135, 0.23), (0.12, 0.225), (0.085, 0.02), (0, 0.02)], m, 12)
        K.tube((u - 0.13, -1.35, z + 0.22), (u, -1.35, z + 0.38), 0.005, "steel", 3)
        K.tube((u + 0.13, -1.35, z + 0.22), (u, -1.35, z + 0.38), 0.005, "steel", 3)
        K.tube((u, -1.35, z + 0.38), (u, -1.35, 2.95), 0.004, "iron", 3)
    # ---- lamps
    for u, d in ((ur + 0.1, -0.02), (3.42, -0.02), (ud - 0.35, -1.05)):
        shade(K, u, d, 2.56, 38)
    K.light("A", (C + 0.9, -1.35, 2.75), 26, 0.4)
    K.light("A", (C, F + 0.95, 2.75), 10, kind="AREA", size=(0.2, 4.2))
    # ---- outside: cement on a pallet, bamboo and pipes, a wheelbarrow
    for j in range(5):
        for i in range(2 if j < 4 else 1):
            sack(K, 7.72 + i * 0.44 - 0.22 + (0.22 if j == 4 else 0) + R.uniform(-0.02, 0.02), 0.34 + 0.03 * (j % 2), 0.19 + j * 0.135)
    for i in range(3):
        K.lbox(7.30, 8.26, 0.02 + i * 0.26, 0.10 + i * 0.26, 0.10, 0.18, "woodL", vc=True)
    for i in range(9):
        u = 0.10 + (i % 5) * 0.085 + R.uniform(-0.01, 0.01)
        m = "ivBamboo" if i < 5 else "ivPipe"
        r = 0.036 if i < 5 else 0.028
        K.tube((u, 0.62 - 0.10 * (i // 5), 0.1), (u + 0.05, -0.02, 3.0 + R.uniform(0, 0.55)), r, m, 7)
    barrow(K, 6.55, 0.72)
    H.poster(K, "ivdaftar", C + Rw - 0.44, 1.18, 0.42, 0.30, F + 0.008, 0.02)
    K.pot(0.62, 0.62, 0.14, 0.26, 1)
    H.sandal(K, 5.6, 0.80, 0.4, 0.1, "g5")
    H.sandal(K, 5.74, 0.84, 0.3, 0.1, "g5")
    H.yard(K, C + Rw + 0.12, 8.4, "tree")
    K.META.update(
        wire=[K.pt(ends[0], dw, zw), K.pt(ends[1], dw, zw)],
        reader=K.pt(ur, dw, zw),
        lens=K.pt(ur + 0.30, dw + 0.12, 1.98),
        beam=K.pt(ub, -0.40, 1.80),
        checker=K.pt(ub, dw, zw),
        desk=K.pt(ud, dw, zw),
        gate=K.pt(ug, dw - 0.20, 2.02),
        slot=K.pt(C - Rw + 0.23, F + 0.05, 1.83),
        sheet=[K.pt(ud + x, dw + 0.004, z) for x, z in ((0.33, 1.62), (-0.33, 1.62), (-0.33, 2.36), (0.33, 2.36))],
        hinge=K.pt(ud, F + 0.02, 2.74),
        cord=K.pt(ud - 0.41, -0.66, 1.60),
        stamp=K.pt(ud + 0.48, -0.60, 0.974),
        slips=K.pt(ud + 0.14, -0.56, 0.958),
        flame=K.pt(lx, ly, 1.10),
        ears=[K.pt(ub - 0.55, -0.40, 0.86), K.pt(ub + 0.55, -0.40, 0.86)],
    )


def can(K, u, d, z, i):
    m = ["g1", "g2", "g3", "g5", "g4", "g6"][i]
    K.lathe((u, d, z), [(0.09, 0), (0.09, 0.05)], m, 8)
    K.lathe((u, d, z + 0.05), [(0.0905, 0), (0.0905, 0.07)], "enamel", 8)
    K.lathe((u, d, z + 0.12), [(0.09, 0), (0.09, 0.055), (0.094, 0.06), (0.08, 0.063), (0, 0.06)], m, 8)


def torus(K, u, d, z, r0, r, m, seg=14):
    g = [
        [((r0 + r * math.cos(b)) * math.cos(a) + u, (r0 + r * math.cos(b)) * math.sin(a) + d, z + r * math.sin(b)) for b in [k / 6 * 2 * math.pi for k in range(7)]]
        for a in [i / seg * 2 * math.pi for i in range(seg + 1)]
    ]
    K.patch(g[::-1], m, vc=True, smooth=True)


def ring(K, u, d, z, prof, mat, seg=18):
    """a round fitting on an upright face: prof is (radius, how far out)"""
    g = [[(u + r * math.cos(a), d + o, z + r * math.sin(a)) for r, o in prof] for a in [i / seg * 2 * math.pi for i in range(seg + 1)]]
    K.patch(g, mat, vc=True, smooth=True)


def sack(K, u, d, z):
    """a paper sack of cement, plump, lying down with its print to the street"""
    w, l, h = 0.215, 0.26, 0.075
    g = []
    for i in range(9):
        a = -1 + i / 4
        row = []
        for j in range(13):
            t = j / 12 * 2 * math.pi
            p = lambda v, e: math.copysign(abs(v) ** e, v)
            k = (1 - abs(a) ** 5 * 0.45)
            row.append((u + a * w, d + p(math.cos(t), 0.55) * l * k, z + p(math.sin(t), 0.7) * h * k))
        g.append(row)
    K.patch(g, "ivSack", vc=True, smooth=True)
    K.quad((u - 0.15, d + l + 0.004, z - 0.045), (u + 0.15, d + l + 0.004, z - 0.045), (u + 0.15, d + l + 0.004, z + 0.045), (u - 0.15, d + l + 0.004, z + 0.045), "img:ivsemen", dens=1.4)


def barrow(K, u, d):
    """an arco: one wheel, a tipped tray, two handles"""
    K.patch(
        [[(u + x * (0.42 if z else 0.26) + 0.05, d + y * (0.27 if z else 0.17), 0.36 + z * 0.24 + x * 0.02) for z in (0, 1)] for x, y in ((-1, -1), (-1, 1), (1, 1), (1, -1), (-1, -1))],
        "g3",
        vc=True,
    )
    K.patch(
        [[(u + x * (0.41 if z else 0.25) + 0.05, d + y * (0.26 if z else 0.16), 0.37 + z * 0.23 + x * 0.02) for z in (0, 1)] for x, y in ((-1, -1), (-1, 1), (1, 1), (1, -1), (-1, -1))][::-1],
        "g3",
        vc=True,
    )
    K.lbox(u - 0.21, u + 0.31, d - 0.17, d + 0.17, 0.355, 0.37, "g3", vc=True)
    o, f = K.tf, K.flip
    K.tf = lambda x, y, z: o(u - 0.50 + x * 0.62, d + y * 0.62, 0.1 + z * 0.62)
    H.K_wheel(K, 0, 0)
    K.tf, K.flip = o, f
    for q in (-1, 1):
        K.tube((u - 0.50, d + q * 0.05, 0.29), (u + 0.20, d + q * 0.17, 0.34), 0.015, "steel", 5)
        K.tube((u + 0.20, d + q * 0.17, 0.34), (u + 0.80, d + q * 0.24, 0.52), 0.015, "steel", 5)
        K.tube((u + 0.24, d + q * 0.18, 0.35), (u + 0.30, d + q * 0.20, 0.1), 0.013, "steel", 5)

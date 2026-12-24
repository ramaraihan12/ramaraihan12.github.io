"""pg-backup: a gas depot. The big cylinder outside is the database. Small ones roll out of it along the belt, get pressed
and padlocked, and go into the safe. A = the depot's tubes, B = the two battery lamps on the safe."""

import math
import houses as H, lib, signs
from kit import R
from sdf import Body, SK, face, join, rig

lib.MAT.update(
    pgLime=("#a3c63a", "#83a62c", 2.4, 0.3, 0.45, 0.15, 0.55),
    pgDeep=("#1d5a3c", "#12402a", 3, 0.5, 0.5, 0.3, 0.35),
    pgFibre=("#b9dc4a", "#8fb531", 5, 0, 0.5, 0.2, 0.3),
    pgWall=("#cfd6b4", "#a9b48a", 1.6, 0.9, 0.9, 0.6, 0.1),
    pgRim=("#e9efd2", "#c3cba4", 5, 0, 0.3, 0.1, 0.4),
)
MELON = [(0.112, 0), (0.118, 0.035), (0.148, 0.045), (0.172, 0.11), (0.175, 0.20), (0.168, 0.28), (0.135, 0.345), (0.07, 0.375)]


def gas(K, u, d, z, s=1.0, mat="pgLime", seg=12):
    K.lathe((u, d, z), [(r * s, h * s) for r, h in MELON], mat, seg)
    K.lathe((u, d, z), [(r * s, h * s) for r, h in ((0.098, 0.36), (0.104, 0.45), (0.092, 0.452), (0.088, 0.36))], mat, seg)
    K.lathe((u, d, z), [(r * s, h * s) for r, h in ((0.03, 0.37), (0.03, 0.42), (0, 0.425))], "brass", 6)


def plate(name, text, bg=(18, 64, 42), ink=(240, 246, 214), w=420, h=170, sub=None):
    im, d = signs.new(w, h, bg)
    d.rectangle((8, 8, w - 9, h - 9), outline=ink, width=5)
    signs.txt(d, w - 30, text, h * (0.52 if not sub else 0.36), h * 0.62 if not sub else h * 0.46, ink)
    if sub:
        signs.txt(d, w - 30, sub, h * 0.74, h * 0.25, ink, 700)
    signs.save(signs.wear(im, 70), name)


def keeper():
    """the man who counts: cap, polo shirt, a clipboard in one hand and a pencil in the other"""
    P0 = "#d9772f"
    fd = lambda P: 0.004 * __import__("numpy").sin(P[..., 0] * 44 + P[..., 2] * 24)
    s, g, k, h, b = Body(), Body(), Body(), Body(), Body()
    s.ell((0, 0, 1.13), (0.182, 0.128, 0.29), P0, 0.05, fd).cap((-0.14, 0, 1.365), (0.14, 0, 1.365), 0.072, 0.072, P0, 0.05).collar(0.004, 1.452, 0.0625, 0.075, "#1d3f2c")
    s.ell((0, 0, 0.95), (0.176, 0.130, 0.13), P0, 0.05, fd).hem(0.82, 0.94)
    g.ell((0, 0, 0.90), (0.168, 0.125, 0.14), "#2f3542", 0.04, fd)
    for x in (-1, 1):
        s.cap((x * 0.185, 0, 1.345), (x * 0.235, 0.05, 1.17), 0.056, 0.058, P0, 0.03, fd)
        g.cap((x * 0.086, 0, 0.88), (x * 0.10, 0.02, 0.48), 0.088, 0.066, "#2f3542", 0.03, fd).cap(
            (x * 0.10, 0.02, 0.48), (x * 0.105, -0.01, 0.10), 0.066, 0.056, "#2f3542", 0.02, fd
        )
        k.ell((x * 0.108, 0.055, 0.045), (0.043, 0.118, 0.035), SK, 0.02).ell((x * 0.108, 0.055, 0.013), (0.050, 0.135, 0.015), "#17191b", 0.004)
        k.cap((x * 0.234, 0.045, 1.19), (x * 0.245, 0.09, 1.09), 0.038, 0.036, SK, 0.008)
    k.cap((0.245, 0.09, 1.09), (0.10, 0.27, 1.12), 0.036, 0.026, SK, 0.02).ell((0.072, 0.305, 1.135), (0.036, 0.036, 0.026), SK, 0.015)
    k.cap((-0.245, 0.09, 1.09), (-0.09, 0.255, 1.06), 0.036, 0.026, SK, 0.02).ell((-0.055, 0.275, 1.055), (0.040, 0.034, 0.026), SK, 0.015)
    b.cap((0.055, 0.325, 1.135), (0.015, 0.285, 1.205), 0.006, 0.006, "#d8a92a", 0.001)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02)
    face(h, 0.03, 1.60, brow="#241c18", grey="#1b1714")
    c = Body()
    c.ell((0, 0.012, 1.665), (0.088, 0.104, 0.062), "#1d5a3c", 0.006).ell((0, 0.125, 1.655), (0.066, 0.075, 0.010), "#164a30", 0.012)
    return join(
        s.mesh(0.0135, 2300), g.mesh(0.015, 1700), k.mesh(0.0075, 2300), h.mesh(0.0066, 3200), b.mesh(0.006, 80), c.mesh(0.0085, 900),
        rig=rig((0.185, 0, 1.345), (0.245, 0.09, 1.09), (0.072, 0.305, 1.135), (0.086, 0, 0.88), (0.10, 0.02, 0.48), (0.108, 0.0, 0.08), L=dict(hand=(-0.055, 0.275, 1.055))),
    )


def build(K):
    plate("pg_zstd", "zstd", sub="press it")
    plate("pg_age", "age", sub="lock it")
    plate("pg_bucket", "bucket", w=520, h=130)
    plate("pg_db", "database", bg=(240, 244, 218), ink=(16, 58, 38), w=520, h=150)
    im, d = signs.new(300, 380, (238, 236, 222))
    d.ellipse((50, 30, 250, 230), outline=(190, 30, 26), width=22)
    d.rectangle((84, 118, 200, 142), fill=(30, 30, 30))
    d.line((80, 62, 220, 200), fill=(190, 30, 26), width=20)
    signs.txt(d, 300, "DILARANG", 282, 50, (190, 30, 26))
    signs.txt(d, 300, "MEROKOK", 334, 50, (190, 30, 26))
    signs.save(signs.wear(im, 60), "pg_rokok")

    a0, a1, ZB, RISE, BK, FR = 1.95, 8.05, 2.62, 1.62, -3.1, 0.62
    um, hw = (a0 + a1) / 2, (a1 - a0) / 2
    N = 22
    arc = lambda i, o=0.0: (um - (hw + o) * math.cos(math.pi * i / N), ZB + (RISE + o) * math.sin(math.pi * i / N))
    # floor, back and side walls
    K.lbox(a0, a1, BK, FR + 0.34, 0.10, 0.15, "concP", "bu", dens=0.6)
    K.lbox(a0, a1, BK - 0.1, BK, 0, ZB + 0.9, "pgWall", "bu", dens=0.55)
    K.quad((a0, BK + 0.006, 0.15), (a1, BK + 0.006, 0.15), (a1, BK + 0.006, 1.15), (a0, BK + 0.006, 1.15), "pgDeep", dens=0.55)
    for u in (a0, a1 - 0.10):
        K.lbox(u, u + 0.10, BK, FR - 0.35, 0.15, ZB, "pgWall", "ub", dens=0.55)
    # the arched roof: sheets bent over ribs
    m = int((FR + 0.32 - BK) / 0.11 * 4)
    for o, flip in ((0.10, 0), (0.085, 1)):
        g = []
        for j in range(m + 1):
            d_ = BK + (FR + 0.32 - BK) * j / m
            w = 0.016 * math.sin(2 * math.pi * j / 4 + 0.4)
            g.append([(p[0], d_, p[1]) for p in (arc(i, o + w) for i in range(N + 1))])
        K.patch(g if flip else g[::-1], "zincG", dens=0.6, smooth=True)
    for d_ in (FR, -1.2, BK + 0.1):
        for i in range(N):
            p, q = arc(i), arc(i + 1)
            K.tube((p[0], d_, p[1]), (q[0], d_, q[1]), 0.045, "pgDeep", 6)
        K.tube((a0, d_, ZB), (a1, d_, ZB), 0.04, "pgDeep", 6)
    for u in (a0 + 0.02, a1 - 0.02):
        K.tube((u, FR, 0.1), (u, FR, ZB), 0.065, "pgDeep", 8)
        K.lathe((u, FR, 0.1), [(0.14, 0), (0.14, 0.10), (0.07, 0.16)], "conc", 8)
    # the half moon: ribbed fibreglass, lit from behind
    g = [[], []]
    for i in range(N + 1):
        p = arc(i, -0.03)
        g[0].append((p[0], FR - 0.02, ZB + 0.02))
        g[1].append((p[0], FR - 0.02, max(ZB + 0.021, p[1])))
    for i in range(N):
        K.quad(g[0][i], g[0][i + 1], g[1][i + 1], g[1][i], "pgFibre", em=4, es=0.42, dens=0.7)
    for i in range(1, N):
        p = arc(i, -0.03)
        K.tube((p[0], FR + 0.005, ZB), (p[0], FR + 0.005, p[1]), 0.012 if i % 2 else 0.022, "pgDeep", 4)
    # the sign, on brackets in front of the moon
    s0, s1, z0, z1 = a0 - 0.02, a1 + 0.02, 2.36, 3.30
    K.sign(
        "pg-backup",
        (s0, FR + 0.36, z0),
        (s1, FR + 0.36, z0),
        (s1, FR + 0.27, z1),
        (s0, FR + 0.27, z1),
        dens=0.9,
        title="pg-backup",
        line="Postgres backups, with a restore drill",
        bg="#a8c93c",
        ink="#142409",
        edge="#0b4a2e",
    )
    K.lbox(s0 - 0.05, s1 + 0.05, FR + 0.20, FR + 0.26, z0 - 0.05, z1 + 0.05, "pgDeep", "")
    for u in (a0 + 0.9, um, a1 - 0.9):
        K.tube((u, FR + 0.24, z1), (u, FR + 0.72, z1 + 0.20), 0.014, "iron", 5)
        K.lathe((u, FR + 0.74, z1 + 0.07), [(0.12, 0), (0.05, 0.09), (0.02, 0.13)], "pgDeep", 10)
        K.light("A", (u, FR + 0.76, z1 + 0.04), 9, 0.05)
    # tubes under the ribs, and one inside the safe
    for u in (2.55, 4.25):
        K.tl((u, -0.72, 2.58), (u + 1.2, -0.72, 2.58), "A")
        K.lbox(u - 0.05, u + 1.25, -0.76, -0.68, 2.60, 2.65, "enamel", vc=True)
        K.light("A", (u + 0.6, -0.72, 2.52), 36, kind="AREA", size=(0.25, 1.3))
    K.light("A", (um, 2.6, 2.2), 6, 0.5)

    # the database: one very large cylinder on a plinth, filled from the street side
    cu, cd, s = 0.98, -0.42, 4.55
    K.lathe((cu, cd, 0.0), [(0.98, 0), (0.98, 0.30), (0.92, 0.34), (0, 0.34)], "conc", 24)
    K.lathe((cu, cd, 0.34), [(r * s, h * s * 1.18) for r, h in [(0.112, 0), (0.118, 0.03), (0.143, 0.04), (0.160, 0.075), (0.171, 0.12), (0.175, 0.19), (0.172, 0.25), (0.160, 0.30), (0.135, 0.34), (0.10, 0.365), (0.07, 0.375)]], "pgLime", 36)
    zt = 0.34 + 0.375 * s * 1.18
    for q in range(4):  # collar, open between the handles
        A = [q * math.pi / 2 + 0.25 + (math.pi / 2 - 0.5) * i / 5 for i in range(6)]
        for r_, f in ((0.47, 0), (0.43, 1)):
            g = [[(cu + r_ * math.cos(a), cd + r_ * math.sin(a), zt - 0.10), (cu + r_ * math.cos(a), cd + r_ * math.sin(a), zt + 0.34)] for a in A]
            K.patch(g[::-1] if f else g, "pgLime", vc=True, smooth=True)
    RG = [(cu + 0.45 * math.cos(i * math.pi / 12), cd + 0.45 * math.sin(i * math.pi / 12), zt + 0.36) for i in range(25)]
    for p, q in zip(RG, RG[1:]):
        K.tube(p, q, 0.035, "pgLime", 6)
    K.lathe((cu, cd, zt), [(0.12, 0), (0.12, 0.14), (0.07, 0.16), (0.07, 0.24), (0.16, 0.25), (0.16, 0.29), (0, 0.29)], "brass", 12)
    K.lathe((cu, cd, 0.34 + 0.95), [(0.80, 0), (0.803, 0.09)], "pgDeep", 36)
    # its name, on a plate that stands off the steel
    c, sn = math.cos(0.30), math.sin(0.30)
    q = lambda x, z, o=0.0: (cu + 0.16 + x * c, cd + 0.88 + o - x * sn * 0.9, z)
    K.quad(q(-0.46, 1.66), q(0.46, 1.66), q(0.46, 1.93), q(-0.46, 1.93), "img:pg_db", dens=2.3)
    K.patch([[q(x, z, -0.02) for z in (1.63, 1.96)] for x in (-0.49, 0.49)], "pgDeep", vc=True)
    # a gauge and the pipe down to the belt
    K.tube((cu + 0.75, cd + 0.28, 1.05), (1.98, -0.36, 1.05), 0.075, "steel", 10)
    K.lathe((1.86, -0.36, 1.05), [(0.0, -0.13), (0.12, -0.12), (0.12, 0.12), (0, 0.13)], "pgDeep", 12)

    # the belt: rollers on legs, from the tank to the safe
    b0, b1, bd0, bd1, bz = 1.95, 5.42, -0.58, -0.14, 0.86
    for d_ in (bd0 - 0.03, bd1 + 0.03):
        K.lbox(b0, b1, d_ - 0.02, d_ + 0.02, bz - 0.09, bz + 0.015, "steelY", "", dens=0.8)
    n = 26
    for i in range(n):
        u = b0 + 0.07 + (b1 - b0 - 0.14) * i / (n - 1)
        K.tube((u, bd0, bz - 0.035), (u, bd1, bz - 0.035), 0.034, "steel", 7)
    for u in (b0 + 0.12, 3.05, 4.2, b1 - 0.12):
        for d_ in (bd0 - 0.03, bd1 + 0.03):
            K.tube((u, d_, 0.15), (u, d_, bz - 0.08), 0.026, "steelY", 6)
        K.tube((u, bd0, 0.32), (u, bd1, 0.32), 0.016, "steelY", 5)
    # station 1 presses, station 2 locks
    for u, mt, im in ((2.95, "steelY", "pg_zstd"), (4.22, "g6", "pg_age")):
        for x in (-0.31, 0.31):
            K.lbox(u + x - 0.035, u + x + 0.035, -0.70, -0.63, 0.15, 1.92, mt, "u", dens=0.7)
            K.lbox(u + x - 0.035, u + x + 0.035, -0.09, -0.02, 0.15, 1.92, mt, "u", dens=0.7)
        K.lbox(u - 0.36, u + 0.36, -0.72, 0.0, 1.92, 2.02, mt, "", dens=0.7)
        K.lbox(u - 0.36, u + 0.36, -0.03, 0.02, 1.66, 1.92, "pgDeep", "", dens=0.6)
        K.quad((u - 0.33, 0.026, 1.67), (u + 0.33, 0.026, 1.67), (u + 0.33, 0.026, 1.91), (u - 0.33, 0.026, 1.91), "img:" + im, dens=2.6)
    K.lathe((2.95, -0.36, 2.02), [(0.13, 0), (0.13, 0.26), (0.05, 0.28), (0, 0.28)], "steel", 12)
    K.tube((3.05, -0.36, 2.2), (3.6, -0.9, 2.55), 0.018, "black", 5)

    # the safe: three deep shelves behind a thick door that stands open
    v0, v1, d0, d1, vz0, vz1 = 5.62, 7.86, -0.92, 0.02, 0.15, 2.18
    K.lbox(v0 - 0.12, v0, d0, d1, vz0, vz1, "pgDeep", "u")
    K.lbox(v1, v1 + 0.12, d0, d1, vz0, vz1, "pgDeep", "u")
    K.lbox(v0 - 0.12, v1 + 0.12, d0, d1, vz1, vz1 + 0.14, "pgDeep", "b")
    K.lbox(v0 - 0.12, v1 + 0.12, d0, d1, vz0, 0.30, "pgDeep", "bu")
    K.quad((v0, d0 + 0.01, 0.30), (v1, d0 + 0.01, 0.30), (v1, d0 + 0.01, vz1), (v0, d0 + 0.01, vz1), "pgDeep", dens=0.7)
    for z in (0.30, 0.925, 1.55):
        if z > 0.31:
            K.lbox(v0, v1, d0 + 0.01, d1 - 0.05, z - 0.035, z, "pgRim", "b", dens=0.8)
        K.lbox(v0, v1, d1 - 0.05, d1 - 0.02, z - 0.055, z + 0.03, "steelY", "", vc=True)
    K.quad((v0 + 0.5, d1 + 0.006, vz1 - 0.0), (v1 - 0.5, d1 + 0.006, vz1 - 0.0), (v1 - 0.5, d1 + 0.006, vz1 + 0.14), (v0 + 0.5, d1 + 0.006, vz1 + 0.14), "pgDeep")
    K.quad((v0 + 0.62, d1 + 0.012, vz1 - 0.08), (v1 - 0.62, d1 + 0.012, vz1 - 0.08), (v1 - 0.62, d1 + 0.012, vz1 + 0.15), (v0 + 0.62, d1 + 0.012, vz1 + 0.15), "img:pg_bucket", dens=2.6)
    K.tl((v0 + 0.05, d1 - 0.10, 0.36), (v0 + 0.05, d1 - 0.10, vz1 - 0.06), "A", 0.012)
    K.tl((v1 - 0.05, d1 - 0.10, 0.36), (v1 - 0.05, d1 - 0.10, vz1 - 0.06), "A", 0.012)
    for z in (0.62, 1.24, 1.86):
        K.light("A", ((v0 + v1) / 2, d1 - 0.12, z + 0.18), 5, 0.12)
    # its door, swung out, with bolts and a wheel
    o = K.tf
    th = 1.02
    K.tf = lambda x, y, z: o(v1 + 0.14 + x * math.cos(th) * 0.62 - y * math.sin(th), 0.06 + x * math.sin(th) + y * math.cos(th) * 0.62, z)
    K.lbox(0.0, 0.92, -0.07, 0.07, 0.24, 2.24, "pgDeep", "", dens=0.7)
    K.lbox(0.08, 0.84, 0.07, 0.10, 0.36, 2.12, "steelB", "b", dens=0.7)
    for z in (0.55, 0.95, 1.55, 1.95):
        K.tube((0.90, 0.02, z), (1.03, 0.02, z), 0.035, "steel", 8, caps=True)
    for i in range(12):
        a, b = i * math.pi / 6, (i + 1) * math.pi / 6
        K.tube((0.46 + 0.19 * math.cos(a), 0.17, 1.25 + 0.19 * math.sin(a)), (0.46 + 0.19 * math.cos(b), 0.17, 1.25 + 0.19 * math.sin(b)), 0.018, "brass", 5)
        if i % 4 == 0:
            K.tube((0.46, 0.15, 1.25), (0.46 + 0.19 * math.cos(a), 0.17, 1.25 + 0.19 * math.sin(a)), 0.014, "brass", 5)
    K.tf = o
    # battery lamps on top of the safe
    K.lbox(6.50, 6.98, -0.38, -0.12, 2.33, 2.47, "g1", "b", vc=True)
    for u in (6.60, 6.88):
        K.lathe((u, -0.10, 2.56), [(0, -0.07), (0.075, -0.05), (0.08, 0.05), (0, 0.07)], "enamel", 10, em=5, es=6)
    K.light("B", (6.74, 0.85, 2.62), 24, 0.10)
    K.light("B", (4.6, 0.75, 2.30), 30, 0.10)
    for u in (3.6, 6.4):  # and enough on the sign to read it in the dark
        K.light("B", (u, FR + 1.5, 3.25), 10, 0.1)

    # stock along the back: tall cylinders in other colours, a cage of them, a scale
    for i in range(9):
        gas(K, 2.35 + i * 0.36, -2.62 - 0.02 * (i % 2), 0.15, 1.02 if i % 3 else 1.0, ["g3", "g3", "potB", "g3", "g1", "g1", "g3", "potB", "g1"][i], 10)
        K.lathe((2.35 + i * 0.36, -2.62, 0.50), [(0.17, 0), (0.172, 0.55), (0.13, 0.66), (0.05, 0.72), (0.05, 0.80), (0, 0.81)], ["g3", "g3", "potB", "g3", "g1", "g1", "g3", "potB", "g1"][i], 12)
    for z in (0.70, 1.02):
        K.tube((2.1, -2.40, z), (5.5, -2.40, z), 0.018, "steel", 5)
    H.poster(K, "pg_rokok", 5.62, 1.30, 0.46, 0.58, BK + 0.012)
    H.poster(K, "kalender", 3.0, 1.55, 0.42, 0.36, BK + 0.012, 0.03)
    H.poster(K, "bulutangkis", 4.55, 1.40, 0.36, 0.48, BK + 0.012, -0.04)
    # a red extinguisher and a sand bucket by the post
    K.lathe((2.16, 0.42, 0.15), [(0.075, 0), (0.08, 0.03), (0.08, 0.40), (0.05, 0.47), (0.025, 0.49), (0.025, 0.55), (0, 0.56)], "g1", 12)
    K.tube((2.16, 0.46, 0.66), (2.27, 0.50, 0.42), 0.012, "black", 5)
    H.bucket(K, 2.45, 0.52, "g1", 0.15)
    K.lathe((2.45, 0.52, 0.37), [(0.135, 0), (0.06, 0.05), (0, 0.06)], "krupuk", 10)

    # the man who counts
    K.mesh(keeper(), (5.02, 0.60, 0.15), 1.02, 1.0, name="keeper")

    def clipboard(k):
        # drawn in his own frame, so the view can hang it on his left hand
        cb = [(-0.12, 0.23, 1.075), (0.11, 0.23, 1.075), (0.11, 0.42, 1.24), (-0.12, 0.42, 1.24)]
        k.quad(*[(a, b - 0.004, c - 0.010) for a, b, c in (cb[1], cb[0], cb[3], cb[2])], "woodD", vc=True)
        k.quad(*cb, "woodL", vc=True)
        k.quad(*[(a * 0.86, b * 0.94 + 0.02, c + 0.004) for a, b, c in cb], "g4", vc=True)

    K.part("clipboard", clipboard, at=(5.02, 0.60, 0.15), yaw=1.02)

    # his trolley: two blue ones, and a red one he keeps moving along
    K.lbox(3.92, 4.66, 0.44, 1.00, 0.33, 0.37, "woodL", "", dens=0.8)
    for u in (4.02, 4.56):
        for d_ in (0.50, 0.94):
            K.lathe((u, d_, 0.15), [(0, 0), (0.045, 0.01), (0.07, 0.06), (0.07, 0.10), (0, 0.18)], "black", 8)
    K.tube((3.94, 0.46, 0.36), (3.80, 0.46, 0.98), 0.014, "steel", 6)
    K.tube((3.94, 0.98, 0.36), (3.80, 0.98, 0.98), 0.014, "steel", 6)
    K.tube((3.80, 0.46, 0.98), (3.80, 0.98, 0.98), 0.016, "steel", 6)
    gas(K, 4.10, 0.59, 0.374, 0.78, "potB", 10)
    gas(K, 4.10, 0.87, 0.374, 0.78, "potB", 10)
    # the red one stands on a crate at his end, where he can reach its ring without kneeling
    K.lbox(4.32, 4.64, 0.45, 0.99, 0.37, 0.57, "woodD", "b", dens=0.8)
    K.part("red", lambda k: gas(k, 0, 0, 0, 0.78, "g1", 12), at=(4.48, 0.86, 0.574))

    H.sandal(K, 4.78, 1.02, 0.5, 0.104, "g5")
    H.yard(K, 8.06, 8.4, "none")
    K.META.update(
        spout=K.pt(2.02, -0.36, bz + 0.004),
        press=K.pt(2.95, -0.36, bz + 0.004),
        lock=K.pt(4.22, -0.36, bz + 0.004),
        end=K.pt(5.25, -0.36, bz + 0.004),
        shelves=[[K.pt(v0 + 0.27 + i * 0.34, d1 - 0.36, z + 0.004) for i in range(6)] for z in (0.30, 0.925, 1.55)],
        lamps=[K.pt(v0 - 0.06, d1 + 0.03, z + 0.30) for z in (0.30, 0.925, 1.55)],
        tags=[K.pt(v1 - 0.16, d1 + 0.03, z + 0.02) for z in (0.30, 0.925, 1.55)],
        trolley=[K.pt(4.48, 0.86, 0.574), K.pt(4.48, 0.62, 0.574)],
        rack=[K.pt(2.35, 1.42, 0.0), K.pt(4.75, 1.42, 0.0)],
        tank=K.pt(cu, cd, 1.6),
    )

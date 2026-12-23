"""ralaex: the terrace of a sixties "jengki" house, two roofs that don't meet and columns that lean. Two people log what they spend
on their phones, the book lies open between them, and the month's groceries pile up as coins in a big glass jar with two marks on it.
A = the lamps of the house (street power), B = the storm lantern on the table when they go out."""

import math, numpy as np
import houses as H, lib, signs
from kit import R
from sdf import Body, SK, face, hexc, join, rig

lib.MAT.update(
    raWall=("#f2b594", "#d08c6c", 1.7, 0.5, 0.6, 0.5, 0.1),
    raDeep=("#8a2b16", "#5f1c0e", 3, 0.3, 0.3, 0.4, 0.3),
    raCream=("#f4e2c6", "#d3b793", 2, 0.4, 0.4, 0.4, 0.2),
    raTeal=("#2f7f7c", "#1f5a5a", 3, 0.4, 0.3, 0.3, 0.25),
    raFloor=("#b5573a", "#8e3f29", 3, 0.2, 0.1, 0.5, 0.6),
    raGlow=("#ffdca6", "#ffc885", 4, 0, 0, 0, 0),
    raStoneA=("#9a7a63", "#6f5646", 5, 0.3, 0.3, 0.6, 0.2),
    raStoneB=("#7d6557", "#584639", 5, 0.3, 0.3, 0.6, 0.2),
    raStoneC=("#b39378", "#8a6d56", 5, 0.3, 0.3, 0.6, 0.2),
)


def sitter(top, legs, hair, long=False, print_=None):
    """somebody on a chair with a phone in the right hand; the floor is z = 0"""
    T, L, D = hexc(top), legs, hair
    P2 = hexc(print_) if print_ else T * 0.86

    def cloth(P):
        k = np.clip(np.sin(P[:, 0] * 74 + 1) * np.sin(P[:, 2] * 70 + P[:, 1] * 40) * 3 - 1.2, 0, 1)[:, None]
        return T * (1 - k) + P2 * k

    fd = lambda P: 0.004 * np.sin(P[..., 0] * 44 + P[..., 2] * 22)
    s, g, k, h = Body(), Body(), Body(), Body()
    w = 0.158 if long else 0.172
    s.ell((0, 0, 0.78), (w, 0.122, 0.30), cloth, 0.05, fd).cap((-w + 0.045, 0, 1.012), (w - 0.045, 0, 1.012), 0.070, 0.070, cloth, 0.05).cap(
        (0, 0, 1.05), (0, 0.01, 1.095), 0.060, 0.055, cloth, 0.01
    )
    g.ell((0, 0.02, 0.53), (0.175, 0.150, 0.11), L, 0.04, fd)
    for x in (-1, 1):
        g.cap((x * 0.088, 0.03, 0.52), (x * 0.105, 0.40, 0.53), 0.088, 0.066, L, 0.04, fd).cap((x * 0.105, 0.40, 0.53), (x * 0.108, 0.42, 0.14), 0.066, 0.056, L, 0.02, fd)
        k.ell((x * 0.112, 0.49, 0.045), (0.042, 0.115, 0.034), SK, 0.02).ell((x * 0.112, 0.49, 0.013), (0.049, 0.13, 0.014), "#5a2a1a", 0.004).cap(
            (x * 0.108, 0.42, 0.16), (x * 0.110, 0.43, 0.06), 0.040, 0.036, SK, 0.01
        )
    for x, hand in ((1, (0.085, 0.345, 0.90)), (-1, (-0.115, 0.30, 0.68))):
        e = np.array((x * 0.235, 0.085, 0.80))
        p = np.array(hand)
        m = e + (p - e) * 0.28
        s.cap((x * w, 0, 0.995), tuple(e), 0.057, 0.055, cloth, 0.03, fd).cap(tuple(e), tuple(m), 0.052, 0.048, cloth, 0.02)
        k.cap(tuple(m), tuple(e + (p - e) * 0.9), 0.036, 0.025, SK, 0.01).ell(tuple(p), (0.030, 0.040, 0.026), SK, 0.015)
    k.cap((0, 0.004, 1.07), (0, 0.02, 1.17), 0.047, 0.046, SK, 0.02)
    face(h, 0.034, 1.255, brow="#2a201c", lip="#9a5546" if long else "#8a5647")
    h.ell((0, 0.004, 1.292), (0.083, 0.094, 0.086), D, 0.008)
    if long:
        h.ell((0, -0.030, 1.215), (0.094, 0.074, 0.115), D, 0.02).ell((0, -0.052, 1.115), (0.086, 0.052, 0.080), D, 0.03)
    else:
        h.ell((0, -0.024, 1.250), (0.077, 0.074, 0.070), D, 0.012)
    return join(
        s.mesh(0.0125, 1700), g.mesh(0.0145, 1100), k.mesh(0.0072, 1300), h.mesh(0.0064, 2100),
        rig=rig((w, 0, 0.995), (0.235, 0.085, 0.80), (0.085, 0.345, 0.90), (0.088, 0.03, 0.52), (0.105, 0.40, 0.53), (0.108, 0.42, 0.10), waist=(0, 0, 0.62), sit=True, L=dict(hand=(-0.115, 0.30, 0.68))),
    )


def kamboja():
    """a frangipani: bare forked arms with the leaves and flowers at the ends"""
    c = lambda P: hexc("#8d8272") * (0.8 + 0.3 * np.sin(P[:, 2] * 26))[:, None]
    b, ends = Body(), []

    def grow(p, a, el, L, r, n):
        q = (p[0] + L * math.cos(el) * math.cos(a), p[1] + L * math.cos(el) * math.sin(a), p[2] + L * math.sin(el))
        b.cap(p, q, r, r * 0.72, c, r * 0.8)
        if n == 0:
            ends.append(q)
            return
        for s_ in (-1, 0, 1) if n > 1 else (-1, 1):
            grow(q, a + s_ * 1.35 + 0.3, min(1.35, el * 0.78 + 0.16 * abs(s_)), L * 0.74, r * 0.70, n - 1)

    grow((0, 0, 0), 0.3, 1.45, 0.95, 0.11, 3)
    return b.mesh(0.026, 950), ends


def build(K):
    for n, t, bg in (("ra_80", "80%", (240, 160, 30)), ("ra_100", "100%", (196, 34, 18))):
        im, d = signs.new(260, 120, bg)
        signs.txt(d, 240, t, 60, 92, (255, 248, 230) if n == "ra_100" else (50, 16, 6))
        signs.save(im, n)
    im, d = signs.new(560, 150, (248, 226, 200))
    d.rectangle((7, 7, 552, 142), outline=(129, 35, 15), width=6)
    signs.txt(d, 520, "groceries", 72, 92, (59, 23, 16))
    signs.save(im, "ra_jar")
    im, d = signs.new(420, 560, (252, 246, 232))
    d.rectangle((0, 0, 420, 130), fill=(150, 34, 18))
    signs.txt(d, 380, "this month", 68, 62, (255, 246, 228))
    for i in range(31):
        x, y = 34 + (i % 7) * 53, 168 + (i // 7) * 74
        d.rectangle((x, y, x + 40, y + 52), outline=(176, 150, 130), width=3)
    signs.save(im, "ra_cal")

    Q = K.quad
    fz = 0.40
    K.lbox(0, 8.4, -4.4, 0.0, 0, 0.10, "conc", "bu", dens=0.36)
    K.lbox(0, 8.4, 0.0, 0.92, 0.05, 0.125, "pave", "bu", dens=0.65)
    # ---- walls: a front room on the left, the open terrace on the right
    r0, r1, t1, db, ce = 0.95, 2.95, 7.95, -1.75, 2.78
    lean = 0.34
    # the front room leans out to the left, and its lower half is clad in stone
    Q((r0 + lean, 0, 0.1), (r1, 0, 0.1), (r1, 0, ce), (r0 - 0.06, 0, ce), "raWall", dens=0.65)
    zs, rows = 0.12, 5
    for j in range(rows):
        u = r0 + lean * (1 - (zs + 0.1) / ce) - (0.0 if j % 2 else 0.10)
        h = [0.20, 0.17, 0.21, 0.16, 0.18][j]
        while u < r1 - 0.05:
            w = min(R.uniform(0.22, 0.46), r1 - u)
            K.lbox(u + 0.008, u + w - 0.008, 0, R.uniform(0.03, 0.065), zs + 0.008, zs + h - 0.008, R.choice(["raStoneA", "raStoneB", "raStoneC"]), "blru", dens=0.36)
            u += w
        zs += h
    # its window: wider at the top than at the sill
    wz0, wz1 = 1.22, 2.42
    Q((1.45, 0.03, wz0), (2.62, 0.03, wz0), (2.62, 0.03, wz1), (1.27, 0.03, wz1), "curtain", em=4, es=0.22, dens=1.2)
    for a, b in (((1.42, wz0), (2.65, wz0)), ((1.24, wz1), (2.65, wz1)), ((1.42, wz0), (1.24, wz1)), ((2.63, wz0), (2.63, wz1)), ((1.98, wz0), (1.93, wz1))):
        K.tube((a[0], 0.055, a[1]), (b[0], 0.055, b[1]), 0.036, "raTeal", 5, caps=True)
    K.lbox(1.30, 2.74, 0, 0.22, wz0 - 0.10, wz0 - 0.04, "raCream", "b", dens=0.58)
    Q((r0 + lean, -4, 0), (r0 + lean, 0, 0), (r0 - 0.06, 0, ce), (r0 - 0.06, -4, ce), "raWall", dens=0.36)
    # the terrace
    K.lbox(r1 - 0.02, t1 + 0.24, db, 0.70, 0.1, fz, "raFloor", "bu", dens=0.65)
    K.lbox(4.15, 5.95, 0.70, 0.96, 0.1, 0.26, "raFloor", "bu", dens=0.65)
    Q((r1, db, fz), (t1 + 0.1, db, fz), (t1 + 0.1, db, ce), (r1, db, ce), "raWall", dens=0.65)
    Q((r1, 0, fz), (r1, db, fz), (r1, db, ce), (r1, 0, ce), "raWall", dens=0.58)
    Q((t1, db, fz), (t1, -0.75, fz), (t1 + 0.24, -0.75, ce), (t1 + 0.24, db, ce), "raWall", dens=0.58)
    Q((t1 + 0.12, -0.75, 0), (t1 + 0.12, -4, 0), (t1 + 0.26, -4, ce), (t1 + 0.26, -0.75, ce), "raWall", dens=0.36)
    Q((r1, db, ce), (t1 + 0.24, db, ce), (t1 + 0.24, 0.62, ce), (r1, 0.62, ce), "raCream", dens=0.43)
    # door, and what hangs on the wall
    K.lbox(3.38, 4.26, db, db + 0.05, fz, 2.42, "raTeal", "bu", dens=0.65)
    for z0, z1 in ((0.62, 1.34), (1.50, 2.26)):
        K.lbox(3.50, 4.14, db + 0.05, db + 0.075, z0, z1, "doorG", "b", dens=0.5)
    K.lathe((4.16, db + 0.10, 1.38), [(0, 0), (0.03, 0.015), (0.03, 0.045), (0, 0.06)], "brass", 8)
    Q((6.06, db + 0.03, 1.42), (6.72, db + 0.03, 1.42), (6.72, db + 0.03, 2.30), (6.06, db + 0.03, 2.30), "img:ra_cal", dens=2.6)
    K.lbox(6.03, 6.75, db, db + 0.045, 2.28, 2.36, "raDeep", "b", vc=True)
    for u, z, w, h, m in ((4.66, 1.86, 0.34, 0.42, "g3"), (5.12, 1.96, 0.26, 0.30, "laTrim" if "laTrim" in lib.MAT else "g1"), (5.48, 1.80, 0.30, 0.38, "g2")):
        K.lbox(u, u + w, db, db + 0.03, z, z + h, "woodD", "b", vc=True)
        Q((u + 0.03, db + 0.032, z + 0.03), (u + w - 0.03, db + 0.032, z + 0.03), (u + w - 0.03, db + 0.032, z + h - 0.03), (u + 0.03, db + 0.032, z + h - 0.03), "raCream", vc=True)
        Q((u + 0.08, db + 0.034, z + 0.08), (u + w - 0.08, db + 0.034, z + 0.08), (u + w - 0.08, db + 0.034, z + h - 0.10), (u + 0.08, db + 0.034, z + h - 0.10), m, vc=True)

    # ---- two roofs that miss each other: the right one climbs past the left one
    ov, um = 0.74, 4.55
    eL, tL, tR, eR = (0.42, 2.86), (um, 4.42), (um - 0.18, 5.26), (8.50, 2.80)
    zl = lambda u: eL[1] + (tL[1] - eL[1]) * (u - eL[0]) / (tL[0] - eL[0])
    zr = lambda u: tR[1] + (eR[1] - tR[1]) * (u - tR[0]) / (eR[0] - tR[0])
    n = 16
    for i in range(n):  # the gable behind the name
        x0, x1 = r0 - 0.06 + (t1 + 0.3 - r0) * i / n, r0 - 0.06 + (t1 + 0.3 - r0) * (i + 1) / n
        f = lambda x: max(ce, zl(x) if x < um else zr(x)) - 0.02
        Q((x0, 0.0, ce), (x1, 0.0, ce), (x1, 0.0, f(x1)), (x0, 0.0, f(x0)), "raWall", dens=0.58)
    for a, b, m in ((eL, tL, 1), (tR, eR, 1)):
        g = [(a[0], ov, a[1]), (b[0], ov, b[1]), (b[0], -4, b[1]), (a[0], -4, a[1])]
        K.quad(*[(u, d, z + 0.10) for u, d, z in g], "tile", dens=0.36)
        K.quad(*[(u, d, z - 0.04) for u, d, z in (g[1], g[0], (g[3][0], 0, g[3][2]), (g[2][0], 0, g[2][2]))], "raCream", dens=0.5)
        K.quad((a[0], ov, a[1] - 0.13), (b[0], ov, b[1] - 0.13), (b[0], ov, b[1] + 0.13), (a[0], ov, a[1] + 0.13), "raDeep", dens=0.65)
        for u, z in (a, b):
            K.lbox(u - 0.02, u + 0.02, 0.0, ov + 0.012, z - 0.13, z + 0.13, "raDeep", "", dens=0.36)
    # the light between them, through the breeze blocks
    for i in range(3):
        for j in range(3 - i):
            u, z = um + 0.02 + j * 0.27, 4.06 + i * 0.27
            K.lbox(u - 0.02, u + 0.26, 0.0, 0.05, z - 0.02, z + 0.26, "raCream", "b", dens=0.43)
            Q((u + 0.02, 0.055, z + 0.02), (u + 0.22, 0.055, z + 0.02), (u + 0.22, 0.055, z + 0.22), (u + 0.02, 0.055, z + 0.22), "raGlow", em=4, es=0.5, vc=True)
            for a, b in (((0.02, 0.02), (0.22, 0.22)), ((0.22, 0.02), (0.02, 0.22))):
                K.tube((u + a[0], 0.065, z + a[1]), (u + b[0], 0.065, z + b[1]), 0.018, "raCream", 4)
    # leaning columns
    for u in (3.28, 7.92):
        for s_ in (-1, 1):
            K.tube((u, 0.52, fz), (u + s_ * 0.26, 0.52, ce), 0.045, "raCream", 7, 0.035)
        K.lbox(u - 0.12, u + 0.12, 0.42, 0.62, fz, fz + 0.07, "raDeep", "u", vc=True)

    # the name
    K.sign(
        "ralaex",
        (3.42, ov + 0.12, 2.74), (7.30, ov + 0.12, 2.74), (7.30, ov + 0.05, 3.88), (3.42, ov + 0.05, 3.88),
        dens=0.9, title="ralaex", line="the budget my wife and I keep together",
        bg="#f7bb9d", ink="#3b1710", edge="#4f1206",
    )
    K.lbox(3.37, 7.35, ov - 0.03, ov + 0.04, 2.69, 3.93, "raDeep", "", dens=0.43)
    for u in (4.05, 5.36, 6.67):
        K.tube((u, ov, 3.98), (u, ov + 0.42, 4.16), 0.013, "black", 5)
        K.lathe((u, ov + 0.48, 4.06), [(0.12, 0), (0.10, 0.05), (0.03, 0.11)], "raTeal", 10)
        K.lathe((u, ov + 0.48, 4.045), [(0, 0), (0.045, 0.0), (0.05, 0.03)], "bulb", 8, em=4, es=2.2)
        K.light("A", (u, ov + 0.66, 4.0), 10, 0.08)

    # ---- the table with the book, the two of them
    cu, cd, tz = 4.98, -0.30, fz + 0.52
    K.lathe((cu, cd, fz), [(0.22, 0), (0.20, 0.03), (0.04, 0.06), (0.04, 0.46), (0.10, 0.49)], "raDeep", 12)
    K.lathe((cu, cd, tz - 0.035), [(0.43, 0), (0.45, 0.012), (0.45, 0.035), (0, 0.035)], "woodL", 24)
    for s_ in (-1, 1):  # the open book
        Q(*[(cu + 0.02 + s_ * x, cd + 0.10 + y, tz + z) for x, y, z in ((0, 0.14, 0.012), (0.20, 0.14, 0.022), (0.20, -0.14, 0.022), (0, -0.14, 0.012))][:: s_], "raCream", vc=True)
        Q(*[(cu + 0.02 + s_ * x, cd + 0.10 + y, tz + z) for x, y, z in ((0, 0.15, 0.004), (0.215, 0.15, 0.006), (0.215, -0.15, 0.006), (0, -0.15, 0.004))][:: s_], "raDeep", vc=True)
    for x, y in ((-0.30, 0.02), (0.31, -0.06)):
        K.lathe((cu + x, cd + y, tz), [(0.030, 0), (0.038, 0.09), (0.035, 0.09), (0, 0.075)], "g5", 10)
    K.lathe((cu + 0.02, cd - 0.24, tz), [(0.07, 0), (0.13, 0.025), (0.12, 0.028), (0, 0.012)], "keram", 14)
    for i in range(5):
        K.lathe((cu + 0.02 + 0.05 * math.cos(i * 1.4), cd - 0.24 + 0.05 * math.sin(i * 1.4), tz + 0.02), [(0, 0), (0.03, 0.01), (0.026, 0.035), (0, 0.045)], "krupuk", 7)
    # the storm lantern
    lu, ld = cu - 0.02, cd - 0.02
    for x, yaw, body, nm in (
        (-0.92, -1.06, sitter("#3f6f78", "#3a3f4c", "#1c1714", print_="#6fa0a4"), "me"),
        (0.94, 1.06, sitter("#b9473a", "#e4cfae", "#2a1a14", True, "#f0c27a"), "wife"),
    ):
        pu, pd = cu + x, cd - 0.32
        K.mesh(body, (pu, pd, fz), yaw, 1.0, name=nm)
        # a chair on thin splayed legs, seat and back of woven cane
        f = (-math.sin(yaw), math.cos(yaw))
        o = K.tf
        K.tf = lambda a, b, z, pu=pu, pd=pd, f=f: o(pu + f[1] * a + f[0] * b, pd - f[0] * a + f[1] * b, fz + z)
        K.box(-0.24, 0.24, -0.20, 0.24, 0.39, 0.43, "krupuk", "", vc=True)
        K.box(-0.22, 0.22, -0.26, -0.22, 0.56, 0.98, "krupuk", "", vc=True)
        for a in (-1, 1):
            K.tube((a * 0.20, 0.20, 0.40), (a * 0.25, 0.27, 0), 0.016, "woodD", 5)
            K.tube((a * 0.20, -0.18, 0.40), (a * 0.25, -0.30, 0), 0.016, "woodD", 5)
            K.tube((a * 0.21, -0.18, 0.40), (a * 0.21, -0.27, 1.0), 0.016, "woodD", 5)
        K.tf = o

    # ---- the jar
    ju, jd, jb, jr, jh = 7.02, -0.22, fz + 0.12, 0.44, 1.36
    K.lathe((ju, jd, fz), [(0.60, 0), (0.60, 0.09), (0.55, 0.12), (0, 0.12)], "raTeal", 24)
    K.lathe((ju, jd, jb), [(jr + 0.05, 0), (jr + 0.05, 0.06), (jr + 0.02, 0.07)], "brass", 28)
    for q, m in ((0.8, "steelY"), (1.0, "raDeep")):
        z = jb + 0.04 + jh * q
        K.lathe((ju, jd, z - 0.022), [(jr + 0.025, 0), (jr + 0.05, 0.006), (jr + 0.05, 0.038), (jr + 0.025, 0.044)], m, 28)
    K.lathe((ju, jd, jb + 0.04 + jh + 0.16), [(jr + 0.02, 0), (jr + 0.075, 0.012), (jr + 0.075, 0.05), (jr + 0.02, 0.06), (jr - 0.02, 0.03)], "g5", 28)
    for i in range(3):  # four thin ribs hold the glass
        a = math.pi * (0.5 + 0.5 * i) + 0.62
        x, y = (jr + 0.035) * math.cos(a), (jr + 0.035) * math.sin(a)
        K.tube((ju + x, jd + y, jb + 0.05), (ju + x, jd + y, jb + jh + 0.20), 0.013, "brass", 5)
    pd = jd + jr + 0.075
    for q, n in ((0.8, "ra_80"), (1.0, "ra_100")):
        z = jb + 0.04 + jh * q
        Q((ju - 0.15, pd, z - 0.066), (ju + 0.15, pd, z - 0.066), (ju + 0.15, pd, z + 0.066), (ju - 0.15, pd, z + 0.066), "img:" + n, dens=2.6)
    Q((ju - 0.40, pd + 0.16, fz + 0.005), (ju + 0.40, pd + 0.16, fz + 0.005), (ju + 0.40, pd + 0.11, fz + 0.215), (ju - 0.40, pd + 0.11, fz + 0.215), "img:ra_jar", dens=2.6)

    # ---- lamps
    K.tube((cu, cd, ce), (cu, cd, 2.42), 0.008, "black", 4)
    K.lathe((cu, cd, 2.24), [(0.30, 0), (0.28, 0.05), (0.14, 0.15), (0.03, 0.20)], "raDeep", 16)
    K.lathe((cu, cd, 2.235), [(0.28, 0.005), (0.14, 0.13), (0, 0.16)], "raGlow", 14, em=4, es=1.1)
    K.lathe((cu, cd, 2.19), [(0, 0), (0.05, 0.02), (0.05, 0.07), (0, 0.10)], "bulb", 8, em=4, es=3)
    K.light("A", (cu, cd, 2.12), 44, 0.10)
    K.lathe((ju, jd, ce - 0.12), [(0.10, 0), (0.10, 0.12)], "raDeep", 12)
    K.lathe((ju, jd, ce - 0.125), [(0, 0), (0.085, 0.0), (0.085, 0.01)], "bulb", 12, em=4, es=2.6)
    K.light("A", (ju, jd + 0.30, ce - 0.22), 18, 0.08)
    K.light("A", (3.75, -0.9, 2.55), 12, 0.12)
    K.light("A", (1.9, 0.95, 2.62), 14, 0.10)
    K.light("A", (5.2, 0.95, 2.55), 10, 0.12)
    # a garden lamp on the street's own wire; it also keeps the far street lights from being only noise in the light map
    K.lathe((0.62, 0.52, 1.06), [(0.05, 0), (0.05, 0.04), (0.11, 0.06), (0.11, 0.08), (0.02, 0.09)], "raDeep", 10)
    K.lathe((0.62, 0.52, 1.15), [(0, 0), (0.09, 0.03), (0.10, 0.10), (0.07, 0.17), (0, 0.19)], "raGlow", 12, em=1, es=0.9)
    K.light("grid", (0.62, 0.62, 1.42), 16, 0.10)
    K.light("B", (cu, cd + 0.15, tz + 0.50), 24, 0.06)
    for u in (3.4, 5.8):
        K.light("B", (u, ov + 1.0, 3.3), 9, 0.1)

    # ---- the front garden: a low wall of breeze blocks, the frangipani, pots along the terrace
    for u0, u1 in ((0.0, 1.20),):
        K.lbox(u0, u1, 0.44, 0.60, 0.12, 0.42, "raWall", "bu", dens=0.58)
        K.lbox(u0, u1, 0.41, 0.63, 0.98, 1.06, "raDeep", "", dens=0.5)
        for i in range(4):
            u = u0 + 0.02 + i * 0.295
            for z in (0.42, 0.70):
                for a, b in (((0, 0), (0.28, 0.28)), ((0.28, 0), (0, 0.28))):
                    K.tube((u + a[0], 0.52, z + a[1]), (u + b[0], 0.52, z + b[1]), 0.022, "raCream", 4)
                K.lbox(u - 0.012, u + 0.012, 0.47, 0.57, z, z + 0.28, "raCream", "", vc=True)
    tr, ends = kamboja()
    K.mesh(tr, (0.42, -0.25, 0.1), 0, 1.0, gloss=0.3)
    for e in ends:
        p = (0.42 + e[0], -0.25 + e[1], 0.1 + e[2])
        for i in range(4):
            K.leaf(p, i * 1.6 + R.uniform(-0.3, 0.3), R.uniform(0.24, 0.34), R.uniform(0.2, 0.8), 0.055, R.choice(["leaf", "leafD"]), 2, 0.9)
        if R.random() < 0.6:
            for i in range(4):
                K.leaf((p[0], p[1], p[2] + 0.03), i * 1.57, 0.09, 0.7, 0.032, "raCream", 1, 0.4)
    K.pot(2.62, 0.42, 0.15, 0.26, 1)
    K.pot(8.10, 0.62, 0.17, 0.30, 0)
    H.sandal(K, 4.55, 0.55, 0.2, fz + 0.005)
    H.sandal(K, 5.35, 0.58, -0.1, fz + 0.005, "g1")

    K.META.update(
        table=K.pt(cu, cd, tz),
        book=K.pt(cu + 0.02, cd + 0.10, tz + 0.025),
        jar=K.pt(ju, jd, jb + 0.04),
        jarR=jr, jarH=jh, floor=fz,
        front=K.pt(ju, 0.70, fz),
        lamps=[K.pt(ju + 0.34, pd - 0.10, jb + 0.04 + jh * q) for q in (0.8, 1.0)],
        cal=[K.pt(6.06, db + 0.05, 1.42), K.pt(6.72, db + 0.05, 2.30)],
        pendant=K.pt(cu, cd, 2.2),
        lantern=K.pt(lu - 0.16, ld - 0.14, tz),
        me=K.pt(cu - 0.92, cd - 0.32, fz + 1.2),
        wife=K.pt(cu + 0.94, cd - 0.32, fz + 1.2),
    )

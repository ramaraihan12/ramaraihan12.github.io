"""local-ai-coding-setup: a dark house with a steep gable and one big warm window. Everything that thinks sits on the desk
inside. The internet is only the cable from the pole to the GitHub cabinet, and a boom at the garden gate asks before anything
goes out. A = the lamps of the house, B = the light of the screen, which runs on its battery when the street doesn't."""

import math, numpy as np
import houses as H, lib, signs
from kit import R
from sdf import Body, SK, face, hexc, join, rig

lib.MAT.update(
    laWall=("#2c414b", "#1c2a31", 2.2, 0.5, 0.7, 0.5, 0.2),
    laTrim=("#e9a067", "#c47a42", 3, 0.3, 0.4, 0.3, 0.2),
    laRoom=("#d9a873", "#bf8a57", 1.5, 0.4, 0.2, 0.4, 0.05),
    laFloor=("#8a5a36", "#6b4227", 5, 0.2, 0.2, 0.4, 0.4),
    laShell=("#20262a", "#2b3338", 8, 0, 0, 0.1, 0.5),
    laTea=("#b0561a", "#8a3f12", 4, 0, 0, 0, 0.6),
    laCase=("#cdd6cf", "#a9b4ae", 3, 0.4, 0.3, 0.2, 0.4),
    laWarm=("#ffd9a0", "#ffc27a", 4, 0, 0, 0, 0),
)


def coder():
    """somebody in a mustard jumper, hair in a bun, headphones round the neck, sitting at the desk"""
    J, D = "#c98a2e", "#241a16"
    kn = lambda P: hexc(J) * (0.86 + 0.16 * np.sign(np.sin(P[:, 2] * 210)) * np.sin(P[:, 0] * 120))[:, None]
    fd = lambda P: 0.004 * np.sin(P[..., 0] * 42 + P[..., 2] * 20)
    s, k, h, q = Body(), Body(), Body(), Body()
    s.ell((0, 0, 1.0), (0.168, 0.125, 0.30), kn, 0.05, fd).cap((-0.125, 0, 1.235), (0.125, 0, 1.235), 0.074, 0.074, kn, 0.05, fd)
    s.cap((0, 0.0, 1.29), (0, 0.012, 1.335), 0.074, 0.070, kn, 0.02)
    for x in (-1, 1):
        s.cap((x * 0.172, 0, 1.215), (x * 0.235, 0.08, 1.01), 0.060, 0.055, kn, 0.03, fd).cap(
            (x * 0.235, 0.08, 1.01), (x * 0.150, 0.27, 1.05), 0.053, 0.042, kn, 0.03, fd
        )
        k.cap((x * 0.158, 0.25, 1.047), (x * 0.130, 0.315, 1.058), 0.027, 0.024, SK, 0.01).ell((x * 0.116, 0.350, 1.056), (0.034, 0.046, 0.020), SK, 0.015)
        for f in (-1.4, -0.45, 0.45, 1.4):
            k.cap((x * 0.112 + f * 0.016, 0.375, 1.055), (x * 0.102 + f * 0.017, 0.418, 1.043), 0.0092, 0.0080, SK, 0.005)
        q.ell((x * 0.082, 0.075, 1.325), (0.030, 0.038, 0.040), "#d8d3c6", 0.006)
        q.cap((x * 0.082, 0.06, 1.33), (x * 0.075, -0.055, 1.355), 0.012, 0.012, "#2a2f33", 0.006)
    q.cap((-0.075, -0.055, 1.355), (0.075, -0.055, 1.355), 0.012, 0.012, "#2a2f33", 0.006)
    k.cap((0, 0.004, 1.30), (0, 0.022, 1.40), 0.048, 0.047, SK, 0.02)
    face(h, 0.036, 1.482, brow="#2a201c", lip="#94594c")
    h.ell((0, 0.004, 1.512), (0.083, 0.094, 0.090), D, 0.008).ell((0, -0.022, 1.462), (0.078, 0.066, 0.078), D, 0.012)
    h.ell((0, -0.075, 1.575), (0.048, 0.046, 0.044), D, 0.012)
    return join(
        s.mesh(0.0125, 2300), k.mesh(0.0068, 1700), h.mesh(0.0062, 2700), q.mesh(0.0075, 700),
        rig=rig((0.172, 0, 1.215), (0.235, 0.08, 1.01), (0.118, 0.345, 1.055), waist=(0, 0, 0.86), sit=True),
    )


def build(K):
    im, d = signs.new(640, 150, (22, 34, 40))
    d.rectangle((7, 7, 632, 142), outline=(255, 157, 87), width=5)
    signs.txt(d, 600, "asks before git push", 78, 66, (240, 244, 236))
    signs.save(im, "la_ask")
    im, d = signs.new(420, 130, (22, 34, 40))
    signs.txt(d, 380, "GitHub", 66, 84, (240, 244, 236))
    signs.save(im, "la_hub")
    im, d = signs.new(300, 110, (240, 244, 236))
    signs.txt(d, 280, "internet", 54, 62, (22, 34, 40))
    signs.save(im, "la_net")

    a0, a1, um, zE, zA = 0.62, 5.02, 2.82, 3.02, 5.85  # walls, middle, eaves, apex
    w0, w1, s0, s1 = 1.18, 4.46, 0.98, 2.52  # the window
    K.lbox(0, 8.4, -4.4, 0.0, 0, 0.10, "conc", "bu", dens=0.6)
    K.lbox(0, 8.4, 0.0, 0.92, 0.05, 0.125, "pave", "bu", dens=0.9)

    # ---- the front: boards of dark timber round the window, and the gable above
    for u0, u1, z0, z1 in ((a0, w0, 0.1, zE), (w1, a1, 0.1, zE), (w0, w1, 0.1, s0), (w0, w1, s1, zE)):
        K.quad((u0, 0, z0), (u1, 0, z0), (u1, 0, z1), (u0, 0, z1), "laWall", dens=1.0)
    n = 14
    sl = (zA - zE) / (um - a0)
    for i in range(n):
        x0, x1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        t0, t1 = (zA - sl * abs(x - um) for x in (x0, x1))
        K.quad((x0, 0.0, zE), (x1, 0.0, zE), (x1, 0.0, max(zE, t1)), (x0, 0.0, max(zE, t0)), "laWall", dens=0.8)
        if 0 < i:
            K.lbox(x0 - 0.018, x0 + 0.018, 0.0, 0.025, zE, max(zE, t0) - 0.02, "laWall", "bu", dens=0.6)
    K.lbox(a0 - 0.02, a1 + 0.02, 0, 0.05, 0.1, 0.42, "stone", "bu", dens=0.9)
    K.quad((a0, -4, 0), (a0, 0, 0), (a0, 0, zE), (a0, -4, zE), "laWall", dens=0.5)
    K.quad((a1, 0, 0), (a1, -4, 0), (a1, -4, zE), (a1, 0, zE), "laWall", dens=0.5)
    # the roof reaches out over the front, edged in orange
    ov, lo = 0.42, 0.36
    for sgn in (-1, 1):
        foot = um + sgn * (a1 - um + lo)
        zf = zE - sl * lo
        p = [(um, ov, zA + 0.05), (foot, ov, zf + 0.05), (foot, -4, zf + 0.05), (um, -4, zA + 0.05)]
        K.quad(*(p if sgn > 0 else p[::-1]), "tile", dens=0.5)
        p = [(um, ov, zA - 0.05), (foot, ov, zf - 0.05), (foot, 0, zf - 0.05), (um, 0, zA - 0.05)]
        K.quad(*(p[::-1] if sgn > 0 else p), "laTrim", dens=0.7)
        p = [(um, ov, zA - 0.16), (foot, ov, zf - 0.16), (foot, ov, zf + 0.09), (um, ov, zA + 0.09)]
        K.quad(*(p if sgn > 0 else p[::-1]), "laTrim", dens=1.0)
        # crossed ends at the top, the way old roofs here finish
        K.tube((um + sgn * 0.02, ov + 0.02, zA + 0.0), (um - sgn * 0.34, ov + 0.02, zA + 0.44), 0.045, "laTrim", 5, 0.02)
        for i in range(1, 9):
            q = i / 9
            K.tube((um + (foot - um) * q, ov - 0.02, zA + (zf - zA) * q - 0.10), (um + (foot - um) * q, 0.0, zA + (zf - zA) * q - 0.10), 0.028, "woodD", 4)
    # a round window up in the attic
    c = (um, 0.03, 4.55)
    ring = lambda r, d_: [(c[0] + r * math.cos(t), d_, c[2] + r * math.sin(t)) for t in [2 * math.pi * i / 20 for i in range(21)]]
    K.patch([[p, c] for p in ring(0.30, 0.03)], "laWarm", em=4, es=0.4, vc=True)
    K.patch([[c, p] for p in ring(0.30, 0.03)], "laWarm", em=4, es=0.4, vc=True)
    for p, q in zip(ring(0.31, 0.05), ring(0.31, 0.05)[1:]):
        K.tube(p, q, 0.035, "laTrim", 5)
    K.lbox(um - 0.31, um + 0.31, 0.03, 0.06, 4.535, 4.565, "laTrim", "", vc=True)
    K.lbox(um - 0.015, um + 0.015, 0.03, 0.06, 4.25, 4.85, "laTrim", "", vc=True)

    # the name
    K.sign(
        "local-ai-coding-setup",
        (a0 - 0.10, 0.60, 2.70), (a1 + 0.10, 0.60, 2.70), (a1 + 0.10, 0.53, 3.56), (a0 - 0.10, 0.53, 3.56),
        dens=0.9, title="local-ai-coding-setup", line="a coding agent, with the model on this laptop",
        bg="#24343c", ink="#f2f6ee", edge="#ff9d57",
    )
    K.lbox(a0 - 0.14, a1 + 0.14, 0.44, 0.52, 2.66, 3.60, "laTrim", "", dens=0.6)
    for u in (1.3, 2.82, 4.34):
        K.tube((u, 0.50, 3.60), (u, 0.92, 3.88), 0.014, "black", 5)
        K.lathe((u, 0.98, 3.78), [(0.12, 0), (0.10, 0.05), (0.03, 0.11)], "laTrim", 10)
        K.lathe((u, 0.98, 3.765), [(0, 0), (0.045, 0.0), (0.05, 0.03)], "bulb", 8, em=4, es=2.4)
        K.light("A", (u, 1.10, 3.70), 26, 0.08)

    # a small battery lamp keeps the name readable when the street goes dark
    for u in (1.7, 3.9):
        K.light("B", (u, 1.5, 3.35), 9, 0.1)

    # ---- the room
    fz, db, cz = 0.45, -2.35, 2.74
    K.quad((a0, db, fz), (a1, db, fz), (a1, db, cz), (a0, db, cz), "laRoom", dens=0.8)
    K.quad((a0 + 0.05, 0, fz), (a0 + 0.05, db, fz), (a0 + 0.05, db, cz), (a0 + 0.05, 0, cz), "laRoom", dens=0.7)
    K.quad((a1 - 0.05, db, fz), (a1 - 0.05, 0, fz), (a1 - 0.05, 0, cz), (a1 - 0.05, db, cz), "laRoom", dens=0.7)
    K.quad((a0, 0, fz), (a1, 0, fz), (a1, db, fz), (a0, db, fz), "laFloor", dens=0.6)
    K.quad((a0, db, cz), (a1, db, cz), (a1, 0, cz), (a0, 0, cz), "laRoom", dens=0.4)
    # window frame, sill, shutters folded back
    K.lbox(w0 - 0.07, w1 + 0.07, -0.10, 0.05, s1, s1 + 0.08, "laTrim", "b", dens=0.9)
    for u in (w0 - 0.07, w1):
        K.lbox(u, u + 0.07, -0.10, 0.05, s0, s1, "laTrim", "b", dens=0.9)
    K.lbox(w0 - 0.12, w1 + 0.12, -0.16, 0.20, s0 - 0.07, s0, "laTrim", "b", dens=0.9)
    for u in (w0 - 0.53, w1 + 0.09):
        K.lbox(u, u + 0.44, 0.03, 0.07, s0 + 0.02, s1 - 0.02, "laTrim", "b", dens=0.9)
        for i in range(12):
            z = s0 + 0.14 + i * 0.11
            K.quad((u + 0.05, 0.075, z), (u + 0.39, 0.075, z), (u + 0.39, 0.095, z + 0.075), (u + 0.05, 0.095, z + 0.075), "laTrim", vc=True)

    # desk, laptop on its cooling stand, the big screen beside it
    dz = 1.22
    K.lbox(2.42, 4.20, -1.55, -0.32, dz - 0.05, dz, "woodL", "", dens=0.9)
    for u in (2.5, 4.1):
        for d_ in (-1.45, -0.40):
            K.lbox(u - 0.03, u + 0.03, d_ - 0.03, d_ + 0.03, fz, dz - 0.05, "woodD", "u", vc=True)
    o = K.tf
    # the laptop looks at whoever sits there; x to its left and right, y away from them
    lu, ld, ly = 2.80, -0.64, -1.80
    fw = (-math.sin(ly), math.cos(ly))
    K.tf = lambda x, y, z: o(lu + fw[0] * y - fw[1] * x, ld + fw[1] * y + fw[0] * x, dz + z)
    old, K.flip = K.flip, not K.flip
    K.box(-0.23, 0.23, -0.17, 0.17, 0.0, 0.035, "laShell", "", vc=True)
    K.box(-0.225, 0.225, -0.16, 0.16, 0.040, 0.060, "steel", "", vc=True)
    K.box(-0.20, 0.20, -0.02, 0.13, 0.060, 0.064, "laShell", "", vc=True)
    K.box(-0.225, 0.225, 0.165, 0.18, 0.06, 0.36, "steel", "", vc=True)
    K.quad((-0.215, 0.164, 0.075), (0.215, 0.164, 0.075), (0.215, 0.164, 0.345), (-0.215, 0.164, 0.345), "laShell", vc=True)
    K.quad((0.215, 0.163, 0.075), (-0.215, 0.163, 0.075), (-0.215, 0.163, 0.345), (0.215, 0.163, 0.345), "laShell", vc=True)
    K.tf, K.flip = o, old
    # the big screen, turned so that the street can read it: centre, half width along (cu, cd)
    mc, mw, mh, th = (3.62, -0.96, 1.77), 0.60, 0.35, 0.50
    mu, mv = math.cos(th), math.sin(th)
    M = lambda x, z, out=0.0: (mc[0] + mu * x - mv * out, mc[1] + mv * x + mu * out, mc[2] + z)
    for a, b, z0, z1 in ((-mw - 0.03, mw + 0.03, -mh - 0.05, mh + 0.03),):
        K.quad(M(a, z0), M(b, z0), M(b, z1), M(a, z1), "laShell", vc=True)
        K.quad(M(b, z0, -0.05), M(a, z0, -0.05), M(a, z1, -0.05), M(b, z1, -0.05), "laShell", vc=True)
        K.quad(M(a, z1, -0.05), M(a, z1), M(b, z1), M(b, z1, -0.05), "laShell", vc=True)
        K.quad(M(a, z0, -0.05), M(a, z0), M(a, z1), M(a, z1, -0.05), "laShell", vc=True)
    K.lathe((mc[0] + 0.02, mc[1] - 0.05, dz), [(0.15, 0), (0.15, 0.015), (0.03, 0.03), (0.03, 0.30)], "laShell", 12)
    # chair, whoever sits in it, a glass of tea
    K.lbox(1.90, 2.36, -0.91, -0.45, 0.93, 0.98, "woodD", "", vc=True)
    K.lbox(1.90, 1.95, -0.91, -0.45, 0.98, 1.50, "woodD", "", dens=0.6)
    K.mesh(coder(), (2.30, -0.66, 0.185), -1.66, 1.0, name="coder")
    K.part("tea", lambda k: (k.lathe((0, 0, 0), [(0.032, 0), (0.042, 0.10)], "krupuk", 10), k.lathe((0, 0, 0.004), [(0.030, 0), (0.038, 0.078), (0, 0.078)], "laTea", 10)), at=(2.66, -0.36, dz))
    # what a room like this has on its walls
    for z, us in ((1.86, (1.0, 2.35)), (2.22, (1.0, 2.35))):
        K.lbox(us[0], us[1], db, db + 0.22, z - 0.03, z, "woodD", "b", dens=0.7)
        x = us[0] + 0.05
        while x < us[1] - 0.12:
            w, h = R.uniform(0.03, 0.06), R.uniform(0.17, 0.26)
            K.lbox(x, x + w, db + 0.03, db + 0.18, z, z + h, R.choice(["g1", "g2", "g3", "g4", "g5", "doorB", "laTrim"]), "bu", vc=True)
            x += w + (0.004 if R.random() < 0.85 else 0.12)
    H.poster(K, "bulutangkis", 2.62, 1.62, 0.44, 0.60, db + 0.012, 0.02)
    H.poster(K, "kalender", 4.30, 1.80, 0.42, 0.36, db + 0.012, -0.03)
    K.tube((2.35, -1.0, cz), (2.35, -1.0, 2.46), 0.008, "black", 4)
    K.lathe((2.35, -1.0, 2.24), [(0.26, 0), (0.24, 0.06), (0.15, 0.17), (0.04, 0.23)], "laTrim", 16)
    K.lathe((2.35, -1.0, 2.235), [(0.24, 0.005), (0.14, 0.15), (0, 0.18)], "laWarm", 14, em=4, es=1.6)
    K.lathe((2.35, -1.0, 2.20), [(0, 0), (0.05, 0.02), (0.05, 0.07), (0, 0.10)], "bulb", 8, em=4, es=3)
    K.light("A", (2.35, -1.0, 2.14), 62, 0.10)
    K.light("A", (3.9, -0.6, 2.45), 22, 0.15)
    # the light of the screen and of the laptop on them and on the desk
    p = M(0, 0, 0.28)
    K.light("B", p, 9, 0.2)
    K.light("B", (2.72, -0.58, dz + 0.32), 2.2, 0.08)
    for u, k_ in ((1.32, 2), (4.32, 4)):
        K.lathe((u, 0.06, s0), [(0.05, 0), (0.07, 0.11), (0.076, 0.11), (0.07, 0.09)], "tile", 10)
        for i in range(12):
            K.leaf((u, 0.06, s0 + 0.10), i * 0.9 + k_, R.uniform(0.14, 0.24), R.uniform(0.5, 1.3), 0.028, R.choice(["leaf", "leafD"]), 2, 1.3)

    # ---- the garden gate that asks: a boom across the way out
    g0, g1 = 6.05, 7.32
    for u0, u1 in ((a1, g0 - 0.16), (g1 + 0.16, 8.4)):
        K.lbox(u0, u1, -0.06, 0.06, 0.1, 1.32, "laWall", "bu", dens=0.8)
        K.lbox(u0, u1, -0.09, 0.09, 1.32, 1.39, "laTrim", "b", dens=0.7)
    for u in (g0 - 0.16, g1):
        K.lbox(u, u + 0.16, -0.12, 0.12, 0.1, 2.10, "laWall", "u", dens=0.9)
        K.lbox(u - 0.03, u + 0.19, -0.15, 0.15, 2.10, 2.17, "laTrim", "u", dens=0.7)
    K.lbox(g0 - 0.22, g1 + 0.22, -0.05, 0.07, 2.17, 2.23, "laTrim", "b", dens=0.7)
    K.lbox(g0 - 0.10, g1 + 0.10, 0.0, 0.05, 2.25, 2.58, "laWall", "", dens=0.7)
    K.quad((g0 - 0.06, 0.055, 2.275), (g1 + 0.06, 0.055, 2.275), (g1 + 0.06, 0.055, 2.555), (g0 - 0.06, 0.055, 2.555), "img:la_ask", dens=2.6)
    # the stand where a parcel waits, right behind the boom, and the path into the garden
    K.lbox(g0 + 0.36, g1 - 0.36, -0.62, -0.20, 0.80, 0.85, "woodL", "", dens=0.8)
    for u in (g0 + 0.42, g1 - 0.42):
        K.lbox(u - 0.03, u + 0.03, -0.58, -0.24, 0.1, 0.80, "woodD", "u", vc=True)
    K.lbox(g0 - 0.4, g1 + 0.4, -3.2, -3.1, 0.1, 1.9, "wallMoss", "bu", dens=0.5)
    K.banana((6.1, -2.2, 0), 2.6, 8)
    K.banana((7.7, -1.5, 0), 2.1, 7)
    K.light("A", (6.68, 0.50, 2.10), 26, 0.08)
    K.light("A", (6.68, -0.9, 2.0), 20, 0.2)
    K.lathe((g1 + 0.02, 0.24, 0.10), [(0.10, 0), (0.10, 0.05), (0.055, 0.08), (0.055, 1.12)], "laTrim", 10)

    # ---- the GitHub cabinet, the only thing out here that needs the cable
    c0, c1, cd0, cd1, cz0, cz1 = 7.56, 8.30, 0.34, 0.76, 0.72, 1.98
    K.lbox(c0, c1, cd0, cd0 + 0.04, cz0, cz1, "laCase", "", dens=0.7)
    for a in ((c0, c0 + 0.04, cz0, cz1), (c1 - 0.04, c1, cz0, cz1)):
        K.lbox(a[0], a[1], cd0, cd1, a[2], a[3], "laCase", "", dens=0.7)
    for z in (cz0, cz0 + 0.42, cz0 + 0.84, cz1 - 0.04):
        K.lbox(c0, c1, cd0, cd1, z - 0.02, z + 0.02, "laCase", "", dens=0.7)
    K.lbox(c0 - 0.05, c1 + 0.05, cd0 - 0.05, cd1 + 0.08, cz1, cz1 + 0.06, "laTrim", "", dens=0.7)
    K.quad((c0, cd1 + 0.02, cz1 + 0.09), (c1, cd1 + 0.02, cz1 + 0.09), (c1, cd1, cz1 + 0.33), (c0, cd1, cz1 + 0.33), "img:la_hub", dens=2.6)
    K.lbox(c0 - 0.02, c1 + 0.02, cd1 - 0.06, cd1 - 0.01, cz1 + 0.06, cz1 + 0.36, "laCase", "", vc=True)
    for u in (c0 + 0.05, c1 - 0.05):
        for d_ in (cd0 + 0.05, cd1 - 0.05):
            K.lbox(u - 0.03, u + 0.03, d_ - 0.03, d_ + 0.03, 0.1, cz0, "laCase", "u", vc=True)
    # the socket on its side, and where the cable leaves the pole
    K.lbox(c0 - 0.13, c0, cd0 + 0.10, cd0 + 0.32, 1.60, 1.84, "g5", "", vc=True)
    K.light("A", (7.93, 1.15, 2.25), 14, 0.06)
    for u in (1.6, 4.0):
        K.light("A", (u, 0.85, 2.55), 12, 0.1)
    K.lbox(5.32, 5.68, 1.06, 1.22, 2.02, 2.30, "g5", "", vc=True)
    K.quad((5.33, 1.224, 2.10), (5.67, 1.224, 2.10), (5.67, 1.224, 2.225), (5.33, 1.224, 2.225), "img:la_net", vc=None, dens=2.6)

    K.pot(5.35, 0.42, 0.18, 0.32, 1)
    K.pot(0.36, 0.34, 0.17, 0.30, 0)
    H.sandal(K, 6.25, 0.55, 0.3)
    H.sandal(K, 6.42, 0.62, 0.1)
    K.META.update(
        screen=[K.pt(*M(mw, -mh, 0.006)), K.pt(*M(-mw, mh, 0.006))],
        screenU=[K.pt(*M(0, 0, 0)), K.pt(*M(1, 0, 0)), K.pt(*M(0, 0, 1))],
        laptop=K.pt(lu, ld, dz + 0.10),
        sill=K.pt(4.05, 0.02, s0 + 0.12),
        gate=K.pt((g0 + g1) / 2, -0.40, 0.85),
        boom=[K.pt(g1 + 0.02, 0.24, 1.22), K.pt(g0 - 0.02, 0.24, 1.22)],
        shelves=[K.pt((c0 + c1) / 2, (cd0 + cd1) / 2, z) for z in (cz0 + 0.02, cz0 + 0.44, cz0 + 0.86)],
        cabinet=[K.pt(c0, cd1, cz0), K.pt(c1, cd1, cz1)],
        socket=K.pt(c0 - 0.14, cd0 + 0.21, 1.72),
        pole=K.pt(5.66, 1.14, 2.06),
        tea=K.pt(2.66, -0.36, dz),
        keys=[K.pt(lu - 0.05, ld + 0.12, dz + 0.075), K.pt(lu - 0.05, ld - 0.12, dz + 0.075)],
        lamp=K.pt(2.35, -1.0, 2.2),
        door=K.pt((g0 + g1) / 2, 0.75, 1.05),
    )

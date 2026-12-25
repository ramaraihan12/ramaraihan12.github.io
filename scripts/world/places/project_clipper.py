"""project-clipper: a film cutter's workshop under a saw-tooth roof. One long strip runs off its reel and along the whole front, three pieces are
cut from it, trimmed tall on the bench, and end up in the three tall windows of the roof.
A = the workshop's lamps and the light behind the film (street power), B = the pressure lamp over the bench when they go out."""

import math
import numpy as np
import houses as H, sdf, signs, lib
from kit import R

lib.MAT.update(
    pcDeep=("#2b5279", "#1f3f60", 1.6, 0.4, 0.4, 0.4, 0.2),
    pcSky=("#8dc1e8", "#76a9d0", 1.8, 0.3, 0.3, 0.3, 0.2),
    pcRoom=("#b3a284", "#97886c", 1.4, 0.3, 0.2, 0.4, 0.0),
    pcTrim=("#8c1f1a", "#6d1613", 4, 0.1, 0.2, 0.2, 0.3),
    pcCream=("#efe9d6", "#d8d0b6", 4, 0.1, 0.2, 0.1, 0.3),
    pcTin=("#aab2b8", "#868f96", 7, 0, 0.1, 0.0, 0.6),
    pcFilm=("#2a1f1c", "#1d1614", 9, 0, 0, 0, 0.7),
)
U0, U1, F = 0.95, 7.45, 0.05
TW = (U1 - U0) / 3
ZE, ZT = 3.50, 4.95  # foot and top of a tooth
ST = (5.42, 4.22, 2.92)  # the three stands on the bench


def pictures():
    im, d = signs.new(96, 960, (30, 22, 20))
    cols = [(214, 150, 74), (92, 150, 170), (190, 96, 84), (222, 186, 110), (110, 140, 100)]
    for i in range(12):
        y = i * 80
        c = cols[(i * 3 + 1) % 5]
        d.rectangle((17, y + 6, 79, y + 74), fill=tuple(int(v * 0.8) for v in c))
        d.ellipse((38, y + 22, 58, y + 44), fill=(34, 26, 30))
        d.rectangle((28, y + 46, 68, y + 74), fill=(34, 26, 30))
        for q in range(4):
            for x in (5, 85):
                d.rectangle((x, y + 6 + q * 20, x + 6, y + 15 + q * 20), fill=(196, 186, 166))
    signs.save(im, "pcstrip")
    im, d = signs.new(480, 360, (239, 233, 214))
    d.rectangle((0, 0, 480, 92), fill=(140, 31, 26))
    signs.txt(d, 480, "POTONG FILM", 47, 58, (250, 240, 214))
    signs.txt(d, 480, "PANJANG", 146, 60, (12, 35, 56))
    signs.txt(d, 480, "JADI PENDEK", 214, 60, (12, 35, 56))
    signs.txt(d, 480, "BISA DITUNGGU", 306, 42, (140, 31, 26), 800)
    signs.save(im, "pcposter")


def cutter():
    """behind the bench in a dark red headscarf, sleeves pushed up"""
    n = np.sin
    fd = lambda P: 0.004 * n(P[..., 0] * 44 + P[..., 2] * 20)
    fh = lambda P: 0.003 * n(P[..., 0] * 36 + P[..., 2] * 30)
    sh = lambda P: sdf.hexc("#dcb06a") * (1 + 0.14 * n(P[:, 0] * 42 + P[:, 2] * 17))[:, None]
    hj = lambda P: sdf.hexc("#6e2340") * (1 + 0.12 * n(P[:, 0] * 50 + P[:, 2] * 30))[:, None]
    s, k, h, q = (sdf.Body() for _ in range(4))
    s.ell((0, 0, 1.00), (0.170, 0.122, 0.30), sh, 0.05, fd).cap((-0.122, 0, 1.235), (0.122, 0, 1.235), 0.064, 0.064, sh, 0.05, fd)
    for x in (-1, 1):
        s.cap((x * 0.160, 0, 1.22), (x * 0.212, 0.055, 1.03), 0.056, 0.053, sh, 0.03, fd)
        s.cap((x * 0.212, 0.055, 1.03), (x * 0.190, 0.14, 1.015), 0.049, 0.043, sh, 0.02, fd)
        k.cap((x * 0.200, 0.10, 1.02), (x * 0.140, 0.290, 0.905), 0.034, 0.024, sdf.SK, 0.02).ell((x * 0.130, 0.340, 0.885), (0.030, 0.047, 0.019), sdf.SK, 0.015)
    sdf.face(h, 0.03, 1.445, brow="#2a201c", lip="#9a4b42")
    q.ell((0, -0.022, 1.462), (0.096, 0.094, 0.112), hj, 0.02, fh).cap((0, -0.01, 1.36), (0, 0.0, 1.27), 0.085, 0.125, hj, 0.05, fh)
    q.ell((0, 0.045, 1.215), (0.165, 0.085, 0.085), hj, 0.05, fh).ell((0, 0.075, 1.12), (0.100, 0.060, 0.10), hj, 0.05, fh)
    return sdf.join(
        s.mesh(0.0130, 1500),
        k.mesh(0.0072, 1500),
        h.mesh(0.0062, 2300),
        q.mesh(0.0085, 1700),
        rig=sdf.rig((0.160, 0, 1.22), (0.212, 0.055, 1.03), (0.130, 0.330, 0.885), waist=(0, 0, 0.84), sit=True),
    )


def tin(K, u, d, z, r=0.17, m="pcTin", h=0.05):
    K.lathe((u, d, z), [(r, 0), (r, h * 0.55), (r * 1.03, h * 0.6), (r * 1.03, h), (r * 0.9, h * 1.04), (0, h * 1.04)], m, 16)


def reel(k):
    """a big spool that turns as the film runs off: its axis is the way out of the wall"""
    def disc(y, prof, m, seg=28, a0=0.0, a1=2 * math.pi, **q):
        k.patch([[(r * math.cos(a), y + o, r * math.sin(a)) for r, o in prof] for a in [a0 + (a1 - a0) * i / seg for i in range(seg + 1)]][::-1], m, vc=True, **q)

    for y in (-0.09, 0.09):
        disc(y, [(0.56, -0.01), (0.56, 0.012), (0.50, 0.012), (0.50, -0.01)], "pcTrim", smooth=True)
        disc(y, [(0.16, -0.01), (0.16, 0.014), (0.05, 0.014), (0.05, 0.03), (0, 0.03)], "pcTrim", smooth=True)
        for i in range(5):
            a = i * 1.25664 + 0.3
            c, s = math.cos(a), math.sin(a)
            w = 0.055
            k.quad(*[(r * c - x * s, y + 0.010, r * s + x * c) for r, x in ((0.14, w), (0.52, w), (0.52, -w), (0.14, -w))][::-1], "pcTrim", vc=True)
    disc(0.0, [(0.43, -0.075), (0.43, 0.075)], "pcFilm", smooth=True)
    disc(0.076, [(0.43, 0), (0.36, 0), (0.29, 0), (0.22, 0), (0.12, 0)], "pcFilm")


def build(K):
    pictures()
    Q = K.quad
    # ---- the room
    db, zc = -2.4, 2.60
    K.lbox(U0, U1, db, F + 0.30, 0.08, 0.15, "conc", "bu", dens=0.7)
    Q((U0, db, 0.15), (U1, db, 0.15), (U1, db, zc), (U0, db, zc), "pcRoom", dens=0.8)
    Q((U0, F, zc), (U0, db, zc), (U1, db, zc), (U1, F, zc), "pcRoom", dens=0.5)
    Q((U0 + 0.1, F, 0.15), (U0 + 0.1, db, 0.15), (U0 + 0.1, db, zc), (U0 + 0.1, F, zc), "pcRoom", dens=0.7)
    Q((U1 - 0.1, db, 0.15), (U1 - 0.1, F, 0.15), (U1 - 0.1, F, zc), (U1 - 0.1, db, zc), "pcRoom", dens=0.7)
    Q((U0, -3.0, 0.1), (U0, F, 0.1), (U0, F, ZE), (U0, -3.0, ZE), "pcDeep", dens=0.6)
    Q((U1, F, 0.1), (U1, -3.0, 0.1), (U1, -3.0, ZE), (U1, F, ZE), "pcDeep", dens=0.6)
    for u in (U0, U1 - 0.26):
        K.lbox(u, u + 0.26, F - 0.10, F, 0.1, zc, "pcDeep", "bu", dens=1.0)
    # the beam the sign stands on
    K.lbox(U0 - 0.06, U1 + 0.06, F - 0.10, 0.42, 2.58, ZE + 0.02, "pcDeep", "b", dens=0.8)
    K.lbox(U0 - 0.10, U1 + 0.10, F - 0.10, 0.50, 2.54, 2.62, "pcTrim", "b", dens=0.8)
    K.lbox(U0 - 0.10, U1 + 0.10, F - 0.10, 0.50, ZE, ZE + 0.07, "pcTrim", "b", dens=0.8)
    # ---- three teeth, each with a tall window by its high side
    wins = []
    for k in range(3):
        ub, ua = U0 + k * TW, U0 + (k + 1) * TW
        e = F + 0.30
        Q((ub, F, ZE), (ua, F, ZE), (ua, F, ZE + 0.002), (ub, F, ZT), "pcDeep", dens=0.8)
        Q((ub, -3.0, ZT), (ub, e, ZT), (ua, e, ZE + 0.06), (ua, -3.0, ZE + 0.06), "zinc", dens=0.6)
        Q((ub, -3.0, ZE), (ub, F, ZE), (ub, F, ZT - 0.05), (ub, -3.0, ZT - 0.05), "curtainW", em=4, es=0.5, dens=0.5)
        for d in (-0.1, -0.8, -1.5, -2.2):
            K.tube((ub - 0.01, d, ZE), (ub - 0.01, d, ZT), 0.022, "pcTrim", 4)
        K.tube((ub - 0.01, F, (ZE + ZT) / 2), (ub - 0.01, -3.0, (ZE + ZT) / 2), 0.018, "pcTrim", 4)
        Q((ub - 0.05, e, ZT - 0.10), (ua, e, ZE - 0.04), (ua, e, ZE + 0.08), (ub - 0.05, e, ZT + 0.04), "pcTrim", dens=1.0)
        Q((ub - 0.05, F, ZT - 0.10), (ua, F, ZE - 0.04), (ua, e, ZE - 0.04), (ub - 0.05, e, ZT - 0.10), "pcTrim", dens=0.7)
        K.lbox(ub - 0.05, ub + 0.06, F, e, ZE, ZT - 0.02, "pcTrim", "b", dens=0.8)
        w0, w1, z0, z1 = ub + 0.20, ub + 0.69, ZE + 0.10, ZE + 0.10 + 0.86
        Q((w0, F + 0.01, z0), (w1, F + 0.01, z0), (w1, F + 0.01, z1), (w0, F + 0.01, z1), "black", dens=1.0)
        for a in ((w0 - 0.05, w0, z0 - 0.05, z1 + 0.05), (w1, w1 + 0.05, z0 - 0.05, z1 + 0.05), (w0, w1, z0 - 0.05, z0), (w0, w1, z1, z1 + 0.05)):
            K.lbox(a[0], a[1], F, F + 0.09, a[2], a[3], "pcCream", "b", vc=True)
        wins.append(K.pt((w0 + w1) / 2, F + 0.04, (z0 + z1) / 2))
    # ---- the sign
    a, b, z0, z1 = 1.25, 7.15, 2.68, 3.44
    K.sign(
        "project-clipper",
        (a, 0.53, z0),
        (b, 0.53, z0),
        (b, 0.50, z1),
        (a, 0.50, z1),
        dens=0.9,
        title="project-clipper",
        line="one long video in, short tall clips out",
        bg="#8dc1e8",
        ink="#0c2338",
        edge="#640906",
    )
    K.lbox(a - 0.04, b + 0.04, 0.42, 0.49, z0 - 0.04, z1 + 0.04, "pcCream", "b", dens=0.5)
    # ---- the rollers the film runs over, on arms from the beam
    df = 0.30
    zr = 2.34
    for u in (6.28, 4.82, 3.36, 1.92):
        zz = zr - 0.19 if u in (4.82, 3.36) else zr - 0.02
        for r, y in ((0.045, 0.0),):
            K.patch([[(u + r * math.cos(t), df - 0.10 + y2, zz + r * math.sin(t)) for y2 in (0, 0.2)] for t in [i / 10 * 2 * math.pi for i in range(11)]][::-1], "pcTin", vc=True, smooth=True)
        ring(K, u, df + 0.10, zz, [(0.055, 0), (0.055, 0.012), (0, 0.016)], "pcTrim", 14)
        K.tube((u, df - 0.12, zz), (u, df - 0.12, 2.56), 0.014, "iron", 5)
    # ---- the reel on its stand
    ur, zu = 6.78, 1.42
    for x in (-0.30, 0.30):
        K.tube((ur + x, df - 0.16, 0.12), (ur, df - 0.16, zu), 0.026, "woodD", 7)
    K.tube((ur - 0.2, df - 0.16, 0.55), (ur + 0.2, df - 0.16, 0.55), 0.020, "woodD", 6)
    K.part("reel", reel, at=(ur, df, zu))
    # ---- the listening machine at the far end: a horn, a red case, a slot the paper comes out of
    um = 1.52
    K.lbox(um - 0.36, um + 0.36, -0.52, 0.10, 0.15, 0.96, "woodD", "bu", dens=0.9)
    K.lbox(um - 0.40, um + 0.40, -0.56, 0.14, 0.96, 1.0, "woodL", "b", dens=0.9)
    K.lbox(um - 0.30, um + 0.30, -0.46, 0.04, 1.0, 1.34, "pcTrim", "", vc=True, gloss=0.5)
    K.lbox(um - 0.23, um + 0.23, 0.04, 0.055, 1.05, 1.085, "black", "b", vc=True)
    for i in range(4):
        ring(K, um - 0.17 + i * 0.113, 0.04, 1.235, [(0.036, 0), (0.036, 0.018), (0, 0.022)], "pcCream", 12)
    K.tube((um - 0.05, -0.22, 1.34), (um - 0.05, -0.22, 1.50), 0.022, "brass", 8)
    hp = [(0.024, 0.0), (0.032, 0.10), (0.052, 0.20), (0.095, 0.29), (0.165, 0.36), (0.175, 0.37)]
    ax = np.array((0.42, 0.30, 0.86))
    ax /= np.linalg.norm(ax)
    e1 = np.cross(ax, (0, 0, 1.0))
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(ax, e1)
    P0 = np.array((um - 0.05, -0.22, 1.49))
    g = [[tuple(P0 + ax * y + (e1 * math.cos(t) + e2 * math.sin(t)) * r) for r, y in hp] for t in [i / 18 * 2 * math.pi for i in range(19)]]
    K.patch(g, "brass", vc=True, smooth=True)
    K.patch(g[::-1], "brass", vc=True, smooth=True)
    # ---- the bench, with three stands
    K.lbox(2.25, 6.10, -0.72, -0.08, 0.86, 0.92, "woodL", "", dens=0.9)
    for u in (2.35, 4.15, 5.95):
        K.lbox(u - 0.04, u + 0.04, -0.16, -0.10, 0.15, 0.86, "woodD", "u", dens=0.5)
    K.lbox(2.39, 5.91, -0.14, -0.12, 0.56, 0.84, "pcDeep", "b", dens=0.8)
    for u in ST:
        K.lbox(u - 0.16, u + 0.16, -0.46, -0.28, 0.92, 0.955, "iron", "", vc=True)
        K.tube((u, -0.40, 0.95), (u, -0.40, 1.70), 0.012, "steel", 5)
        K.lbox(u - 0.05, u + 0.05, -0.40, -0.35, 0.97, 1.015, "brass", "", vc=True)
    # scissors, a pot of pencils, offcuts, two tins
    for s in (-1, 1):
        K.tube((3.70 + s * 0.05, -0.36, 0.93), (3.70 - s * 0.03, -0.48, 0.93), 0.008, "steel", 4)
        ring2(K, 3.70 + s * 0.065, -0.325, 0.93, 0.026, 0.007, "pcTrim")
    K.lathe((4.82, -0.24, 0.92), [(0.045, 0), (0.05, 0.10), (0.043, 0.10), (0.04, 0.02), (0, 0.02)], "pcCream", 10)
    for i in range(4):
        K.tube((4.82, -0.24, 0.95), (4.79 + i * 0.022, -0.25 + i * 0.01, 1.12), 0.006, ["g1", "g3", "black", "g2"][i], 4)
    tin(K, 5.86, -0.42, 0.92, 0.13)
    tin(K, 5.85, -0.41, 0.97, 0.13, "pcTrim")
    for i in range(7):  # offcuts on the floor
        u, d, t = R.uniform(2.6, 5.7), R.uniform(-0.02, 0.22), R.uniform(0, 3)
        c, s = math.cos(t) * 0.07, math.sin(t) * 0.05
        K.quad((u - c, d - s, 0.155), (u - c + s, d - s + c, 0.155), (u + c + s, d + s + c, 0.157), (u + c, d + s, 0.157), "pcFilm", vc=True)
    # ---- two quiet shelves of film tins, low and with room between them: the film in front is what you look at
    for z, row in ((0.98, ((1.5, 3), (2.75, 2), (3.2, 4), (4.75, 3), (5.9, 2))), (1.52, ((2.35, 2), (4.95, 3), (5.4, 1)))):
        K.lbox(U0 + 0.15, U1 - 0.15, db + 0.02, db + 0.42, z - 0.04, z, "woodD", "b", dens=0.6)
        for u, n in row:
            for q in range(n):
                tin(K, u + R.uniform(-0.01, 0.01), db + 0.21, z + q * 0.054, 0.165, "pcTrim" if (u, q) == (3.2, 2) else "pcTin")
    # ---- the cutter
    K.mesh(cutter(), (3.56, -1.00, 0.08), 0.0, 1.06, name="cutter")
    # ---- lamps
    for u in (2.6, 4.6, 6.2):
        K.light("A", (u, -0.75, 2.52), 20, kind="AREA", size=(0.25, 1.1))
        K.lbox(u - 0.55, u + 0.55, -0.80, -0.70, 2.575, 2.60, "enamel", "", vc=True, em=4, es=0.5)
    K.light("A", (4.2, 0.32, 2.18), 13, kind="AREA", size=(0.1, 4.8))  # what falls out of the film
    K.light("A", (4.2, 1.5, 2.9), 30, 0.25)
    for k in range(3):
        K.light("A", (U0 + k * TW + 0.45, 0.75, ZE + 0.55), 6, 0.12)
    K.light("A", (5.9, 1.5, 1.6), 14, 0.25)
    # the pressure lamp
    ul, dl = 4.82, -0.62
    K.tube((ul, dl, 1.98), (ul, dl, 2.60), 0.008, "iron", 4)
    K.lathe((ul, dl, 1.62), [(0.09, 0), (0.095, 0.05), (0.06, 0.08), (0.05, 0.10)], "brass", 14)
    K.lathe((ul, dl, 1.72), [(0.05, 0), (0.062, 0.03), (0.062, 0.12), (0.05, 0.14)], "glass", 14, em=5, es=3.0)
    K.lathe((ul, dl, 1.86), [(0.15, 0), (0.05, 0.05), (0.05, 0.10), (0, 0.12)], "pcSky", 16)
    K.light("B", (ul, dl + 0.12, 1.70), 34, 0.06)
    # ---- outside
    H.poster(K, "pcposter", U1 - 0.02 - 0.26 + 0.02, 1.55, 0.24, 0.18, F + 0.008, 0.0)
    for x in (0, 0.36):  # a ladder up to the windows
        K.tube((7.72 + x, 0.55, 0.1), (7.60 + x, -0.05, 3.75), 0.022, "woodL", 6)
    for i in range(11):
        t = (i + 0.6) / 11.5
        K.tube((7.72 - 0.12 * t, 0.55 - 0.6 * t, 0.1 + 3.65 * t), (8.08 - 0.12 * t, 0.55 - 0.6 * t, 0.1 + 3.65 * t), 0.015, "woodL", 5)
    K.lbox(5.55, 6.10, 0.50, 0.86, 0.1, 0.42, "woodL", "u", dens=0.8)
    for i in range(3):
        tin(K, 5.82, 0.68, 0.42 + i * 0.052, 0.15, ["pcTin", "pcTrim", "pcTin"][i])
    K.pot(0.45, 0.35, 0.14, 0.26, 0)
    K.pot(0.78, 0.62, 0.12, 0.22, 0)
    H.sandal(K, 3.9, 0.80, 0.3, 0.1, "g1")
    H.sandal(K, 4.04, 0.83, 0.2, 0.1, "g1")
    K.META.update(
        reel=K.pt(ur, df, zu),
        path=[K.pt(u, df, z) for u, z in ((ur + 0.05, zu + 0.45), (6.33, zr), (1.90, zr), (1.60, 1.42))],
        stands=[K.pt(u, -0.36, 1.40) for u in ST],
        wins=wins,
        paper=K.pt(um, 0.062, 1.065),
        horn=K.pt(um + 0.12, -0.10, 1.82),
        lampB=K.pt(ul, dl, 1.79),
        bench=K.pt(3.70, -0.40, 0.955),
        ears=[K.pt(4.2, 0.3, 1.2), K.pt(4.2, 0.3, 2.2)],
    )


def ring2(K, u, d, z, r, t, m):
    p = [(u + r * math.cos(a), d + r * math.sin(a), z) for a in [i / 8 * 2 * math.pi for i in range(9)]]
    for a, b in zip(p, p[1:]):
        K.tube(a, b, t, m, 4)


def ring(K, u, d, z, prof, mat, seg=18):
    """a round fitting on an upright face: prof is (radius, how far out)"""
    g = [[(u + r * math.cos(a), d + o, z + r * math.sin(a)) for r, o in prof] for a in [i / seg * 2 * math.pi for i in range(seg + 1)]]
    K.patch(g, mat, vc=True, smooth=True)

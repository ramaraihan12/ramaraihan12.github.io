"""shop-support-bot: a coffee bean shop with a mill on the counter that answers customers, and a person at the back.
A = the shop's lamps (street power), B = the lamp over the person's ledger. What moves is in parts(), see the end."""

import math
import numpy as np
import houses as H, lib, sdf, signs
from kit import R
from places.webhook_inbox import parts, tex
from sdf import SK, Body, face, hexc, join

lib.MAT.update(
    wallKopi=("#8a4526", "#6d3219", 1.6, 0.7, 0.5, 0.5, 0.0),
    wallKrem=("#e9cf9f", "#c9a873", 1.6, 0.5, 0.5, 0.4, 0.0),
    wallRuang=("#9db292", "#7f9778", 1.4, 0.4, 0.3, 0.4, 0.0),
    awnO=("#e8792a", "#cf6420", 3, 0, 0.3, 0.2, 0.2),
    awnC=("#f2e3c2", "#dcc79c", 3, 0, 0.3, 0.2, 0.2),
    walnut=("#6a371c", "#4c2411", 4, 0.2, 0.2, 0.4, 0.35),
    marble=("#e8e2d2", "#c9bfa9", 2, 0, 0, 0.1, 0.6),
    copper=("#b8683a", "#8f4a26", 6, 0, 0.1, 0, 0.8),
    kopi=("#3a2113", "#22120a", 30, 0, 0, 0.8, 0.3),
    goni=("#b99c6c", "#93764a", 26, 0.2, 0.1, 1.0, 0.0),
)


def folk(top="#c9b98c", low="#2c3444", head="hair", hcol="#1b1714", RA=((0.235, 0.06, 1.12), (0.20, 0.24, 1.05)), LA=None,
         sleeve="long", apron=None, legs=True, skirt=False, grey=None, tuck=False, lip="#8a5647", girth=1.0, skin=SK, lod=0.68):  # fmt: skip
    """an ordinary person, 1.70 m, facing +y. RA and LA are (elbow, palm); LA is RA's mirror unless it is given"""
    fd = lambda P: 0.004 * np.sin(P[..., 0] * 44 + P[..., 2] * 21) * np.sin(P[..., 2] * 13 + P[..., 1] * 30 + 1)
    shade = lambda q: (lambda P: hexc(q) * (1 + 0.13 * np.sin(P[:, 0] * 42 + P[:, 2] * 17))[:, None])
    LA = LA or tuple((-x, y, z) for x, y, z in RA)
    RA, LA = [tuple(np.array(q, float) for q in a) for a in (RA, LA)]
    s, g, k, h = Body(), Body(), Body(), Body()
    T, W = shade(top), 0.158 * girth
    s.ell((0, 0, 1.17), (W, 0.108 * girth, 0.23), T, 0.05, fd).ell((0, 0.004, 0.99), (0.150 * girth, 0.112 * girth, 0.15), T, 0.05, fd)
    s.cap((-0.125, -0.004, 1.355), (0.125, -0.004, 1.355), 0.058, 0.058, T, 0.05, fd).collar(-0.001, 1.437, 0.0595, 0.08, T)
    if not tuck:
        s.ell((0, 0.004, 0.90), (0.166 * girth, 0.124 * girth, 0.085), T, 0.04, fd)
        if not apron:
            s.hem(0.84 if skirt else 0.81, 0.92, 0.028 if skirt else 0.012)
    for x, (e, p) in ((-1, LA), (1, RA)):
        sh = np.array((x * 0.168, -0.004, 1.335))
        s.cap(sh, sh + (e - sh) * (1 if sleeve == "long" else 0.72), 0.052, 0.050, T, 0.03, fd)
        f = (p - e) / np.linalg.norm(p - e)
        if sleeve == "long":
            s.cap(e, p - f * 0.075, 0.045, 0.036, T, 0.03, fd)
        else:
            k.cap(sh + (e - sh) * 0.6, e, 0.039, 0.036, skin, 0.01).cap(e, p - f * 0.05, 0.037, 0.027, skin, 0.02)
        k.cap(p - f * 0.10, p - f * 0.03, 0.026, 0.025, skin, 0.01).ell(p, (0.034, 0.040, 0.026), skin, 0.018)
        sd = np.cross(f, (0, 0, 1.0))
        sd /= np.linalg.norm(sd) + 1e-6
        for q in (-1.4, -0.45, 0.45, 1.4):
            k.cap(p + f * 0.028 + sd * q * 0.015, p + f * 0.075 + sd * q * 0.016 - (0, 0, 0.010), 0.0095, 0.0082, skin, 0.006)
        k.cap(p - sd * x * 0.028, p + f * 0.036 - sd * x * 0.042, 0.011, 0.009, skin, 0.008)
    L = shade(low)
    if apron and not legs:
        g.ell((0, 0, 0.78), (0.155, 0.118, 0.24), L, 0.04, fd)
    if legs:
        g.ell((0, -0.004, 0.86), (0.158, 0.120, 0.12), L, 0.04, fd)
        for x in (-1, 1):
            if skirt:
                g.cap((x * 0.07, 0, 0.84), (x * 0.075, 0.01, 0.16), 0.086, 0.115, L, 0.09, fd)
            else:
                g.cap((x * 0.082, 0, 0.84), (x * 0.092, 0.018, 0.48), 0.082, 0.062, L, 0.03, fd).cap(
                    (x * 0.092, 0.018, 0.48), (x * 0.098, -0.008, 0.10), 0.060, 0.052, L, 0.03, fd
                )
            k.ell((x * 0.098, 0.05, 0.042), (0.044, 0.122, 0.036), "#2a201b", 0.02)
    z = 1.595
    hj = lambda P: hexc(hcol) * (1 + 0.28 * np.sin(P[:, 0] * 40 + P[:, 1] * 30 + P[:, 2] * 12))[:, None]
    hf = lambda P: 0.0035 * np.sin(P[..., 0] * 40 + P[..., 1] * 30 + P[..., 2] * 12)
    ms = []
    if head == "hijab":
        j = Body().ell((0, -0.005, 1.395), (0.150, 0.122, 0.120), hj, 0.05, hf).ell((0, -0.012, z + 0.013), (0.092, 0.107, 0.120), hj, 0.05, hf)
        j.ell((0, 0.035, z - 0.088), (0.068, 0.072, 0.06), hj, 0.04, hf)
        j.hole((0, 0.112, z - 0.012), (0.061, 0.110, 0.092))
        ms.append(j.mesh(0.0105, int(1700 * lod)))
    else:
        h.cap((0, -0.01, 1.40), (0, 0.012, 1.51), 0.049, 0.049, skin, 0.02)
        h.ell((0, -0.012, z + 0.024), (0.0785, 0.090, 0.084), hcol, 0.008)
        if head == "bun":
            h.ell((0, -0.112, z + 0.02), (0.048, 0.040, 0.046), hcol, 0.02).ell((0, -0.03, z - 0.02), (0.079, 0.072, 0.075), hcol, 0.02)
    face(h, 0.025, z, brow="#241c18", lip=lip, grey=grey)
    if head == "peci":
        h.drum((0, 0.012, z + 0.092), (0.0815, 0.0985), 0.043, hcol, 0.004, 0.010)
    ms += [s.mesh(0.0145, int(1600 * lod)), k.mesh(0.0078, int(1900 * lod)), h.mesh(0.0072, int(2500 * lod))] + ([g.mesh(0.0165, int(1000 * lod))] if legs or apron else [])
    J = lambda a: dict(elbow=tuple(a[0]), hand=tuple(a[1]))
    leg = ((0.082, 0, 0.84), (0.092, 0.018, 0.48), (0.098, -0.008, 0.09)) if legs else (None,) * 3
    m = join(*ms, rig=sdf.rig((0.168, -0.004, 1.335), None, None, *leg, L=J(LA), R=J(RA), waist=(0, 0, 0.93)))
    return cut_apron(m, apron, W, girth) if apron else m


def cut_apron(m, col, W, girth):
    """a bib apron cut from flat cloth and laid on the shirt, a finger thick, so its edges are clean lines"""
    ells = [((0, 1.17), (W, 0.108 * girth, 0.23)), ((0.004, 0.99), (0.150 * girth, 0.112 * girth, 0.15)), ((0.004, 0.90), (0.166 * girth, 0.124 * girth, 0.085))]

    def skin(a, z, out):
        r = 0
        for (cy, cz), (rx, ry, rz) in ells:
            f = max(0.0, 1 - ((z - cz) / rz) ** 2) ** 0.5
            r = max(r, f / math.hypot(math.sin(a) / rx, math.cos(a) / ry) if f else 0)
        return (math.sin(a) * (r + out), math.cos(a) * (r + out) + 0.003, z)

    zs = [1.290, 1.24, 1.19, 1.145, 1.115, 1.085, 1.04, 0.99, 0.94, 0.89, 0.84]
    wide = [0.54, 0.57, 0.60, 0.66, 0.86, 1.16, 1.22, 1.24, 1.25, 1.25, 1.25]
    n, V = 12, []
    for z, w in zip(zs, wide):
        for i in range(-1, n + 2):  # the outermost ones turn in to the shirt
            V.append(skin(w * (min(max(i, 0), n) / n * 2 - 1), z, 0.017 if 0 <= i <= n else 0.0))
    V = [skin(0.54 * (min(max(i, 0), n) / n * 2 - 1), 1.291, 0.0) for i in range(-1, n + 2)] + V
    q = n + 3
    F = [t for j in range(len(zs)) for i in range(q - 1) for a in [j * q + i] for t in ((a, a + q, a + 1), (a + 1, a + q, a + q + 1))]
    V, F = np.array(V, float), np.array(F)
    c = hexc(col) * (1 + 0.05 * np.sin(V[:, 0] * 38 + V[:, 2] * 9))[:, None]
    e = V[F[len(F) // 2]]
    if np.cross(e[1] - e[0], e[2] - e[0])[1] < 0:
        F = F[:, ::-1]
    t = np.clip((V[:, 2] - 0.83) / 0.26, 0, 1)
    J = np.c_[np.ones(len(V)), np.zeros(len(V)), np.round(t * t * (3 - 2 * t) * 255)].astype(int)
    o = type(m)((np.concatenate([m[0], V]), np.concatenate([m[1], F + len(m[0])]), np.concatenate([m[2], c])))
    o.rig, o.skull, o.J = m.rig, m.skull, np.concatenate([m.J, J])
    return o


def tegel():
    """cement floor tiles: four-petal pattern in cream, petrol and rust, with a border"""
    n, m, q = 22, 12, 46
    im, d = signs.new(n * q, m * q, (228, 208, 168))
    P, C, T = (36, 92, 96), (228, 208, 168), (170, 74, 36)
    for i in range(n):
        for j in range(m):
            x, y = i * q, j * q
            if i in (0, n - 1) or j in (0, m - 1):
                d.rectangle((x, y, x + q, y + q), fill=P)
                d.polygon([(x + q / 2, y + 7), (x + q - 7, y + q / 2), (x + q / 2, y + q - 7), (x + 7, y + q / 2)], fill=C)
                continue
            for a in (0, 1):
                for b in (0, 1):
                    X, Y = x + a * q, y + b * q
                    d.ellipse((X - q * 0.42, Y - q * 0.42, X + q * 0.42, Y + q * 0.42), fill=T if (i + a + j + b) % 2 else P)
                    d.ellipse((X - q * 0.27, Y - q * 0.27, X + q * 0.27, Y + q * 0.27), fill=C)
                    d.ellipse((X - q * 0.12, Y - q * 0.12, X + q * 0.12, Y + q * 0.12), fill=P)
            d.polygon([(x + q / 2, y + q * 0.30), (x + q * 0.70, y + q / 2), (x + q / 2, y + q * 0.70), (x + q * 0.30, y + q / 2)], fill=T)
    for i in range(n + 1):
        d.line((i * q, 0, i * q, m * q), fill=(120, 98, 70), width=2)
    for j in range(m + 1):
        d.line((0, j * q, n * q, j * q), fill=(120, 98, 70), width=2)
    signs.save(signs.wear(im, 260), "tegel")


C, HALF, F = 4.3, 3.35, 0.15  # the middle of the front, half its width, and how far it stands out


def gable(x):
    x = abs(x)
    if x > 2.85:
        return 3.32
    if x > 2.25:
        t = (2.85 - x) / 0.60
        return 3.32 + 0.86 * (1 - math.sqrt(max(0, 1 - t * t)))
    if x > 1.62:
        return 4.24
    return 4.24 + 0.58 * math.sqrt(max(0, 1 - (x / 1.62) ** 2)) ** 1.15


def sack(K, u, d, r=0.26, h=0.62, z=0.14, fill="kopi"):
    """a jute sack that has slumped: rather square, creased, its mouth rolled down"""
    n, t = 18, R.uniform(0, 6)
    prof = [(0.86, 0), (1.10, 0.10), (1.17, 0.32), (1.10, 0.62), (0.96, 0.84), (1.02, 0.90), (1.10, 0.94), (1.06, 1.0), (0.92, 0.985), (0.88, 0.90)]
    g = []
    for i in range(n, -1, -1):  # u,d is a left-handed frame on this side of the road
        a = 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        sq = (abs(c) ** 3.2 + abs(s) ** 3.2) ** (-1 / 3.2)
        fold = lambda k: 1 + 0.045 * math.sin(5 * a + t + k * 4) * math.sin(math.pi * min(1, k * 1.1)) + 0.03 * math.sin(9 * a + t * 2) * k
        g.append([(u + r * q * sq * c * fold(k), d + r * 0.86 * q * sq * s * fold(k), z + h * k * (1 + 0.05 * math.sin(2 * a + t) * k)) for q, k in prof])
    K.patch(g, "goni", vc=True, smooth=True)
    K.lathe((u, d, z + h * 0.88), [(r * 0.95, 0), (r * 0.6, 0.05), (0, 0.075)], fill, 12)


def jar(K, u, d, z, r=0.075, h=0.24, fill=0.75, mat="kopi"):
    K.lathe((u, d, z), [(0, 0), (r, 0), (r, h * fill)], mat, 8)
    K.lathe((u, d, z + h * fill), [(r, 0), (r, h * (1 - fill)), (r * 0.8, h * (1 - fill) + 0.02)], "glass", 8)
    K.lathe((u, d, z + h + 0.02), [(r * 0.86, 0), (r * 0.86, 0.03), (0.02, 0.035), (0.02, 0.06), (0, 0.062)], "copper", 8)


def lamp(K, u, d, z, top, ch, w, em, r=0.19, mat="awnO"):
    K.tube((u, d, z + 0.16), (u, d, top), 0.007, "black", 3)
    K.lathe((u, d, z), [(r, 0), (r * 0.92, 0.035), (r * 0.36, 0.12), (r * 0.16, 0.19)], mat, 16)
    K.lathe((u, d, z), [(r * 0.16, 0.18), (r * 0.34, 0.115), (r * 0.90, 0.032), (r * 0.99, 0.0)][::-1][::-1], "white", 16)
    K.lathe((u, d, z - 0.01), [(0, 0), (0.045, 0.015), (0.05, 0.05), (0.025, 0.10)], "bulb", 9, em=em, es=9)
    K.light(ch, (u, d, z - 0.07), w, 0.06)


BOT = (3.72, -0.86)  # where the mill stands on the counter
YAW = -0.46
TOP = 1.05


def turned(K, u, d, yaw):
    o, c, s = K.tf, math.cos(yaw), math.sin(yaw)
    K.tf = lambda x, y, z: o(u + x * c - y * s, d + x * s + y * c, z)
    return o


def bot(K):
    """an old counter mill in orange enamel: hopper for a hat, two lamps for eyes, a slot for a mouth. The wheel behind it is a loose part"""
    o = turned(K, *BOT, YAW)
    K.lbox(-0.23, 0.23, -0.20, 0.20, TOP, TOP + 0.05, "walnut", "u", vc=True)
    K.lathe((0, 0, TOP + 0.05), [(0.205, 0), (0.205, 0.03), (0.17, 0.06), (0.150, 0.20), (0.142, 0.30), (0.16, 0.36), (0.12, 0.38)], "awnO", 20)
    for z, r in ((0.065, 0.196), (0.345, 0.163)):
        K.lathe((0, 0, TOP + 0.05 + z), [(r, -0.008), (r + 0.010, 0), (r, 0.008)], "brass", 20)
    K.lbox(-0.105, 0.105, 0.10, 0.168, TOP + 0.17, TOP + 0.30, "copper", "bu", vc=True)  # the mouth
    K.lbox(-0.080, 0.080, 0.150, 0.171, TOP + 0.215, TOP + 0.250, "black", "bu", vc=True)
    z = TOP + 0.60
    K.lathe((0, 0, z), [(0.225 * math.cos(a), 0.215 * math.sin(a)) for a in [-1.15 + i * 0.23 for i in range(11)]], "awnO", 22)
    K.lathe((0, 0, z - 0.005), [(0.222, -0.010), (0.234, 0), (0.222, 0.010)], "brass", 22)
    for x in (-1, 1):  # eye sockets: rings that look forward
        for r0, r1, y0, y1, m in ((0.076, 0.082, 0.14, 0.235, "brass"), (0.082, 0.066, 0.235, 0.238, "brass")):
            g = []
            for i in range(17):
                a = i * math.pi / 8
                g.append([(x * 0.088 + r * math.cos(a), y, z + 0.035 + r * math.sin(a)) for r, y in ((r0, y0), (r1, y1))])
            K.patch(g[::-1], m, vc=True, smooth=True)
        K.tube((x * 0.142, 0.215, z + 0.135), (x * 0.040, 0.232, z + 0.120 + 0.008), 0.011, "brass", 5)
    K.lathe((0, 0, z + 0.195), [(0.075, 0), (0.075, 0.03), (0.10, 0.05), (0.205, 0.215), (0.215, 0.225), (0.200, 0.222), (0.185, 0.20)], "copper", 20)
    K.lathe((0, 0, z + 0.375), [(0.185, 0), (0.12, 0.03), (0, 0.05)], "kopi", 14)
    K.tube((0, -0.10, z), (0, -0.215, z), 0.035, "iron", 8)
    K.META["wheel"] = K.pt(0, -0.215, z)
    K.META["eyes"] = [K.pt(-0.088, 0.222, z + 0.035), K.pt(0.088, 0.222, z + 0.035)]
    K.META["mouth"] = K.pt(0, 0.19, TOP + 0.235)
    K.META["face"] = K.pt(0, 1.2, z)
    K.META["fwd"] = [round(b - a, 4) for a, b in zip(K.pt(0, 0, 0), K.pt(0, 1, 0))]
    K.META["rgt"] = [round(b - a, 4) for a, b in zip(K.pt(0, 0, 0), K.pt(1, 0, 0))]
    K.tf = o


def build(K):
    tegel()
    tex("laci", 8, 8, (90, 50, 26), [])
    tex("papan", 420, 560, (34, 40, 36), [("BIJI KOPI", 74, 74, (246, 232, 200)), ("Gayo", 190, 62, (255, 190, 110)), ("Toraja", 270, 62, (240, 232, 214)),
        ("Kintamani", 350, 62, (255, 190, 110)), ("Bajawa", 430, 62, (240, 232, 214)), ("digiling di sini", 510, 40, (170, 200, 180))], (170, 110, 60), 40)  # fmt: skip
    a0, a1 = C - HALF, C + HALF
    hole = (1.55, 0.14, 5.50, 2.66)
    # ---- the front
    K.wall(a0, a1, 0.10, 3.05, F, "wallKopi", [hole], rev=0.22, dens=0.7)
    N = 56
    P = []
    for i in range(N + 1):
        x = -HALF + 2 * HALF * i / N
        P.append((C + x, gable(x)))
    for x in (-2.85, 2.85, -2.25, 2.25, -1.62, 1.62):
        P.append((C + x, gable(x)))
    P.sort()
    K.patch([[(u, F, 3.05), (u, F, (3.05 + z) / 2), (u, F, z)] for u, z in P], "wallKopi", dens=0.7)
    cop = [(u, z) for u, z in P]
    K.patch([[(u, F - 0.24, z + 0.02), (u, F - 0.24, z + 0.10), (u, F + 0.10, z + 0.10), (u, F + 0.10, z + 0.01), (u, F, z - 0.03)] for u, z in cop][::-1], "wallKrem", dens=0.9)
    for u, z0 in ((a0, 0), (a1, 1)):
        q = [(u, -3.6, 0), (u, F, 0), (u, F, 3.32), (u, -3.6, 3.32)]
        K.quad(*(q if z0 == 0 else [q[1], q[0], q[3], q[2]]), "wallKopi", dens=0.22)
    K.quad((a0 - 0.2, 0.0, 3.25), (a1 + 0.2, 0.0, 3.25), (a1 + 0.2, -2.0, 4.15), (a0 - 0.2, -2.0, 4.15), "tile", dens=0.15)
    # pilasters with a base and a capital, and urns over them
    for u in (a0 - 0.03, a1 - 0.55):
        K.lbox(u, u + 0.58, F, F + 0.10, 0.10, 2.92, "wallKrem", "bu", dens=1.0)
        for z, h, k in ((0.10, 0.42, 0.05), (0.52, 0.05, 0.075), (2.62, 0.05, 0.04), (2.86, 0.07, 0.06), (2.93, 0.10, 0.10)):
            K.lbox(u - k, u + 0.58 + k, F, F + 0.10 + k, z, z + h, "wallKrem" if z > 0.3 else "wallKopi", "b", dens=0.8)
        for q in (0.17, 0.29, 0.41):
            K.lbox(u + q - 0.022, u + q + 0.022, F + 0.10, F + 0.112, 0.66, 2.52, "wallKopi", "b", dens=0.6)
        m = u + 0.29
        K.lathe((m, F - 0.07, 3.42), [(0.10, 0), (0.12, 0.03), (0.05, 0.08), (0.05, 0.12), (0.15, 0.22), (0.17, 0.34), (0.12, 0.40), (0.14, 0.43), (0, 0.44)], "wallKrem", 14)
    K.lbox(a0 - 0.06, a1 + 0.06, F, F + 0.13, 3.03, 3.12, "wallKrem", "b", dens=0.8)
    for x in (-1.93, 1.93):
        K.lathe((C + x, F - 0.07, 4.34), [(0.09, 0), (0.05, 0.04), (0.10, 0.10), (0.115, 0.17), (0.08, 0.25), (0, 0.28)], "wallKrem", 12)
    # a coffee cherry sprig in plaster under the arch
    m = (C, F + 0.02, 4.50)
    ring = [(C + 0.20 * math.cos(i * math.pi / 12), F + 0.02, 4.50 + 0.20 * math.sin(i * math.pi / 12)) for i in range(25)]
    [K.tube(p, q, 0.022, "wallKrem", 5) for p, q in zip(ring, ring[1:])]
    for s in (-1, 1):
        g = []
        for i in range(13):  # the two halves of a bean
            a = math.pi * i / 12
            g.append([(C + s * (0.012 + 0.085 * math.sin(a) * k), F + 0.01 + 0.05 * math.sqrt(max(0, 1 - k * k)) * math.sin(a), 4.50 - 0.125 * math.cos(a)) for k in (0, 0.5, 0.85, 1.0)])
        K.patch(g if s < 0 else g[::-1], "awnO", vc=True, smooth=True)
    # the sign
    s0, s1, z0, z1 = C - 2.06, C + 2.06, 3.22, 4.14
    K.sign("shop-support-bot", (s0, F + 0.075, z0), (s1, F + 0.075, z0), (s1, F + 0.075, z1), (s0, F + 0.075, z1), dens=0.95,
           title="shop-support-bot", line="answers customers, or fetches a person", bg="#3d190c", ink="#ffe8c6", edge="#ffc27a")  # fmt: skip
    K.lbox(s0 - 0.05, s1 + 0.05, F, F + 0.07, z0 - 0.05, z1 + 0.05, "wallKrem", "b", dens=0.6)
    for x in (-1.3, 0, 1.3):
        K.tube((C + x, F + 0.02, 4.21), (C + x, F + 0.62, 4.40), 0.013, "iron", 5)
        K.lathe((C + x, F + 0.64, 4.28), [(0.12, 0), (0.05, 0.09), (0.02, 0.13)], "awnO", 12)
        K.lathe((C + x, F + 0.64, 4.26), [(0, 0), (0.04, 0.01), (0.05, 0.05)], "bulb", 8, em=4, es=4)
        K.light("A", (C + x, F + 0.66, 4.21), 9, 0.05)
    # the awning
    w0, w1, n = 1.40, 7.20, 21
    e0, e1, y1, z2 = F, 2.99, F + 0.95, 2.66
    for i in range(n):
        u, v = w0 + (w1 - w0) * i / n, w0 + (w1 - w0) * (i + 1) / n
        mt = "awnO" if i % 2 == 0 else "awnC"
        K.patch([[(x, e0 + (y1 - e0) * t, e1 + (z2 - e1) * t - 0.05 * math.sin(math.pi * t)) for t in (0, 0.33, 0.67, 1)] for x in (v, u)], mt, dens=0.7)
        K.patch([[(u + (v - u) * q, y1 + 0.004, z2 - 0.10 - 0.085 * math.sin(math.pi * q)), (u + (v - u) * q, y1 + 0.004, z2)] for q in (0, 0.2, 0.5, 0.8, 1)], mt, vc=True)
        K.patch([[(x, e0 + (y1 - e0) * t, e1 + (z2 - e1) * t - 0.05 * math.sin(math.pi * t) - 0.008) for t in (0, 0.33, 0.67, 1)] for x in (u, v)], mt, dens=0.25)
    for u in (w0 + 0.06, w1 - 0.06):
        K.tube((u, F, 2.35), (u, y1 - 0.03, z2 - 0.02), 0.012, "iron", 5)
    K.META["drip"] = [K.pt(w0, y1 + 0.01, z2 - 0.18), K.pt(w1, y1 + 0.01, z2 - 0.18)]
    # ---- the room
    r0, r1, rb, top = 1.12, 7.48, -3.35, 3.02
    K.quad((r0, F, 0.142), (r1, F, 0.142), (r1, rb, 0.142), (r0, rb, 0.142), "img:tegel", dens=0.75)
    K.lbox(1.55, 7.05, F, F + 0.22, 0.10, 0.142, "marble", "bu")
    K.quad((r0, rb, 0.14), (r1, rb, 0.14), (r1, rb, top), (r0, rb, top), "wallRuang", dens=0.45)
    K.quad((r0, F - 0.22, 0.14), (r0, rb, 0.14), (r0, rb, top), (r0, F - 0.22, top), "wallRuang", dens=0.6)
    K.quad((r1, rb, 0.14), (r1, F - 0.22, 0.14), (r1, F - 0.22, top), (r1, rb, top), "wallRuang", dens=0.2)
    K.quad((r0, rb, top), (r1, rb, top), (r1, F - 0.22, top), (r0, F - 0.22, top), "white", dens=0.25)
    for i in range(6):  # ceiling beams
        u = r0 + 0.5 + i * 1.08
        K.lbox(u, u + 0.09, rb, F - 0.22, top - 0.12, top, "walnut", "bt", dens=0.4)
    K.lbox(r0, r1, rb, rb + 0.03, 0.14, 0.92, "walnut", "bu", dens=0.6)
    K.lbox(r0, r0 + 0.03, rb, F - 0.22, 0.14, 0.92, "walnut", "lu", dens=0.6)
    # the order cabinet: small drawers from the counter's height up
    k0, k1, kz, kh = 2.86, 5.18, 0.96, 1.62
    kd = rb + 0.40
    K.lbox(k0 - 0.06, k1 + 0.06, rb, kd - 0.02, 0.14, kz + kh + 0.06, "walnut", "bu", dens=0.8)
    K.lbox(k0 - 0.12, k1 + 0.12, rb, kd + 0.06, kz + kh + 0.06, kz + kh + 0.13, "walnut", "b", dens=0.6)
    nu, nz = 8, 6
    du, dz = (k1 - k0) / nu, kh / nz
    pick = (4, 3)
    for i in range(nu):
        for j in range(nz):
            u, z = k0 + i * du, kz + j * dz
            c = R.choice(["#8a4d27", "#7d4522", "#94552c", "#743f1f"])
            if (i, j) == pick:
                K.lbox(u + 0.012, u + du - 0.012, kd - 0.02, kd - 0.015, z + 0.012, z + dz - 0.012, "black", "b", vc=True)
                K.META["drawer"] = K.pt(u + du / 2, kd, z + dz / 2)
                continue
            K.lbox(u + 0.012, u + du - 0.012, kd - 0.02, kd, z + 0.012, z + dz - 0.012, "walnut", "blru", vc=True, col=c)
            K.quad((u + du / 2 - 0.055, kd + 0.002, z + dz * 0.56), (u + du / 2 + 0.055, kd + 0.002, z + dz * 0.56), (u + du / 2 + 0.055, kd + 0.002, z + dz * 0.80), (u + du / 2 - 0.055, kd + 0.002, z + dz * 0.80), "g4", vc=True)
            x, y = u + du / 2, z + dz * 0.30
            K.quad((x - 0.018, kd + 0.012, y - 0.018), (x + 0.018, kd + 0.012, y - 0.018), (x + 0.012, kd + 0.020, y + 0.016), (x - 0.012, kd + 0.020, y + 0.016), "brass", vc=True)
    # shelves of packed beans to the right of it, the origins board, sacks on the floor
    for z in (1.10, 1.58, 2.06):
        K.lbox(5.36, r1, rb, rb + 0.30, z - 0.035, z, "walnut", "b", dens=0.6)
        u = 5.42
        while u < r1 - 0.2:
            if R.random() < 0.28:
                jar(K, u + 0.09, rb + 0.16, z, 0.075, 0.27, R.uniform(0.5, 0.85))
                u += 0.20
                continue
            c = R.choice(["#c89a5c", "#c89a5c", "#3a2a20", "#e8dcc0", "#b8562a"])
            h = R.uniform(0.27, 0.33)
            K.lbox(u, u + 0.16, rb + 0.06, rb + 0.20, z, z + h, "g4", "blu", vc=True, col=c)
            K.lbox(u + 0.03, u + 0.13, rb + 0.20, rb + 0.204, z + 0.07, z + 0.18, "g4", "blrtu", vc=True, col=R.choice(["#e8792a", "#2a6b6e", "#f0e2c2", "#8a2f1e"]))
            u += 0.18
    H.poster(K, "papan", 6.10, 0.36 + 1.98, 0.66, 0.60, rb + 0.31)
    for u, d, r in ((6.62, -0.55, 0.27), (7.12, -0.85, 0.25), (6.75, -1.25, 0.24)):
        sack(K, u, d, r, R.uniform(0.44, 0.52))
    # ---- the counter
    c0, c1, cf, cb = 1.42, 5.50, -0.55, -1.18
    K.lbox(c0, c1, cb, cf, 0.14, TOP - 0.06, "walnut", "u", dens=0.9)
    K.lbox(c0 - 0.05, c1 + 0.06, cb - 0.04, cf + 0.07, TOP - 0.06, TOP, "marble", "u", dens=1.0)
    K.lbox(c0, c1 + 0.02, cf, cf + 0.03, 0.14, 0.26, "black", "bu", dens=0.6)
    n = 5
    for i in range(n):
        u = c0 + 0.08 + i * (c1 - c0 - 0.04) / n
        w = (c1 - c0 - 0.04) / n - 0.12
        for q in ((u, u + w, 0.36, 0.41), (u, u + w, 0.86, 0.91), (u, u + 0.05, 0.41, 0.86), (u + w - 0.05, u + w, 0.41, 0.86)):
            K.lbox(q[0], q[1], cf, cf + 0.025, q[2], q[3], "walnut", "b", dens=0.7)
        K.quad((u + 0.05, cf + 0.006, 0.41), (u + w - 0.05, cf + 0.006, 0.41), (u + w - 0.05, cf + 0.006, 0.86), (u + 0.05, cf + 0.006, 0.86), "awnO", dens=0.9)
    bot(K)
    # the customer's end: a bell, and the brass post where his slip goes on the wire
    pu, pd = 5.22, -0.98
    K.lathe((pu, pd, TOP), [(0.07, 0), (0.06, 0.02), (0.018, 0.04), (0.016, 0.62), (0.03, 0.64), (0, 0.67)], "brass", 10)
    K.META["post"] = K.pt(pu, pd + 0.02, TOP + 0.60)
    K.lathe((4.98, -0.70, TOP), [(0.055, 0), (0.055, 0.012), (0.048, 0.035), (0.026, 0.055), (0.008, 0.06), (0.008, 0.075), (0, 0.078)], "brass", 12)
    K.META["bell"] = K.pt(4.98, -0.70, TOP + 0.09)
    for i, (u, d) in enumerate(((4.42, -1.02), (4.62, -1.05))):
        jar(K, u, d, TOP, 0.082, 0.26 + 0.05 * i, 0.7, ("kopi", "egg")[i])
    K.lathe((5.02, -1.02, TOP), [(0.055, 0), (0.058, 0.006), (0.022, 0.008), (0.036, 0.055), (0.031, 0.055), (0.027, 0.042), (0, 0.042)], "marble", 10)
    K.META["cup"] = K.pt(5.02, -1.02, TOP + 0.07)
    # the overhead wire: from the mill to the post, the cabinet and the ledger
    mu, md, mz = BOT[0] - 0.02, BOT[1] - 0.12, 2.36
    K.tube((mu, md - 0.20, TOP), (mu, md - 0.20, mz), 0.012, "brass", 6)
    K.tube((mu, md - 0.20, mz), (mu, md, mz), 0.012, "brass", 6)
    K.META["mast"] = K.pt(mu, md, mz - 0.02)
    K.META["cab"] = K.pt(k0 + (pick[0] + 0.5) * du, kd + 0.16, kz + (pick[1] + 0.5) * dz + 0.36)
    # ---- the person's end: a ledger, a balance, hooks for the tickets
    pw = (2.40, -1.66)
    K.META["take"] = K.pt(2.72, -1.40, 1.66)
    K.lbox(2.06, 2.50, -1.10, -0.80, TOP, TOP + 0.03, "g4", "u", vc=True, col="#efe6cf")
    K.lbox(2.04, 2.52, -1.12, -0.78, TOP, TOP + 0.015, "walnut", "u", vc=True, col="#7d2a18")
    for i in range(6):
        K.lbox(2.10, 2.25 if i % 2 else 2.22, -1.06 + i * 0.045, -1.052 + i * 0.045, TOP + 0.03, TOP + 0.0315, "black", "u", vc=True, col="#5a5248")
    K.META["ledger"] = [K.pt(2.36, -1.02, TOP + 0.06), K.pt(2.44, -0.92, TOP + 0.06)]
    su, sd = 1.90, -0.92  # a small brass balance
    K.lathe((su, sd, TOP), [(0.075, 0), (0.07, 0.02), (0.014, 0.05), (0.010, 0.34), (0.02, 0.36), (0, 0.38)], "brass", 10)
    K.META["scale"] = K.pt(su, sd, TOP + 0.34)
    jar(K, 1.60, -1.0, TOP, 0.10, 0.30, 0.6)
    K.META["beans"] = K.pt(1.60, -1.0, TOP + 0.24)
    hz = 2.16
    K.lbox(1.24, 2.74, rb, rb + 0.03, hz - 0.13, hz + 0.09, "walnut", "b", dens=0.7)
    hooks = []
    for i in range(7):
        u = 1.36 + i * 0.21
        K.tube((u, rb + 0.03, hz), (u, rb + 0.08, hz + 0.01), 0.007, "brass", 4)
        hooks.append(K.pt(u, rb + 0.07, hz - 0.01))
    K.META["hooks"] = hooks
    K.lbox(1.30, 2.70, rb, rb + 0.26, 1.42, 1.455, "walnut", "b", dens=0.6)
    for i in range(9):
        K.lbox(1.34 + i * 0.075, 1.34 + i * 0.075 + 0.06, rb + 0.02, rb + 0.22, 1.455, 1.455 + R.uniform(0.22, 0.29), "g4", "b", vc=True, col=R.choice(["#7d2a18", "#2a6b6e", "#d8b070", "#4c2411"]))
    K.pot(2.40, rb + 0.14, 0.07, 0.12, 0, 1.455)
    # light
    lamp(K, 4.55, -0.95, 2.34, top - 0.12, "A", 20, 4)
    lamp(K, 6.45, -1.05, 2.40, top - 0.12, "A", 20, 4)
    K.light("A", (4.05, -2.0, 2.85), 34, kind="AREA", size=(0.3, 2.2))
    lamp(K, 2.30, -1.28, 2.16, top - 0.12, "B", 12, 5, 0.21, "wallKrem")
    # people
    K.mesh(folk("#2a6b6e", "#3a2a20", "hijab", "#8a3f58", apron="#d9c396", legs=False, lip="#94594c",
                RA=((0.235, 0.05, 1.12), (0.13, 0.30, 1.10)), LA=((-0.235, 0.05, 1.12), (-0.16, 0.30, 1.09))), (*pw, 0.14), -0.42, 0.95, gloss=0.7, name="mbak")  # fmt: skip
    K.mesh(folk("#d7dbe0", "#33425e", "hair", sleeve="short", RA=((0.215, -0.03, 1.10), (0.20, 0.10, 0.90)), LA=((-0.225, 0.05, 1.11), (-0.16, 0.30, 1.10))),
           (5.80, -0.44, 0.142), 1.50, 1.0, gloss=0.7, name="mas")  # fmt: skip
    # ---- on the pavement
    K.pot(1.06, 0.62, 0.17, 0.32, 1)
    K.pot(7.46, 0.62, 0.17, 0.32, 1)
    o = turned(K, 1.95, 0.62, -0.25)  # a sandwich board
    K.quad((-0.27, 0.16, 0.14), (0.27, 0.16, 0.14), (0.27, 0.02, 0.92), (-0.27, 0.02, 0.92), "img:papan", dens=2.0)
    K.quad((0.27, -0.16, 0.14), (-0.27, -0.16, 0.14), (-0.27, 0.0, 0.92), (0.27, 0.0, 0.92), "walnut", vc=True)
    for x in (-0.27, 0.27):
        K.tube((x, 0.165, 0.10), (x, 0.015, 0.96), 0.016, "walnut", 4)
        K.tube((x, -0.165, 0.10), (x, 0.0, 0.96), 0.016, "walnut", 4)
    K.tf = o
    sack(K, 2.80, 0.42, 0.23, 0.44, 0.10)
    # nobody sees the back of the house. It takes up a dark corner of the atlas, which keeps the files small
    K.quad((a1, -3.6, 0), (a0, -3.6, 0), (a0, -3.6, 3.3), (a1, -3.6, 3.3), "black", dens=1.9)
    parts("shop-support-bot", PARTS)


def _disc(k, r, y, mat, col=None, em=0, es=0.0, n=16, half=False):
    a = [math.pi * i / n for i in range(n + 1)] if half else [2 * math.pi * i / n for i in range(n + 1)]
    k.patch([[(0, y, 0), (r * math.cos(q), y, r * math.sin(q))] for q in a][::-1], mat, vc=True, col=col, em=em, es=es)


def _wheel(k):
    """the flywheel: cream rim, orange spokes, a knob to turn it by; turns round y"""
    n, r = 28, 0.47
    sec = [(r - 0.03, -0.022), (r + 0.012, -0.022), (r + 0.012, 0.022), (r - 0.03, 0.022), (r - 0.03, -0.022)]
    for (a, b), (c, d) in zip(sec, sec[1:]):
        g = [[(q * math.cos(2 * math.pi * i / n), y, q * math.sin(2 * math.pi * i / n)) for q, y in ((a, b), (c, d))] for i in range(n + 1)]
        k.patch(g, "awnC", vc=True, smooth=True)
    for i in range(6):
        t = math.pi * i / 3
        k.tube((0.05 * math.cos(t), 0, 0.05 * math.sin(t)), ((r - 0.02) * math.cos(t), 0, (r - 0.02) * math.sin(t)), 0.019, "awnO", 6, 0.013)
    k.tube((0, -0.05, 0), (0, 0.05, 0), 0.06, "brass", 10, caps=True)
    k.tube((r - 0.01, 0.02, 0), (r - 0.01, 0.13, 0), 0.020, "walnut", 7, caps=True)


def _slip(col, ink, mark):
    def f(k):
        w, h = 0.075, 0.105
        k.box(-w, w, -0.0015, 0.0015, -h, h, "g4", vc=True, col=col)
        for s in (1, -1):
            for i in range(5):
                l = (0.10, 0.12, 0.07, 0.115, 0.05)[i]
                z = h - 0.045 - i * 0.030
                y = s * 0.0025
                q = [(-w + 0.02, y, z), (-w + 0.02 + l, y, z), (-w + 0.02 + l, y, z + 0.010), (-w + 0.02, y, z + 0.010)]
                k.quad(*(q[::-1] if s > 0 else q), "g4", vc=True, col=ink)
            if mark:
                q = [(0.015, s * 0.003, -h + 0.018), (0.058, s * 0.003, -h + 0.018), (0.058, s * 0.003, -h + 0.061), (0.015, s * 0.003, -h + 0.061)]
                k.quad(*(q[::-1] if s > 0 else q), "g4", vc=True, col=mark)

    return f


def _drawer(k):
    w, h, L = 0.133, 0.122, 0.30
    k.box(-w, w, -0.02, 0.0, -h, h, "walnut", vc=True, col="#c4793c")
    k.box(-w + 0.01, w - 0.01, -L, -0.02, -h, h * 0.45, "walnut", vc=True, col="#8f4f26")
    k.box(-w + 0.03, w - 0.03, -L + 0.02, -0.03, h * 0.45, h * 0.95, "g4", vc=True, col="#c89a5c")  # the parcel
    k.box(-0.055, 0.055, 0.0, 0.003, 0.012, 0.075, "g4", vc=True, col="#ffb45c", em=1, es=0.5)
    k.lathe((0, 0.018, -0.045), [(0, -0.018), (0.018, 0), (0, 0.018)], "brass", 6)


def _carrier(k):
    """what runs along the wire: two small wheels and a clip"""
    for x in (-0.045, 0.045):
        k.tube((x, -0.008, 0), (x, 0.008, 0), 0.024, "brass", 8, caps=True)
    k.box(-0.06, 0.06, 0.008, 0.014, -0.012, 0.012, "brass", vc=True)
    k.box(-0.012, 0.012, 0.006, 0.016, -0.085, 0.0, "brass", vc=True)
    k.box(-0.035, 0.035, -0.006, 0.014, -0.105, -0.080, "copper", vc=True)


PARTS = dict(
    wheel=_wheel,
    slip=_slip("#f6efdc", "#6b5a48", None),
    found=_slip("#f6efdc", "#6b5a48", "#2f9a5a"),
    angry=_slip("#e23a24", "#5a0f08", None),
    drawer=_drawer,
    carrier=_carrier,
    eye=lambda k: _disc(k, 0.070, 0.0, "g4", "#ffd58a", em=1, es=0.9),
    pupil=lambda k: _disc(k, 0.031, 0.0, "black", "#2a1208"),
    lid=lambda k: _disc(k, 0.0745, 0.0, "awnO", "#d86a20", n=12, half=True),
    scoop=lambda k: [
        k.tube((0, 0, 0), (0, 0.10, -0.02), 0.008, "walnut", 5),
        k.lathe((0, 0.135, -0.05), [(0, 0), (0.035, 0.008), (0.042, 0.05), (0.036, 0.05), (0, 0.035)], "copper", 9),
    ],
    pan=lambda k: k.lathe((0, 0, 0), [(0, 0), (0.05, 0.004), (0.068, 0.022), (0.062, 0.022), (0, 0.010)], "brass", 12),
    heap=lambda k: k.lathe((0, 0, 0.008), [(0.052, 0), (0.03, 0.022), (0, 0.032)], "kopi", 9),
    tag=lambda k: [
        k.box(-0.055, 0.055, -0.003, 0.003, -0.17, -0.02, "awnO", vc=True, col="#ff9f3f"),
        k.box(-0.035, 0.035, 0.003, 0.004, -0.13, -0.075, "g4", vc=True, col="#fff0d0"),
        k.box(-0.004, 0.004, -0.003, 0.003, -0.02, 0.01, "brass", vc=True),
    ],
)

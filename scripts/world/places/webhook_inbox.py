"""webhook-inbox: a letter box the size of a house, and next door "your app", whose lights can go out.
A = the box's own lamps (street power), B = the app's lights. The envelopes are loose parts: see parts() below."""

import math, os, sys
import numpy as np
import houses as H, sdf, signs
from kit import Kit, R
from sdf import Body, SK, join, hexc, face


def parts(name, P):
    """things a view moves about: one small file of its own, <name>.parts.geo. Written only when that place is the one being baked"""
    if name not in sys.argv or any(a.startswith("--preview") for a in sys.argv):
        return
    from lib import organic, geo_streams, write, OUT

    meta, st = {"parts": {}}, []
    for n, f in P.items():
        K = Kit()
        K.tf = lambda x, y, z: (x, y, z)
        f(K)
        v, t, c, e = organic(K)
        m, s = geo_streams((np.zeros((0, 3)),) * 5, (v, t, c, e), np.ones((len(v), 4)) * 0.8)
        meta["parts"][n] = m
        st += s
    print("parts", name, write(f"{OUT}/{name}.parts.geo", meta, st) // 1024, "KB", flush=True)


def tex(name, w, h, bg, lines, frame=None, wear=60):
    """a small painted plate: lines = (text, middle, size, colour)"""
    im, d = signs.new(w, h, bg)
    if frame:
        d.rectangle((w * 0.03, w * 0.03, w * 0.97, h - w * 0.03), outline=frame, width=max(3, int(w * 0.014)))
    for t, y, s, c in lines:
        signs.txt(d, w, t, y, s, c)
    signs.save(signs.wear(im, wear), name)


def envelope(K, stamp, w=0.50, h=0.34):
    """a thin letter lying in the x-z plane, its face toward +y, the airmail stripes round the edge"""
    a, b, t = w / 2, h / 2, 0.012
    K.box(-a, a, -t, t, -b, b, "cloth2", vc=True)
    e = 0.028
    for s in (1, -1):
        y = s * (t + 0.0015)
        q = lambda x0, x1, z0, z1, m, col=None: K.quad(
            *([(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)] if s > 0 else [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]),
            m, vc=True, col=col,
        )
        n = 8
        for i in range(n):
            m = ("#c62c24", "#f1ead6", "#2d5fa6", "#f1ead6")[i % 4]
            x = -a + w * i / n
            q(x, x + w / n, b - e, b, "g1", m)
            q(x, x + w / n, -b, -b + e, "g1", m)
            if i < 5:
                z = -b + h * i / 5
                q(-a, -a + e, z, z + h / 5, "g1", m)
                q(a - e, a, z, z + h / 5, "g1", m)
        y = s * (t + 0.003)
        if s > 0:  # the face: a stamp and an address
            q(a - 0.125, a - 0.045, b - 0.145, b - 0.045, "g1", stamp)
            q(a - 0.108, a - 0.062, b - 0.126, b - 0.066, "g1", "#f4ecd8")
            for i, l in enumerate((0.20, 0.16, 0.11)):
                q(-0.17, -0.17 + l, -0.02 - i * 0.042, -0.008 - i * 0.042, "g1", "#3a3f4a")
        else:
            for x in (-1, 1):  # the back: the flap's two folds and a wax seal
                K.quad((x * (a - e), y, b - e), (x * (a - e), y, b - e - 0.010), (0, y, -0.030), (0, y, -0.016), "g1", vc=True, col="#a59c84")
            K.lathe((0, y - 0.004, -0.02), [(0, -0.034), (0.034, 0), (0, 0.034)], "g1", 8, col="#a01c18")


def postman():
    """he has come to look at the box: khaki shirt, orange waistcoat, a cap, one hand on the bicycle's saddle, letters in the other"""
    fd = lambda P: 0.004 * np.sin(P[..., 0] * 46 + P[..., 2] * 20)
    S, W, T = "#c9b98c", "#d2641f", "#2c3444"
    s, v, g, k, h = Body(), Body(), Body(), Body(), Body()
    s.cap((-0.11, 0, 1.35), (0.11, 0, 1.35), 0.056, 0.056, S, 0.05, fd)
    for x, el, wr in ((-1, (-0.245, -0.03, 1.11), (-0.30, 0.10, 0.92)), (1, (0.235, 0.06, 1.12), (0.115, 0.24, 1.17))):
        s.cap((x * 0.18, 0, 1.335), el, 0.057, 0.052, S, 0.03, fd).cap(el, np.array(el) + (np.array(wr) - el) * 0.62, 0.048, 0.040, S, 0.02, fd)
        k.cap(np.array(el) + (np.array(wr) - el) * 0.5, wr, 0.026, 0.025, SK, 0.02).ell(wr, (0.034, 0.045, 0.034), SK, 0.02)
    s.ell((0, 0, 1.10), (0.150, 0.100, 0.26), S, 0.05, fd).collar(0.004, 1.450, 0.0615, 0.08, S)
    v.ell((0, 0, 1.12), (0.176, 0.126, 0.28), W, 0.05, fd).ell((0, 0.002, 0.98), (0.170, 0.126, 0.15), W, 0.05, fd).cap((-0.115, 0, 1.345), (0.115, 0, 1.345), 0.076, 0.076, W, 0.05).hem(0.81, 0.92, 0.008)
    b = Body().drum((0, 0.001, 1.050), (0.189, 0.139), 0.022, S, 0.004, 0.008)
    g.ell((0, 0, 0.88), (0.150, 0.110, 0.13), T, 0.04, fd)
    for x in (-1, 1):
        g.cap((x * 0.085, 0, 0.86), (x * 0.095, 0.015, 0.48), 0.068, 0.064, T, 0.03, fd).cap(
            (x * 0.095, 0.015, 0.48), (x * 0.10, -0.01, 0.10), 0.062, 0.050, T, 0.03, fd
        )
        k.ell((x * 0.10, 0.05, 0.045), (0.046, 0.125, 0.040), "#1c1a19", 0.02)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02).ell((0, -0.004, 1.622), (0.079, 0.090, 0.086), "#1b1714", 0.008)
    face(h, 0.03, 1.60, brow="#241c18")
    h.drum((0, 0.012, 1.692), (0.092, 0.104), 0.030, "#d2641f", 0.004, 0.014).ell((0, 0.105, 1.668), (0.070, 0.055, 0.008), "#a84a14", 0.004)
    return join(
        s.mesh(0.013, 1100), v.mesh(0.0125, 1300), b.mesh(0.009, 260), g.mesh(0.018, 800), k.mesh(0.0095, 1300), h.mesh(0.0082, 2100),
        rig=sdf.rig((0.18, 0, 1.34), (0.235, 0.06, 1.12), (0.115, 0.24, 1.17), (0.085, 0, 0.86), (0.095, 0.015, 0.48), (0.10, -0.01, 0.09), L=dict(elbow=(-0.245, -0.03, 1.11), hand=(-0.30, 0.10, 0.92))),
    )  # fmt: skip


def bicycle(K):
    """an old upright onthel with post bags, nose toward +u"""
    t = lambda a, b, r=0.016, m="black": K.tube(a, b, r, m, 6)
    for u in (-0.56, 0.56):
        H.K_wheel(K, u, 0.04)
        g = [[(u + 0.345 * math.cos(a), w, 0.34 + 0.345 * math.sin(a)) for w in (-0.03, 0.03)] for a in [math.pi * i / 10 for i in range(11)]]
        K.patch(g, "black", vc=True)
        K.patch(g[::-1], "black", vc=True)
    st, hd, bb = (-0.20, 0, 0.90), (0.36, 0, 0.94), (-0.06, 0, 0.32)
    t((-0.22, 0, 0.84), bb), t(hd, bb, 0.019), t((-0.20, 0, 0.78), (0.37, 0, 0.86), 0.019)
    t((-0.56, 0, 0.34), bb), t((-0.56, 0, 0.34), (-0.21, 0, 0.80)), t((0.56, 0, 0.34), (0.35, 0, 1.02), 0.019)
    t((0.35, 0, 1.02), (0.33, 0, 1.10), 0.014, "steel")
    for s in (-1, 1):
        t((0.33, 0, 1.10), (0.30, s * 0.22, 1.12), 0.012, "steel"), t((0.30, s * 0.22, 1.12), (0.14, s * 0.27, 1.08), 0.017, "woodD")
    K.lathe((-0.24, 0, 0.90), [(0, 0), (0.09, 0.02), (0.11, 0.05), (0.08, 0.075), (0, 0.08)], "woodD", 9)
    K.lathe((0.50, 0, 0.86), [(0, -0.05), (0.05, -0.03), (0.055, 0.03), (0, 0.05)], "steel", 8)
    K.lathe(bb, [(0, -0.09), (0.085, -0.05), (0.085, 0.05), (0, 0.09)], "steel", 9)
    K.lbox(-0.80, -0.28, -0.07, 0.07, 0.72, 0.735, "steel", vc=True)
    for s in (-1, 1):  # canvas bags over the back wheel
        d = s * 0.14
        K.lbox(-0.80, -0.36, d - 0.07, d + 0.07, 0.36, 0.72, "orange", vc=True)
        K.lbox(-0.81, -0.35, d - 0.078, d + 0.078, 0.60, 0.735, "orange", vc=True, col="#b8551a")


BU, BW = 0.35, 4.3  # the box: where it starts, how wide
FACE = 0.35


def build(K):
    tex("bis", 640, 150, (150, 22, 17), [("BIS SURAT", 78, 118, (255, 245, 228))], (236, 200, 110), 30)
    tex("tolak", 320, 120, (240, 234, 214), [("DITOLAK", 62, 74, (150, 24, 20))], (150, 24, 20))
    for i in range(8):
        tex(f"no{i + 1}", 96, 108, (238, 230, 206), [(str(i + 1), 54, 84, (120, 22, 18))], (120, 22, 18), 6)
    B = lambda u: BU + u
    F = FACE
    c, hw, zs, top = BU + BW / 2, BW / 2, 3.55, 4.72
    N = 30
    P = 2 / 2.9

    def arch(k=0.0):
        o = []
        for i in range(N + 1):
            a = math.pi * (1 - i / N)
            x, z = math.cos(a), math.sin(a)
            o.append((c + (hw + k) * math.copysign(abs(x) ** P, x), zs + (top - zs + k) * abs(z) ** P))
        return o

    # ---- the box: one cast-iron front, a slot, and a cabinet with eight pigeonholes
    slot = (B(0.62), 2.50, 1.42, 0.17)
    cab = (B(0.40), 0.98, 3.50, 1.26)
    K.wall(B(0), B(BW), 0.12, zs, F, "boxR", [slot, cab], rev=0.10)
    K.patch([[(u, F, zs), (u, F, max(zs + 0.001, z))] for u, z in arch()], "boxR")
    for s, u in ((0, B(0)), (1, B(BW))):
        a, b = (u, -2.3, 0), (u, F, 0)
        q = [(u, -2.3, 0.0), (u, F, 0.0), (u, F, zs), (u, -2.3, zs)]
        K.quad(*(q if s == 0 else [q[1], q[0], q[3], q[2]]), "boxR", dens=0.5)
    A0, A1 = arch(0.0), arch(0.15)
    K.patch([[(u, -2.3, z), (u, F, z)] for u, z in arch()][::-1], "boxR", dens=0.35)
    leg = lambda A: [(A[0][0], 0.42)] + A + [(A[-1][0], 0.42)]
    L0, L1 = leg(A0), leg(A1)
    K.patch([[(a[0], F, a[1]), (a[0], F + 0.20, a[1]), (b[0], F + 0.20, b[1]), (b[0], F - 0.25, b[1])] for a, b in zip(L0, L1)], "boxR", dens=0.9)
    # an inner bead, the way castings have one
    i0, i1 = [(c + (u - c) * 0.965, zs + (z - zs) * 0.93 if z > zs else z) for u, z in L0], [(c + (u - c) * 0.945, zs + (z - zs) * 0.90 if z > zs else z) for u, z in L0]
    K.patch([[(b[0], F, b[1]), (b[0], F + 0.03, b[1]), (a[0], F + 0.03, a[1]), (a[0], F, a[1])] for a, b in zip(i0, i1)], "boxR", dens=0.6)
    for i in range(2, len(A1) - 2, 2):  # rivets round the hood
        u, z = (A0[i][0] + A1[i][0]) / 2, (A0[i][1] + A1[i][1]) / 2
        K.lathe((u, F + 0.20, z), [(0.0, -0.022), (0.024, 0), (0.0, 0.022)], "brass", 6)
    for q in range(6):
        for u in (B(-0.075), B(BW + 0.075)):
            K.lathe((u, F + 0.20, 0.75 + q * 0.5), [(0.0, -0.022), (0.024, 0), (0.0, 0.022)], "brass", 6)
    K.lbox(B(-0.2), B(BW + 0.2), -2.3, F + 0.30, 0.0, 0.36, "black", "b", dens=0.6)
    K.lbox(B(-0.24), B(BW + 0.24), -2.3, F + 0.35, 0.36, 0.42, "boxR", "bu", dens=0.6)
    # ball on the crown
    K.lathe((c, 0.1, top + 0.13), [(0.20, 0), (0.22, 0.05), (0.10, 0.09), (0.07, 0.15), (0.13, 0.22), (0.15, 0.30), (0.11, 0.39), (0, 0.43)], "brass", 14)
    # the sign is the box's own brow
    a, b, z0, z1 = B(0.26), B(BW - 0.26), 2.98, 4.02
    K.sign("webhook-inbox", (a, F + 0.055, z0), (b, F + 0.055, z0), (b, F + 0.055, z1), (a, F + 0.055, z1), dens=0.9,
           title="webhook-inbox", line="keeps callbacks while your app is down", bg="#780e0b", ink="#fff5e4", edge="#fff5e4")  # fmt: skip
    K.lbox(a - 0.04, b + 0.04, F, F + 0.05, z0 - 0.04, z1 + 0.04, "brass", "b", dens=0.6)
    for u in (0.95, BW - 0.95):
        K.tube((B(u), F + 0.18, 4.20), (B(u), F + 0.72, 4.42), 0.016, "iron", 5)
        K.lathe((B(u), F + 0.74, 4.27), [(0.15, 0), (0.06, 0.11), (0.02, 0.16)], "brass", 12)
        K.lathe((B(u), F + 0.74, 4.25), [(0, 0), (0.05, 0.01), (0.06, 0.05)], "bulb", 8, em=4, es=4)
        K.light("A", (B(u), F + 0.76, 4.20), 15, 0.05)
    # over the sign, a cast roundel: a letter
    P_ = [(c + 0.235 * math.cos(i * math.pi / 12), F + 0.03, 4.335 + 0.235 * math.sin(i * math.pi / 12)) for i in range(25)]
    [K.tube(p, q, 0.022, "brass", 5) for p, q in zip(P_, P_[1:])]
    K.lbox(c - 0.145, c + 0.145, F, F + 0.035, 4.245, 4.425, "cloth2", "b", vc=True)
    for s_ in (-1, 1):
        K.tube((c + s_ * 0.14, F + 0.037, 4.42), (c, F + 0.037, 4.325), 0.007, "boxR", 4)
    # the slot: a brass mouth with a lip, a plate beside it
    u, z, w, h_ = slot
    K.lbox(u, u + w, F - 0.35, F - 0.10, z - 0.02, z + h_ + 0.02, "black", "")
    for q in ((u - 0.07, u + w + 0.07, z - 0.08, z), (u - 0.07, u + w + 0.07, z + h_, z + h_ + 0.06), (u - 0.07, u, z, z + h_), (u + w, u + w + 0.07, z, z + h_)):
        K.lbox(q[0], q[1], F, F + 0.05, q[2], q[3], "brass", "b")
    K.quad((u - 0.02, F + 0.05, z - 0.03), (u + w + 0.02, F + 0.05, z - 0.03), (u + w + 0.02, F + 0.22, z - 0.075), (u - 0.02, F + 0.22, z - 0.075), "brass")
    K.quad((u + w + 0.02, F + 0.05, z - 0.04), (u - 0.02, F + 0.05, z - 0.04), (u - 0.02, F + 0.22, z - 0.085), (u + w + 0.02, F + 0.22, z - 0.085), "brass")
    K.META["slot"] = K.pt(u + w / 2, F + 0.12, z + h_ / 2)
    K.META["flap"] = [K.pt(u, F + 0.055, z + h_), K.pt(u + w, F + 0.055, z + h_)]
    p0 = B(2.42)
    K.quad((p0, F + 0.012, 2.46), (p0 + 1.45, F + 0.012, 2.46), (p0 + 1.45, F + 0.012, 2.80), (p0, F + 0.012, 2.80), "img:bis", dens=2.2)
    # two lenses over the mouth: the signature is good, or it isn't
    K.META["lens"] = [K.pt(u + 0.42, F + 0.07, 2.83), K.pt(u + 1.0, F + 0.07, 2.83)]
    # the cabinet
    u, z, w, h_ = cab
    D = 0.42
    K.lbox(u - 0.02, u + w + 0.02, F - 0.10 - D, F - 0.06 - D, z - 0.02, z + h_ + 0.02, "woodL", "blrtu", dens=1.1)
    for q in (0, 1):  # the ends, floor and lid of the recess
        x = u if q == 0 else u + w
        g = [(x, F - 0.10 - D, z), (x, F - 0.10, z), (x, F - 0.10, z + h_), (x, F - 0.10 - D, z + h_)]
        K.quad(*([g[1], g[0], g[3], g[2]] if q == 0 else g), "woodL", dens=0.8)
    K.quad((u, F - 0.10, z), (u + w, F - 0.10, z), (u + w, F - 0.10 - D, z), (u, F - 0.10 - D, z), "woodL")
    K.quad((u, F - 0.10 - D, z + h_), (u + w, F - 0.10 - D, z + h_), (u + w, F - 0.10, z + h_), (u, F - 0.10, z + h_), "woodL", dens=0.5)
    cells = []
    cw, ch = w / 4, h_ / 2
    for i in range(1, 4):
        K.lbox(u + i * cw - 0.018, u + i * cw + 0.018, F - 0.10 - D, F - 0.06, z, z + h_, "woodL", "btu")
    K.lbox(u, u + w, F - 0.10 - D, F - 0.05, z + ch - 0.02, z + ch + 0.02, "woodL", "blr")
    for r in (1, 0):
        for i in range(4):
            x, y = u + (i + 0.5) * cw, z + r * ch
            cells.append(K.pt(x, F - 0.20, y + 0.315))
            K.lbox(x - 0.36, x + 0.36, F - 0.05, F - 0.035, y - 0.02, y + 0.075, "black", "b", dens=0.8)
            K.quad((x - 0.40, F - 0.10 - D + 0.045, y + 0.36), (x - 0.24, F - 0.10 - D + 0.045, y + 0.36), (x - 0.24, F - 0.10 - D + 0.045, y + 0.54), (x - 0.40, F - 0.10 - D + 0.045, y + 0.54), f"img:no{i + 1 + (1 - r) * 4}", dens=1.6)
    K.META["cells"] = cells
    for q in ((u - 0.07, u + w + 0.07, z - 0.07, z - 0.02), (u - 0.07, u + w + 0.07, z + h_, z + h_ + 0.07), (u - 0.07, u, z - 0.02, z + h_), (u + w, u + w + 0.07, z - 0.02, z + h_)):
        K.lbox(q[0], q[1], F, F + 0.06, q[2], q[3], "brass", "b", dens=0.8)
    for i in (0, 1):
        x = u + 0.2 + i * w / 2
        K.tl((x, F - 0.13, z + h_ - 0.03), (x + 1.35, F - 0.13, z + h_ - 0.03), "A", 0.012)
        K.light("A", (x + 0.68, F - 0.16, z + h_ - 0.07), 7, kind="AREA", size=(0.10, 1.35))
        K.light("A", (x + 0.68, F - 0.16, z + ch - 0.05), 5, kind="AREA", size=(0.08, 1.35))
    # below it: the way out for what is turned away, and the tray for what has used its eight tries
    cu = B(0.55)
    K.lbox(cu, cu + 0.95, F, F + 0.012, 0.50, 0.86, "black", "b")
    K.quad((cu + 0.02, F, 0.80), (cu + 0.93, F, 0.80), (cu + 0.93, F + 0.34, 0.62), (cu + 0.02, F + 0.34, 0.62), "steel", vc=True)
    K.quad((cu + 0.93, F, 0.79), (cu + 0.02, F, 0.79), (cu + 0.02, F + 0.34, 0.61), (cu + 0.93, F + 0.34, 0.61), "steel", vc=True)
    K.META["chute"] = K.pt(cu + 0.47, F + 0.10, 0.84)
    bx, bd = cu + 0.47, F + 0.62  # a wire basket on the pavement, with its label
    for i in range(22):
        a = i * 2 * math.pi / 22
        K.tube((bx + 0.27 * math.cos(a), bd + 0.21 * math.sin(a), 0.11), (bx + 0.36 * math.cos(a), bd + 0.27 * math.sin(a), 0.50), 0.006, "iron", 3)
    for r, z_ in ((1.0, 0.50), (0.87, 0.30), (0.75, 0.12)):
        P_ = [(bx + 0.36 * r * math.cos(q * 0.5236), bd + 0.27 * r * math.sin(q * 0.5236), z_) for q in range(13)]
        [K.tube(m, n, 0.011 if r == 1 else 0.007, "iron", 4) for m, n in zip(P_, P_[1:])]
    K.quad((bx - 0.20, bd + 0.275, 0.33), (bx + 0.20, bd + 0.275, 0.33), (bx + 0.20, bd + 0.285, 0.48), (bx - 0.20, bd + 0.285, 0.48), "img:tolak", dens=2.2)
    K.META["basket"] = K.pt(bx, bd, 0.42)
    tu = B(1.92)
    K.lbox(tu, tu + 1.98, F, F + 0.42, 0.50, 0.53, "black", "b", dens=0.9)
    K.lbox(tu, tu + 1.98, F + 0.40, F + 0.43, 0.53, 0.66, "black", "")
    for x in (tu, tu + 1.95):
        K.lbox(x, x + 0.03, F, F + 0.42, 0.53, 0.74, "black", "b", dens=0.7)
    K.lbox(tu + 0.52, tu + 1.46, F + 0.43, F + 0.445, 0.53, 0.65, "brass", "b", dens=0.7)
    K.META["tray"] = [K.pt(tu + 0.30, F + 0.17, 0.80), K.pt(tu + 1.70, F + 0.23, 0.80)]
    # a brass crank at the end of the tray sends them again, as high as the postman can turn it all the way round
    K.lathe((tu + 2.16, F + 0.06, 1.20), [(0, -0.08), (0.07, -0.05), (0.07, 0.05), (0, 0.08)], "brass", 10)
    K.META["crank"] = K.pt(tu + 2.16, F + 0.13, 1.20)

    # ---- your app: a small house, end on to the street, with a service hatch
    h0, hW, hH, rd = 5.08, 3.22, 2.86, 1.62
    G = lambda u: h0 + u
    hat = (G(0.40), 1.02, 1.42, 1.18)
    door = (G(2.16), 0.14, 0.80, 2.12)
    d0 = -0.15
    K.wall(G(0), G(hW), 0.62, hH, d0, "wallTeal", [hat, (door[0], 0.62, door[2], door[3] - 0.48)], rev=0.16)
    K.wall(G(0), G(hW), 0, 0.62, d0 + 0.02, "keram", [(door[0], 0.14, door[2], 0.48)])
    m = G(hW / 2)
    K.patch([[(m + (hW / 2) * x, d0, hH), (m + (hW / 2) * x, d0, hH + max(0.002, rd * (1 - abs(x))))] for x in (-1, -0.5, 0, 0.5, 1)], "wallTeal")
    for x, r in ((0.0, 0.17),):  # a round vent in the gable
        K.patch([[(m + r * math.cos(a), d0 + 0.03, hH + 0.60 + r * math.sin(a)), (m, d0 + 0.03, hH + 0.60)] for a in [i * math.pi / 8 for i in range(17)]], "black", vc=True)
        P_ = [(m + (r + 0.02) * math.cos(i * math.pi / 8), d0 + 0.035, hH + 0.60 + (r + 0.02) * math.sin(i * math.pi / 8)) for i in range(17)]
        [K.tube(p, q, 0.026, "frameW", 5) for p, q in zip(P_, P_[1:])]
    K.quad((G(0), -3.6, 0), (G(0), d0, 0), (G(0), d0, hH), (G(0), -3.6, hH), "wallTeal", dens=0.6)
    K.quad((G(hW), d0, 0), (G(hW), -3.6, 0), (G(hW), -3.6, hH), (G(hW), d0, hH), "wallTeal", dens=0.4)
    o = K.tf
    ov = 0.34
    for s in (-1, 1):  # the ridge runs away from the street, so each slope is laid sideways
        K.tf = (lambda p, q, z: o(m + q, 0.32 - p, z)) if s > 0 else (lambda p, q, z: o(m - q, -3.6 + p, z))
        K.tiles(0, 3.92, 0.0, hH + rd + 0.10, hW / 2 + ov, hH + 0.10 - ov * rd / (hW / 2), dens=0.7)
    K.tf = o
    K.lbox(m - 0.10, m + 0.10, -3.6, 0.33, hH + rd + 0.10, hH + rd + 0.22, "tile", "b", dens=0.6)
    for s in (-1, 1):  # barge boards
        e = (m + s * (hW / 2 + ov), hH - ov * rd / (hW / 2))
        q = [(m, 0.33, hH + rd - 0.06), (e[0], 0.33, e[1] - 0.06), (e[0], 0.33, e[1] + 0.13), (m, 0.33, hH + rd + 0.13)]
        K.quad(*(q if s > 0 else [q[1], q[0], q[3], q[2]]), "frameW")
        q = [(m, 0.32, hH + rd - 0.02), (m, d0, hH + rd - 0.02), (e[0], d0, e[1] - 0.02), (e[0], 0.32, e[1] - 0.02)]
        K.quad(*(q if s > 0 else q[::-1]), "woodD", dens=0.5)
    # the room behind the hatch
    x, z, w, h_ = hat
    r0, r1, rb = x - 0.25, x + w + 0.12, d0 - 1.25
    K.quad((r0, rb, 0.6), (r1, rb, 0.6), (r1, rb, 2.45), (r0, rb, 2.45), "wallMint", dens=0.8)
    for q in ([(r0, d0 - 0.16, 0.6), (r0, rb, 0.6), (r0, rb, 2.45), (r0, d0 - 0.16, 2.45)], [(r1, rb, 0.6), (r1, d0 - 0.16, 0.6), (r1, d0 - 0.16, 2.45), (r1, rb, 2.45)]):
        K.quad(*q, "wallMint", dens=0.6)
        K.quad(*q[::-1], "wallMint", dens=0.3)
    K.quad((r0, rb, 2.45), (r1, rb, 2.45), (r1, d0 - 0.16, 2.45), (r0, d0 - 0.16, 2.45), "white", dens=0.4)
    K.lbox(r0, r1, rb, d0 - 0.18, 0.60, 0.95, "woodL", "bu", dens=0.7)
    for sh in (1.42, 1.86):  # what the app has already dealt with, filed away
        K.lbox(r0, r1, rb, rb + 0.24, sh - 0.025, sh, "woodL", "b", vc=True)
        q = r0 + 0.04
        while q < r1 - 0.1:
            t_ = R.uniform(0.04, 0.09)
            K.lbox(q, q + t_, rb + 0.02, rb + R.uniform(0.17, 0.22), sh, sh + R.uniform(0.24, 0.33), R.choice(["cloth3", "cloth1", "cloth4", "g5", "woodL", "cloth1"]), "b", vc=True)
            q += t_ + 0.008
    K.lbox(x + 0.62, x + 1.06, d0 - 0.95, d0 - 0.90, 1.06, 1.38, "black", vc=True)  # a screen on the desk
    K.quad((x + 0.64, d0 - 0.898, 1.08), (x + 1.04, d0 - 0.898, 1.08), (x + 1.04, d0 - 0.898, 1.36), (x + 0.64, d0 - 0.898, 1.36), "curtainB", em=5, es=1.2, vc=True)
    K.tube((x + 0.84, d0 - 0.93, 0.95), (x + 0.84, d0 - 0.93, 1.08), 0.02, "black", 5)
    K.lathe((x + 0.60, d0 - 0.62, 2.06), [(0.17, 0), (0.07, 0.08), (0.02, 0.14)], "g2", 12)
    K.lathe((x + 0.60, d0 - 0.62, 2.03), [(0, 0), (0.06, 0.02), (0.05, 0.07)], "bulb", 8, em=5, es=9)
    K.tube((x + 0.60, d0 - 0.62, 2.18), (x + 0.60, d0 - 0.62, 2.45), 0.006, "black", 3)
    K.light("B", (x + 0.60, d0 - 0.55, 1.92), 30, 0.07)
    f = 0.06
    for q in ((x - f, x + w + f, z + h_, z + h_ + f), (x - f, x, z, z + h_), (x + w, x + w + f, z, z + h_)):
        K.lbox(q[0], q[1], d0 - 0.02, d0 + 0.05, q[2], q[3], "frameW", "b")
    K.lbox(x - 0.12, x + w + 0.12, d0 - 0.16, d0 + 0.26, z - 0.06, z, "woodL")
    K.META["hatch"] = dict(a=K.pt(x, d0 + 0.0, z), b=K.pt(x + w, d0 + 0.0, z + h_), inn=K.pt(x + 0.34, d0 - 0.55, z + 0.20), out=K.pt(x + 0.40, d0 + 0.34, z + 0.62))
    # door with a lit pane over it, a lamp, the name of the house
    x, z, w, h_ = door
    K.lbox(x + 0.05, x + w - 0.05, d0 - 0.13, d0 - 0.09, z, z + 1.72, "doorG", "b")
    for k in (0, 1):
        K.lbox(x + 0.14, x + w - 0.14, d0 - 0.09, d0 - 0.075, z + 0.14 + k * 0.82, z + 0.82 + k * 0.80, "doorG", "b")
    K.quad((x + 0.05, d0 - 0.10, z + 1.77), (x + w - 0.05, d0 - 0.10, z + 1.77), (x + w - 0.05, d0 - 0.10, z + h_ - 0.05), (x + 0.05, d0 - 0.10, z + h_ - 0.05), "curtainW", em=5, es=1.1)
    for q in ((x, x + 0.05, z, z + h_), (x + w - 0.05, x + w, z, z + h_), (x, x + w, z + h_ - 0.05, z + h_), (x, x + w, z + 1.72, z + 1.77)):
        K.lbox(q[0], q[1], d0 - 0.14, d0 + 0.02, q[2], q[3], "frameW", "b")
    K.lbox(x - 0.12, x + w + 0.12, d0, 0.30, 0.1, 0.14, "keramR", "bu")
    H.sandal(K, x + 0.25, 0.46, 0.2)
    H.sandal(K, x + 0.38, 0.44, -0.1, col="g3")
    K.sign("your-app", (G(0.30), d0 + 0.09, 2.34), (G(1.92), d0 + 0.09, 2.34), (G(1.92), d0 + 0.06, 2.78), (G(0.30), d0 + 0.06, 2.78), dens=1.2,
           title="your app", bg="#f3efdf", ink="#0b4f4c")  # fmt: skip
    K.lbox(G(0.26), G(1.96), d0, d0 + 0.055, 2.30, 2.82, "woodD", "b", dens=0.6)
    lx = G(2.56)
    K.tube((lx, d0, 2.66), (lx, d0 + 0.30, 2.74), 0.012, "iron", 4)
    K.lathe((lx, d0 + 0.32, 2.58), [(0.12, 0), (0.05, 0.08), (0.02, 0.12)], "enamel", 10)
    K.lathe((lx, d0 + 0.32, 2.54), [(0, 0), (0.045, 0.02), (0.03, 0.07)], "bulb", 8, em=5, es=7)
    K.light("B", (lx, d0 + 0.42, 2.46), 17, 0.05)
    # ---- between them and in front
    K.lbox(B(BW), G(0), -1.0, -0.9, 0, 2.0, "wallMoss", "bu")
    K.banana((4.86, -2.2, 0), 3.4, 8)
    ax, az = G(2.5), hH + 0.75  # an aerial on a bamboo pole, the way every roof here has one
    K.tube((ax, -1.6, az), (ax + 0.05, -1.6, az + 1.95), 0.024, "woodL", 5)
    K.tube((ax - 0.62, -1.6, az + 1.80), (ax + 0.66, -1.6, az + 1.86), 0.012, "steel", 4)
    for i in range(8):
        q = -0.58 + i * 0.165
        w_ = 0.30 - i * 0.022
        K.tube((ax + q + 0.03, -1.6 - w_, az + 1.83), (ax + q + 0.03, -1.6 + w_, az + 1.83), 0.007, "steel", 3)
    K.pot(G(0.15), 0.34, 0.15, 0.26, 1)
    K.pot(G(1.72), 0.30, 0.13, 0.24, 2)
    K.pot(G(2.92), 0.36, 0.16, 0.28, 0)
    o = K.tf
    a = -0.10
    K.tf = lambda x, y, z: o(6.05 + x * math.cos(a) - y * math.sin(a), 0.62 + x * math.sin(a) + y * math.cos(a), z + 0.1)
    bicycle(K)
    K.tf = o
    K.mesh(postman(), (4.92, 0.72, 0.1), 0.35, 1.0, gloss=0.6, name="postman")
    K.part("bundle", lambda k: [k.box(-0.11, 0.11, -0.012 + q * 0.016, 0.0 + q * 0.016, -0.03, 0.12 - q * 0.012, "cloth2", vc=True) for q in range(3)], (4.8, 0.95, 1.3))
    # wires the letters travel on. The first one starts at a post of its own on the kerb, low enough to stay under the name,
    # also for somebody who walks past close by
    K.tube((0.02, 0.95, 0.08), (0.02, 0.95, 2.24), 0.024, "iron", 6, caps=True)
    K.lathe((0.02, 0.95, 2.24), [(0, -0.05), (0.045, -0.02), (0.045, 0.02), (0, 0.05)], "brass", 8)
    K.META.update(
        line=[K.pt(0.02, 0.95, 2.00), K.pt(B(1.33), F + 0.28, 2.30)],
        across=[K.pt(B(BW) + 0.02, F + 0.25, 2.30), K.pt(hat[0] + 0.40, d0 + 0.22, 1.92)],
    )
    parts("webhook-inbox", dict(
        midtrans=lambda k: envelope(k, "#1f63b5"), xendit=lambda k: envelope(k, "#2a8f58"), github=lambda k: envelope(k, "#33333a"),
    ))  # fmt: skip

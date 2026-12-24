"""issue-triage-action: the neighbourhood notice board under its own little roof, beside the big tree. New slips come out of
the letter box, get read on the stand and go up on the board. A = the string of bulbs, B = the torch of the man who looks after it."""

import math, numpy as np
import houses as H, lib, signs
from kit import R
from sdf import Body, SK, face, hexc, join, rig

lib.MAT.update(
    itOrange=("#e57a2b", "#b85a1c", 2.6, 0.5, 0.6, 0.5, 0.35),
    itDeep=("#5a1c0c", "#3a1208", 4, 0.3, 0.4, 0.4, 0.3),
    itCream=("#e9d3ae", "#c4a87c", 2, 0.7, 0.8, 0.5, 0.15),
    itSoil=("#4a3a28", "#2f2a1c", 3, 0.4, 0, 1.0, 0.45),
)


def warden():
    """the man who looks after the board: batik shirt, reading glasses, a torch"""
    A, B, C = hexc("#7a3318"), hexc("#d79a4e"), hexc("#2a1712")

    def bt(P):
        a = np.sin(P[:, 0] * 58 + P[:, 2] * 30) * np.sin(P[:, 2] * 52 - P[:, 1] * 34)
        k = np.clip(a * 2.4, 0, 1)[:, None]
        q = np.clip(-a * 2.4 - 0.5, 0, 1)[:, None]
        return A * (1 - k) + B * k * 0.9 + (C - A) * q * 0.6

    fd = lambda P: 0.004 * np.sin(P[..., 0] * 44 + P[..., 2] * 24)
    s, g, k, h, w = Body(), Body(), Body(), Body(), Body()
    s.ell((0, 0.012, 1.10), (0.192, 0.150, 0.32), bt, 0.05, fd).cap((-0.14, 0, 1.365), (0.14, 0, 1.365), 0.072, 0.072, bt, 0.05).cap(
        (0, 0, 1.40), (0, 0.01, 1.455), 0.066, 0.058, bt, 0.008
    ).ell((0, 0.006, 0.95), (0.182, 0.140, 0.13), bt, 0.05, fd).hem(0.80, 0.94)
    g.ell((0, 0, 0.88), (0.168, 0.130, 0.12), "#23252b", 0.04, fd)
    for x in (-1, 1):
        s.cap((x * 0.185, 0, 1.345), (x * 0.242, 0.045, 1.13), 0.058, 0.062, bt, 0.03, fd)
        g.cap((x * 0.086, 0, 0.88), (x * 0.10, 0.015, 0.48), 0.090, 0.070, "#23252b", 0.03, fd).cap(
            (x * 0.10, 0.015, 0.48), (x * 0.105, -0.01, 0.09), 0.068, 0.060, "#23252b", 0.02, fd
        )
        k.ell((x * 0.108, 0.055, 0.045), (0.043, 0.118, 0.035), SK, 0.02).ell((x * 0.108, 0.055, 0.013), (0.050, 0.135, 0.015), "#4a2a1a", 0.004)
        k.cap((x * 0.24, 0.045, 1.15), (x * 0.252, 0.07, 1.07), 0.038, 0.036, SK, 0.008)
    k.cap((0.252, 0.07, 1.07), (0.17, 0.30, 1.13), 0.036, 0.026, SK, 0.02).ell((0.155, 0.335, 1.14), (0.034, 0.040, 0.030), SK, 0.015)
    k.cap((-0.252, 0.07, 1.07), (-0.235, 0.12, 0.86), 0.036, 0.026, SK, 0.02).ell((-0.23, 0.135, 0.80), (0.026, 0.034, 0.048), SK, 0.015)
    w.cap((0.155, 0.30, 1.165), (0.145, 0.47, 1.195), 0.018, 0.020, "#c9c9c4", 0.004).cap((0.144, 0.46, 1.193), (0.142, 0.50, 1.20), 0.026, 0.034, "#c9c9c4", 0.006)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02)
    face(h, 0.03, 1.60, brow="#8c8780", grey="#a8a49c").ell((0, 0.002, 1.655), (0.079, 0.090, 0.055), "#a8a49c", 0.010)
    return join(
        s.mesh(0.0125, 2300), g.mesh(0.015, 1100), k.mesh(0.0075, 1800), h.mesh(0.0066, 2600), w.mesh(0.007, 200),
        rig=rig((0.185, 0, 1.345), (0.252, 0.07, 1.07), (0.155, 0.335, 1.14), (0.086, 0, 0.88), (0.10, 0.015, 0.48), (0.108, 0.0, 0.08), L=dict(hand=(-0.23, 0.135, 0.80))),
    )


def trunk():
    """an old tree: ribs that run down into roots"""
    c = lambda P: (hexc("#5a4632") * (0.75 + 0.35 * np.sin(np.arctan2(P[:, 1], P[:, 0]) * 9 + P[:, 2] * 3))[:, None]) * (1 - 0.35 * np.clip(0.8 - P[:, 2], 0, 1))[:, None]
    f = lambda P: 0.022 * np.sin(np.arctan2(P[..., 1], P[..., 0]) * 9 + P[..., 2] * 3)
    b = Body()
    b.cap((0, 0, 0.1), (0.05, 0, 2.2), 0.42, 0.33, c, 0.1, f).cap((0.05, 0, 2.2), (0.55, 0.35, 4.6), 0.32, 0.17, c, 0.15, f)
    b.cap((0.05, 0, 2.3), (-0.95, 0.7, 4.3), 0.24, 0.13, c, 0.2, f).cap((0.1, 0, 2.8), (0.2, -0.9, 4.8), 0.20, 0.12, c, 0.2, f)
    b.cap((-0.95, 0.7, 4.2), (-1.7, 1.9, 4.9), 0.13, 0.07, c, 0.1).cap((0.5, 0.3, 4.4), (1.7, 0.6, 5.3), 0.15, 0.07, c, 0.1)
    for i in range(9):
        a = i * 0.698 + 0.2
        r = 0.95 + 0.25 * math.sin(i * 2.1)
        b.cap((0.30 * math.cos(a), 0.30 * math.sin(a), 0.55), (r * math.cos(a), r * math.sin(a), 0.02), 0.15, 0.06, c, 0.14)
    return b.mesh(0.045, 900)


# clumps of leaves: u, d, z, radius
CROWN = [(1.2, -1.6, 5.9, 1.7), (2.9, -1.5, 5.7, 1.25), (-0.4, -1.4, 5.5, 1.25), (-0.75, 0.15, 4.95, 0.95), (0.6, -0.2, 5.75, 1.05), (4.0, -1.9, 5.5, 0.85), (2.0, -2.4, 6.6, 1.1)]


def crown():
    """the dark inside of the tree; the leaves you can tell apart sit on its skin"""
    f = lambda P: 0.10 * np.sin(P[..., 0] * 5.1 + P[..., 2] * 3.7) * np.sin(P[..., 1] * 4.3 + P[..., 2] * 6.1) + 0.05 * np.sin(P[..., 0] * 13 + P[..., 1] * 9) * np.sin(P[..., 2] * 14)
    c = lambda P: hexc("#1d3a1c") * (0.55 + 0.45 * np.clip(np.sin(P[:, 0] * 11 + P[:, 2] * 9) * np.sin(P[:, 1] * 12 + P[:, 2] * 7) + 0.4, 0, 1))[:, None]
    b = Body()
    for u, d, z, r in CROWN:
        b.ell((u, d, z), (r * 0.86, r * 0.74, r * 0.52), c, 0.12, f)
    return b.mesh(0.09, 1500)


def slope(K, A, B, C, D, rows, mat="tile"):
    """tiles from the eave A-B up to the ridge D-C, which may be shorter: that is what makes a hip"""
    A, B, C, D = (np.array(p, float) for p in (A, B, C, D))
    n = max(3, int(np.linalg.norm(B - A) / 0.24)) * 4
    prof = [0.0, 0.032, 0.042, 0.018]
    g = []
    for i in range(n + 1):
        f = i / n
        row = []
        for r in range(rows):
            for e, t in ((0, 0.03), (0.985, 0.0)):
                v = (r + e) / rows
                p = (A * (1 - f) + B * f) * (1 - v) + (D * (1 - f) + C * f) * v
                row.append((p[0], p[1], p[2] + prof[i % 4] + t))
        g.append(row)
    K.patch(g[::-1], mat, dens=0.8)


def build(K):
    im, d = signs.new(520, 200, (244, 232, 206))
    signs.txt(d, 500, "new issue", 74, 96, (92, 18, 4))
    d.rectangle((90, 138, 430, 164), fill=(30, 16, 10))
    signs.save(im, "it_new")

    # ground, a low wall at the back
    K.lbox(0, 8.4, -4.4, 0, 0, 0.115, "itSoil", "blru", dens=0.5)
    K.lbox(0.6, 7.9, -0.55, 0.62, 0.10, 0.16, "pave", "bu", dens=0.8)
    for i in range(6):
        a = i * 1.4
        K.lbox(a + 0.02, a + 1.38, -3.9, -3.78, 0, 1.25, "itCream", "bu", dens=0.6)
        K.lbox(a - 0.10, a + 0.10, -3.95, -3.70, 0, 1.45, "itOrange", "bu", dens=0.6)
        K.lbox(a - 0.13, a + 0.13, -3.98, -3.67, 1.45, 1.52, "itDeep", "b", dens=0.6)

    # the tree
    tu, td = 1.0, -2.0
    K.mesh(trunk(), (tu, td, 0.06), 0, 1.0, gloss=0.4)
    K.mesh(crown(), (0, 0, 0), 0, 1.0, sway=0.05, gloss=0.5)
    for cu, cd, cz, r in CROWN:
        for i in range(int(36 * r)):
            a, b = R.uniform(0, 6.28), math.acos(R.uniform(-1, 0.35))
            p = (cu + r * math.sin(b) * math.cos(a), cd + r * 0.85 * math.sin(b) * math.sin(a), cz + r * 0.62 * math.cos(b))
            K.leaf(p, a + R.uniform(-0.7, 0.7), R.uniform(0.38, 0.62), R.uniform(-0.9, 0.3), R.uniform(0.11, 0.17), R.choice(["leaf", "leafD", "leafD"]), 2, 0.7)

    # two brick piers and the board between them
    b0, b1, z0, z1, dB = 1.30, 5.90, 0.98, 2.44, 0.10
    for u in (b0 - 0.34, b1 + 0.02):
        K.lbox(u, u + 0.32, -0.16, 0.20, 0.1, 3.30, "itOrange", "bu", dens=0.9)
        K.lbox(u - 0.06, u + 0.38, -0.22, 0.26, 0.1, 0.62, "stone", "bu", dens=0.9)
        K.lbox(u - 0.04, u + 0.36, -0.20, 0.24, 2.62, 2.72, "itDeep", "b", dens=0.7)
    K.lbox(b0 - 0.02, b1 + 0.02, -0.06, dB - 0.03, z0 - 0.06, z1 + 0.06, "woodD", "", dens=0.6)
    for a in ((b0 - 0.02, b1 + 0.02, z0 - 0.09, z0), (b0 - 0.02, b1 + 0.02, z1, z1 + 0.09), (b0 - 0.02, b0 + 0.05, z0, z1), (b1 - 0.05, b1 + 0.02, z0, z1)):
        K.lbox(a[0], a[1], dB - 0.04, dB + 0.07, a[2], a[3], "woodL", "b", dens=0.9)
    K.lbox(b0, b1, -0.12, 0.16, 0.1, 0.60, "itOrange", "bu", dens=0.8)
    K.lbox(b0, b1, -0.15, 0.20, 0.60, 0.66, "itDeep", "b", dens=0.7)
    for i in range(13):
        u = b0 + 0.18 + i * 0.355
        K.lbox(u - 0.02, u + 0.02, 0.0, 0.05, 0.66, z0 - 0.09, "woodL", "", vc=True)

    # the roof: four slopes, a ridge with its crown
    e0, e1, f0, f1, ze, zr = 0.42, 6.78, -1.05, 1.12, 3.36, 4.42
    r0, r1, dm = e0 + 1.35, e1 - 1.35, (f0 + f1) / 2
    slope(K, (e1, f1, ze), (e0, f1, ze), (r0, dm, zr), (r1, dm, zr), 6)
    K.quad((r0, dm, zr), (r1, dm, zr), (e1, f0, ze), (e0, f0, ze), "tile", dens=0.3)
    slope(K, (e0, f1, ze), (e0, f0, ze), (r0, dm, zr), (r0, dm + 0.001, zr), 4)
    slope(K, (e1, f0, ze), (e1, f1, ze), (r1, dm, zr), (r1, dm - 0.001, zr), 4)
    K.quad((e0, f0, ze - 0.02), (e1, f0, ze - 0.02), (e1, f1, ze - 0.02), (e0, f1, ze - 0.02), "itDeep", dens=0.4)
    K.quad((e0, f1, ze - 0.021), (e1, f1, ze - 0.021), (e1, f0, ze - 0.021), (e0, f0, ze - 0.021), "woodL", dens=0.5)
    for p, q in (((e0, f1, ze), (r0, dm, zr)), ((e1, f1, ze), (r1, dm, zr)), ((e0, f0, ze), (r0, dm, zr)), ((e1, f0, ze), (r1, dm, zr)), ((r0, dm, zr), (r1, dm, zr))):
        K.tube((p[0], p[1], p[2] + 0.07), (q[0], q[1], q[2] + 0.07), 0.085, "keramR", 7, caps=True)
    for u, k in ((r0, 0.7), (r1, 0.7), ((r0 + r1) / 2, 1.0)):
        K.lathe((u, dm, zr + 0.10), [(0.13 * k, 0), (0.15 * k, 0.05), (0.06 * k, 0.12), (0.13 * k, 0.24), (0.11 * k, 0.32), (0.03 * k, 0.42), (0, 0.62 * k)], "keramR", 10)
    for u in (e0, e1):
        s = 1 if u > 3 else -1
        K.tube((u, f1, ze + 0.06), (u + s * 0.16, f1 + 0.10, ze + 0.30), 0.06, "keramR", 6, 0.02)
    for u in (b0 - 0.18, b1 + 0.18):
        K.tube((u, 0.2, 2.75), (u, f1 - 0.12, ze - 0.06), 0.04, "woodD", 5)

    # the name along the eave
    K.sign(
        "issue-triage-action",
        (e0 + 0.12, f1 + 0.10, 2.66), (e1 - 0.12, f1 + 0.10, 2.66), (e1 - 0.12, f1 + 0.03, 3.42), (e0 + 0.12, f1 + 0.03, 3.42),
        dens=0.9, title="issue-triage-action", line="labels issues, spots repeats, asks for what's missing",
        bg="#ee8332", ink="#260d02", edge="#1a0501",
    )
    K.lbox(e0 + 0.07, e1 - 0.07, f1 - 0.03, f1 + 0.02, 2.62, 3.46, "itDeep", "", dens=0.6)

    # a string of bulbs under it, and on to the tree and the letter box
    P = [(e0 + 0.30 + i * (e1 - e0 - 0.6) / 40, f1 + 0.02, 2.60 - 0.07 * abs(math.sin(i * math.pi / 5))) for i in range(41)]
    for p, q in zip(P, P[1:]):
        K.tube(p, q, 0.007, "black", 3)
    for i in range(0, 41, 5):
        p = P[i]
        q = P[min(40, i + 2)]
        K.lathe((q[0], q[1], q[2] - 0.13), [(0, 0), (0.036, 0.02), (0.044, 0.055), (0.020, 0.10), (0.018, 0.13)], "bulb", 6, em=4, es=3.2)
    for u in (1.5, 2.65, 3.8, 4.95, 6.1):
        K.light("A", (u, f1 - 0.10, 2.42), 10, 0.05)
        K.light("A", (u, f1 + 0.42, 2.44), 7, 0.05)
        K.light("A", (u, f1 + 1.0, 2.75), 15, 0.1)
    K.light("A", (2.2, -0.9, 3.0), 10, 0.2)
    Q = [(e0 - 0.16 - 0.75 * t, f1 + 0.1 - 0.9 * t, 3.64 + 0.85 * t - 0.42 * 4 * t * (1 - t)) for t in [i / 12 for i in range(13)]]
    for p, q in zip(Q, Q[1:]):
        K.tube(p, q, 0.007, "black", 3)
    for i in (3, 6, 9):
        K.lathe((Q[i][0], Q[i][1], Q[i][2] - 0.13), [(0, 0), (0.036, 0.02), (0.044, 0.055), (0.020, 0.10), (0.018, 0.13)], "bulb", 6, em=4, es=3.2)
    K.light("A", (Q[6][0], Q[6][1], Q[6][2] - 0.2), 10, 0.05)

    # one more string along the edge of the roof, so its shape stays when the sky goes dark
    top = [(e0 + 0.02, f1 + 0.02, ze + 0.20), (r0, dm, zr + 0.22), (r1, dm, zr + 0.22), (e1 - 0.02, f1 + 0.02, ze + 0.20)]
    for p, q, n in ((top[0], top[1], 4), (top[1], top[2], 6), (top[2], top[3], 4)):
        at = lambda t: [p[k] + (q[k] - p[k]) * t for k in range(3)]
        for i in range(n):
            g = [at((i + t / 5) / n) for t in range(6)]
            for t in range(6):
                g[t][2] += 0.10 - 0.09 * 4 * (t / 5) * (1 - t / 5)
            for x, y in zip(g, g[1:]):
                K.tube(x, y, 0.007, "black", 3)
            if i or p is top[0]:
                m = g[0]
                K.lathe((m[0], m[1], m[2] - 0.02), [(0.018, 0), (0.020, 0.03), (0.044, 0.075), (0.036, 0.11), (0, 0.13)], "bulb", 6, em=4, es=3.2)
                K.META.setdefault("top", []).append(K.pt(m[0], m[1] + 0.02, m[2] + 0.06))
    for u, d_, z in ((1.2, 0.95, 4.3), (2.5, 0.75, 4.75), (3.6, 0.75, 4.75), (4.7, 0.75, 4.75), (6.0, 0.95, 4.3)):
        K.light("A", (u, d_, z), 9, 0.06)

    # the reading stand, with its own lamp and a lens on an arm
    su, sd = 6.72, 0.72
    K.lathe((su, sd, 0.1), [(0.26, 0), (0.26, 0.04), (0.06, 0.08), (0.05, 0.86)], "itDeep", 12)
    o = K.tf
    K.tf = lambda x, y, z: o(su + x, sd - y * 0.26 + z * 0.965, 1.34 + y * 0.965 + z * 0.26)
    K.box(-0.37, 0.37, -0.44, 0.44, -0.05, -0.012, "woodL", "", dens=0.9)
    K.box(-0.37, 0.37, -0.47, -0.43, -0.05, 0.05, "woodD", "", vc=True)
    K.tf = o
    K.tube((su + 0.33, sd - 0.12, 1.70), (su + 0.30, sd + 0.10, 2.06), 0.013, "brass", 6)
    K.tube((su + 0.30, sd + 0.10, 2.06), (su + 0.04, sd + 0.34, 2.10), 0.013, "brass", 6)
    K.lathe((su + 0.02, sd + 0.36, 2.00), [(0.12, 0), (0.115, 0.03), (0.05, 0.10), (0.02, 0.13)], "g5", 12)
    K.lathe((su + 0.02, sd + 0.36, 1.985), [(0, 0), (0.04, 0.0), (0.05, 0.03)], "bulb", 6, em=4, es=3)
    K.light("A", (su + 0.02, sd + 0.38, 1.95), 5, 0.04)

    # the letter box where new ones come in
    lu, ld = 7.72, 0.50
    K.lathe((lu, ld, 0.1), [(0.16, 0), (0.16, 0.06), (0.07, 0.10), (0.065, 0.95)], "itDeep", 10)
    K.lbox(lu - 0.36, lu + 0.36, ld - 0.24, ld + 0.24, 1.02, 1.66, "boxR", "", dens=0.9)
    K.lbox(lu - 0.42, lu + 0.42, ld - 0.30, ld + 0.32, 1.66, 1.73, "itDeep", "", dens=0.7)
    for s_ in (-1, 1):
        a, b = (lu - 0.42 if s_ < 0 else lu + 0.42), lu
        g = [(a, ld - 0.30, 1.73), (a, ld + 0.32, 1.73), (b, ld + 0.32, 1.92), (b, ld - 0.30, 1.92)]
        K.quad(*(g if s_ > 0 else [g[1], g[0], g[3], g[2]]), "itDeep", dens=0.7)
    K.quad((lu - 0.42, ld + 0.32, 1.73), (lu + 0.42, ld + 0.32, 1.73), (lu, ld + 0.32, 1.92), (lu, ld + 0.32, 1.92), "boxR")
    K.quad((lu - 0.30, ld + 0.246, 1.26), (lu + 0.30, ld + 0.246, 1.26), (lu + 0.30, ld + 0.246, 1.49), (lu - 0.30, ld + 0.246, 1.49), "img:it_new", dens=2.6)

    # who looks after it, and what lies about
    K.mesh(warden(), (0.66, 0.86, 0.10), -1.30, 1.0, name="warden")
    K.light("B", (2.6, 1.55, 1.72), 15, 0.05)
    K.light("B", (4.6, 1.35, 1.75), 8, 0.05)
    for u in (2.0, 5.0):
        K.light("B", (u, f1 + 1.3, 2.6), 16, 0.1)
    K.pot(6.05, 0.52, 0.17, 0.28, 1, 0.16)
    K.pot(0.52, 0.25, 0.17, 0.30, 2, 0.16)
    K.pot(0.15, 0.05, 0.13, 0.22, 4, 0.13)
    K.lbox(3.0, 5.2, -1.75, -1.35, 0.50, 0.56, "woodL", "", dens=0.7)
    for u in (3.2, 4.9):
        K.lbox(u, u + 0.1, -1.7, -1.4, 0.1, 0.5, "conc", "u", dens=0.7)
    K.META.update(
        board=[K.pt(b1 - 0.05, dB + 0.004, z0), K.pt(b0 + 0.05, dB + 0.004, z1)],
        stand=K.pt(su, sd + 0.0, 1.34),
        slot=K.pt(lu, ld + 0.02, 1.80),
        lamp=K.pt(su + 0.02, sd + 0.38, 1.98),
        bulbs=[K.pt(P[min(40, i + 2)][0], P[i][1], P[min(40, i + 2)][2] - 0.08) for i in range(0, 41, 5)],
    )

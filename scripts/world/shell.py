"""The gate with the name, the foreground before it, and the poles down the street."""

import math
import houses as H, sdf, layout
from kit import R

GL = {
    "R": [(0, 0, 0, 1), (0, 1, 1, 1), (1, 1, 1, 0.5), (1, 0.5, 0, 0.5), (0.35, 0.5, 1, 0)],
    "A": [(0, 0, 0.5, 1), (0.5, 1, 1, 0), (0.2, 0.36, 0.8, 0.36)],
    "M": [(0, 0, 0, 1), (0, 1, 0.5, 0.36), (0.5, 0.36, 1, 1), (1, 1, 1, 0)],
    "I": [(0, 0, 0, 1)],
    "H": [(0, 0, 0, 1), (1, 0, 1, 1), (0, 0.5, 1, 0.5)],
    "N": [(0, 0, 0, 1), (0, 1, 1, 0), (1, 0, 1, 1)],
}
WD = {"R": 0.8, "A": 1.0, "M": 1.08, "I": 0, "H": 0.84, "N": 0.86}


def word(K, t, x, z, H_, gap, ix):
    for ch in t:
        w = WD[ch] * H_ * 0.775
        x += 0.07 if ch == "I" else 0
        for a, b, c, d in GL[ch]:
            p = (x + a * w, z + b * H_)
            q = (x + c * w, z + d * H_)
            L = math.hypot(q[0] - p[0], q[1] - p[1])
            ux, uz = (q[0] - p[0]) / L, (q[1] - p[1]) / L
            e = 0.05
            p = (p[0] + ux * e, p[1] + uz * e)
            q = (q[0] - ux * e, q[1] - uz * e)
            nx, nz = -uz * 0.085, ux * 0.085
            y = -0.1
            K.quad(
                (p[0] - nx, y, p[1] - nz),
                (q[0] - nx, y, q[1] - nz),
                (q[0] + nx, y, q[1] + nz),
                (p[0] + nx, y, p[1] + nz),
                "batten",
                dens=1.3,
            )
            for s in (-1, 1):
                a0 = (p[0] + s * nx, p[1] + s * nz)
                b0 = (q[0] + s * nx, q[1] + s * nz)
                K.quad(
                    (a0[0], y - 0.05, a0[1]),
                    (b0[0], y - 0.05, b0[1]),
                    (b0[0], y + 0.03, b0[1]),
                    (a0[0], y + 0.03, a0[1]),
                    "batten",
                    dens=0.7,
                )
                K.quad(
                    (b0[0], y - 0.05, b0[1]),
                    (a0[0], y - 0.05, a0[1]),
                    (a0[0], y + 0.03, a0[1]),
                    (b0[0], y + 0.03, b0[1]),
                    "batten",
                    dens=0.7,
                )
            K.quad(
                (q[0] - nx, y + 0.031, q[1] - nz),
                (p[0] - nx, y + 0.031, p[1] - nz),
                (p[0] + nx, y + 0.031, p[1] + nz),
                (q[0] + nx, y + 0.031, q[1] + nz),
                "steel",
                dens=0.4,
            )
            for s in (-0.035, 0.035):
                n2 = (-uz * s, ux * s)
                K.tl(
                    (p[0] + ux * 0.03 + n2[0], y - 0.05, p[1] + uz * 0.03 + n2[1]),
                    (q[0] - ux * 0.03 + n2[0], y - 0.05, q[1] - uz * 0.03 + n2[1]),
                    "A",
                    k=ix[0],
                )
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            K.tube((m[0], y + 0.05, m[1]), (m[0] + 0.05, 0.02, m[1] - 0.35), 0.006, "black", 3)
            ix[0] += 1
        x += w + gap + (0.07 if ch == "I" else 0)
    return x - gap


def build(K):
    K.world()
    for sx in (-1, 1):
        x = sx * 3.95
        K.box(x - 0.55, x + 0.55, -0.5, 0.5, 0, 0.7, "stone", "b")
        K.box(x - 0.42, x + 0.42, -0.38, 0.38, 0.7, 3.0, "teal", "bt")
        K.box(x - 0.52, x + 0.52, -0.48, 0.48, 2.75, 2.95, "white")
        K.box(x - 0.47, x + 0.47, -0.43, 0.43, 0.7, 0.86, "white")
        K.box(x - 0.3, x + 0.3, -0.40, -0.37, 1.1, 2.5, "ochre", "bn")
        K.box(x - 0.2, x + 0.2, -0.42, -0.39, 1.25, 2.35, "brick", "bn")
        for q in range(4):
            K.box(
                x - 0.40 + q * 0.09,
                x + 0.40 - q * 0.09,
                -0.36 + q * 0.08,
                0.36 - q * 0.08,
                2.95 + q * 0.15,
                3.10 + q * 0.15,
                "teal" if q % 2 else "white",
                "b",
            )
        for xx in (-0.28, 0.28):
            K.tube((x + xx, 0, 3.4), (x + xx, 0, 6.75), 0.045, "steel", 6)
        for q in range(5):
            a = -0.28 if q % 2 else 0.28
            K.tube((x + a, 0, 3.6 + q * 0.62), (x - a, 0, 4.22 + q * 0.62), 0.02, "steel", 4)
    for z in (3.42, 5.0, 5.1, 6.72):
        K.tube((-4.25, 0, z), (4.25, 0, z), 0.035, "steel", 6)
    for i in range(13):
        K.tube((-3.6 + i * 0.6, 0.05, 3.42), (-3.6 + i * 0.6, 0.05, 6.72), 0.014, "steel", 4)
    ix = [0]
    a = word(K, "RAMA", -3.2, 5.2, 1.42, 0.27, ix)
    b = word(K, "RAIHAN", -3.2, 3.52, 1.42, 0.27, ix)
    K.META.update(strokes=ix[0], name=[-3.3, 3.45, round(max(a, b) + 0.1, 2), 6.7])
    K.sign(
        "gang",
        (-1.9, -0.12, 2.96),
        (1.9, -0.12, 2.96),
        (1.9, -0.12, 3.38),
        (-1.9, -0.12, 3.38),
        title="SALATIGA · JAWA TENGAH",
        bg="#14423c",
        ink="#f0ecd6",
        edge="#d6a032",
    )
    K.quad((1.9, -0.1, 2.96), (-1.9, -0.1, 2.96), (-1.9, -0.1, 3.38), (1.9, -0.1, 3.38), "woodD")
    for i in range(9):  # the board's own row of bulbs, on the street's power
        K.lathe((-1.8 + i * 0.45, -0.16, 2.93), [(0, -0.05), (0.03, -0.035), (0.032, 0), (0.014, 0.04)], "bulb", 7, em=1, es=5)
    K.light("grid", (0, -0.35, 2.8), 24, 0.5)
    # left, before the gate: a tall old wall in the shade and a food cart under its tarp. The page puts plain text over this corner.
    K.side(-1, -17, 4.9)
    K.lbox(0, 15.6, -0.18, 0, 0, 2.35, "wallDark", "bu")
    K.lbox(0, 15.6, -0.24, 0.06, 2.35, 2.45, "conc", "b")
    for u in (4.2, 8.4, 12.6):
        K.lbox(u - 0.18, u + 0.18, 0, 0.05, 0, 2.35, "wallDark", "b")
    cart(K, 13.25, 1.45)
    K.META["wide"] = [-4.3, -5.6, -0.2, -2.5, -1.9, 2.4]
    K.pot(14.8, 0.45, 0.19, 0.32, 1)
    K.pot(13.2, 0.35, 0.15, 0.26, 0)
    K.world()
    K.banana((-6.3, -9.0, 0.2), 2.6, 10)
    K.banana((-7.2, -3.0, 0.0), 2.2)
    K.side(1, -16.5, 4.75)
    H.house(K, 14.2, 3.3, "wallOchre", "lwswd", 1.4, lit=(1, 0.2, 1, 1), canopy=1.0)
    K.side(1, -1.6, 4.75)
    K.lbox(0, 2.6, -0.15, 0, 0, 1.9, "wallMoss", "bu")
    K.side(1, -1.9, 4.75)
    K.pot(1.0, 0.45, 0.2, 0.34, 1)
    K.side(1, -3.9, 4.6)
    K.mesh(sdf.cat("#8d857a", "#e6dfd0", True), (8.1, 0.55, 0.1), -2.2, 1.2)
    K.quad((0.1, 0.03, 1.25), (2.0, 0.03, 1.25), (2.0, 0.03, 1.78), (0.1, 0.03, 1.78), "img:pelan", dens=1.6)
    K.world()


def cart(K, u, d):
    """a gerobak, closed for the rain: box, two wheels, roof, a blue-black tarp tied down with rope"""
    import numpy as np

    K.lbox(u - 1.0, u + 1.0, d - 0.42, d + 0.42, 0.55, 1.15, "woodD")
    K.lbox(u - 1.1, u + 1.1, d - 0.5, d + 0.5, 1.15, 1.2, "woodD")
    [K.tube((u + a, d + b, 1.2), (u + a, d + b, 2.1), 0.025, "woodD", 4) for a in (-0.95, 0.95) for b in (-0.42, 0.42)]
    f, o = K.flip, K.tf
    for a in (-0.62, 0.62):
        K.tf = lambda x, y, z, a=a: o(u + a + x, d + 0.50 + y, z)
        H.K_wheel(K, 0, 0)
    K.tf = o
    K.flip = f
    K.tube((u + 1.0, d - 0.3, 0.8), (u + 1.75, d - 0.3, 0.92), 0.022, "woodD", 5)
    K.tube((u + 1.0, d + 0.3, 0.8), (u + 1.75, d + 0.3, 0.92), 0.022, "woodD", 5)

    def drape(a, b):
        x = u + a * 1.28
        y = d + b * 0.66
        e = max(abs(a), abs(b))
        z = 2.28 - 0.12 * a * a - 0.10 * b * b if e < 0.86 else 2.28 - 0.2 - (e - 0.86) / 0.14 * (1.05 + 0.10 * math.sin(a * 9 + b * 7))
        return (x + 0.02 * math.sin(b * 21), y + 0.03 * math.sin(a * 17 + z * 3), z)

    t = [-1, -0.95, -0.9, -0.86, -0.5, 0, 0.5, 0.86, 0.9, 0.95, 1]
    K.patch([[drape(a, b) for b in t] for a in t][::-1], "tarp", vc=True, smooth=True, sway=0.25)


def poles(K):
    for i, (x, y, l) in enumerate(layout.poles()):
        H.pole(K, x, y, l, i in (2, 5, 8))


def edges(K):
    """kerbs, painted red and white, the pavement and the open gutter"""
    y1 = layout.END + 8
    # where the street stops: a low wall, trees and one lamp, so the far end is a place and not a gap
    K.world()
    e = layout.END + 13.2
    K.box(-9, 9, e, e + 0.2, -0.1, 1.15, "wallWhite", "bk")
    K.box(-9, 9, e - 0.05, e + 0.25, 1.15, 1.24, "conc", "bk")
    for i in range(9):
        K.box(-8.4 + i * 2.1, -8.2 + i * 2.1, e - 0.07, e, 0, 1.3, "conc", "bk")
    for x, q, h in ((-6.6, 1.6, 5.4), (-2.6, 2.4, 6.2), (1.9, 1.5, 4.9), (5.6, 2.2, 6.0)):
        K.tree((x, e + q, 0), h, 2.1, 110)
    for x, h in ((-4.6, 3.0), (-0.4, 2.6), (3.9, 3.1)):
        K.banana((x, e + 0.9, 0), h, 10)
    K.light("grid", (-1.2, e - 2.2, 4.4), 190, 0.12)
    for sd in (-1, 1):
        K.side(sd, -17, 4.7)
        y = 0
        L = y1 + 17
        while y < L:
            K.lbox(
                y + R.uniform(0, 0.02),
                y + 0.97,
                1.10,
                1.27,
                -0.02,
                0.13 + R.uniform(-0.012, 0.012),
                "kerbR" if int(y) % 2 else "kerbW",
                "bu",
                dens=0.8,
            )
            y += 1.0
        for i in range(int(L / 2)):
            K.quad((i * 2, -0.3, 0.1), (i * 2 + 2, -0.3, 0.1), (i * 2 + 2, 1.10, 0.1), (i * 2, 1.10, 0.1), "pave", dens=0.8)
        for i in range(int(L / 6)):  # weeds in the joints
            u = R.uniform(0, L)
            [K.leaf((u, 1.08, 0.1), R.uniform(0, 6.28), R.uniform(0.08, 0.2), 1.0, 0.012, "leaf", 2) for _ in range(5)]
        K.world()

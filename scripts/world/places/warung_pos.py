"""warung-pos: Bu Sri's stall. A = the tubes (street power), B = the pressure lamp she lights when they go out."""

import math
import houses as H, sdf
from kit import R

STREET = dict(side=None)


def build(K):
    u0, W, D = 1.1, 5.2, 1.25
    g = lambda *a: K.lbox(*a[:6], a[6], *a[7:])
    U = lambda u: u0 + u
    # shell
    K.lbox(U(0), U(W), -2.5, -2.4, 0, 3.42, "plank", "bu", dens=0.7)
    K.lbox(U(-0.06), U(0), -2.5, 0.95, 0, 2.95, "plank", "u")
    K.lbox(U(W), U(W + 0.06), -2.5, 0.95, 0, 2.95, "plank", "u")
    K.lbox(U(0), U(W), -2.4, 0.98, 0.10, 0.15, "tileF", "bu", dens=0.7)
    K.corr(U(-0.35), U(W + 0.35), -2.6, 3.45, D + 0.75, 2.78, "zinc", dens=0.6)
    for u in (0, W):
        K.lbox(U(u) - 0.045, U(u) + 0.045, 0.86, 0.95, 0.1, 2.95, "woodD", "u")
    for u in (-0.25, W + 0.25):
        K.tube((U(u), D + 0.6, 0.1), (U(u), D + 0.6, 2.75), 0.035, "woodD", 6)
    K.lbox(U(-0.3), U(W + 0.3), D + 0.55, D + 0.63, 2.62, 2.74, "woodD")
    # the sign: name first, then what it is
    a, b, z0, z1 = U(-0.15), U(W + 0.15), 2.80, 3.80
    K.sign(
        "warung-pos",
        (a, D + 0.74, z0),
        (b, D + 0.74, z0),
        (b, D + 0.66, z1),
        (a, D + 0.66, z1),
        dens=0.9,
        title="warung-pos",
        line="offline till for a small shop",
        bg="#17603d",
        ink="#ffe98f",
        edge="#f1ead2",
    )
    K.lbox(a - 0.05, b + 0.05, D + 0.60, D + 0.66, z0 - 0.04, z1 + 0.04, "woodD")
    for u in (0.9, W - 0.9):
        K.tube((U(u), D + 0.62, z1), (U(u), D + 1.05, z1 + 0.22), 0.014, "iron", 5)
        K.lathe((U(u), D + 1.07, z1 + 0.08), [(0.13, 0), (0.05, 0.10), (0.02, 0.14)], "iron", 10)
        K.light("A", (U(u), D + 1.08, z1 + 0.06), 11, 0.05)
    K.tl((U(0.1), D + 0.70, 2.74), (U(2.5), D + 0.70, 2.74), "A", 0.013, neon=1)
    K.tl((U(2.7), D + 0.70, 2.74), (U(5.1), D + 0.70, 2.74), "A", 0.013, neon=1)
    K.light("A", (U(W / 2), D + 0.85, 2.66), 13, kind="AREA", size=(0.05, 4.6))
    # counter
    K.lbox(U(0.05), U(W - 0.05), 0.42, 0.90, 0.15, 0.98, "plankG", "u")
    K.lbox(U(-0.02), U(W + 0.02), 0.34, 1.0, 0.98, 1.03, "woodL")
    H.poster(K, "busri", U(0.35), 0.34, 0.62, 0.42, 0.905)
    H.poster(K, "les", U(4.45), 0.36, 0.30, 0.40, 0.905, 0.05)
    H.poster(K, "p3", U(1.3), 0.45, 0.2, 0.25, 0.905, -0.06)
    H.poster(K, "p1", U(1.58), 0.42, 0.2, 0.25, 0.905, 0.04)
    # shelves at the back
    pk = ["p1", "p2", "p3", "p4", "p5", "p6"]
    for sh in range(4):
        z = 1.02 + sh * 0.44
        K.lbox(U(1.05), U(W - 0.08), -2.4, -2.0, z - 0.035, z, "woodL", "b")
        u = 1.12
        while u < W - 0.4:
            kind = R.random()
            w = R.uniform(0.13, 0.22)
            h_ = R.uniform(0.18, 0.30)
            if kind < 0.30:
                m = R.choice(["g1", "g3", "g4", "g5", "g6"])
                for q in range(R.randint(2, 4)):
                    K.lathe((U(u + 0.06 + q * 0.115), -2.14, z), [(0.048, 0), (0.05, h_ * 0.75), (0.02, h_ * 0.88), (0.02, h_)], m, 8)
                u += 0.125 * 3 + 0.05
                continue
            m = R.choice(pk)
            n = R.randint(1, 3)
            for q in range(n):
                a = U(u + q * w)
                K.lbox(a, a + w - 0.012, -2.32, -2.08 + R.uniform(-0.02, 0.02), z, z + h_, "g4", "bfu", dens=0.5)
                K.quad((a, -2.06, z), (a + w - 0.012, -2.06, z), (a + w - 0.012, -2.06, z + h_), (a, -2.06, z + h_), "img:" + m, dens=1.4)
            u += n * w + R.uniform(0.02, 0.08)
    # a glass-door fridge on the left
    K.lbox(U(0.1), U(0.95), -2.38, -1.75, 0.15, 2.05, "g1", "fu", dens=0.6)
    K.lbox(U(0.16), U(0.89), -2.30, -2.28, 0.35, 1.80, "enamel", "b", em=1, es=0.0)
    K.sign(
        "dingin",
        (U(0.12), -1.745, 1.82),
        (U(0.93), -1.745, 1.82),
        (U(0.93), -1.745, 2.03),
        (U(0.12), -1.745, 2.03),
        title="DINGIN",
        bg="#b32a22",
        ink="#ffffff",
        dens=0.6,
    )
    for f in ((0.1, 0.95, 0.15, 0.35), (0.1, 0.16, 0.35, 1.82), (0.89, 0.95, 0.35, 1.82)):
        K.lbox(U(f[0]), U(f[1]), -1.78, -1.75, f[2], f[3], "g1", "b")
    for r in range(4):
        z = 0.40 + r * 0.35
        K.lbox(U(0.16), U(0.89), -2.27, -1.86, z - 0.02, z, "steel", "b", vc=True)
        for q in range(7):
            m = ["g2", "g6", "g5", "g1", "g3"][(r + q // 2) % 5]
            K.lathe((U(0.22 + q * 0.10), -1.95, z), [(0.034, 0), (0.036, 0.15), (0.014, 0.20), (0.014, 0.24)], m, 7)
    K.light("A", (U(0.52), -1.9, 1.75), 3, 0.1)
    # hanging strips of sachets, bananas, the pressure lamp
    for i in range(12):
        u = 0.30 + i * 0.42
        if 2.2 < u < 3.9:
            continue
        m = pk[(i * 5) % 6]
        for q in range(6):
            z = 2.60 - q * 0.145
            K.quad(
                (U(u - 0.05), 0.93 + 0.004 * q, z - 0.14),
                (U(u + 0.05), 0.93 + 0.004 * q, z - 0.14),
                (U(u + 0.05), 0.925 + 0.004 * q, z),
                (U(u - 0.05), 0.925 + 0.004 * q, z),
                "img:" + m,
                dens=1.6,
            )
    K.tube((U(4.72), 0.70, 2.72), (U(4.72), 0.70, 2.42), 0.006, "woodD", 3)
    for i in range(11):
        a = i * 0.57
        K.tube(
            (U(4.72) + 0.05 * math.cos(a), 0.70 + 0.05 * math.sin(a), 2.40 - 0.03 * (i // 4)),
            (U(4.72) + 0.12 * math.cos(a), 0.70 + 0.12 * math.sin(a), 2.25 - 0.05 * (i // 4)),
            0.019,
            "banana",
            5,
            0.012,
        )
    # her lamp hangs where she can reach it from where she stands
    K.lathe((U(3.46), 0.10, 1.86), [(0.07, 0), (0.10, 0.03), (0.10, 0.11), (0.05, 0.14), (0.05, 0.16)], "brass", 12)
    K.lathe((U(3.46), 0.10, 2.03), [(0.055, 0), (0.058, 0.14), (0.05, 0.15)], "glass", 12, em=5, es=6)
    K.lathe((U(3.46), 0.10, 2.18), [(0.15, 0), (0.07, 0.05), (0.03, 0.11), (0, 0.12)], "enamel", 12)
    K.tube((U(3.46), 0.10, 2.29), (U(3.46), 0.10, 2.95), 0.006, "iron", 3)
    K.light("B", (U(3.46), 0.10, 2.09), 38, 0.06)
    # tubes under the roof
    for a in (1.0, 3.0):
        K.tl((U(a), -0.75, 2.78), (U(a + 1.2), -0.75, 2.78), "A")
        K.lbox(U(a - 0.05), U(a + 1.25), -0.79, -0.71, 2.80, 2.85, "enamel", vc=True)
        K.light("A", (U(a + 0.6), -0.75, 2.72), 46, kind="AREA", size=(0.25, 1.3))
    # on the counter: krupuk tin, jars, eggs, stove and kettle
    K.lbox(U(0.15), U(0.62), 0.42, 0.84, 1.03, 1.50, "g3", "bf", dens=0.7)
    K.quad((U(0.18), 0.835, 1.06), (U(0.59), 0.835, 1.06), (U(0.59), 0.835, 1.47), (U(0.18), 0.835, 1.47), "krupuk", dens=1.4)
    K.lathe((U(0.385), 0.63, 1.50), [(0.16, 0), (0.16, 0.03), (0.04, 0.06), (0, 0.06)], "g3", 14)
    for a in ((0.15, 0.18, 1.03, 1.5), (0.59, 0.62, 1.03, 1.5)):
        K.lbox(U(a[0]), U(a[1]), 0.84, 0.855, a[2], a[3], "g3", "b")
    for i, u in enumerate((0.80, 1.05, 1.30)):
        K.lathe((U(u), 0.66, 1.03), [(0.10, 0), (0.10, 0.12 + 0.03 * i)], ["krupuk", "g1", "woodL"][i], 12)
        K.lathe((U(u), 0.66, 1.03), [(0.112, 0), (0.112, 0.24), (0.09, 0.27)], "glass", 14, col="#6f8482")
        K.lathe((U(u), 0.66, 1.30), [(0.105, 0), (0.105, 0.05), (0, 0.06)], ["g1", "g5", "g6"][i], 12)
    for i in range(5):
        for j in range(5):
            for q in range(2):
                K.lathe(
                    (U(2.62 + i * 0.052), 0.52 + j * 0.052, 1.04 + q * 0.05),
                    [(0, 0), (0.022, 0.018), (0.023, 0.03), (0.012, 0.05), (0, 0.055)],
                    "egg",
                    6,
                )
    K.lbox(U(4.05), U(4.75), 0.40, 0.80, 1.03, 1.10, "steel", vc=True)
    K.lathe(
        (U(4.28), 0.60, 1.13), [(0.12, 0), (0.135, 0.03), (0.12, 0.13), (0.05, 0.18), (0.02, 0.185), (0.02, 0.21), (0, 0.215)], "steel", 14
    )
    K.tube((U(4.17), 0.66, 1.22), (U(4.06), 0.74, 1.30), 0.02, "steel", 6, 0.012)
    K.META["kettle"] = K.pt(U(4.05), 0.75, 1.33)
    for i in range(3):
        K.lathe((U(4.90 + 0.0 * i), 0.50 + i * 0.13, 1.03), [(0.034, 0), (0.040, 0.11)], "glass", 9, col="#7a8f8c")
    # the till, turned so you can see the screen
    c, s = math.cos(-0.16), math.sin(-0.16)
    q = lambda x, y: (U(2.05) + x * c, 0.86 - x * s * 0.9 + (-y * 0.20), 1.07 + y)
    K.META["till"] = [K.pt(*q(*p)) for p in ((-0.36, 0), (0.36, 0), (0.36, 0.50), (-0.36, 0.50))]
    K.patch([[tuple(np_add(q(x, y), (0, -0.012, 0))) for y in (-0.03, 0.53)] for x in (-0.39, 0.39)], "black", vc=True)
    K.patch([[tuple(np_add(q(x, y), (0, -0.05, 0))) for y in (-0.03, 0.53)] for x in (0.39, -0.39)], "black", vc=True)
    K.lbox(U(1.9), U(2.2), 0.62, 0.80, 1.03, 1.05, "black", vc=True)
    K.tube((U(2.05), 0.70, 1.04), (U(2.05), 0.74, 1.25), 0.02, "black", 6)
    # people
    K.mesh(sdf.ibu(), (U(3.12), 0.06, 0.15), -0.22, 1.02, name="sri")
    K.META["floor"] = {k: K.pt(U(u), d, 0.15) for k, u, d in (("till", 3.02, 0.21), ("lamp", 3.24, 0.08), ("stick", 3.30, 0.14))}
    K.META["at"] = dict(
        till=K.pt(U(2.485), 0.79, 1.37),
        slot=K.pt(U(2.47), 0.76, 1.16),
        eggs=K.pt(U(2.78), 0.62, 1.17),
        lamp=K.pt(U(3.43), 0.20, 1.91),
        stick=[K.pt(U(3.68), 0.42, 1.03), K.pt(U(3.75), 0.02, 2.44)],
        lift=K.pt(U(3.38), 0.50, 1.58),
        counter=K.pt(U(3.46), 0.66, 1.07),
    )
    K.lbox(U(0.4), U(3.0), 1.72, 2.02, 0.50, 0.545, "woodL")
    [K.lbox(U(u), U(u + 0.06), 1.76, 1.98, 0.1, 0.50, "woodD", "u") for u in (0.55, 2.75)]
    K.mesh(sdf.bapak(), (U(0.80), 1.84, 0.085), -0.72, 1.0, name="pak")
    K.light("A", (U(1.5), 3.0, 2.1), 5, 0.5)
    cup = (U(1.42), 1.86, 0.545)
    K.part("glass", lambda K: K.lathe((0, 0, 0.008), [(0.0, 0), (0.030, 0), (0.037, 0.10), (0.033, 0.10), (0.030, 0.080), (0, 0.080)], "glass", 12, col="#3a2418"), cup, -0.72)
    K.lathe(cup, [(0.06, 0), (0.07, 0.008)], "potW", 10)
    K.META["cup"] = K.pt(cup[0], cup[1], cup[2] + 0.11)
    K.mesh(sdf.cat("#c77a34", "#ead0a8"), (U(2.55), 1.86, 0.545), 0.5, 1.0, name="cat")
    H.sandal(K, U(4.4), 1.35, 0.4, 0.1, "g3")
    H.sandal(K, U(4.55), 1.33, 0.3, 0.1, "g3")
    [
        K.lathe(
            (U(u), d, 0.1), [(0.13, 0), (0.15, 0.03), (0.155, 0.10), (0.155, 0.30), (0.13, 0.38), (0.06, 0.42), (0.05, 0.43)], "gasG", 18
        )
        or K.lathe((U(u), d, 0.1), [(0.105, 0.40), (0.105, 0.52), (0.095, 0.52), (0.095, 0.40)], "gasG", 14)
        for u, d in ((-0.42, 0.55), (-0.78, 0.42))
    ]
    for i in range(3):  # bottle crates: posts and slats, not blocks
        m = ["g1", "g5", "g3"][i]
        z = 0.10 + i * 0.25
        x0, x1, d0, d1 = U(4.35), U(4.85), 1.10, 1.42
        for q in (0, 0.085, 0.17):
            K.lbox(x0, x1, d0, d1, z + q, z + q + 0.055, m, "" if q > 0.1 else "tu", vc=True)
        for a in (x0, (x0 + x1) / 2 - 0.02, x1 - 0.04):
            K.lbox(a, a + 0.04, d0 - 0.005, d1 + 0.008, z, z + 0.225, m, "u", vc=True)
    # the yard next door: a fence, washing, a parked motorbike
    H.yard(K, U(W + 0.35), 8.4, "banana")
    H.laundry(K, U(W + 0.42), 8.3, -0.55, 2.05)
    o = K.tf
    a = 0.22
    K.tf = lambda x, y, z: o(7.55 + x * math.cos(a) - y * math.sin(a), 0.62 + x * math.sin(a) + y * math.cos(a), z + 0.1)
    H.moto(K, "g1")
    K.tf = o
    K.pot(6.75, 0.25, 0.17, 0.3, 2)
    # internet: string for the receipts under the eave, line to the cabinet on the pole
    K.META.update(
        string=[K.pt(U(0.25), 1.34, 2.36), K.pt(U(5.0), 1.34, 2.36)],
        eave=K.pt(U(W + 0.30), D + 0.58, 2.74),
        hits=dict(sell=dict(p=K.pt(U(2.05), 0.9, 1.3), r=0.55)),
    )


def np_add(a, b):
    return [x + y for x, y in zip(a, b)]

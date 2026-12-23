"""research-agent: a pigeon loft on legs. The birds bring notes home, and nobody flies before the plan has your yes.
A = the lamps on the loft and the notice board (street power), B = the lamp over the keeper's table. Birds, doors,
papers and paddles are the view's."""

import math
import houses as H, lib
from kit import R
from places.shop_support_bot import folk, sack, turned
from places.webhook_inbox import parts, tex

lib.MAT.update(
    papanU=("#6a4390", "#50306f", 2.6, 0.5, 0.6, 0.6, 0.1),
    papanD=("#472a5e", "#351d49", 2.6, 0.5, 0.5, 0.6, 0.1),
    gading=("#f3dfbd", "#d9c199", 2.4, 0.4, 0.5, 0.4, 0.1),
    kunyit=("#ffb648", "#e89a2c", 4, 0.1, 0.2, 0.2, 0.2),
    sirap=("#8f4a35", "#5f2c25", 7, 0, 0.3, 0.7, 0.4),
    tanah=("#9b8f80", "#776c5f", 2.2, 0.5, 0.3, 0.6, 0.4),
    jagung=("#f0b429", "#d8941c", 30, 0, 0, 0.6, 0.1),
)
L0, L1, D0, D1 = 2.72, 7.02, -1.15, 0.80  # the loft, seen from above
Z0, Z1 = 2.16, 4.30
HOLES, HW, HH, HZ = 7, 0.37, 0.56, 2.44
hole = lambda i: L0 + 0.37 + i * (L1 - L0 - 0.74) / (HOLES - 1)


def hip(K, u0, u1, d0, d1, z0, z1, n, mat="sirap", ridge=0.0, lip=0.05):
    """a hipped roof in courses of shingles; ridge is how long the top line is"""
    uc, dc = (u0 + u1) / 2, (d0 + d1) / 2
    at = lambda t: (uc + (u0 - uc) * (1 - t) - ridge / 2 * t, uc + (u1 - uc) * (1 - t) + ridge / 2 * t, dc + (d0 - dc) * (1 - t), dc + (d1 - dc) * (1 - t), z0 + (z1 - z0) * t)
    for i in range(n):
        a, b = at(i / n), at((i + 1) / n)
        za, zb = a[4] + lip, b[4] + lip * 0.4
        K.quad((a[0], a[3], za), (a[1], a[3], za), (b[1], b[3], zb), (b[0], b[3], zb), mat, dens=0.9)
        K.quad((a[0], a[3], a[4]), (a[1], a[3], a[4]), (a[1], a[3], za), (a[0], a[3], za), mat, dens=0.6)
        K.quad((a[0], a[2], za), (a[0], a[3], za), (b[0], b[3], zb), (b[0], b[2], zb), mat, dens=0.7)
        K.quad((a[0], a[2], a[4]), (a[0], a[3], a[4]), (a[0], a[3], za), (a[0], a[2], za), mat, dens=0.5)
        K.quad((a[1], a[3], za), (a[1], a[2], za), (b[1], b[2], zb), (b[1], b[3], zb), mat, dens=0.3)
        K.quad((a[1], a[2], za), (a[0], a[2], za), (b[0], b[2], zb), (b[1], b[2], zb), mat, dens=0.12)
    K.quad((u0, d0, z0), (u1, d0, z0), (u1, d1, z0), (u0, d1, z0), "papanD", dens=0.3)


def arch(u, z, w, h, d, n=8):
    """points round an arched opening, from its lower left corner over the top to the lower right"""
    r = w / 2
    return [(u - r, d, z)] + [(u - r * math.cos(math.pi * i / n), d, z + h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(u + r, d, z)]


def cote(K, u, d, z, w=0.74, dp=0.56, h=0.62, mat="gading"):
    """a small loft on a pole"""
    K.tube((u, d, 0.1), (u, d, z), 0.055, "papanD", 7, 0.045)
    K.lbox(u - w / 2 - 0.10, u + w / 2 + 0.10, d - dp / 2 - 0.05, d + dp / 2 + 0.16, z, z + 0.04, "woodL", "", dens=0.7)
    K.lbox(u - w / 2, u + w / 2, d - dp / 2, d + dp / 2, z + 0.04, z + 0.04 + h, mat, "btu", dens=0.8)
    f = d + dp / 2
    for x in (-0.17, 0.17):
        P = arch(u + x, z + 0.10, 0.20, 0.32, f + 0.006)
        K.patch([[(u + x, f + 0.006, z + 0.12), p] for p in P][::-1], "black", vc=True)
        [K.tube(p, q, 0.012, "kunyit", 4) for p, q in zip(P, P[1:])]
    hip(K, u - w / 2 - 0.13, u + w / 2 + 0.13, d - dp / 2 - 0.12, d + dp / 2 + 0.15, z + 0.04 + h, z + 0.04 + h + 0.42, 3, ridge=0.2, lip=0.03)
    for s in (-1, 1):
        K.tube((u, d, z - 0.32), (u + s * 0.30, d, z), 0.018, "papanD", 4)


def build(K):
    tex("rencana", 790, 100, (71, 42, 94), [("RENCANA / THE PLAN", 66, 58, (255, 214, 150))], None, 0)
    # ---- the ground
    K.lbox(0.25, 8.1, -2.6, 0.95, 0.0, 0.13, "tanah", "bu", dens=0.6)
    # ---- four legs and their braces
    for u in (L0 + 0.12, L1 - 0.12):
        for d in (D1 - 0.14, D0 + 0.12):
            K.lbox(u - 0.085, u + 0.085, d - 0.085, d + 0.085, 0.13, Z0, "papanU", "u", dens=0.8)
            K.lbox(u - 0.14, u + 0.14, d - 0.14, d + 0.14, 0.10, 0.34, "gading", "u", dens=0.8)
        K.lbox(u - 0.03, u + 0.03, D0 + 0.12, D1 - 0.14, 0.95, 1.03, "papanD", "", dens=0.4)
    for u, s in ((L0 + 0.12, 1), (L1 - 0.12, -1)):
        K.tube((u, D1 - 0.14, 1.62), (u + s * 0.52, D1 - 0.14, Z0), 0.036, "papanU", 6)
        K.tube((u, D1 - 0.14, 1.62), (u, D1 - 0.60, Z0), 0.032, "papanU", 6)
    K.lbox(L0 - 0.08, L1 + 0.08, D0 - 0.06, D1 + 0.05, Z0 - 0.02, Z0 + 0.11, "papanD", "", dens=0.6)
    # ---- the loft's front, with real openings
    n = 8
    hs = [(hole(i) - HW / 2, HZ, HW, HH) for i in range(HOLES)]
    K.wall(L0, L1, Z0 + 0.10, Z1, D1, "papanU", hs, rev=0.10, dens=1.0)
    for i in range(HOLES):  # the corners that make each opening an arch, a cream surround, a dark inside with straw
        u = hole(i)
        P = arch(u, HZ, HW, HH, D1 + 0.002, n)
        for s in (0, 1):
            half = P[1 : n // 2 + 2] if s == 0 else P[n // 2 + 1 : -1]
            c = (u - HW / 2, D1 + 0.002, HZ + HH) if s == 0 else (u + HW / 2, D1 + 0.002, HZ + HH)
            K.patch([[p, c] for p in half], "papanU", dens=0.8)
        Q = arch(u, HZ, HW + 0.05, HH + 0.025, D1 + 0.012, n)
        [K.tube(p, q, 0.022, "gading", 5) for p, q in zip(Q, Q[1:])]
        K.lbox(u - HW / 2 - 0.02, u + HW / 2 + 0.02, D1 - 0.63, D1 - 0.62, HZ - 0.05, HZ + HH + 0.05, "woodL", "blrtu", dens=0.5)
        for x in (-1, 1):
            q = [(u + x * (HW / 2 + 0.01), D1 - 0.10, HZ - 0.02), (u + x * (HW / 2 + 0.01), D1 - 0.60, HZ - 0.02), (u + x * (HW / 2 + 0.01), D1 - 0.60, HZ + HH), (u + x * (HW / 2 + 0.01), D1 - 0.10, HZ + HH)]
            K.quad(*(q if x < 0 else [q[1], q[0], q[3], q[2]]), "woodL", dens=0.3)
        K.quad((u - 0.2, D1 - 0.08, HZ), (u + 0.2, D1 - 0.08, HZ), (u + 0.2, D1 - 0.60, HZ), (u - 0.2, D1 - 0.60, HZ), "jagung", dens=0.4)
    K.quad((L0, D1 - 0.64, Z0 + 0.1), (L1, D1 - 0.64, Z0 + 0.1), (L1, D1 - 0.64, Z1), (L0, D1 - 0.64, Z1), "woodL", dens=0.4)
    K.quad((L0, D1 - 0.64, HZ + HH + 0.06), (L1, D1 - 0.64, HZ + HH + 0.06), (L1, D1 - 0.10, HZ + HH + 0.06), (L0, D1 - 0.10, HZ + HH + 0.06), "woodL", dens=0.3)
    K.META["holes"] = [K.pt(hole(i), D1 + 0.02, HZ) for i in range(HOLES)]
    K.META["door"] = [HW, HH]
    K.light("A", (hole(1) + 0.31, D1 - 0.30, HZ + HH - 0.02), 3, 0.05), K.light("A", (hole(4) + 0.31, D1 - 0.30, HZ + HH - 0.02), 3, 0.05)
    K.lbox(L0 - 0.05, L1 + 0.05, D1, D1 + 0.30, HZ - 0.075, HZ - 0.03, "gading", "b", dens=0.9)  # where they land
    for u in [L0 + 0.25 + q * (L1 - L0 - 0.5) / 5 for q in range(6)]:
        K.tube((u, D1 + 0.24, HZ - 0.075), (u, D1 + 0.01, HZ - 0.26), 0.014, "papanD", 4)
    for u, s in ((L0, 0), (L1, 1)):
        q = [(u, D0, Z0), (u, D1, Z0), (u, D1, Z1), (u, D0, Z1)]
        K.quad(*(q if s == 0 else [q[1], q[0], q[3], q[2]]), "papanU", dens=0.8 if s == 0 else 0.3)
    for z in (3.0, 3.65):
        K.lbox(L0 - 0.02, L0, D0, D1, z, z + 0.05, "gading", "bru", dens=0.5)
    for u in (L0 - 0.03, L1 - 0.07):
        K.lbox(u, u + 0.10, D1, D1 + 0.03, Z0 + 0.1, Z1, "gading", "b", dens=0.6)
    # the sign
    s0, s1, z0, z1 = L0 + 0.16, L1 - 0.16, 3.20, 4.14
    K.sign("research-agent", (s0, D1 + 0.06, z0), (s1, D1 + 0.06, z0), (s1, D1 + 0.06, z1), (s0, D1 + 0.06, z1), dens=1.0,
           title="research-agent", line="plans first, then waits for your yes", bg="#2c1640", ink="#fbe9d0", edge="#ffd790")  # fmt: skip
    K.lbox(s0 - 0.05, s1 + 0.05, D1, D1 + 0.055, z0 - 0.05, z1 + 0.05, "kunyit", "b", dens=0.6)
    # ---- roofs: the big hip, a lantern on top of it, a weather vane on that
    hip(K, L0 - 0.36, L1 + 0.36, D0 - 0.36, D1 + 0.42, Z1, 5.36, 7, ridge=1.3)
    K.lbox(L0 - 0.37, L1 + 0.37, D1 + 0.42, D1 + 0.44, Z1 - 0.10, Z1 + 0.05, "gading", "b", dens=0.6)
    K.lbox(L0 - 0.38, L0 - 0.36, D0 - 0.36, D1 + 0.44, Z1 - 0.10, Z1 + 0.05, "gading", "r", dens=0.5)
    mu, md = (L0 + L1) / 2, (D0 + D1) / 2 + 0.03
    K.lbox(mu - 0.42, mu + 0.42, md - 0.40, md + 0.42, 5.10, 5.78, "papanU", "btu", dens=0.9)
    P = arch(mu, 5.36, 0.30, 0.38, md + 0.426)
    K.patch([[(mu, md + 0.426, 5.38), p] for p in P][::-1], "bulb", vc=True, em=4, es=0.35, col="#ffb648")
    [K.tube(p, q, 0.018, "gading", 5) for p, q in zip(P, P[1:])]
    hip(K, mu - 0.60, mu + 0.60, md - 0.56, md + 0.60, 5.78, 6.32, 4, lip=0.035)
    K.tube((mu, md, 6.28), (mu, md, 6.78), 0.012, "iron", 5)
    K.lathe((mu, md, 6.33), [(0, 0), (0.05, 0.03), (0.05, 0.07), (0, 0.10)], "brass", 8)
    for a in range(4):
        K.tube((mu, md, 6.50), (mu + 0.20 * math.cos(a * 1.5708), md + 0.20 * math.sin(a * 1.5708), 6.50), 0.007, "iron", 4)
    K.META["vane"] = K.pt(mu, md, 6.78)
    # the lamps over the sign hang from the eave
    for u in (L0 + 0.75, (L0 + L1) / 2, L1 - 0.75):
        K.tube((u, D1 + 0.36, Z1 - 0.02), (u, D1 + 0.36, Z1 - 0.10), 0.010, "iron", 4)
        K.lathe((u, D1 + 0.36, Z1 - 0.20), [(0.10, 0), (0.045, 0.07), (0.02, 0.11)], "kunyit", 12)
        K.lathe((u, D1 + 0.36, Z1 - 0.215), [(0, 0), (0.035, 0.01), (0.045, 0.045)], "bulb", 8, em=4, es=4)
        K.light("A", (u, D1 + 0.40, Z1 - 0.24), 7.5, 0.05)
    # ---- under it: a board wall, shelves with feed, travelling cages
    K.quad((L0, D0, 0.13), (L1, D0, 0.13), (L1, D0, Z0), (L0, D0, Z0), "gading", dens=0.8)
    K.quad((L0, D0, Z0 - 0.03), (L1, D0, Z0 - 0.03), (L1, D1, Z0 - 0.03), (L0, D1, Z0 - 0.03), "papanD", dens=0.4)
    for z in (0.92, 1.42):
        K.lbox(5.75, L1 - 0.14, D0, D0 + 0.34, z - 0.035, z, "woodL", "b", dens=0.6)
    for i in range(3):
        u = 5.94 + i * 0.37
        K.lathe((u, D0 + 0.18, 0.92), [(0.09, 0), (0.12, 0.08), (0.12, 0.20), (0.085, 0.26)], ("steel", "g3", "potW")[i], 11)
        K.lathe((u, D0 + 0.18, 0.92 + 0.235), [(0.095, 0), (0, 0.035)], "jagung", 10)
    for i in range(2):  # bamboo cages
        u = 5.98 + i * 0.52
        K.lbox(u - 0.20, u + 0.20, D0 + 0.05, D0 + 0.31, 1.42, 1.45, "woodL", "", vc=True)
        for q in range(9):
            K.lbox(u - 0.20 + q * 0.05 - 0.005, u - 0.20 + q * 0.05 + 0.005, D0 + 0.30, D0 + 0.31, 1.45, 1.74, "woodL", "blrtu", vc=True)
        K.lbox(u - 0.21, u + 0.21, D0 + 0.04, D0 + 0.32, 1.74, 1.765, "woodL", "", vc=True)
    sack(K, 6.55, 0.10, 0.24, 0.50, 0.13, "jagung")
    sack(K, 6.62, -0.55, 0.25, 0.62, 0.13, "jagung")
    # the keeper's table: a notebook, a typewriter, a lamp
    t0, t1, tz = 4.02, 5.86, 0.90
    K.lbox(t0, t1, -0.02, 0.62, tz - 0.045, tz, "woodL", "", dens=1.0)
    K.lbox(t0 + 0.05, t1 - 0.05, 0.03, 0.57, tz - 0.15, tz - 0.045, "papanU", "tu", dens=0.6)
    for u in (t0 + 0.07, t1 - 0.07):
        for d in (0.05, 0.55):
            K.tube((u, d, 0.13), (u, d, tz - 0.05), 0.028, "woodD", 6)
    mx, my = 4.50, 0.24  # its keys face the wall: he works behind the table, looking out
    o = turned(K, mx, my, math.pi - 0.12)
    K.lbox(-0.19, 0.19, -0.16, 0.18, tz, tz + 0.05, "g4", "u", vc=True, col="#1f4f57")
    K.quad((-0.19, 0.18, tz + 0.05), (0.19, 0.18, tz + 0.05), (0.17, 0.00, tz + 0.125), (-0.17, 0.00, tz + 0.125), "g4", vc=True, col="#26626b")
    K.lbox(-0.17, 0.17, -0.16, 0.0, tz + 0.05, tz + 0.125, "g4", "u", vc=True, col="#1f4f57")
    for r in range(3):
        for q in range(8):
            x, y = -0.135 + q * 0.038 + r * 0.008, 0.155 - r * 0.045
            K.lbox(x - 0.013, x + 0.013, y - 0.013, y + 0.013, tz + 0.055 + r * 0.019, tz + 0.074 + r * 0.019, "g4", "blru", vc=True, col="#f3e6c8")
    K.tube((-0.235, -0.09, tz + 0.150), (0.235, -0.09, tz + 0.150), 0.026, "black", 8, caps=True)
    K.META["roll"] = K.pt(0, -0.085, tz + 0.165)
    K.META["keys"] = [K.pt(0.09, 0.13, tz + 0.10), K.pt(-0.09, 0.13, tz + 0.10)]
    K.tf = o
    K.META["perch"] = [K.pt(5.02, 0.50, tz), K.pt(5.36, 0.46, tz), K.pt(5.68, 0.50, tz)]
    K.META["cup"] = K.pt(4.78, 0.14, tz + 0.09)
    K.lathe((4.78, 0.14, tz), [(0.032, 0), (0.038, 0.085), (0.034, 0.085), (0.030, 0.07), (0, 0.07)], "glass", 9)
    K.lathe((4.78, 0.14, tz), [(0, 0.069), (0.033, 0.069)][::-1], "g4", 9, col="#4a2410")
    lu = 5.05
    K.tube((lu, 0.10, Z0), (lu, 0.10, 1.90), 0.007, "black", 3)
    K.lathe((lu, 0.10, 1.72), [(0.23, 0), (0.20, 0.04), (0.08, 0.13), (0.03, 0.19)], "kunyit", 16)
    K.lathe((lu, 0.10, 1.72), [(0.03, 0.17), (0.075, 0.12), (0.19, 0.036), (0.225, 0.0)], "white", 16)
    K.lathe((lu, 0.10, 1.70), [(0, 0), (0.045, 0.015), (0.05, 0.05), (0.025, 0.10)], "bulb", 9, em=5, es=8)
    K.light("B", (lu, 0.10, 1.64), 21, 0.07)
    # the string the notes hang from
    K.META["string"] = [K.pt(4.55, D1 - 0.06, 2.04), K.pt(L1 - 0.24, D1 - 0.06, 2.04)]
    K.META["cord"] = [K.pt(3.80, D1 + 0.20, HZ - 0.10), K.pt(3.80, D1 + 0.20, 1.80)]
    # ---- the notice board: the plan goes up here, and under it hang a yes and a no
    b0, b1, bz, bt, bd = 0.86, 2.44, 1.06, 2.02, 0.62
    for u in (b0 + 0.06, b1 - 0.06):
        K.tube((u, bd - 0.05, 0.10), (u, bd - 0.05, 2.30), 0.040, "papanU", 7)
    K.lbox(b0, b1, bd - 0.03, bd, bz, bt, "woodL", "", dens=0.9)
    for q in ((b0 - 0.04, b1 + 0.04, bz - 0.06, bz), (b0 - 0.04, b1 + 0.04, bt, bt + 0.20), (b0 - 0.04, b0 + 0.02, bz, bt), (b1 - 0.02, b1 + 0.04, bz, bt)):
        K.lbox(q[0], q[1], bd - 0.05, bd + 0.035, q[2], q[3], "papanU", "", dens=0.8)
    K.quad((b0 + 0.12, bd + 0.044, bt + 0.015), (b1 - 0.12, bd + 0.044, bt + 0.015), (b1 - 0.12, bd + 0.044, bt + 0.185), (b0 + 0.12, bd + 0.044, bt + 0.185), "img:rencana", dens=3.2)
    hip(K, b0 - 0.24, b1 + 0.24, bd - 0.36, bd + 0.34, 2.30, 2.62, 3, ridge=1.2, lip=0.03)
    K.lathe(((b0 + b1) / 2, bd + 0.20, 2.20), [(0, 0), (0.035, 0.01), (0.042, 0.045), (0.02, 0.09)], "bulb", 8, em=4, es=5)
    K.light("A", ((b0 + b1) / 2, bd + 0.28, 2.16), 11, 0.05)
    K.META["plan"] = [K.pt((b0 + b1) / 2, bd + 0.012, 1.79), K.pt((b0 + b1) / 2, bd + 0.012, 1.38)]
    K.lbox(b0 + 0.02, b1 - 0.02, bd - 0.02, bd + 0.05, 0.93, 0.965, "papanD", "", dens=0.5)
    K.META["yes"] = K.pt(1.34, bd + 0.10, 0.92)
    K.META["no"] = K.pt(1.96, bd + 0.10, 0.92)
    K.META["mark"] = K.pt((b0 + b1) / 2 + 0.40, bd + 0.09, 1.55)
    # ---- small lofts on poles, and the yard behind
    cote(K, 1.15, -0.95, 3.55)
    cote(K, 7.85, -0.55, 3.05, mat="kunyit")
    K.lbox(0.1, 8.3, -3.2, -3.05, 0, 1.35, "wallMoss", "bu", dens=0.6)
    K.lbox(0.05, 8.35, -3.25, -3.0, 1.35, 1.42, "gading", "bu", dens=0.4)
    K.banana((1.75, -2.2, 0), 2.7, 8)
    K.banana((7.7, -2.4, 0), 2.2, 7)
    K.pot(0.42, 0.55, 0.15, 0.26, 1)
    K.lathe((5.35, 0.86, 0.13), [(0.0, 0), (0.17, 0.0), (0.20, 0.05), (0.18, 0.05), (0.15, 0.02), (0, 0.02)], "steel", 14)
    K.lathe((5.35, 0.86, 0.145), [(0.155, 0), (0, 0.02)], "jagung", 12)
    for i in range(26):
        a, r = R.uniform(0, 6.28), R.uniform(0.2, 0.55)
        x, y = 5.10 + r * math.cos(a), min(0.93, 0.80 + r * 0.5 * math.sin(a))
        K.quad((x, y, 0.137), (x + 0.014, y, 0.137), (x + 0.014, y + 0.014, 0.137), (x, y + 0.014, 0.137), "jagung", vc=True)
    K.META["ground"] = [K.pt(4.72, 0.82, 0.13), K.pt(1.15, -0.60, 3.59)]
    K.META["type"] = K.pt(4.50, -0.24, 0.13)
    K.META["corner"] = K.pt(3.62, -0.24, 0.13)
    K.META["bin"] = K.pt(2.62, 0.92, 0.32)
    H.bucket(K, 2.62, 0.92, "g3", 0.1)
    # the keeper
    K.mesh(folk("#efe3c8", "#6b2f3a", "peci", "#17181d", sleeve="long", skirt=True, grey="#8f8b86", girth=1.05,
                RA=((0.225, 0.02, 1.10), (0.17, 0.27, 1.02)), LA=((-0.235, -0.01, 1.10), (-0.20, 0.22, 0.98))), (3.26, 0.80, 0.13), -0.12, 0.97, gloss=0.7, name="pakde")  # fmt: skip
    # nobody sees the back of the house. It takes up a dark corner of the atlas, which keeps the files small
    K.quad((8.2, -3.4, 0), (0.2, -3.4, 0), (0.2, -3.4, 1.3), (8.2, -3.4, 1.3), "black", dens=1.8)
    parts("research-agent", PARTS)


# ---- loose parts. A pigeon looks along +y, its feet on z = 0
def _rings(k, R_, col, n=9):
    """a tube of ellipses: (y, z, half width, half height, colour)"""
    for (a, b) in zip(R_, R_[1:]):
        g = [[(q[2] * math.cos(t), q[0], q[1] + q[3] * math.sin(t)) for q in (a, b)] for t in [2 * math.pi * i / n for i in range(n + 1)]]
        k.patch(g, "g4", vc=True, smooth=True, col=a[4] if len(a) > 4 else col)


def _bird(body, neck, tail):
    def f(k):
        _rings(k, [(-0.225, 0.105, 0.040, 0.004, tail), (-0.13, 0.110, 0.034, 0.014, body), (-0.07, 0.112, 0.052, 0.042, body), (0.0, 0.115, 0.062, 0.058, body),
                   (0.065, 0.128, 0.052, 0.054, neck), (0.105, 0.155, 0.034, 0.038, neck), (0.122, 0.180, 0.024, 0.026, neck), (0.128, 0.196, 0.004, 0.004, neck)], body)  # fmt: skip
        for x in (-1, 1):
            k.tube((x * 0.022, 0.01, 0.065), (x * 0.024, 0.015, 0.004), 0.0055, "g1", 4, col="#c9483a")
            k.box(x * 0.024 - 0.010, x * 0.024 + 0.010, 0.0, 0.045, 0.0, 0.006, "g1", "b", vc=True, col="#c9483a")

    return f


def _head(col):
    def f(k):  # its own middle is the top of the neck
        _rings(k, [(-0.030, 0.012, 0.004, 0.004, col), (-0.020, 0.014, 0.020, 0.020, col), (0.002, 0.016, 0.026, 0.026, col), (0.022, 0.012, 0.018, 0.018, col), (0.032, 0.008, 0.007, 0.007, "#2a2622"), (0.056, 0.002, 0.001, 0.001, "#2a2622")], col, 8)
        for x in (-1, 1):
            k.box(min(x * 0.021, x * 0.027), max(x * 0.021, x * 0.027), 0.004, 0.013, 0.016, 0.025, "g1", vc=True, col="#ff8a1e")

    return f


def _wing(col, bar):
    """the right wing, spread along +x from the shoulder"""

    def f(k):
        X = [(0.0, 0.065, -0.075, col), (0.10, 0.085, -0.085, col), (0.19, 0.070, -0.075, bar), (0.215, 0.066, -0.070, col), (0.31, 0.020, -0.075, "#2c2d35"), (0.345, -0.035, -0.060, "#2c2d35")]
        for a, b in zip(X, X[1:]):
            q = lambda s: [(a[0], a[2], 0.004 * s), (b[0], b[2], 0.004 * s), (b[0], b[1], 0.004 * s + 0.004), (a[0], a[1], 0.004 * s + 0.004)]
            k.quad(*q(1), "g4", vc=True, col=a[3])
            p = q(-1)
            k.quad(p[1], p[0], p[3], p[2], "g4", vc=True, col="#d9d6d0")

    return f


def _folded(col, bar):
    def f(k):  # both wings laid along the back
        for x in (-1, 1):
            for a, b in zip([(0.055, 0.055, 0.030, 0.150, col), (0.0, 0.069, 0.050, 0.160, col), (-0.055, 0.064, 0.046, 0.150, bar), (-0.075, 0.060, 0.040, 0.145, col), (-0.17, 0.026, 0.012, 0.122, "#3a3b44")],
                            [(0.0, 0.069, 0.050, 0.160, col), (-0.055, 0.064, 0.046, 0.150, bar), (-0.075, 0.060, 0.040, 0.145, col), (-0.17, 0.026, 0.012, 0.122, "#3a3b44"), (-0.215, 0.006, 0.004, 0.115, "#3a3b44")]):  # fmt: skip
                q = [(x * a[1], a[0], 0.095), (x * b[1], b[0], 0.100), (x * b[2] * 0.6, b[0], b[3] + 0.018), (x * a[2] * 0.6, a[0], a[3] + 0.018)]
                k.quad(*(q if x < 0 else [q[1], q[0], q[3], q[2]]), "g4", vc=True, col=a[4])

    return f


def _strip(k):
    k.box(-0.70, 0.70, -0.002, 0.004, -0.175, 0.175, "g4", vc=True, col="#f7eed8")
    for x in (-0.62, 0.62):
        k.lathe((x, 0.010, 0.135), [(0, -0.014), (0.014, 0), (0, 0.014)], "g1", 6)


def _paddle(col, yes):
    def f(k):
        n, r = 20, 0.165
        for s, y in ((1, 0.012), (-1, -0.012)):
            q = [2 * math.pi * i / n for i in range(n + 1)]
            k.patch([[(0, y, 0), (r * math.cos(a), y, r * math.sin(a))] for a in (q[::-1] if s > 0 else q)], "g4", vc=True, col=col)
        k.patch([[(r * math.cos(a), y, r * math.sin(a)) for y in (-0.012, 0.012)] for a in [2 * math.pi * i / n for i in range(n + 1)]], "g4", vc=True, col=col)
        P = [(-0.105, 0.010), (-0.040, -0.070), (0.105, 0.095)] if yes else None
        L = list(zip(P, P[1:])) if yes else [((-0.07, -0.07), (0.07, 0.07)), ((-0.07, 0.07), (0.07, -0.07))]
        for (a, b), (c, d) in L:
            k.tube((a, 0.018, b), (c, 0.018, d), 0.020, "g4", 6, caps=True, col="#fffaf0")
        k.tube((0, 0, r - 0.005), (0, 0, r + 0.06), 0.006, "iron", 4)

    return f


def _note(k):
    k.box(-0.085, 0.085, -0.0015, 0.0015, -0.24, 0.0, "g4", vc=True, col="#fbf1da")
    for i, l in enumerate((0.13, 0.10, 0.12, 0.07, 0.115)):
        k.quad((-0.065 + l, 0.003, -0.075 - i * 0.032), (-0.065, 0.003, -0.075 - i * 0.032), (-0.065, 0.003, -0.063 - i * 0.032), (-0.065 + l, 0.003, -0.063 - i * 0.032), "g4", vc=True, col="#4d3a66")
    k.box(-0.012, 0.012, -0.010, 0.012, -0.022, 0.030, "woodL", vc=True)


def _gap(k):
    """a blank where a note is missing: only a frame, and a question mark"""
    w, h = 0.085, 0.24
    for a, b in (((-w, 0), (w, 0)), ((w, 0), (w, -h)), ((w, -h), (-w, -h)), ((-w, -h), (-w, 0))):
        k.tube((a[0], 0, a[1]), (b[0], 0, b[1]), 0.007, "g1", 4, col="#ff5a2a", em=1, es=0.5)
    P = [(-0.035, -0.075), (-0.02, -0.05), (0.015, -0.048), (0.035, -0.075), (0.02, -0.105), (0.0, -0.125), (0.0, -0.150)]
    for a, b in zip(P, P[1:]):
        k.tube((a[0], 0.0, a[1]), (b[0], 0.0, b[1]), 0.010, "g1", 5, col="#ff5a2a", em=1, es=0.5)
    k.lathe((0, 0, -0.185), [(0, -0.012), (0.012, 0), (0, 0.012)], "g1", 6, col="#ff5a2a", em=1, es=0.5)
    k.box(-0.012, 0.012, -0.010, 0.012, -0.022, 0.030, "woodL", vc=True)


def _report(k):
    k.box(-0.105, 0.105, -0.0015, 0.0015, 0.0, 0.30, "g4", vc=True, col="#fffaf0")


def _vane(k):
    for s in (0.006, -0.006):
        P = [(-0.30, 0.02), (-0.16, 0.05), (-0.05, 0.13), (0.06, 0.13), (0.12, 0.19), (0.18, 0.19), (0.24, 0.165), (0.18, 0.14), (0.13, 0.06), (0.03, 0.01), (-0.12, 0.01)]
        c = (0.0, s, 0.07)
        g = [[c, (x, s, z)] for x, z in P + P[:1]]
        k.patch(g if s > 0 else g[::-1], "iron", vc=True, col="#ffb648")
    k.tube((0, 0, -0.04), (0, 0, 0.03), 0.010, "iron", 5)


GREY, RUST, SNOW = ("#8d94a8", "#4a4166", "#4b5063", "#3a3d4c"), ("#a8694a", "#8a4a36", "#7a4430", "#5f3324"), ("#efe9de", "#e4dccb", "#d9d2c4", "#b9b2a4")
def _gate(k):
    """bars across an opening, hinged at its foot"""
    w, h = HW / 2 - 0.012, HH - 0.02
    P = arch(0, 0, HW - 0.024, h, 0, 8)
    for a, b in zip(P + P[:1], P[1:] + P[:1]):
        k.tube(a, b, 0.012, "kunyit", 5)
    for x in (-0.09, 0, 0.09):
        k.tube((x, 0, 0), (x, 0, h - 0.02 - abs(x) * 0.42), 0.0085, "kunyit", 5)
    k.tube((-w, 0, 0.24), (w, 0, 0.24), 0.0085, "kunyit", 5)


PARTS = dict(
    gate=_gate,
    strip=_strip,
    yes=_paddle("#1f9a55", True),
    no=_paddle("#c9302a", False),
    note=_note,
    gap=_gap,
    report=_report,
    vane=_vane,
    knob=lambda k: k.lathe((0, 0, 0), [(0, -0.05), (0.030, -0.03), (0.034, 0.0), (0.014, 0.04), (0, 0.05)], "kunyit", 9),
    ball=lambda k: k.lathe((0, 0, 0), [(0, -0.055), (0.05, -0.03), (0.062, 0.005), (0.04, 0.045), (0, 0.055)], "g4", 7, col="#f7eed8"),
)
for _i, (_b, _n, _t, _w) in enumerate((GREY, RUST, SNOW)):
    PARTS |= {f"bird{_i}": _bird(_b, _n, _t), f"head{_i}": _head(_n), f"wing{_i}": _wing(_b, _w), f"fold{_i}": _folded(_b, _w)}

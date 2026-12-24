"""antre: Klinik Senyum, a small dental clinic with its front wide open. One row of chairs, a counter on each side of the room.
A = the tubes and the lit sign (street power), B = the battery lamp over the chairs.

The people in the waiting room move, so they are not baked: crowd() packs them into the anchors and
src/places/antre/crowd.ts stands them up. The two at the counters stay put and are baked like everything else."""

import base64, gzip, json, math, os, struct
import numpy as np
from PIL import Image, ImageDraw
import houses as H, lib, sdf, signs
from kit import R
from paths import WORK

lib.MAT.update(
    clWhite=("#eceade", "#d6d6c8", 1.5, 0.05, 0.08, 0.15, 0.12),
    clMint=("#8ccdb6", "#76b8a1", 1.7, 0.2, 0.12, 0.25, 0.15),
    clTeal=("#1c6e6a", "#155450", 2.0, 0.2, 0.1, 0.2, 0.3),
    clRed=("#b3161f", "#8d1218", 5, 0, 0.05, 0, 0.45),
    clTop=("#efeee4", "#dcdacb", 4, 0, 0, 0, 0.35),
    clFloor=("#d6d8cc", "#b9bdb0", 3, 0, 0, 0, 0.4),
    clSteel=("#aab2b4", "#7e888b", 6, 0, 0, 0, 0.6),
    clBlue=("#5fa3cf", "#3f7fb0", 4, 0, 0, 0, 0.8),
)


# ---------------------------------------------------------------- pictures
def pictures():
    S = lambda im, n: im.save(f"{WORK}/tex/{n}.png")
    # tegel: cream and teal, laid on the square
    im = Image.new("RGB", (1200, 480), (203, 206, 190))
    d = ImageDraw.Draw(im)
    for i in range(25):
        for j in range(10):
            x, y = i * 48, j * 48
            c = (58, 112, 106) if (i + j) % 2 else (206, 209, 194)
            k = signs.rnd.uniform(0.88, 1.06)
            d.rectangle((x + 1, y + 1, x + 46, y + 46), fill=tuple(int(v * k) for v in c))
    S(im, "cl-floor")
    im, d = signs.new(620, 400, (244, 240, 226))
    d.rectangle((0, 0, 620, 96), fill=(179, 22, 31))
    signs.txt(d, 620, "BUDAYAKAN ANTRE", 48, 60, (255, 250, 235))
    for i in range(5):  # five people in a line
        x = 110 + i * 100
        c = [(28, 110, 106), (200, 140, 40), (60, 90, 150), (28, 110, 106), (150, 60, 70)][i]
        d.ellipse((x - 24, 140, x + 24, 188), fill=(150, 104, 76))
        d.rounded_rectangle((x - 34, 194, x + 34, 300), 26, fill=c)
        d.rectangle((x - 24, 300, x - 4, 356), fill=(40, 44, 52))
        d.rectangle((x + 4, 300, x + 24, 356), fill=(40, 44, 52))
    S(im, "cl-line")
    im, d = signs.new(420, 540, (214, 236, 228))
    d.rounded_rectangle((110, 90, 310, 290), 70, fill=(255, 255, 252))
    d.polygon([(125, 230), (165, 380), (205, 280), (215, 280), (255, 380), (295, 230)], fill=(255, 255, 252))
    d.arc((160, 150, 260, 240), 20, 160, fill=(28, 110, 106), width=10)
    signs.txt(d, 420, "SIKAT GIGI", 432, 62, (179, 22, 31))
    signs.txt(d, 420, "2X SEHARI", 492, 48, (28, 80, 78))
    S(im, "cl-tooth")
    for n, c in (("1", (238, 172, 30)), ("2", (52, 178, 196))):
        im, d = signs.new(300, 380, (240, 239, 228))
        d.rectangle((0, 0, 300, 96), fill=(20, 84, 80))
        signs.txt(d, 300, "LOKET", 50, 66, (240, 239, 228))
        d.ellipse((34, 124, 266, 356), fill=c)
        signs.txt(d, 300, n, 240, 210, (20, 40, 40))
        S(im, "cl-loket" + n)
    im, d = signs.new(260, 340, (179, 22, 31))
    signs.txt(d, 260, "AMBIL", 60, 62, (255, 246, 225))
    signs.txt(d, 260, "NOMOR", 122, 58, (255, 246, 225))
    d.rectangle((40, 200, 220, 216), fill=(30, 20, 20))
    d.polygon([(100, 250), (160, 250), (130, 300)], fill=(255, 214, 80))
    S(im, "cl-ambil")
    # the shelf of patient folders behind a counter
    im, d = signs.new(420, 700, (92, 74, 54))
    for r in range(5):
        x = 8
        while x < 404:
            w = signs.rnd.randint(7, 15)
            c = signs.rnd.choice([(222, 190, 96), (214, 120, 90), (120, 170, 160), (226, 222, 204), (110, 140, 190)])
            h_ = signs.rnd.randint(98, 122)
            d.rectangle((x, 132 + r * 138 - h_, x + w - 2, 132 + r * 138), fill=c)
            x += w
        d.rectangle((0, 132 + r * 138, 420, 140 + r * 138), fill=(196, 190, 170))
    S(im, "cl-map")


# ---------------------------------------------------------------- people
SKIN = sdf.SK


def folds(a=0.004, f=40):
    return lambda P: a * np.sin(P[..., 0] * f + P[..., 2] * f * 0.45) * np.cos(P[..., 1] * f * 0.4)


def head(kind, y=0.0, z=0.0, hi=False):
    """five heads; (0,y,z) is the base of the neck"""
    h, g = sdf.Body(), sdf.Body()
    h.cap((0, y, z - 0.03), (0, y + 0.018, z + 0.11), 0.047, 0.049, SKIN, 0.02)
    lip = "#94594c" if kind in ("hijab", "bun") else "#8a5647"
    sdf.face(h, y + 0.026, z + 0.185, brow="#2c211c" if kind != "grey" else "#777169", lip=lip)
    c = (0, y + 0.004, z + 0.21)
    if kind == "hijab":
        f = folds(0.0035, 42)
        g.ell((0, y - 0.012, z + 0.198), (0.095, 0.110, 0.124), "#d01010", 0.05, f).ell((0, y, z - 0.005), (0.165, 0.130, 0.115), "#d01010", 0.06, f).ell(
            (0, y + 0.028, z + 0.095), (0.074, 0.078, 0.07), "#d01010", 0.04, f
        )
    elif kind == "peci":
        g.drum((0, y + 0.010, z + 0.283), (0.083, 0.100), 0.044, "#17181d", 0.004, 0.010).ell((0, y - 0.022, z + 0.19), (0.075, 0.074, 0.078), "#211c19", 0.006)
    elif kind == "bun":
        g.ell(c, (0.082, 0.094, 0.096), "#1c1613", 0.01).ell((0, y - 0.105, z + 0.19), (0.05, 0.045, 0.05), "#1c1613", 0.02)
    elif kind == "grey":
        g.ell((0, y - 0.006, z + 0.212), (0.080, 0.092, 0.088), "#8b8882", 0.01)
    else:
        g.ell(c, (0.082, 0.095, 0.094), "#1b1714", 0.01)
    # the hijab opens round the face, and hair stays off the brow and out from under the chin
    if kind == "hijab":
        g.hole((0, y + 0.115, z + 0.178), (0.063, 0.112, 0.088))
    elif kind != "peci":
        g.hole((0, y + 0.110, z + 0.166), (0.080, 0.074, 0.100))
    q = 0.5 if hi else 0.2
    a, b = h.mesh(0.0062 if hi else 0.0095, int(3400 * q)), g.mesh(0.0062 if hi else 0.010, int(2200 * q))
    return a, b


# elbow and palm from the hips up: a slip held in front of the chest, both hands on a desk, on a low counter, at ease
ARMS = {
    "slip": ((0.232, 0.06, 0.26), (0.07, 0.315, 0.268)),
    "desk": ((0.232, 0.085, 0.27), (0.14, 0.40, 0.158)),
    "low": ((0.234, 0.035, 0.24), (0.17, 0.30, -0.018)),
    "ease": ((0.232, 0.03, 0.242), (0.205, 0.27, 0.05)),
}


def torso(z0, hi=False, arms="slip"):
    """shirt and arms. z0: height of the hips"""
    SH = "#10d010"
    f = folds()
    s, k = sdf.Body(), sdf.Body()
    s.ell((0, 0, z0 + 0.27), (0.168, 0.118, 0.29), SH, 0.05, f).cap((-0.13, -0.004, z0 + 0.50), (0.13, -0.004, z0 + 0.50), 0.068, 0.068, SH, 0.05, f)
    s.ell((0, 0.005, z0 + 0.08), (0.172, 0.130, 0.14), SH, 0.05, f)
    for x in (-1, 1):
        if arms == "slip":
            s.cap((x * 0.175, -0.004, z0 + 0.485), (x * 0.232, 0.055, z0 + 0.27), 0.055, 0.050, SH, 0.03, f)
            k.cap((x * 0.230, 0.05, z0 + 0.285), (x * 0.234, 0.07, z0 + 0.235), 0.036, 0.034, SKIN, 0.01).cap(
                (x * 0.234, 0.07, z0 + 0.235), (x * 0.085, 0.285, z0 + 0.255), 0.034, 0.025, SKIN, 0.02
            ).ell((x * 0.070, 0.315, z0 + 0.268), (0.026, 0.042, 0.032), SKIN, 0.015)
        elif arms != "desk":
            (ex, ey, ez), (hx, hy, hz) = ARMS[arms]
            at = lambda t: (x * (ex + (hx - ex) * t), ey + (hy - ey) * t, z0 + ez + (hz - ez) * t)
            s.cap((x * 0.175, -0.004, z0 + 0.485), at(0), 0.055, 0.050, SH, 0.03, f).cap(at(0), at(0.55), 0.048, 0.040, SH, 0.03, f)
            k.cap(at(0.5), at(0.88), 0.028, 0.024, SKIN, 0.01).ell(at(1), (0.036, 0.052, 0.020) if arms == "low" else (0.026, 0.048, 0.034), SKIN, 0.015)
        else:
            s.cap((x * 0.175, -0.004, z0 + 0.485), (x * 0.232, 0.085, z0 + 0.27), 0.055, 0.050, SH, 0.03, f)
            s.cap((x * 0.232, 0.085, z0 + 0.27), (x * 0.19, 0.25, z0 + 0.20), 0.048, 0.040, SH, 0.03, f)
            k.cap((x * 0.19, 0.24, z0 + 0.20), (x * 0.15, 0.36, z0 + 0.165), 0.028, 0.024, SKIN, 0.01).ell(
                (x * 0.14, 0.40, z0 + 0.158), (0.036, 0.052, 0.020), SKIN, 0.015
            )
    if z0 > 0.8:  # sitting down, the lap takes the shirt's edge
        s.hem(z0 - 0.055, z0 + 0.08)
    q = 1.25 if hi else 1
    return s.mesh(0.0125 if hi else 0.019, int(900 * q)), k.mesh(0.0085 if hi else 0.012, int(620 * q))


def sitting():
    P, f = "#1010d0", folds(0.004, 30)
    g, k = sdf.Body(), sdf.Body()
    g.ell((0, -0.01, 0.50), (0.178, 0.150, 0.10), P, 0.04, f)
    for x in (-1, 1):
        g.cap((x * 0.085, 0.02, 0.505), (x * 0.105, 0.40, 0.515), 0.082, 0.066, P, 0.03, f).cap(
            (x * 0.105, 0.405, 0.50), (x * 0.10, 0.415, 0.14), 0.064, 0.052, P, 0.03, f
        )
        k.cap((x * 0.10, 0.415, 0.16), (x * 0.10, 0.415, 0.06), 0.034, 0.032, SKIN, 0.015).ell((x * 0.102, 0.475, 0.038), (0.040, 0.105, 0.032), SKIN, 0.015).ell(
            (x * 0.102, 0.478, 0.010), (0.047, 0.122, 0.012), "#2a211d", 0.004
        )
    s, a = torso(0.47)
    return [(s, 0), (a, 3), (g.mesh(0.0185, 800), 0), (k.mesh(0.0125, 420), 0)]


def standing():
    P, f = "#1010d0", folds(0.004, 30)
    out = []
    g = sdf.Body().ell((0, 0, 0.90), (0.162, 0.122, 0.12), P, 0.04, f)
    for x in (-1, 1):
        l, m = sdf.Body(), sdf.Body()
        l.cap((x * 0.080, 0, 0.88), (x * 0.082, 0.015, 0.47), 0.082, 0.064, P, 0.03, f).cap((x * 0.082, 0.015, 0.48), (x * 0.080, -0.008, 0.13), 0.062, 0.052, P, 0.03, f)
        m.cap((x * 0.08, -0.008, 0.16), (x * 0.08, -0.008, 0.06), 0.034, 0.032, SKIN, 0.03).ell((x * 0.08, 0.055, 0.038), (0.040, 0.105, 0.032), SKIN, 0.02).ell(
            (x * 0.08, 0.058, 0.010), (0.047, 0.122, 0.012), "#2a211d", 0.004
        )
        out += [(l.mesh(0.0185, 420), 1 if x < 0 else 2), (m.mesh(0.0125, 210), 1 if x < 0 else 2)]
    s, a = torso(0.86)
    return [(s, 0), (a, 3), (g.mesh(0.019, 260), 0)] + out


def clerk(kind, shirt, veil=None, arms="desk"):
    """stands behind a desk, a little closer to the camera's eye: more triangles, baked light"""
    s, a = torso(0.86, True, arms)
    g = sdf.Body().ell((0, 0, 0.88), (0.17, 0.128, 0.16), "#26323a", 0.04)
    for x in (-1, 1):
        g.cap((x * 0.080, 0, 0.86), (x * 0.085, -0.01, 0.10), 0.085, 0.055, "#26323a", 0.03).ell((x * 0.085, 0.05, 0.04), (0.045, 0.12, 0.045), "#14161a", 0.01)
    g = g.mesh(0.02, 620)
    f, h = head(kind, 0, 1.40, True)
    z = 0.86
    e, p = ((x, y, z + v) for x, y, v in ARMS[arms])
    m = sdf.join(
        s, a, g, f, h, rig=sdf.rig((0.175, -0.004, z + 0.485), e, p, waist=(0, 0, z), neck=(0, 0.0, 1.42))
    )
    for old, new in (("#10d010", shirt), ("#d01010", veil or shirt)):
        m[2][np.abs(m[2] - sdf.hexc(old)).sum(1) < 0.02] = sdf.hexc(new)
    return m


def someone(kind, shirt, trousers="#26323a", veil=None, sit=False, arms="slip", hi=True):
    """one whole person who can move by themselves, for the places next door too"""
    z = 0.47 if sit else 0.86
    L = [m for m, limb in (sitting() if sit else standing()) if limb != 3][1:]
    s, a = torso(z, hi, arms)
    L += [s, a, *head(kind, 0, z + 0.54 if not sit else 1.0, hi)]
    e, h = ((x, y, z + v) for x, y, v in ARMS[arms])
    legs = ((0.085, 0.02, 0.505), (0.105, 0.405, 0.51), (0.10, 0.415, 0.06)) if sit else ((0.08, 0, 0.88), (0.082, 0.015, 0.475), (0.08, -0.008, 0.085))
    m = sdf.join(*L, rig=sdf.rig((0.175, -0.004, z + 0.485), e, h, *legs, waist=(0, 0, z + 0.02), neck=(0, 0, z + 0.56 if not sit else 1.02), sit=sit))
    for old, new in (("#10d010", shirt), ("#1010d0", trousers), ("#d01010", veil or shirt)):
        m[2][np.abs(m[2] - sdf.hexc(old)).sum(1) < 0.02] = sdf.hexc(new)
    return m


PAL = ["#a87a58", "#94664a", "#10d010", "#1010d0", "#d01010", "#2a211d", "#1b1714", "#17181d", "#211c19", "#1c1613", "#8b8882", "#1a1412", "#2c211c", "#777169", "#8a5647", "#94594c", "#4a443f"]
# colours 2, 3 and 4 are shirt, trousers and veil: crowd.ts paints those per person


def crowd(parts):
    """name -> [(mesh, limb)], packed small. limb 0 body, 1 left leg, 2 right leg, 3 both forearms"""
    pal = np.array([sdf.hexc(c) for c in PAL])
    meta, st = {"pal": [[round(float(x), 4) for x in p] for p in pal], "m": {}}, []
    for n, L in parts.items():
        V, F, C = sdf.join(*[m for m, _ in L])
        leg = np.concatenate([np.full(len(m[0]), l) for m, l in L])
        id_ = np.argmin(((C[:, None] - pal[None]) ** 2).sum(-1), 1)
        F = lib.reorder(V, F)
        used, inv = np.unique(F, return_inverse=True)
        F = inv.reshape(-1, 3)
        V, leg, id_ = V[used], leg[used], id_[used]
        lo, hi = V.min(0), V.max(0)
        meta["m"][n] = [len(V), int(F.size), lo.round(4).tolist(), hi.round(4).tolist()]
        st += [lib.enc(lib.quant(V, lo, hi)), lib.enc((id_ + leg * 32).astype("u1")), lib.encI(F)]
        print("crowd", n, len(V), "verts", len(F), "tris")
    j = json.dumps(meta, separators=(",", ":")).encode()
    b = gzip.compress(struct.pack("<I", len(j)) + j + b"".join(st), 9)
    print("crowd", len(b) // 1024, "KB")
    return base64.b64encode(b).decode()


# ---------------------------------------------------------------- the place
FL = 0.30  # the floor, two steps up from the pavement


def chair(K, u, d, mat):
    """a moulded plastic chair: one bent shell on four legs"""
    pr = [(0.23, 0.43), (0.20, 0.455), (0.05, 0.445), (-0.14, 0.44), (-0.20, 0.50), (-0.235, 0.66), (-0.27, 0.86), (-0.285, 0.88)]
    n = 6
    g = []
    for i in range(n + 1):
        x = -0.22 + 0.44 * i / n
        e = abs(i / n * 2 - 1) ** 3
        g.append([(u + x * (1 - 0.10 * (q > 4)), d + y + 0.035 * e * (q > 3), FL + z + 0.03 * e * (q < 5)) for q, (y, z) in enumerate(pr)])
    K.patch(g, mat, vc=True, smooth=True)
    K.patch([[(p[0], p[1] - 0.012, p[2] - 0.012) for p in r] for r in g[::-1]], mat, vc=True, smooth=True)
    for a in (-0.18, 0.18):
        K.tube((u + a * 1.12, d + 0.21, FL), (u + a, d + 0.17, FL + 0.44), 0.014, "clSteel", 5)
        K.tube((u + a * 1.12, d - 0.27, FL), (u + a, d - 0.17, FL + 0.46), 0.014, "clSteel", 5)


def build(K):
    pictures()
    U0, U1, BK = 0.55, 7.85, -3.0
    TOP = 3.02
    # floor, steps, back and side walls: teal dado, a red line, white above
    K.quad((U0, 0.12, FL), (U1, 0.12, FL), (U1, BK, FL), (U0, BK, FL), "img:cl-floor", dens=1.3)
    K.lbox(U0 - 0.2, U1 + 0.2, 0.0, 0.14, 0.1, FL, "clTop", "bu")
    K.lbox(U0 + 0.4, U1 - 0.4, 0.14, 0.50, 0.1, 0.20, "clTop", "bu")
    K.quad((U0, BK, FL), (U1, BK, FL), (U1, BK, 1.36), (U0, BK, 1.36), "clTeal", dens=0.8)
    K.quad((U0, BK, 1.42), (U1, BK, 1.42), (U1, BK, TOP), (U0, BK, TOP), "clWhite", dens=0.9)
    K.lbox(U0, U1, BK, BK + 0.03, 1.35, 1.43, "clRed", "b", dens=0.6)
    for a, s in ((U0, 1), (U1, -1)):
        for z0, z1, m in ((FL, 1.36, "clTeal"), (1.42, TOP, "clWhite"), (1.36, 1.42, "clRed")):
            q = [(a, BK, z0), (a, -0.2, z0), (a, -0.2, z1), (a, BK, z1)]
            K.quad(*(q if s < 0 else [q[1], q[0], q[3], q[2]]), m, dens=0.8)
    K.quad((U0, BK, TOP), (U1, BK, TOP), (U1, 0.9, TOP), (U0, 0.9, TOP), "clWhite", dens=0.5)
    # the outer walls lean out as they rise, the way houses here did in the fifties
    for sgn, b, t in ((1, U0, 0.12), (-1, U1, 8.28)):
        o = 0.22 * -sgn
        for z0, z1 in ((0, TOP + 0.02),):
            f = lambda z: b + (t - b) * z / TOP
            A = [(f(z0) + o, 0.16, z0), (f(z0), 0.16, z0), (f(z1), 0.16, z1), (f(z1) + o, 0.16, z1)]
            K.quad(*(A if sgn > 0 else [A[1], A[0], A[3], A[2]]), "clMint", n=(1, 3))
            for k in (0, 1):
                e = f if k else (lambda z: f(z) + o)
                Q = [(e(z0), 0.16, z0), (e(z0), -0.2, z0), (e(z1), -0.2, z1), (e(z1), 0.16, z1)]
                inner = (k == 1) == (sgn > 0)
                K.quad(*(Q if inner else [Q[1], Q[0], Q[3], Q[2]]), "clMint", dens=0.8)
    K.lbox(0.02, U0, -5, -0.2, 0, TOP, "wallWhite", "bfur", dens=0.4)
    K.lbox(U1, 8.38, -5, -0.2, 0, TOP, "wallWhite", "bful", dens=0.4)
    # one roof, low on the left and high on the right, with the front filled in up to it
    zl, zr = 3.42, 4.72
    rz = lambda u: zr + (zl - zr) * (u + 0.15) / 8.7
    a, b = -0.15, 8.55
    K.quad((a, 0.18, TOP), (b, 0.18, TOP), (b, 0.18, rz(b) - 0.2), (a, 0.18, rz(a) - 0.2), "clMint")
    K.quad((a, 1.05, rz(a) - 0.24), (b, 1.05, rz(b) - 0.24), (b, 1.05, rz(b)), (a, 1.05, rz(a)), "clTop", dens=0.9)
    K.quad((a, 1.05, rz(a)), (b, 1.05, rz(b)), (b, -5, rz(b) - 0.5), (a, -5, rz(a) - 0.5), "conc", dens=0.4)
    K.quad((a, -5, rz(a) - 0.74), (b, -5, rz(b) - 0.74), (b, 1.05, rz(b) - 0.24), (a, 1.05, rz(a) - 0.24), "clWhite", dens=0.6)
    K.quad((a, -5, rz(a) - 0.74), (a, 1.05, rz(a) - 0.24), (a, 1.05, rz(a)), (a, -5, rz(a) - 0.5), "clTop", dens=0.6)
    K.quad((b, 1.05, rz(b) - 0.24), (b, -5, rz(b) - 0.74), (b, -5, rz(b) - 0.5), (b, 1.05, rz(b)), "clTop", dens=0.6)
    K.quad((a, 0.16, TOP), (a, 0.16, rz(a) - 0.3), (a, -5, rz(a) - 0.8), (a, -5, TOP), "clMint", dens=0.4)
    # two thin red legs in a V hold the high end
    for x in (-0.02, 0.78):
        K.tube((0.40, 0.92, 0.1), (x, 0.92, rz(x) - 0.22), 0.042, "clRed", 10)
    for x in (7.75, 8.42):
        K.tube((8.08, 0.92, 0.1), (x, 0.92, rz(x) - 0.22), 0.042, "clRed", 10)
    # the lit sign: painted at runtime, glows with the power
    # it stops short of u 3.4, where the house gets its wire from the pole
    s0, s1, z0, z1 = 0.74, 3.32, 2.98, 4.14
    K.lbox(s0 - 0.05, s1 + 0.05, 1.07, 1.25, z0 - 0.05, z1 + 0.05, "clTeal", "b")
    K.META["sign"] = [K.pt(u, 1.262, z) for u, z in ((s1, z0), (s0, z0), (s0, z1), (s1, z1))]
    K.light("A", ((s0 + s1) / 2, 2.1, 3.2), 150, r=0.6)
    for u in (s0 + 0.5, s1 - 0.5):
        K.tube((u, 0.18, 3.3), (u, 1.07, 3.3), 0.03, "iron", 5)
    # breeze blocks where the front is low
    for i in range(10):
        for j in range(2):
            u, z = 3.75 + i * 0.36, 3.05 + j * 0.34
            if z + 0.36 > rz(u + 0.36) - 0.26:
                continue
            K.quad((u, 0.19, z), (u + 0.32, 0.19, z), (u + 0.32, 0.19, z + 0.30), (u, 0.19, z + 0.30), "img:roster", dens=1.3)
    # chairs, and what hangs over them
    K.META["seats"] = []
    for i in range(8):
        u = 6.02 - i * 0.52
        chair(K, u, -2.42, "clRed" if i % 2 else "clTeal")
        K.META["seats"].append([round(u, 3), -2.36])
    f = BK + 0.012
    H.poster(K, "cl-line", 5.50, 2.02, 0.92, 0.60, f)
    H.poster(K, "cl-tooth", 2.05, 1.86, 0.52, 0.68, f)
    H.poster(K, "kalender", 6.62, 1.72, 0.40, 0.34, f, 0.02)
    # the TV on its bracket, tipped toward the chairs and the street
    tu, tw, th = 4.20, 2.0, 1.14
    c, s = math.cos(0.14), math.sin(0.14)
    T = lambda x, y, o=0.0: (tu + x, -2.42 + (1.14 - y) * s * 1.0 * -1 + 0.14 + o * c, 1.76 + y * c - o * s)
    K.META["tv"] = [K.pt(*T(x, y, 0.004)) for x, y in ((tw / 2, 0), (-tw / 2, 0), (-tw / 2, th), (tw / 2, th))]
    e = 0.05
    K.quad(T(-tw / 2 - e, -e), T(tw / 2 + e, -e), T(tw / 2 + e, th + e), T(-tw / 2 - e, th + e), "black", vc=True)
    for x0, x1, y0, y1 in ((-tw / 2 - e, tw / 2 + e, -e, -e), (-tw / 2 - e, tw / 2 + e, th + e, th + e)):
        K.quad(T(x0, y0, -0.09), T(x1, y0, -0.09), T(x1, y0), T(x0, y0), "black", vc=True)
    K.tube((tu, -2.6, 2.4), (tu, BK, 2.4), 0.05, "iron", 6)
    # tubes on the ceiling
    for a_ in (1.75, 5.35):
        K.tl((a_, -1.1, 2.96), (a_ + 1.25, -1.1, 2.96), "A")
        K.lbox(a_ - 0.06, a_ + 1.31, -1.16, -1.04, 2.965, 3.01, "enamel", "t", vc=True)
        K.light("A", (a_ + 0.62, -1.1, 2.9), 62, kind="AREA", size=(0.3, 1.3))
    # the emergency lamp, on its own battery: a box with two round heads, on the bare wall between the TV and the board of counter 2
    eu, ez = 2.66, 2.44
    K.lbox(eu - 0.23, eu + 0.23, BK, BK + 0.13, ez - 0.10, ez + 0.08, "clTop", "b", vc=True)
    K.lbox(eu - 0.15, eu + 0.15, BK + 0.13, BK + 0.135, ez - 0.06, ez + 0.02, "clRed", "b", vc=True)
    K.META["lamp"] = []
    for x in (-0.15, 0.15):
        h0, h1 = (eu + x, BK + 0.07, ez + 0.17), (eu + x * 1.35, BK + 0.22, ez + 0.12)
        q = lambda t, h0=h0, h1=h1: tuple(i + (j - i) * t for i, j in zip(h0, h1))
        K.tube((eu + x, BK + 0.065, ez + 0.07), h0, 0.018, "black", 6)
        K.tube(h0, h1, 0.05, "black", 14, r2=0.105, caps=True, vc=True)
        K.tube(q(0.9), q(1.12), 0.088, "bulb", 14, r2=0.07, caps=True, vc=True, em=5, es=9)
        K.META["lamp"].append([round(v, 3) for v in q(1.2)])
    K.light("B", (eu, BK + 0.62, ez), 15, 0.12)
    # a counter on each side. The clerk stands by the wall, the patient in the room
    K.META["desk"] = []
    for n, sgn, w in ((1, -1, U1), (2, 1, U0)):
        X = lambda x: w + sgn * x
        lo, hi = sorted((X(0.72), X(1.24)))
        K.lbox(lo, hi, -1.75, -0.42, FL, FL + 0.98, "clMint", "u")
        K.lbox(lo - 0.05, hi + 0.05, -1.80, -0.36, FL + 0.98, FL + 1.03, "clTop")
        q = -0.41
        K.quad((lo + 0.03, q, FL + 0.17), (hi - 0.03, q, FL + 0.17), (hi - 0.03, q, FL + 0.17 + 0.58), (lo + 0.03, q, FL + 0.75), f"img:cl-loket{n}", dens=2.2)
        # shelf of folders on the wall behind
        a0, a1 = -2.2, -0.75
        p = [(w + sgn * 0.015, a0, 1.44), (w + sgn * 0.015, a1, 1.44), (w + sgn * 0.015, a1, 2.55), (w + sgn * 0.015, a0, 2.55)]
        K.quad(*(p if sgn < 0 else [p[1], p[0], p[3], p[2]]), "img:cl-map", dens=1.3)
        # little screen, a bell lamp, pens
        K.lbox(X(0.86) - 0.02, X(0.86) + 0.02, -1.62, -1.20, FL + 1.12, FL + 1.42, "black", vc=True)
        K.tube((X(0.86), -1.41, FL + 1.03), (X(0.86), -1.41, FL + 1.15), 0.02, "black", 6)
        K.lathe((X(0.92), -0.78, FL + 1.03), [(0.055, 0), (0.06, 0.03), (0.05, 0.035)], "clSteel", 12)
        K.lathe((X(0.98), -1.12, FL + 1.03), [(0.03, 0), (0.035, 0.10)], "potB", 8)
        for i in range(3):
            K.tube((X(0.98), -1.12, FL + 1.05), (X(0.98) + 0.04 * (i - 1), -1.12 + 0.02 * i, FL + 1.23), 0.005, ["g1", "g3", "black"][i], 3)
        K.META["desk"].append(dict(u=round(X(1.66), 3), d=-0.92, bell=[round(X(0.92), 3), -0.78, FL + 1.07], led=[round(X(0.98), 3), -0.30, 2.42], face=-sgn))
        # the number board hangs from the ceiling over the desk
        lu = X(0.98)
        K.lbox(lu - 0.60, lu + 0.60, -0.42, -0.315, 2.20, 2.64, "black", vc=True)
        for x in (-0.45, 0.45):
            K.tube((lu + x, -0.37, 2.64), (lu + x, -0.37, TOP), 0.012, "clSteel", 4)
        K.mesh(
            clerk("hijab", "#5fae9d", "#f0ead8") if n == 1 else clerk("short", "#5fae9d"),
            (X(0.36), -1.02, FL),
            -sgn * math.pi / 2,
            1.0,
            name=f"clerk{n}",
        )
    # number machine on its post
    mu, md = 3.28, -0.30
    K.lathe((mu, md, FL), [(0.17, 0), (0.17, 0.02), (0.03, 0.04), (0.028, 0.72)], "clSteel", 14)
    K.lbox(mu - 0.15, mu + 0.15, md - 0.11, md + 0.10, FL + 0.70, FL + 1.10, "clRed", vc=True)
    K.quad((mu - 0.14, md + 0.103, FL + 0.71), (mu + 0.14, md + 0.103, FL + 0.71), (mu + 0.14, md + 0.103, FL + 1.09), (mu - 0.14, md + 0.103, FL + 1.09), "img:cl-ambil", dens=2.6)
    K.META["machine"] = [mu, md + 0.13, FL + 0.84]
    # drinking water: the blue bottle upside down on its stand
    wu, wd = 6.72, -2.66
    K.lbox(wu - 0.16, wu + 0.16, wd - 0.16, wd + 0.16, FL, FL + 0.92, "clTop", vc=True)
    K.lathe((wu, wd, FL + 0.92), [(0.05, 0), (0.06, 0.06), (0.135, 0.11), (0.14, 0.26), (0.13, 0.28), (0.14, 0.30), (0.14, 0.42), (0.10, 0.46), (0, 0.47)], "clBlue", 16)
    # a wall fan, its blades turn at runtime
    fu, fz = 6.72, 2.42
    K.tube((fu, BK, fz - 0.12), (fu, BK + 0.18, fz), 0.022, "clTop", 6)
    for r in (0.23, 0.15, 0.07):
        n = 20
        P = [(fu + r * math.cos(i / n * 6.2832), BK + 0.34 - (r * r) * 0.9, fz + r * math.sin(i / n * 6.2832)) for i in range(n + 1)]
        [K.tube(p, q_, 0.0055, "clSteel", 3) for p, q_ in zip(P, P[1:])]
    for i in range(8):
        t = i / 8 * 6.2832
        K.tube((fu, BK + 0.35, fz), (fu + 0.23 * math.cos(t), BK + 0.29, fz + 0.23 * math.sin(t)), 0.0045, "clSteel", 3)
    K.META["fan"] = [fu, BK + 0.26, fz]
    # shoes left at the step, plants, an umbrella stand
    for i, (u, dd) in enumerate(((1.75, 0.32), (1.88, 0.33), (2.2, 0.30), (2.33, 0.34), (4.7, 0.33), (4.84, 0.29), (5.3, 0.32), (5.44, 0.31), (5.95, 0.70), (6.1, 0.74))):
        H.sandal(K, u, dd, R.uniform(2.9, 3.4), 0.205 if dd < 0.5 else 0.105, ["g1", "g1", "g3", "g3", "black", "black", "g5", "g5", "g2", "g2"][i])
    K.pot(0.92, 0.72, 0.19, 0.36, 1)
    K.pot(7.35, 0.70, 0.20, 0.38, 1)
    K.pot(7.0, 0.80, 0.13, 0.24, 2)
    K.META["floor"] = FL
    K.META["low"] = [K.pt(b, 1.06, rz(b) - 0.22), K.pt(a, 1.06, rz(a) - 0.22)]
    K.META["gate"] = dict(door=[4.15, 0.75], inn=[0.25, 0.62], out=[8.6, 0.62])
    K.META["rail"] = [2.93, BK + 0.06, 1.78]
    K.META["crowd"] = crowd(
        dict(
            sit=sitting(),
            stand=standing(),
            **{k: [(m, 0) for m in head(k)] for k in ("short", "hijab", "bun", "grey", "peci")},
        )
    )

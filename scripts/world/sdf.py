"""Soft bodies from distance fields: people, cats, cloth. Body frame: x right, y forward, z up."""

import numpy as np
from skimage.measure import marching_cubes

hexc = lambda h: np.array([(int(h[i : i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])


class Body:
    def __init__(s):
        s.p = []

    def ell(s, c, r, col, k=0.03, fold=None):
        s.p.append(("e", np.array(c, float), np.array(r, float), col, k, fold))
        return s

    def cap(s, a, b, ra, rb, col, k=0.03, fold=None):
        s.p.append(("c", np.array(a, float), np.array(b, float), ra, rb, col, k, fold))
        return s

    def drum(s, c, r, hh, col, k=0.01, rd=0.012):
        s.p.append(("d", np.array(c, float), np.array([r[0], r[1], hh], float), col, k, rd))
        return s

    def _d(s, q, P):
        if q[0] == "d":  # an upright drum with a soft edge: a peci, a glass
            _, c, r, col, k, rd = q
            v = P - c
            w = v[..., :2] / r[:2]
            l = np.linalg.norm(w, axis=-1)
            a = (l - 1) * min(r[0], r[1]) + rd
            b = np.abs(v[..., 2]) - r[2] + rd
            return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - rd, col, k
        if q[0] == "e":
            _, c, r, *_ = q
            v = (P - c) / r
            l = np.linalg.norm(v, axis=-1)
            l2 = np.linalg.norm(v / r, axis=-1)
            d = l * (l - 1) / np.maximum(l2, 1e-5)
            col, k, f = q[3:]
        else:
            _, a, b, ra, rb, col, k, f = q
            ab = b - a
            t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
            d = np.linalg.norm(P - (a + t[..., None] * ab), axis=-1) - (ra + (rb - ra) * t)
        if f:
            d = d + f(P)
        return d, col, k

    def mesh(s, res=0.016, tris=None, lo=None, hi=None):
        L = []
        H = []
        for q in s.p:
            if q[0] in "ed":
                L.append(q[1] - q[2])
                H.append(q[1] + q[2])
            else:
                r = max(q[3], q[4])
                L.append(np.minimum(q[1], q[2]) - r)
                H.append(np.maximum(q[1], q[2]) + r)
        lo = np.min(L, 0) - 0.06
        hi = np.max(H, 0) + 0.06
        n = np.ceil((hi - lo) / res).astype(int) + 1
        G = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * res for i in range(3)], indexing="ij"), -1).astype("f4")
        D = None
        for q in s.p:
            d, _, k = s._d(q, G)
            if D is None:
                D = d
                continue
            h = np.clip(0.5 + 0.5 * (D - d) / k, 0, 1)
            D = D * (1 - h) + d * h - k * h * (1 - h)
        V, F, N, _ = marching_cubes(D, 0.0, spacing=(res,) * 3)
        V = V + lo
        # outward faces
        a = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        g = N[F].mean(1)
        if (a * g).sum() < 0:
            F = F[:, ::-1]
        if tris:
            V, F = decimate(V, F, tris)
        best = np.full(len(V), 9e9)
        C = np.zeros((len(V), 3))
        for q in s.p:
            d, col, _ = s._d(q, V)
            m = d < best - 0.0
            best = np.where(m, d, best)
            c = col(V) if callable(col) else np.broadcast_to(hexc(col), (len(V), 3))
            C[m] = c[m]
        vol = (np.cross(V[F[:, 0]], V[F[:, 1]]) * V[F[:, 2]]).sum()
        if vol < 0:
            F = F[:, ::-1]
        return V, F, C


def decimate(V, F, n):
    import bpy

    me = bpy.data.meshes.new("d")
    me.from_pydata(V.tolist(), [], F.tolist())
    o = bpy.data.objects.new("d", me)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new("d", "DECIMATE")
    m.ratio = min(1, n / len(F))
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg).to_mesh()
    e.calc_loop_triangles()
    v = np.empty(len(e.vertices) * 3, "f4")
    e.vertices.foreach_get("co", v)
    t = np.empty(len(e.loop_triangles) * 3, "i4")
    e.loop_triangles.foreach_get("vertices", t)
    v = v.reshape(-1, 3).astype(float)
    t = t.reshape(-1, 3).astype(int)
    bpy.data.objects.remove(o)
    return v, t


def join(*ms):
    V = []
    F = []
    C = []
    n = 0
    for v, f, c in ms:
        V.append(v)
        F.append(f + n)
        C.append(c)
        n += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


SK, SK2 = "#a87a58", "#94664a"


def plaid(a, b, c, s=26.0):
    """woven bands: wide enough to survive on the vertices"""
    a, b, c = map(hexc, (a, b, c))

    def f(P):
        u = np.arctan2(P[:, 0], P[:, 1] + 0.25) * 0.42
        v = P[:, 2] + P[:, 1] * 0.6
        sm = lambda x: np.clip(x * 2.2 + 0.5, 0, 1)[:, None]
        m = sm(np.sin(u * s * 1.25))
        n = sm(np.sin(v * s * 1.25))
        o = a * (1 - m * 0.6) + b * m * 0.6
        o = o * (1 - n * 0.55) + b * n * 0.55
        k = sm(np.sin(v * s * 0.62 + 1.2) - 0.93) * 0.55
        return o * (1 - k) + c * k

    return f


def face(h, y, z, brow="#4a443f", lip="#8a5647", grey=None):
    """a head, looking along +y. (y,z) is the middle of the skull. Each garment is its own mesh, so the edges between them stay clean."""
    h.ell((0, y, z), (0.071, 0.088, 0.098), SK, 0.02).ell((0, y + 0.030, z - 0.053), (0.050, 0.050, 0.052), SK, 0.025).ell(
        (0, y + 0.062, z - 0.087), (0.024, 0.018, 0.017), SK, 0.015
    ).cap((0, y + 0.078, z + 0.005), (0, y + 0.096, z - 0.029), 0.0085, 0.0135, SK, 0.010)
    if grey:
        h.ell((0, y - 0.042, z + 0.005), (0.0735, 0.075, 0.080), grey, 0.006)
    for x in (-1, 1):
        if grey:
            h.ell((x * 0.071, y - 0.010, z - 0.017), (0.011, 0.021, 0.030), SK, 0.008)
        h.ell((x * 0.030, y + 0.066, z - 0.017), (0.022, 0.014, 0.013), SK, 0.012).ell(
            (x * 0.028, y + 0.0785, z + 0.002), (0.0115, 0.0052, 0.0048), "#1a1412", 0.002
        ).cap((x * 0.017, y + 0.081, z + 0.023), (x * 0.043, y + 0.071, z + 0.022), 0.0040, 0.0032, brow, 0.003)
    return h.ell((0, y + 0.0795, z - 0.059), (0.0175, 0.006, 0.0032), lip, 0.003)


def bapak():
    """a man resting on the bench: pale shirt, dark sarong, peci, both hands on his knees"""
    SH = "#b4c4c8"
    fd = lambda P: 0.004 * np.sin(P[..., 2] * 46 + P[..., 0] * 17) * np.sin(P[..., 0] * 21 + P[..., 1] * 9)
    fold = lambda P: 0.006 * np.sin(P[..., 0] * 34 + P[..., 2] * 14)
    fm = lambda P: 0.006 * np.sin(P[..., 0] * 30 + P[..., 2] * 10 + P[..., 1] * 8)
    pl = lambda P: hexc("#5b2632") * (1 + 0.45 * np.sin(P[:, 0] * 34 + P[:, 2] * 14))[:, None]
    s, g, k = Body(), Body(), Body()
    s.ell((0, -0.02, 0.82), (0.172, 0.128, 0.26), SH, 0.04, fd).cap(
        (-0.135, -0.02, 1.035), (0.135, -0.02, 1.035), 0.066, 0.066, SH, 0.06, fd
    ).ell((0, 0.02, 0.70), (0.168, 0.142, 0.13), SH, 0.05, fd).cap((0, -0.012, 1.07), (0, -0.004, 1.105), 0.064, 0.060, SH, 0.01)
    for x in (-1, 1):
        s.cap((x * 0.175, -0.02, 1.03), (x * 0.228, 0.03, 0.83), 0.056, 0.057, SH, 0.025, fd)
        k.cap((x * 0.222, 0.02, 0.86), (x * 0.238, 0.055, 0.785), 0.038, 0.037, SK, 0.008).cap(
            (x * 0.238, 0.055, 0.785), (x * 0.165, 0.315, 0.670), 0.036, 0.026, SK, 0.02
        ).ell((x * 0.155, 0.372, 0.660), (0.035, 0.050, 0.020), SK, 0.018).cap(
            (x * 0.128, 0.35, 0.668), (x * 0.116, 0.39, 0.655), 0.012, 0.010, SK, 0.01
        )
        for q in (-1.4, -0.45, 0.45, 1.4):
            k.cap((x * 0.155 + q * 0.017, 0.395, 0.660), (x * 0.152 + q * 0.019, 0.440, 0.642), 0.0098, 0.0085, SK, 0.005)
        k.cap((x * 0.11, 0.42, 0.18), (x * 0.11, 0.43, 0.06), 0.036, 0.032, SK, 0.015).ell(
            (x * 0.112, 0.49, 0.045), (0.040, 0.105, 0.030), SK, 0.015
        ).ell((x * 0.112, 0.49, 0.012), (0.048, 0.125, 0.014), "#27303f", 0.004)
        g.cap((x * 0.095, 0.03, 0.555), (x * 0.135, 0.42, 0.565), 0.095, 0.078, pl, 0.05, fm).cap(
            (x * 0.135, 0.43, 0.545), (x * 0.115, 0.43, 0.20), 0.080, 0.088, pl, 0.05, fm
        )
    g.ell((0, -0.03, 0.56), (0.195, 0.175, 0.12), pl, 0.04, fold).ell((0, 0.24, 0.535), (0.14, 0.22, 0.07), pl, 0.06, fold).ell(
        (0, 0.44, 0.34), (0.13, 0.055, 0.19), pl, 0.05, fold
    )
    h = Body()
    h.cap((0, -0.012, 1.06), (0, 0.01, 1.19), 0.049, 0.050, SK, 0.02)
    face(h, 0.02, 1.270, grey="#6d6a66").drum((0, 0.012, 1.360), (0.0815, 0.0985), 0.043, "#17181d", 0.004, 0.010)
    return join(s.mesh(0.0125, 2600), g.mesh(0.0135, 2600), k.mesh(0.0065, 3400), h.mesh(0.0062, 4200))


def ibu():
    """bu Sri behind her counter"""
    B = "#d8b98a"
    fd = lambda P: 0.004 * np.sin(P[..., 0] * 46 + P[..., 2] * 18)
    sh = lambda P: hexc(B) * (1 + 0.16 * np.sin(P[:, 0] * 46 + P[:, 2] * 18))[:, None]
    hj = lambda P: hexc("#3f8f86") * (1 + 0.30 * np.sin(P[:, 0] * 40 + P[:, 1] * 30 + P[:, 2] * 12))[:, None]
    hf = lambda P: 0.0035 * np.sin(P[..., 0] * 40 + P[..., 1] * 30 + P[..., 2] * 12)
    s, k, j, h = Body(), Body(), Body(), Body()
    s.ell((0, 0, 1.0), (0.175, 0.13, 0.30), sh, 0.05, fd).cap((-0.13, 0, 1.235), (0.13, 0, 1.235), 0.075, 0.075, sh, 0.05, fd)
    for x in (-1, 1):
        s.cap((x * 0.18, 0, 1.215), (x * 0.245, 0.09, 1.01), 0.058, 0.052, sh, 0.03, fd).cap(
            (x * 0.245, 0.09, 1.01), (x * 0.165, 0.26, 1.045), 0.050, 0.044, sh, 0.03, fd
        )
        k.cap((x * 0.18, 0.24, 1.04), (x * 0.135, 0.31, 1.055), 0.027, 0.024, SK, 0.01).ell(
            (x * 0.120, 0.350, 1.055), (0.034, 0.046, 0.020), SK, 0.015
        ).cap((x * 0.094, 0.335, 1.066), (x * 0.078, 0.372, 1.062), 0.011, 0.009, SK, 0.008)
        for q in (-1.4, -0.45, 0.45, 1.4):
            k.cap((x * 0.115 + q * 0.016, 0.375, 1.055), (x * 0.105 + q * 0.017, 0.418, 1.043), 0.0092, 0.0080, SK, 0.005)
    j.ell((0, 0.005, 1.27), (0.160, 0.128, 0.125), hj, 0.05, hf).ell((0, 0.005, 1.475), (0.093, 0.108, 0.122), hj, 0.05, hf).ell(
        (0, 0.045, 1.375), (0.070, 0.075, 0.06), hj, 0.04, hf
    )
    face(h, 0.047, 1.462, brow="#2c211c", lip="#94594c")
    return join(s.mesh(0.0125, 2600), k.mesh(0.0065, 2200), j.mesh(0.0095, 2600), h.mesh(0.0062, 3600))


def cat(col="#c77a34", col2="#e9c493", sit=False):
    s = Body()
    st = lambda P: np.where((np.sin(P[:, 1] * 78 + np.abs(P[:, 0]) * 24) > 0.35)[:, None], hexc(col) * 0.62, hexc(col))
    if sit:
        s.ell((0, 0, 0.13), (0.075, 0.09, 0.13), st, 0.04).ell((0, 0.045, 0.17), (0.055, 0.055, 0.10), st, 0.04).cap(
            (-0.03, 0.085, 0.16), (-0.03, 0.10, 0.02), 0.022, 0.018, st, 0.02
        ).cap((0.03, 0.085, 0.16), (0.03, 0.10, 0.02), 0.022, 0.018, st, 0.02).cap(
            (0.05, -0.08, 0.03), (0.14, 0.0, 0.025), 0.02, 0.014, st, 0.02
        )
        h = (0, 0.075, 0.30)
    else:
        s.ell((0, 0, 0.085), (0.095, 0.17, 0.085), st, 0.04).ell((0, 0.13, 0.06), (0.07, 0.07, 0.055), st, 0.04).cap(
            (0.08, -0.12, 0.03), (0.115, 0.06, 0.03), 0.022, 0.016, st, 0.02
        )
        h = (0, 0.17, 0.165)
    hx, hy, hz = h
    s.ell(h, (0.056, 0.055, 0.05), st, 0.02).ell((hx, hy + 0.045, hz - 0.014), (0.024, 0.02, 0.017), col2, 0.012)
    for x in (-1, 1):
        s.cap((x * 0.033, hy - 0.005, hz + 0.035), (x * 0.042, hy - 0.01, hz + 0.07), 0.017, 0.004, col, 0.008).ell(
            (x * 0.022, hy + 0.050, hz + 0.01), (0.008, 0.006, 0.009), "#0e0f08", 0.003
        )
    return s.mesh(0.008, 2400)


def walker():
    """someone on the way home: body, and two legs that swing"""
    fd = lambda P: 0.004 * np.sin(P[..., 0] * 50 + P[..., 2] * 22)
    J = "#45637f"
    s, g, k, h = Body(), Body(), Body(), Body()
    s.ell((0, 0, 1.12), (0.175, 0.12, 0.30), J, 0.05, fd).cap((-0.14, 0, 1.36), (0.14, 0, 1.36), 0.070, 0.070, J, 0.05).cap(
        (0.18, 0, 1.34), (0.23, 0.10, 1.12), 0.052, 0.045, J, 0.03, fd
    ).cap((0.23, 0.10, 1.12), (0.155, 0.21, 1.25), 0.042, 0.036, J, 0.03).cap(
        (-0.19, 0, 1.34), (-0.245, -0.02, 1.08), 0.052, 0.045, J, 0.03, fd
    ).cap(
        (-0.245, -0.02, 1.08), (-0.23, 0.07, 0.90), 0.042, 0.034, J, 0.03
    ).cap(
        (0, 0.0, 1.40), (0, 0.01, 1.45), 0.062, 0.058, J, 0.01
    )
    g.ell((0, 0, 0.88), (0.165, 0.125, 0.14), "#2b2e36", 0.04, fd)
    k.ell((0.148, 0.235, 1.285), (0.030, 0.034, 0.042), SK, 0.02).ell((-0.225, 0.095, 0.85), (0.026, 0.032, 0.045), SK, 0.02)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02).ell((0, 0.004, 1.632), (0.080, 0.092, 0.092), "#1b1714", 0.008)
    face(h, 0.03, 1.60, brow="#241c18")
    b = join(s.mesh(0.015, 2400), g.mesh(0.016, 600), k.mesh(0.009, 600), h.mesh(0.0085, 2200))
    legs = []
    for x in (-1, 1):
        l, m = Body(), Body()
        l.cap((x * 0.085, 0, 0.86), (x * 0.085, 0.02, 0.48), 0.08, 0.066, "#2b2e36", 0.03)
        m.cap((x * 0.085, 0.02, 0.52), (x * 0.08, -0.01, 0.10), 0.050, 0.036, SK, 0.03).ell(
            (x * 0.08, 0.05, 0.045), (0.043, 0.12, 0.036), SK, 0.02
        ).ell((x * 0.08, 0.05, 0.014), (0.050, 0.135, 0.016), "#7a2f2c", 0.004)
        legs.append(join(l.mesh(0.016, 400), m.mesh(0.012, 700)))
    return b, legs


def rider():
    """a rider under a raincoat"""
    s = Body()
    fd = lambda P: 0.010 * np.sin(P[..., 0] * 22 + P[..., 2] * 9) + 0.008 * np.sin(P[..., 1] * 26 + P[..., 2] * 12)
    P0 = "#1f5fa8"
    s.ell((0, -0.05, 1.08), (0.24, 0.20, 0.33), P0, 0.08, fd).cap((-0.17, 0, 1.30), (0.17, 0, 1.30), 0.09, 0.09, P0, 0.07, fd).cap(
        (-0.2, 0, 1.26), (-0.29, 0.42, 1.03), 0.09, 0.06, P0, 0.07, fd
    ).cap((0.2, 0, 1.26), (0.29, 0.42, 1.03), 0.09, 0.06, P0, 0.07, fd).ell((0, 0.20, 1.06), (0.27, 0.28, 0.10), P0, 0.09, fd).cap(
        (-0.15, -0.05, 0.82), (-0.2, 0.22, 0.72), 0.13, 0.12, P0, 0.07, fd
    ).cap(
        (0.15, -0.05, 0.82), (0.2, 0.22, 0.72), 0.13, 0.12, P0, 0.07, fd
    ).ell(
        (0, -0.18, 0.80), (0.24, 0.2, 0.16), P0, 0.07, fd
    )
    for x in (-1, 1):
        s.cap((x * 0.18, 0.24, 0.66), (x * 0.13, 0.10, 0.30), 0.055, 0.04, "#24262b", 0.03).ell(
            (x * 0.13, 0.16, 0.25), (0.045, 0.12, 0.04), "#1a1a1c", 0.02
        ).ell((x * 0.30, 0.46, 1.02), (0.035, 0.045, 0.04), "#1a1a1c", 0.02)
    s.cap((0, 0, 1.38), (0, 0.03, 1.45), 0.06, 0.06, SK, 0.03).ell((0, 0.04, 1.56), (0.125, 0.145, 0.135), "#c23a2c", 0.02).ell(
        (0, 0.10, 1.545), (0.105, 0.095, 0.07), "#12161c", 0.008
    )
    return s.mesh(0.017, 5200)

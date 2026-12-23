"""Soft bodies from distance fields: people, cats, cloth. Body frame: x right, y forward, z up."""

import math
import numpy as np
from skimage.measure import marching_cubes

hexc = lambda h: np.array([(int(h[i : i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])


class M(tuple):
    """(V, F, C), plus what a rig needs to know: how far each vertex is from each primitive, and where the skull is"""

    D = P = skull = rig = J = None


# ---- the rig. Fifteen bones, the same for everyone; a seated man just never uses his legs.
BONES = "hips chest head armL foreL handL armR foreR handR thighL shinL footL thighR shinR footR".split()


def rig(shoulder=None, elbow=None, hand=None, hip=None, knee=None, foot=None, L=None, R=None, waist=None, neck=None, skull=None, sit=False):
    """Joints in the body frame (x right, y forward, z up), given for the right side and mirrored. L and R override one side:
    rig(shoulder=(.18,0,1.2), elbow=.., hand=.., L=dict(hand=(-.1,.4,1.0))). hand is the palm, foot the ankle."""
    j = {}
    for sd, k, own in (("L", -1, L), ("R", 1, R)):
        for n, v in dict(shoulder=shoulder, elbow=elbow, hand=hand, hip=hip, knee=knee, foot=foot).items():
            v2 = (own or {}).get(n)
            if v2 is not None:
                j[n + sd] = tuple(v2)
            elif v is not None:
                j[n + sd] = (k * abs(v[0]), v[1], v[2])
    return dict(j=j, waist=waist, neck=neck, skull=skull, sit=sit)


def _segments(r):
    j, S = r["j"], {}
    w, n, h = (np.array(r[k], float) for k in ("waist", "neck", "skull"))
    S[0] = (w - (0, 0, 0.16), w - (0, 0, 0.04), 0.15)
    S[1] = (w + (0, 0, 0.08), n - (0, 0, 0.05), 0.14)
    S[2] = (n + (0, 0, 0.04), h, 0.06)
    for sd, b in (("L", 3), ("R", 6)):
        if "shoulder" + sd in j:
            a, e, p = (np.array(j[k + sd], float) for k in ("shoulder", "elbow", "hand"))
            S[b] = (a, e, 0.05)
            S[b + 1] = (e, p - (p - e) * 0.2, 0.04)
            S[b + 2] = (p - (p - e) * 0.05, p + (p - e) / np.linalg.norm(p - e) * 0.08, 0.03)
    for sd, b in (("L", 9), ("R", 12)):
        if "hip" + sd in j:
            a, e, p = (np.array(j[k + sd], float) for k in ("hip", "knee", "foot"))
            S[b] = (a, e, 0.08)
            S[b + 1] = (e, p, 0.05)
            S[b + 2] = (p + (0, 0, -0.03), p + (0, 0.12, -0.03), 0.03)
    return S


def _middle(q):
    """points along a primitive's length: together they say which bone it lies along, where its middle alone can be fooled"""
    if q[0] == "c":
        return np.array([q[1] + (q[2] - q[1]) * t for t in (0.1, 0.5, 0.9)])
    c, r = q[1], q[2]
    i = int(np.argmax(r))
    e = np.zeros(3)
    e[i] = max(0.0, r[i] - np.sort(r)[1]) + 0.35 * r[i]
    return np.array([c - e, c, c + e])


def _weights(m, S, soft=0.018):
    """each primitive belongs to the bone it lies along; a vertex to the two bones whose primitives are nearest to it.
    A hand on a knee stays out of it: what is thick or runs along the thigh is the leg's, and arms and legs never share a vertex."""
    ks = sorted(S)

    def d(c, k):
        a, b, r = S[k]
        ab = b - a
        t = np.clip((c - a) @ ab / (ab @ ab), 0, 1)
        return np.linalg.norm(c - a - ab * t) - r

    def lies(c):
        """P is a point per primitive, or a few. Someone sitting cross-legged has no leg bones, so an arm only gets what's really on it."""
        e = [np.mean([d(p, k) for p in np.atleast_2d(c)]) + (9 if 3 <= k < 9 and np.mean([d(p, k) for p in np.atleast_2d(c)]) > 0.06 else 0) for k in ks]
        return ks[int(np.argmin(e))]

    own = np.array([lies(c) for c in m.P])
    B = np.full((len(m[0]), 15), 9.0)
    for q, k in enumerate(own):
        B[:, k] = np.minimum(B[:, k], m.D[:, q])
    o = np.argsort(B, 1)[:, :2]
    # the second bone of a vertex on an arm is never a leg, nor the other way round
    arm, leg = (o >= 3) & (o < 9), o >= 9
    apart = (arm[:, 0] & leg[:, 1]) | (leg[:, 0] & arm[:, 1])
    o[apart, 1] = o[apart, 0]
    a, b = (np.take_along_axis(B, o[:, i : i + 1], 1)[:, 0] for i in (0, 1))
    w = 1 / (1 + np.exp(np.clip((a - b) / soft, -30, 0)))
    J = np.c_[o, np.round(w * 255)].astype(int)
    J[w > 0.985, 1] = J[w > 0.985, 0]
    return J


class Body:
    def __init__(s):
        s.p = []
        s.skull = None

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
        Ds = []
        for q in s.p:
            d, col, _ = s._d(q, V)
            Ds.append(d)
            m = d < best - 0.0
            best = np.where(m, d, best)
            c = col(V) if callable(col) else np.broadcast_to(hexc(col), (len(V), 3))
            C[m] = c[m]
        vol = (np.cross(V[F[:, 0]], V[F[:, 1]]) * V[F[:, 2]]).sum()
        if vol < 0:
            F = F[:, ::-1]
        m = M((V, F, C))
        m.D = np.stack(Ds, 1)
        m.P = [_middle(q) for q in s.p]
        m.skull = s.skull
        return m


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


def join(*ms, rig=None):
    """several meshes as one. With rig=sdf.rig(...) the person can move their arms; without one, anybody with a face()
    still breathes, shifts their weight and looks around."""
    V = []
    F = []
    C = []
    n = 0
    for v, f, c in ms:
        V.append(v)
        F.append(f + n)
        C.append(c)
        n += len(v)
    o = M((np.concatenate(V), np.concatenate(F), np.concatenate(C)))
    sk = next((m.skull for m in ms if getattr(m, "skull", None) is not None), None)
    if (rig or sk is not None) and all(getattr(m, "D", None) is not None for m in ms):
        r = dict(rig or dict(j={}, waist=None, neck=None, skull=None, sit=sk[2] < 1.4))
        r["skull"] = r["skull"] or tuple(sk)
        x, y, z = r["skull"]
        r["neck"] = r["neck"] or (x, y - 0.03, z - 0.15)
        r["waist"] = r["waist"] or (x, y - 0.05, z - (0.60 if r["sit"] else 0.62))
        S = _segments(r)
        o.rig = r
        o.J = np.concatenate([_weights(m, S) for m in ms])
        o.skull = sk
    return o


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
    h.skull = (0.0, y, z)
    h.ell((0, y, z), (0.071, 0.088, 0.098), SK, 0.02).ell((0, y + 0.030, z - 0.053), (0.050, 0.050, 0.052), SK, 0.025).ell(
        (0, y + 0.062, z - 0.087), (0.024, 0.018, 0.017), SK, 0.015
    ).cap((0, y + 0.078, z + 0.005), (0, y + 0.096, z - 0.029), 0.0085, 0.0135, SK, 0.010)
    if grey:
        h.ell((0, y - 0.042, z + 0.005), (0.0735, 0.075, 0.080), grey, 0.006)
    for x in (-1, 1):
        if grey:
            h.ell((x * 0.071, y - 0.010, z - 0.017), (0.011, 0.021, 0.030), SK, 0.008)
        h.ell((x * 0.030, y + 0.066, z - 0.017), (0.022, 0.014, 0.013), SK, 0.012).ell(
            (x * 0.028, y + 0.0785, z + 0.0015), (0.0105, 0.0054, 0.0062), "#1a1412", 0.002
        ).cap((x * 0.017, y + 0.081, z + 0.0225), (x * 0.043, y + 0.071, z + 0.0245), 0.0040, 0.0032, brow, 0.003)
    return h.ell((0, y + 0.0795, z - 0.059), (0.0175, 0.006, 0.0032), lip, 0.003)


def hat(h, kind, y, z):
    """peci, a knitted cap, or hair; (y, z) is the middle of the skull"""
    if kind == "peci":
        return h.drum((0, y - 0.008, z + 0.090), (0.0815, 0.0985), 0.043, "#17181d", 0.004, 0.010)
    if kind == "knit":
        return h.ell((0, y - 0.012, z + 0.040), (0.082, 0.097, 0.078), "#7a3330", 0.008).cap(
            (-0.03, y - 0.012, z + 0.036), (0.03, y - 0.012, z + 0.036), 0.066, 0.066, "#5e2624", 0.01
        )
    return h.ell((0, y - 0.026, z + 0.032), (0.080, 0.092, 0.092), "#1b1714", 0.008)


def stand(shirt, trousers, cap=None, R=None, L=None, sash=None, tris=1.0):
    """somebody on their feet in a jacket and long trousers. R and L are (elbow, hand); left out, the arm hangs.
    sash: the colour of a sarong worn over one shoulder, the way a night watchman keeps warm."""
    fd = lambda P: 0.004 * np.sin(P[..., 0] * 50 + P[..., 2] * 22)
    s, g, k, h = Body(), Body(), Body(), Body()
    J, T = shirt, trousers
    arm = {1: R or ((0.245, -0.01, 1.08), (0.225, 0.08, 0.865)), -1: L or ((-0.245, -0.01, 1.08), (-0.225, 0.08, 0.865))}
    s.ell((0, 0, 1.12), (0.172, 0.120, 0.30), J, 0.05, fd).cap((-0.13, 0, 1.355), (0.13, 0, 1.355), 0.070, 0.070, J, 0.05).cap(
        (0, 0, 1.40), (0, 0.01, 1.445), 0.060, 0.056, J, 0.01
    ).ell((0, 0, 0.92), (0.170, 0.128, 0.10), J, 0.04, fd)
    for x in (-1, 1):
        e, p = (np.array(v, float) for v in arm[x])
        w = p - (p - e) / np.linalg.norm(p - e) * 0.06
        s.cap((x * 0.182, 0, 1.335), e, 0.053, 0.046, J, 0.03, fd).cap(e, e + (w - e) * 0.86, 0.043, 0.038, J, 0.03, fd)
        k.cap(e + (w - e) * 0.8, w, 0.027, 0.025, SK, 0.01).ell(p, (0.030, 0.034, 0.040), SK, 0.02)
        g.cap((x * 0.088, 0, 0.84), (x * 0.088, 0.018, 0.48), 0.086, 0.066, T, 0.03, fd).cap(
            (x * 0.088, 0.018, 0.48), (x * 0.086, -0.012, 0.13), 0.064, 0.056, T, 0.03, fd
        )
        k.ell((x * 0.086, 0.045, 0.048), (0.042, 0.115, 0.036), SK, 0.02).ell((x * 0.086, 0.045, 0.014), (0.049, 0.130, 0.015), "#2a2d33", 0.004)
    g.ell((0, 0, 0.88), (0.160, 0.122, 0.12), T, 0.04, fd)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02)
    face(h, 0.03, 1.60, brow="#241c18")
    hat(h, cap, 0.03, 1.60)
    ms = [s.mesh(0.014, int(2400 * tris)), g.mesh(0.0145, int(1500 * tris)), k.mesh(0.009, int(1300 * tris)), h.mesh(0.0075, int(3000 * tris))]
    if sash:
        c = Body()
        pl = plaid(sash, "#1f2a3a", "#d8cba8", 30)
        for q in range(9):  # from the left shoulder across to the right hip, front and back
            a, b = q / 9, (q + 1) / 9
            for sd in (1, -1):
                f = lambda t: (-0.135 + 0.30 * t, sd * (0.075 + 0.075 * math.sin(math.pi * min(1, t * 1.15))), 1.41 - 0.50 * t)
                c.cap(f(a), f(b), 0.030, 0.034, pl, 0.03)
        c.cap((-0.135, -0.075, 1.425), (-0.135, 0.075, 1.425), 0.034, 0.034, pl, 0.03)
        ms.insert(1, c.mesh(0.012, int(1500 * tris)))
    side = {n: dict(elbow=arm[x][0], hand=arm[x][1]) for n, x in (("R", 1), ("L", -1))}
    return join(
        *ms, rig=rig((0.182, 0, 1.335), hip=(0.088, 0, 0.86), knee=(0.088, 0.018, 0.48), foot=(0.086, -0.01, 0.085), waist=(0, 0, 0.98), **side)
    )


def bapak(shirt="#b4c4c8", sarong="#5b2632", cap="peci", tris=1.0):
    """a man resting on the bench: pale shirt, dark sarong, peci, both hands on his knees"""
    SH = shirt
    fd = lambda P: 0.004 * np.sin(P[..., 2] * 46 + P[..., 0] * 17) * np.sin(P[..., 0] * 21 + P[..., 1] * 9)
    fold = lambda P: 0.006 * np.sin(P[..., 0] * 34 + P[..., 2] * 14)
    fm = lambda P: 0.006 * np.sin(P[..., 0] * 30 + P[..., 2] * 10 + P[..., 1] * 8)
    pl = lambda P: hexc(sarong) * (1 + 0.45 * np.sin(P[:, 0] * 34 + P[:, 2] * 14))[:, None]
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
    face(h, 0.02, 1.270, grey="#6d6a66" if cap else None)
    hat(h, cap, 0.02, 1.270)
    return join(
        s.mesh(0.0125, int(2600 * tris)),
        g.mesh(0.0135, int(2600 * tris)),
        k.mesh(0.0065, int(3400 * tris)),
        h.mesh(0.0062, int(4200 * tris)),
        rig=rig(
            (0.175, -0.02, 1.03), (0.238, 0.055, 0.785), (0.155, 0.365, 0.66), (0.09, 0, 0.555), (0.135, 0.43, 0.555), (0.112, 0.44, 0.06), sit=True
        ),
    )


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
    return join(
        s.mesh(0.0125, 2600),
        k.mesh(0.0065, 2200),
        j.mesh(0.0095, 2600),
        h.mesh(0.0062, 3600),
        rig=rig((0.18, 0, 1.215), (0.245, 0.09, 1.01), (0.122, 0.345, 1.055), waist=(0, 0, 0.86)),
    )


def cat(col="#c77a34", col2="#e9c493", sit=False, tris=1.0):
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
    s.skull = h
    # the tail is an arm to the rig, and it swishes
    tail = (
        dict(shoulder=(0.05, -0.08, 0.03), elbow=(0.10, -0.045, 0.028), hand=(0.14, 0.0, 0.025))
        if sit
        else dict(shoulder=(0.08, -0.12, 0.03), elbow=(0.098, -0.03, 0.03), hand=(0.115, 0.06, 0.03))
    )
    r = rig(R=tail, waist=(0, hy - 0.10, 0.10), neck=(0, hy - 0.03, hz - 0.05), sit=True)
    return join(s.mesh(0.008, int(2400 * tris)), rig=dict(r, tail=True))


def walker():
    """someone on the way home under an umbrella"""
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
    for x in (-1, 1):  # shorts to the knee, bare calves, sandals
        g.cap((x * 0.088, 0, 0.84), (x * 0.086, 0.02, 0.47), 0.086, 0.070, "#2b2e36", 0.03, fd)
        k.cap((x * 0.085, 0.02, 0.52), (x * 0.082, -0.022, 0.30), 0.048, 0.050, SK, 0.02).cap(
            (x * 0.082, -0.022, 0.30), (x * 0.08, -0.01, 0.10), 0.048, 0.031, SK, 0.03
        ).ell((x * 0.08, 0.05, 0.048), (0.041, 0.115, 0.034), SK, 0.02).ell((x * 0.08, 0.05, 0.014), (0.048, 0.130, 0.015), "#7a2f2c", 0.004)
        k.cap((x * 0.045, 0.075, 0.070), (x * 0.115, 0.075, 0.070), 0.011, 0.011, "#7a2f2c", 0.003)
    return join(
        s.mesh(0.014, 2400),
        g.mesh(0.0145, 1500),
        k.mesh(0.009, 2200),
        h.mesh(0.0085, 2200),
        rig=rig(
            (0.18, 0, 1.34),
            (0.23, 0.10, 1.12),
            (0.148, 0.225, 1.275),
            (0.088, 0, 0.86),
            (0.086, 0.022, 0.485),
            (0.08, -0.008, 0.085),
            L=dict(shoulder=(-0.19, 0, 1.34), elbow=(-0.245, -0.02, 1.08), hand=(-0.226, 0.085, 0.865)),
            waist=(0, 0, 0.98),
        ),
    )

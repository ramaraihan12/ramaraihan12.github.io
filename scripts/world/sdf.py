"""Soft bodies from distance fields: people, cats, cloth. Body frame: x right, y forward, z up."""

import math
import numpy as np
from skimage.measure import marching_cubes

hexc = lambda h: np.array([(int(h[i : i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])


class M(tuple):
    """(V, F, C), plus what a rig needs to know: how far each vertex is from each primitive, and where the skull is"""

    D = P = skull = rig = J = body = own = limb = None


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


def _owners(P, S):
    """the bone each primitive lies along"""
    ks = sorted(S)

    def d(c, k):
        a, b, r = S[k]
        ab = b - a
        t = np.clip((c - a) @ ab / (ab @ ab), 0, 1)
        return np.linalg.norm(c - a - ab * t) - r

    def lies(c):
        """P is a point per primitive, or a few. Someone sitting cross-legged has no leg bones, so an arm only gets what's really on it."""
        e = [
            np.mean([d(p, k) for p in np.atleast_2d(c)]) + (9 if 3 <= k < 9 and np.mean([d(p, k) for p in np.atleast_2d(c)]) > 0.06 else 0)
            for k in ks
        ]
        return ks[int(np.argmin(e))]

    return np.array([lies(c) for c in P])


def _split(m, S, legs):
    """An arm that hangs beside the chest would grow together with it, and tear like a web when it's lifted. So each arm, and each leg
    of the ones who walk, becomes a closed shape of its own that turns inside the shoulder or the hip like a ball in a cup."""
    own = _owners(m.P, S)
    b = m.body
    if b is None or b[0].marks:
        if b is not None:  # chin, cheeks, hair and hat all go with the head; only the neck under it is shared
            own = np.where(np.array([np.atleast_2d(p)[:, 2].mean() for p in m.P]) > b[0].skull[2] - 0.12, 2, own)
        m.own = own
        return [m]
    s, res, tris = b
    own, rest = own[: len(s.p)], own[len(s.p) :]
    thick = np.array([max(q[3], q[4]) if q[0] == "c" else np.median(q[2]) for q in s.p])
    # a skirt or an apron hangs over both legs and has to stretch, so what is that wide stays with the body
    g = np.array(
        [
            1 if 3 <= k < 6 else 2 if 6 <= k < 9 else 3 if 9 <= k < 12 and legs and t < 0.1 else 4 if k >= 12 and legs and t < 0.1 else 0
            for k, t in zip(own, thick)
        ]
    )
    if len(set(g)) < 2:
        m.own = np.r_[own, rest]
        return [m]
    out = []
    for q in sorted(set(g)):
        t = Body()
        t.p = [p for p, i in zip(s.p, g) if i == q]
        if q == 0:
            t.skull, t.holes, t.over, t.edge = s.skull, s.holes, s.over, s.edge
        out.append((t, t._raw(res)))
    n = sum(len(r[1]) for _, r in out)
    ms = []
    for (t, r), q in zip(out, sorted(set(g))):
        x = t.mesh(res, max(60, int(tris * len(r[1]) / n)) if tris else None, raw=r)
        x.own = own[g == q] if q else np.r_[own[g == q], rest]
        x.limb = {1: (3, 4, 5), 2: (6, 7, 8), 3: (9, 10, 11), 4: (12, 13, 14)}.get(q)
        ms.append(x)
    return ms


def _weights(m, S, r, soft=0.018):
    """a vertex goes with the two bones whose primitives are nearest to it. A hand on a knee stays out of it: what is thick or runs
    along the thigh is the leg's, and arms and legs never share a vertex. The waist bends over a hand's breadth, not along a line."""
    own = m.own
    B = np.full((len(m[0]), 15), 9.0)
    for q, k in enumerate(own):
        B[:, k] = np.minimum(B[:, k], m.D[:, q])
    o = np.argsort(B, 1)[:, :2]
    # the second bone of a vertex on an arm is never a leg, nor the other way round
    arm, leg = (o >= 3) & (o < 9), o >= 9
    apart = (arm[:, 0] & leg[:, 1]) | (leg[:, 0] & arm[:, 1])
    o[apart, 1] = o[apart, 0]
    a, b = (np.take_along_axis(B, o[:, i : i + 1], 1)[:, 0] for i in (0, 1))
    # the neck gives over its whole length too, so no gap opens at the collar
    wide = np.where(np.isin(o, (1, 2)).all(1), 0.04, soft)
    w = 1 / (1 + np.exp(np.clip((a - b) / wide, -30, 0)))
    J = np.c_[o, np.round(w * 255)].astype(int)
    J[w > 0.985, 1] = J[w > 0.985, 0]
    z, w0 = m[0][:, 2], r["waist"][2]
    if not r.get("tail"):
        # the head turns as one piece from the jaw up; the neck, and long hair, give way over their length down to the collar
        n = r["neck"][2]
        q = np.isin(J[:, :2], (1, 2)).all(1) & (J[:, :2] == 2).any(1)
        t = np.clip((z - (n - 0.065)) / 0.11, 0, 1)
        t = np.round(t * t * (3 - 2 * t) * 255)
        J[q] = np.c_[np.full(len(z), 2), np.where(t > 254, 2, 1), np.where(t > 254, 255, t)].astype(int)[q]
    trunk = np.isin(J[:, 0], (0, 1)) & (np.isin(J[:, 1], (0, 1)) | (J[:, 2] > 200))
    if not r.get("tail") and m.limb is None:
        t = np.clip((z - (w0 - (0.05 if r["sit"] else 0.10))) / 0.26, 0, 1)
        t = t * t * (3 - 2 * t)
        # cloth over both legs, a skirt or an apron: it swings between them. A shirt that ends at the hips stays with the hips.
        if not r["sit"] and "hipR" in r["j"] and z.min() < r["j"]["hipR"][2] - 0.12:
            x = np.clip(m[0][:, 0] / 0.22 + 0.5, 0, 1)
            cloth = z < r["j"]["hipR"][2]
            J[cloth] = np.c_[np.full(len(z), 9), np.full(len(z), 12), np.round((1 - x * x * (3 - 2 * x)) * 255)].astype(int)[cloth]
            trunk &= ~cloth
        J[trunk] = np.c_[np.ones(len(z)), np.zeros(len(z)), np.round(t * 255)].astype(int)[trunk]
    return J


class Body:
    def __init__(s):
        s.p = []
        s.skull = None
        s.marks = []
        s.holes = []
        s.over = []
        s.edge = None

    def ell(s, c, r, col, k=0.03, fold=None):
        s.p.append(("e", np.array(c, float), np.array(r, float), col, k, fold))
        return s

    def cap(s, a, b, ra, rb, col, k=0.03, fold=None):
        s.p.append(("c", np.array(a, float), np.array(b, float), ra, rb, col, k, fold))
        return s

    def drum(s, c, r, hh, col, k=0.01, rd=0.012):
        s.p.append(("d", np.array(c, float), np.array([r[0], r[1], hh], float), col, k, rd))
        return s

    def hole(s, c, r):
        """cut an ellipsoid out of the whole shape: the opening of a hijab, a hairline"""
        s.holes.append(("e", np.array(c, float), np.array(r, float), "#000000", 0.004, None))
        return s

    def collar(s, y, z, r, h, col):
        """a stand-up collar of its own, finer than the shirt, so its edge round the neck is clean. z is its top."""
        s.over.append((Body().drum((0, y, z - h / 2), (r, r * 0.98), h / 2, col, 0.004, 0.007), 0.0062, 420))
        return s

    def hem(s, z, top, out=0.012):
        """a garment ends at height z in one level edge. Below top it hangs straight down, and there it widens by out, clear of what is
        worn under it. Sleeves are shapes of their own, so in somebody with a rig it only cuts the trunk."""
        s.edge = (z, top, out)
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

    def _raw(s, res):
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
        if s.edge:
            lo[2] = min(lo[2], s.edge[0] - 0.06)
        n = np.ceil((hi - lo) / res).astype(int) + 1
        G = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * res for i in range(3)], indexing="ij"), -1).astype("f4")
        z = G[..., 2]
        if s.edge:
            G = np.concatenate([G[..., :2], np.maximum(z, s.edge[1])[..., None]], -1)
        D = None
        for q in s.p:
            d, _, k = s._d(q, G)
            if D is None:
                D = d
                continue
            h = np.clip(0.5 + 0.5 * (D - d) / k, 0, 1)
            D = D * (1 - h) + d * h - k * h * (1 - h)
        for q in s.holes:
            d = -s._d(q, G)[0]
            h = np.clip(0.5 + 0.5 * (d - D) / 0.006, 0, 1)
            D = D * (1 - h) + d * h + 0.006 * h * (1 - h)
        if s.edge:
            e, top, out = s.edge
            t = np.clip((top + 0.10 - z) / 0.10, 0, 1)
            D = D - out * t * t * (3 - 2 * t)
            k = 1.5 * res  # rounder than the grid is coarse, or the edge itself gets teeth
            h = np.clip(0.5 + 0.5 * (e - z - D) / k, 0, 1)
            D = D * (1 - h) + (e - z) * h + k * h * (1 - h)
        V, F, N, _ = marching_cubes(D, 0.0, spacing=(res,) * 3)
        V = V + lo
        # outward faces
        a = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        g = N[F].mean(1)
        if (a * g).sum() < 0:
            F = F[:, ::-1]
        return V, F

    def mesh(s, res=0.016, tris=None, raw=None):
        if s.marks:
            # hair and hats are shapes of their own, so the hairline is where they meet the skin and not a row of teeth
            skin = [q for q in s.p if q[5 if q[0] == "c" else 3] == SK]
            rest = [q for q in s.p if q[5 if q[0] == "c" else 3] != SK]
            if rest and skin:
                a, b = Body(), Body()
                a.p, a.marks, a.skull, b.p, b.holes = skin, s.marks, s.skull, rest, s.holes
                ra, rb = a._raw(res), b._raw(res)
                n = len(ra[1]) + len(rb[1])
                m = _glue(
                    a.mesh(res, tris and int(tris * len(ra[1]) / n), raw=ra), b.mesh(res, tris and int(tris * len(rb[1]) / n), raw=rb)
                )
                m.skull = s.skull
                return m
        V, F = raw or s._raw(res)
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
        if s.marks:
            m = s._marked(m)
        for b, q, t in s.over:
            m = _glue(m, b.mesh(q, t))
        m.body = (s, res, tris)
        return m

    def _skin(s, x, z, y0):
        """where a line straight at the face meets the skin, and which way the skin looks there"""

        def d(P):
            D = None
            for q in s.p:
                e, _, k = s._d(q, P)
                h = 0 if D is None else np.clip(0.5 + 0.5 * (D - e) / k, 0, 1)
                D = e if D is None else D * (1 - h) + e * h - k * h * (1 - h)
            return D

        p = np.array([x, y0, z], float)
        for _ in range(60):
            p[1] -= 0.8 * float(d(p[None])[0])
        n = np.array([float((d((p + e)[None]) - d((p - e)[None]))[0]) for e in np.eye(3) * 0.004])
        return p, n / np.linalg.norm(n)

    def _marked(s, m):
        """eyes, brows and mouth are smaller than the mesh can hold, so they lie on the skin as small domes of their own"""
        V, F, C = [m[0]], [m[1]], [m[2]]
        n = len(m[0])
        y0 = s.skull[1] + 0.2
        T = m[0][m[1]]  # the skin as it was really cut into triangles: a coarse one bulges past the true shape here and there
        T = T[(T[:, :, 1].max(1) > s.skull[1] + 0.04) & (np.abs(T[:, :, 2].mean(1) - s.skull[2]) < 0.11)][:, :, [0, 2, 1]]
        Ta, Te, Tf = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
        det = Te[:, 0] * Tf[:, 1] - Te[:, 1] * Tf[:, 0]
        ok = np.abs(det) > 1e-12
        Ta, Te, Tf, det = Ta[ok], Te[ok], Tf[ok], det[ok]

        def top(x, z, y):
            d = np.array([x, z]) - Ta[:, :2]
            u, v = (d[:, 0] * Tf[:, 1] - d[:, 1] * Tf[:, 0]) / det, (Te[:, 0] * d[:, 1] - Te[:, 1] * d[:, 0]) / det
            q = (u > -1e-6) & (v > -1e-6) & (u + v < 1 + 1e-6)
            return max(y, float((Ta[q, 2] + u[q] * Te[q, 2] + v[q] * Tf[q, 2]).max())) if q.any() else y

        for pts, r, col in s.marks:
            # a strip along pts: its rim lies in the skin, its back stands a little proud of it
            k, W = len(pts), 6
            g = []
            for i, (x, z) in enumerate(pts):
                a, b = np.array(pts[max(0, i - 1)], float), np.array(pts[min(k - 1, i + 1)], float)
                t = (b - a) / max(1e-9, np.linalg.norm(b - a))
                w = r[1] * math.sqrt(max(0.0, 1 - (2 * i / (k - 1) - 1) ** 2 * r[2])) if k > 1 else 0
                for j in range(W + 1):
                    u = 2 * j / W - 1
                    p, nn = s._skin(x - t[1] * w * u, z + t[0] * w * u, y0)
                    p[1] = top(p[0], p[2], p[1])
                    e = (1 - u * u) * (1 - (2 * i / (k - 1) - 1) ** 4)
                    g.append(p + nn * (r[0] * math.sqrt(max(0, e)) - 0.0006 * (e <= 0)))
            q = np.arange(k * (W + 1)).reshape(k, W + 1)
            f = np.concatenate(
                [
                    np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], -1).reshape(-1, 3),
                    np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 3),
                ]
            )
            g = np.array(g)
            c = np.cross(g[f[:, 1]] - g[f[:, 0]], g[f[:, 2]] - g[f[:, 0]]).sum(0)
            V.append(g)
            F.append((f if c[1] > 0 else f[:, ::-1]) + n)
            C.append(np.broadcast_to(hexc(col), (len(g), 3)))
            n += len(g)
        o = M((np.concatenate(V), np.concatenate(F), np.concatenate(C)))
        k = n - len(m[0])
        o.D = np.block([[m.D, np.full((len(m[0]), 1), 9.0)], [np.full((k, m.D.shape[1]), 9.0), np.zeros((k, 1))]])
        o.P = m.P + [np.array([s.skull] * 3, float)]
        o.skull = m.skull
        return o


def _glue(a, b):
    """two meshes side by side as one, each still knowing its own primitives"""
    o = M((np.r_[a[0], b[0]], np.r_[a[1], b[1] + len(a[0])], np.r_[a[2], b[2]]))
    o.D = np.block([[a.D, np.full((len(a[0]), b.D.shape[1]), 9.0)], [np.full((len(b[0]), a.D.shape[1]), 9.0), b.D]])
    o.P = a.P + b.P
    return o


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
    sk = next((m.skull for m in ms if getattr(m, "skull", None) is not None), None)
    r = None
    if (rig or sk is not None) and all(getattr(m, "D", None) is not None for m in ms):
        r = dict(rig or dict(j={}, waist=None, neck=None, skull=None, sit=sk[2] < 1.4))
        r["j"] = dict(r["j"])
        r["skull"] = r["skull"] or tuple(sk)
        x, y, z = r["skull"]
        r["neck"] = r["neck"] or (x, y - 0.03, z - 0.15)
        r["waist"] = r["waist"] or (x, y - 0.05, z - (0.60 if r["sit"] else 0.62))
        low = min(float(m[0][:, 2].min()) for m in ms)
        if not r["sit"] and "hipR" not in r["j"] and low < 0.15 and r["waist"][2] > 0.7:
            # a long skirt hides the legs, but they're the ones who take the steps
            h = r["waist"][2] - 0.10
            for sd, x in (("L", -1), ("R", 1)):
                r["j"].update(
                    {"hip" + sd: (x * 0.075, 0, h), "knee" + sd: (x * 0.078, 0.02, h * 0.56), "foot" + sd: (x * 0.078, 0.0, 0.085)}
                )
        S = _segments(r)
        ms = [q for m in ms for q in _split(m, S, not r["sit"] and "hipR" in r["j"])]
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
    if r:
        o.rig = r
        o.J = np.concatenate([_weights(m, S, r) for m in ms])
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
        h.ell((x * 0.030, y + 0.066, z - 0.017), (0.022, 0.014, 0.013), SK, 0.012)
        # an open, round eye; a brow that arches; how proud of the skin, half its width, how round the ends are
        h.marks.append(([(x * 0.0275, z - 0.0085 + 0.017 * i / 6) for i in range(7)], (0.0022, 0.0062, 1.0), "#1a1412"))
        h.marks.append(
            (
                [
                    (x * (0.0155 + 0.028 * t), z + 0.0245 - 0.0045 * t + 0.0056 * math.sin(math.pi * (0.18 + 0.72 * t)))
                    for t in (0, 0.25, 0.5, 0.75, 1)
                ],
                (0.0016, 0.0030, 0.8),
                brow,
            )
        )
    # the corners of the mouth go up
    h.marks.append(([(0.0165 * t, z - 0.0600 + 0.0042 * t * t) for t in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)], (0.0016, 0.0028, 0.9), lip))
    return h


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
    s.ell((0, 0, 1.12), (0.172, 0.120, 0.30), J, 0.05, fd).cap((-0.13, 0, 1.355), (0.13, 0, 1.355), 0.070, 0.070, J, 0.05).collar(
        0.004, 1.450, 0.0615, 0.08, J
    ).ell((0, 0, 0.92), (0.170, 0.128, 0.10), J, 0.04, fd).hem(0.81, 0.93)
    for x in (-1, 1):
        e, p = (np.array(v, float) for v in arm[x])
        w = p - (p - e) / np.linalg.norm(p - e) * 0.06
        s.cap((x * 0.182, 0, 1.335), e, 0.053, 0.046, J, 0.03, fd).cap(e, e + (w - e) * 0.86, 0.043, 0.038, J, 0.03, fd)
        k.cap(e + (w - e) * 0.8, w, 0.027, 0.025, SK, 0.01).ell(p, (0.030, 0.034, 0.040), SK, 0.02)
        g.cap((x * 0.088, 0, 0.84), (x * 0.088, 0.018, 0.48), 0.086, 0.066, T, 0.03, fd).cap(
            (x * 0.088, 0.018, 0.48), (x * 0.086, -0.012, 0.13), 0.064, 0.056, T, 0.03, fd
        )
        k.ell((x * 0.086, 0.045, 0.048), (0.042, 0.115, 0.036), SK, 0.02).ell(
            (x * 0.086, 0.045, 0.014), (0.049, 0.130, 0.015), "#2a2d33", 0.004
        )
    g.ell((0, 0, 0.88), (0.160, 0.122, 0.12), T, 0.04, fd)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02)
    face(h, 0.03, 1.60, brow="#241c18")
    hat(h, cap, 0.03, 1.60)
    ms = [
        s.mesh(0.014, int(2400 * tris)),
        g.mesh(0.0145, int(1500 * tris)),
        k.mesh(0.009, int(1300 * tris)),
        h.mesh(0.0075, int(3000 * tris)),
    ]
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
        *ms,
        rig=rig((0.182, 0, 1.335), hip=(0.088, 0, 0.86), knee=(0.088, 0.018, 0.48), foot=(0.086, -0.01, 0.085), waist=(0, 0, 0.98), **side)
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
    ).ell((0, 0.02, 0.70), (0.168, 0.142, 0.13), SH, 0.05, fd).collar(-0.006, 1.112, 0.0635, 0.08, SH)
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
            (0.175, -0.02, 1.03),
            (0.238, 0.055, 0.785),
            (0.155, 0.365, 0.66),
            (0.09, 0, 0.555),
            (0.135, 0.43, 0.555),
            (0.112, 0.44, 0.06),
            sit=True,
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
        (0, 0.048, 1.362), (0.078, 0.081, 0.058), hj, 0.04, hf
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
    ).collar(
        0.004, 1.454, 0.0625, 0.08, J
    ).ell(
        (0, 0, 0.93), (0.172, 0.126, 0.11), J, 0.05, fd
    ).hem(
        0.81, 0.93, 0.02
    )
    g.ell((0, 0, 0.88), (0.165, 0.125, 0.14), "#2b2e36", 0.04, fd)
    k.ell((0.148, 0.235, 1.285), (0.030, 0.034, 0.042), SK, 0.02).ell((-0.225, 0.095, 0.85), (0.026, 0.032, 0.045), SK, 0.02)
    h.cap((0, 0, 1.42), (0, 0.02, 1.52), 0.048, 0.049, SK, 0.02).ell((0, 0.004, 1.632), (0.080, 0.092, 0.092), "#1b1714", 0.008)
    face(h, 0.03, 1.60, brow="#241c18")
    for x in (-1, 1):  # shorts to the knee, bare calves, sandals
        g.cap((x * 0.088, 0, 0.84), (x * 0.086, 0.02, 0.47), 0.086, 0.070, "#2b2e36", 0.03, fd)
        k.cap((x * 0.085, 0.022, 0.478), (x * 0.082, -0.022, 0.30), 0.044, 0.050, SK, 0.02).cap(
            (x * 0.082, -0.022, 0.30), (x * 0.08, -0.01, 0.10), 0.048, 0.031, SK, 0.03
        ).ell((x * 0.08, 0.05, 0.048), (0.041, 0.115, 0.034), SK, 0.02).ell(
            (x * 0.08, 0.05, 0.014), (0.048, 0.130, 0.015), "#7a2f2c", 0.004
        )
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

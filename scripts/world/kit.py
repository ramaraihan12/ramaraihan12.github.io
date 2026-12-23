"""Geometry kit. Two kinds of surface come out of it:
  atlas patches  walls, roofs, shelves: each is a grid with its own rectangle in the place's light atlas
  vc patches     round, thin or leafy things and people: colour and light live on the vertices
World units are metres, z up, the road runs along +y. Inside side() you work in facade space:
u along the street, d out of the wall toward the road, z up."""

import math, random, numpy as np

R = random.Random(12)


def seed(n):
    R.seed(n)


class Kit:
    def __init__(s):
        s.P = []
        s.VC = []
        s.LIGHTS = []
        s.TUBES = []
        s.SIGNS = []
        s.META = {}
        s.tf = None
        s.flip = False
        s.vc = False
        s.sway = 0.0

    def world(s):
        s.tf = None
        s.flip = False

    def side(s, sd, y0, F=4.6):
        """local frame of a facade: u along the street, d out of the wall toward the road, z up"""
        if sd < 0:
            s.tf = lambda u, d, z: (-F + d, y0 + u, z)
            s.flip = False
        else:
            s.tf = lambda u, d, z: (F - d, y0 + u, z)
            s.flip = True

    def patch(s, g, mat, dens=1.0, em=0, es=0.0, smooth=False, gloss=0.0, sign=None, vc=None, sway=None, col=None):
        """g[i][j] -> point. Normal = d/di x d/dj."""
        g = np.array([[(s.tf(*p) if s.tf else p) for p in r] for r in g], float)
        if s.flip:
            g = g[::-1]
        lu = np.linalg.norm(np.diff(g, axis=0), axis=2).max(axis=1)
        lv = np.linalg.norm(np.diff(g, axis=1), axis=2).max(axis=0)
        rec = dict(
            g=g,
            mat=mat,
            dens=dens,
            em=em,
            es=es,
            lu=np.r_[0, np.cumsum(lu)],
            lv=np.r_[0, np.cumsum(lv)],
            smooth=smooth,
            gloss=gloss,
            sign=sign,
            sway=s.sway if sway is None else sway,
            col=col,
        )
        (s.VC if (s.vc if vc is None else vc) and sign is None else s.P).append(rec)

    def quad(s, a, b, c, d, mat, n=(1, 1), **k):
        a, b, c, d = map(np.array, (a, b, c, d))
        g = []
        for i in range(n[0] + 1):
            u = i / n[0]
            g.append([tuple((a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v) for v in [j / n[1] for j in range(n[1] + 1)]])
        s.patch(g, mat, **k)

    def box(s, x0, x1, y0, y1, z0, z1, mat, skip="", **k):
        """faces: e +x, w -x, n +y, s -y, t top, b bottom"""
        q = s.quad
        if "e" not in skip:
            q((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), mat, **k)
        if "w" not in skip:
            q((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), mat, **k)
        if "n" not in skip:
            q((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), mat, **k)
        if "s" not in skip:
            q((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), mat, **k)
        if "t" not in skip:
            q((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), mat, **k)
        if "b" not in skip:
            q((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), mat, **k)

    def lbox(s, u0, u1, d0, d1, z0, z1, mat, skip="", **k):
        """box in facade space. d is the first world axis, so map (d,u,z); skip letters: f front, b back, l r t u(nder)"""
        old, of = s.tf, s.flip
        s.tf = lambda x, y, z: old(y, x, z)
        s.box(d0, d1, u0, u1, z0, z1, mat, skip="".join({"f": "e", "b": "w", "l": "s", "r": "n", "t": "t", "u": "b"}[c] for c in skip), **k)
        s.tf = old

    def tube(s, a, b, r, mat, seg=8, r2=None, caps=False, **k):
        a, b = np.array(a, float), np.array(b, float)
        r2 = r if r2 is None else r2
        if s.tf:
            a, b = np.array(s.tf(*a)), np.array(s.tf(*b))
        old, of = s.tf, s.flip
        s.tf = None
        s.flip = False
        w = (b - a) / np.linalg.norm(b - a)
        t = np.array([0, 0, 1.0]) if abs(w[2]) < 0.9 else np.array([1.0, 0, 0])
        x = np.cross(t, w)
        x /= np.linalg.norm(x)
        y = np.cross(w, x)
        ring = lambda c, rr: [tuple(c + rr * (math.cos(q) * x + math.sin(q) * y)) for q in [2 * math.pi * i / seg for i in range(seg + 1)]]
        k.setdefault("vc", True)
        nn = max(1, min(14, int(np.linalg.norm(b - a) / 0.45)))
        RG = [ring(a + (b - a) * q / nn, r + (r2 - r) * q / nn) for q in range(nn + 1)]
        s.patch([[RG[q][i] for q in range(nn + 1)] for i in range(seg + 1)], mat, smooth=True, **k)
        if caps:
            for c, rr, ds in ((b, r2, 1), (a, r, -1)):
                O = ring(c, rr)
                I = [tuple(c)] * (seg + 1)
                s.patch([[O[i], I[i]] for i in range(seg + 1)] if ds > 0 else [[I[i], O[i]] for i in range(seg + 1)], mat, **k)
        s.tf, s.flip = old, of

    def lathe(s, c, prof, mat, seg=12, **k):
        """prof: list of (r,z), bottom to top"""
        c = s.tf(*c) if s.tf else c
        old, of = s.tf, s.flip
        s.tf = None
        s.flip = False
        k.setdefault("vc", True)
        g = [
            [(c[0] + r * math.cos(2 * math.pi * i / seg), c[1] + r * math.sin(2 * math.pi * i / seg), c[2] + z) for r, z in prof]
            for i in range(seg + 1)
        ]
        s.patch(g, mat, smooth=True, **k)
        s.tf, s.flip = old, of

    # ---- things
    def corr(s, u0, u1, d0, z0, d1, z1, mat, wave=0.09, amp=0.018, **k):
        """corrugated sheet from the wall (d0,z0) down to the edge (d1,z1), both sides"""
        n = int((u1 - u0) / wave * 4)
        g = []
        for i in range(n + 1):
            u = u0 + (u1 - u0) * i / n
            h = amp * math.sin(2 * math.pi * i / 4 + 0.4)
            g.append([(u, d0, z0 + h), (u, (d0 + d1) / 2, (z0 + z1) / 2 + h), (u, d1, z1 + h)])
        s.patch(g[::-1], mat, smooth=True, **k)
        s.patch([[(p[0], p[1], p[2] - 0.012) for p in r] for r in g], mat, smooth=True, **k)

    def tiles(s, u0, u1, d0, z0, d1, z1, mat="tile", tw=0.25, tl=0.32, **k):
        """genteng: S-profile across, stepped rows down the slope; (d0,z0) ridge, (d1,z1) eave"""
        nu = max(2, int((u1 - u0) / tw)) * 4
        L = math.hypot(d1 - d0, z1 - z0)
        nr = max(2, int(L / tl))
        g = []
        nx, nz = -(z1 - z0) / L * (1 if d1 > d0 else -1), abs(d1 - d0) / L
        prof = [0.0, 0.035, 0.045, 0.02]
        for i in range(nu + 1):
            row = []
            for r in range(nr):
                for e, t in ((0, 0.0), (1, 0.03)):
                    f = (r + e * 0.985) / nr
                    h = prof[i % 4] + t + R.uniform(-0.003, 0.003)
                    row.append((u0 + (u1 - u0) * i / nu, d0 + (d1 - d0) * f + nx * h, z0 + (z1 - z0) * f + nz * h))
            g.append(row)
        if d1 > d0:
            g = g[::-1]
        s.patch(g, mat, dens=k.pop("dens", 0.8), **k)
        a = [(u0, d0, z0 - 0.05), (u1, d0, z0 - 0.05), (u1, d1, z1 - 0.05), (u0, d1, z1 - 0.05)]
        if d1 < d0:
            a = [a[1], a[0], a[3], a[2]]
        s.quad(*a, "woodD", dens=0.5)

    def window(s, u, z, w, h, d=0.0, glow=2, es=1.0, lou=False, frame="frameW", cur="curtain", teralis=True):
        (
            s.quad((u, d + 0.03, z), (u + w, d + 0.03, z), (u + w, d + 0.03, z + h), (u, d + 0.03, z + h), cur, em=glow, es=es, dens=1.3)
            if not lou
            else [
                s.quad(
                    (u, d + 0.02, z + i * 0.09),
                    (u + w, d + 0.02, z + i * 0.09),
                    (u + w, d + 0.05, z + i * 0.09 + 0.08),
                    (u, d + 0.05, z + i * 0.09 + 0.08),
                    cur,
                    em=glow,
                    es=es,
                    dens=0.7,
                )
                for i in range(int(h / 0.09))
            ]
        )
        f = 0.055
        for a in (
            (u - f, u + w + f, z - f, z),
            (u - f, u + w + f, z + h, z + h + f),
            (u - f, u, z, z + h),
            (u + w, u + w + f, z, z + h),
            (u + w / 2 - 0.02, u + w / 2 + 0.02, z, z + h),
        ):
            s.lbox(a[0], a[1], d, d + 0.075, a[2], a[3], frame, "b")
        s.lbox(u - 0.12, u + w + 0.12, d, d + 0.16, z - f - 0.07, z - f, "conc", "b")
        if teralis:
            for i in range(1, int(w / 0.12)):
                s.lbox(u + i * 0.12 - 0.006, u + i * 0.12 + 0.006, d + 0.075, d + 0.087, z, z + h, "iron", "b", dens=0.4)

    def door(s, u, w=0.85, h=2.05, d=0, mat="doorB", z=0.12):
        s.lbox(u, u + w, d, d + 0.05, z, z + h, mat, "b")
        for a in ((u - 0.07, u, z, z + h), (u + w, u + w + 0.07, z, z + h), (u - 0.07, u + w + 0.07, z + h, z + h + 0.07)):
            s.lbox(a[0], a[1], d, d + 0.1, a[2], a[3], "frameW", "b")
        for k in (0, 1):
            s.lbox(u + 0.1, u + w - 0.1, d + 0.05, d + 0.065, z + 0.15 + k * 0.95, z + 0.95 + k * 0.95, mat, "b")
        s.lathe((u + w - 0.09, d + 0.09, z + 1.0), [(0.0, -0.03), (0.03, -0.02), (0.03, 0.02), (0, 0.03)], "steel", 6)

    def shutter(s, u0, u1, z0, z1, d, mat="zincB"):
        n = int((z1 - z0) / 0.09)
        g = [[], []]
        for i in range(n + 1):
            z = z0 + (z1 - z0) * i / n
            for o, q in ((0, 0), (0.03, 0.02), (0.03, 0.07)):
                if z + q <= z1:
                    g[0].append((u0, d + o, z + q))
                    g[1].append((u1, d + o, z + q))
        s.patch(g, mat)

    def pot(s, u, d, r=0.16, h=0.28, kind=0, z=0.1):
        s.lathe((u, d, z), [(r * 0.7, 0), (r, h), (r * 1.08, h), (r * 1.08, h - 0.03)], R.choice(["tile", "conc", "potB", "potW"]), 10)
        c = (u, d, z + h)
        for i in range(R.randint(9, 16)):
            s.leaf(
                c,
                R.uniform(0, 6.28),
                R.uniform(0.35, 0.8) * (1 + 0.5 * kind),
                R.uniform(0.5, 1.35),
                R.uniform(0.03, 0.07),
                R.choice(["leaf", "leafD", "leafR" if kind == 2 else "leaf"]),
            )

    def leaf(s, c, az, L, el, w, mat, n=4, droop=1.1, **k):
        c = s.tf(*c) if s.tf else c
        old, of = s.tf, s.flip
        s.tf = None
        s.flip = False
        dx, dy = math.cos(az), math.sin(az)
        g = [[], []]
        x = z = 0
        for i in range(n + 1):
            t = i / n
            ww = w * math.sin(math.pi * min(1, 0.12 + t * 0.88)) ** 0.8 * (1 if i < n else 0.1)
            e = el - droop * t * t
            for q, sg in ((0, -1), (1, 1)):
                g[q].append((c[0] + dx * x - dy * ww * sg, c[1] + dy * x + dx * ww * sg, c[2] + z))
            x += L / n * math.cos(e)
            z += L / n * math.sin(e)
        s.patch(g[::-1], mat, vc=True, sway=k.pop("sway", 0.35), **k)
        s.patch(g, mat, vc=True, sway=0.35, **k)
        s.tf, s.flip = old, of

    def banana(s, c, h=2.2, n=9):
        c = s.tf(*c) if s.tf else c
        old, of = s.tf, s.flip
        s.tf = None
        s.flip = False
        s.tube(c, (c[0] + 0.1, c[1], c[2] + h), 0.13, "leafD", 8, 0.08)
        for i in range(n):
            s.leaf(
                (c[0] + 0.1, c[1], c[2] + h - 0.1),
                i * 2.4 + R.random(),
                R.uniform(1.5, 2.3),
                R.uniform(0.7, 1.3),
                R.uniform(0.2, 0.3),
                R.choice(["leaf", "leafY", "leaf"]),
                6,
                1.7,
            )
        s.tf, s.flip = old, of

    def tree(s, c, h, r, n=260):
        s.tube(c, (c[0] + 0.2, c[1], c[2] + h * 0.6), 0.16, "woodD", 8, 0.1)
        for i in range(5):
            a = i * 1.3
            s.tube(
                (c[0] + 0.2, c[1], c[2] + h * 0.55),
                (c[0] + 0.2 + math.cos(a) * r * 0.6, c[1] + math.sin(a) * r * 0.6, c[2] + h * 0.85),
                0.07,
                "woodD",
                5,
                0.03,
            )
        for i in range(n):
            a, b = R.uniform(0, 6.28), math.acos(R.uniform(-0.5, 1))
            q = r * R.uniform(0.55, 1.05)
            p = (c[0] + 0.2 + q * math.sin(b) * math.cos(a), c[1] + q * math.sin(b) * math.sin(a), c[2] + h * 0.85 + q * 0.7 * math.cos(b))
            s.leaf(
                p,
                R.uniform(0, 6.28),
                R.uniform(0.35, 0.6),
                R.uniform(-0.6, 0.6),
                R.uniform(0.07, 0.13),
                R.choice(["leaf", "leafD", "leafD"]),
                2,
                0.6,
            )

    def toren(s, u, d, z, mat="orange", r=0.55):
        for a in (-0.4, 0.4):
            for b in (-0.4, 0.4):
                s.tube((u + a, d + b, z), (u + a, d + b, z + 1.1), 0.035, "steel", 5)
        s.lbox(u - 0.6, u + 0.6, d - 0.6, d + 0.6, z + 1.1, z + 1.16, "conc")
        pr = [(r, 1.16)]
        for i in range(5):
            pr += [(r, 1.2 + i * 0.22), (r * 1.05, 1.28 + i * 0.22), (r * 1.05, 1.34 + i * 0.22), (r, 1.42 + i * 0.22)]
        s.lathe((u, d, z), pr + [(r * 0.75, 2.45), (r * 0.3, 2.55), (r * 0.3, 2.62), (0, 2.62)], mat, 16)

    def chair(s, u, d, mat, rot=0):
        o = s.tf
        c, sn = math.cos(rot), math.sin(rot)
        s.tf = lambda a, b, z: o(u + a * c - b * sn, d + a * sn + b * c, z)
        s.box(-0.2, 0.2, -0.2, 0.2, 0.42, 0.45, mat)
        s.quad((-0.2, -0.22, 0.45), (0.2, -0.22, 0.45), (0.18, -0.3, 0.85), (-0.18, -0.3, 0.85), mat)
        s.quad((0.2, -0.23, 0.45), (-0.2, -0.23, 0.45), (-0.18, -0.31, 0.85), (0.18, -0.31, 0.85), mat)
        for a in (-0.18, 0.18):
            for b in (-0.18, 0.18):
                s.tube((a * 1.15, b * 1.15, 0.08), (a, b, 0.43), 0.018, mat, 4, dens=0.5)
        s.tf = o

    # ---- walls with real openings
    def wall(s, u0, u1, z0, z1, d, mat, holes=(), rev=0.14, revmat=None, **k):
        """facade with holes [(u,z,w,h)], reveals go rev deep"""
        us = sorted({u0, u1, *[h[0] for h in holes], *[h[0] + h[2] for h in holes]})
        for a, b in zip(us, us[1:]):
            m = (a + b) / 2
            hs = sorted([h for h in holes if h[0] < m < h[0] + h[2]], key=lambda h: h[1])
            z = z0
            for h in hs + [(0, z1, 0, 0)]:
                if h[1] - z > 0.004:
                    s.quad((a, d, z), (b, d, z), (b, d, h[1]), (a, d, h[1]), mat, **k)
                z = h[1] + h[3]
        rm = revmat or mat
        for u, z, w, h in holes:
            (
                s.quad((u, d, z), (u, d - rev, z), (u, d - rev, z + h), (u, d, z + h), rm)
                if 0
                else s.quad((u, d - rev, z), (u, d - rev, z + h), (u, d, z + h), (u, d, z), rm)
            )
            s.quad((u + w, d, z), (u + w, d, z + h), (u + w, d - rev, z + h), (u + w, d - rev, z), rm)
            s.quad((u, d, z + h), (u, d - rev, z + h), (u + w, d - rev, z + h), (u + w, d, z + h), rm)
            s.quad((u, d - rev, z), (u, d, z), (u + w, d, z), (u + w, d - rev, z), rm)

    def light(s, ch, p, w, r=0.08, kind="POINT", size=(0.2, 1.2)):
        """ch: 'grid' street power, 'A' and 'B' the place's own two lights"""
        s.LIGHTS.append(dict(ch=ch, p=s.tf(*p) if s.tf else p, w=w, r=r, kind=kind, size=size))

    def tl(s, a, b, ch, r=0.017, **k):
        """fluorescent tube: drawn at runtime, lights the bake"""
        if s.tf:
            a, b = s.tf(*a), s.tf(*b)
        s.TUBES.append(dict(a=[float(x) for x in a], b=[float(x) for x in b], ch=ch, r=r, **k))

    def bulb(s, p, ch="grid", w=14, em=1):
        s.lathe(p, [(0, -0.06), (0.04, -0.04), (0.045, 0), (0.02, 0.05), (0.02, 0.1)], "bulb", 8, em=em, es=5)
        s.light(ch, (p[0], p[1], p[2] - 0.12), w, 0.05)

    def sign(s, name, a, b, c, d, dens=0.8, **spec):
        """painted at runtime with Overpass, so it stays sharp; lit by the atlas like any wall"""
        s.SIGNS.append(dict(name=name, **spec))
        s.quad(a, b, c, d, "signlit", sign=len(s.SIGNS) - 1, dens=dens)

    def mesh(s, m, at, yaw=0.0, scale=1.0, sway=0.0, gloss=1.0, name=None):
        """an organic mesh (V,F,C) from sdf.py. Somebody with a rig becomes a person who moves by themselves; the view finds
        them with c.person(name). Unnamed people are called p0, p1, ... in the order you place them."""
        V, F, C = m
        c, sn = math.cos(yaw), math.sin(yaw)
        A = np.array([[c * scale, -sn * scale, 0, at[0]], [sn * scale, c * scale, 0, at[1]], [0, 0, scale, at[2]], [0, 0, 0, 1.0]])
        A = s.frame() @ A
        W = V @ A[:3, :3].T + A[:3, 3]
        # a side can mirror the body: turn its triangles back out
        r = dict(tri=(W, F, C), sway=sway, gloss=gloss, em=0, es=0, flipT=np.linalg.det(A[:3, :3]) < 0)
        if getattr(m, "rig", None):
            n = sum(1 for q in s.VC if q.get("part") and q["part"].get("rig"))
            r["sway"] = 0.0
            r["part"] = dict(name=name or f"p{n}", M=A, V=V, F=F, J=m.J, rig=m.rig)
        s.VC.append(r)

    def part(s, name, build, at=(0, 0, 0), yaw=0.0):
        """something that can be picked up: build(K) draws it around its own origin, at says where it lies.
        It is lit where it lies, and the view moves it with c.part(name).put(point)."""
        from lib import organic

        o, f, v, w = s.tf, s.flip, s.VC, s.vc
        A = s.frame()
        s.tf, s.flip, s.VC, s.vc = None, False, [], True  # its paint is in its corners: the atlas can't move
        build(s)
        V, F, C, E = organic(s)
        s.tf, s.flip, s.VC, s.vc = o, f, v, w
        c, sn = math.cos(yaw), math.sin(yaw)
        A = A @ np.array([[c, -sn, 0, at[0]], [sn, c, 0, at[1]], [0, 0, 1, at[2]], [0, 0, 0, 1.0]])
        s.VC.append(
            dict(
                tri=(V @ A[:3, :3].T + A[:3, 3], F, C),
                E=E,
                sway=0,
                gloss=0,
                em=0,
                es=0,
                flipT=np.linalg.det(A[:3, :3]) < 0,
                part=dict(name=name, M=A, V=V, F=F, J=np.tile([0, 0, 255], (len(V), 1)), rig=None),
            )
        )

    def frame(s):
        """the current local frame as a 4x4 matrix"""
        t = s.tf or (lambda x, y, z: (x, y, z))
        o = np.array(t(0, 0, 0), float)
        A = np.eye(4)
        A[:3, 3] = o
        A[:3, :3] = np.array([np.array(t(*e), float) - o for e in np.eye(3)]).T
        return A

    def pt(s, *p):
        return [round(float(x), 3) for x in (s.tf(*p) if s.tf else p)]

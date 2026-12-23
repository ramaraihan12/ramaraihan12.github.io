"""The hillside: unit houses and trees baked once, then a list of where they stand. python far.py"""

import os, sys, math, random, json, numpy as np

sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)
import lib
from layout import ground
from lib import *

rnd = random.Random(5)


def unit(kind):
    """a house one unit wide, front at -y. colour channel: 0 wall 1 roof 2 window 3 dark. Baked: ambient light and porch light"""
    V = []
    F = []
    T = []

    def p(q, t):
        b = len(V)
        V.extend(q)
        T.extend([t] * len(q))
        F.append(tuple(range(b, b + len(q))))

    w, d, hh = (0.5, 0.38, 0.42) if kind == 0 else (0.5, 0.40, 0.80) if kind == 1 else (0.5, 0.34, 0.40)
    for a, b in (((-w, -d), (w, -d)), ((w, -d), (w, d)), ((w, d), (-w, d)), ((-w, d), (-w, -d))):
        p([(*a, -0.5), (*b, -0.5), (*b, 0), (*a, 0)], 3)
        for i in range(3):
            f = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            p([(*f(i / 3), 0), (*f((i + 1) / 3), 0), (*f((i + 1) / 3), hh), (*f(i / 3), hh)], 0)
    r = 0.2
    o = 0.08
    if kind == 2:  # limasan, hipped
        a = 0.25
        p([(-w - o, -d - o, hh - 0.03), (w + o, -d - o, hh - 0.03), (w - a, 0, hh + r), (-w + a, 0, hh + r)], 1)
        p([(w + o, d + o, hh - 0.03), (-w - o, d + o, hh - 0.03), (-w + a, 0, hh + r), (w - a, 0, hh + r)], 1)
        p([(w + o, -d - o, hh - 0.03), (w + o, d + o, hh - 0.03), (w - a, 0, hh + r)], 1)
        p([(-w - o, d + o, hh - 0.03), (-w - o, -d - o, hh - 0.03), (-w + a, 0, hh + r)], 1)
    else:
        for s in (-1, 1):
            q = [(s * w, -s * d, hh), (s * w, s * d, hh), (s * w, 0, hh + r - 0.02)]
            p(q, 0)
        p([(-w - o, -d - o, hh - 0.045), (w + o, -d - o, hh - 0.045), (w + o, 0, hh + r), (-w - o, 0, hh + r)], 1)
        p([(w + o, d + o, hh - 0.045), (-w - o, d + o, hh - 0.045), (-w - o, 0, hh + r), (w + o, 0, hh + r)], 1)
    p([(-0.42, -d - 0.2, hh - 0.12), (0.42, -d - 0.2, hh - 0.12), (0.42, -d, hh - 0.07), (-0.42, -d, hh - 0.07)], 1)
    for lv in range(2 if kind == 1 else 1):
        z = lv * 0.40
        for x, ww, z0, z1 in ((-0.32, 0.09, 0.12, 0.29), (0.30, 0.10, 0.12, 0.29), (0, 0.055, 0.0, 0.27)):
            p([(x - ww, -d - 0.004, z + z0), (x + ww, -d - 0.004, z + z0), (x + ww, -d - 0.004, z + z1), (x - ww, -d - 0.004, z + z1)], 2)
    return np.array(V, float), F, np.array(T)


def bake(V, F, porch):
    sc, bg = reset(256)
    o, li = me("u", V, F)
    o.data.materials.append(material("wallWhite", None))
    ca = o.data.color_attributes.new("bake", "FLOAT_COLOR", "CORNER")
    o.data.color_attributes.active_color = ca
    bpy.ops.mesh.primitive_plane_add(size=8)
    bpy.context.object.data.materials.append(material("conc", None))
    out = []
    l = lightobj(dict(kind="POINT", p=(0.12, -0.52, 0.29), w=0.6, r=0.02))
    for sky in (1, 0):
        if not sky and not porch:
            out.append(np.zeros(len(V)))
            continue
        bg.inputs[1].default_value = sky
        l.hide_render = bool(sky)
        select(o)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
        x = np.empty(len(li) * 4, "f4")
        ca.data.foreach_get("color", x)
        s = np.zeros(len(V))
        s[li] = x.reshape(-1, 4)[:, :3].mean(1)
        out.append(np.clip(s / (np.percentile(s, 97) + 1e-6), 0, 1))
    return out


def tree(k):
    V = []
    F = []
    T = []
    if k < 2:
        n = 8
        rs = (
            [(0.25, 0.30), (0.80, 0.46), (1.0, 0.70), (0.78, 0.93), (0.25, 1.05)]
            if k == 0
            else [(0.3, 0.35), (0.62, 0.42), (0.55, 0.75), (0.4, 1.0), (0.12, 1.18)]
        )
        R = [
            [
                (
                    0.5 * f * rnd.uniform(0.75, 1.25) * math.cos(6.283 * j / n + i),
                    0.5 * f * rnd.uniform(0.75, 1.25) * math.sin(6.283 * j / n + i),
                    e * rnd.uniform(0.93, 1.07),
                )
                for j in range(n)
            ]
            for i, (f, e) in enumerate(rs)
        ]
        V = [p for r in R for p in r]
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(4) for j in range(n)]
        b = len(V)
        V += [(-0.03, 0, -0.2), (0.03, 0, -0.2), (0.02, 0, 0.5), (-0.02, 0, 0.5)]
        F.append((b, b + 1, b + 2, b + 3))
    else:
        V = [(-0.02, 0, -0.1), (0.02, 0, -0.1), (0.07, 0, 1), (0.045, 0, 1)]
        F = [(0, 1, 2, 3)]
        for i in range(11):
            a = i * 0.571 + rnd.random() * 0.4
            L = rnd.uniform(0.26, 0.36)
            dx, dy = math.cos(a), math.sin(a)
            b = len(V)
            V += [
                (0.055 + dx * t * L - dy * w, dy * t * L + dx * w, 1 + e)
                for t, w, e in ((0, -0.01, 0), (0.5, -0.05, 0.05), (1, -0.006, -0.09), (1, 0.006, -0.09), (0.5, 0.05, 0.05), (0, 0.01, 0))
            ]
            F.append(tuple(range(b, b + 6)))
    return np.array(V, float), F, np.full(len(V), 4)


cam = (-0.4, -9.6)
units = [unit(0), unit(1), unit(2), tree(0), tree(1), tree(2)]
streams = []
info = []
for i, (V, F, T) in enumerate(units):
    sky, porch = bake(V, F, i < 3)
    tri = np.array([(f[0], f[k], f[k + 1]) for f in F for k in range(1, len(f) - 1)])
    n = normals(V, tri)
    streams += [
        enc(np.round((V + 1) / 3 * 65535).astype("u2")),
        enc(oct8(n)),
        enc(np.c_[T * 40, np.sqrt(sky) * 255, np.sqrt(porch) * 255].astype("u1")),
        encI(tri),
    ]
    info.append([len(V), int(tri.size)])
pts = []
inst = [[] for _ in units]
spots = []


def far_enough(x, y, m):
    return all((x - a) ** 2 + (y - b) ** 2 > m * m for a, b in pts)


def put(u, x, y, z, yaw, sx, sz, c1, c2, seed, id=0):
    inst[u].append((x, y, z, yaw, sx, sz, c1, c2, seed, id))


# The hill first. 51 of its houses answer for the 51 notes, so the watch post has to see every one of them. A picture of the hill
# as seen from there, a tenth of a degree to the pixel, says who is in front of whom.
EYE = (1.7, 77.4, 1.5)
A0, A1, E1 = -9.0, 20.5, 19.0
view = np.full((int(E1 * 10), int((A1 - A0) * 10)), 1e9)
owner = np.full(view.shape, -1)
notes = []
seen = []  # how many pixels of each note's front are in sight
AZ, EL = np.meshgrid(A0 + 0.05 + np.arange(view.shape[1]) / 10, 0.05 + np.arange(view.shape[0]) / 10)
view[(np.abs(AZ - 9.0) < 6.5) & (EL < 4.6)] = 9  # the satay seller's roof


def front(x, y, z, w, h):
    """the pixels something w wide and h high takes up, and how far it is"""
    dx, dy = x - EYE[0], y - EYE[1]
    d = math.hypot(dx, dy)
    a, e = math.degrees(math.atan2(dx, dy)), math.degrees(math.atan2(z - EYE[2], d))
    return (np.abs(AZ - a) < math.degrees(w * 0.5 / d)) & (EL > e) & (EL < e + math.degrees(h / d)), d


def hides(x, y, z, w, h):
    """would something here take more than a little of a note's front out of sight?"""
    m, d = front(x, y, z, w, h)
    hit = owner[m & (view > d)]
    return any((hit == k).sum() > 0.06 * seen[k] for k in set(hit[hit >= 0]))


def home(x, y, w, h, u, spread=0.2):
    face = math.atan2(y - EYE[1], x - EYE[0]) - math.pi / 2 + rnd.gauss(0, spread)
    pts.append((x, y))
    put(u, x, y, ground(x, y), face, w, h, rnd.randrange(8), rnd.randrange(5), rnd.randrange(1, 255))
    return u, len(inst[u]) - 1


WALL = (0.42, 0.80, 0.40)  # how high the walls of the three houses are, before h
best = None
for turn in range(200):
    keep = rnd.getstate(), view.copy()
    got = []
    r = 47.0
    while r < 176:
        a = A0 + rnd.uniform(1.2, 4)
        while a < A1 - 1.2:
            w, h = rnd.uniform(4.2, 5.0), rnd.uniform(4.8, 5.6)
            u = rnd.choice([0, 0, 2, 2, 1]) if r > 74 else rnd.choice([0, 2])
            d = r + rnd.uniform(-1.5, 1.5)
            x, y = EYE[0] + d * math.sin(math.radians(a)), EYE[1] + d * math.cos(math.radians(a))
            m, d = front(x, y, ground(x, y), w, WALL[u] * h)
            free = m & (view > d)
            if m.sum() and free.sum() > 0.5 * m.sum() and all((x - p[0]) ** 2 + (y - p[1]) ** 2 > 25 for p in got + [(12.2, 124.5)]):
                big, _ = front(x, y, ground(x, y), w * 1.1, (WALL[u] + 0.2) * h)
                view[big] = np.minimum(view[big], d)
                got.append((x, y, w, h, u))
                a += math.degrees(w / d) + rnd.uniform(0.05, 0.7)
            else:
                a += 0.4
        r += 3.2
    if best is None or abs(len(got) - 51) < abs(len(best) - 51):
        best = got
    view[:] = keep[1]
    if len(got) == 51:
        break
print("notes in sight", len(best))
assert len(best) >= 51
for k, (x, y, w, h, u) in enumerate(best[:51]):
    m, d = front(x, y, ground(x, y), w, WALL[u] * h)
    big, _ = front(x, y, ground(x, y), w * 1.1, (WALL[u] + 0.2) * h)
    owner[big & (view > d)] = -1
    owner[m & (view > d)] = k
    view[big] = np.minimum(view[big], d)
    notes.append((home(x, y, w, h, u), 0))
seen = [int((owner == k).sum()) for k in range(51)]
print("smallest front, pixels", min(seen))


n = tries = 0
while n < 130 and tries < 40000:
    tries += 1
    x, y = rnd.uniform(-60, 110), rnd.uniform(124, 262)
    w, h, u = rnd.uniform(5.2, 7.0), rnd.uniform(5.6, 6.8), rnd.choice([0, 0, 2, 2, 1])
    if ground(x, y) < 1.2 or not far_enough(x, y, 7.2) or hides(x, y, ground(x, y), w * 1.1, (WALL[u] + 0.2) * h):
        continue
    n += 1
    home(x, y, w, h, u, 0.35)
print("houses on the hill", n + 51)


def behind_words(x, y):
    """low on the left of the first picture the page has plain text: no lit window there"""
    dx, dy = x + 0.7, y + 10.6
    return -37 < math.degrees(math.atan2(dx, dy)) < -14 and ground(x, y) + 5 < 2 + 0.01 * math.hypot(dx, dy)


tries = 0
while len(pts) < 820 and tries < 60000:
    tries += 1
    r = rnd.random()
    if r < 0.58:
        x, y = rnd.uniform(-250, -30), rnd.uniform(-70, 250)
    elif r < 0.80:
        x, y = rnd.uniform(-90, 120), rnd.uniform(108, 330)
    else:
        x, y = rnd.uniform(20, 170), rnd.uniform(-20, 240)
    dd = math.hypot(x - cam[0], y - cam[1])
    if (-30 < x < 26 and 90 < y < 215) or rnd.random() < max(0, (dd - 130) / 330) or not far_enough(x, y, 8.2 if x < -30 else 10):
        continue
    if behind_words(x, y):
        continue
    pts.append((x, y))
    face = math.atan2(y - cam[1], x - cam[0]) - math.pi / 2 + rnd.gauss(0, 0.4)
    put(
        rnd.choice([0, 0, 2, 2, 1]),
        x,
        y,
        ground(x, y),
        face,
        rnd.uniform(6.5, 9.5),
        rnd.uniform(6.6, 7.8),
        rnd.randrange(8),
        rnd.randrange(5),
        rnd.randrange(1, 255),
    )
for y in range(-14, 86, 8):  # the rows behind the street, so it isn't a film set
    for x in (-17.5, 17.5):
        if x < 0 and (y < 4 or behind_words(x, y)):
            continue
        put(
            rnd.choice([0, 2, 1]),
            x + rnd.uniform(-1.5, 1.5),
            y + rnd.uniform(-1.5, 1.5),
            max(-2, ground(x, y)),
            (math.pi / 2 if x < 0 else -math.pi / 2) + rnd.uniform(-0.12, 0.12),
            8,
            7.2,
            rnd.randrange(8),
            rnd.randrange(5),
            rnd.randrange(1, 255),
        )
for k, ((u, i), _) in enumerate(notes):
    o = inst[u][i]
    inst[u][i] = (*o[:9], k + 1)
    spots.append([round(o[0], 1), round(o[1], 1), round(o[2] + 2, 1)])
k = tries = 0
while k < 700 and tries < 90000:
    tries += 1
    x, y = (rnd.uniform(-280, -12), rnd.uniform(-80, 300)) if rnd.random() < 0.62 else (rnd.uniform(-90, 170), rnd.uniform(100, 340))
    if (-16 < x < 14 and 90 < y < 150) or not far_enough(x, y, 4.6) or (x > -30 and y < 14 and rnd.random() < 0.8):
        continue
    if y > 90 and hides(x, y, ground(x, y), 7, 7):
        continue
    k += 1
    u = 5 if rnd.random() < 0.15 else rnd.choice([3, 3, 4])
    put(
        u,
        x,
        y,
        ground(x, y) - 0.3,
        rnd.uniform(0, 6.28),
        rnd.uniform(4, 8) if u != 5 else rnd.uniform(8, 10),
        rnd.uniform(3.6, 7) if u != 5 else rnd.uniform(8, 11.5),
        rnd.randrange(8),
        0,
        rnd.randrange(1, 255),
    )
k = tries = 0  # bushes on the slope between the last wall and the first row
while k < 90 and tries < 9000:
    tries += 1
    x, y, s = rnd.uniform(-26, 40), rnd.uniform(101, 150), rnd.uniform(1.6, 3.4)
    if not far_enough(x, y, 5) or hides(x, y, ground(x, y), s, s) or abs(x - 1.6 - (y - 95) * 0.24) < 3.2:
        continue
    k += 1
    put(rnd.choice([3, 3, 4]), x, y, ground(x, y) - 0.4, rnd.uniform(0, 6.28), s, s * rnd.uniform(0.6, 0.95), rnd.randrange(8), 0, rnd.randrange(1, 255))
print("bushes", k)
meta = dict(units=info, n=[len(i) for i in inst], spots=spots)
for I in inst:
    a = np.array(sorted(I))
    yaw = (a[:, 3] / (2 * math.pi)) % 1
    streams += [
        enc(np.round((a[:, :3] + [400, 200, 50]) * np.array([80, 80, 400])).astype("u2")),
        enc(np.c_[yaw * 255, a[:, 4] * 20, a[:, 5] * 20, a[:, 6] * 16 + a[:, 7], a[:, 8], a[:, 9]].round().astype("u1")),
    ]
xs = np.r_[np.linspace(-330, -70, 18), np.linspace(-60, -6, 14), np.linspace(6, 60, 10), np.linspace(72, 240, 10)]
ys = np.linspace(-90, 350, 56)
G = np.array([[ground(x, y) for y in ys] for x in xs])
meta["terrain"] = dict(x=[round(float(v), 1) for v in xs], y=[-90, 350, 56])
streams.append(enc(np.round((G.reshape(-1) + 20) * 400).astype("u2")))
print("far", write(OUT + "/far.geo", meta, streams) // 1024, "KB", meta["n"], len(spots))

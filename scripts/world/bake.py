"""Bakes the street's geometry, paint and light into public/world. Needs Python 3.11 with: pip install bpy==4.5.* numpy pillow scikit-image

    python scripts/world/bake.py warung-pos [--fast] [--albedo] [--preview=x,y,z,tx,ty,tz,lens]

Targets: a place, gate, edges, actors, fill (every plot without a place of its own), fill:3, road.
A place only needs its own module: the neighbours are stand-in boxes, so nobody waits for anybody.
--fast is noisy and quick, --albedo redoes the paint only, --preview renders a picture into the temp folder instead.

A new place, say antre:
  1. scripts/world/places/antre.py with build(K). u runs along the street, d out from the wall, z up, in metres.
     Light "grid" is the street's power, "A" and "B" are the place's own. K.META holds points the view needs.
  2. src/places/antre/view.ts: where the camera stands, and what moves. It reads the sim and never writes it.
  3. one line in src/world/views.ts
  4. bake.py antre, then edges and road so the pavement and the road pick up its light.
"""

import sys, os, json, math, importlib, numpy as np

sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path[:0] = [HERE, HERE + "/places"]
import kit, layout, signs

signs.make()
import lib, houses, shell, sdf, bike
from lib import *

FAST = "--fast" in sys.argv
SPP = 64 if FAST else 640
RAW = WORK
RX = 3.6
RY0, RY1 = -18.0, layout.END + 9


def settle(F, x, head=None, arm=None, skin=None):
    """a body is several closed meshes pushed into each other: face into hijab, wrist into sleeve. What lies inside gets no light at
    all, and that black would bleed out along the edge, so it takes the light of its nearest neighbours in the open.
    Then the noise of baking per corner is evened out. x is light per vertex, one column per lamp group.
    head says how much each vertex is the head's: with one lamp behind them a face would be a dark spot, so its dark side is filled in.
    arm is the same for arms and hands: they were baked at rest, and what lay in shadow there comes up into the light when they lift.
    skin says where it is bare: a hand has to match the face, but a sleeve hangs beside the shirt's own dark side."""
    x = x.reshape(len(x), -1).copy()
    E = np.unique(np.sort(np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1), axis=0)
    a, b = np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]]

    def near(v, w):
        s, n = np.zeros_like(v), np.zeros(len(v))
        np.add.at(s, a, v[b] * w[b, None])
        np.add.at(n, a, w[b])
        return s / np.maximum(n, 1e-9)[:, None], n > 0

    t = x.sum(1)
    ok = t > 0.012 * np.percentile(t, 90)
    for _ in range(40):
        if ok.all():
            break
        m, has = near(x, ok.astype(float))
        new = ~ok & has
        x[new] = m[new]
        if not new.any():
            break
        ok |= new
    for _ in range(3):
        x = 0.45 * x + 0.55 * near(x, np.ones(len(x)))[0]
    if head is not None and (head > 0.5).sum() > 50:
        for _ in range(12):  # from the shirt to the chin without a seam
            head, arm = (0.4 * w + 0.6 * near(w[:, None], np.ones(len(x)))[0][:, 0] for w in (head, arm))
        top = np.maximum(np.percentile(x[head > 0.5], 85, axis=0), 0.9 * np.percentile(x[head < 0.5], 75, axis=0))
        body = np.percentile(x[(head < 0.5) & (arm < 0.5)], 85, axis=0)
        skin = skin[:, None]
        for w, t, k in ((head, top, 0.55), (arm, np.where(skin, (body + top) / 2, body), np.where(skin, 0.72, 0.5))):
            x += w[:, None] * (np.maximum(x, k * t + (1 - k) * x) - x)
    return x


def limbs(p):
    """how much each vertex goes with the head, and with an arm, and whether it is skin, for somebody with a rig"""
    q = p.get("part")
    if not q or not q.get("rig") or q["rig"].get("tail"):
        return None, None, None
    J = q["J"].astype(float)
    of = lambda *b: (np.isin(J[:, 0], b) * J[:, 2] + np.isin(J[:, 1], b) * (255 - J[:, 2])) / 255
    return of(2), 0.3 * of(3, 6) + of(4, 5, 7, 8), np.abs(p["tri"][2] - sdf.hexc(sdf.SK)).sum(1) < 0.02


def fill(K, i):
    kit.seed(100 + i)
    s, y = layout.plot(i)
    K.side(s, y, 4.7 + R.uniform(0, 0.25))
    w = R.uniform(5.7, 6.6)
    pl = R.choice(["dww", "wdl", "ldw", "wdw", "sdw", "wds", "lwd"])
    two = 2.5 if i in (5, 10, 13) else None
    houses.house(
        K,
        w,
        R.uniform(2.85, 3.3),
        houses.WALLS[(i * 3 + 1) % 8],
        pl,
        R.uniform(1.2, 1.6),
        lit=[(1, 1, 1), (1, 1, 0.15), (0.15, 1, 1), (1, 0.1, 1)][i % 4],
        canopy=1.05 if i % 3 == 1 and not two else None,
        two=two,
        plinth=["keram", "keramR", None][i % 3],
        u0=0.15,
    )
    houses.yard(K, w + 0.6, 8.3, ["laundry", "toren", "banana", "tree"][i % 4])
    if i % 4 == 1:
        o = K.tf
        K.tf = lambda x, y, z: o(w + 1.2 + x, 0.45 + y, z + 0.1)
        houses.moto(K, ["g3", "black", "g1"][i % 3])
        K.tf = o
    K.world()


R = kit.R


def make(name):
    K = kit.Kit()
    if name == "gate":
        kit.seed(7)
        shell.build(K)
        return K, (-17, 3.4), 1024, 1536, (None,)
    if name == "edges":
        kit.seed(8)
        shell.edges(K)
        shell.poles(K)
        return K, (RY0, RY1), 1024, 840, (None,)
    if name.startswith("fill:"):
        i = int(name[5:])
        fill(K, i)
        y = layout.plot(i)[1]
        return K, (y, y + layout.W), 512, 768, (i,)
    if name == "ronda":
        kit.seed(200 + layout.RONDA)
        y = layout.plot(layout.RONDA)[1]
        importlib.import_module("ronda").build(K)
        K.world()
        return K, (y, layout.END + 18), 1024, 1536, (layout.RONDA,)
    i = layout.STOPS.index(name)
    s, y = layout.plot(i)
    kit.seed(200 + i)
    K.side(s, y, 4.7)
    importlib.import_module(name.replace("-", "_")).build(K)
    K.quad((0, 1.10, 0.104), (8.4, 1.10, 0.104), (8.4, -0.25, 0.104), (0, -0.25, 0.104), "pave", dens=0.8)
    K.world()
    return K, (y, y + layout.W), 1024, 1536, (i,)


def context(i, own):
    """the rest of the street, as boxes, so light is blocked and bounced about right"""
    B = []
    for j in range(18):
        if j == i:
            continue
        s, y = layout.plot(j)
        a, b = (-9.7, -4.7) if s < 0 else (4.7, 9.7)
        if own != "edges" or True:
            B.append((a, b, y + 0.1, y + 7.2, 0, 3.2))
    if own != "gate":
        B.append((4.75, 9.7, -16.5, -2.4, 0, 3.3))
    return B


def bakeroad(o, li, W_, H_, groups, name, sel):
    im = newimg("R" + name, W_, H_)
    o.data.materials.clear()
    o.data.materials.append(material("asphalt", im))
    out = []
    for g in groups:
        sel(g)
        select(o)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=True)
        out.append(px(im)[..., :3].mean(-1))
    return out


def grey(chs, path, q, cap=None):
    """2 x 2 tiles of grey, square-root coded. Returns the scales"""
    sc = []
    T = []
    for a in chs:
        if a is None:
            a = np.zeros_like(chs[0])
        nz = a[a > 1e-4]
        s = max(1e-3, float(np.percentile(nz, 99.7))) if nz.size > 50 else 1e-3
        sc.append(round(s, 4))
        T.append(np.sqrt(np.clip(a / s, 0, 1)))
    hh, w = T[0].shape
    n = len(T)
    G = np.zeros((hh * (2 if n > 2 else 1), w * 2), "f4")
    for k, t in enumerate(T):
        G[(k // 2) * hh : (k // 2 + 1) * hh, (k % 2) * w : (k % 2 + 1) * w] = t
    im = Image.fromarray((G * 255 + 0.5).astype("u1"), "L").convert("RGB")
    im.save(path + ".webp", quality=q, method=6)
    im.resize((im.width // 2, im.height // 2), Image.BOX).save(path + "-s.webp", quality=q, method=6)
    return sc


def run(name):
    sc, bg = reset(SPP)
    K, (ya, yb), LR, AR, own = make(name)
    log(name, "patches", len(K.P), "organic", len(K.VC))
    fn = name.replace(":", "-")
    LM = newimg("L", LR, LR)
    d, V, U, Lc, F, M, E, SM, SG = soup(K, LR)
    names = sorted({m for m, _ in M})
    ms = np.array([s for _, s in M], bool)
    obs = []
    if len(V):
        near, _ = me("near", V, F, U, Lc, [material(n, LM) for n in names], [names.index(m) for m, _ in M], SM)
        obs.append(near)
    ov, of, oc, oe = organic(K)
    log("density", round(d, 1), "px/m, atlas verts", len(V), "organic verts", len(ov), "tris", len(of))
    vl = np.zeros((len(ov), 4))
    if len(ov):
        org, oli = me("org", ov, of)
        ca = org.data.color_attributes.new("bake", "FLOAT_COLOR", "CORNER")
        al = org.data.color_attributes.new("alb", "FLOAT_COLOR", "CORNER")
        al.data.foreach_set("color", np.c_[oc[oli], np.ones(len(oli))].astype("f4").ravel())
        org.data.polygons.foreach_set("use_smooth", [True] * len(of))
        m = bpy.data.materials.new("vc")
        m.use_nodes = True
        n = m.node_tree.nodes
        n.clear()
        a = n.new("ShaderNodeVertexColor")
        a.layer_name = "alb"
        b = n.new("ShaderNodeBsdfDiffuse")
        o = n.new("ShaderNodeOutputMaterial")
        m.node_tree.links.new(a.outputs[0], b.inputs[0])
        m.node_tree.links.new(b.outputs[0], o.inputs[0])
        org.data.materials.append(m)
    proxy(context(own[0], name))
    road, _ = me(
        "road",
        [(-RX, RY0, 0), (RX, RY0, 0), (RX, RY1, 0), (-RX, RY1, 0)],
        [(0, 1, 2, 3)],
        np.array([(0, 0), (1, 0), (1, 1), (0, 1)]),
        None,
        [material("asphalt", None)],
    )
    LG = {"grid": [], "A": [], "B": []}
    [LG[l["ch"]].append(lightobj(l)) for l in K.LIGHTS]
    [LG[ch].extend(tubeobjs([t for t in K.TUBES if t["ch"] == ch and not t.get("neon")])) for ch in ("A", "B")]
    for x, y, l in layout.poles():
        if l and ya - 26 < y < yb + 26:
            LG["grid"].append(lightobj(dict(kind="SPOT", p=(x + (1.42 if x < 0 else -1.42), y, 5.8), w=230, r=0.1)))
    if name == "edges":  # the pavement belongs to nobody, so it takes the street light of every house and the name's
        for q in (
            ["gate"]
            + [
                layout.STOPS[i] if os.path.exists(f'{HERE}/places/{layout.STOPS[i].replace("-","_")}.py') else f"fill:{i}"
                for i in range(18)
            ]
            + ["ronda"]
        ):
            k2 = make(q)[0]
            LG["grid"] += [lightobj(l) for l in k2.LIGHTS if l["ch"] == "grid"]
            if q == "gate":
                LG["A"] += tubeobjs(k2.TUBES)
    every = [o for v in LG.values() for o in v]

    def only(g):
        for o in every:
            o.hide_render = not (g != "sky" and o in LG[g])
        bg.inputs[1].default_value = 1.0 if g == "sky" else 0.0

    pv = next((a for a in sys.argv if a.startswith("--preview=")), None)
    if pv:
        from mathutils import Vector

        for o in every:
            o.hide_render = o in LG["B"]
        bg.inputs[1].default_value = 0.22
        bg.inputs[0].default_value = (1, 1, 1, 1)
        sc.cycles.samples = 96
        sc.cycles.use_denoising = True
        sc.render.resolution_x = 1280
        sc.render.resolution_y = 800
        sc.view_settings.view_transform = "AgX"
        for q, v in enumerate(pv[10:].split("/")):
            v = [float(x) for x in v.split(",")]
            c = bpy.data.cameras.new("c")
            c.lens = v[6]
            o = bpy.data.objects.new("c", c)
            o.location = v[:3]
            o.rotation_euler = (Vector(v[3:6]) - Vector(v[:3])).to_track_quat("-Z", "Y").to_euler()
            sc.collection.objects.link(o)
            sc.camera = o
            sc.render.filepath = f"{RAW}/prev-{fn}-{q}.png"
            bpy.ops.render.render(write_still=True)
        return log("preview done")
    if "--albedo" not in sys.argv:
        ch = ["sky", "grid"] + [c for c in ("A", "B") if LG[c]]
        res = []
        vs = []
        for i, g in enumerate(ch):
            only(g)
            if len(V):
                select(near)
                bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=3, use_clear=True)
                res.append(px(LM)[..., :3].mean(-1))
            if len(ov):
                org.data.color_attributes.active_color = ca
                select(org)
                bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
                x = np.empty(len(oli) * 4, "f4")
                ca.data.foreach_get("color", x)
                x = x.reshape(-1, 4)[:, :3].mean(1)
                s = np.zeros(len(ov))
                n = np.zeros(len(ov))
                np.add.at(s, oli, x)
                np.add.at(n, oli, 1)
                vl[:, i] = s / np.maximum(n, 1)
            log("baked", g)
        for p in K.VC:
            if "tri" in p and len(p["tri"][0]) > 300:
                q = slice(p["at"], p["at"] + len(p["tri"][0]))
                vl[q] = settle(np.asarray(p["tri"][1])[:, :3], vl[q], *limbs(p))
        np.savez_compressed(f"{RAW}/{fn}.npz", *[r.astype("f2") for r in res])
        lsc = grey(res + [None] * (4 - len(res)), f"{OUT}/{fn}.light", 66)
        vs = [max(1e-3, float(np.percentile(vl[:, k], 99.5))) if len(ov) else 1.0 for k in range(4)]
        meta = dict(name=name, y=[ya, yb], ls=lsc, vs=[round(v, 4) for v in vs], tubes=K.TUBES, signs=[s for s in SG if s], anchors=K.META)
        own_l = [c for c in ("A", "B") if LG[c]]
        if own_l and name not in ("gate", "edges"):
            a, b = ya - 6, yb + 6
            r2, _ = me(
                "r2",
                [(-RX, a, 0.0), (RX, a, 0.0), (RX, b, 0.0), (-RX, b, 0.0)],
                [(0, 1, 2, 3)],
                np.array([(0, 0), (1, 0), (1, 1), (0, 1)]),
                None,
                [],
            )
            road.hide_render = True
            rr = bakeroad(r2, None, 128, 360, own_l, "o", only)
            meta["road"] = [a, b]
            meta["rs"] = grey(rr + [None] * (2 - len(rr)), f"{OUT}/{fn}.road", 72)
            r2.hide_render = True
            road.hide_render = False
    if len(V):
        AM = newimg("A", 2048, 2048)
        near.data.materials.clear()
        [near.data.materials.append(material(n, AM)) for n in names]
        near.data.polygons.foreach_set("material_index", [names.index(m) for m, _ in M])
        sc.cycles.samples = 8
        only("sky")
        select(near)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, margin=4, use_clear=True)
        A = np.clip(px(AM)[..., :3], 0, 1) ** (1 / 2.2)
        im = Image.fromarray((A * 255 + 0.5).astype("u1"))
        im.resize((AR, AR), Image.LANCZOS).save(f"{OUT}/{fn}.albedo.webp", quality=66, method=6)
        im.resize((AR * 2 // 3, AR * 2 // 3), Image.LANCZOS).save(f"{OUT}/{fn}.albedo-s.webp", quality=62, method=6)
    if "--albedo" in sys.argv:
        return log("albedo only")
    rest, vl, parts = parts_out(K, (ov, of, oc, oe), vl)
    gm, st = geo_streams((V, U, F, E, ms), rest, vl / np.array(vs))
    meta.update(gm)
    meta["parts"], s2 = parts(np.array(vs))
    st += s2
    n = write(f"{OUT}/{fn}.geo", meta, st)
    log(
        name,
        "geo",
        n // 1024,
        "KB",
        *[
            f'{e} {os.path.getsize(f"{OUT}/{fn}.{e}.webp")//1024}'
            for e in ("light", "albedo", "light-s", "albedo-s")
            if os.path.exists(f"{OUT}/{fn}.{e}.webp")
        ],
    )


def roadall():
    """street-wide road light: sky, street power, the name. Needs every chunk's geometry, so run it last"""
    sc, bg = reset(SPP)
    LG = {"grid": [], "A": []}
    V = []
    F = []
    b = 0
    for n in (
        ["gate"]
        + [
            "fill:%d" % i if not os.path.exists(f'{HERE}/places/{layout.STOPS[i].replace("-","_")}.py') else layout.STOPS[i]
            for i in range(18)
        ]
        + ["ronda"]
    ):
        K, *_ = make(n)
        for P in (K.P, K.VC):
            for p in P:
                if "tri" in p:
                    V.append(p["tri"][0])
                    F.append(np.c_[p["tri"][1], p["tri"][1][:, 2]] + b)
                    b += len(p["tri"][0])
                    continue
                g = p["g"]
                m, q = g.shape[:2]
                ix = np.arange(m * q).reshape(m, q) + b
                V.append(g.reshape(-1, 3))
                F.append(np.stack([ix[:-1, :-1], ix[1:, :-1], ix[1:, 1:], ix[:-1, 1:]], -1).reshape(-1, 4))
                b += m * q
        [LG["grid"].append(lightobj(l)) for l in K.LIGHTS if l["ch"] == "grid"]
        if n == "gate":
            LG["A"] += tubeobjs(K.TUBES)
    V = np.concatenate(V)
    F = np.concatenate(F)
    e = bpy.data.meshes.new("all")
    e.vertices.add(len(V))
    e.vertices.foreach_set("co", V.astype("f4").ravel())
    T = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]
    T = T[(T[:, 1] != T[:, 2])]
    e.loops.add(T.size)
    e.loops.foreach_set("vertex_index", T.ravel().astype("i4"))
    e.polygons.add(len(T))
    e.polygons.foreach_set("loop_start", np.arange(0, T.size, 3, dtype="i4"))
    e.update(calc_edges=True)
    o = bpy.data.objects.new("all", e)
    sc.collection.objects.link(o)
    e.materials.append(material("conc", None))
    for x, y, l in layout.poles():
        if l:
            LG["grid"].append(lightobj(dict(kind="SPOT", p=(x + (1.42 if x < 0 else -1.42), y, 5.8), w=230, r=0.1)))
    every = LG["grid"] + LG["A"]

    def only(g):
        for o in every:
            o.hide_render = not (g != "sky" and o in LG[g])
        bg.inputs[1].default_value = 1.0 if g == "sky" else 0.0

    r, _ = me(
        "road",
        [(-RX, RY0, 0), (RX, RY0, 0), (RX, RY1, 0), (-RX, RY1, 0)],
        [(0, 1, 2, 3)],
        np.array([(0, 0), (1, 0), (1, 1), (0, 1)]),
        None,
        [],
    )
    res = bakeroad(r, None, 192, 2048, ["sky", "grid", "A"], "all", only)
    s = grey(res + [None], f"{OUT}/road.light", 74)
    json.dump(dict(x=RX, y=[RY0, RY1], s=s), open(OUT + "/road.json", "w"))
    log("road", s, os.path.getsize(OUT + "/road.light.webp") // 1024)


def actors():
    """things that move through the street, so they carry no baked light: the walker, the umbrella, the bebek and its rider"""
    sc, bg = reset(48)
    K = kit.Kit()
    kit.seed(3)
    K.world()
    K.mesh(sdf.walker(), (0, 0, 0), gloss=0.14, name="walker")

    def umb(K):  # round the hand that holds it
        for i in range(8):
            a0, a1 = i * math.pi / 4, (i + 1) * math.pi / 4
            g = []
            for j in range(4):
                a = a0 + (a1 - a0) * j / 3
                sg = 1 - 0.06 * math.sin(math.pi * j / 3)
                g.append([(r * sg * math.cos(a), r * sg * math.sin(a), 0.86 - (r * r) * 0.42) for r in (0, 0.2, 0.42, 0.6)])
            m = "cloth1" if i % 2 else "g2"
            K.patch(g[::-1], m, vc=True, smooth=True, gloss=1.0)
            K.patch([[(p[0], p[1], p[2] - 0.006) for p in r] for r in g], m, vc=True, smooth=True)
            K.tube((0, 0, 0.62), (0.40 * math.cos(a0), 0.40 * math.sin(a0), 0.785), 0.004, "steel", 3)
        K.tube((0, 0, -0.06), (0, 0, 0.92), 0.008, "steel", 6)
        K.tube((0, 0, -0.10), (0, 0, 0.03), 0.014, "woodD", 7)

    K.part("umbrella", umb)
    K.part("bike", bike.frame)
    K.part("flaps", bike.flaps)
    K.part("wheel", bike.wheel)
    K.part("visor", bike.visor)
    K.mesh(bike.rider(), (0, 0, 0), gloss=0.8, name="rider")
    org = organic(K)
    vl = np.ones((len(org[0]), 4)) * 0.8
    vl[:, 0] = shade(K, org, sc, bg)
    _, _, parts = parts_out(K, org, vl)
    ps, st = parts(np.ones(4))
    log("actors", write(OUT + "/actors.geo", {"parts": ps}, st) // 1024, "KB", {p["name"]: p["v"] for p in ps})


def shade(K, org, sc, bg):
    """open sky over each thing on its own, so the folds and the underside are dark: a stand-in for the light it can't bake"""
    v, f, c, e = org
    out = np.ones(len(v))
    for l in list(bg.inputs[0].links):
        sc.world.node_tree.links.remove(l)
    bg.inputs[0].default_value = (1, 1, 1, 1)
    for i, p in enumerate(p for p in K.VC if p.get("part")):
        s = slice(p["at"], p["at"] + len(p["tri"][0]))
        F = p["tri"][1]
        A = np.linalg.norm(np.cross(v[s][F[:, 1]] - v[s][F[:, 0]], v[s][F[:, 2]] - v[s][F[:, 0]]), axis=1)
        o, li = me("s%d" % i, v[s], F[A > 1e-10])
        ca = o.data.color_attributes.new("bake", "FLOAT_COLOR", "CORNER")
        o.data.color_attributes.active_color = ca
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        o.data.materials.append(material("white", None))
        bg.inputs[1].default_value = 1.0
        select(o)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
        x = np.empty(len(li) * 4, "f4")
        ca.data.foreach_get("color", x)
        a, n = np.zeros(len(v[s])), np.zeros(len(v[s]))
        np.add.at(a, li, x.reshape(-1, 4)[:, :3].mean(1))
        np.add.at(n, li, 1)
        a /= np.maximum(n, 1) * 0.9
        out[s] = np.clip(settle(F, a, *limbs(p))[:, 0] if len(a) > 300 else a, 0.04, 1)
        o.hide_render = True
    return out


if __name__ == "__main__":
    todo = [a for a in sys.argv[1:] if not a.startswith("--")]
    if todo == ["fill"]:
        todo = ["fill:%d" % i for i in range(18) if not os.path.exists(f'{HERE}/places/{layout.STOPS[i].replace("-","_")}.py')]
    for t in todo:
        {"road": roadall, "actors": actors}.get(t, lambda t=t: run(t))()

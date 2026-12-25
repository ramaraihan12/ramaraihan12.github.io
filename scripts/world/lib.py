"""Blender side: materials, light baking and the file format. Nothing here ships."""

import bpy, os, sys, math, json, gzip, struct, time, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
from paths import OUT, WORK

T0 = time.time()


def h(x):
    x = x.lstrip("#")
    return tuple(((int(x[i : i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4))


# name: colour, second colour, noise scale, mud and moss near the ground, rain streaks, bump, gloss when wet
MAT = {
    k: (*v, *((0.3, 0.0)[len(v) - 5 :] if len(v) < 7 else ()))
    for k, v in dict(
        stone=("#6f6a62", "#4a463f", 3, 0.4, 0.2, 0.8, 0.2),
        teal=("#1f7a72", "#2b5f58", 2, 0.5, 0.5, 0.3, 0.1),
        white=("#d8d6c8", "#a9a798", 2, 0.4, 0.5, 0.3, 0.1),
        ochre=("#d9a23a", "#b57f28", 3, 0.3, 0.3, 0.3, 0.1),
        batten=("#8c958f", "#7d8781", 4, 0, 0.1, 0, 0.2),
        enamel=("#eef2ee", "#d8ddd6", 4, 0, 0.05, 0, 0.3),
        steel=("#7f868b", "#5d6266", 6, 0.1, 0.2, 0.1, 0.5),
        steelB=("#4d6f8d", "#3b566d", 5, 0.1, 0.2, 0.1, 0.4),
        steelY=("#d5a51f", "#a3761a", 9, 0.1, 0.2, 0.1, 0.3),
        iron=("#2a2b2e", "#3a3029", 9, 0, 0, 0.1, 0.3),
        wallMint=("#8fc7a8", "#6fa58a", 1.6, 0.8, 0.7, 0.6),
        wallOchre=("#d8a75a", "#b98645", 1.6, 0.8, 0.7, 0.6),
        wallPink=("#d88f86", "#b8716a", 1.6, 0.8, 0.7, 0.6),
        wallBlue=("#6fa3bd", "#527f97", 1.6, 0.8, 0.7, 0.6),
        wallGreen=("#7fae63", "#5f8a4a", 1.6, 0.8, 0.7, 0.6),
        wallTeal=("#2f8f8a", "#246b69", 1.6, 0.7, 0.6, 0.5),
        wallWhite=("#cfcbbb", "#a8a492", 1.4, 0.9, 0.8, 0.6),
        wallMoss=("#8b8c7c", "#4d5a3c", 2.2, 1.2, 0.9, 1.0),
        wallDark=("#3f463c", "#272d26", 1.7, 0.9, 0.8, 0.9),
        tarp=("#22303c", "#18222b", 3, 0, 0, 0, 0.35),
        wallLilac=("#a99ac4", "#8a7ca6", 1.6, 0.8, 0.7, 0.6),
        conc=("#9a978d", "#6e6b62", 4, 0.3, 0.4, 0.6, 0.3),
        concP=("#8d8b84", "#6c6a64", 4, 0.4, 0.5, 0.4, 0.2),
        pave=("#7d796f", "#4c4a44", 2.5, 0.2, 0, 1.0, 0.75),
        brick=("#9a5a42", "#77402f", 6, 0.6, 0.4, 1.0),
        keram=("#c9cfca", "#aab4ae", 2, 0.6, 0.1, 0.1, 0.5),
        keramR=("#8e3f36", "#6f2f2a", 2, 0.6, 0.1, 0.1, 0.5),
        tile=("#a4553a", "#5f3529", 5, 0, 0.35, 0.4, 0.55),
        zinc=("#8d979a", "#7a4e34", 2.2, 0, 0.8, 0.2, 0.7),
        zincB=("#7d95a3", "#5f7280", 3, 0.4, 0.5, 0.1, 0.4),
        zincG=("#5f8f78", "#4a705e", 3, 0.4, 0.5, 0.1, 0.4),
        woodD=("#4a3426", "#33241a", 5, 0.2, 0.3, 0.5, 0.1),
        woodL=("#a97c4c", "#7e5932", 5, 0, 0.2, 0.4, 0.15),
        plank=("#4f8f86", "#4a382c", 4, 0.6, 0.8, 0.7),
        plankG=("#2f8a63", "#24604a", 4, 0.5, 0.6, 0.5, 0.15),
        doorB=("#3d5f8c", "#2d4668", 4, 0.4, 0.4, 0.2),
        doorG=("#3c7a54", "#2b583d", 4, 0.4, 0.4, 0.2),
        doorR=("#8c4a33", "#663424", 4, 0.4, 0.4, 0.2),
        frameW=("#d9d6c6", "#b3b0a0", 6, 0, 0.3, 0.2),
        curtain=("#f0c98a", "#d79f58", 9, 0, 0, 0.5),
        curtainB=("#d7e4e8", "#9fc0cf", 9, 0, 0, 0.5),
        curtainG=("#cfe3a4", "#9dbb6c", 9, 0, 0, 0.5),
        curtainW=("#f3f1e4", "#d9dccf", 9, 0, 0, 0.5),
        louvre=("#e6eee2", "#b9cdbf", 7, 0, 0, 0, 0.6),
        kerbR=("#a8302a", "#6d2822", 4, 0.2, 0.1, 0.5, 0.5),
        kerbW=("#cfccc0", "#8f8c80", 4, 0.2, 0.1, 0.5, 0.5),
        leaf=("#4f8f3a", "#2f6a2a", 3, 0, 0, 0, 0.5),
        leafD=("#2f5d2c", "#1f431f", 3, 0, 0, 0, 0.5),
        leafY=("#9aa83e", "#5d8a34", 3, 0, 0, 0, 0.5),
        leafR=("#a8384f", "#5a2b3f", 3, 0, 0, 0, 0.4),
        potB=("#2f5f9a", "#264b78", 5, 0.1, 0.1, 0, 0.4),
        potW=("#d8d8d0", "#aeb0a8", 5, 0.2, 0.2, 0, 0.3),
        black=("#17191b", "#222426", 5, 0, 0, 0, 0.4),
        bulb=("#ffffff", "#ffffff", 1, 0, 0, 0),
        glass=("#b9d6d2", "#9fc0bd", 5, 0, 0, 0, 0.9),
        gasG=("#4fae4a", "#3a8a3a", 6, 0, 0.1, 0, 0.4),
        orange=("#e07a2a", "#b85f22", 4, 0, 0.3, 0, 0.3),
        blueT=("#2f6fb0", "#255585", 4, 0, 0.3, 0, 0.3),
        meter=("#e4e2d6", "#c2c0b4", 6, 0, 0.1, 0),
        tileF=("#cfd2c8", "#a9ada2", 1, 0.2, 0, 0.1, 0.5),
        boxR=("#b5281f", "#8a211b", 5, 0.1, 0.3, 0, 0.4),
        g1=("#d83a2e", "#b32a22", 9, 0, 0, 0, 0.2),
        g2=("#f0c22e", "#c99a1e", 9, 0, 0, 0, 0.2),
        g3=("#2f7fc4", "#235f94", 9, 0, 0, 0, 0.2),
        g4=("#e9e6da", "#c9c6ba", 9, 0, 0, 0, 0.2),
        g5=("#2f9a5a", "#23744a", 9, 0, 0, 0, 0.2),
        g6=("#e8762c", "#c25d20", 9, 0, 0, 0, 0.2),
        g7=("#8a3f9a", "#6a3076", 9, 0, 0, 0, 0.2),
        krupuk=("#ead9ae", "#cfae72", 14, 0, 0, 0.6),
        egg=("#c98f63", "#b57a50", 9, 0, 0, 0),
        banana=("#e3c13e", "#9c9a35", 7, 0, 0, 0),
        signlit=("#ffffff", "#ffffff", 1, 0, 0, 0),
        asphalt=("#33363a", "#24262a", 3, 0, 0, 0),
        brass=("#b08a45", "#86652e", 6, 0, 0.1, 0, 0.5),
        cloth1=("#c94f45", "#a83e37", 9, 0, 0, 0.4),
        cloth2=("#e8e4d6", "#cfcab8", 9, 0, 0, 0.4),
        cloth3=("#3b6ea5", "#2c5580", 9, 0, 0, 0.4),
        cloth4=("#d9b13c", "#b58f2b", 9, 0, 0, 0.4),
    ).items()
}


def gloss(m):
    return MAT[m][6] if m in MAT else (0.15 if m.startswith("img:") else 0)


def reset(spp=512):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    pr = bpy.context.preferences.addons["cycles"].preferences
    pr.compute_device_type = "OPTIX"
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == "OPTIX"
    if not any(d.use for d in pr.devices):
        print("No OptiX card (a laptop may switch it off on battery). The processor is slow and leaves dark edges on the letters at the gate.")
    sc.cycles.device = "GPU"
    sc.cycles.samples = spp
    sc.cycles.max_bounces = 5
    sc.cycles.diffuse_bounces = 4
    sc.cycles.sample_clamp_indirect = 6
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    # the sky as a light: brighter low in the west (right ahead), where the last light is
    wo = bpy.data.worlds.new("w")
    sc.world = wo
    wo.use_nodes = True
    n = wo.node_tree.nodes
    L = wo.node_tree.links
    bg = n["Background"]
    tc = n.new("ShaderNodeTexCoord")
    dp = n.new("ShaderNodeVectorMath")
    dp.operation = "DOT_PRODUCT"
    dp.inputs[1].default_value = (math.sin(math.radians(15)), math.cos(math.radians(15)), 0.05)
    L.new(tc.outputs["Generated"], dp.inputs[0])
    cr = n.new("ShaderNodeValToRGB")
    mr = n.new("ShaderNodeMapRange")
    mr.inputs[1].default_value = -1
    mr.inputs[2].default_value = 1
    L.new(dp.outputs["Value"], mr.inputs[0])
    L.new(mr.outputs[0], cr.inputs[0])
    L.new(cr.outputs[0], bg.inputs[0])
    e = cr.color_ramp.elements
    e[0].color = (0.5, 0.5, 0.5, 1)
    e[1].color = (2.6, 2.6, 2.6, 1)
    q = cr.color_ramp.elements.new(0.72)
    q.color = (0.9, 0.9, 0.9, 1)
    return sc, bg


def material(name, target):
    key = name + "|" + (target.name if target else "")
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bs = N.new("ShaderNodeBsdfDiffuse")
    L.new(bs.outputs[0], out.inputs[0])
    if target:
        t = N.new("ShaderNodeTexImage")
        t.image = target
        t.name = "target"
        uv = N.new("ShaderNodeUVMap")
        uv.uv_map = "atlas"
        L.new(uv.outputs[0], t.inputs[0])
        N.active = t
    if name.startswith("img:"):
        t2 = N.new("ShaderNodeTexImage")
        t2.image = bpy.data.images.load(os.path.join(WORK, "tex", name[4:] + ".png"), check_existing=True)
        u2 = N.new("ShaderNodeUVMap")
        u2.uv_map = "local"
        L.new(u2.outputs[0], t2.inputs[0])
        L.new(t2.outputs[0], bs.inputs[0])
        return m
    c1, c2, sc_, mud, st, bump, _ = MAT[name]
    c1, c2 = h(c1), h(c2)
    ge = N.new("ShaderNodeNewGeometry")
    P = ge.outputs["Position"]

    def noise(scale, vec=(1, 1, 1), det=5, rough=0.6):
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = vec
        L.new(P, mp.inputs[0])
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = det
        n.inputs["Roughness"].default_value = rough
        L.new(mp.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    def ramp(x, a, b):
        r = N.new("ShaderNodeMapRange")
        r.inputs[1].default_value = a
        r.inputs[2].default_value = b
        r.clamp = True
        L.new(x, r.inputs[0])
        return r.outputs[0]

    def mix(f, a, b, mode="MIX", k=1.0):
        x = N.new("ShaderNodeMix")
        x.data_type = "RGBA"
        x.blend_type = mode
        if k != 1.0:
            q = N.new("ShaderNodeMath")
            q.operation = "MULTIPLY"
            q.inputs[1].default_value = k
            L.new(f, q.inputs[0])
            f = q.outputs[0]
        L.new(f, x.inputs[0])
        for i, v in ((6, a), (7, b)):
            if isinstance(v, tuple):
                x.inputs[i].default_value = (*v, 1)
            else:
                L.new(v, x.inputs[i])
        return x.outputs[2]

    wall = (name.startswith("wall") and name != "wallDark") or name in ("teal", "ochre", "white")
    c = mix(ramp(noise(sc_), 0.35, 0.7), c1, c2)
    fine = noise(34, det=4)
    c = mix(ramp(fine, 0.3, 0.7), c, tuple(v * 0.6 for v in c1), k=0.35)
    hgt = fine
    if name in ("tile", "pave"):
        vo = N.new("ShaderNodeTexVoronoi")
        vo.inputs["Scale"].default_value = 3.4 if name == "tile" else 2.5
        L.new(P, vo.inputs["Vector"])
        c = mix(vo.outputs["Color"], c, (0.5, 0.5, 0.5), "OVERLAY", 0.5)
    if name in ("tile", "kerbR", "kerbW", "pave", "stone", "conc"):
        c = mix(ramp(noise(2.1, det=7, rough=0.7), 0.55, 0.66), c, (0.035, 0.06, 0.018), k=0.62)  # moss
    if name in ("keram", "keramR", "tileF", "brick"):
        br = N.new("ShaderNodeTexBrick")
        u2 = N.new("ShaderNodeSeparateXYZ")
        L.new(P, u2.inputs[0])
        cb = N.new("ShaderNodeCombineXYZ")
        ad = N.new("ShaderNodeMath")
        L.new(u2.outputs[0], ad.inputs[0])
        L.new(u2.outputs[1], ad.inputs[1])
        L.new(ad.outputs[0], cb.inputs[0])
        L.new(u2.outputs[2] if name != "tileF" else u2.outputs[1], cb.inputs[1])
        L.new(cb.outputs[0], br.inputs["Vector"])
        br.inputs["Scale"].default_value = 1
        br.offset = 0 if name != "brick" else 0.5
        br.inputs["Brick Width"].default_value = 0.2 if name != "brick" else 0.22
        br.inputs["Row Height"].default_value = 0.2 if name != "brick" else 0.075
        br.inputs["Mortar Size"].default_value = 0.006
        c = mix(br.outputs["Fac"], c, (0.10, 0.10, 0.09))
        hgt = br.outputs["Fac"]
    if wall:  # cracked paint shows the plaster below
        c = mix(ramp(noise(1.15, det=9, rough=0.72), 0.655, 0.675), c, (0.34, 0.32, 0.28), k=0.8)
    if st:
        c = mix(ramp(noise(3.4, (1, 1, 0.07), 5), 0.48, 0.8), c, tuple(v * 0.22 + 0.010 for v in c2), k=st * 0.85)
    if mud:
        se = N.new("ShaderNodeSeparateXYZ")
        L.new(P, se.inputs[0])
        nz = noise(2.5)
        ad = N.new("ShaderNodeMath")
        ad.operation = "MULTIPLY_ADD"
        L.new(nz, ad.inputs[0])
        ad.inputs[1].default_value = -1.3
        L.new(se.outputs[2], ad.inputs[2])
        c = mix(ramp(ad.outputs[0], 0.62, -0.7), c, (0.050, 0.052, 0.030), k=min(1, mud * 0.95))
    L.new(c, bs.inputs[0])
    if bump:
        b = N.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = min(1, bump * 0.6)
        b.inputs["Distance"].default_value = 0.012
        L.new(hgt, b.inputs["Height"])
        L.new(b.outputs[0], bs.inputs["Normal"])
    return m


def me(name, V, F, U=None, Lc=None, mats=(), M=None, sm=None):
    e = bpy.data.meshes.new(name)
    e.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F])
    li = np.empty(len(e.loops), int)
    e.loops.foreach_get("vertex_index", li)
    for n, a in (("atlas", U), ("local", Lc)):
        if a is not None:
            l = e.uv_layers.new(name=n)
            l.uv.foreach_set("vector", a[li].astype("f4").ravel())
    for m in mats:
        e.materials.append(m)
    if M is not None:
        e.polygons.foreach_set("material_index", M)
    if sm is not None:
        e.polygons.foreach_set("use_smooth", sm)
    o = bpy.data.objects.new(name, e)
    bpy.context.scene.collection.objects.link(o)
    return o, li


def pack(P, size):
    def go(d):
        it = []
        for i, p in enumerate(P):
            w = max(2, math.ceil(p["lu"][-1] * d * p["dens"]))
            hh = max(2, math.ceil(p["lv"][-1] * d * p["dens"]))
            it.append((min(w, hh), max(w, hh), i, hh > w))
        it.sort(key=lambda t: (-t[0], -t[1]))
        x = y = sh = 0
        out = {}
        for a, b, i, rot in it:
            w2, h2 = b + 4, a + 4
            if w2 > size:
                return None
            if x + w2 > size:
                x = 0
                y += sh
                sh = 0
            sh = max(sh, h2)
            if y + h2 > size:
                return None
            out[i] = (x + 2, y + 2, b, a, rot)
            x += w2
        return out

    lo, hi = 1, 400
    best = None
    for _ in range(14):
        m = (lo + hi) / 2
        r = go(m)
        if r:
            lo = m
            best = (m, r)
        else:
            hi = m
    if not best:
        raise SystemExit("atlas too small: use vc=True for the small parts")
    return best


def normals(V, F):
    n = np.zeros_like(V)
    for k in (1, 2):
        if F.shape[1] <= k + 1:
            break
        a = np.cross(V[F[:, k]] - V[F[:, 0]], V[F[:, k + 1]] - V[F[:, 0]])
        for j in (0, k, k + 1):
            np.add.at(n, F[:, j], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def soup(K, size):
    """atlas half of a chunk"""
    P = K.P
    d, rc = pack(P, size) if P else (0, {})
    V = []
    U = []
    L = []
    F = []
    M = []
    E = []
    SM = []
    SG = [None] * len(K.SIGNS)
    b = 0
    for i, p in enumerate(P):
        x, y, w, hh, rot = rc[i]
        g = p["g"]
        m, n = g.shape[:2]
        a = p["lu"] / max(1e-6, p["lu"][-1])
        c = p["lv"] / max(1e-6, p["lv"][-1])
        e = (p["em"], min(255, p["es"] * 16), gloss(p["mat"]) * 255 if not p["gloss"] else p["gloss"] * 255, p["sway"] * 255)
        u0 = []
        for q in range(m):
            for r in range(n):
                V.append(g[q, r])
                u, v = (a[q], c[r])
                L.append((u, v))
                if rot:
                    u, v = v, u
                U.append(((x + u * (w - 1) + 0.5) / size, (y + v * (hh - 1) + 0.5) / size))
                E.append(e)
                u0.append(U[-1])
        if p["sign"] is not None:
            SG[p["sign"]] = dict(
                **{k: v for k, v in K.SIGNS[p["sign"]].items()},
                p=[[round(float(t), 3) for t in g[I, J]] for I, J in ((0, 0), (m - 1, 0), (m - 1, n - 1), (0, n - 1))],
                u=[[round(float(t), 5) for t in u0[I * n + J]] for I, J in ((0, 0), (m - 1, 0), (m - 1, n - 1), (0, n - 1))],
            )
        for q in range(m - 1):
            for r in range(n - 1):
                F.append((b + q * n + r, b + (q + 1) * n + r, b + (q + 1) * n + r + 1, b + q * n + r + 1))
                M.append((p["mat"], p["sign"] is not None))
                SM.append(p["smooth"])
        b += m * n
    return (
        d,
        np.array(V).reshape(-1, 3),
        np.array(U).reshape(-1, 2),
        np.array(L).reshape(-1, 2),
        np.array(F, int).reshape(-1, 4),
        M,
        np.array(E).reshape(-1, 4),
        SM,
        SG,
    )


rg = np.random.default_rng(4)


def organic(K):
    """vertex-coloured half of a chunk: V, tris, colour, attributes (em, es, gloss, sway)"""
    V = []
    F = []
    C = []
    E = []
    b = 0
    for p in K.VC:
        if "tri" in p:
            v, f, c = p["tri"]
            f = f[:, ::-1] if p["flipT"] else f
            V.append(v)
            F.append(f + b)
            C.append(c)
            E.append(p["E"] if "E" in p else np.tile([p["em"], p["es"] * 16, p["gloss"] * 255, p["sway"] * 255], (len(v), 1)))
            p["at"] = b
            b += len(v)
            continue
        g = p["g"]
        m, n = g.shape[:2]
        idx = np.arange(m * n).reshape(m, n) + b
        f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
        v = g.reshape(-1, 3)
        c1, c2 = (h(MAT[p["mat"]][0]), h(MAT[p["mat"]][1])) if p["col"] is None else (h(p["col"]),) * 2
        t = np.clip(rg.uniform(0, 1) + rg.normal(0, 0.12, len(v)), 0, 1)[:, None]
        c = np.array(c1) * (1 - t) + np.array(c2) * t
        if MAT.get(p["mat"], (0, 0, 0, 0, 0))[3]:
            k = np.clip(0.55 - v[:, 2] * 0.9, 0, 0.8)[:, None] * min(1, MAT[p["mat"]][3] * 1.5)
            c = c * (1 - k) + np.array((0.05, 0.052, 0.03)) * k
        sw = np.repeat([p["sway"]], m, 0).ravel() if np.ndim(p["sway"]) else np.full(len(v), p["sway"], float)
        if not np.ndim(p["sway"]) and p["sway"] > 0 and p["mat"].startswith("leaf"):
            sw = p["sway"] * np.tile(np.linspace(0, 1, n), m)
        V.append(v)
        C.append(c)
        F.append(np.r_[f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        E.append(
            np.c_[
                np.full(len(v), p["em"]),
                np.full(len(v), min(255, p["es"] * 16)),
                np.full(len(v), (p["gloss"] or gloss(p["mat"])) * 255),
                sw * 255,
            ]
        )
        b += len(v)
    if not V:
        return np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3)), np.zeros((0, 4))
    V = np.concatenate(V)
    F = np.concatenate(F)
    A = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    return V, F[A > 1e-10], np.concatenate(C), np.concatenate(E)


def oct8(n):
    s = np.abs(n).sum(1, keepdims=True)
    p = n[:, :2] / np.maximum(s, 1e-9)
    w = (1 - np.abs(p[:, ::-1])) * np.where(p >= 0, 1, -1)
    p = np.where(n[:, 2:3] < 0, w, p)
    return np.round((p * 0.5 + 0.5) * 255).astype("u1")


def enc(a):
    """delta along the vertices, one byte plane after another: small once gzipped"""
    a = np.asarray(a)
    bits = 16 if a.dtype == np.uint16 else 8
    a = a.reshape(len(a), -1).astype("i8")
    out = b""
    for c in a.T:
        d = np.diff(c, prepend=0) & ((1 << bits) - 1)
        d = ((d << 1) ^ -(d >> (bits - 1))) & ((1 << bits) - 1)
        out += (d & 255).astype("u1").tobytes() + ((d >> 8).astype("u1").tobytes() if bits == 16 else b"")
    return out


def encI(f):
    f = f.reshape(-1).astype("i8")
    d = np.diff(f, prepend=0)
    d = (d << 1) ^ (d >> 63)
    return b"".join(((d >> s) & 255).astype("u1").tobytes() for s in (0, 8, 16))


def reorder(V, F):
    """order triangles by first use so index deltas stay small"""
    o = np.argsort(F.min(1), kind="stable")
    return F[o]


def write(path, meta, streams):
    j = json.dumps(meta, separators=(",", ":")).encode()
    raw = struct.pack("<I", len(j)) + j + b"".join(streams)
    open(path, "wb").write(gzip.compress(raw, 9))
    return os.path.getsize(path)


def quant(V, lo, hi):
    # lo and hi are rounded, so the outermost points can land just past 0 or 65535 and would wrap round.
    return np.clip(np.round((V - lo) / np.maximum(hi - lo, 1e-6) * 65535), 0, 65535).astype("u2")


def geo_streams(atl, org, vl):
    """atl=(V,U,F,E,signmask), org=(V,F,C,E), vl = baked light per vertex (n,4) 0..1"""
    meta = {}
    st = []
    V = [a for a in (atl[0], org[0]) if len(a)]
    lo = np.min([v.min(0) for v in V], 0)
    hi = np.max([v.max(0) for v in V], 0)
    meta["lo"], meta["hi"] = lo.round(4).tolist(), hi.round(4).tolist()
    lo, hi = np.array(meta["lo"]), np.array(meta["hi"])
    if len(atl[0]):
        v, u, f, e, ms = atl
        f = f[~ms]
        n = normals(v, f)
        t = reorder(v, np.r_[f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        A = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1)
        t = t[A > 1e-9]
        used = np.unique(t)
        mp = np.full(len(v), -1)
        mp[used] = np.arange(len(used))
        t = mp[t]
        v, u, e, n = v[used], u[used], e[used], n[used]
        meta["a"] = [len(v), int(t.size)]
        st += [enc(quant(v, lo, hi)), enc(oct8(n)), enc(np.clip(e, 0, 255).astype("u1")), enc(np.round(u * 65535).astype("u2")), encI(t)]
    if len(org[0]):
        v, f, c, e = org
        n = normals(v, f)
        f = reorder(v, f)
        meta["v"] = [len(v), int(f.size)]
        st += [
            enc(quant(v, lo, hi)),
            enc(oct8(n)),
            enc(np.clip(e, 0, 255).astype("u1")),
            enc(np.round(np.sqrt(np.clip(c, 0, 1)) * 255).astype("u1")),
            enc(np.round(np.sqrt(np.clip(vl, 0, 1)) * 255).astype("u1")),
            encI(f),
        ]
    return meta, st


def parts_out(K, org, vl):
    """people and things that move leave the chunk's mesh: each gets its own, in its own frame, with the light it was baked in.
    Returns what is left, and a function that makes the meta and the streams once the light's scale is known."""
    P = [p for p in K.VC if p.get("part")]
    v, f, c, e = org
    if not P:
        return (v, f, c, e), vl, lambda k: ([], [])
    keep = np.ones(len(v), bool)
    for p in P:
        keep[p["at"] : p["at"] + len(p["tri"][0])] = False
    mp = np.cumsum(keep) - 1
    rest = (v[keep], mp[f[keep[f].all(1)]], c[keep], e[keep])

    def out(vs):
        meta = []
        st = []
        for p in P:
            q = p["part"]
            s = slice(p["at"], p["at"] + len(q["V"]))
            g, t = geo_streams((np.zeros((0, 3)),) * 5, (q["V"], q["F"], c[s], e[s]), vl[s] / vs)
            t.insert(5, enc(q["J"].astype("u1")))
            g.update(name=q["name"], M=[round(float(x), 5) for x in q["M"].T.ravel()], J=1)
            if q["rig"]:
                r = q["rig"]
                g["rig"] = dict(sit=bool(r["sit"]), tail=bool(r.get("tail")), **{k: [round(float(x), 4) for x in r[k]] for k in ("waist", "neck", "skull")})
                g["rig"]["j"] = {k: [round(float(x), 4) for x in a] for k, a in r["j"].items()}
            meta.append(g)
            st += t
        return meta, st

    return rest, vl[keep], out


def select(*o):
    for x in bpy.data.objects:
        x.select_set(False)
    for x in o:
        x.select_set(True)
    bpy.context.view_layer.objects.active = o[0]


def px(im):
    a = np.empty(im.size[0] * im.size[1] * 4, "f4")
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)


def newimg(n, w, hh):
    im = bpy.data.images.new(n, w, hh, float_buffer=True, alpha=False)
    im.colorspace_settings.name = "Non-Color"
    return im


def lightobj(l):
    d = bpy.data.lights.new("l", l["kind"])
    d.energy = l["w"]
    o = bpy.data.objects.new("l", d)
    o.location = l["p"]
    bpy.context.scene.collection.objects.link(o)
    if l["kind"] == "AREA":
        d.shape = "RECTANGLE"
        d.size, d.size_y = l["size"]
    else:
        d.shadow_soft_size = l["r"]
    if l["kind"] == "SPOT":
        d.spot_size = math.radians(150)
        d.spot_blend = 0.9
    return o


def tubeobjs(T):
    from kit import Kit

    if not T:
        return []
    k = Kit()
    [k.tube(t["a"], t["b"], t["r"], "enamel", 6) for t in T]
    v, f, _, _ = organic(k)
    em = bpy.data.materials.get("em") or bpy.data.materials.new("em")
    em.use_nodes = True
    b = em.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Strength"].default_value = 26
    b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    o, _ = me("tubes", v, f, mats=[em])
    return [o]


def proxy(boxes):
    for x0, x1, y0, y1, z0, z1 in boxes:
        bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), scale=(x1 - x0, y1 - y0, z1 - z0))
        bpy.context.object.data.materials.append(material("wallWhite", None))


def log(*a):
    print(f"[{time.time()-T0:5.0f}s]", *a, flush=True)

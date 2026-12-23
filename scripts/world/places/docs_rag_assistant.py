"""docs-rag-assistant: a photocopy and binding shop. The wall at the back is the index: one binder per chunk, three files, three shelves.
A = the shop's bulbs, B = the green lamp over the copy stand, on its own battery, which lights what gets cited."""

import math
from PIL import Image, ImageDraw
import antre, houses as H, lib, sdf, signs
from kit import R
from paths import WORK

lib.MAT.update(
    dcYellow=("#e0a92c", "#c48d20", 1.6, 0.45, 0.4, 0.5, 0.12),
    dcCream=("#efe2bb", "#dccb9c", 1.6, 0.1, 0.1, 0.25, 0.1),
    dcBrown=("#4a2612", "#371b0c", 4, 0.1, 0.1, 0.3, 0.3),
    dcWood=("#8a5529", "#6b3f1c", 5, 0, 0, 0.3, 0.3),
    dcRed=("#83170f", "#64110b", 5, 0, 0.1, 0, 0.35),
    dcGrey=("#cfccc0", "#b3b0a4", 5, 0, 0, 0, 0.35),
    dcDark=("#3a3d42", "#2b2e33", 5, 0, 0, 0, 0.4),
    dcGreen=("#1f6b45", "#174f34", 5, 0, 0, 0, 0.6),
)
FL = 0.2


def pictures():
    S = lambda im, n: im.save(f"{WORK}/tex/{n}.png")
    r = signs.rnd
    # spines and more spines
    im, d = signs.new(900, 1100, (46, 26, 14))
    for row in range(6):
        y1 = 172 + row * 184
        x = 6
        while x < 890:
            w = r.randint(20, 44)
            c = r.choice([(150, 60, 38), (196, 158, 70), (72, 96, 84), (206, 194, 160), (88, 74, 112), (60, 92, 122), (120, 48, 44)])
            h = r.randint(138, 158)
            d.rectangle((x, y1 - h, x + w - 2, y1), fill=c)
            d.rectangle((x + 4, y1 - h + 24, x + w - 7, y1 - h + 74), fill=(236, 230, 208))
            d.line((x + 7, y1 - h + 38, x + w - 10, y1 - h + 38), fill=(90, 80, 70), width=3)
            d.ellipse((x + w / 2 - 6, y1 - 34, x + w / 2 + 4, y1 - 24), fill=(30, 22, 18))
            x += w
        d.rectangle((0, y1, 900, y1 + 12), fill=(150, 96, 48))
    S(im, "dc-spines")
    # the glass counter: pens, notebooks, folders
    im, d = signs.new(1400, 330, (240, 226, 184))
    for row in range(2):
        y1 = 150 + row * 160
        x = 10
        while x < 1380:
            k = r.random()
            c = r.choice([(200, 60, 44), (40, 110, 170), (238, 180, 40), (52, 140, 90), (120, 70, 140), (240, 240, 232)])
            if k < 0.35:  # a stack of notebooks
                w = r.randint(70, 110)
                for q in range(r.randint(4, 7)):
                    d.rectangle((x, y1 - 14 - q * 15, x + w, y1 - 2 - q * 15), fill=r.choice([(200, 60, 44), (40, 110, 170), (52, 140, 90), (238, 180, 40)]))
            elif k < 0.7:  # a cup of pens
                w = 56
                for q in range(7):
                    d.line((x + 10 + q * 6, y1 - 40, x + 2 + q * 9, y1 - 110 - r.randint(0, 14)), fill=r.choice([(200, 40, 40), (30, 60, 150), (30, 30, 30), (40, 130, 70)]), width=6)
                d.rectangle((x + 4, y1 - 62, x + w - 2, y1), fill=c)
            else:
                w = r.randint(60, 90)
                d.rectangle((x, y1 - r.randint(90, 116), x + w, y1), fill=c)
                d.rectangle((x + 8, y1 - 76, x + w - 8, y1 - 50), fill=(250, 248, 240))
            x += w + r.randint(8, 18)
        d.rectangle((0, y1, 1400, y1 + 9), fill=(150, 160, 156))
    S(im, "dc-glass")
    im, d = signs.new(760, 120, (131, 23, 15))
    signs.txt(d, 760, "FOTOKOPI · JILID · LAMINATING", 60, 58, (255, 226, 130))
    S(im, "dc-strip")
    im, d = signs.new(900, 200, (236, 188, 55))
    for i in range(0, 900, 100):
        d.rectangle((i, 0, i + 50, 200), fill=(120, 26, 16))
    S(im.filter(signs.ImageFilter.GaussianBlur(0.7)), "dc-stripe")


def build(K):
    pictures()
    U0, U1, BK, TOP = 0.40, 5.85, -1.75, 3.35
    g = K.lbox
    # shell
    K.quad((U0, 0.10, FL), (U1, 0.10, FL), (U1, BK, FL), (U0, BK, FL), "tileF", dens=0.6)
    g(U0 - 0.2, U1 + 0.2, 0.0, 0.42, 0.1, FL, "conc", "bu")
    K.quad((U0, BK, FL), (U1, BK, FL), (U1, BK, TOP), (U0, BK, TOP), "dcBrown", dens=0.9)
    K.quad((U0, -0.02, FL), (U0, BK, FL), (U0, BK, TOP), (U0, -0.02, TOP), "img:dc-spines", dens=0.9)
    K.quad((U1, BK, FL), (U1, -0.02, FL), (U1, -0.02, TOP), (U1, BK, TOP), "img:dc-spines", dens=1.2)
    K.quad((U0, BK, TOP), (U1, BK, TOP), (U1, 0, TOP), (U0, 0, TOP), "dcCream", dens=0.6)
    for a, b in ((0.02, U0), (U1, 6.22)):
        g(a, b, -0.3, 0.06, 0, 5.05, "dcYellow", "bu", dens=0.9)
    g(U0, U1, -0.25, 0.0, TOP, 5.05, "dcYellow", "b", dens=0.6)
    g(-0.02, 6.26, -4.6, 0.12, 5.05, 5.22, "conc", "b", dens=0.4)
    g(0.02, 0.10, -4.5, -0.3, 0, 5.05, "dcYellow", "bfu", dens=0.35)
    g(6.14, 6.22, -4.5, -0.3, 0, 5.05, "dcYellow", "bfu", dens=0.35)
    # the water tank on the roof, a lamp-lit mast of a shop
    K.toren(4.9, -1.3, 5.2, "orange", 0.5)
    H.dish(K, 1.1, -0.9, 5.2, 0.4)
    # three shelves of the index. The binders on them move, so the view draws them
    K.META["rows"] = []
    a, b = 0.72, 5.02
    for r_, (z, n) in enumerate(((2.70, 7), (2.12, 10), (1.54, 11))):
        g(a - 0.05, b + 0.05, BK, BK + 0.40, z - 0.045, z, "dcWood", "b")
        K.META["rows"].append(dict(z=z, n=n, u=[a, b], d=BK + 0.40))
    for u in (a - 0.09, b + 0.05):
        g(u, u + 0.045, BK, BK + 0.41, 1.0, 3.30, "dcWood", "b")
    g(a - 0.05, b + 0.05, BK, BK + 0.40, 3.27, 3.31, "dcWood", "b")
    K.quad((U0, BK + 0.02, FL), (U1, BK + 0.02, FL), (U1, BK + 0.02, 1.50), (U0, BK + 0.02, 1.50), "img:dc-spines", dens=0.8)
    # boxes stacked beside the shelves
    for i in range(4):
        K.lbox(5.12, 5.62 - 0.03 * (i % 2), BK + 0.02, BK + 0.40, 1.52 + i * 0.27, 1.52 + i * 0.27 + 0.25, ["dcCream", "woodL", "dcCream", "dcRed"][i], "b", vc=True)
    # awning: stripes, sagging a little between its arms, with a scalloped edge
    n = 44
    top = lambda i: [(U0 - 0.35 + (U1 - U0 + 0.62) * i / n, dd, zz) for dd, zz in ((0.0, 3.32), (0.6, 3.10 - 0.02), (1.16, 2.90))]
    for q in range(11):
        m = "dcRed" if q % 2 else "dcYellow"
        G = [top(i) for i in range(q * 4, q * 4 + 5)]
        K.patch(G[::-1], m, dens=0.7, smooth=True)
        K.patch([[(p[0], p[1], p[2] - 0.012) for p in r] for r in G], m, dens=0.7, smooth=True)
        F = []
        for i in range(5):
            u = G[i][2][0]
            e = 0.17 + 0.07 * math.sin(math.pi * i / 4)
            F.append([(u, 1.17, 2.90 - e), (u, 1.165, 2.90)])
        K.patch(F, m, vc=True, sway=0.10)
        K.patch(F[::-1], m, vc=True, sway=0.10)
    for u in (U0 + 0.05, U1 - 0.05):
        K.tube((u, 0.05, 2.45), (u, 1.14, 2.88), 0.018, "iron", 5)
    # the board on top: painted at runtime
    s0, s1, z0, z1 = 0.28, 5.55, 2.98, 4.86
    g(s0 - 0.05, s1 + 0.05, 1.22, 1.30, z0 - 0.05, z1 + 0.05, "dcBrown", "b")
    K.META["sign"] = [K.pt(u, 1.312, z) for u, z in ((s1, z0), (s0, z0), (s0, z1), (s1, z1))]
    for u in (1.2, 3.0, 4.8):
        K.tube((u, 0.1, z1 - 0.1), (u, 1.22, z1 - 0.1), 0.025, "iron", 5)
        K.tube((u, 1.28, z1), (u, 1.72, z1 + 0.22), 0.014, "iron", 5)
        K.lathe((u, 1.74, z1 + 0.08), [(0.13, 0), (0.05, 0.10), (0.02, 0.14)], "dcRed", 12)
        K.lathe((u, 1.74, z1 + 0.06), [(0, -0.03), (0.05, 0), (0.05, 0.05)], "bulb", 8, em=4, es=7)
    K.light("A", (2.9, 1.9, 2.2), 45, r=0.5)
    # the counter: glass front, wooden top
    c0, c1 = 0.62, 4.42
    g(c0, c1, -0.42, 0.10, FL, 1.0, "dcWood", "ufb", dens=0.6)
    K.quad((c0, 0.10, FL + 0.14), (c1, 0.10, FL + 0.14), (c1, 0.10, 0.93), (c0, 0.10, 0.93), "img:dc-glass", dens=1.5, em=4, es=0.35)
    g(c0, c1, 0.06, 0.115, FL, FL + 0.14, "dcRed", "bu", dens=0.6)
    for u in (c0, 2.50, c1 - 0.04):
        g(u, u + 0.04, 0.09, 0.125, FL + 0.14, 0.94, "steel", "b", vc=True)
    g(c0 - 0.06, c1 + 0.06, -0.48, 0.17, 0.96, 1.02, "dcWood", "")
    # the copy stand under the lamp
    c, s = math.cos(0.34), math.sin(0.34)
    su, sw, sh = 3.05, 1.62, 0.80
    T = lambda x, y, o=0.0: (su + x, -0.02 - y * s + o * c, 1.06 + y * c + o * s)
    K.META["stand"] = [K.pt(*T(x, y, 0.006)) for x, y in ((sw / 2, 0), (-sw / 2, 0), (-sw / 2, sh), (sw / 2, sh))]
    K.META["slots"] = [[round(v, 3) for v in T(x, sh / 2, 0.02)] for x in (0.40, -0.40)]
    K.META["tilt"] = 0.34
    e = 0.05
    K.quad(T(-sw / 2 - e, -e), T(sw / 2 + e, -e), T(sw / 2 + e, sh + e), T(-sw / 2 - e, sh + e), "dcBrown", vc=True)
    for x0, x1, y0, y1 in ((-sw / 2 - e, sw / 2 + e, -e, 0.0), (-sw / 2 - e, sw / 2 + e, sh, sh + e)):
        K.quad(T(x0, y0, 0.02), T(x1, y0, 0.02), T(x1, y1, 0.02), T(x0, y1, 0.02), "dcWood", vc=True)
    for x in (-0.6, 0.6):
        K.tube((su + x, -0.40, 1.02), T(x, sh * 0.8, -0.02), 0.018, "dcWood", 5)
    # its lamp: a long green shade on a brass arm
    lz = 2.13
    K.tube((su, -0.32, 1.02), (su, -0.42, lz + 0.05), 0.020, "brass", 8)
    K.tube((su, -0.42, lz + 0.05), (su, 0.12, lz + 0.10), 0.016, "brass", 6)
    G = []
    for i in range(9):
        t = i / 8 * math.pi
        G.append([(su + x, 0.12 - 0.15 * math.cos(t), lz - 0.02 + 0.12 * math.sin(t)) for x in (-0.62, -0.6, 0.6, 0.62)])
    K.patch(G, "dcGreen", vc=True, smooth=True, gloss=0.7)
    K.patch([[(p[0], p[1], p[2] - 0.008) for p in r] for r in G[::-1]], "enamel", vc=True, smooth=True)
    K.META["lamp"] = [round(v, 3) for v in (su, 0.12, lz + 0.005)]
    # behind the edge of the counter top, so the goods under it stay dark when only this lamp burns
    K.light("B", (su, 0.04, lz - 0.05), 60, kind="AREA", size=(0.10, 1.1))
    # where the answer is typed: a clipboard on its own rest
    au, aw, ah = 1.36, 1.10, 0.86
    A = lambda x, y, o=0.0: (au + x, -0.02 - y * s + o * c, 1.06 + y * c + o * s)
    K.META["answer"] = [K.pt(*A(x, y, 0.006)) for x, y in ((aw / 2, 0), (-aw / 2, 0), (-aw / 2, ah), (aw / 2, ah))]
    K.quad(A(-aw / 2 - 0.05, -0.04), A(aw / 2 + 0.05, -0.04), A(aw / 2 + 0.05, ah + 0.07), A(-aw / 2 - 0.05, ah + 0.07), "dcRed", vc=True)
    K.quad(A(-0.16, ah - 0.03, 0.02), A(0.16, ah - 0.03, 0.02), A(0.14, ah + 0.05, 0.03), A(-0.14, ah + 0.05, 0.03), "brass", vc=True)
    # the copier, lid up, at the end of the counter
    q0, q1 = 4.62, 5.68
    g(q0, q1, -0.75, 0.0, FL, 0.92, "dcGrey", "u")
    g(q0 + 0.06, q1 - 0.30, 0.0, 0.02, FL + 0.10, 0.40, "dcDark", "b", vc=True)
    g(q0 + 0.06, q1 - 0.30, 0.0, 0.02, 0.46, 0.68, "dcDark", "b", vc=True)
    g(q0 - 0.03, q1 + 0.03, -0.78, 0.03, 0.92, 1.0, "dcDark", "")
    K.quad((q0 + 0.10, -0.04, 1.004), (q1 - 0.28, -0.04, 1.004), (q1 - 0.28, -0.62, 1.004), (q0 + 0.10, -0.62, 1.004), "glass", vc=True)
    K.META["glass"] = [q0 + 0.10, q1 - 0.28, -0.62, -0.04, 1.02]
    L = lambda x, y, o=0: (x, -0.66 - y * 0.42 + o, 1.03 + y * 0.9)
    K.quad(L(q0 + 0.05, 0), L(q1 - 0.22, 0), L(q1 - 0.22, 0.62), L(q0 + 0.05, 0.62), "dcCream", vc=True)
    K.quad(L(q1 - 0.22, 0, -0.04), L(q0 + 0.05, 0, -0.04), L(q0 + 0.05, 0.62, -0.04), L(q1 - 0.22, 0.62, -0.04), "dcGrey", vc=True)
    for i in range(6):
        g(q1 - 0.20 + (i % 3) * 0.06, q1 - 0.165 + (i % 3) * 0.06, -0.20 - (i // 3) * 0.07, -0.155 - (i // 3) * 0.07, 1.0, 1.012, ["g5", "dcGrey", "g1"][i % 3], "u", vc=True)
    # a bin for what isn't good enough
    bu, bd = 4.86, 0.66
    K.lathe((bu, bd, 0.1), [(0.17, 0), (0.22, 0.42), (0.235, 0.43), (0.21, 0.41), (0.16, 0.03), (0, 0.03)], "dcDark", 16)
    K.META["bin"] = [bu, bd, 0.42]
    for i, (x, y) in enumerate(((-0.05, 0.03), (0.07, -0.05), (0.0, 0.09))):
        K.lathe((bu + x, bd + y, 0.33 + 0.03 * i), [(0, 0), (0.06, 0.02), (0.07, 0.07), (0.04, 0.11), (0, 0.12)], "g4", 6)
    # bulbs over the counter
    for u in (1.25, 4.85):
        K.tube((u, -0.75, TOP), (u, -0.75, 2.62 + 0.3), 0.008, "black", 4)
        K.lathe((u, -0.75, 2.80), [(0.17, 0), (0.08, 0.07), (0.03, 0.13)], "dcCream", 14)
        K.lathe((u, -0.75, 2.79), [(0, -0.07), (0.045, -0.05), (0.05, 0), (0.02, 0.05)], "bulb", 8, em=4, es=9)
    for u in (1.25, 2.95, 4.85):
        K.light("A", (u, -0.70, 2.72), 34, r=0.16)
    # the man who runs it, and a customer in from the rain
    K.mesh(antre.clerk("short", "#7a2a1c", arms="low"), (4.28, -0.72, FL), 0.1, 1.0, name="mas")
    K.mesh(antre.someone("hijab", "#d9d2bf", "#3a4560", "#7c3f63"), (0.46, 0.78, 0.1), -2.55, 0.97, name="asker")
    K.META["asker"] = [round(v, 3) for v in (0.46 - math.sin(-2.55) * 0.36, 0.78 + math.cos(-2.55) * 0.36, 1.24)]
    # out front: a rack of rolled paper, pots, the corner by the pole
    K.lathe((6.02, 0.42, 0.1), [(0.15, 0), (0.17, 0.42), (0.18, 0.43)], "dcRed", 14)
    for i in range(9):
        t = i * 0.7
        K.tube((6.02 + 0.07 * math.cos(t), 0.42 + 0.07 * math.sin(t), 0.14), (6.02 + 0.13 * math.cos(t), 0.42 + 0.13 * math.sin(t), 0.82 + 0.05 * (i % 4)), 0.026, ["g4", "dcCream", "g3"][i % 3], 7, caps=True)
    K.pot(6.75, 0.45, 0.2, 0.34, 1)
    H.yard(K, 6.25, 8.4, "banana")
    H.laundry(K, 6.35, 8.3, -0.5, 2.1)

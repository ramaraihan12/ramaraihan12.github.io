"""python build/peek.py <chunk> x0,x1,y0,y1,z0,z1 : mean baked light and colour of the organic vertices in a box"""

import gzip, json, struct, sys, numpy as np
from paths import OUT

b = gzip.decompress(open(f"{OUT}/{sys.argv[1]}.geo", "rb").read())
n = struct.unpack("<I", b[:4])[0]
m = json.loads(b[4 : 4 + n])
o = 4 + n


def rd(cnt, w, by):
    global o
    R = []
    for _ in range(w):
        a = np.frombuffer(b, "u1", cnt, o).astype("i8")
        o += cnt
        if by == 2:
            a = a | (np.frombuffer(b, "u1", cnt, o).astype("i8") << 8)
            o += cnt
        d = (a >> 1) ^ -(a & 1)
        R.append(np.cumsum(d) & ((1 << (8 * by)) - 1))
    return np.stack(R, 1)


if "a" in m:
    v, i = m["a"]
    rd(v, 3, 2)
    rd(v, 2, 1)
    rd(v, 4, 1)
    rd(v, 2, 2)
    o += 3 * i
v, i = m["v"]
P = rd(v, 3, 2) / 65535 * (np.array(m["hi"]) - m["lo"]) + m["lo"]
N = rd(v, 2, 1)
E = rd(v, 4, 1)
C = (rd(v, 3, 1) / 255) ** 2
L = (rd(v, 4, 1) / 255) ** 2 * np.array(m["vs"])
B = [float(x) for x in sys.argv[2].split(",")]
k = np.all([(P[:, j] >= B[2 * j]) & (P[:, j] <= B[2 * j + 1]) for j in range(3)], 0)
print(
    k.sum(),
    "light sky/grid/A/B",
    L[k].mean(0).round(3),
    "p95",
    np.percentile(L[k], 95, 0).round(3),
    "col",
    C[k].mean(0).round(3),
    "gloss",
    E[k][:, 2].mean(),
)

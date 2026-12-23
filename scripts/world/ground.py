"""tileable asphalt: r grain, g puddles, b patches."""

import numpy as np, os
from PIL import Image
from paths import OUT

rng = np.random.default_rng(3)


def fbm(n, o0, o1, p):
    f = np.fft.fftfreq(n) * n
    k = np.hypot(*np.meshgrid(f, f))
    w = np.where((k >= 2**o0) & (k <= 2**o1), k.clip(1) ** (-1.0 - p), 0)
    r = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * w).real
    return (r - r.mean()) / r.std()


to = lambda a, k=2.2: np.clip(a / k * 0.5 + 0.5, 0, 1)
n = 512
im = Image.fromarray((np.stack([to(fbm(n, 6, 8, -0.6), 2.6), to(fbm(n, 1, 5, 0.7)), to(fbm(n, 3, 8, 0.1))], -1) * 255).astype("u1"))
im.save(OUT + "/ground.webp", quality=56, method=6)
# for phones
im.resize((384, 384), Image.LANCZOS).save(OUT + "/ground-s.webp", quality=56, method=6)

"""Where things go: finished files into public/world, everything half-way into the temp folder."""

import os, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("WORLD_OUT") or os.path.abspath(os.path.join(HERE, "..", "..", "public", "world"))
WORK = os.environ.get("WORLD_WORK") or os.path.join(tempfile.gettempdir(), "world-bake")
for d in (OUT, WORK, os.path.join(WORK, "tex")):
    os.makedirs(d, exist_ok=True)

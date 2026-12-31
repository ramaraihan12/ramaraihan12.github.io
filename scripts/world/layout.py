"""Where every place stands. Mirrors src/world/layout.ts: change both."""

import math

STOPS = [
    "warung-pos",
    "antre",
    "shop-support-bot",
    "docs-rag-assistant",
    "webhook-inbox",
    "llm-gateway",
    "evalgate",
    "invoice-flow",
    "pg-backup",
    "text-to-sql-chat",
    "tiny-triage",
    "issue-triage-action",
    "research-agent",
    "local-ai-coding-setup",
    "pandas-drills",
    "project-clipper",
    "ralaex",
    "chaBubbleTwitch",
    "paid-downloads",
]
W = 8.4
Y0 = 3.4


RONDA = 18  # the watch post begins level with the last plot on the left, where paid-downloads stands, and is at the head of the street


def plot(i):
    return (-1 if i % 2 == 0 else 1, Y0 + W * (i // 2) + (W * 0.5 if i % 2 else 0))  # side, first metre of the plot


END = Y0 + W * 9.5  # 83.2, where the ronda post stands


def poles():
    """alternating sides, one per plot and a half; the third number is 1 when it carries a street lamp"""
    out = [(3.62, -8.2, 0), (-3.62, 3.0, 1)]
    y = 12.0
    s = -1
    while y < END + 4:
        out.append((s * 3.62, round(y, 2), 1 if len(out) % 2 else 0))
        s = -s
        y += 10.3
    out[5] = (3.62, 41.25, out[5][2])  # between two shops, clear of the fruit stall's front
    out[-1] = (5.5, 85.8, out[-1][2])  # the last one stands aside, so nothing cuts the hill in two
    return out


def ground(x, y):
    """valley to the left, a hill beyond it, a lower shoulder ahead so Merbabu stays in sight"""
    l = max(0, -x - 6)
    az = math.degrees(math.atan2(x, y + 10))
    left = -min(6.5, l * 0.26) + max(0, l - 34) * (0.105 + 0.13 * min(1, max(0, (-az - 40) / 22)))
    r = max(0, x - 6)
    right = max(0, r - 12) * 0.20
    a = max(0, y - 100)
    ahead = a * 0.055 + max(0, a - 90) * 0.05
    # the hill behind the watch post: it closes the street from the gate on, and it is where the answers light up
    hill = 36 * math.exp(-(((x - 20) / (52 if x < 20 else 80)) ** 2) - ((y - 236) / (72 if y < 236 else 130)) ** 2) * min(1, max(0, (y - 100) / 36))
    return left + right + ahead + hill + math.sin(x * 0.05 + 1) * math.cos(y * 0.043) * 1.6 * min(1, (l + r + a) / 30) if l + r + a > 0 else -0.03

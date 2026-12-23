"""Where every place stands. Mirrors src/world/layout.ts: change both."""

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
]
W = 8.4
Y0 = 3.4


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
    return out

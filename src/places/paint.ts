import type { PlaceId } from "./types";

/*
  What the street looks like on paper: the order of the places, the paint on each, and which side
  of the picture the page's wall stands on. No imports with weight, so the page, the scene and any
  script can read it.
*/

export type Paint = { ground: string; ink: string; accent: string };

/** Walking order, gate first. A place's index is its position for World.setPath. */
export const stops = [
  "gate",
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
  "ronda",
] as const satisfies readonly PlaceId[];

/** Ink and accent are both at least 4.5:1 on the ground, so ground reads on either of them too. */
export const paint: Record<PlaceId, Paint> = {
  gate: { ground: "#0f4a45", ink: "#f6efd6", accent: "#ffc53a" },
  "warung-pos": { ground: "#0c5a37", ink: "#fff4d2", accent: "#ffd630" },
  antre: { ground: "#dfeae4", ink: "#0a3b3a", accent: "#b3161f" },
  "shop-support-bot": { ground: "#54261a", ink: "#ffe8c6", accent: "#ff9f3f" },
  "docs-rag-assistant": { ground: "#ecbc37", ink: "#2b1706", accent: "#83170f" },
  "webhook-inbox": { ground: "#b71d17", ink: "#fff5e4", accent: "#ffe27d" },
  "llm-gateway": { ground: "#1b3f94", ink: "#f2f6ff", accent: "#ffcd3c" },
  evalgate: { ground: "#cfccbf", ink: "#1f1e1a", accent: "#93201a" },
  "invoice-flow": { ground: "#0a5d63", ink: "#f3fbf6", accent: "#ffd23e" },
  "pg-backup": { ground: "#a8c93c", ink: "#142409", accent: "#0b4a2e" },
  "text-to-sql-chat": { ground: "#f2a09c", ink: "#3a0c19", accent: "#7a0f2c" },
  "tiny-triage": { ground: "#8fd2c0", ink: "#0a2f2d", accent: "#8a1c12" },
  "issue-triage-action": { ground: "#ee8332", ink: "#260d02", accent: "#5c1204" },
  "research-agent": { ground: "#472a5e", ink: "#fbe9d0", accent: "#ffb648" },
  "local-ai-coding-setup": { ground: "#24343c", ink: "#e9f0e9", accent: "#ff9d57" },
  "pandas-drills": { ground: "#7d161c", ink: "#fffaf0", accent: "#ffd546" },
  "project-clipper": { ground: "#8dc1e8", ink: "#0c2338", accent: "#80110d" },
  ralaex: { ground: "#f7bb9d", ink: "#3b1710", accent: "#81230f" },
  chaBubbleTwitch: { ground: "#80481c", ink: "#fff5e0", accent: "#ffd97a" },
  ronda: { ground: "#14382c", ink: "#f7f0d8", accent: "#ffcb45" },
};

/**
 * Which side of the street each house stands on, as you walk up from the gate. The directory draws
 * the street from this, and the page's wall goes on the other side of the picture (see wallSide).
 * The scene may change any of these; the page follows.
 */
export const house: Record<PlaceId, "left" | "right"> = {
  gate: "left",
  "warung-pos": "left",
  antre: "right",
  "shop-support-bot": "left",
  "docs-rag-assistant": "right",
  "webhook-inbox": "left",
  "llm-gateway": "right",
  evalgate: "left",
  "invoice-flow": "right",
  "pg-backup": "left",
  "text-to-sql-chat": "right",
  "tiny-triage": "left",
  "issue-triage-action": "right",
  "research-agent": "left",
  "local-ai-coding-setup": "right",
  "pandas-drills": "left",
  "project-clipper": "right",
  ralaex: "left",
  chaBubbleTwitch: "right",
  ronda: "right",
};

/**
 * The edge of the screen the page's painted wall stands on, on wide screens: across from the house,
 * which is framed in the rest. Phones put the wall under the picture and ignore this.
 */
export const wallSide = (place: PlaceId) => (house[place] === "left" ? "right" : "left");

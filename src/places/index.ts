import type { PlaceId, Sim } from "./types";

/*
  Every place's sim, each in a chunk of its own. The page makes one instance per place, keeps it for
  the visit, moves its clock and hands the same instance to the scene (src/lib/live.ts).
*/
export const sims: Record<PlaceId, () => Promise<Sim>> = {
  // Stands in until ./warung-pos/sim is here.
  "warung-pos": () => import("./stub").then((m) => m.createStub(["ring up sale", "local outbox", "batch sync", "insert once"])),
  antre: () => import("./antre/sim").then((m) => m.create()),
  "shop-support-bot": () => import("./shop-support-bot/sim").then((m) => m.create()),
  "docs-rag-assistant": () => import("./docs-rag-assistant/sim").then((m) => m.create()),
  "webhook-inbox": () => import("./webhook-inbox/sim").then((m) => m.create()),
  "llm-gateway": () => import("./llm-gateway/sim").then((m) => m.create()),
  evalgate: () => import("./evalgate/sim").then((m) => m.create()),
  "invoice-flow": () => import("./invoice-flow/sim").then((m) => m.create()),
  "pg-backup": () => import("./pg-backup/sim").then((m) => m.create()),
  "text-to-sql-chat": () => import("./text-to-sql-chat/sim").then((m) => m.create()),
  "tiny-triage": () => import("./tiny-triage/sim").then((m) => m.create()),
  "issue-triage-action": () => import("./issue-triage-action/sim").then((m) => m.create()),
  "research-agent": () => import("./research-agent/sim").then((m) => m.create()),
  "local-ai-coding-setup": () => import("./local-ai-coding-setup/sim").then((m) => m.create()),
  "pandas-drills": () => import("./pandas-drills/sim").then((m) => m.create()),
  "project-clipper": () => import("./project-clipper/sim").then((m) => m.create()),
  ralaex: () => import("./ralaex/sim").then((m) => m.create()),
  chaBubbleTwitch: () => import("./chaBubbleTwitch/sim").then((m) => m.create()),
};

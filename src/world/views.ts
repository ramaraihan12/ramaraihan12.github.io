import type { PlaceId } from "@/places/types";
import type { ViewModule } from "./view";
/** The scene of every place on the street. */
export const views: Record<PlaceId, () => Promise<ViewModule>> = {
  ronda: () => import("@/places/ronda/view").then((m) => m.view),
  "warung-pos": () => import("@/places/warung-pos/view").then((m) => m.view),
  antre: () => import("@/places/antre/view").then((m) => m.view),
  "pg-backup": () => import("@/places/pg-backup/view").then((m) => m.view),
  "issue-triage-action": () => import("@/places/issue-triage-action/view").then((m) => m.view),
  "local-ai-coding-setup": () => import("@/places/local-ai-coding-setup/view").then((m) => m.view),
  ralaex: () => import("@/places/ralaex/view").then((m) => m.view),
  "shop-support-bot": () => import("@/places/shop-support-bot/view").then((m) => m.view),
  "text-to-sql-chat": () => import("@/places/text-to-sql-chat/view").then((m) => m.view),
  "research-agent": () => import("@/places/research-agent/view").then((m) => m.view),
  "webhook-inbox": () => import("@/places/webhook-inbox/view").then((m) => m.view),
  "llm-gateway": () => import("@/places/llm-gateway/view").then((m) => m.view),
  "invoice-flow": () => import("@/places/invoice-flow/view").then((m) => m.view),
  "tiny-triage": () => import("@/places/tiny-triage/view").then((m) => m.view),
  "project-clipper": () => import("@/places/project-clipper/view").then((m) => m.view),
  chaBubbleTwitch: () => import("@/places/chaBubbleTwitch/view").then((m) => m.view),
  "paid-downloads": () => import("@/places/paid-downloads/view").then((m) => m.view),
  "docs-rag-assistant": () => import("@/places/docs-rag-assistant/view").then((m) => m.view),
  evalgate: () => import("@/places/evalgate/view").then((m) => m.view),
  "pandas-drills": () => import("@/places/pandas-drills/view").then((m) => m.view),
};

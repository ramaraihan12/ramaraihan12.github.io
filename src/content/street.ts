/*
  The projects in street order, with the words painted on each wall that projects.ts doesn't have:
  how the name breaks into lines, and one plain line under it.
*/
import { stops } from "@/places/paint";
import { aiProjects, otherProjects, webProjects, type ProjectImage } from "./projects";

export type Stop = {
  name: string;
  /** The name as it's painted on a wide wall, one entry per line. Joined, it's the name. */
  sign: string[];
  line: string;
  summary: string;
  flow?: string[];
  stack: string[];
  href?: string;
  image?: ProjectImage;
  demo?: string;
  demoLabel?: string;
  demoNote?: string;
};

const signs: Record<string, [sign: string, line: string]> = {
  "warung-pos": ["warung- pos", "A till that keeps selling when the internet drops"],
  antre: ["antre", "Queue and booking for small clinics and barbershops"],
  "shop-support-bot": ["shop- support-bot", "A support chatbot for a small coffee bean shop"],
  "docs-rag-assistant": ["docs-rag- assistant", "Answers from your own files, with the page cited"],
  "webhook-inbox": ["webhook- inbox", "Catches payment callbacks while your app is down"],
  "llm-gateway": ["llm- gateway", "One endpoint in front of four AI providers"],
  evalgate: ["evalgate", "Fails a pull request that makes an LLM app worse"],
  "invoice-flow": ["invoice- flow", "Reads supplier invoices, then checks the math"],
  "pg-backup": ["pg-backup", "Postgres backups, with a restore drill"],
  "text-to-sql-chat": ["text-to- sql-chat", "Ask a sales database a question, get the SQL too"],
  "tiny-triage": ["tiny-triage", "A 14 MB issue classifier that runs in the browser"],
  "issue-triage-action": ["issue- triage-action", "Labels new GitHub issues and flags likely duplicates"],
  "research-agent": ["research- agent", "Plans the research, then waits for your approval"],
  "local-ai-coding-setup": ["local-ai- coding-setup", "A coding agent on my own laptop, with no API bill"],
  "pandas-drills": ["pandas- drills", "15 pandas exercises that grade themselves"],
  "project-clipper": ["project- clipper", "Turns a long video into vertical clips"],
  ralaex: ["ralaex", "The finance app my wife and I log our spending in"],
  chaBubbleTwitch: ["chaBubble Twitch", "Twitch chat as wooden speech bubbles"],
};

const all = [...aiProjects, ...webProjects, ...otherProjects];

export const projectStops: Stop[] = stops.slice(1, -1).map((name) => {
  const project = all.find((p) => p.name === name);
  const words = signs[name];
  if (!project || !words) throw new Error(`No project or sign for ${name}`);
  return { ...project, sign: words[0].split(" "), line: words[1] };
});

if (projectStops.length !== all.length) throw new Error("A project is missing from the street");

const byName = new Map(projectStops.map((s) => [s.name, s]));
export const lineOf = (name: string) => byName.get(name)?.line ?? "";

/** The three groups on the painted list by the gate. */
export const groups = { ai: aiProjects, web: webProjects, other: otherProjects };

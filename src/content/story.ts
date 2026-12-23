import { aiProjects, otherProjects, webProjects } from "./projects";
import { site } from "./site";

/**
 * Notes about a project with public code link to its repo from the answer's source list.
 * Derived from the project lists, so a newly retrieved project note links without a change here.
 */
export const sourceLinks: Record<string, string> = Object.fromEntries(
  [...aiProjects, ...webProjects, ...otherProjects].flatMap((p) =>
    p.href?.startsWith(`${site.github}/`) ? [[p.name, p.href] as const] : [],
  ),
);

/**
 * Written by hand from the five retrieved notes, in the order they rank. [n] marks a citation
 * and must match a rank in retrieval.top.
 */
export const answer =
  "Rama Raihan is a full-stack developer from Salatiga, a small city in the hills of Central Java. He builds and runs web apps in Laravel and Next.js [1]. He also built the finance app he and his wife log their spending in [2]. Lately he's been building AI apps: RAG, agents, chatbots and workflow automation [3]. On his Indonesian projects, payments go through Midtrans [4]. He works on UTC+7 and is happy to join a remote team anywhere [5].";

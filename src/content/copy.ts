/**
 * The words on the page that aren't notes or project write-ups, grouped by where they're painted.
 * Change a line here and the page follows. Counts come from the content files, so "Ten AI apps
 * and tools" stays right when a project is added.
 */
import { aiProjects, otherProjects, webProjects } from "./projects";
import { site } from "./site";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** Small counts as words ("five"), bigger ones as digits ("1,024"). */
export function countWord(n: number, capitalize = false): string {
  const word = WORDS[n] ?? n.toLocaleString("en-US");
  return capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

const projects = aiProjects.length + webProjects.length + otherProjects.length;

/** Said at the gate and again in the contact section. */
const workStatus = "Open to full-time remote work, and to freelance or contract projects.";
const cvLink = "CV (PDF)";

export const layoutCopy = {
  skipLink: "Skip to the work",
} as const;

export const gateCopy = {
  /** site.role, broken into lines. */
  role: ["Full-stack developer", "building AI apps"],
  intro:
    "I'm a developer at an education centre in Salatiga, where I built a Next.js LMS and maintain a Laravel school system that together serve 1,000+ students.",
  status: workStatus,
  work: "See the work",
  cv: cvLink,
  email: "Email me",
} as const;

/** The bar along the bottom and the street directory it opens. */
export const barCopy = {
  label: "Main",
  open: "Street directory",
  openShort: "Directory",
  title: "Street directory",
  first: "Start here",
  lead: `All ${projects} projects, in the order you walk past them.`,
  close: "Close",
  gate: "Gate",
  gateLine: "Start of the street",
  ronda: "Pos ronda",
  rondaLine: "The night-watch post: about me, and contact",
  here: "You are here",
  cv: "CV",
  email: "Email",
  copied: "Copied",
  github: "GitHub",
  linkedin: "LinkedIn",
  sound: "Sound",
  power: "Main switch",
} as const;

export const emailLinkCopy = {
  copiedStatus: "Email address copied",
} as const;

/** The painted list on the first wall. */
export const workCopy = {
  firstTitle: "Start here",
  title: `${countWord(aiProjects.length, true)} AI apps and tools I built`,
  lead: "Most are live. They run on free tiers, so the first load can take a few seconds and there are daily limits.",
  webTitle: "Web apps, and the plumbing under them",
  webLead: "No model in these. Each one is built for a bad day, like the internet dropping at the till or a payment callback landing mid-deploy.",
  otherTitle: "Other things I've built",
  noScript: "The simulation on each wall needs JavaScript.",
  walk: "Every project with public code has a place on this street. Stop at one and watch it work. Most have a bad day you can cause.",
  jobTitle: "At my job",
  job: [
    "I built an LMS for student clubs with Next.js and MongoDB. It handles enrolment, attendance, reviews and PDF certificates.",
    "I also took over a Laravel school system, audited it, fixed security issues and added an exam module. Together they serve 1,000+ students.",
    "As the one in-house developer, I work much like a forward deployed engineer. I talk with tutors and staff, work out what they need, build it and show them how to use it.",
  ],
  private: "That code is in private repos, so it has no place on this street.",
} as const;

/** Merged work in other people's repos. The links follow the sentence. */
export const upstreamCopy = {
  text: "I also have two fixes merged in Hugging Face's tokenizers.js.",
  links: [
    { label: "PR #56", href: "https://github.com/huggingface/tokenizers.js/pull/56" },
    { label: "PR #70", href: "https://github.com/huggingface/tokenizers.js/pull/70" },
  ],
} as const;

/** The same few words on every project's wall. */
export const stopCopy = {
  sim: "A small simulation",
  /** Under the buttons. */
  simNote: "This is a small simulation. The links below go to the real project.",
  failed: "Didn't load. Press again to retry.",
  flow: "How it works",
  stack: "Built with",
  demo: "Try it",
  code: "Read the code",
  /** Screen-reader ending for both links: "Read the code for antre". */
  linkFor: (name: string) => ` for ${name}`,
} as const;

export const aboutCopy = {
  title: "About me",
  body: "Besides my developer job I teach Python, pandas and scikit-learn at a vocational high school. My degree is in informatics education.",
  /** One alt for both crops, so it says only what both show. */
  photoAlt: "Rama Raihan in a black tuxedo and bow tie",
} as const;

export const toolsCopy = {
  title: "What I work with",
  lead: "At work I build on the web stack. My recent projects add the AI tools.",
} as const;

export const askCopy = {
  label: "Pick a question and see which of my notes come closest to it.",
  select: "A question about me",
  choose: "Pick a question",
  loading: "Searching the notes…",
  failed: "The notes didn't load. Email works too.",
  /** Reads before the list: "top 3 of 51, by cosine similarity". */
  head: (k: number, total: number) => `Top ${k} of ${total}, by cosine similarity`,
  scoreLabel: "similarity",
  announce: (q: string, k: number) => `${q} The ${k} closest notes are listed below.`,
} as const;

/** Closer. Everything the game says once it's running is in src/components/closer/strings.ts. */
export const playCopy = {
  title: "Closer",
  intro:
    "One question, two of my notes. Pick the one the model reads as closer. The scores are real, from the same model, and one wrong call ends the run.",
  play: "Play",
  loading: "Shuffling…",
  failed: "The game didn't load, sorry. Here's a round I played earlier.",
  /** When scripts don't run. One round, already played, comes after it. */
  noScript: "This game needs JavaScript, so here's one round, already played.",
} as const;

export const contactCopy = {
  sign: "Hiring?",
  lead: "If my work fits what you're looking for, email me. It's the best way to reach me.",
  status: workStatus,
  copied: "Copied. Talk soon.",
  github: "GitHub",
  linkedin: "LinkedIn",
  cv: cvLink,
  /** By the time in Salatiga: morning 5 to 10, day 10 to 17, dusk 17 to 19, evening 19 to 23, night 23 to 5. */
  sky: {
    morning: "Morning in Salatiga. Coffee first, then email.",
    day: "Daytime in Salatiga. I'm likely at my desk.",
    dusk: "Dusk in Salatiga. Wrapping up for the day.",
    evening: "Evening in Salatiga. I may still be at my laptop.",
    night: "Night in Salatiga. I'm probably asleep.",
  },
  source: "Source of this page",
  copyright: (year: number) => `© ${year} ${site.name}, ${site.location}`,
} as const;

/** The time sits between the two parts. */
export const clockCopy = {
  before: "It's",
  after: "in Salatiga (UTC+7)",
  /** Before the time is known, and without scripts. */
  fallback: "Salatiga, UTC+7",
} as const;

export const notFoundCopy = {
  title: "Not found",
  heading: "No house with that number",
  /** The address goes before this. Until the page knows it, `pathFallback` stands in. */
  after: "isn't on this street.",
  pathFallback: "That address",
  home: "Back to the gate",
  list: "Everyone who lives here",
} as const;

/** Printed to the browser console for anyone who opens it. One entry per line. */
export const consoleGreeting = [
  "Hi. If you're reading this, you probably build things too.",
  "Everything here is static: an embedding model's real scores in two JSON files, and a street that runs in your browser.",
  "The answer about me isn't generated. I wrote it.",
  `Source: ${site.source}`,
  "Say hi back: type rama.hello()",
] as const;
export const consoleHello = "Hi back! Two developers in one console. That counts as a meetup.";

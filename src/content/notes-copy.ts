/** The words that count my notes or say how they were scored. Only server components may import this: it brings all of retrieval.json along. */
import { countWord } from "./copy";
import retrieval from "./retrieval.json";

const topK = retrieval.top.length;

export const answerCopy = {
  title: "Who is Rama Raihan?",
  citeLabel: (n: number) => `source ${n}`,
  sourcesLabel: "Sources",
  note: `I wrote this answer by hand, from the ${countWord(topK)} notes of mine that a model picked as closest to the question. The scores are real.`,
} as const;

/** How a question finds its notes. */
export const howCopy = {
  title: "How a question finds its notes",
  tokens: `First the tokenizer of ${retrieval.model} cuts the question into ${countWord(retrieval.tokens.length)} tokens. Neither of my names is in its vocabulary, so each one comes out in two pieces.`,
  tokensLabel: "Tokens and their ids",
  embed: `Then the model, running on my laptop through Ollama, turns those tokens into ${retrieval.dims.toLocaleString("en-US")} numbers. Here are the first ${retrieval.queryHead.length}.`,
  embedLabel: `The first ${retrieval.queryHead.length} numbers`,
  retrieve: `Those numbers get compared with ${retrieval.points.length} short notes I wrote about myself and my work. The ${countWord(topK)} closest come back, and those are the sources above.`,
  allNotes: `See all ${retrieval.points.length} notes`,
} as const;

/** By the questions, while the 3D street is running. */
export const housesLine = `There are ${retrieval.points.length} houses on the hill, one for each note. The closer the note, the brighter its house.`;

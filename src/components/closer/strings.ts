/*
  Every word Closer shows or announces once it's running. The questions come from closer.json and
  the notes from retrieval.json. Scores arrive already formatted ("0.412").
*/

const thousands = (n: number) => n.toLocaleString("en-US");

/** ["laravel", "php"] as “laravel” and “php”. */
function quoted(words: readonly string[]) {
  const q = words.map((w) => `“${w}”`);
  return q.length < 2 ? q.join("") : `${q.slice(0, -1).join(", ")} and ${q[q.length - 1]}`;
}

export const strings = {
  how: "Which note is closer?",
  notesLabel: "The two notes",
  scoreLabel: "similarity",
  hidden: "?.???",
  closer: "Closer",
  yours: "Your pick",
  /** Under the lit windows. */
  streak: (n: number, best: number) => `${n} in a row${best > 0 ? `, best ${best}` : ""}`,
  next: "Next pair",
  result: "See the result",
  hint: "Tap a note, or press 1 or 2.",
  gap: (gap: string) => `${gap} apart.`,

  announce: {
    start: (question: string) => `Question: ${question} Pick the note the model scores closer.`,
    newQuestion: (question: string) => `New question: ${question}`,
    right: (win: string, lose: string, streak: number) => `Right, ${win} to ${lose}. Streak ${streak}.`,
    wrong: (win: string, lose: string) => `Not that one. The other note scored ${win}, yours ${lose}.`,
    goal: (goal: number) => `That's ${goal} in a row, the goal. Keep going if you like.`,
  },

  over: {
    head: (streak: number) => `${streak} in a row`,
    best: (n: number, fresh: boolean) => (fresh ? "That's your new best." : `Your best is ${n}.`),
    line: (streak: number, goal: number, dims: number) => {
      if (streak === 0) return "Out on the first pair. The model has had more practice.";
      if (streak < 3) return "A short run. Sudden death is like that.";
      if (streak < 6) return `Not bad. The model needed ${thousands(dims)} numbers per note to do that.`;
      if (streak < goal) return "That's a proper run. You read my notes the way the model does.";
      return `${streak} in a row. Either you think in vectors or you read my notes very closely.`;
    },
    /** Why the last pair went the way it did. */
    why: {
      trap: (words: readonly string[], win: string, lose: string) =>
        `Your pick shares ${quoted(words)} with the question and still lost, ${lose} to ${win}. The model compares meaning, not shared words.`,
      close: (win: string, lose: string, gap: string) => `${win} vs ${lose}, only ${gap} apart. The model barely split them.`,
      plain: (win: string, lose: string) => `The other note scored ${win} to your ${lose}. To the model, it was closer in meaning.`,
    },
    again: "Play again",
  },
};

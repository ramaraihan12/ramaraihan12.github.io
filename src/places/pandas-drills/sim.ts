import { makeSim, wait, type Span } from "../sim-kit";

export type Attempt = {
  id: number;
  kind: "right" | "typo";
  /** p is how much of it is typed. */
  code: Span & { text: string };
  step: "typing" | "running" | "grading" | "passed" | "hint";
  hint: string | null;
};
export type State = {
  t: number;
  online: boolean;
  exercise: { number: number; of: number; title: string; done: boolean };
  /** The first rows of the table in the exercise. */
  table: { columns: string[]; rows: [number, string, number][] };
  attempt: Attempt;
  tries: number;
};

const CODE = {
  right: "result = orders[['order_id', 'product', 'quantity']]",
  typo: "result = orders[['order_id', 'prodcut', 'quantity']]",
};

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";

    function write(s: State, kind: Attempt["kind"]) {
      k.cancel();
      const a: Attempt = { id: k.id(), kind, code: { text: CODE[kind], ...wait() }, step: "typing", hint: null };
      s.attempt = a;
      s.tries++;
      k.run(a.code, 1);
      line = kind === "typo" ? "A student types an answer and gets one column name wrong." : "A student types an answer.";
      k.script(
        [1.1, () => {
          a.step = "running";
          line = s.online ? "Python runs it right in the browser." : "Python runs it in the browser, with no internet.";
        }],
        [0.8, () => {
          a.step = "grading";
          line = "Fixed rules compare the result with the reference answer.";
        }],
        [0.8, () => {
          if (kind === "right") {
            a.step = "passed";
            s.exercise.done = true;
            line = "Correct. The result matches the reference answer.";
          } else {
            a.step = "hint";
            a.hint = "Did you mean 'product'?";
            line = "The hint says: Did you mean 'product'? The student gets to try again.";
          }
        }],
      );
    }

    return {
      start() {
        line = "Exercise 1 of 15 is open: pick three columns out of a table of orders.";
        return {
          t: 0,
          online: true,
          exercise: { number: 1, of: 15, title: "Pick the columns you need", done: false },
          table: {
            columns: ["order_id", "product", "quantity"],
            rows: [
              [1001, "Pen set", 5],
              [1002, "Water bottle", 2],
              [1003, "Headphones", 5],
              [1004, "Pen set", 2],
            ],
          },
          attempt: { id: k.id(), kind: "right", code: { text: "", ...wait() }, step: "typing", hint: null },
          tries: 0,
        };
      },
      actions: (s) => [
        { id: "typo", label: "Misspell a column name", kind: "break" },
        s.online ? { id: "offline", label: "Go offline", kind: "break" } : { id: "online", label: "Go back online", kind: "fix" },
        { id: "right", label: "Write the right answer", kind: "do" },
      ],
      act: {
        typo: (s) => write(s, "typo"),
        right: (s) => write(s, "right"),
        offline(s) {
          s.online = false;
          line = "The internet is off. The exercises and the grading are already in the browser.";
        },
        online(s) {
          s.online = true;
          line = "The internet is back. The exercise is where you left it.";
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "exercise 1", value: s.exercise.done ? "passed" : "open" },
        { label: "tries", value: String(s.tries) },
        { label: "internet", value: s.online ? "on" : "off" },
      ],
    };
  });

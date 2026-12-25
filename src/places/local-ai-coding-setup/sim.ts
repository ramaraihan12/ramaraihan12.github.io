import { makeSim, still, wait, type Span, type Spot } from "../sim-kit";

export type Push = Spot<"laptop" | "gate" | "github"> & { id: number; allowedAt: number | null; result: "sent" | "no internet" | null };
export type State = {
  t: number;
  internet: { on: boolean; since: number };
  agent: { step: "thinking" | "writing" | "done" | "asking"; task: string };
  /** Code on the screen. p is how much of the line is typed. */
  lines: (Span & { id: number; width: number })[];
  /** The permission gate, open while it waits for an answer. */
  gate: { command: string; since: number; push: Push } | null;
  /** Only pushes you allowed. The last three. */
  pushes: Push[];
};

const TASKS = ["Add a unique rule to the form", "Fix the failing test", "Move this into a service"];

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let turn = 0;

    const code = () => Array.from({ length: 6 }, (_, i) => ({ id: i + 1, width: 0.35 + k.rand() * 0.6, ...wait() }));

    return {
      start() {
        turn = 0;
        line = "The coding agent has finished a task. The model runs on this laptop.";
        return {
          t: 0,
          internet: { on: true, since: 0 },
          agent: { step: "done", task: TASKS[0] },
          lines: code().map((l) => ({ ...l, p: 1 })),
          gate: null,
          pushes: [],
        };
      },
      actions(s) {
        const busy = s.agent.step === "thinking" || s.agent.step === "writing";
        const plug = s.internet.on
          ? ({ id: "unplug", label: "Unplug the internet", kind: "break" } as const)
          : ({ id: "plug", label: "Plug it back in", kind: "fix" } as const);
        if (s.gate) {
          return [
            plug,
            { id: "allow", label: "Allow the push once", kind: "do" },
            { id: "deny", label: "Deny it", kind: "do" },
          ];
        }
        return [
          plug,
          { id: "task", label: "Give it a coding task", kind: "do", disabled: busy },
          { id: "push", label: "Let it try git push", kind: "do", disabled: busy },
        ];
      },
      act: {
        unplug(s) {
          s.internet = { on: false, since: k.now() };
          line = s.gate
            ? "The internet is unplugged. The question about the push is still open."
            : "The internet is unplugged. The model is on this laptop, so nothing stops.";
        },
        plug(s) {
          s.internet = { on: true, since: k.now() };
          line = "The internet is back. The agent didn't need it.";
        },
        task(s) {
          const task = TASKS[++turn % TASKS.length];
          s.agent = { step: "thinking", task };
          s.lines = code();
          line = `New task: ${task.toLowerCase()}. It reads the code first.`;
          k.after(0.9, () => {
            s.agent.step = "writing";
            line = s.internet.on ? "It writes the change, on the laptop's own graphics card and memory." : "It writes the change with no internet at all.";
          });
          s.lines.forEach((l, i) => k.after(0.9 + i * 0.5, () => k.run(l, 0.5)));
          k.after(4, () => {
            s.agent.step = "done";
            line = s.internet.on ? "The task is done, with no API bill." : "The task is done, and the internet was never needed.";
          });
        },
        push(s) {
          const push: Push = { id: k.id(), allowedAt: null, result: null, ...still<Push["at"]>("laptop") };
          k.go(push, "gate", 0.5);
          s.agent = { step: "asking", task: s.agent.task };
          s.gate = { command: "git push", since: k.now(), push };
          line = "It wants to run git push. That's a risky one, so it stops and asks you.";
        },
        allow(s) {
          const push = s.gate?.push;
          if (!push) return;
          push.allowedAt = k.now();
          s.gate = null;
          s.agent.step = "done";
          s.pushes.push(push);
          if (s.pushes.length > 3) s.pushes.shift();
          if (s.internet.on) {
            k.go(push, "github", 0.8);
            line = "You allowed it, so the push goes out.";
            k.after(0.8, () => {
              push.result = "sent";
              if (!s.gate && s.internet.on) line = "The push reached GitHub. The next one will ask again.";
            });
          } else {
            push.result = "no internet";
            k.go(push, "laptop", 0.6);
            line = "You allowed it, but a push does need the internet. The code stays on the laptop.";
          }
        },
        deny(s) {
          s.gate = null;
          s.agent.step = "done";
          line = "Denied. The code stays on the laptop.";
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "internet", value: s.internet.on ? "on" : "off" },
        { label: "model runs on", value: "this laptop" },
        { label: "agent", value: s.agent.step === "asking" ? "waiting for you" : s.agent.step },
      ],
    };
  });

import { drop, makeSim, plural, still, type Spot } from "../sim-kit";

export type Provider = "openai" | "gemini" | "anthropic" | "ollama";
export type Where = "apps" | "desk" | "cache" | Provider;
export type Line = { id: Provider; name: string; up: boolean; since: number };
export type Request = Spot<Where> & {
  id: number;
  key: Key["id"];
  prompt: string;
  status: "arriving" | "trying" | "waiting" | "answered" | "limited";
  attempts: { provider: Provider; n: number; at: number; ok: boolean }[];
  cache: "hit" | "miss" | null;
  nextTryAt: number | null;
};
export type Key = { id: "your app" | "shop app"; limit: number; left: number; last: Provider | "cache" | null };
/** One row per answered request. The real one has the tokens and the cost in it too. */
export type LogRow = { id: number; request: number; key: Key["id"]; provider: Provider | null; cached: boolean; attempts: number; at: number };
export type State = {
  t: number;
  /** In the order they're tried. */
  lines: Line[];
  requests: Request[];
  keys: Key[];
  /** Answered before, each kept for the key that asked. */
  cache: { id: string; key: Key["id"]; prompt: string }[];
  /** The last 8 rows. */
  log: LogRow[];
  totals: { answered: number; limited: number; logged: number };
};

const TRIES = 3;
const WAITS = [0.5, 1];
const BURST = 8;

export const create = (seed = 1) =>
  makeSim<State>(seed, (k) => {
    let line = "";
    let refilling = new Set<Key>();
    let bursting = false;

    function refill(key: Key) {
      if (refilling.has(key) || key.left >= key.limit) return;
      refilling.add(key);
      k.after(1.2, () => {
        refilling.delete(key);
        key.left++;
        refill(key);
      });
    }

    const newPrompt = () => `Summarise ticket ${200 + k.id()}`;
    /** Cutting the line sends a question of yours, and it only gets to show the fallback if your key has one left for it. */
    const canCut = (s: State) => s.keys[0].left > s.requests.filter((r) => r.key === "your app" && r.status === "arriving").length;
    const yourLast = (s: State) => s.cache.filter((c) => c.key === "your app").at(-1);

    function answer(s: State, r: Request, provider: Provider | null) {
      r.status = "answered";
      s.totals.answered++;
      s.totals.logged++;
      s.log.push({ id: k.id(), request: r.id, key: r.key, provider, cached: provider === null, attempts: r.attempts.length, at: k.now() });
      if (s.log.length > 8) s.log.shift();
      for (const key of s.keys) if (key.id === r.key) key.last = provider ?? "cache";
      k.go(r, "apps", 0.5);
      k.after(1, () => drop(s.requests, r));
    }

    /** Only the ones the visitor caused say anything, the rest just go by. */
    function call(s: State, r: Request, i: number, n: number, loud: boolean) {
      const to = s.lines[i];
      const next = s.lines[i + 1];
      r.status = "trying";
      r.nextTryAt = null;
      if (r.at !== to.id) k.go(r, to.id, 0.4);
      k.after(to.up ? 0.9 : 0.5, () => {
        const ok = to.up;
        r.attempts.push({ provider: to.id, n, at: k.now(), ok });
        if (ok) {
          s.cache.push({ id: `${r.key}: ${r.prompt}`, key: r.key, prompt: r.prompt });
          if (s.cache.length > 20) s.cache.shift();
          answer(s, r, to.id);
          if (loud) line = `${to.name} answered${n + i > 1 ? `, on try number ${r.attempts.length}` : ""}. The request is in the cost log.`;
        } else if (n < TRIES) {
          r.status = "waiting";
          r.nextTryAt = k.now() + WAITS[n - 1];
          k.after(WAITS[n - 1], () => call(s, r, i, n + 1, loud));
          if (loud) line = `${to.name} didn't answer. Try ${n} of ${TRIES}, then a ${n === 1 ? "short" : "longer"} wait.`;
        } else {
          if (loud) line = `${to.name} failed ${TRIES} times, so the question goes to ${next.name}.`;
          call(s, r, i + 1, 1, loud);
        }
      });
    }

    function ask(s: State, key: Key, prompt: string, loud: boolean) {
      const r: Request = {
        id: k.id(), key: key.id, prompt, status: "arriving", attempts: [], cache: null, nextTryAt: null, ...still<Where>("apps"),
      };
      s.requests.push(r);
      k.go(r, "desk", 0.4);
      k.after(0.5, () => {
        if (key.left === 0) {
          r.status = "limited";
          s.totals.limited++;
          k.go(r, "apps", 0.5);
          k.after(1, () => drop(s.requests, r));
          if (loud) line = "Your key is over its limit for now, so that one was turned back.";
          return;
        }
        key.left--;
        refill(key);
        if (s.cache.some((c) => c.key === r.key && c.prompt === r.prompt)) {
          r.cache = "hit";
          k.go(r, "cache", 0.4);
          k.after(0.6, () => {
            answer(s, r, null);
            if (loud) line = "Same question, so the answer came from the cache. No provider was called.";
          });
          return;
        }
        r.cache = "miss";
        call(s, r, 0, 1, loud);
      });
    }

    function rhythm(s: State) {
      k.idle(6, () => {
        if (s.requests.length < 3) ask(s, s.keys[1], newPrompt(), false);
        rhythm(s);
      });
    }

    return {
      start() {
        refilling = new Set();
        bursting = false;
        const prompt = newPrompt();
        const s: State = {
          t: 0,
          lines: [
            { id: "openai", name: "OpenAI", up: true, since: 0 },
            { id: "gemini", name: "Gemini", up: true, since: 0 },
            { id: "anthropic", name: "Anthropic", up: true, since: 0 },
            { id: "ollama", name: "Ollama", up: true, since: 0 },
          ],
          requests: [],
          keys: [
            { id: "your app", limit: 5, left: 5, last: "openai" },
            { id: "shop app", limit: 5, left: 5, last: null },
          ],
          cache: [{ id: `your app: ${prompt}`, key: "your app", prompt }],
          log: [{ id: k.id(), request: k.id(), key: "your app", provider: "openai", cached: false, attempts: 1, at: 0 }],
          totals: { answered: 1, limited: 0, logged: 1 },
        };
        line = "All four lines are up, and questions go out on the first one, OpenAI.";
        ask(s, s.keys[1], newPrompt(), false);
        rhythm(s);
        return s;
      },
      actions(s) {
        const busy = bursting || s.requests.length > 6;
        return [
          s.lines[0].up
            ? { id: "cut", label: "Cut the first line", kind: "break", disabled: !canCut(s) }
            : { id: "mend", label: "Reconnect the first line", kind: "fix" },
          { id: "burst", label: `Send ${BURST} at once from one key`, kind: "do", disabled: busy },
          { id: "ask", label: "Send a new question", kind: "do", disabled: busy },
          { id: "again", label: "Ask the same thing again", kind: "do", disabled: busy || !yourLast(s) },
        ];
      },
      act: {
        cut(s) {
          s.lines[0].up = false;
          s.lines[0].since = k.now();
          line = "The line to OpenAI is cut, and your next question is on its way.";
          ask(s, s.keys[0], newPrompt(), true);
        },
        mend(s) {
          s.lines[0].up = true;
          s.lines[0].since = k.now();
          line = "OpenAI is connected again, so new questions go there first.";
        },
        ask(s) {
          line = "A new question goes in. It checks the key and the cache first.";
          ask(s, s.keys[0], newPrompt(), true);
        },
        again(s) {
          line = "The same question goes in again.";
          ask(s, s.keys[0], yourLast(s)?.prompt ?? newPrompt(), true);
        },
        burst(s) {
          const before = s.totals.limited;
          bursting = true;
          line = `${BURST} questions arrive at once, all from one key.`;
          for (let i = 0; i < BURST; i++) k.after(i * 0.1, () => ask(s, s.keys[0], newPrompt(), false));
          k.after(BURST * 0.1 + 0.6, () => {
            const refused = s.totals.limited - before;
            bursting = false;
            line = `That key is over its limit, so ${plural(refused, "question was", "questions were")} turned back. The other key isn't affected.`;
          });
        },
      },
      status: () => line,
      readouts: (s) => [
        { label: "answered and logged", value: String(s.totals.logged) },
        { label: "your last answer", value: s.keys[0].last === "cache" ? "from the cache" : `from ${s.lines.find((l) => l.id === s.keys[0].last)?.name}` },
        { label: "requests left on your key", value: `${s.keys[0].left} of ${s.keys[0].limit}` },
        { label: "turned back", value: String(s.totals.limited) },
      ],
    };
  });

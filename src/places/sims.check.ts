/*
  A small check for the sims, no test framework. Run it from the repo root with:

    npx tsx src/places/sims.check.ts

  It plays every place with thousands of random button presses and clock steps and fails loudly if a
  rule is broken. warung-pos isn't in here.
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plot, PLOT, PROJECTS, Y0 } from "../world/layout";
import * as antre from "./antre/sim";
import * as bubble from "./chaBubbleTwitch/sim";
import * as docs from "./docs-rag-assistant/sim";
import * as evalgate from "./evalgate/sim";
import * as invoice from "./invoice-flow/sim";
import * as triage from "./issue-triage-action/sim";
import * as gateway from "./llm-gateway/sim";
import * as local from "./local-ai-coding-setup/sim";
import * as paid from "./paid-downloads/sim";
import * as drills from "./pandas-drills/sim";
import * as backup from "./pg-backup/sim";
import * as clipper from "./project-clipper/sim";
import * as ralaex from "./ralaex/sim";
import * as research from "./research-agent/sim";
import * as support from "./shop-support-bot/sim";
import * as sql from "./text-to-sql-chat/sim";
import * as tiny from "./tiny-triage/sim";
import * as inbox from "./webhook-inbox/sim";
import type { Sim } from "./types";

const FRAME = 1 / 60;
const rng = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const run = (sim: Sim, sec: number, step = FRAME) => {
  let moving = true;
  for (let t = 0; t < sec; t += step) moving = sim.tick(step);
  return moving;
};
/** Seconds until tick says there's nothing left to draw. */
const settle = (sim: Sim, limit = 60, step = FRAME) => {
  for (let t = 0; t < limit; t += step) if (!sim.tick(step)) return t;
  assert.fail(`still moving after ${limit} s: ${sim.status()}`);
};
const can = (sim: Sim, id: string) => sim.actions().some((a) => a.id === id && !a.disabled);
const press = (sim: Sim, id: string) => {
  assert.ok(can(sim, id), `"${id}" should be there to press: ${JSON.stringify(sim.actions())}`);
  sim.act(id);
};
const face = (sim: Sim) => JSON.stringify([sim.actions(), sim.status(), sim.readouts()]);

const plain = (text: string, max: number) => {
  assert.ok(text.trim().length > 0, "empty text");
  assert.ok(text.length <= max, `too long (${text.length}): ${text}`);
  assert.doesNotMatch(text, /[!\u2014\u2013]|undefined|null|NaN|\[object/, text);
};

/** Every progress number in the state is between 0 and 1, and ids don't repeat inside a list. */
function walk(x: unknown, path = "state") {
  if (Array.isArray(x)) {
    const ids = x.map((y) => (y && typeof y === "object" && "id" in y ? y.id : undefined)).filter((y) => y !== undefined);
    assert.equal(new Set(ids).size, ids.length, `${path} repeats an id: ${ids}`);
    x.forEach((y, i) => walk(y, `${path}[${i}]`));
  } else if (x && typeof x === "object") {
    for (const [key, y] of Object.entries(x)) {
      if (key === "p" && y !== null) assert.ok(typeof y === "number" && y >= 0 && y <= 1, `${path}.p is ${y}`);
      walk(y, `${path}.${key}`);
    }
  } else if (typeof x === "number") {
    assert.ok(Number.isFinite(x), `${path} is ${x}`);
  }
}

function always(sim: Sim) {
  const actions = sim.actions();
  assert.ok(actions.length >= 1 && actions.length <= 4, `${actions.length} actions`);
  assert.equal(new Set(actions.map((a) => a.id)).size, actions.length, "action ids repeat");
  // paid-downloads starts with "buy", because before that there is nothing to break. Then the same rule.
  const kinds = actions.slice(actions[0].id === "buy" ? 1 : 0).map((a) => a.kind);
  assert.ok(kinds.lastIndexOf("break") < Math.max(1, kinds.filter((k) => k === "break").length), "break comes first");
  actions.forEach((a) => plain(a.label, 40));
  plain(sim.status(), 170);
  const readouts = sim.readouts();
  assert.ok(readouts.length <= 4, `${readouts.length} readouts`);
  for (const r of readouts) {
    plain(r.label, 40);
    plain(r.value, 40);
  }
  walk(sim.state);
}

/** Random presses and clock steps, the way a bored visitor or a slow phone would do it. */
function play<S>(create: (seed?: number) => Sim<S>, rules: (s: S, sim: Sim<S>) => void, games: number, presses = 60) {
  for (let seed = 1; seed <= games; seed++) {
    const rand = rng(seed * 7919);
    const sim = create(seed);
    const twin = create(seed);
    const first = JSON.stringify(sim.state);
    let seen = face(sim);
    let told = 0;
    sim.subscribe(() => {
      told++;
      seen = face(sim);
    });
    for (let i = 0; i < presses; i++) {
      const actions = sim.actions();
      const pick = actions[Math.floor(rand() * actions.length)];
      const before = JSON.stringify(sim.state);
      told = 0;
      sim.act(pick.id);
      twin.act(pick.id);
      assert.equal(told, pick.disabled ? 0 : 1, `"${pick.id}" should tell its subscribers once`);
      if (pick.disabled) assert.equal(JSON.stringify(sim.state), before, `disabled "${pick.id}" did something`);
      if (i % 9 === 0) sim.act("no-such-button");
      // Mostly frames and mashing, sometimes a long pause.
      const roll = rand();
      const dt = roll < 0.4 ? 0 : roll < 0.7 ? FRAME : roll < 0.95 ? rand() * 1.5 : rand() * 9;
      sim.tick(dt);
      twin.tick(dt);
      always(sim);
      rules(sim.state, sim);
      assert.equal(seen, face(sim), "subscribers weren't told");
    }
    assert.equal(JSON.stringify(sim.state), JSON.stringify(twin.state), "same seed, same presses, different end");
    settle(sim, 60, 0.13);
    always(sim);
    rules(sim.state, sim);
    sim.reset();
    assert.equal(JSON.stringify(sim.state), first, "reset isn't the start");
  }
}

/** The bad day shows within a second, and ends with the buttons usable again. */
function breaks(name: string, create: () => Sim) {
  const sim = create();
  always(sim);
  settle(sim);
  const bad = sim.actions().find((a) => a.kind === "break" && !a.disabled);
  if (!bad) return;
  const before = [sim.status(), JSON.stringify(sim.state)];
  sim.act(bad.id);
  run(sim, 1);
  assert.notEqual(sim.status(), before[0], `${name}: the status didn't change within a second`);
  const took = 1 + settle(sim, 20);
  assert.ok(took <= 20, `${name}: ${took} s is too long to watch`);
  assert.ok(sim.actions().some((a) => !a.disabled), `${name}: nothing left to press`);
}

const checks: Record<string, () => void> = {
  antre() {
    play(antre.create, (s) => {
      assert.equal(new Set(s.called.map((c) => c.ticket)).size, s.called.length, "a ticket was called twice");
      const [one, two] = s.counters;
      if (one.serving !== null) assert.notEqual(one.serving, two.serving, "both counters serve the same person");
      const locked = s.people.filter((p) => p.lockedBy !== null);
      assert.ok(new Set(locked.map((p) => p.lockedBy)).size === locked.length && locked.length <= 2);
      const seats = s.people.flatMap((p) => (p.seat === null ? [] : [p.seat]));
      assert.equal(new Set(seats).size, seats.length, "two people on one chair");
      assert.ok(s.tv.calls.length <= 5);
    }, 2000, 20);

    const sim = antre.create();
    settle(sim);
    press(sim, "book");
    settle(sim);
    const booked = sim.state.people.find((p) => p.via === "booking");
    assert.ok(booked?.priority && booked.stage === "waiting");
    press(sim, "both");
    settle(sim);
    assert.ok(sim.state.called.slice(-2).some((c) => c.ticket === booked.ticket), "the checked-in booking goes first");
    assert.equal(sim.state.tv.queue.length, 0, "every call was read out");

    assert.equal(antre.announce("A", 12, 2), "Nomor antrean A dua belas, silakan ke loket dua");
    const words = { 10: "sepuluh", 11: "sebelas", 20: "dua puluh", 21: "dua puluh satu", 100: "seratus", 215: "dua ratus lima belas" };
    for (const [n, said] of Object.entries(words)) assert.equal(antre.announce("A", Number(n), 1), `Nomor antrean A ${said}, silakan ke loket satu`);
  },

  "shop-support-bot"() {
    play(support.create, (s) => {
      const said = s.chat.messages.filter((m) => m.from !== "customer").map((m) => m.text).join(" ");
      if (s.chat.kind === "other") assert.doesNotMatch(said, /delivered|JNE|Bandung/, "told someone about another person's order");
      assert.equal(s.chat.holder === "person", s.chat.ticket !== null, "a handoff opens a ticket");
    }, 60);
    const sim = support.create();
    press(sim, "own");
    settle(sim);
    assert.equal(sim.state.chat.order?.found, true);
    press(sim, "other");
    settle(sim);
    assert.equal(sim.state.chat.order?.found, false);
    press(sim, "upset");
    settle(sim);
    assert.equal(sim.state.chat.holder, "person");
  },

  "docs-rag-assistant"() {
    play(docs.create, (s) => {
      const q = s.question;
      for (const h of s.hits) if (h.cited) assert.ok(h.score >= s.cutoff && h.at === "answer", "cited something under the cutoff");
      if (q.step === "refused") assert.ok(!s.answer.cites.length && !s.hits.some((h) => h.kept));
      if (q.step === "answered") {
        assert.ok(s.answer.cites.length > 0, "an answer with no source");
        for (const n of s.answer.cites) assert.ok(s.hits.some((h) => h.n === n && h.cited), `[${n}] points at nothing`);
      }
    }, 60);
    const sim = docs.create();
    press(sim, "off-topic");
    settle(sim);
    assert.equal(sim.state.question.step, "refused");
    press(sim, "leave");
    settle(sim);
    assert.equal(sim.state.question.step, "answered");
  },

  "webhook-inbox"() {
    play(inbox.create, (s) => {
      for (const c of s.callbacks) {
        for (const job of new Set(c.attempts.map((a) => a.job))) {
          const tries = c.attempts.filter((a) => a.job === job);
          assert.ok(tries.length <= 8, "more than 8 tries");
          assert.deepEqual(tries.map((a) => a.n), tries.map((_, i) => i + 1));
        }
        assert.ok(c.tries <= 8);
        if (c.signature === "bad") assert.ok(!c.attempts.length && c.at !== "app" && c.at !== "shelf", "a bad signature got in");
        if (c.status === "dead") assert.equal(c.tries, 8);
      }
      const kept = s.callbacks.filter((c) => ["stored", "sending", "waiting", "dead"].includes(c.status)).length;
      assert.equal(s.totals.stored, s.totals.delivered + kept, "a callback went missing");
    }, 200);

    const sim = inbox.create();
    settle(sim);
    press(sim, "down");
    settle(sim);
    const dead = sim.state.callbacks.filter((c) => c.status === "dead");
    assert.ok(dead.length > 0, "eight failed tries end in the dead letters");
    assert.ok(!can(sim, "replay"), "nothing to replay into while the app is down");
    const waits = dead[0].attempts.slice(1).map((a, i) => a.at - dead[0].attempts[i].at);
    waits.forEach((w, i) => assert.ok(i === 0 || w > waits[i - 1], `the waits should grow: ${waits}`));
    press(sim, "up");
    press(sim, "replay");
    settle(sim);
    assert.equal(sim.state.callbacks.filter((c) => c.status === "dead").length, 0);
    assert.equal(sim.state.totals.stored, sim.state.totals.delivered);
    press(sim, "bad");
    settle(sim);
    assert.equal(sim.state.totals.rejected, 1);

    const quick = inbox.create();
    press(quick, "down");
    run(quick, 4);
    press(quick, "up");
    settle(quick);
    assert.equal(quick.state.totals.stored, quick.state.totals.delivered, "back in time, so nothing dies");
  },

  "llm-gateway"() {
    play(gateway.create, (s) => {
      for (const r of s.requests) {
        for (const line of s.lines) {
          assert.ok(r.attempts.filter((a) => a.provider === line.id).length <= 3, "more than 3 tries on one line");
        }
        if (r.status === "limited" || r.cache === "hit") assert.equal(r.attempts.length, 0, "it should never reach a line");
      }
      for (const key of s.keys) assert.ok(key.left >= 0 && key.left <= key.limit);
      assert.equal(new Set(s.log.map((l) => l.request)).size, s.log.length, "logged twice");
      assert.equal(s.totals.logged, s.totals.answered, "an answer without a line in the log");
    }, 200);

    const sim = gateway.create();
    settle(sim);
    press(sim, "cut");
    settle(sim);
    const yours = () => sim.state.log.filter((l) => l.key === "your app").at(-1);
    const last = yours();
    assert.equal(last?.provider, "gemini");
    assert.equal(last?.attempts, 4, "three tries on the first line, then one on the second");
    press(sim, "again");
    settle(sim);
    assert.equal(yours()?.cached, true);
    press(sim, "burst");
    settle(sim);
    assert.ok(sim.state.totals.limited > 0);

    // However soon after a rush, a cut line shows the fallback.
    for (let wait = 0; wait < 4; wait += 0.05) {
      const rush = gateway.create();
      settle(rush);
      press(rush, "burst");
      run(rush, wait);
      if (!can(rush, "cut")) continue;
      press(rush, "cut");
      const asked = rush.state.requests.at(-1)!;
      settle(rush);
      assert.equal(asked.attempts.at(-1)?.provider, "gemini", `cut ${wait.toFixed(2)} s after a rush: ${asked.status}`);
    }
  },

  evalgate() {
    play(evalgate.create, (s) => {
      if (s.pr.step !== "done") return;
      const right = (side: "base" | "head") => s.cases.filter((c) => c[side]).length;
      assert.deepEqual([right("base"), right("head")], [s.base.right, s.head.right], "counts add up");
      const worse = s.cases.filter((c) => c.base && !c.head).length;
      const better = s.cases.filter((c) => !c.base && c.head).length;
      assert.deepEqual([s.compare?.worse, s.compare?.better], [worse, better]);
      assert.equal(s.gate, s.pr.kind === "drop" ? "shut" : "open");
      assert.equal(s.pr.at, s.pr.kind === "drop" ? "gate" : "through");
      assert.equal(s.pr.unitTests, "green");
    }, 60, 25);
    assert.ok(Math.abs(evalgate.pValue(10, 1) - 0.005859375) < 1e-12);
    assert.equal(evalgate.pValue(0, 0), 1);
    const sim = evalgate.create();
    settle(sim);
    press(sim, "drop");
    settle(sim);
    assert.deepEqual([sim.state.base.right, sim.state.head.right, sim.state.cases.length], [26, 17, 50]);
    assert.match(sim.status(), /26 to 17 of 50.*p = 0\.006/);
    press(sim, "harmless");
    settle(sim);
    assert.equal(sim.state.gate, "open");
  },

  "invoice-flow"() {
    play(invoice.create, (s) => {
      for (const i of s.invoices) {
        if (i.exportedAt !== null) assert.ok(i.approvedAt !== null && i.approvedAt < i.exportedAt, "exported before approval");
        if (i.at === "outbox" || i.at === "accounting") assert.ok(i.approvedAt !== null, "left the desk before approval");
        if (i.approvedAt !== null) assert.equal(i.flags.length, 0, "approved with a flag still on it");
        if (i.checkedAt !== null) {
          for (const l of i.lines) assert.equal(l.qty * l.unit !== l.amount, i.flags.some((f) => f.line === l.id));
        }
        assert.equal(i.subtotal, i.lines.reduce((sum, l) => sum + l.amount, 0));
        assert.equal(i.total, i.subtotal + i.ppn);
      }
    }, 200);
    const sim = invoice.create();
    settle(sim);
    const before = sim.state.sent;
    press(sim, "wrong");
    settle(sim);
    run(sim, 30);
    assert.equal(sim.state.sent, before, "nothing goes out on its own");
    assert.ok(!can(sim, "approve"), "a flagged invoice can't be approved as it is");
    press(sim, "correct");
    press(sim, "approve");
    settle(sim);
    assert.equal(sim.state.sent, before + 1);
  },

  "pg-backup"() {
    play(backup.create, (s) => {
      for (const b of s.backups) {
        if (b.manifest) assert.ok(b.parts.every((p) => p.at === "bucket"), "a manifest before the upload finished");
      }
      const d = s.drill;
      if (!d) return;
      if (d.step === "done") assert.equal(d.scratch.at, "gone", "the scratch database is still there");
      if (d.result === "pass") {
        assert.ok(d.tables.every((t) => t.restored === t.expected) && !d.damaged);
      }
      if (d.result === "fail") assert.ok(d.damaged && d.tables.every((t) => t.restored === null));
    }, 150);
    const sim = backup.create();
    settle(sim);
    press(sim, "damage");
    settle(sim);
    press(sim, "drill");
    settle(sim);
    assert.equal(sim.state.drill?.result, "fail");
    press(sim, "backup");
    settle(sim);
    press(sim, "drill");
    settle(sim);
    assert.equal(sim.state.drill?.result, "pass");
  },

  "text-to-sql-chat"() {
    play(sql.create, (s) => {
      assert.equal(s.database.orders, 3748, "a row went missing");
      if (s.ask.kind === "delete") assert.ok(!s.database.reading && s.ask.slip.at !== "database" && !s.rows.length);
    }, 60);
    const sim = sql.create();
    press(sim, "delete");
    settle(sim);
    assert.equal(sim.state.ask.step, "stopped");
    press(sim, "revenue");
    settle(sim);
    assert.equal(sim.state.ask.step, "done");
    assert.equal(sim.state.rows.length, 10);
  },

  "tiny-triage"() {
    play(tiny.create, (s) => {
      if (!s.online) assert.equal(s.model.p, 1, "offline before the model was there");
      if (s.test.done === 50) assert.equal(s.test.matched, 38);
      assert.equal(s.test.cases.filter((c) => c.seen && c.match).length, s.test.matched);
    }, 60);
    const sim = tiny.create();
    assert.ok(!can(sim, "offline"), "not before the model has loaded");
    settle(sim);
    press(sim, "offline");
    press(sim, "sort");
    settle(sim);
    assert.equal(sim.state.issues.at(-1)?.at, sim.state.issues.at(-1)?.label);
    press(sim, "test");
    settle(sim);
    assert.deepEqual([sim.state.test.done, sim.state.test.matched], [50, 38]);
  },

  "issue-triage-action"() {
    play(triage.create, (s) => {
      for (const i of s.issues) {
        if (i.kind === "unclear") assert.ok(!i.labels.length && !i.comment && i.duplicateOf === null, "touched an unclear issue");
        if (i.kind === "clear") assert.equal(i.comment, null);
        if (i.kind !== "clear" && i.kind !== "unclear" && i.step === "done") assert.ok(i.comment);
        if (i.duplicateOf !== null) assert.ok(s.issues.some((x) => x.number === i.duplicateOf), "points at an issue that's gone");
      }
    }, 100);
  },

  "research-agent"() {
    play(research.create, (s) => {
      if (s.approvedAt === null) assert.ok(!s.searches.length && !s.notes.length && !s.report, "it started without approval");
      if (s.report) for (const l of s.report.lines) for (const n of l.cites) assert.ok(s.report.sources.some((x) => x.n === n));
    }, 100);
    const sim = research.create();
    settle(sim);
    run(sim, 60);
    assert.equal(sim.state.step, "waiting", "it waits as long as it takes");
    press(sim, "approve");
    settle(sim);
    assert.equal(sim.state.step, "done");
    assert.equal(sim.state.round, 2, "a gap sends it round again");
    press(sim, "ask");
    settle(sim);
    press(sim, "reject");
    settle(sim);
    assert.equal(sim.state.searches.length, 0);
  },

  "local-ai-coding-setup"() {
    play(local.create, (s) => {
      assert.ok(s.pushes.every((p) => p.allowedAt !== null), "pushed without asking");
    }, 100);
    const sim = local.create();
    settle(sim);
    press(sim, "unplug");
    press(sim, "task");
    settle(sim);
    assert.equal(sim.state.agent.step, "done", "it works without internet");
    press(sim, "push");
    settle(sim);
    assert.equal(sim.state.agent.step, "asking");
    assert.equal(sim.state.pushes.length, 0);
    press(sim, "deny");
    settle(sim);
    assert.equal(sim.state.pushes.length, 0);
    press(sim, "plug");
    press(sim, "push");
    settle(sim);
    press(sim, "allow");
    settle(sim);
    assert.equal(sim.state.pushes.at(-1)?.result, "sent");
  },

  "pandas-drills"() {
    play(drills.create, (s) => {
      if (s.attempt.kind === "typo") assert.notEqual(s.attempt.step, "passed");
    }, 60);
    const sim = drills.create();
    press(sim, "typo");
    settle(sim);
    assert.match(sim.state.attempt.hint ?? "", /Did you mean 'product'\?/);
    press(sim, "offline");
    press(sim, "right");
    settle(sim);
    assert.equal(sim.state.attempt.step, "passed");
  },

  "project-clipper"() {
    play(clipper.create, (s) => {
      if (s.step === "done") assert.ok(s.clips.length > 0 && s.clips.every((c) => c.at === "channel"));
    }, 40, 25);
  },

  ralaex() {
    play(ralaex.create, (s) => {
      const share = s.budget.spent / s.budget.limit;
      assert.equal(s.budget.spent, s.budget.start + s.spends.reduce((sum, x) => sum + (x.counted ? x.amount : 0), 0));
      assert.equal(s.warnings.some((w) => w.at === 80), share >= 0.8, "80% warning");
      assert.equal(s.warnings.some((w) => w.at === 100), share >= 1, "100% warning");
    }, 100);
  },

  "paid-downloads"() {
    let last: { order: paid.State["order"]; price?: string; paid?: boolean } = { order: null };
    play(paid.create, (s, sim) => {
      const price = (paper: number) => paid.PAPERS[paper].prices[s.currency];
      assert.equal(s.price, price(s.paper), "the board shows another price");
      assert.deepEqual(sim.actions().map((a) => a.id), ["buy", s.link && !s.link.open ? "renew" : "skip", "paper", "currency"]);
      if (s.link) {
        assert.ok(s.order?.paid, "a link without a paid order");
        assert.ok(Number.isInteger(s.link.left) && s.link.left >= 0 && s.link.left <= 60, `${s.link.left} s left`);
        assert.equal(s.link.open, s.link.left > 0);
      }
      if (s.event) assert.equal(s.order?.paid, false, "paid before the webhook arrived");
      if (s.copy) assert.equal(s.copy.paper, s.order?.paper, "a copy of another paper");
      if (s.order && s.order === last.order) {
        assert.equal(s.order.price, last.price, "the price of an order changed");
        assert.ok(s.order.paid || !last.paid, "a paid order went back to unpaid");
      }
      last = { order: s.order, price: s.order?.price, paid: s.order?.paid };
    }, 200);

    assert.deepEqual(paid.PAPERS.map((p) => [p.name, p.prices.USD, p.prices.EUR, p.prices.JPY]), [
      ["Isometric grid", "$4.00", "€3.80", "¥600"],
      ["Hexagon grid", "$4.00", "€3.80", "¥600"],
      ["Millimetre paper", "$3.00", "€2.80", "¥450"],
      ["Log-log graph", "$5.00", "€4.70", "¥750"],
      ["Music staff", "$3.00", "€2.80", "¥450"],
      ["Dot grid", "$3.00", "€2.80", "¥450"],
    ]);

    const sim = paid.create();
    const s = sim.state;
    const link = () => sim.state.link;
    press(sim, "paper");
    assert.equal(s.flip.p, 1, "the same price doesn't flip");
    press(sim, "currency");
    assert.deepEqual([s.was, s.price, s.flip.p], ["$4.00", "€3.80", 0]);
    press(sim, "buy");
    assert.ok(!can(sim, "buy") && !can(sim, "skip"), "one order at a time");
    press(sim, "currency");
    run(sim, 2.1);
    assert.ok(s.event?.at === "stall" && !s.order?.paid && !link(), "not paid while the webhook is on its way");
    run(sim, 0.2);
    assert.ok(s.order?.paid && !s.event && !link());
    run(sim, 1);
    assert.ok(link()?.open && !can(sim, "skip"), "nothing to skip before the file is out");
    settle(sim);
    assert.deepEqual([s.copy?.at, s.copy?.paper, s.order?.price, s.price], ["out", 1, "€3.80", "¥600"], "the order keeps its price");

    // Left alone, the link runs out by itself, 60 seconds after it opened at 3.1.
    const order = s.order;
    run(sim, 63 - s.t);
    assert.deepEqual(link(), { left: 1, open: true });
    run(sim, 0.2);
    assert.deepEqual(link(), { left: 0, open: false });
    assert.match(sim.status(), /stopped working/);

    const copy = s.copy?.id;
    press(sim, "renew");
    assert.deepEqual(link(), { left: 60, open: true });
    assert.ok(s.order === order && s.copy?.id !== copy && s.copy?.paper === 1, "a new link and copy for the same order");
    settle(sim);
    press(sim, "skip");
    assert.ok(!can(sim, "skip"));
    run(sim, 1.3);
    assert.deepEqual(link(), { left: 0, open: false });

    // A purchase in the middle of a skip: what was left of the old link must not eat the new one.
    press(sim, "renew");
    settle(sim);
    press(sim, "skip");
    run(sim, 0.5);
    press(sim, "buy");
    assert.equal(link(), null, "the old link is gone");
    run(sim, 1);
    assert.equal(link(), null, "the old link came back");
    assert.match(sim.status(), /on its way/, "the old link still talks");
    run(sim, 4.2);
    assert.deepEqual(link(), { left: 58, open: true });

    // A tap on the fourth sheet walks past the third in the same moment: the board flips once.
    const tapped = paid.create();
    for (let i = 0; i < 3; i++) press(tapped, "paper");
    assert.deepEqual([tapped.state.was, tapped.state.price, tapped.state.flip.p], ["$4.00", "$5.00", 0]);
  },

  chaBubbleTwitch() {
    play(bubble.create, (s) => {
      assert.ok(s.bubbles.filter((b) => b.at === "screen").length <= 5);
    }, 60);
  },
};

const creates: Record<string, () => Sim> = {
  antre: antre.create, chaBubbleTwitch: bubble.create, "docs-rag-assistant": docs.create, evalgate: evalgate.create,
  "invoice-flow": invoice.create, "issue-triage-action": triage.create, "llm-gateway": gateway.create,
  "local-ai-coding-setup": local.create, "paid-downloads": paid.create, "pandas-drills": drills.create, "pg-backup": backup.create,
  "project-clipper": clipper.create, ralaex: ralaex.create, "research-agent": research.create,
  "shop-support-bot": support.create, "text-to-sql-chat": sql.create, "tiny-triage": tiny.create, "webhook-inbox": inbox.create,
};
assert.deepEqual(Object.keys(creates).sort(), Object.keys(checks).sort());

// The bakes have their own copy of the street, in Python.
const py = readFileSync("scripts/world/layout.py", "utf8");
assert.deepEqual([...py.split("]")[0].matchAll(/"([\w-]+)",/g)].map((m) => m[1]), PROJECTS, "layout.py has other places, or another order");
assert.deepEqual([py.match(/^W = (.+)$/m)?.[1], py.match(/^Y0 = (.+)$/m)?.[1]].map(Number), [PLOT, Y0], "layout.py has other plots");
assert.match(py, /return \(-1 if i % 2 == 0 else 1,/, "layout.py picks sides another way");
PROJECTS.forEach((name, i) => assert.equal(plot(i).side, i % 2 ? 1 : -1, `layout.py has ${name} across the street`));

const began = performance.now();
for (const [name, check] of Object.entries(checks)) {
  try {
    breaks(name, creates[name]);
    check();
  } catch (error) {
    console.error(`${name}: broken`);
    throw error;
  }
}
console.log(`${Object.keys(checks).length} places hold their rules (${((performance.now() - began) / 1000).toFixed(1)} s)`);

/* npx tsx src/places/warung-pos/sim.check.ts */
import assert from "node:assert/strict";
const test = (name: string, fn: () => void) => {
  fn();
  console.log("ok", name);
};
import { create } from "./sim";
const run = (s: ReturnType<typeof create>, sec: number) => {
  for (let t = 0; t < sec; t += 0.05) s.tick(0.05);
};
test("sells offline, syncs on reconnect", () => {
  const s = create();
  s.act("cut");
  s.act("sell");
  s.act("sell");
  s.act("sell");
  run(s, 5);
  assert.equal(s.state.waiting.length, 3);
  assert.equal(s.state.books.size, 0);
  s.act("plug");
  run(s, 5);
  assert.equal(s.state.waiting.length, 0);
  assert.equal(s.state.books.size, 3);
});
test("a retry never counts a sale twice", () => {
  const s = create();
  s.act("sell");
  run(s, 4);
  s.act("resend");
  run(s, 4);
  s.act("resend");
  run(s, 4);
  assert.equal(s.state.books.size, 1);
  assert.equal(s.state.ignored, 2);
});
test("line cut after the shop wrote it but before the till heard", () => {
  const s = create();
  s.act("sell");
  while (s.state.trip?.phase !== "back") s.tick(0.05);
  s.act("cut");
  assert.equal(s.state.waiting.length, 1);
  assert.equal(s.state.books.size, 1);
  s.act("plug");
  run(s, 5);
  assert.equal(s.state.waiting.length, 0);
  assert.equal(s.state.books.size, 1);
});
test("random bad days never lose or double a sale", () => {
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) {
    const s = create();
    for (let i = 0; i < 60; i++) {
      s.act(["cut", "plug", "sell", "sell", "resend", "nope"][Math.floor(rnd() * 6)]);
      run(s, rnd() * 1.6);
      assert.ok(s.state.books.size <= s.state.rung);
      assert.ok(s.actions().length <= 4);
    }
    s.act("plug");
    run(s, 12);
    assert.equal(s.state.books.size, s.state.rung);
    assert.equal(s.state.waiting.length, 0);
  }
});

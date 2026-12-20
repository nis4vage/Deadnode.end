import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { createOpeningSequence, OPENING_TIMING } from "../opening-sequence.js";

function createFakeTimers() {
  let nextId = 1;
  const timers = new Map();
  return {
    timers,
    setTimeoutFn(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeoutFn(id) {
      timers.delete(id);
    },
    flushNext() {
      const first = timers.entries().next().value;
      if (!first) return null;
      const [id, entry] = first;
      timers.delete(id);
      entry.fn();
      return entry.ms;
    },
  };
}

test("opening sequence holds total darkness for 4.5s, triggers sudden impact, fades to black, and exits once", () => {
  const fake = createFakeTimers();
  const sequence = createOpeningSequence(fake);
  const events = [];

  const started = sequence.start({
    onDarkness: () => events.push("darkness"),
    onImpact: () => events.push("impact"),
    onFadeToBlack: () => events.push("fade-black"),
    onExit: () => events.push("exit"),
    onComplete: () => events.push("complete"),
  });

  assert.equal(started, true);
  assert.deepEqual(events, ["darkness"]);
  assert.equal(sequence.getState().phase, "darkness");
  assert.equal(fake.timers.size, 1);

  // Duplicate start calls while running must be ignored
  assert.equal(sequence.start({ onDarkness: () => events.push("duplicate") }), false);

  const darknessDelay = fake.flushNext();
  assert.equal(darknessDelay, 4500);
  assert.equal(OPENING_TIMING.darknessMs, 4500);
  assert.deepEqual(events, ["darkness", "impact"]);
  assert.equal(sequence.getState().phase, "impact");

  fake.flushNext();
  assert.deepEqual(events, ["darkness", "impact", "fade-black"]);
  assert.equal(sequence.getState().phase, "fade-black");

  fake.flushNext();
  assert.deepEqual(events, ["darkness", "impact", "fade-black", "exit"]);
  assert.equal(sequence.getState().phase, "exit");

  fake.flushNext();
  assert.deepEqual(events, ["darkness", "impact", "fade-black", "exit", "complete"]);
  assert.equal(sequence.getState().phase, "done");
  assert.equal(sequence.getState().completed, true);
  assert.equal(fake.timers.size, 0);

  // Cannot re-trigger once completed
  assert.equal(sequence.start({ onDarkness: () => events.push("replay") }), false);
});

test("opening sequence cancel clears pending timers cleanly", () => {
  const fake = createFakeTimers();
  const sequence = createOpeningSequence(fake);
  const events = [];

  sequence.start({
    onDarkness: () => events.push("darkness"),
    onImpact: () => events.push("impact"),
  });
  assert.equal(fake.timers.size, 1);
  assert.equal(sequence.cancel(), true);
  assert.equal(fake.timers.size, 0);
  assert.deepEqual(events, ["darkness"]);
});

test("opening jumpscare image exists at public/assets/opening-jumpscare.jpg and is wired in index.html", async () => {
  await access(new URL("../public/assets/opening-jumpscare.jpg", import.meta.url));
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes('src="/assets/opening-jumpscare.jpg"'));
  assert.ok(!html.includes('id="intro-gate"'));
});

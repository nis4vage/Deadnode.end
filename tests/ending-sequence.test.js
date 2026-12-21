import test from "node:test";
import assert from "node:assert/strict";
import { createFinalScareSequence, FINAL_SCARE_TIMING } from "../ending-sequence.js";

function createClock() {
  let now = 0;
  let nextId = 0;
  const timers = new Map();

  return {
    setTimer(callback, delay) {
      const id = ++nextId;
      timers.set(id, { callback, at: now + delay });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    advance(milliseconds) {
      const target = now + milliseconds;
      while (true) {
        const due = [...timers.entries()]
          .filter(([, timer]) => timer.at <= target)
          .sort(([, left], [, right]) => left.at - right.at)[0];
        if (!due) break;
        const [id, timer] = due;
        timers.delete(id);
        now = timer.at;
        timer.callback();
      }
      now = target;
    },
    get now() {
      return now;
    },
    get pendingCount() {
      return timers.size;
    },
  };
}

test("final scare holds black, reveals once, then transitions to the ending", () => {
  const clock = createClock();
  const sequence = createFinalScareSequence({
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: () => clock.now,
  });
  const events = [];
  const callbacks = {
    onBlackout: () => events.push(["blackout", clock.now]),
    onReveal: () => events.push(["face", clock.now]),
    onEnding: () => events.push(["ending", clock.now]),
    onComplete: () => events.push(["complete", clock.now]),
  };

  assert.equal(sequence.start(callbacks), true);
  assert.equal(sequence.start(callbacks), false, "an active scare cannot be started a second time");
  assert.deepEqual(events, [["blackout", 0]]);

  assert.ok(
    FINAL_SCARE_TIMING.normal.blackout >= 3000 && FINAL_SCARE_TIMING.normal.blackout <= 4000,
    "normal final scare blackout must hold complete black for 3-4 seconds",
  );
  assert.ok(
    FINAL_SCARE_TIMING.reducedMotion.blackout >= 3000 && FINAL_SCARE_TIMING.reducedMotion.blackout <= 4000,
    "reduced-motion final scare blackout must also hold complete black for 3-4 seconds",
  );

  clock.advance(FINAL_SCARE_TIMING.normal.blackout - 1);
  assert.equal(events.length, 1, "the screen remains black for the full delay");
  clock.advance(1);
  assert.deepEqual(events[1], ["face", FINAL_SCARE_TIMING.normal.blackout]);
  clock.advance(FINAL_SCARE_TIMING.normal.face);
  assert.deepEqual(events[2], ["ending", FINAL_SCARE_TIMING.normal.blackout + FINAL_SCARE_TIMING.normal.face]);
  assert.equal(sequence.active, true, "the ending transition is still completing");
  clock.advance(FINAL_SCARE_TIMING.normal.transition);
  assert.deepEqual(events[3], [
    "complete",
    FINAL_SCARE_TIMING.normal.blackout + FINAL_SCARE_TIMING.normal.face + FINAL_SCARE_TIMING.normal.transition,
  ]);
  assert.equal(sequence.active, false);
  assert.equal(clock.pendingCount, 0);
});

test("reduced-motion timing still holds black and cancellation clears pending timers", () => {
  const clock = createClock();
  const sequence = createFinalScareSequence({
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: () => clock.now,
  });
  const events = [];

  sequence.start({
    reducedMotion: true,
    onBlackout: () => events.push("blackout"),
    onReveal: () => events.push("face"),
    onEnding: () => events.push("ending"),
    onComplete: () => events.push("complete"),
  });
  clock.advance(FINAL_SCARE_TIMING.reducedMotion.blackout);
  assert.deepEqual(events, ["blackout", "face"]);
  assert.equal(sequence.cancel(), true);
  assert.equal(clock.pendingCount, 0);
  clock.advance(5000);
  assert.deepEqual(events, ["blackout", "face"], "cancelled callbacks must not reveal an ending later");
  assert.equal(sequence.active, false);
});

test("pausing a hidden final scare preserves its remaining phase without replaying the reveal", () => {
  const clock = createClock();
  const sequence = createFinalScareSequence({
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    now: () => clock.now,
  });
  const events = [];

  sequence.start({
    onBlackout: () => events.push("blackout"),
    onReveal: () => events.push("reveal"),
    onEnding: () => events.push("ending"),
    onComplete: () => events.push("complete"),
  });
  clock.advance(1200);
  assert.equal(sequence.pause(), true);
  clock.advance(7000);
  assert.deepEqual(events, ["blackout"]);
  assert.equal(sequence.paused, true);

  assert.equal(sequence.resume(), true);
  clock.advance(FINAL_SCARE_TIMING.normal.blackout - 1200 - 1);
  assert.deepEqual(events, ["blackout"]);
  clock.advance(1);
  assert.deepEqual(events, ["blackout", "reveal"]);

  assert.equal(sequence.pause(), true);
  clock.advance(5000);
  assert.deepEqual(events, ["blackout", "reveal"]);
  assert.equal(sequence.resume(), true);
  clock.advance(FINAL_SCARE_TIMING.normal.face + FINAL_SCARE_TIMING.normal.transition);
  assert.deepEqual(events, ["blackout", "reveal", "ending", "complete"]);
  assert.equal(sequence.active, false);
  assert.equal(clock.pendingCount, 0);
});

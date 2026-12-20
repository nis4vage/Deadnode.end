import test from "node:test";
import assert from "node:assert/strict";
import {
  CAMERA_PROFILES,
  CAMERA_VISIT_ANOMALIES,
  createCctvAnimator,
  formatTimestampSeconds,
  getCameraEscalation,
  getCameraVisitAnomalies,
  parseTimestampSeconds,
} from "../cctv-animator.js";
import { t, translateStoryText } from "../i18n.js";

function createFakeTimers() {
  let nextId = 1;
  const timeouts = new Map();
  const intervals = new Map();
  return {
    timeouts,
    intervals,
    setTimeoutFn(fn, ms) {
      const id = nextId++;
      timeouts.set(id, { fn, ms });
      return id;
    },
    clearTimeoutFn(id) {
      timeouts.delete(id);
    },
    setIntervalFn(fn, ms) {
      const id = nextId++;
      intervals.set(id, { fn, ms });
      return id;
    },
    clearIntervalFn(id) {
      intervals.delete(id);
    },
    tickIntervals() {
      for (const entry of [...intervals.values()]) entry.fn();
    },
    flushNextTimeout() {
      const first = timeouts.entries().next().value;
      if (!first) return false;
      const [id, entry] = first;
      timeouts.delete(id);
      entry.fn();
      return true;
    },
  };
}

test("camera profiles match the three supplied reference images and aspect ratios", () => {
  assert.equal(CAMERA_PROFILES["01"].width, 1376);
  assert.equal(CAMERA_PROFILES["01"].height, 768);
  assert.equal(CAMERA_PROFILES["01"].baseTimestamp, "03:51:02");

  assert.equal(CAMERA_PROFILES["02"].width, 1599);
  assert.equal(CAMERA_PROFILES["02"].height, 1200);
  assert.equal(CAMERA_PROFILES["02"].baseTimestamp, "03:14:27");

  assert.equal(CAMERA_PROFILES["03"].width, 1599);
  assert.equal(CAMERA_PROFILES["03"].height, 1200);
  assert.equal(CAMERA_PROFILES["03"].baseTimestamp, "03:22:45");

  assert.equal(formatTimestampSeconds(parseTimestampSeconds("03:51:02") + 1), "03:51:03");
});

test("animator ticks timestamp while running and stops all timers on pause, hide, and stop", () => {
  const timers = createFakeTimers();
  const ticks = [];
  const animator = createCctvAnimator({
    ...timers,
    randomFn: () => 0.5,
  });

  animator.start({
    id: "01",
    stage: 1,
    scare: false,
    onTick: (tick) => ticks.push(tick),
  });

  assert.equal(ticks.length, 1);
  assert.equal(ticks[0].timestamp, "03:51:02");
  assert.equal(timers.intervals.size, 1);
  assert.equal(timers.timeouts.size, 1);

  timers.tickIntervals();
  assert.equal(ticks.at(-1).timestamp, "03:51:03");

  animator.pause();
  assert.equal(animator.getState().paused, true);
  assert.equal(timers.intervals.size, 0);
  assert.equal(timers.timeouts.size, 0);

  animator.resume();
  assert.equal(animator.getState().running, true);
  assert.equal(timers.intervals.size, 1);

  animator.setHidden(true);
  assert.equal(animator.getState().running, false);
  assert.equal(timers.intervals.size, 0);

  animator.setHidden(false);
  assert.equal(animator.getState().running, true);

  animator.stop();
  assert.equal(animator.getState().active, false);
  assert.equal(timers.intervals.size, 0);
  assert.equal(timers.timeouts.size, 0);
});

test("Visit 3 scare sequence progresses through blackout, reveal, and done and cancels cleanly", () => {
  const timers = createFakeTimers();
  const phases = [];
  const animator = createCctvAnimator({
    ...timers,
    randomFn: () => 0.5,
  });

  for (const id of ["01", "02", "03"]) {
    phases.length = 0;
    animator.start({
      id,
      stage: 3,
      scare: true,
      reducedMotion: true, // suppress random glitches so only scare timers run
      onScarePhase: (evt) => phases.push(evt.phase),
    });
    assert.equal(timers.timeouts.size, 1);
    timers.flushNextTimeout();
    assert.deepEqual(phases, ["blackout"]);
    timers.flushNextTimeout();
    assert.deepEqual(phases, ["blackout", "reveal"]);
    timers.flushNextTimeout();
    assert.deepEqual(phases, ["blackout", "reveal", "done"]);
    animator.stop();
  }
});

test("new animated CCTV strings have complete Turkish and English translations", () => {
  for (const key of [
    "server.mediaAnimatedStatus",
    "server.mediaPausedStatus",
    "server.animatedSceneNotice",
  ]) {
    assert.notEqual(t(key, "tr"), key);
    assert.notEqual(t(key, "en"), key);
    assert.notEqual(t(key, "tr"), t(key, "en"));
  }

  for (const source of [
    "CAM_01 // ACCESS TUNNEL & HUB",
    "CAM_02 // B1 STAIRWELL",
    "CAM_03 // WAREHOUSE YARD",
    "Fictional animated CCTV view of the underground access tunnel and CRT computer hub",
    "Fictional animated CCTV view of the abandoned B1 stairwell with fluorescent lighting and EXIT sign",
    "Fictional animated CCTV view of the green night-vision industrial warehouse yard with hanging chains",
    "POWER SURGE // ALL FOUR CRT MONITORS OVERLOAD IN THE HUB.",
    "FLUORESCENT FAILURE // STAIRWELL DROPS TO EMERGENCY EXIT LIGHT.",
    "FLOODLIGHT BLOWOUT // NIGHT-VISION SIGNAL SEIZES ACROSS THE YARD.",
    "FEED PAUSED // PRESS RESUME TO CONTINUE ANIMATED SCENE.",
  ]) {
    assert.notEqual(translateStoryText(source, "tr"), source, source);
    assert.equal(translateStoryText(source, "en"), source);
  }
});

test("all three cameras escalate through 5 distinct horror levels with strict Camera 03 creature isolation", () => {
  const expectedCodes = ["NORMAL", "SUSPICIOUS", "DISTURBING", "DANGEROUS", "CRITICAL"];
  for (let visit = 1; visit <= 6; visit += 1) {
    const esc = getCameraEscalation(visit);
    assert.equal(esc.level, Math.min(5, visit));
    assert.equal(esc.code, expectedCodes[Math.min(4, visit - 1)]);
    assert.equal(esc.visitCount, visit);
  }

  for (const camId of ["01", "02"]) {
    for (let visit = 1; visit <= 6; visit += 1) {
      const events = getCameraVisitAnomalies(camId, visit);
      assert.ok(events.length >= 1);
      assert.ok(events.every((ev) => ev.kind !== "creature"), `Camera ${camId} must never display Camera 03 creature`);
      assert.ok(events.every((ev) => ev.id.startsWith(`${camId}-`)), `Camera ${camId} anomalies must stay camera-specific`);
    }
  }

  for (let visit = 2; visit <= 6; visit += 1) {
    const events = getCameraVisitAnomalies("03", visit);
    assert.ok(events.some((ev) => ev.kind === "creature"), `Camera 03 visit ${visit} includes pale elongated creature progression`);
  }
});

test("within-recording timed anomalies appear at controlled seconds across visits 1-5 and pause/resume preserves timing", () => {
  const timers = createFakeTimers();
  const animator = createCctvAnimator({ ...timers, randomFn: () => 0.5 });

  for (const camId of ["01", "02", "03"]) {
    for (let visit = 1; visit <= 5; visit += 1) {
      const seenAnomalies = [];
      animator.start({
        id: camId,
        stage: Math.min(3, visit),
        visitCount: visit,
        reducedMotion: true,
        onAnomalyChange: (evt) => {
          if (evt.active && evt.anomalyId) seenAnomalies.push(evt.anomalyId);
        },
      });
      assert.equal(seenAnomalies.length, 0);
      for (let sec = 1; sec <= 10; sec += 1) timers.tickIntervals();
      const expectedIds = CAMERA_VISIT_ANOMALIES[camId][visit].map((ev) => ev.id);
      for (const expectedId of expectedIds) {
        assert.ok(seenAnomalies.includes(expectedId), `Camera ${camId} Visit ${visit} triggered ${expectedId}`);
      }

      const beforePause = animator.getState();
      animator.pause();
      assert.equal(animator.getState().visitCount, beforePause.visitCount);
      animator.resume();
      assert.equal(animator.getState().visitCount, beforePause.visitCount);
      animator.stop();
    }
  }
});

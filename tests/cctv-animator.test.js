import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CAMERA_PROFILES,
  CAMERA_VISIT_ANOMALIES,
  createAnomalySchedule,
  createCctvAnimator,
  formatTimestampSeconds,
  getCameraEscalation,
  getCameraVisitAnomalies,
  parseTimestampSeconds,
} from "../cctv-animator.js";
import { getCameraArtwork } from "../camera-artwork.js";
import { t, translateStoryText } from "../i18n.js";

test("Camera 03 scare uses the supplied lower-panel crop asset at its natural aspect ratio", () => {
  const image = readFileSync(new URL("../public/assets/cam03-jumpscare.png", import.meta.url));
  assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(image.readUInt32BE(16), 1375);
  assert.equal(image.readUInt32BE(20), 588);

  const optimizedImage = readFileSync(new URL("../public/assets/cam03-jumpscare.webp", import.meta.url));
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(optimizedImage.toString("ascii", 0, 4), "RIFF");
  assert.equal(optimizedImage.toString("ascii", 8, 12), "WEBP");
  assert.match(html, /id="camera03-scare-image"[^>]*src="\/assets\/cam03-jumpscare\.webp"/);
  assert.match(html, /id="camera03-scare-image"[^>]*width="1375" height="588"/);
});

test("Camera 02 uses the selected original image and updates the stairwell analysis", () => {
  const scene = getCameraArtwork("02");
  const image = readFileSync(new URL("../public/media/dead-node-cam02-selected-original.jpg", import.meta.url));
  const report = readFileSync(new URL("../public/documents/CAMERA_02_SERVER_ANALYSIS.pdf", import.meta.url));
  const review = readFileSync(new URL("../public/documents/CAMERA_02_REVIEW.txt", import.meta.url), "utf8");
  assert.equal(scene.src, "/media/dead-node-cam02-selected-original.jpg");
  assert.equal(scene.cameraId, "02");
  assert.equal(scene.label, "B1 STAIRWELL");
  assert.equal(image.readUInt16BE(0), 0xffd8);
  assert.equal(scene.width, 1599);
  assert.equal(scene.height, 1200);
  assert.equal(report.toString("ascii", 0, 5), "%PDF-");
  assert.match(review, /CAM_02 \/\/ B1 STAIRWELL REVIEW/);
  assert.match(review, /dead-node-cam02-selected-original\.jpg/);
  assert.doesNotMatch(review, /server room|server rack|rack row/i);
});

test("Camera 01 uses the selected original image without changing its source ratio", () => {
  const scene = getCameraArtwork("01");
  const image = readFileSync(new URL("../public/media/dead-node-cam01-selected-original.jpg", import.meta.url));
  assert.equal(scene.src, "/media/dead-node-cam01-selected-original.jpg");
  assert.equal(image.readUInt16BE(0), 0xffd8);
  assert.equal(scene.width, 1376);
  assert.equal(scene.height, 768);
});

test("each recording gets its own shuffled, timed anomaly schedule without changing event identities", () => {
  const events = getCameraVisitAnomalies("02", 2);
  const first = createAnomalySchedule(events, () => 0.1);
  const second = createAnomalySchedule(events, () => 0.9);
  assert.deepEqual(first.map(({ id }) => id).sort(), events.map(({ id }) => id).sort());
  assert.deepEqual(second.map(({ id }) => id).sort(), events.map(({ id }) => id).sort());
  assert.notDeepEqual(first.map(({ id }) => id), second.map(({ id }) => id));
  assert.ok(first.every((event) => event.endSec > event.startSec && event.cycleLengthSeconds === 24));
  for (const schedule of [first, second]) {
    for (let index = 1; index < schedule.length; index += 1) {
      assert.ok(schedule[index].startSec >= schedule[index - 1].endSec);
    }
  }
});

test("Camera 02 stairwell labels preserve its two-visit anomaly identities and evidence key", () => {
  assert.deepEqual(
    Object.values(CAMERA_VISIT_ANOMALIES["02"]).flat().map(({ id }) => id),
    ["02-v1-leds", "02-v1-interference", "02-v1-fan-stop", "02-v2-rack-shift", "02-v2-reflection", "02-v2-electrical-arc", "02-v2-silhouette"],
  );
  assert.equal(CAMERA_VISIT_ANOMALIES["02"][2].find(({ id }) => id === "02-v2-reflection").evidenceId, "CAM02_FALSE_REFLECTION");
  assert.equal(CAMERA_PROFILES["02"].width, 1599);
  assert.equal(CAMERA_PROFILES["02"].height, 1200);
});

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
  assert.equal(CAMERA_PROFILES["01"].width, 960);
  assert.equal(CAMERA_PROFILES["01"].height, 720);
  assert.equal(CAMERA_PROFILES["01"].baseTimestamp, "03:51:02");

  assert.equal(CAMERA_PROFILES["02"].width, 1599);
  assert.equal(CAMERA_PROFILES["02"].height, 1200);
  assert.equal(CAMERA_PROFILES["02"].baseTimestamp, "03:14:27");

  assert.equal(CAMERA_PROFILES["03"].width, 1200);
  assert.equal(CAMERA_PROFILES["03"].height, 900);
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

test("only Camera 03 visit 02 runs the one-time scare sequence", () => {
  const timers = createFakeTimers();
  const phases = [];
  const animator = createCctvAnimator({
    ...timers,
    randomFn: () => 0.5,
  });

  for (const [id, stage] of [["01", 2], ["02", 2], ["03", 1]]) {
    animator.start({
      id,
      stage,
      scare: true,
      reducedMotion: true,
      onScarePhase: (evt) => phases.push(evt.phase),
    });
    assert.deepEqual(phases, [], `${id} stage ${stage} does not scare`);
    assert.equal(animator.getState().scarePending, false);
    animator.stop();
  }

  phases.length = 0;
  animator.start({
    id: "03",
    stage: 2,
    visitCount: 2,
    scare: true,
    reducedMotion: true,
    onScarePhase: (evt) => phases.push(evt.phase),
  });
  assert.equal(animator.getState().scarePending, true);
  assert.equal(timers.timeouts.size, 2, "the tension cue is scheduled ahead of the blackout");
  animator.pause();
  assert.equal(timers.timeouts.size, 0, "pausing before the event clears both pending scare timers");
  animator.resume();
  assert.equal(timers.timeouts.size, 2, "resume schedules the pending event once");
  timers.flushNextTimeout();
  assert.deepEqual(phases, ["tension"]);
  animator.pause();
  assert.deepEqual(phases, ["tension", "cancelled"], "pausing during the build-up cancels its audio cue");
  assert.equal(timers.timeouts.size, 0);
  animator.resume();
  timers.flushNextTimeout();
  assert.deepEqual(phases, ["tension", "cancelled", "tension"]);
  timers.flushNextTimeout();
  assert.deepEqual(phases, ["tension", "cancelled", "tension", "blackout"]);
  timers.flushNextTimeout();
  assert.deepEqual(phases, ["tension", "cancelled", "tension", "blackout", "reveal"]);
  timers.flushNextTimeout();
  assert.deepEqual(phases, ["tension", "cancelled", "tension", "blackout", "reveal", "done"]);
  animator.pause();
  animator.resume();
  assert.deepEqual(phases, ["tension", "cancelled", "tension", "blackout", "reveal", "done"], "pause/resume after the scare does not retrigger it");
  animator.stop();
});

test("new animated CCTV strings have complete Turkish and English translations", () => {
  for (const key of [
    "server.mediaAnimatedStatus",
    "server.mediaPausedStatus",
    "server.animatedSceneNotice",
    "server.level.1",
    "server.level.2",
    "server.cameraTask.01",
    "server.cameraTask.02",
    "server.cameraTask.03",
    "server.cameraEvidence.01",
    "server.cameraEvidence.02",
    "server.cameraEvidence.03",
    "server.cameraEvidence.contact",
    "server.investigationTasks",
    "server.evidenceTracker",
    "server.taskStatus.active",
    "server.taskStatus.complete",
    "server.task.personnel",
    "server.task.firstFeeds",
    "server.task.compareReports",
    "server.task.criticalRevisits",
    "server.task.cameraRecords",
    "server.task.incidentRoute",
    "server.task.entityContact",
    "server.task.entityRecords",
    "server.evidence.label.01",
    "server.evidence.label.02",
    "server.evidence.label.03",
    "server.evidence.label.contact",
  ]) {
    assert.notEqual(t(key, "tr"), key);
    assert.notEqual(t(key, "en"), key);
    assert.notEqual(t(key, "tr"), t(key, "en"));
  }

  for (const source of [
    "CAM_01 // SERVICE CORRIDOR",
    "CAM_02 // B1 STAIRWELL",
    "CAM_03 // WAREHOUSE YARD",
    "Fictional animated CCTV view down a dark industrial service corridor",
    "Fictional animated CCTV view of the B1 stairwell and access landing",
    "Fictional animated CCTV view of the green night-vision industrial warehouse yard with hanging chains",
    "VISIT 01 // SUSPICIOUS",
    "VISIT 02 // CRITICAL",
    "CAM_01 // A THREATENING SILHOUETTE HOLDS AT THE FAR END OF THE CORRIDOR.",
    "CAM_02 // ELECTRICAL ARC DETECTED ABOVE THE ACCESS LANDING.",
    "CAM_03 // UNKNOWN ENTITY BREACH // PLAYBACK RECOVERED.",
    "FEED PAUSED // PRESS RESUME TO CONTINUE ANIMATED SCENE.",
  ]) {
    assert.notEqual(translateStoryText(source, "tr"), source, source);
    assert.equal(translateStoryText(source, "en"), source);
  }
});

test("all cameras have only two visit levels and strict Camera 03 creature isolation", () => {
  const expectedCodes = ["SUSPICIOUS", "CRITICAL"];
  for (let visit = 1; visit <= 5; visit += 1) {
    const esc = getCameraEscalation(visit);
    const cappedVisit = Math.min(2, visit);
    assert.equal(esc.level, cappedVisit);
    assert.equal(esc.code, expectedCodes[cappedVisit - 1]);
    assert.equal(esc.visitCount, cappedVisit);
  }

  for (const camId of ["01", "02"]) {
    assert.deepEqual(Object.keys(CAMERA_VISIT_ANOMALIES[camId]), ["1", "2"]);
    for (let visit = 1; visit <= 5; visit += 1) {
      const events = getCameraVisitAnomalies(camId, visit);
      assert.ok(events.length >= 1);
      assert.ok(events.every((ev) => ev.kind !== "creature"), `Camera ${camId} must never display Camera 03 creature`);
      assert.ok(events.every((ev) => ev.id.startsWith(`${camId}-`)), `Camera ${camId} anomalies must stay camera-specific`);
    }
  }

  assert.deepEqual(Object.keys(CAMERA_VISIT_ANOMALIES["03"]), ["1", "2"]);
  assert.equal(getCameraVisitAnomalies("03", 1).some((event) => event.kind === "creature"), true);
  for (let visit = 2; visit <= 5; visit += 1) {
    const events = getCameraVisitAnomalies("03", visit);
    assert.ok(events.some((ev) => ev.kind === "creature"), `Camera 03 visit ${visit} includes pale elongated creature progression`);
    assert.deepEqual(events, getCameraVisitAnomalies("03", 2), "revisits after the cap repeat critical events without a new stage");
  }
});

test("within-recording anomalies appear at controlled seconds for both visits; replay caps at critical", () => {
  const timers = createFakeTimers();
  const animator = createCctvAnimator({ ...timers, randomFn: () => 0.5 });

  for (const camId of ["01", "02", "03"]) {
    for (let visit = 1; visit <= 2; visit += 1) {
      const seenAnomalies = [];
      animator.start({
        id: camId,
        stage: visit,
        visitCount: visit,
        reducedMotion: true,
        onAnomalyChange: (evt) => {
          if (evt.active && evt.anomalyId) seenAnomalies.push(evt.anomalyId);
        },
      });
      assert.equal(seenAnomalies.length, 0);
      for (let sec = 1; sec <= 21; sec += 1) timers.tickIntervals();
      const expectedIds = CAMERA_VISIT_ANOMALIES[camId][visit].map((ev) => ev.id);
      for (const expectedId of expectedIds) {
        assert.ok(seenAnomalies.includes(expectedId), `Camera ${camId} Visit ${visit} triggered ${expectedId}`);
      }

      const beforePause = animator.getState();
      animator.pause();
      assert.equal(animator.getState().visitCount, beforePause.visitCount);
      animator.resume();
      assert.equal(animator.getState().visitCount, beforePause.visitCount);
      assert.equal(animator.getState().escalationLevel, visit);
      animator.stop();
    }
  }
});

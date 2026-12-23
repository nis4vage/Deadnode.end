import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  AUDIO_RECORDINGS,
  VIDEO_RECORDINGS,
  CONSOLE_STORAGE_KEY,
  createConsoleState,
  getAvailableAudioRecordings,
  formatLogRows,
  getFileManagerEntries,
  getFileViewerApplication,
  getSignalNoise,
  getSignalTuningFeedback,
  getTransmissionMessages,
  isSignalCarrierLocked,
  loadConsoleState,
  normalizeConsoleState,
  recordConsoleAnomaly,
  recordAudioRecordingPlayed,
  recordSignalFinding,
  recordTransmissionRead,
  saveConsoleState,
  updateSignalTuning,
} from "../console-systems.js";

function storageWith(value = null) {
  const data = new Map(value === null ? [] : [[CONSOLE_STORAGE_KEY, value]]);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, content) => data.set(key, content),
  };
}

test("console findings, signal settings, and read messages persist without altering old story saves", () => {
  const storage = storageWith();
  let state = createConsoleState();
  state = updateSignalTuning(state, { cameraId: "02", frequency: 417, gain: 79 });
  state = recordSignalFinding(state, "02");
  state = recordTransmissionRead(state, "carrier-lock");
  state = recordConsoleAnomaly(state, {
    id: "CAM02:signal-rack-carrier",
    cameraId: "02",
    timestamp: "03:14:32",
    label: "Handrail return carrier",
    source: "signal",
  });
  assert.equal(saveConsoleState(state, storage), true);

  const loaded = loadConsoleState(storage);
  assert.equal(loaded.available, true);
  assert.deepEqual(loaded.state.signalFindings, ["02"]);
  assert.deepEqual(loaded.state.readTransmissions, ["carrier-lock"]);
  assert.equal(loaded.state.signalTuning.frequency, 417);
  assert.equal(loaded.state.anomalies.length, 1);
  assert.equal(storage.getItem("dead-node-story-v1"), null);
});

test("corrupt and legacy console data normalize safely without invented findings", () => {
  const corrupted = loadConsoleState(storageWith("{broken"));
  assert.deepEqual(corrupted.state, createConsoleState());
  const legacy = normalizeConsoleState({ anomalies: "bad", readTransmissions: ["fake"], signalFindings: ["09"] });
  assert.deepEqual(legacy.anomalies, []);
  assert.deepEqual(legacy.readTransmissions, []);
  assert.deepEqual(legacy.signalFindings, []);
});

test("anomaly and transmission records are idempotent and bounded", () => {
  const first = recordConsoleAnomaly(createConsoleState(), {
    id: "CAM01:door-shift",
    cameraId: "01",
    label: "Door changed position",
    timestamp: "03:51:12",
  });
  const second = recordConsoleAnomaly(first, {
    id: "CAM01:door-shift",
    cameraId: "01",
    label: "Duplicate",
  });
  assert.equal(second.anomalies.length, 1);
  assert.equal(recordTransmissionRead(second, "node-buffer").readTransmissions.length, 1);
  assert.deepEqual(recordTransmissionRead(second, "untrusted-id").readTransmissions, []);
});

test("archive recordings are unique, real media files accessible from the start with persisted listen state", () => {
  assert.equal(AUDIO_RECORDINGS.length, 5);
  assert.equal(new Set(AUDIO_RECORDINGS.map(({ src }) => src)).size, AUDIO_RECORDINGS.length);
  assert.ok(AUDIO_RECORDINGS.every(({ src, source }) => src.startsWith("/audio/recordings/original/") && !/CAM_0[123].*(MIC|AMBIENCE)/i.test(source)));

  const allRecordingIds = AUDIO_RECORDINGS.map(({ id }) => id);
  for (const storyState of [
    { gameStarted: false, cameraViews: [], cameraEvidence: [] },
    { gameStarted: true, cameraViews: [], cameraEvidence: [] },
    { gameStarted: true, cameraViews: ["01"], cameraEvidence: [] },
  ]) {
    assert.deepEqual(
      getAvailableAudioRecordings(storyState, createConsoleState())
        .filter(({ unlocked }) => unlocked)
        .map(({ id }) => id),
      allRecordingIds,
    );
  }

  const listened = recordAudioRecordingPlayed(
    normalizeConsoleState({ playedAudioRecordings: ["REC-001", "REC-003"] }),
    "ORIGINAL-AUD-001",
  );
  const withOriginal = recordAudioRecordingPlayed(listened, "ORIGINAL-AUD-001");
  const repeated = recordAudioRecordingPlayed(withOriginal, "ORIGINAL-AUD-001");
  assert.deepEqual(repeated.playedAudioRecordings, ["REC-001", "REC-003", "ORIGINAL-AUD-001"]);
  const storage = storageWith(JSON.stringify(withOriginal));
  assert.deepEqual(loadConsoleState(storage).state.playedAudioRecordings, ["REC-001", "REC-003", "ORIGINAL-AUD-001"]);
  assert.deepEqual(
    normalizeConsoleState({ readTransmissions: ["node-buffer"] }).playedAudioRecordings,
    [],
    "older console saves remain valid without archive listen fields",
  );
});

test("user-supplied audio and video catalogs point to distinct original media in public assets", () => {
  const originalAudio = AUDIO_RECORDINGS;
  assert.equal(originalAudio.length, 5);
  assert.ok(originalAudio.every(({ src }) => !/\/rec-00[1-4]-/.test(src)));
  assert.deepEqual(originalAudio.map(({ durationSeconds }) => Math.round(durationSeconds)), [9, 41, 28, 12, 11]);
  assert.equal(new Set(AUDIO_RECORDINGS.map(({ src }) => src)).size, AUDIO_RECORDINGS.length);
  for (const recording of originalAudio) {
    const diskPath = path.join(process.cwd(), "public", recording.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `missing original audio: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 50_000);
  }

  assert.equal(VIDEO_RECORDINGS.length, 4);
  assert.deepEqual(VIDEO_RECORDINGS.map(({ durationSeconds }) => Math.round(durationSeconds)), [63, 15, 28, 30]);
  assert.equal(new Set(VIDEO_RECORDINGS.map(({ src }) => src)).size, VIDEO_RECORDINGS.length);
  assert.ok(VIDEO_RECORDINGS.every(({ fileName }) => fileName.endsWith(".mp4")));
  for (const recording of VIDEO_RECORDINGS) {
    const diskPath = path.join(process.cwd(), "public", recording.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `missing original video: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 200_000);
  }
});

test("file manager lists only immediate folders and files and supports search", () => {
  const docs = [
    { fileName: "A.log", title: "Runtime", folder: "SYSTEM / RUNTIME" },
    { fileName: "B.pdf", title: "Incident", folder: "INCIDENTS" },
    { fileName: "C.txt", title: "Memo", folder: "PERSONNEL" },
  ];
  const root = getFileManagerEntries(docs);
  assert.deepEqual(root.filter((entry) => entry.kind === "folder").map((entry) => entry.name), ["INCIDENTS", "PERSONNEL", "SYSTEM"]);
  const system = getFileManagerEntries(docs, ["SYSTEM"]);
  assert.deepEqual(system.map((entry) => entry.name), ["RUNTIME"]);
  const runtime = getFileManagerEntries(docs, ["SYSTEM", "RUNTIME"]);
  assert.equal(runtime[0].document.fileName, "A.log");
  assert.equal(getFileManagerEntries(docs, [], "incident")[0].document.fileName, "B.pdf");
});

test("file types open in their matching workstation programs and LOG lines are numbered", () => {
  assert.equal(getFileViewerApplication("TXT"), "NOTEPAD // READ-ONLY");
  assert.equal(getFileViewerApplication("LOG"), "EVENT LOG VIEWER");
  assert.equal(getFileViewerApplication("IMAGE"), "FRAME VIEWER");
  assert.equal(getFileViewerApplication("PDF"), "PERSONNEL RECORDS");
  assert.deepEqual(formatLogRows("03:17:08 // power bus anomaly\nbuffer opened"), [
    { lineNumber: "001", content: "03:17:08 // power bus anomaly" },
    { lineNumber: "002", content: "buffer opened" },
  ]);
});

test("signal tuner changes noise and reveals only within the camera channel target", () => {
  assert.equal(isSignalCarrierLocked("02", 417, 72), true);
  assert.equal(isSignalCarrierLocked("02", 417, 71), false);
  assert.equal(isSignalCarrierLocked("01", 417, 100), false);
  assert.ok(getSignalNoise("02", 417, 20) > getSignalNoise("02", 417, 80));
  assert.equal(getSignalNoise("02", 417, 80, true), 0);
  const tuned = updateSignalTuning(createConsoleState(), { cameraId: "02", frequency: 2000, gain: -4 });
  assert.deepEqual(tuned.signalTuning, { cameraId: "02", frequency: 1000, gain: 0 });
  assert.equal(getSignalTuningFeedback("02", 417, 60), "workspace.signalFeedback.raiseGain");
  assert.equal(getSignalTuningFeedback("02", 400, 80, 75), "workspace.signalFeedback.noiseFalling");
});

test("transmissions appear only after their story conditions and can be read once", () => {
  const early = getTransmissionMessages({ gameStarted: true, cameraViews: [], cameraEvidence: [], camera03ScarePlayed: false }, createConsoleState());
  assert.deepEqual(early.map(({ id }) => id), ["node-buffer"]);
  const afterCameras = getTransmissionMessages({
    gameStarted: true,
    cameraViews: ["01", "02"],
    cameraEvidence: [],
    camera03ScarePlayed: false,
  }, createConsoleState());
  assert.ok(afterCameras.some(({ id }) => id === "rack-return"));
  const readState = recordTransmissionRead(createConsoleState(), "rack-return");
  const afterRead = getTransmissionMessages({
    gameStarted: true,
    cameraViews: ["01", "02"],
    cameraEvidence: [],
    camera03ScarePlayed: false,
  }, readState);
  assert.equal(afterRead.find(({ id }) => id === "rack-return").read, true);
});

test("new investigation deductions reveal existing channel messages while legacy saves keep old access", () => {
  const puzzleAwareStory = {
    gameStarted: true,
    cameraViews: ["01", "02", "03"],
    cameraEvidence: ["CAM03_ENTITY_CONTACT"],
    camera03ScarePlayed: true,
    investigationPuzzles: {
      version: 1,
      personnelDiscrepancySolved: false,
      cameraOrderSolved: false,
      routeLoopSolved: false,
    },
  };
  const messagesFor = (story) => getTransmissionMessages(story, createConsoleState()).map(({ id }) => id);
  let messages = messagesFor(puzzleAwareStory);
  assert.ok(!messages.includes("corridor-echo"));
  assert.ok(!messages.includes("rack-return"));
  assert.ok(!messages.includes("contact-reply"));

  messages = messagesFor({
    ...puzzleAwareStory,
    investigationPuzzles: { ...puzzleAwareStory.investigationPuzzles, personnelDiscrepancySolved: true },
  });
  assert.ok(messages.includes("corridor-echo"));
  assert.ok(!messages.includes("rack-return"));

  messages = messagesFor({
    ...puzzleAwareStory,
    investigationPuzzles: {
      ...puzzleAwareStory.investigationPuzzles,
      personnelDiscrepancySolved: true,
      cameraOrderSolved: true,
    },
  });
  assert.ok(messages.includes("rack-return"));
  assert.ok(!messages.includes("contact-reply"));

  messages = messagesFor({
    ...puzzleAwareStory,
    investigationPuzzles: { ...puzzleAwareStory.investigationPuzzles, routeLoopSolved: true },
  });
  assert.ok(messages.includes("contact-reply"));

  const legacy = {
    gameStarted: true,
    cameraViews: ["01", "02", "03"],
    cameraEvidence: ["CAM03_ENTITY_CONTACT"],
    camera03ScarePlayed: true,
  };
  for (const id of ["corridor-echo", "rack-return", "contact-reply"]) {
    assert.ok(messagesFor(legacy).includes(id), `legacy message remains visible: ${id}`);
  }
});

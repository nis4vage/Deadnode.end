import test from "node:test";
import assert from "node:assert/strict";
import {
  createStoryState,
  getInvestigationTasks,
  getCurrentChapter,
  getEndingEvidenceContext,
  getInvestigationPuzzleProgress,
  getInvestigationPuzzleStatuses,
  getNextObjective,
  getPendingSignalActions,
  getPendingStoryActions,
  hasArchiveDocumentBeenRead,
  canOpenCamera03,
  loadStoryState,
  normalizeStoryState,
  processServerCommand,
  recordCameraScarePlayed,
  recordCamera03ScarePlayed,
  recordCameraEvidence,
  recordFinalScareCompleted,
  recordFinalScareReveal,
  recordFinalScareStarted,
  recordArchiveDocumentOpened,
  recordArchiveDocumentRead,
  recordInvestigationCarrierLock,
  recordInvestigationSpectrumSample,
  saveStoryStateWithStatus,
  submitInvestigationPuzzleAnswer,
  saveStoryState,
  SECRET_FILES,
  STORY_CLUES,
  STORY_STORAGE_KEY,
} from "../server-story.js";
import {
  ARCHIVE_DOCUMENTS,
  VISIBLE_ARCHIVE_DOCUMENT_IDS,
  getArchiveDocumentForStoryFile,
} from "../document-archive.js";

function run(state, command) {
  return processServerCommand(state, command);
}

function advance(state, ...commands) {
  let result;
  for (const command of commands) {
    if (/^READ /i.test(command)) {
      state = openStoryFile(state, command.slice(5).trim());
      result = { state };
    } else {
      result = run(state, command);
      state = result.state;
    }
  }
  return { state, result };
}

function startGame() {
  return run(createStoryState(), "START INVESTIGATION").state;
}

function readArchiveDocuments(state, ...ids) {
  return ids.reduce((current, id) => {
    const opened = recordArchiveDocumentOpened(current, id);
    return recordArchiveDocumentRead(opened, id);
  }, state);
}

function openStoryFile(state, storyFile) {
  const normalized = String(storyFile).toUpperCase();
  const document = ARCHIVE_DOCUMENTS.find((entry) =>
    entry.storyFile?.toUpperCase() === normalized
    || entry.fileName.replace(/\.[^.]+$/, "").toUpperCase() === normalized,
  ) ?? getArchiveDocumentForStoryFile(storyFile);
  if (!document) return state;
  const opened = recordArchiveDocumentOpened(state, document.id);
  return run(opened, `READ ${document.fileName}`).state;
}

function advanceToIncident(state) {
  if (!state.readDocumentIds.includes("personnel-disappearance")) state = openStoryFile(state, "PERSONNEL_DISAPPEARANCE");
  if (!state.choices.nisa) state = run(state, "CHOOSE TRUST NISA").state;
  for (const id of ["01", "02"]) {
    if (!state.cameraViews.includes(id)) state = run(state, `CAMERA ${id}`).state;
  }
  for (const [cameraId, evidenceId] of [
    ["01", "CAM01_RELOCATED_SHADOW"],
    ["02", "CAM02_FALSE_REFLECTION"],
  ]) {
    if (state.cameraVisitCounts[cameraId] < 2) state = run(state, `CAMERA ${cameraId}`).state;
    state = recordCameraEvidence(state, evidenceId);
  }
  if (!state.readDocumentIds.includes("surveillance-log-004")) {
    state = openStoryFile(state, "SURVEILLANCE_LOG_004");
  }
  return state;
}

function reachMirrorMap(state) {
  state = advanceToIncident(state);
  state = run(state, "TRACE").state;
  return openStoryFile(state, "MIRROR_MAP");
}

function stateAtCamera03FirstVisit({ nisa = "TRUST NISA" } = {}) {
  let state = openStoryFile(startGame(), "PERSONNEL_DISAPPEARANCE");
  state = run(state, `CHOOSE ${nisa}`).state;
  state = advanceToIncident(state);
  state = run(state, "TRACE").state;
  state = openStoryFile(state, "MIRROR_MAP");
  return run(state, "CAMERA 03").state;
}

function unlockEndingPath({
  nisa = "TRUST NISA",
  evidence = "PRESERVE FOOTAGE",
  signal = nisa === "REPORT NISA" ? "SEVER LINK" : "FOLLOW SIGNAL",
} = {}) {
  let state = stateAtCamera03FirstVisit({ nisa, signal });
  state = run(state, "CAMERA 03").state;
  state = recordCameraEvidence(state, "CAM03_POSITION_SHIFT", { timestamp: "03:22:55" });
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  state = run(state, `CHOOSE ${signal}`).state;
  state = run(state, `CHOOSE ${evidence}`).state;
  return state;
}

test("HELP and START explain and begin a fictional investigation", () => {
  const help = run(createStoryState(), "HELP");
  const helpText = help.lines.map(({ text }) => text).join(" ");
  for (const command of ["HELP", "FILES", "STATUS", "CAMERA", "READ", "CHOOSE", "ABORT CONNECTION", "EXIT"]) {
    assert.match(helpText, new RegExp(command));
  }
  assert.doesNotMatch(helpText, /TRACE/);
  assert.match(helpText, /fictional simulations/i);
  assert.equal(help.state.gameStarted, false);

  const started = run(help.state, "START INVESTIGATION");
  assert.equal(started.state.gameStarted, true);
  assert.match(started.lines.map(({ text }) => text).join(" "), /SESSION 57 IS LISTENING/);
  assert.doesNotMatch(run(started.state, "HELP").lines.map(({ text }) => text).join(" "), /AVAILABLE:.*TRACE/);
  assert.match(run(advanceToIncident(started.state), "HELP").lines.map(({ text }) => text).join(" "), /AVAILABLE:.*TRACE/);
});

test("FILES exposes only the selected real story documents without changing progress", () => {
  assert.equal(SECRET_FILES.length, 6, "legacy record IDs remain available for save normalization");
  assert.equal(STORY_CLUES.length, 6);
  const state = startGame();
  const files = run(state, "FILES");
  assert.equal(files.openArchive, true);
  assert.equal(files.showPersonalPhoto, undefined);
  assert.deepEqual(VISIBLE_ARCHIVE_DOCUMENT_IDS, [
    "personnel-disappearance",
    "surveillance-log-004",
    "mirror-map",
  ]);
  assert.match(files.lines.map(({ text: row }) => row).join(" "), /THREE STORY DOCUMENTS AND ONE SEPARATE PERSONAL FILE/);
  for (const document of ARCHIVE_DOCUMENTS.filter(({ id }) => VISIBLE_ARCHIVE_DOCUMENT_IDS.includes(id))) {
    assert.ok(document.path);
  }
  for (const name of ["BOOT.LOG.txt", "NISA.MEMO.txt", "CAM_INDEX.html", "INCIDENT_57.txt", "LAST_PACKET.txt"]) {
    assert.ok(!VISIBLE_ARCHIVE_DOCUMENT_IDS.includes(ARCHIVE_DOCUMENTS.find((document) => document.fileName === name)?.id));
    assert.match(run(state, `READ ${name}`).lines[0].text, /FILE NOT FOUND/);
  }
  assert.deepEqual(state.readDocumentIds, []);
  assert.deepEqual(state.cameraDiscoveries, []);
  assert.match(getNextObjective(state), /PERSONNEL_DISAPPEARANCE\.pdf/);
});

test("file access is available before story review, but MIRROR_MAP keeps its camera, log, TRACE, and Nisa prerequisites", () => {
  let state = startGame();
  const openedMap = recordArchiveDocumentOpened(state, "mirror-map");
  assert.equal(canOpenCamera03(openedMap), false, "opening the asset must not unlock CAMERA 03");
  assert.match(run(state, "READ MIRROR_MAP").lines[0].text, /OPEN MIRROR_MAP\.txt IN THE FILE EXPLORER/);
  assert.match(run(openedMap, "READ MIRROR_MAP").lines[0].text, /STORY REVIEW WAITS FOR: CAPTURE BOTH/);
  state = advanceToIncident(openedMap);
  state = run(state, "TRACE").state;
  assert.match(run(state, "READ MIRROR_MAP").lines.map(({ text }) => text).join(" "), /MIRROR_MAP \/\/ ROUTE TABLE/);
  state = run(state, "READ MIRROR_MAP").state;
  assert.equal(canOpenCamera03(state), true);
  assert.equal(state.choices.signal, null, "reading MIRROR_MAP must precede the Tracking decision");
});

test("MIRROR_MAP review and CAMERA 03 commands stay visible at their real progression stages", () => {
  let state = advanceToIncident(startGame());
  state = run(state, "TRACE").state;
  state = recordArchiveDocumentOpened(state, "mirror-map");

  assert.deepEqual(getPendingStoryActions(state), [{
    label: "READ MIRROR_MAP.txt",
    command: "READ MIRROR_MAP.txt",
  }]);
  assert.equal(canOpenCamera03(state), false, "opening the document alone must not unlock the camera");

  state = run(state, "READ MIRROR_MAP.txt").state;
  assert.equal(hasArchiveDocumentBeenRead(state, "mirror-map"), true);
  assert.equal(canOpenCamera03(state), true);
  assert.deepEqual(getPendingStoryActions(state), [{
    label: "CAMERA 03",
    command: "CAMERA 03",
  }]);

  state = run(state, "CAMERA 03").state;
  assert.deepEqual(getPendingStoryActions(state), [{
    label: "CAMERA 03",
    command: "CAMERA 03",
  }], "the existing camera command remains available for its critical second visit");
});

test("signal-route correction appears after the CAMERA 03 contact without relocking MIRROR_MAP", () => {
  let state = stateAtCamera03FirstVisit({ nisa: "TRUST NISA" });
  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  assert.equal(canOpenCamera03(state), true);
  assert.equal(hasArchiveDocumentBeenRead(state, "mirror-map"), true);
  assert.deepEqual(getPendingStoryActions(state).map(({ command }) => command), [
    "CHOOSE FOLLOW SIGNAL",
    "CHOOSE SEVER LINK",
  ]);
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.deepEqual(getPendingStoryActions(state), [{
    label: "FOLLOW SIGNAL",
    command: "CHOOSE FOLLOW SIGNAL",
  }]);
});

test("CAMERA menu and three recordings count unique views and repeat visits", () => {
  assert.match(run(createStoryState(), "CAMERA").lines[0].text, /SEALED/);
  let state = startGame();
  const menu = run(state, "CAMERA");
  assert.equal(menu.actions.length, 3);
  assert.equal(menu.actions.find(({ command }) => command === "CAMERA 03").disabled, true);
  assert.match(run(state, "CAMERA 03").lines[0].text, /READ MIRROR_MAP\.txt IN FILES FIRST/);
  for (const id of ["01", "02"]) {
    const result = run(state, `CAMERA ${id}`);
    assert.equal(result.camera.id, id);
    assert.equal(result.camera.firstView, true);
    assert.match(result.lines[1].text, /STATIC REFERENCE FRAME/);
    assert.match(result.lines[1].text, /NO CCTV VIDEO ASSET/);
    state = result.state;
  }
  state = stateAtCamera03FirstVisit();
  assert.equal(state.cameraVisitCounts["03"], 1);
  const revisit = run(state, "CAMERA 02");
  assert.equal(revisit.camera.firstView, false);
  assert.equal(revisit.camera.visitCount, 2);
  assert.deepEqual(revisit.state.cameraDiscoveries, ["01", "02", "03"]);
  assert.deepEqual(revisit.state.cameraViews, ["01", "02", "03"]);
  assert.equal(revisit.state.cameraVisitCounts["02"], 2);
  assert.equal(revisit.state.storyClues.length, STORY_CLUES.length);
  assert.match(run(state, "CAMERA 99").lines[0].text, /COMMAND NOT RECOGNIZED/);
});

test("each camera caps at two visits, replay stays critical, and only CAM_03 can scare", () => {
  let earlyState = openStoryFile(startGame(), "PERSONNEL_DISAPPEARANCE");
  earlyState = run(earlyState, "CHOOSE TRUST NISA").state;
  for (const id of ["01", "02"]) {
    const firstVisit = run(earlyState, `CAMERA ${id}`);
    assert.equal(firstVisit.camera.firstView, true);
    earlyState = firstVisit.state;
    const secondVisit = run(earlyState, `CAMERA ${id}`);
    earlyState = secondVisit.state;
    assert.equal(secondVisit.camera.stage, 2);
    assert.equal(secondVisit.camera.visitCount, 2);
    assert.equal(secondVisit.camera.scare, false);
    assert.ok(secondVisit.camera.anomaly);

    const replay = run(earlyState, `CAMERA ${id}`);
    earlyState = replay.state;
    assert.equal(replay.camera.stage, 2);
    assert.equal(replay.camera.visitCount, 2, "replay after visit two does not increase the saved count");
    assert.equal(earlyState.cameraVisitCounts[id], 2);
    assert.equal(replay.camera.scare, false);
  }

  let state = stateAtCamera03FirstVisit();
  const clueCountBeforeRevisits = state.storyClues.length;
  assert.equal(state.cameraVisitCounts["03"], 1);
  const secondVisit = run(state, "CAMERA 03");
  state = secondVisit.state;
  assert.equal(secondVisit.camera.stage, 2);
  assert.equal(secondVisit.camera.visitCount, 2);
  assert.equal(secondVisit.camera.scare, true);
  const replay = run(state, "CAMERA 03");
  assert.equal(replay.camera.stage, 2);
  assert.equal(replay.camera.visitCount, 2);
  assert.equal(replay.camera.scare, true, "playback remains eligible until the one-time event is recorded");
  state = recordCamera03ScarePlayed(state);
  assert.equal(run(state, "CAMERA 03").camera.scare, false, "the completed special scare does not replay");
  assert.equal(state.storyClues.length, clueCountBeforeRevisits, "repeat visits do not duplicate camera clues");
});

test("new camera evidence is unique, independent from ending clues, and persistent", () => {
  let evidenceState = startGame();
  evidenceState = recordCameraEvidence(evidenceState, "CAM01_RELOCATED_SHADOW");
  evidenceState = recordCameraEvidence(evidenceState, "CAM01_RELOCATED_SHADOW");
  evidenceState = recordCameraEvidence(evidenceState, "NOT_REAL_EVIDENCE");
  evidenceState = recordCameraEvidence(evidenceState, "CAM02_FALSE_REFLECTION");
  assert.deepEqual(evidenceState.cameraEvidence, ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"]);
  assert.deepEqual(evidenceState.storyClues, [], "optional camera evidence does not alter ending prerequisites");

  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  let state = run(stateAtCamera03FirstVisit(), "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  assert.equal(saveStoryState(state, storage), true);
  const loaded = loadStoryState(storage);
  assert.deepEqual(loaded.state.cameraEvidence, state.cameraEvidence);
  assert.equal(loaded.state.camera03ScarePlayed, true);
  assert.deepEqual(normalizeStoryState({ cameraVisitCounts: { "01": 100, "02": 3, "03": -4 } }).cameraVisitCounts, {
    "01": 2, "02": 2, "03": 0,
  });
});

test("CAM_03 requires the actual MIRROR_MAP file read, while legacy saves keep prior access", () => {
  const currentSaveWithStoryFlagOnly = normalizeStoryState({
    ...createStoryState(),
    gameStarted: true,
    discoveredFiles: ["MIRROR_MAP"],
  });
  assert.equal(canOpenCamera03(currentSaveWithStoryFlagOnly), false);
  assert.match(run(currentSaveWithStoryFlagOnly, "CAMERA 03").lines[0].text, /CAMERA_03 IS SEALED/);

  const legacySave = normalizeStoryState({
    gameStarted: true,
    discoveredFiles: ["MIRROR_MAP"],
    cameraViews: ["01", "02"],
  });
  assert.equal(canOpenCamera03(legacySave), true, "old saves that already read MIRROR_MAP retain the access they had");

  const savedEarlyTrace = normalizeStoryState({
    gameStarted: true,
    traceVisited: true,
    choices: { signal: "follow" },
    choiceHistory: [{ key: "signal", value: "follow" }],
  });
  const sealedRepeat = run(savedEarlyTrace, "TRACE");
  assert.equal(sealedRepeat.state.traceVisited, true, "saved TRACE progress is not erased");
  assert.equal(sealedRepeat.state.choices.signal, "follow", "saved signal decisions are not erased");
  assert.deepEqual(getPendingSignalActions(sealedRepeat.state), []);
});

test("investigation tasks derive persistent completion from visits, documents, and contact evidence", () => {
  let state = stateAtCamera03FirstVisit();
  const taskStatus = (current) => Object.fromEntries(
    getInvestigationTasks(current).map((task) => [task.id, task.status]),
  );
  let statuses = taskStatus(state);
  assert.equal(statuses.personnel, "complete");
  assert.equal(statuses["first-feeds"], "complete");
  assert.equal(statuses["critical-revisits"], "complete");
  assert.equal(statuses["camera-records"], "complete");
  assert.equal(statuses["mirror-route"], "complete");
  assert.equal(statuses["entity-contact"], "active");

  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:53" });
  statuses = taskStatus(state);
  assert.equal(statuses["entity-contact"], "complete");
  const taskDocumentIds = getInvestigationTasks(state).flatMap((task) => task.requiredDocumentIds ?? []);
  assert.ok(taskDocumentIds.every((id) => ["personnel-disappearance", "surveillance-log-004", "mirror-map"].includes(id)));
});

test("FILE EXPLORER tasks point to available, independently readable story documents", () => {
  let state = openStoryFile(startGame(), "PERSONNEL_DISAPPEARANCE");
  const objectives = [getNextObjective(state)];
  assert.match(getNextObjective(state), /TRUST NISA or REPORT NISA/);
  state = run(state, "CHOOSE TRUST NISA").state;
  state = run(state, "CAMERA 01").state;
  state = run(state, "CAMERA 02").state;
  state = run(state, "CAMERA 01").state;
  state = recordCameraEvidence(state, "CAM01_RELOCATED_SHADOW");
  state = run(state, "CAMERA 02").state;
  state = recordCameraEvidence(state, "CAM02_FALSE_REFLECTION");
  objectives.push(getNextObjective(state));
  assert.match(getNextObjective(state), /SURVEILLANCE_LOG_004\.log/);
  state = recordArchiveDocumentOpened(state, "surveillance-log-004");
  assert.match(getNextObjective(state), /SURVEILLANCE_LOG_004\.log/, "opening a file alone must not complete the story task");
  state = run(state, "READ SURVEILLANCE_LOG_004.log").state;
  objectives.push(getNextObjective(state));
  assert.match(getNextObjective(state), /Run TRACE/);
  state = run(state, "TRACE").state;
  objectives.push(getNextObjective(state));
  assert.match(getNextObjective(state), /MIRROR_MAP\.txt/);
  state = openStoryFile(state, "MIRROR_MAP");
  objectives.push(getNextObjective(state));
  assert.match(getNextObjective(state), /Open CAMERA 03/);
  state = run(state, "CAMERA 03").state;
  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  objectives.push(getNextObjective(state));
  assert.match(getNextObjective(state), /FOLLOW SIGNAL or SEVER LINK in TRACKING/);
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  objectives.push(getNextObjective(state));
  assert.match(getNextObjective(state), /PRESERVE FOOTAGE or PURGE FOOTAGE/);
  assert.doesNotMatch(
    objectives.join(" "),
    /BOOT\.LOG|NISA\.MEMO|CAM_INDEX|INCIDENT_57|CAMERA_01_REVIEW|CAMERA_02_REVIEW|CAM03_ENTITY_CONTACT\.log|UNKNOWN_SIGNAL_REPORT/,
  );
});

test("STATUS reports accurate saved counts, decisions, clues, and fixed integrity", () => {
  const state = unlockEndingPath({ signal: "FOLLOW SIGNAL", nisa: "TRUST NISA", evidence: "PRESERVE FOOTAGE" });
  const first = run(state, "STATUS");
  const second = run(first.state, "STATUS");
  const text = first.lines.map(({ text: line }) => line).join(" ");
  assert.match(text, /STORY FILES OPENED: 3\/3/);
  assert.match(text, /CCTV RECORDINGS VIEWED: 3\/3/);
  assert.match(text, /CCTV VISITS: CAM_01 VISIT 02 CRITICAL \/\/ CAM_02 VISIT 02 CRITICAL \/\/ CAM_03 VISIT 02 CRITICAL \/\/ CAM_03 JUMPSCARE: PLAYED \/\/ NEW EVIDENCE: 4\/4/);
  assert.match(text, /CLUES: 6\/6/);
  assert.match(text, /TRACE: FOLLOW/);
  assert.match(text, /NISA: TRUST/);
  assert.match(text, /FOOTAGE: PRESERVE/);
  assert.match(text, /FINAL INVESTIGATION: COMPLETE/);
  assert.match(text, /61% \/\/ FIXED MIRROR CHECKSUM/);
  assert.equal(first.lines[2].text, second.lines[2].text);
});

test("empty input and ABORT CONNECTION return localized-capable responses without resetting progress", () => {
  const started = startGame();
  const empty = run(started, "");
  assert.match(empty.lines[0].text, /EMPTY COMMAND/);
  const aborted = run(empty.state, "ABORT CONNECTION");
  assert.equal(aborted.exit, true);
  assert.equal(aborted.aborted, true);
  assert.equal(aborted.state.gameStarted, true);
  assert.equal(run(started, "BAĞLANTIYI İPTAL ET").aborted, true);
});

test("TRACE requires its source log and signal choices remain locked until CAMERA 03 contact", () => {
  const started = startGame();
  const blocked = run(started, "TRACE");
  assert.match(blocked.lines[0].text, /READ SURVEILLANCE_LOG_004\.log IN FILES FIRST/);
  assert.equal(blocked.state.traceVisited, false);
  assert.deepEqual(blocked.state.storyClues, started.storyClues);
  assert.deepEqual(getPendingSignalActions(blocked.state), []);
  assert.match(run(started, "CHOOSE FOLLOW SIGNAL").lines[0].text, /DECISION UNAVAILABLE/);

  let state = advanceToIncident(started);
  const traced = run(state, "TRACE");
  assert.equal(traced.state.traceVisited, true);
  assert.deepEqual(traced.actions, []);
  assert.deepEqual(getPendingSignalActions(traced.state), []);
  state = traced.state;
  state = run(state, "CHOOSE TRUST NISA").state;
  state = openStoryFile(state, "MIRROR_MAP");
  state = run(state, "CAMERA 03").state;
  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  assert.deepEqual(getPendingSignalActions(state).map(({ command }) => command), [
    "CHOOSE FOLLOW SIGNAL",
    "CHOOSE SEVER LINK",
  ]);
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  assert.match(run(state, "TRACE").lines[1].text, /NISA \/ SESSION 57.*FOLLOWED SIGNAL/);
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.match(run(state, "TRACE").lines[1].text, /LINK SEVERED/);
});

test("Tracking signal buttons appear after contact and disappear after a saved decision", () => {
  const expected = [
    { label: "FOLLOW SIGNAL", command: "CHOOSE FOLLOW SIGNAL" },
    { label: "SEVER LINK", command: "CHOOSE SEVER LINK" },
  ];
  const state = startGame();
  assert.deepEqual(getPendingSignalActions(state), []);
  assert.deepEqual(
    getPendingSignalActions({ ...state, traceVisited: true }),
    [],
    "an early or legacy TRACE flag cannot expose signal choices before the log is read",
  );

  const traced = run(advanceToIncident(state), "TRACE").state;
  assert.deepEqual(getPendingSignalActions(traced), [], "TRACE alone must not expose signal choices");
  const contactState = (nisa) => {
    let current = { ...traced, choices: { ...traced.choices, nisa } };
    current = openStoryFile(current, "MIRROR_MAP");
    current = run(current, "CAMERA 03").state;
    current = run(current, "CAMERA 03").state;
    return recordCamera03ScarePlayed(current, { timestamp: "03:22:52" });
  };
  for (const nisa of [null, "trust", "report"]) {
    if (nisa === null) continue;
    assert.deepEqual(getPendingSignalActions(contactState(nisa)), expected);
  }

  const followed = run(contactState("trust"), "CHOOSE FOLLOW SIGNAL").state;
  assert.equal(followed.choices.signal, "follow");
  assert.deepEqual(getPendingSignalActions(followed), []);
  assert.deepEqual(run(followed, "TRACE").actions, [], "reopening TRACE must not resurface a saved signal decision");
  assert.ok(followed.choiceHistory.some(({ key, value }) => key === "signal" && value === "follow"));

  const severed = run(contactState("report"), "CHOOSE SEVER LINK").state;
  assert.equal(severed.choices.signal, "sever");
  assert.deepEqual(getPendingSignalActions(severed), []);
  assert.ok(severed.choiceHistory.some(({ key, value }) => key === "signal" && value === "sever"));
});

test("story choices only become pending in their source scenes", () => {
  let state = startGame();
  assert.deepEqual(getPendingStoryActions(state), []);
  state = recordArchiveDocumentOpened(state, "personnel-disappearance");
  assert.deepEqual(getPendingStoryActions(state).map(({ command }) => command), [
    "READ PERSONNEL_DISAPPEARANCE.pdf",
  ], "opening personnel evidence exposes its existing READ action, not Nisa choices");
  const personnelReview = run(state, "READ PERSONNEL_DISAPPEARANCE.pdf");
  assert.deepEqual(personnelReview.actions.map(({ command }) => command), [
    "CHOOSE TRUST NISA",
    "CHOOSE REPORT NISA",
  ]);
  assert.deepEqual(getPendingStoryActions(personnelReview.state), personnelReview.actions);

  state = run(personnelReview.state, "CHOOSE TRUST NISA").state;
  state = advanceToIncident(state);
  assert.deepEqual(getPendingStoryActions(state), [], "signal choices stay hidden before TRACE and CAMERA 03");
  state = run(state, "TRACE").state;
  assert.deepEqual(getPendingStoryActions(state), []);
  state = openStoryFile(state, "MIRROR_MAP");
  state = run(state, "CAMERA 03").state;
  const secondVisit = run(state, "CAMERA 03");
  assert.equal(secondVisit.camera.scare, true);
  assert.deepEqual(getPendingStoryActions(secondVisit.state).map(({ command }) => command), ["CAMERA 03"], "the existing camera command remains available until the contact event is persisted");
  const contact = recordCamera03ScarePlayed(secondVisit.state, { timestamp: "03:14:00" });
  assert.deepEqual(getPendingStoryActions(contact).map(({ command }) => command), [
    "CHOOSE FOLLOW SIGNAL",
    "CHOOSE SEVER LINK",
  ]);
  const followed = run(contact, "CHOOSE FOLLOW SIGNAL").state;
  assert.deepEqual(getPendingStoryActions(followed).map(({ command }) => command), [
    "CHOOSE PRESERVE FOOTAGE",
    "CHOOSE PURGE FOOTAGE",
  ]);
});

test("choices require their source, can be changed, and do not duplicate repeated events", () => {
  assert.match(run(startGame(), "CHOOSE TRUST NISA").lines[0].text, /PERSONNEL_DISAPPEARANCE\.pdf/);
  assert.match(run(startGame(), "CHOOSE PRESERVE FOOTAGE").lines[0].text, /OPEN CAMERA 03 FIRST/);

  let state = openStoryFile(startGame(), "PERSONNEL_DISAPPEARANCE");
  state = run(state, "CHOOSE TRUST NISA").state;
  const count = state.choiceHistory.length;
  const repeated = run(state, "CHOOSE TRUST NISA");
  assert.equal(repeated.state.choiceHistory.length, count);
  assert.match(repeated.lines[0].text, /ALREADY SAVED/);
  state = run(repeated.state, "CHOOSE REPORT NISA").state;
  assert.equal(state.choices.nisa, "report");
  assert.deepEqual(run(state, "FILES").actions, [], "opening FILES must not resurface an already saved Nisa decision");
  state = advanceToIncident(state);
  state = run(state, "TRACE").state;
  state = openStoryFile(state, "MIRROR_MAP");
  state = run(state, "CAMERA 03").state;
  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  state = run(state, "CHOOSE SEVER LINK").state;
  state = run(state, "CHOOSE PRESERVE FOOTAGE").state;
  state = run(state, "CHOOSE PURGE FOOTAGE").state;
  assert.equal(state.choices.evidence, "purge");
  assert.equal(state.choiceHistory.length, 5);
});

test("Nisa choice remains saved while the signal decision follows CAMERA 03 contact", () => {
  let state = openStoryFile(startGame(), "PERSONNEL_DISAPPEARANCE");
  state = run(state, "CHOOSE TRUST NISA").state;
  state = advanceToIncident(state);
  state = run(state, "TRACE").state;
  state = recordArchiveDocumentOpened(state, "mirror-map");
  assert.equal(getPendingStoryActions(state)[0].command, "READ MIRROR_MAP.txt");
  state = run(state, "READ MIRROR_MAP").state;
  state = run(state, "CAMERA 03").state;
  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  assert.deepEqual(getPendingStoryActions(state).map(({ command }) => command), [
    "CHOOSE FOLLOW SIGNAL",
    "CHOOSE SEVER LINK",
  ]);
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.equal(state.choices.signal, "sever");
  assert.deepEqual(getPendingStoryActions(state), [{
    label: "FOLLOW SIGNAL",
    command: "CHOOSE FOLLOW SIGNAL",
  }]);
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  state = openStoryFile(state, "MIRROR_MAP");
  assert.equal(state.readDocumentIds.includes("mirror-map"), true);

  state = run(state, "CHOOSE REPORT NISA").state;
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.equal(openStoryFile(state, "MIRROR_MAP").readDocumentIds.includes("mirror-map"), true);
});

test("RESCUE NISA requires trust, followed signal, and preserved footage", () => {
  const state = unlockEndingPath({ nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PURGE FOOTAGE" });
  const blocked = run(state, "CHOOSE RESCUE NISA");
  assert.equal(blocked.state.ending, null);
  assert.match(blocked.lines[0].text, /CHOOSE TRUST NISA.*CHOOSE FOLLOW SIGNAL.*CHOOSE PRESERVE FOOTAGE/);

  let route = run(state, "CHOOSE TRUST NISA").state;
  route = run(route, "CHOOSE FOLLOW SIGNAL").state;
  route = run(route, "CHOOSE PRESERVE FOOTAGE").state;
  const actions = run(route, "STATUS").actions;
  assert.deepEqual(actions.map(({ disabled }) => disabled), [false, true, false]);
  const ending = run(route, "CHOOSE RESCUE NISA");
  assert.equal(ending.state.ending, "RESCUE NISA");
  assert.equal(ending.state.finalScarePlayed, false, "a newly reached ending should play the finale once");
  assert.ok(ending.state.choiceHistory.length > state.choiceHistory.length);
  assert.match(ending.lines[0].text, /ENDING 01/);
  assert.ok(ending.state.storyClues.length >= 6);
  assert.match(run(ending.state, "STATUS").lines.map(({ text }) => text).join(" "), /ENDING: RESCUE NISA/);
  assert.deepEqual(ending.actions.map(({ disabled }) => disabled), [true, true, true]);
});

test("SHUT DOWN NODE requires the report and sever route", () => {
  const state = unlockEndingPath({ nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PURGE FOOTAGE" });
  const ending = run(state, "CHOOSE SHUT DOWN NODE");
  assert.equal(ending.state.ending, "SHUT DOWN NODE");
  assert.equal(ending.state.finalScarePlayed, false, "a newly reached ending should play the finale once");
  assert.match(ending.lines[0].text, /ENDING 02/);

  let trusting = unlockEndingPath({ nisa: "TRUST NISA", signal: "FOLLOW SIGNAL" });
  const blocked = run(trusting, "CHOOSE SHUT DOWN NODE");
  assert.equal(blocked.state.ending, null);
  assert.match(blocked.lines[0].text, /CHOOSE REPORT NISA.*CHOOSE SEVER LINK/);
  trusting = run(trusting, "CHOOSE REPORT NISA").state;
  trusting = run(trusting, "CHOOSE SEVER LINK").state;
  assert.equal(run(trusting, "CHOOSE SHUT DOWN NODE").state.ending, "SHUT DOWN NODE");
});

test("PUBLISH EVIDENCE requires preserved footage", () => {
  const state = unlockEndingPath({ nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PURGE FOOTAGE" });
  const blocked = run(state, "CHOOSE PUBLISH EVIDENCE");
  assert.equal(blocked.state.ending, null);
  assert.match(blocked.lines[0].text, /CHOOSE PRESERVE FOOTAGE/);
  const preserved = run(state, "CHOOSE PRESERVE FOOTAGE").state;
  const ending = run(preserved, "CHOOSE PUBLISH EVIDENCE");
  assert.equal(ending.state.ending, "PUBLISH EVIDENCE");
  assert.equal(ending.state.finalScarePlayed, false, "a newly reached ending should play the finale once");
  assert.deepEqual(ending.actions.map(({ disabled }) => disabled), [true, true, true]);
});

test("endings unlock only after the Camera 03 contact and footage decision", () => {
  let state = stateAtCamera03FirstVisit();
  assert.deepEqual(run(state, "STATUS").actions, []);
  state = run(state, "CHOOSE PRESERVE FOOTAGE").state;
  assert.equal(state.choices.evidence, null, "the footage decision is unavailable before contact");
  assert.deepEqual(run(state, "STATUS").actions, []);
  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  state = run(state, "CHOOSE PRESERVE FOOTAGE").state;
  const actions = run(state, "STATUS").actions;
  assert.deepEqual(actions.map(({ label }) => label), ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]);
  assert.deepEqual(actions.map(({ disabled }) => disabled), [false, true, false]);
});

test("each final is reachable on its matching route and a saved final cannot be replaced", () => {
  const scenarios = [
    { nisa: "TRUST NISA", signal: "FOLLOW SIGNAL", evidence: "PRESERVE FOOTAGE", ending: "RESCUE NISA" },
    { nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PURGE FOOTAGE", ending: "SHUT DOWN NODE" },
    { nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PRESERVE FOOTAGE", ending: "PUBLISH EVIDENCE" },
  ];
  for (const { ending: selectedEnding, ...choices } of scenarios) {
    let state = unlockEndingPath(choices);
    const available = run(state, "STATUS").actions;
    assert.deepEqual(available.map(({ label }) => label), ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]);
    assert.equal(available.find(({ label }) => label === selectedEnding).disabled, false, `${selectedEnding} should be clickable`);

    const selected = run(state, `CHOOSE ${selectedEnding}`);
    assert.equal(selected.state.ending, selectedEnding);
    assert.ok(selected.actions.every(({ disabled }) => disabled));

    const otherEnding = scenarios.find(({ ending }) => ending !== selectedEnding).ending;
    const duplicate = run(selected.state, `CHOOSE ${otherEnding}`);
    assert.equal(duplicate.state.ending, selectedEnding, "a saved ending cannot be replaced");
    assert.match(duplicate.lines[0].text, /SESSION TERMINATED/);
    assert.ok(duplicate.actions.every(({ disabled }) => disabled));
  }
});

test("each recorded ending advances the chapter readout to 5/5", () => {
  for (const ending of ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]) {
    const state = unlockEndingPath({
      nisa: ending === "RESCUE NISA" ? "TRUST NISA" : "REPORT NISA",
      signal: ending === "RESCUE NISA" ? "FOLLOW SIGNAL" : "SEVER LINK",
      evidence: ending === "SHUT DOWN NODE" ? "PURGE FOOTAGE" : "PRESERVE FOOTAGE",
    });
    const completed = run(state, `CHOOSE ${ending}`).state;
    assert.deepEqual(getCurrentChapter(completed), { number: 5, title: "ENDING" });
  }
});

test("all eight completed decision combinations expose only consistent endings", () => {
  const endings = ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"];
  const decisions = ["TRUST NISA", "REPORT NISA"];
  const signals = ["FOLLOW SIGNAL", "SEVER LINK"];
  const footage = ["PRESERVE FOOTAGE", "PURGE FOOTAGE"];

  for (const nisa of decisions) {
    for (const signal of signals) {
      for (const evidence of footage) {
        let state = unlockEndingPath({
          nisa: "TRUST NISA",
          signal: "FOLLOW SIGNAL",
          evidence: "PRESERVE FOOTAGE",
        });
        if (nisa !== "TRUST NISA") state = run(state, `CHOOSE ${nisa}`).state;
        if (signal !== "FOLLOW SIGNAL") state = run(state, `CHOOSE ${signal}`).state;
        if (evidence !== "PRESERVE FOOTAGE") state = run(state, `CHOOSE ${evidence}`).state;

        assert.equal(canOpenCamera03(state), true, `${nisa} / ${signal} / ${evidence}: the read map keeps CAM_03 open`);
        assert.equal(getInvestigationTasks(state).every(({ status }) => status === "complete"), true);
        assert.equal(state.choices.nisa, nisa === "TRUST NISA" ? "trust" : "report");
        assert.equal(state.choices.signal, signal === "FOLLOW SIGNAL" ? "follow" : "sever");
        assert.equal(state.choices.evidence, evidence === "PRESERVE FOOTAGE" ? "preserve" : "purge");
        assert.ok(
          state.choiceHistory.some(({ key, value }) => key === "nisa" && value === state.choices.nisa),
          "the current Nisa decision is retained alongside prior history",
        );
        assert.ok(
          state.choiceHistory.some(({ key, value }) => key === "signal" && value === state.choices.signal),
          "the current signal decision is retained alongside prior history",
        );
        assert.ok(
          state.choiceHistory.some(({ key, value }) => key === "evidence" && value === state.choices.evidence),
          "the current footage decision is retained alongside prior history",
        );

        const available = run(state, "STATUS").actions;
        const expected = {
          "RESCUE NISA": nisa === "TRUST NISA" && signal === "FOLLOW SIGNAL" && evidence === "PRESERVE FOOTAGE",
          "SHUT DOWN NODE": nisa === "REPORT NISA" && signal === "SEVER LINK",
          "PUBLISH EVIDENCE": evidence === "PRESERVE FOOTAGE",
        };
        assert.deepEqual(
          available.map(({ label, disabled }) => [label, !disabled]),
          endings.map((ending) => [ending, expected[ending]]),
          `${nisa} / ${signal} / ${evidence}: only compatible endings are enabled`,
        );

        for (const ending of endings) {
          const attempt = run(state, `CHOOSE ${ending}`);
          if (expected[ending]) {
            assert.equal(attempt.state.ending, ending, `${ending} should complete for ${nisa} / ${signal} / ${evidence}`);
            const repeated = run(attempt.state, `CHOOSE ${ending}`);
            assert.equal(repeated.state.ending, ending);
            assert.deepEqual(repeated.state.choiceHistory, attempt.state.choiceHistory);
          } else {
            assert.equal(attempt.state.ending, null, `${ending} must not trigger for ${nisa} / ${signal} / ${evidence}`);
            assert.match(attempt.lines[0].text, /ENDING LOCKED/);
          }
        }

        if (!Object.values(expected).some(Boolean)) {
          assert.match(getNextObjective(state), /Change the trace decision|Review the NISA, TRACE/i);
          const corrected = run(state, "CHOOSE PRESERVE FOOTAGE").state;
          assert.equal(
            run(corrected, "STATUS").actions.find(({ label }) => label === "PUBLISH EVIDENCE").disabled,
            false,
            "a locked combination remains recoverable by changing a decision",
          );
        }
      }
    }
  }
});

test("every missing final prerequisite blocks all endings without mutating the saved route", () => {
  const complete = unlockEndingPath();
  const scenarios = [
    ["PERSONNEL_DISAPPEARANCE.pdf", (state) => { state.readDocumentIds = state.readDocumentIds.filter((id) => id !== "personnel-disappearance"); }],
    ["SURVEILLANCE_LOG_004.log", (state) => { state.readDocumentIds = state.readDocumentIds.filter((id) => id !== "surveillance-log-004"); }],
    ["MIRROR_MAP.txt", (state) => { state.readDocumentIds = state.readDocumentIds.filter((id) => id !== "mirror-map"); }],
    ["CAMERA 01", (state) => {
      state.cameraViews = state.cameraViews.filter((id) => id !== "01");
      state.cameraDiscoveries = state.cameraDiscoveries.filter((id) => id !== "01");
    }],
    ["CAMERA 02", (state) => {
      state.cameraViews = state.cameraViews.filter((id) => id !== "02");
      state.cameraDiscoveries = state.cameraDiscoveries.filter((id) => id !== "02");
    }],
    ["CAMERA 03", (state) => {
      state.cameraViews = state.cameraViews.filter((id) => id !== "03");
      state.cameraDiscoveries = state.cameraDiscoveries.filter((id) => id !== "03");
    }],
    ["NISA decision", (state) => { state.choices.nisa = null; }],
    ["TRACE visit", (state) => {
      state.traceVisited = false;
      state.choices.signal = null;
    }],
    ["TRACE decision", (state) => { state.choices.signal = null; }],
    ["CAMERA 03 contact", (state) => { state.camera03ScarePlayed = false; }],
    ["footage decision", (state) => { state.choices.evidence = null; }],
  ];

  for (const [missing, removePrerequisite] of scenarios) {
    const state = structuredClone(complete);
    removePrerequisite(state);
    assert.deepEqual(run(state, "STATUS").actions, [], `${missing} should prevent final actions from appearing`);
    for (const ending of ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]) {
      const attempt = run(state, `CHOOSE ${ending}`);
      assert.equal(attempt.state.ending, null, `${ending} must remain blocked without ${missing}`);
      assert.match(attempt.lines[0].text, /ENDING LOCKED/);
    }
  }
});

test("changing an earlier signal choice keeps both decisions in history and leaves endings available", () => {
  let state = unlockEndingPath({ nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PRESERVE FOOTAGE" });
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  assert.deepEqual(state.choiceHistory.filter(({ key }) => key === "signal").map(({ value }) => value), ["sever", "follow"]);
  const actions = run(state, "STATUS").actions;
  assert.equal(actions.find(({ label }) => label === "PUBLISH EVIDENCE").disabled, false);
  assert.equal(actions.find(({ label }) => label === "SHUT DOWN NODE").disabled, true);
});

test("local storage restores every state category and sanitizes invalid values", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let progress = unlockEndingPath({ nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PURGE FOOTAGE" });
  progress.ending = "SHUT DOWN NODE";
  progress = recordCameraScarePlayed(progress, "02");
  assert.equal(saveStoryState(progress, storage), true);
  assert.equal(values.has(STORY_STORAGE_KEY), true);
  const loaded = loadStoryState(storage);
  assert.equal(loaded.available, true);
  assert.equal(loaded.saved, true);
  assert.deepEqual(loaded.state, normalizeStoryState(progress));
  assert.deepEqual(loaded.state.cameraDiscoveries, ["01", "02", "03"]);
  assert.equal(loaded.state.cameraVisitCounts["03"], 2);
  assert.deepEqual(loaded.state.cameraScaresPlayed, ["02"]);
  assert.equal(loaded.state.choiceHistory.length, 3);
  assert.equal(loadStoryState({ getItem: () => "not-json" }).corrupted, true);
  assert.equal(saveStoryState(progress, { setItem: () => { throw new Error("blocked"); } }), false);
});

test("stale tab saves merge independent progress instead of dropping earlier camera visits", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const initial = { ...createStoryState(), gameStarted: true };
  const firstSave = saveStoryStateWithStatus(initial, storage, { expectedRevision: 0 });
  assert.equal(firstSave.revision, 1);

  const tabA = {
    ...firstSave.state,
    cameraViews: ["01"],
    cameraDiscoveries: ["01"],
    cameraVisitCounts: { ...firstSave.state.cameraVisitCounts, "01": 1 },
  };
  assert.equal(saveStoryStateWithStatus(tabA, storage, { expectedRevision: 1 }).revision, 2);

  const staleTabB = {
    ...firstSave.state,
    cameraViews: ["02"],
    cameraDiscoveries: ["02"],
    cameraVisitCounts: { ...firstSave.state.cameraVisitCounts, "02": 1 },
  };
  const staleSave = saveStoryStateWithStatus(staleTabB, storage, { expectedRevision: 1 });
  assert.equal(staleSave.saved, true);
  assert.equal(staleSave.stale, true);
  assert.deepEqual(staleSave.state.cameraViews, ["01", "02"]);
  assert.deepEqual(loadStoryState(storage).state.cameraDiscoveries, ["01", "02"]);
  assert.equal(loadStoryState(storage).revision, 3);
});

test("stale saves keep the latest persisted choices and decision history", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let state = { ...unlockEndingPath(), choices: { nisa: "trust", evidence: "preserve", signal: "follow" } };
  state.choiceHistory = [
    { key: "nisa", value: "trust" },
    { key: "signal", value: "follow" },
    { key: "evidence", value: "preserve" },
  ];
  const initial = saveStoryStateWithStatus(state, storage, { expectedRevision: 0 });
  const changedChoice = processServerCommand(initial.state, "CHOOSE REPORT NISA").state;
  saveStoryStateWithStatus(changedChoice, storage, { expectedRevision: 1 });

  const staleTab = {
    ...initial.state,
    cameraViews: [...initial.state.cameraViews, "01"],
  };
  const merged = saveStoryStateWithStatus(staleTab, storage, { expectedRevision: 1 });
  assert.equal(merged.stale, true);
  assert.equal(merged.state.choices.nisa, "report");
  assert.ok(merged.state.choiceHistory.some(({ key, value }) => key === "nisa" && value === "report"));
  assert.ok(merged.state.cameraViews.includes("01"));
});

test("a completed ending cannot be replaced by a stale tab and stale resets are refused", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const completed = { ...unlockEndingPath(), ending: "RESCUE NISA" };
  saveStoryStateWithStatus(completed, storage, { expectedRevision: 0 });
  const conflicting = { ...completed, ending: "PUBLISH EVIDENCE" };
  const conflict = saveStoryStateWithStatus(conflicting, storage, { expectedRevision: 0 });
  assert.equal(conflict.stale, true);
  assert.equal(conflict.state.ending, "RESCUE NISA");

  const staleReset = saveStoryStateWithStatus(createStoryState(), storage, {
    expectedRevision: 0,
    allowReset: true,
  });
  assert.equal(staleReset.saved, false);
  assert.equal(staleReset.stale, true);
  assert.equal(loadStoryState(storage).state.ending, "RESCUE NISA");

  const freshReset = saveStoryStateWithStatus(createStoryState(), storage, {
    expectedRevision: loadStoryState(storage).revision,
    allowReset: true,
  });
  assert.equal(freshReset.saved, true);
  assert.equal(loadStoryState(storage).state.ending, null);
});

test("final scare start, reveal, and completion persist as separate phases", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let state = { ...createStoryState(), ending: "PUBLISH EVIDENCE" };
  assert.equal(state.finalScarePlayed, false);

  state = recordFinalScareStarted(state);
  assert.equal(state.finalScareStarted, true);
  assert.equal(state.finalScareRevealPlayed, false);
  assert.equal(state.finalScarePlayed, false);
  assert.equal(normalizeStoryState({ ending: "RESCUE NISA" }).finalScarePlayed, true);
  assert.equal(normalizeStoryState({ ending: "RESCUE NISA" }).finalScareStarted, true);
  assert.equal(saveStoryState(state, storage), true);
  let loaded = loadStoryState(storage);
  assert.equal(loaded.state.finalScareStarted, true);
  assert.equal(loaded.state.finalScareRevealPlayed, false);
  assert.equal(loaded.state.finalScarePlayed, false);

  state = recordFinalScareReveal(state);
  assert.equal(state.finalScareRevealPlayed, true);
  assert.equal(state.finalScarePlayed, false);
  assert.equal(saveStoryState(state, storage), true);
  loaded = loadStoryState(storage);
  assert.equal(loaded.state.finalScareRevealPlayed, true);
  assert.equal(loaded.state.finalScarePlayed, false);

  state = recordFinalScareCompleted(state);
  assert.equal(state.finalScarePlayed, true);
  assert.equal(saveStoryState(state, storage), true);
  assert.equal(loadStoryState(storage).state.finalScarePlayed, true);
  const unplayed = normalizeStoryState({ ending: "SHUT DOWN NODE", finalScarePlayed: false });
  assert.equal(unplayed.finalScareStarted, false);
  assert.equal(unplayed.finalScareRevealPlayed, false);
  assert.equal(unplayed.finalScarePlayed, false);
});

test("legacy saves retain camera progress and never replay an already completed ending scare", () => {
  const legacyState = {
    ...createStoryState(),
    gameStarted: true,
    discoveredFiles: ["BOOT.LOG", "CAM_INDEX"],
    cameraViews: ["01", "02", "03"],
    cameraDiscoveries: ["01", "02", "03"],
    cameraVisitCounts: { "01": 2, "02": 1, "03": 2 },
    cameraScaresPlayed: ["02"],
    camera03ScarePlayed: true,
    ending: "PUBLISH EVIDENCE",
    finalScarePlayed: true,
  };
  delete legacyState.finalScareStarted;
  delete legacyState.finalScareRevealPlayed;
  const storage = {
    getItem: (key) => key === STORY_STORAGE_KEY
      ? JSON.stringify({ version: 1, state: legacyState })
      : null,
  };

  const loaded = loadStoryState(storage);
  assert.equal(loaded.available, true);
  assert.equal(loaded.corrupted, false);
  assert.deepEqual(loaded.state.cameraVisitCounts, { "01": 2, "02": 1, "03": 2 });
  assert.deepEqual(loaded.state.discoveredFiles, ["BOOT.LOG", "CAM_INDEX"]);
  assert.deepEqual(loaded.state.cameraScaresPlayed, ["02"]);
  assert.equal(loaded.state.camera03ScarePlayed, true);
  assert.equal(loaded.state.finalScareStarted, true);
  assert.equal(loaded.state.finalScareRevealPlayed, true);
  assert.equal(loaded.state.finalScarePlayed, true);
});

test("EXIT leaves the local game state intact and unknown commands fail explicitly", () => {
  const state = unlockEndingPath();
  assert.equal(run(state, "EXIT").exit, true);
  assert.deepEqual(run(state, "EXIT").state, state);
  assert.match(run(state, "FORMAT C:").lines[0].text, /COMMAND NOT RECOGNIZED/);
});

test("FILES opens the archive without adding a general Nisahmet decision button", () => {
  const state = startGame();
  const files = run(state, "FILES");
  assert.equal(SECRET_FILES.length, 6);
  assert.equal(files.actions.length, 0);
  assert.equal(files.openArchive, true);
  assert.equal(files.showPersonalPhoto, undefined);
  assert.equal(files.personalPhoto, undefined);
  assert.deepEqual(files.state.readDocumentIds, []);

  const opened = run(state, "READ Nisahmet🤍");
  assert.equal(opened.personalPhoto, undefined);
  assert.match(opened.lines[0].text, /OPEN NISAHMET🤍 FROM ITS PERSONAL FILE CARD IN FILES/);
  assert.deepEqual(opened.state, state);
});

test("legacy saves gain separate unsolved puzzle state without losing existing progress", () => {
  const legacy = {
    ...startGame(),
    readDocumentIds: ["personnel-disappearance"],
    choices: { nisa: "trust" },
  };
  delete legacy.investigationPuzzles;
  const normalized = normalizeStoryState(legacy);
  assert.deepEqual(normalized.investigationPuzzles, {
    version: 0,
    personnelDiscrepancySolved: false,
    cameraOrderSolved: false,
    routeLoopSolved: false,
    carrierLocks: [],
    audioSpectrumSamples: [],
  });
  assert.deepEqual(normalized.readDocumentIds, ["personnel-disappearance"]);
  assert.equal(normalized.choices.nisa, "trust");
  assert.equal(normalized.gameStarted, true);
});

test("reading a source document does not automatically solve an investigation puzzle", () => {
  const state = readArchiveDocuments(startGame(), "personnel-disappearance");
  assert.equal(getInvestigationPuzzleStatuses(state).personnelDiscrepancy, "available");
  assert.equal(state.investigationPuzzles.personnelDiscrepancySolved, false);
  const failed = submitInvestigationPuzzleAnswer(state, "personnelDiscrepancy", {
    departures: "4",
    silhouettes: "3",
    credential: "active-account",
    identity: "proven",
  });
  assert.equal(failed.solved, false);
  assert.equal(failed.reason, "review-source");
  assert.equal(failed.state.investigationPuzzles.personnelDiscrepancySolved, false);
});

test("personnel discrepancy accepts only the evidence-supported deduction and saves it", () => {
  const state = readArchiveDocuments(startGame(), "personnel-disappearance");
  const result = submitInvestigationPuzzleAnswer(state, "personnelDiscrepancy", {
    departures: "3",
    silhouettes: "4",
    credential: "disabled-account",
    identity: "not-proven",
  });
  assert.equal(result.solved, true);
  assert.equal(result.state.investigationPuzzles.personnelDiscrepancySolved, true);
  assert.equal(getInvestigationPuzzleStatuses(result.state).personnelDiscrepancy, "solved");
  assert.deepEqual(result.state.readDocumentIds, state.readDocumentIds);
});

test("camera timeline deduction waits for both critical frames and the surveillance log", () => {
  const early = submitInvestigationPuzzleAnswer(startGame(), "cameraOrder", {
    cam01: "shadow-before-cart",
    cam02: "reflection-before-shadow",
    clockBasis: "within-feed-order",
  });
  assert.equal(early.reason, "prerequisite");
  let state = advanceToIncident(startGame());
  assert.equal(getInvestigationPuzzleStatuses(state).cameraOrder, "available");
  const result = submitInvestigationPuzzleAnswer(state, "cameraOrder", {
    cam01: "shadow-before-cart",
    cam02: "reflection-before-shadow",
    clockBasis: "within-feed-order",
  });
  assert.equal(result.solved, true);
  assert.equal(result.state.investigationPuzzles.cameraOrderSolved, true);
});

test("route loop deduction requires TRACE and MIRROR_MAP without changing its unlock conditions", () => {
  const early = getInvestigationPuzzleStatuses(startGame());
  assert.equal(early.routeLoop, "locked");
  const state = reachMirrorMap(startGame());
  assert.equal(state.traceVisited, true);
  assert.equal(hasArchiveDocumentBeenRead(state, "mirror-map"), true);
  const result = submitInvestigationPuzzleAnswer(state, "routeLoop", {
    firstNode: "NODE_57",
    mirrorSegment: "MIRROR_SEGMENT_7",
    leavesArchive: "no",
    returnNode: "NODE_57",
  });
  assert.equal(result.solved, true);
  assert.equal(result.state.investigationPuzzles.routeLoopSolved, true);
  assert.equal(canOpenCamera03(result.state), canOpenCamera03(state));
});

test("spectrum samples require a real known recording, a measured peak, and playback time", () => {
  const state = startGame();
  const tooShort = recordInvestigationSpectrumSample(state, {
    recordingId: "ORIGINAL-AUD-001",
    peakHz: 440,
    playbackSeconds: 2.4,
  });
  assert.deepEqual(tooShort.investigationPuzzles.audioSpectrumSamples, []);
  const unknown = recordInvestigationSpectrumSample(state, {
    recordingId: "SYNTHETIC-AUD-001",
    peakHz: 440,
    playbackSeconds: 3,
  });
  assert.deepEqual(unknown.investigationPuzzles.audioSpectrumSamples, []);
  const sampled = recordInvestigationSpectrumSample(state, {
    recordingId: "ORIGINAL-AUD-001",
    peakHz: 438.7,
    playbackSeconds: 3.4,
  });
  assert.deepEqual(sampled.investigationPuzzles.audioSpectrumSamples, [{
    recordingId: "ORIGINAL-AUD-001",
    peakHz: 439,
    playbackSeconds: 3.4,
  }]);
  assert.deepEqual(sampled.readDocumentIds, state.readDocumentIds);
  assert.equal(sampled.ending, null);
});

test("carrier lock discoveries are validated separately from ending eligibility", () => {
  const state = run(startGame(), "CAMERA 01").state;
  const invalid = recordInvestigationCarrierLock(state, "01", 417, 100);
  assert.deepEqual(invalid.investigationPuzzles.carrierLocks, []);
  const locked = recordInvestigationCarrierLock(state, "01", 313, 72);
  assert.deepEqual(locked.investigationPuzzles.carrierLocks, ["01"]);
  const context = getEndingEvidenceContext(locked);
  assert.equal(context.carrierLocks, 1);
  assert.equal(context.deductions, 0);
  assert.equal(locked.ending, null);
  assert.deepEqual(locked.choices, state.choices);
});

test("audio analysis and carrier tuning are complete, separate persistent puzzle states", () => {
  const fresh = createStoryState();
  assert.equal(getInvestigationPuzzleStatuses(fresh).audioAnalysis, "locked");
  assert.equal(getInvestigationPuzzleStatuses(fresh).carrierTuning, "locked");

  let state = startGame();
  assert.equal(getInvestigationPuzzleStatuses(state).audioAnalysis, "available");
  assert.equal(getInvestigationPuzzleStatuses(state).carrierTuning, "available");
  assert.deepEqual(getInvestigationPuzzleProgress(state), {
    audioAnalysis: { complete: 0, total: 5 },
    carrierTuning: { complete: 0, total: 3 },
  });

  for (const [index, recordingId] of [
    "ORIGINAL-AUD-001",
    "ORIGINAL-AUD-002",
    "ORIGINAL-AUD-003",
    "ORIGINAL-AUD-004",
    "ORIGINAL-AUD-005",
  ].entries()) {
    state = recordInvestigationSpectrumSample(state, {
      recordingId,
      peakHz: 700 + index,
      playbackSeconds: 3,
    });
  }
  assert.equal(getInvestigationPuzzleStatuses(state).audioAnalysis, "solved");
  assert.equal(getInvestigationPuzzleStatuses(state).carrierTuning, "available");

  state = advance(state, "CAMERA 01", "CAMERA 02").state;
  state = recordInvestigationCarrierLock(state, "01", 313, 72);
  state = recordInvestigationCarrierLock(state, "02", 417, 72);
  assert.equal(getInvestigationPuzzleStatuses(state).carrierTuning, "available");
  state = reachMirrorMap(state);
  state = run(state, "CAMERA 03").state;
  state = recordInvestigationCarrierLock(state, "03", 57, 72);
  assert.equal(getInvestigationPuzzleStatuses(state).carrierTuning, "solved");
  assert.deepEqual(getInvestigationPuzzleProgress(state), {
    audioAnalysis: { complete: 5, total: 5 },
    carrierTuning: { complete: 3, total: 3 },
  });

  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  saveStoryState(state, storage);
  const reloaded = loadStoryState(storage).state;
  assert.equal(getInvestigationPuzzleStatuses(reloaded).audioAnalysis, "solved");
  assert.equal(getInvestigationPuzzleStatuses(reloaded).carrierTuning, "solved");
  assert.deepEqual(getInvestigationPuzzleProgress(reloaded), getInvestigationPuzzleProgress(state));
  assert.deepEqual(reloaded.choices, state.choices);
  assert.equal(reloaded.ending, null);
});

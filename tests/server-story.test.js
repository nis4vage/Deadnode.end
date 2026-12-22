import test from "node:test";
import assert from "node:assert/strict";
import {
  createStoryState,
  getInvestigationTasks,
  getNextObjective,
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
  recordArchiveDocumentRead,
  saveStoryState,
  SECRET_FILES,
  STORY_CLUES,
  STORY_STORAGE_KEY,
} from "../server-story.js";
import { getArchiveDocumentForStoryFile } from "../document-archive.js";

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
  return ids.reduce((current, id) => recordArchiveDocumentRead(current, id), state);
}

function openStoryFile(state, storyFile) {
  const document = getArchiveDocumentForStoryFile(storyFile);
  const result = run(state, `READ ${storyFile}`);
  if (!document || result.lines.some(({ text }) => text.startsWith("!"))) return result.state;
  return recordArchiveDocumentRead(result.state, document.id);
}

function advanceToIncident(state) {
  if (!state.readDocumentIds.includes("boot-log")) state = openStoryFile(state, "BOOT.LOG");
  if (!state.readDocumentIds.includes("nisa-memo")) state = openStoryFile(state, "NISA.MEMO");
  for (const id of ["01", "02"]) {
    if (!state.cameraViews.includes(id)) state = run(state, `CAMERA ${id}`).state;
  }
  if (!state.readDocumentIds.includes("cam-index")) state = openStoryFile(state, "CAM_INDEX");
  state = readArchiveDocuments(state, "cam01-review", "cam02-review");
  for (const [cameraId, evidenceId] of [
    ["01", "CAM01_RELOCATED_SHADOW"],
    ["02", "CAM02_FALSE_REFLECTION"],
  ]) {
    if (state.cameraVisitCounts[cameraId] < 2) state = run(state, `CAMERA ${cameraId}`).state;
    state = recordCameraEvidence(state, evidenceId);
  }
  state = readArchiveDocuments(
    state,
    "cam01-incident-report",
    "cam02-server-analysis",
    "surveillance-log-004",
  );
  if (!state.readDocumentIds.includes("incident-57")) state = openStoryFile(state, "INCIDENT_57");
  return state;
}

function reachMirrorMap(state, signal = state.choices.nisa === "report" ? "SEVER LINK" : "FOLLOW SIGNAL") {
  state = advanceToIncident(state);
  state = run(state, "TRACE").state;
  state = run(state, `CHOOSE ${signal}`).state;
  return openStoryFile(state, "MIRROR_MAP");
}

function stateAtCamera03FirstVisit({ nisa = "TRUST NISA", signal = nisa === "REPORT NISA" ? "SEVER LINK" : "FOLLOW SIGNAL" } = {}) {
  let state = advance(startGame(), "READ BOOT.LOG", "READ NISA.MEMO", `CHOOSE ${nisa}`).state;
  state = readArchiveDocuments(state, "personnel-disappearance");
  state = advanceToIncident(state);
  state = run(state, "TRACE").state;
  state = run(state, `CHOOSE ${signal}`).state;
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
  state = recordCameraEvidence(state, "CAM03_POSITION_SHIFT");
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  state = readArchiveDocuments(state, "cam03-contact-log", "cam03-entity-report", "unknown-signal-report");
  state = run(state, `CHOOSE ${evidence}`).state;
  return openStoryFile(state, "LAST_PACKET");
}

test("HELP and START explain and begin a fictional investigation", () => {
  const help = run(createStoryState(), "HELP");
  const helpText = help.lines.map(({ text }) => text).join(" ");
  for (const command of ["HELP", "FILES", "STATUS", "CAMERA", "TRACE", "READ", "CHOOSE", "ABORT CONNECTION", "EXIT"]) {
    assert.match(helpText, new RegExp(command));
  }
  assert.match(helpText, /fictional simulations/i);
  assert.equal(help.state.gameStarted, false);

  const started = run(help.state, "START INVESTIGATION");
  assert.equal(started.state.gameStarted, true);
  assert.match(started.lines.map(({ text }) => text).join(" "), /SESSION 57 IS LISTENING/);
});

test("the six story records map to real FILES documents and unlock through evidence", () => {
  assert.equal(SECRET_FILES.length, 6);
  assert.equal(STORY_CLUES.length, 6);
  let state = startGame();
  const initial = run(state, "FILES");
  for (const file of SECRET_FILES) {
    const document = getArchiveDocumentForStoryFile(file.id);
    assert.ok(document, `${file.id} maps to a real archive document`);
    assert.ok(initial.lines.some(({ text }) => text.includes(document.fileName)));
  }
  assert.match(initial.lines.find(({ text }) => text.includes("NISA.MEMO.txt")).text, /READ BOOT\.LOG\.txt/);
  assert.equal(initial.actions.find((action) => action.command === "READ BOOT.LOG").disabled, false);
  assert.ok(initial.actions.some((action) => action.disabled));

  state = run(state, "READ BOOT.LOG").state;
  assert.ok(!state.readDocumentIds.includes("boot-log"), "typing a command is not counted as opening the actual Explorer file");
  assert.match(getNextObjective(state), /BOOT\.LOG\.txt in FILES/);
  state = openStoryFile(state, "BOOT.LOG");
  assert.match(run(state, "READ CAM_INDEX").lines[0].text, /READ NISA\.MEMO\.txt/);
  state = openStoryFile(state, "NISA.MEMO");
  assert.match(run(state, "READ CAM_INDEX").lines[0].text, /VIEW CAMERAS 01 \+ 02/);
  state = advance(state, "CAMERA 01", "CAMERA 02").state;
  state = readArchiveDocuments(state, "cam01-review", "cam02-review");
  state = openStoryFile(state, "CAM_INDEX");
  assert.match(run(state, "READ INCIDENT_57").lines[0].text, /REVISIT CAMERAS 01 AND 02/);
  state = advance(state, "CAMERA 01", "CAMERA 02").state;
  state = recordCameraEvidence(state, "CAM01_RELOCATED_SHADOW");
  state = recordCameraEvidence(state, "CAM02_FALSE_REFLECTION");
  assert.match(run(state, "READ INCIDENT_57").lines[0].text, /READ SURVEILLANCE_LOG_004\.log/);
  state = readArchiveDocuments(state, "cam01-incident-report", "cam02-server-analysis", "surveillance-log-004");
  state = openStoryFile(state, "INCIDENT_57");
  assert.match(run(state, "READ MIRROR_MAP").lines[0].text, /RUN TRACE/);
  state = advance(state, "TRACE", "CHOOSE TRUST NISA", "CHOOSE FOLLOW SIGNAL").state;
  state = openStoryFile(state, "MIRROR_MAP");
  assert.equal(canOpenCamera03(state), true);
  assert.match(run(state, "READ LAST_PACKET").lines[0].text, /ARCHIVE THE CAM_03 CONTACT/);
  state = advance(state, "CAMERA 03", "CHOOSE PRESERVE FOOTAGE").state;
  assert.match(run(state, "READ LAST_PACKET").lines[0].text, /ARCHIVE THE CAM_03 CONTACT/);
  state = run(state, "CAMERA 03").state;
  state = recordCameraEvidence(state, "CAM03_POSITION_SHIFT");
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  state = readArchiveDocuments(state, "cam03-contact-log", "cam03-entity-report", "unknown-signal-report");
  state = recordCameraEvidence(state, "CAM03_ENTITY_CONTACT");
  const lastPacket = run(state, "READ LAST_PACKET");
  assert.match(lastPacket.lines.map(({ text }) => text).join(" "), /two voices speaking/);
  state = recordArchiveDocumentRead(lastPacket.state, "last-packet");
  assert.equal(lastPacket.state.discoveredFiles.length, 6);
  assert.equal(lastPacket.state.storyClues.length, 6);
});

test("all archive records contain distinct readable story text", () => {
  const state = unlockEndingPath();
  const texts = SECRET_FILES.map((file) =>
    run(state, `READ ${file.id}`).lines.map(({ text }) => text).join(" "),
  );
  assert.equal(new Set(texts).size, 6);
  assert.match(run(state, "READ MISSING.FILE").lines[0].text, /FILE NOT FOUND/);
  const repeated = run(state, "READ BOOT.LOG").state;
  assert.equal(repeated.discoveredFiles.length, 6);
  assert.equal(repeated.storyClues.length, 6);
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
  let earlyState = advance(startGame(), "READ BOOT.LOG", "READ NISA.MEMO").state;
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
  assert.equal(statuses["entity-contact"], "active");
  assert.equal(statuses["entity-records"], "locked");

  state = run(state, "CAMERA 03").state;
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:53" });
  statuses = taskStatus(state);
  assert.equal(statuses["entity-contact"], "complete");
  assert.equal(statuses["entity-records"], "active");
  state = readArchiveDocuments(state, "cam03-contact-log", "cam03-entity-report", "unknown-signal-report");
  assert.equal(taskStatus(state)["entity-records"], "complete");
});

test("FILE EXPLORER tasks point to available, independently readable story documents", () => {
  let state = advance(startGame(), "READ BOOT.LOG", "READ NISA.MEMO").state;
  state = recordArchiveDocumentRead(state, "personnel-disappearance");
  state = run(state, "CAMERA 01").state;
  state = run(state, "CAMERA 02").state;
  assert.match(getNextObjective(state), /CAMERA_01_REVIEW\.txt and CAMERA_02_REVIEW\.txt/);
  state = readArchiveDocuments(state, "cam01-review", "cam02-review");
  assert.match(getNextObjective(state), /Read CAM_INDEX/);

  state = openStoryFile(state, "CAM_INDEX");
  assert.match(getNextObjective(state), /Replay CAMERA 01/);
  state = recordCameraEvidence(state, "CAM01_RELOCATED_SHADOW");
  assert.match(getNextObjective(state), /Replay CAMERA 02/);
  state = recordCameraEvidence(state, "CAM02_FALSE_REFLECTION");
  assert.match(getNextObjective(state), /CAMERA_01_INCIDENT_REPORT\.pdf.*CAMERA_02_SERVER_ANALYSIS\.pdf.*SURVEILLANCE_LOG_004\.log/);

  state = recordArchiveDocumentRead(state, "surveillance-log-004");
  assert.ok(!state.readDocumentIds.includes("cam01-incident-report"));
  assert.ok(!state.readDocumentIds.includes("cam02-server-analysis"));
  assert.match(getNextObjective(state), /CAMERA_01_INCIDENT_REPORT\.pdf/);
  state = readArchiveDocuments(state, "cam01-incident-report", "cam02-server-analysis");
  assert.match(getNextObjective(state), /Open INCIDENT_57\.txt/);
  state = openStoryFile(state, "INCIDENT_57");
  assert.match(getNextObjective(state), /Run TRACE/);

  let contact = stateAtCamera03FirstVisit();
  contact = run(contact, "CAMERA 03").state;
  contact = recordCamera03ScarePlayed(contact, { timestamp: "03:22:52" });
  contact = recordArchiveDocumentRead(contact, "cam03-contact-log");
  assert.ok(!contact.readDocumentIds.includes("cam03-entity-report"));
  assert.ok(!contact.readDocumentIds.includes("unknown-signal-report"));
  assert.match(getNextObjective(contact), /CAMERA_03_UNKNOWN_ENTITY\.pdf/);
});

test("STATUS reports accurate saved counts, decisions, clues, and fixed integrity", () => {
  const state = unlockEndingPath({ signal: "FOLLOW SIGNAL", nisa: "TRUST NISA", evidence: "PRESERVE FOOTAGE" });
  const first = run(state, "STATUS");
  const second = run(first.state, "STATUS");
  const text = first.lines.map(({ text: line }) => line).join(" ");
  assert.match(text, /RECORDS OPENED: 6\/6/);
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

test("TRACE must be run first and the route reflects the selected signal", () => {
  assert.match(run(startGame(), "CHOOSE FOLLOW SIGNAL").lines[0].text, /RUN TRACE FIRST/);
  let state = advance(startGame(), "TRACE", "CHOOSE TRUST NISA").state;
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  assert.match(run(state, "TRACE").lines[1].text, /NISA \/ SESSION 57.*FOLLOWED SIGNAL/);
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.match(run(state, "TRACE").lines[1].text, /LINK SEVERED/);
});

test("choices require their source, can be changed, and do not duplicate repeated events", () => {
  assert.match(run(startGame(), "CHOOSE TRUST NISA").lines[0].text, /READ NISA\.MEMO FIRST/);
  assert.match(run(startGame(), "CHOOSE PRESERVE FOOTAGE").lines[0].text, /OPEN CAMERA 03 FIRST/);

  let state = advance(startGame(), "READ BOOT.LOG", "READ NISA.MEMO", "CHOOSE TRUST NISA").state;
  const count = state.choiceHistory.length;
  const repeated = run(state, "CHOOSE TRUST NISA");
  assert.equal(repeated.state.choiceHistory.length, count);
  assert.match(repeated.lines[0].text, /ALREADY SAVED/);
  state = run(repeated.state, "CHOOSE REPORT NISA").state;
  assert.equal(state.choices.nisa, "report");
  state = advanceToIncident(state);
  state = advance(
    state,
    "TRACE",
    "CHOOSE SEVER LINK",
    "READ MIRROR_MAP",
    "CAMERA 03",
    "CHOOSE PRESERVE FOOTAGE",
    "CHOOSE PURGE FOOTAGE",
  ).state;
  assert.equal(state.choices.evidence, "purge");
  assert.equal(state.choiceHistory.length, 5);
});

test("Nisa choice changes the Mirror Map unlock route without creating a dead end", () => {
  let state = advance(startGame(), "READ BOOT.LOG", "READ NISA.MEMO", "CHOOSE TRUST NISA").state;
  state = advanceToIncident(state);
  state = advance(state, "TRACE", "CHOOSE SEVER LINK").state;
  assert.match(run(state, "READ MIRROR_MAP").lines[0].text, /MIRROR_MAP IS SEALED/);
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  state = openStoryFile(state, "MIRROR_MAP");
  assert.equal(state.readDocumentIds.includes("mirror-map"), true);

  state = run(state, "CHOOSE REPORT NISA").state;
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.equal(openStoryFile(state, "MIRROR_MAP").readDocumentIds.includes("mirror-map"), true);
});

test("RESCUE NISA ending requires trust, follow, and preserved footage", () => {
  const state = unlockEndingPath();
  const ending = run(state, "CHOOSE RESCUE NISA");
  assert.equal(ending.state.ending, "RESCUE NISA");
  assert.equal(ending.state.finalScarePlayed, false, "a newly reached ending should play the finale once");
  assert.match(ending.lines[0].text, /ENDING 01/);
  assert.ok(ending.state.storyClues.length >= 6);
  assert.match(run(ending.state, "STATUS").lines.map(({ text }) => text).join(" "), /ENDING: RESCUE NISA/);

  const reported = unlockEndingPath({ nisa: "REPORT NISA" });
  assert.match(run(reported, "CHOOSE RESCUE NISA").lines[0].text, /RESCUE NISA LOCKED/);
});

test("SHUT DOWN NODE ending requires report and sever, and is reachable", () => {
  const state = unlockEndingPath({ nisa: "REPORT NISA", signal: "SEVER LINK", evidence: "PURGE FOOTAGE" });
  const ending = run(state, "CHOOSE SHUT DOWN NODE");
  assert.equal(ending.state.ending, "SHUT DOWN NODE");
  assert.equal(ending.state.finalScarePlayed, false, "a newly reached ending should play the finale once");
  assert.match(ending.lines[0].text, /ENDING 02/);

  const trusting = unlockEndingPath({ nisa: "TRUST NISA", signal: "FOLLOW SIGNAL" });
  assert.match(run(trusting, "CHOOSE SHUT DOWN NODE").lines[0].text, /REPORT NISA AND CHOOSE SEVER LINK/);
});

test("PUBLISH EVIDENCE requires preserved footage and is reachable", () => {
  const state = unlockEndingPath();
  const ending = run(state, "CHOOSE PUBLISH EVIDENCE");
  assert.equal(ending.state.ending, "PUBLISH EVIDENCE");
  assert.equal(ending.state.finalScarePlayed, false, "a newly reached ending should play the finale once");
  const purged = unlockEndingPath({ evidence: "PURGE FOOTAGE" });
  assert.match(run(purged, "CHOOSE PUBLISH EVIDENCE").lines[0].text, /PRESERVE CAMERA 03 FOOTAGE/);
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

test("FILES exposes optional Nisahmet🤍 personal photo without changing archive count or story state", () => {
  const state = startGame();
  const files = run(state, "FILES");
  assert.equal(SECRET_FILES.length, 6);
  assert.equal(files.actions.length, 6);
  assert.equal(files.showPersonalPhoto, true);
  assert.equal(files.personalPhoto, undefined);

  const opened = run(state, "READ Nisahmet🤍");
  assert.deepEqual(opened.personalPhoto, { name: "Nisahmet🤍", src: "/assets/nisahmet.jpg" });
  assert.deepEqual(opened.state, state);
});

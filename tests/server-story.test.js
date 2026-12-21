import test from "node:test";
import assert from "node:assert/strict";
import {
  createStoryState,
  loadStoryState,
  normalizeStoryState,
  processServerCommand,
  recordCameraScarePlayed,
  recordCamera03ScarePlayed,
  recordCameraEvidence,
  saveStoryState,
  SECRET_FILES,
  STORY_CLUES,
  STORY_STORAGE_KEY,
} from "../server-story.js";

function run(state, command) {
  return processServerCommand(state, command);
}

function advance(state, ...commands) {
  let result;
  for (const command of commands) {
    result = run(state, command);
    state = result.state;
  }
  return { state, result };
}

function startGame() {
  return run(createStoryState(), "START INVESTIGATION").state;
}

function unlockEndingPath({
  nisa = "TRUST NISA",
  evidence = "PRESERVE FOOTAGE",
  signal = nisa === "REPORT NISA" ? "SEVER LINK" : "FOLLOW SIGNAL",
} = {}) {
  return advance(
    startGame(),
    "READ BOOT.LOG",
    "READ NISA.MEMO",
    `CHOOSE ${nisa}`,
    "CAMERA 01",
    "CAMERA 02",
    "READ CAM_INDEX",
    "READ INCIDENT_57",
    "TRACE",
    `CHOOSE ${signal}`,
    "READ MIRROR_MAP",
    "CAMERA 03",
    `CHOOSE ${evidence}`,
    "READ LAST_PACKET",
  ).state;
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

test("the six archive records unlock in order and always explain sealed requirements", () => {
  assert.equal(SECRET_FILES.length, 6);
  assert.equal(STORY_CLUES.length, 6);
  let state = startGame();
  const initial = run(state, "FILES");
  for (const file of SECRET_FILES) assert.ok(initial.lines.some(({ text }) => text.includes(file.id)));
  assert.match(initial.lines.find(({ text }) => text.includes("NISA.MEMO")).text, /READ BOOT\.LOG FIRST/);
  assert.equal(initial.actions.find((action) => action.command === "READ BOOT.LOG").disabled, false);
  assert.ok(initial.actions.some((action) => action.disabled));

  state = run(state, "READ BOOT.LOG").state;
  assert.match(run(state, "READ CAM_INDEX").lines[0].text, /READ NISA\.MEMO FIRST/);
  state = run(state, "READ NISA.MEMO").state;
  assert.match(run(state, "READ CAM_INDEX").lines[0].text, /VIEW CAMERA 01 AND CAMERA 02/);
  state = advance(state, "CAMERA 01", "CAMERA 02").state;
  state = run(state, "READ CAM_INDEX").state;
  state = run(state, "READ INCIDENT_57").state;
  assert.match(run(state, "READ MIRROR_MAP").lines[0].text, /RUN TRACE FIRST/);
  state = advance(state, "TRACE", "CHOOSE TRUST NISA", "CHOOSE FOLLOW SIGNAL").state;
  state = run(state, "READ MIRROR_MAP").state;
  assert.match(run(state, "READ LAST_PACKET").lines[0].text, /VIEW CAMERA 03/);
  state = advance(state, "CAMERA 03", "CHOOSE PRESERVE FOOTAGE").state;
  const lastPacket = run(state, "READ LAST_PACKET");
  assert.match(lastPacket.lines.map(({ text }) => text).join(" "), /two voices speaking/);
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
  assert.match(run(state, "CAMERA 03").lines[0].text, /READ MIRROR_MAP FIRST/);
  for (const id of ["01", "02"]) {
    const result = run(state, `CAMERA ${id}`);
    assert.equal(result.camera.id, id);
    assert.equal(result.camera.firstView, true);
    assert.match(result.lines[1].text, /STATIC REFERENCE FRAME/);
    assert.match(result.lines[1].text, /NO CCTV VIDEO ASSET/);
    state = result.state;
  }
  state = advance(
    state,
    "READ BOOT.LOG",
    "READ NISA.MEMO",
    "CHOOSE TRUST NISA",
    "READ CAM_INDEX",
    "READ INCIDENT_57",
    "TRACE",
    "CHOOSE FOLLOW SIGNAL",
    "READ MIRROR_MAP",
  ).state;
  const cameraThree = run(state, "CAMERA 03");
  assert.equal(cameraThree.camera.firstView, true);
  state = cameraThree.state;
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
  let state = unlockEndingPath();
  const clueCountBeforeRevisits = state.storyClues.length;
  for (const id of ["01", "02", "03"]) {
    assert.equal(state.cameraVisitCounts[id], 1, `CAMERA ${id} has an independent first visit`);
    const secondVisit = run(state, `CAMERA ${id}`);
    state = secondVisit.state;
    assert.equal(secondVisit.camera.stage, 2);
    assert.equal(secondVisit.camera.visitCount, 2);
    assert.equal(secondVisit.camera.scare, id === "03");
    assert.ok(secondVisit.camera.anomaly);

    const replay = run(state, `CAMERA ${id}`);
    state = replay.state;
    assert.equal(replay.camera.stage, 2);
    assert.equal(replay.camera.visitCount, 2, "replay after visit two does not increase the saved count");
    assert.equal(state.cameraVisitCounts[id], 2);
    assert.equal(replay.camera.scare, id === "03");
  }
  state = recordCamera03ScarePlayed(state);
  assert.equal(run(state, "CAMERA 03").camera.scare, false, "the completed special scare does not replay");
  assert.equal(state.storyClues.length, clueCountBeforeRevisits, "repeat visits do not duplicate camera clues");
});

test("new camera evidence is unique, independent from ending clues, and persistent", () => {
  let state = startGame();
  state = recordCameraEvidence(state, "CAM01_RELOCATED_SHADOW");
  state = recordCameraEvidence(state, "CAM01_RELOCATED_SHADOW");
  state = recordCameraEvidence(state, "NOT_REAL_EVIDENCE");
  state = recordCameraEvidence(state, "CAM02_FALSE_REFLECTION");
  assert.deepEqual(state.cameraEvidence, ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"]);
  assert.deepEqual(state.storyClues, [], "optional camera evidence does not alter ending prerequisites");

  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  state = recordCamera03ScarePlayed(state);
  assert.equal(saveStoryState(state, storage), true);
  const loaded = loadStoryState(storage);
  assert.deepEqual(loaded.state.cameraEvidence, state.cameraEvidence);
  assert.equal(loaded.state.camera03ScarePlayed, true);
  assert.deepEqual(normalizeStoryState({ cameraVisitCounts: { "01": 100, "02": 3, "03": -4 } }).cameraVisitCounts, {
    "01": 2, "02": 2, "03": 0,
  });
});

test("STATUS reports accurate saved counts, decisions, clues, and fixed integrity", () => {
  const state = unlockEndingPath({ signal: "FOLLOW SIGNAL", nisa: "TRUST NISA", evidence: "PRESERVE FOOTAGE" });
  const first = run(state, "STATUS");
  const second = run(first.state, "STATUS");
  const text = first.lines.map(({ text: line }) => line).join(" ");
  assert.match(text, /RECORDS OPENED: 6\/6/);
  assert.match(text, /CCTV RECORDINGS VIEWED: 3\/3/);
  assert.match(text, /CCTV VISITS: CAM_01 VISIT 01 SUSPICIOUS \/\/ CAM_02 VISIT 01 SUSPICIOUS \/\/ CAM_03 VISIT 01 SUSPICIOUS \/\/ CAM_03 JUMPSCARE: PENDING \/\/ NEW EVIDENCE: 0\/3/);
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
  state = advance(
    state,
    "CAMERA 01",
    "CAMERA 02",
    "READ CAM_INDEX",
    "READ INCIDENT_57",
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
  let state = advance(startGame(), "READ BOOT.LOG", "READ NISA.MEMO", "CHOOSE TRUST NISA", "CAMERA 01", "CAMERA 02", "READ CAM_INDEX", "READ INCIDENT_57", "TRACE", "CHOOSE SEVER LINK").state;
  assert.match(run(state, "READ MIRROR_MAP").lines[0].text, /TRUST NISA, THEN CHOOSE FOLLOW SIGNAL/);
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  assert.equal(run(state, "READ MIRROR_MAP").state.discoveredFiles.includes("MIRROR_MAP"), true);

  state = run(state, "CHOOSE REPORT NISA").state;
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.equal(run(state, "READ MIRROR_MAP").state.discoveredFiles.includes("MIRROR_MAP"), true);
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
  assert.equal(loaded.state.cameraVisitCounts["03"], 1);
  assert.deepEqual(loaded.state.cameraScaresPlayed, ["02"]);
  assert.equal(loaded.state.choiceHistory.length, 3);
  assert.equal(loadStoryState({ getItem: () => "not-json" }).corrupted, true);
  assert.equal(saveStoryState(progress, { setItem: () => { throw new Error("blocked"); } }), false);
});

test("final scare playback is saved once and legacy completed endings do not replay it", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const state = createStoryState();
  assert.equal(state.finalScarePlayed, false);
  state.ending = "PUBLISH EVIDENCE";
  state.finalScarePlayed = true;
  assert.equal(saveStoryState(state, storage), true);
  assert.equal(loadStoryState(storage).state.finalScarePlayed, true);
  assert.equal(normalizeStoryState({ ending: "RESCUE NISA" }).finalScarePlayed, true);
  assert.equal(normalizeStoryState({ ending: "SHUT DOWN NODE", finalScarePlayed: false }).finalScarePlayed, false);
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

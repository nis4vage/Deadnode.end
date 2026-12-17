import test from "node:test";
import assert from "node:assert/strict";
import {
  createStoryState,
  loadStoryState,
  normalizeStoryState,
  processServerCommand,
  saveStoryState,
  SECRET_FILES,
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

function unlockEndingPath({ nisa = "TRUST NISA", evidence = "PRESERVE FOOTAGE", signal = "FOLLOW SIGNAL" } = {}) {
  const { state } = advance(
    createStoryState(),
    "READ BOOT.LOG",
    "READ NISA.MEMO",
    `CHOOSE ${nisa}`,
    "READ CAM_INDEX",
    "CAMERA 01",
    "CAMERA 02",
    "READ INCIDENT_57",
    "TRACE",
    `CHOOSE ${signal}`,
    "READ MIRROR_MAP",
    "CAMERA 03",
    `CHOOSE ${evidence}`,
    "READ LAST_PACKET",
  );
  return state;
}

function unlockAllFileGates() {
  return advance(
    createStoryState(),
    "READ BOOT.LOG",
    "READ NISA.MEMO",
    "READ CAM_INDEX",
    "CAMERA 01",
    "CAMERA 02",
    "READ INCIDENT_57",
    "TRACE",
    "CHOOSE FOLLOW SIGNAL",
    "READ MIRROR_MAP",
    "CAMERA 03",
    "CHOOSE PRESERVE FOOTAGE",
  ).state;
}

test("HELP explains commands, saved progress, and fictional scope", () => {
  const result = run(createStoryState(), "help");
  const text = result.lines.map(({ text: value }) => value).join(" ");
  for (const command of ["HELP", "FILES", "READ", "STATUS", "CAMERA", "TRACE", "CHOOSE", "EXIT"]) {
    assert.match(text, new RegExp(command));
  }
  assert.match(text, /saved locally/i);
  assert.match(text, /fictional simulations/i);
});

test("FILES reveals all six records with clear progressive unlock instructions", () => {
  let state = createStoryState();
  const initial = run(state, "FILES");
  assert.equal(SECRET_FILES.length, 6);
  for (const file of SECRET_FILES) assert.ok(initial.lines.some(({ text }) => text.includes(file.id)));
  assert.match(initial.lines.find(({ text }) => text.includes("NISA.MEMO")).text, /READ BOOT\.LOG FIRST/);

  state = run(state, "READ BOOT.LOG").state;
  assert.match(run(state, "READ CAM_INDEX").lines[0].text, /READ NISA\.MEMO FIRST/);
  assert.equal(run(state, "READ NISA.MEMO").state.discoveredFiles.length, 2);
  state = run(state, "READ NISA.MEMO").state;
  const cameraIndex = run(state, "READ CAM_INDEX");
  assert.match(cameraIndex.lines[0].text, /CAM_INDEX \/\/ CAMERA MAP/);
  state = cameraIndex.state;
  assert.match(run(state, "READ INCIDENT_57").lines[0].text, /CAMERA 01 AND CAMERA 02/);

  state = advance(state, "CAMERA 01", "CAMERA 02").state;
  state = run(state, "READ INCIDENT_57").state;
  assert.match(run(state, "READ MIRROR_MAP").lines[0].text, /RUN TRACE/);
  state = advance(state, "TRACE", "CHOOSE FOLLOW SIGNAL").state;
  state = run(state, "READ MIRROR_MAP").state;
  assert.match(run(state, "READ LAST_PACKET").lines[0].text, /CAMERA 03/);
  state = advance(state, "CAMERA 03", "CHOOSE PRESERVE FOOTAGE").state;
  const lastPacket = run(state, "READ LAST_PACKET");
  assert.match(lastPacket.lines.map(({ text: value }) => value).join(" "), /two voices speaking/);
  assert.equal(lastPacket.state.discoveredFiles.length, 6);
  assert.equal(lastPacket.state.storyClues.length, 10);
});

test("each archive file has distinct content and repeated reads do not duplicate progress", () => {
  const stateWithUnlockedFiles = unlockAllFileGates();
  const storyTexts = SECRET_FILES.map((file) =>
    run(stateWithUnlockedFiles, `READ ${file.id}`).lines.map(({ text }) => text).join(" "),
  );
  assert.equal(new Set(storyTexts).size, 6);
  assert.equal(run(createStoryState(), "READ MISSING.FILE").lines[0].text.includes("FILE NOT FOUND"), true);

  const state = unlockEndingPath();
  const readAgain = run(state, "READ BOOT.LOG").state;
  assert.equal(readAgain.discoveredFiles.length, state.discoveredFiles.length);
  assert.equal(readAgain.storyClues.length, state.storyClues.length);
});

test("CAMERA menu and all three recordings are fictional and uniquely counted", () => {
  const menu = run(createStoryState(), "CAMERA");
  assert.equal(menu.actions.length, 3);
  let state = createStoryState();
  for (const id of ["01", "02", "03"]) {
    const result = run(state, `CAMERA ${id}`);
    assert.equal(result.camera.id, id);
    assert.match(result.lines[1].text, /no real camera/i);
    state = result.state;
  }
  state = run(state, "CAMERA 02").state;
  assert.deepEqual(state.cameraViews, ["01", "02", "03"]);
  assert.equal(state.storyClues.filter((clue) => clue === "CAM_02").length, 1);
  assert.match(run(state, "CAMERA 99").lines[0].text, /COMMAND NOT RECOGNIZED/);
});

test("STATUS accurately reports counts, decisions, clues, requirements, and stable integrity", () => {
  const state = unlockEndingPath({ signal: "SEVER LINK", evidence: "PURGE FOOTAGE", nisa: "REPORT NISA" });
  const first = run(state, "STATUS");
  const second = run(first.state, "STATUS");
  const text = first.lines.map(({ text: value }) => value).join(" ");
  assert.match(text, /RECORDS OPENED: 6\/6/);
  assert.match(text, /CCTV RECORDINGS VIEWED: 3\/3/);
  assert.match(text, /STORY CLUES DISCOVERED: 10\/10/);
  assert.match(text, /TRACE: SEVER/);
  assert.match(text, /NISA: REPORT/);
  assert.match(text, /FOOTAGE: PURGE/);
  assert.match(text, /FINAL REQUIREMENTS: MET/);
  assert.equal(first.lines[1].text, second.lines[1].text);
});

test("TRACE follows the selected route and both choices require opening TRACE", () => {
  assert.match(run(createStoryState(), "CHOOSE FOLLOW SIGNAL").lines[0].text, /RUN TRACE FIRST/);
  let state = run(createStoryState(), "TRACE").state;
  state = run(state, "CHOOSE FOLLOW SIGNAL").state;
  assert.match(run(state, "TRACE").lines[1].text, /FOLLOWED SIGNAL/);
  state = run(state, "CHOOSE SEVER LINK").state;
  assert.match(run(state, "TRACE").lines[1].text, /LINK SEVERED/);
});

test("Nisa and footage choices require their source and can be changed later", () => {
  assert.match(run(createStoryState(), "CHOOSE TRUST NISA").lines[0].text, /READ NISA\.MEMO FIRST/);
  assert.match(run(createStoryState(), "CHOOSE PRESERVE FOOTAGE").lines[0].text, /OPEN CAMERA 03 FIRST/);

  let state = advance(createStoryState(), "READ BOOT.LOG", "READ NISA.MEMO", "CHOOSE TRUST NISA").state;
  state = run(state, "CHOOSE REPORT NISA").state;
  assert.equal(state.choices.nisa, "report");
  state = advance(state, "READ CAM_INDEX", "CAMERA 03", "CHOOSE PRESERVE FOOTAGE", "CHOOSE PURGE FOOTAGE").state;
  assert.equal(state.choices.evidence, "purge");
});

test("RESCUE NISA is unlocked only by trust, preserved evidence, and full investigation", () => {
  const state = unlockEndingPath({ nisa: "TRUST NISA", evidence: "PRESERVE FOOTAGE", signal: "FOLLOW SIGNAL" });
  const ending = run(state, "CHOOSE RESCUE NISA");
  assert.equal(ending.state.ending, "RESCUE NISA");
  assert.match(ending.lines[0].text, /ENDING 01/);
  assert.ok(ending.state.storyClues.length >= 10);

  const reported = unlockEndingPath({ nisa: "REPORT NISA" });
  assert.match(run(reported, "CHOOSE RESCUE NISA").lines[0].text, /RESCUE NISA LOCKED/);
});

test("SHUT DOWN NODE follows the severed trace and remains reachable", () => {
  const state = unlockEndingPath({ signal: "SEVER LINK" });
  const ending = run(state, "CHOOSE SHUT DOWN NODE");
  assert.equal(ending.state.ending, "SHUT DOWN NODE");
  assert.match(ending.lines[0].text, /ENDING 02/);

  const following = unlockEndingPath({ signal: "FOLLOW SIGNAL" });
  assert.match(run(following, "CHOOSE SHUT DOWN NODE").lines[0].text, /RUN TRACE AGAIN AND CHOOSE SEVER/);
});

test("PUBLISH EVIDENCE requires preservation and four opened records", () => {
  const state = unlockEndingPath();
  assert.equal(run(state, "CHOOSE PUBLISH EVIDENCE").state.ending, "PUBLISH EVIDENCE");
  const purged = unlockEndingPath({ evidence: "PURGE FOOTAGE" });
  assert.match(run(purged, "CHOOSE PUBLISH EVIDENCE").lines[0].text, /PRESERVE CAMERA 03 FOOTAGE/);
});

test("local save restores all progress, validates data, and reports storage failures", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const progress = unlockEndingPath({ signal: "SEVER LINK" });
  progress.ending = "SHUT DOWN NODE";
  assert.equal(saveStoryState(progress, storage), true);
  assert.equal(values.has(STORY_STORAGE_KEY), true);
  const loaded = loadStoryState(storage);
  assert.equal(loaded.available, true);
  assert.equal(loaded.saved, true);
  assert.deepEqual(loaded.state, normalizeStoryState(progress));
  assert.equal(loadStoryState({ getItem: () => "not-json" }).corrupted, true);
  assert.equal(saveStoryState(progress, { setItem: () => { throw new Error("blocked"); } }), false);
});

test("EXIT preserves local progress and unknown commands fail explicitly", () => {
  assert.equal(run(createStoryState(), "EXIT").exit, true);
  assert.match(run(createStoryState(), "FORMAT C:").lines[0].text, /COMMAND NOT RECOGNIZED/);
});

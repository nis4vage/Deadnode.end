import test from "node:test";
import assert from "node:assert/strict";
import { createStoryState, processServerCommand, SECRET_FILES } from "../server-story.js";

function run(state, command) {
  return processServerCommand(state, command);
}

function readThreeFiles(state) {
  for (const id of ["BOOT.LOG", "NISA.MEMO", "INCIDENT_57"]) {
    state = run(state, `READ ${id}`).state;
  }
  return state;
}

function unlockFinale({ nisa = "TRUST NISA", evidence = "PRESERVE FOOTAGE", signal = "FOLLOW SIGNAL", fileCount = 3 } = {}) {
  let state = createStoryState();
  const fileIds = ["BOOT.LOG", "NISA.MEMO", "INCIDENT_57", "MIRROR_MAP"];
  for (const id of fileIds.slice(0, fileCount)) state = run(state, `READ ${id}`).state;
  state = run(state, "CAMERA 03").state;
  state = run(state, `CHOOSE ${evidence}`).state;
  state = run(state, `CHOOSE ${nisa}`).state;
  state = run(state, "TRACE").state;
  return run(state, `CHOOSE ${signal}`).state;
}

test("HELP lists all supported commands and fictional simulation scope", () => {
  const result = run(createStoryState(), "help");
  const text = result.lines.map((entry) => entry.text).join(" ");
  for (const command of ["HELP", "FILES", "READ", "STATUS", "CAMERA", "TRACE", "CHOOSE", "EXIT"]) {
    assert.match(text, new RegExp(command));
  }
  assert.match(text, /fictional simulations/i);
});

test("FILES reveals six unique records, and every record adds distinct story clues", () => {
  const listing = run(createStoryState(), "FILES");
  assert.equal(SECRET_FILES.length, 6);
  for (const file of SECRET_FILES) assert.ok(listing.lines.some(({ text }) => text.includes(file.id)));

  const storyTexts = SECRET_FILES.map((file) => run(createStoryState(), `READ ${file.id}`).lines.map(({ text }) => text).join(" "));
  assert.equal(new Set(storyTexts).size, 6);
  assert.match(run(createStoryState(), "READ MISSING.FILE").lines[0].text, /FILE NOT FOUND/);
});

test("STATUS returns a corrupted node report, story logs, and progress", () => {
  const result = run(readThreeFiles(createStoryState()), "STATUS");
  assert.ok(result.lines.some(({ text }) => /CORRUPTED/.test(text)));
  assert.ok(result.lines.some(({ text }) => /UNKNOWN_NODE_57/.test(text)));
  assert.ok(result.lines.some(({ text }) => /3 RECORD/.test(text)));
});

test("CAMERA opens three fictional CCTV feeds without requesting real camera access", () => {
  const menu = run(createStoryState(), "CAMERA");
  assert.equal(menu.actions.length, 3);
  for (const feedId of ["01", "02", "03"]) {
    const result = run(createStoryState(), `CAMERA ${feedId}`);
    assert.equal(result.camera.id, feedId);
    assert.match(result.lines[1].text, /no real camera/i);
  }
  assert.match(run(createStoryState(), "CAMERA 99").lines[0].text, /COMMAND NOT RECOGNIZED/);
});

test("TRACE exposes fictional routing and offers follow-or-sever choices", () => {
  const result = run(createStoryState(), "TRACE");
  assert.ok(result.lines.some(({ text }) => /FICTIONAL ROUTE/.test(text)));
  assert.deepEqual(result.actions.map(({ command }) => command), ["CHOOSE FOLLOW SIGNAL", "CHOOSE SEVER LINK"]);
});

test("trust, report, preserve, purge, follow, and sever decisions change the story state", () => {
  const choices = [
    ["TRUST NISA", (state) => state.choices.nisa, "trust"],
    ["REPORT NISA", (state) => state.choices.nisa, "report"],
    ["PRESERVE FOOTAGE", (state) => state.choices.evidence, "preserve"],
    ["PURGE FOOTAGE", (state) => state.choices.evidence, "purge"],
    ["FOLLOW SIGNAL", (state) => state.choices.signal, "follow"],
    ["SEVER LINK", (state) => state.choices.signal, "sever"],
  ];
  for (const [choice, select, expected] of choices) {
    const result = run(createStoryState(), `CHOOSE ${choice}`);
    assert.equal(select(result.state), expected);
  }
});

test("the RESCUE ending requires trust and preserved footage", () => {
  let state = unlockFinale({ nisa: "TRUST NISA", evidence: "PRESERVE FOOTAGE", signal: "FOLLOW SIGNAL" });
  const rescued = run(state, "CHOOSE RESCUE");
  assert.equal(rescued.state.ending, "RESCUE");
  assert.match(rescued.lines[0].text, /ENDING 01/);

  state = unlockFinale({ nisa: "REPORT NISA", evidence: "PURGE FOOTAGE" });
  const locked = run(state, "CHOOSE RESCUE");
  assert.equal(locked.state.ending, null);
  assert.match(locked.lines[0].text, /RESCUE ROUTE LOCKED/);
});

test("the CONTAIN ending changes according to whether the signal was severed", () => {
  const sealed = run(unlockFinale({ signal: "SEVER LINK" }), "CHOOSE CONTAIN");
  assert.equal(sealed.state.ending, "CONTAIN");
  assert.match(sealed.lines[0].text, /ENDING 02 \/\/ SEALED ROOM/);

  const followed = run(unlockFinale({ signal: "FOLLOW SIGNAL" }), "CHOOSE CONTAIN");
  assert.match(followed.lines[0].text, /ENDING 02 \/\/ TWO INSIDE/);
});

test("the BROADCAST ending requires preserved evidence and four discovered files", () => {
  let state = unlockFinale({ fileCount: 4 });
  const ending = run(state, "CHOOSE BROADCAST");
  assert.equal(ending.state.ending, "BROADCAST");
  assert.match(ending.lines[0].text, /ENDING 03/);

  state = unlockFinale({ fileCount: 3 });
  assert.match(run(state, "CHOOSE BROADCAST").lines[0].text, /BROADCAST ROUTE LOCKED/);
});

test("EXIT returns to the archive and unknown commands fail explicitly", () => {
  assert.equal(run(createStoryState(), "EXIT").exit, true);
  assert.match(run(createStoryState(), "FORMAT C:").lines[0].text, /COMMAND NOT RECOGNIZED/);
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ARCHIVE_DOCUMENTS,
  CORE_STORY_DOCUMENT_IDS,
  VISIBLE_ARCHIVE_DOCUMENT_IDS,
  getArchiveDocument,
  getArchiveDocumentForStoryFile,
  getArchiveLoadErrorKey,
  getArchiveDocumentStatus,
  getArchiveReviewRequirement,
  renderArchiveTextContent,
} from "../document-archive.js";
import {
  createStoryState,
  canOpenCamera03,
  getInvestigationTasks,
  loadStoryState,
  recordArchiveDocumentOpened,
  recordArchiveDocumentRead,
  recordCamera03ScarePlayed,
  recordCameraEvidence,
  saveStoryState,
  STORY_STORAGE_KEY,
} from "../server-story.js";

test("FILES shows only the three selected story documents while Nisahmet remains separate", () => {
  assert.deepEqual(VISIBLE_ARCHIVE_DOCUMENT_IDS, [
    "personnel-disappearance",
    "surveillance-log-004",
    "mirror-map",
  ]);
  assert.deepEqual(CORE_STORY_DOCUMENT_IDS, VISIBLE_ARCHIVE_DOCUMENT_IDS);
  assert.ok(!VISIBLE_ARCHIVE_DOCUMENT_IDS.includes("personal-photo"));
});

test("only an actual HTTP 404 is reported as a missing archive document", () => {
  assert.equal(getArchiveLoadErrorKey({ status: 404 }), "archive.documentNotFound");
  assert.equal(getArchiveLoadErrorKey({ status: 500 }), "archive.documentLoadError");
  assert.equal(getArchiveLoadErrorKey(new TypeError("network failure")), "archive.documentLoadError");
  assert.equal(getArchiveLoadErrorKey(null), "archive.documentLoadError");
});

test("every archive card points to a real, non-empty local document with matching format", () => {
  assert.ok(ARCHIVE_DOCUMENTS.length >= 10);
  for (const doc of ARCHIVE_DOCUMENTS) {
    const diskPath = path.join(process.cwd(), "public", doc.path.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `missing ${doc.fileName}: ${diskPath}`);
    const bytes = fs.readFileSync(diskPath);
    assert.ok(bytes.length > 100, `${doc.fileName} is empty or only a placeholder`);
    assert.ok(doc.fileName.toLowerCase().endsWith(doc.format === "HTML" ? ".html" : doc.format === "LOG" ? ".log" : doc.format === "IMAGE" ? ".webp" : `.${doc.format.toLowerCase()}`));
    if (doc.format === "PDF") {
      assert.equal(bytes.subarray(0, 8).toString("ascii"), "%PDF-1.4");
      assert.ok(bytes.includes(Buffer.from("%%EOF")), `${doc.fileName} must be a complete PDF`);
    }
    if (["TXT", "LOG"].includes(doc.format)) {
      assert.ok(bytes.toString("utf8").trim().length > 100, `${doc.fileName} must contain readable narrative/log lines`);
    }
    if (doc.format === "HTML") {
      assert.match(bytes.toString("utf8"), /<html[\s>]/i);
      assert.match(bytes.toString("utf8"), /<body[\s>]/i);
    }
    assert.equal(getArchiveDocumentStatus(doc, createStoryState()).openable, true, `${doc.fileName} needs a working viewer`);
    assert.equal(getArchiveDocumentStatus(doc, createStoryState()).locked, false, `${doc.fileName} must be accessible from the start`);
    if (doc.storyFile) assert.equal(getArchiveDocumentForStoryFile(doc.storyFile)?.id, doc.id);
  }
});

test("visible documents and every task reference resolve to real files in the central archive registry", () => {
  for (const id of VISIBLE_ARCHIVE_DOCUMENT_IDS) {
    const document = getArchiveDocument(id);
    assert.ok(document, `${id} must be catalogued`);
    assert.ok(document.date, `${document.fileName} needs visible date metadata`);
    assert.ok(fs.existsSync(path.join(process.cwd(), "public", document.path.replace(/^\//, ""))));
  }
  const taskDocumentIds = getInvestigationTasks(createStoryState())
    .flatMap((task) => task.requiredDocumentIds ?? []);
  for (const id of taskDocumentIds) {
    assert.ok(getArchiveDocument(id), `task references unregistered archive id: ${id}`);
    assert.ok(CORE_STORY_DOCUMENT_IDS.includes(id), `task should only require a core story document: ${id}`);
  }
  assert.deepEqual([...new Set(taskDocumentIds)].sort(), [...CORE_STORY_DOCUMENT_IDS].sort());
});

test("visible story documents reference only the selected archive loop", () => {
  const personnel = fs.readFileSync(path.join(process.cwd(), "public/documents/PERSONNEL_DISAPPEARANCE.pdf")).toString("utf8");
  const log = fs.readFileSync(path.join(process.cwd(), "public/documents/SURVEILLANCE_LOG_004.log"), "utf8");
  const map = fs.readFileSync(path.join(process.cwd(), "public/documents/MIRROR_MAP.txt"), "utf8");
  assert.match(personnel, /author of private notes/);
  assert.doesNotMatch(personnel, /NISA\.MEMO\.txt/);
  assert.match(log, /CAM01_RELOCATED_SHADOW/);
  assert.match(log, /CAM02_FALSE_REFLECTION/);
  assert.match(log, /MIRROR_MAP\.txt/);
  assert.doesNotMatch(log, /INCIDENT_57|CAM_INDEX\.html|CAMERA_01_INCIDENT_REPORT|UNKNOWN_SIGNAL_REPORT/);
  assert.match(map, /SURVEILLANCE_LOG_004\.log/);
  assert.match(map, /CAMERA 03/);
  assert.doesNotMatch(map, /BOOT\.LOG|UNKNOWN_SIGNAL\.html|LAST_PACKET\.txt|CLASSIFIED_03\.pdf/);
});

test("the three visible documents stay accessible while story-review requirements retain their sequence", () => {
  const fresh = createStoryState();
  const personnel = getArchiveDocument("personnel-disappearance");
  const surveillance = getArchiveDocument("surveillance-log-004");
  const map = getArchiveDocument("mirror-map");

  for (const document of [personnel, surveillance, map]) {
    const status = getArchiveDocumentStatus(document, fresh);
    assert.equal(status.openable, true);
    assert.equal(status.locked, false);
  }
  assert.match(getArchiveReviewRequirement(personnel, fresh), /START INVESTIGATION/);
  assert.equal(getArchiveReviewRequirement(personnel, { ...fresh, gameStarted: true }), null);
  assert.match(getArchiveReviewRequirement(surveillance, { ...fresh, gameStarted: true }), /CAPTURE CRITICAL-VISIT EVIDENCE/);
  const evidenceReady = {
    ...fresh,
    gameStarted: true,
    cameraEvidence: ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"],
  };
  assert.equal(getArchiveReviewRequirement(surveillance, evidenceReady), null);
  const openedSurveillance = recordArchiveDocumentOpened(evidenceReady, "surveillance-log-004");
  assert.deepEqual(openedSurveillance.readDocumentIds, []);
  assert.ok(openedSurveillance.openedDocumentIds.includes("surveillance-log-004"));
  const reviewedSurveillance = recordArchiveDocumentRead(openedSurveillance, "surveillance-log-004");
  assert.ok(reviewedSurveillance.readDocumentIds.includes("surveillance-log-004"));
  assert.match(getArchiveReviewRequirement(map, reviewedSurveillance), /RUN TRACE/);
  const mapReady = {
    ...reviewedSurveillance,
    readDocumentIds: ["personnel-disappearance", "surveillance-log-004"],
    traceVisited: true,
    choices: { nisa: "trust", signal: "follow", evidence: null },
  };
  assert.equal(getArchiveReviewRequirement(map, mapReady), null);
});

test("opening a document never completes its story task or unlocks another camera", () => {
  const fresh = createStoryState();
  const surveillance = getArchiveDocument("surveillance-log-004");
  const before = { ...fresh, gameStarted: true };
  const state = recordArchiveDocumentOpened(before, "surveillance-log-004");
  assert.ok(state.openedDocumentIds.includes("surveillance-log-004"));
  assert.ok(!state.readDocumentIds.includes("surveillance-log-004"));
  assert.deepEqual(state.storyClues, before.storyClues);
  assert.deepEqual(state.cameraViews, before.cameraViews);
  assert.notEqual(getInvestigationTasks(state).find((task) => task.requiredDocumentIds?.includes("surveillance-log-004"))?.status, "complete");
  assert.equal(canOpenCamera03(state), false);
  assert.deepEqual(recordArchiveDocumentRead(before, "surveillance-log-004").readDocumentIds, []);

  let stateAfterEvidence = recordCameraEvidence(fresh, "CAM01_RELOCATED_SHADOW");
  assert.match(getArchiveReviewRequirement(surveillance, stateAfterEvidence), /CAPTURE CRITICAL-VISIT EVIDENCE/);
  stateAfterEvidence = recordCameraEvidence(stateAfterEvidence, "CAM02_FALSE_REFLECTION");
  assert.equal(getArchiveReviewRequirement(surveillance, stateAfterEvidence), null);
});

test("MIRROR_MAP shows the exact missing route prerequisite without changing its access gate", () => {
  const map = getArchiveDocument("mirror-map");
  let state = createStoryState();
  assert.equal(getArchiveDocumentStatus(map, state).locked, false);
  assert.equal(getArchiveReviewRequirement(map, state), "CAPTURE BOTH CRITICAL CAMERA EVENTS");
  state = { ...state, cameraEvidence: ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"] };
  assert.equal(getArchiveReviewRequirement(map, state), "READ SURVEILLANCE_LOG_004.log");
  state = { ...state, readDocumentIds: ["surveillance-log-004"] };
  assert.equal(getArchiveReviewRequirement(map, state), "RUN TRACE");
  state = { ...state, traceVisited: true };
  assert.equal(getArchiveReviewRequirement(map, state), "CHOOSE NISA'S ROUTE");
  state = { ...state, choices: { nisa: "trust", signal: "sever", evidence: null } };
  assert.equal(getArchiveReviewRequirement(map, state), "CHOOSE FOLLOW SIGNAL FOR THE SELECTED NISA ROUTE");
  state = { ...state, choices: { nisa: "report", signal: "follow", evidence: null } };
  assert.equal(getArchiveReviewRequirement(map, state), "CHOOSE SEVER LINK FOR THE SELECTED NISA ROUTE");
  state = { ...state, choices: { nisa: "report", signal: "sever", evidence: null } };
  assert.equal(getArchiveReviewRequirement(map, state), null);
});

test("legacy archive entries stay hidden while MIRROR_MAP keeps its intended route gate", () => {
  const fresh = createStoryState();
  const map = getArchiveDocument("mirror-map");
  const reportReady = {
    ...fresh,
    gameStarted: true,
    readDocumentIds: ["surveillance-log-004"],
    cameraEvidence: ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"],
    traceVisited: true,
    choices: { nisa: "trust", signal: "follow", evidence: null },
  };
  assert.equal(getArchiveDocumentStatus(map, reportReady).locked, false);
  assert.equal(getArchiveReviewRequirement(map, reportReady), null);
  assert.match(map.path, /\/documents\/MIRROR_MAP\.txt$/);
  assert.ok(!VISIBLE_ARCHIVE_DOCUMENT_IDS.includes("incident-57"));
  assert.ok(!VISIBLE_ARCHIVE_DOCUMENT_IDS.includes("last-packet"));
  assert.deepEqual(
    recordArchiveDocumentOpened(fresh, "incident-57").openedDocumentIds,
    [],
    "hidden legacy documents cannot enter the player's FILES list",
  );
});

test("CAM03 contact log renders the saved event time and signal state", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "public/documents/CAM03_ENTITY_CONTACT.log"), "utf8");
  const state = recordCamera03ScarePlayed(normalizeWithCriticalCamera03(createStoryState()), {
    timestamp: "03:22:54",
  });
  const contactDoc = ARCHIVE_DOCUMENTS.find((entry) => entry.id === "cam03-contact-log");
  const rendered = renderArchiveTextContent(contactDoc, source, state);
  assert.match(rendered, /EVENT_TIME: 03:22:54/);
  assert.match(rendered, /SIGNAL_STATUS: SIGNAL INTERRUPTED \/\/ 0%/);
  assert.doesNotMatch(rendered, /\{\{CAM03_/);
});

function normalizeWithCriticalCamera03(state) {
  return {
    ...state,
    gameStarted: true,
    cameraViews: ["03"],
    cameraVisitCounts: { "01": 0, "02": 0, "03": 2 },
  };
}

test("document read state is sanitized, idempotent, and persists without changing existing story progress", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const initial = { ...createStoryState(), gameStarted: true, discoveredFiles: ["BOOT.LOG"] };
  let state = recordArchiveDocumentRead(recordArchiveDocumentOpened(initial, "personnel-disappearance"), "personnel-disappearance");
  state = recordArchiveDocumentRead(state, "personnel-disappearance");
  state = recordArchiveDocumentRead(state, "not-a-real-doc");

  assert.deepEqual(state.readDocumentIds, ["personnel-disappearance"]);
  assert.deepEqual(state.discoveredFiles, ["BOOT.LOG"]);
  assert.equal(saveStoryState(state, storage), true);
  const loaded = loadStoryState(storage);
  assert.equal(loaded.saved, true);
  assert.deepEqual(loaded.state.readDocumentIds, ["personnel-disappearance"]);
  assert.deepEqual(loaded.state.discoveredFiles, ["BOOT.LOG"]);

  const corruptReadIds = {
    ...loaded.state,
    readDocumentIds: ["personnel-disappearance", "unknown-id", null, 42],
  };
  values.set(STORY_STORAGE_KEY, JSON.stringify({ state: corruptReadIds }));
  assert.deepEqual(loadStoryState(storage).state.readDocumentIds, ["personnel-disappearance"]);
});

test("new file reads stay independent while legacy saves retain bundled report progress", () => {
  const opened = recordArchiveDocumentOpened(createStoryState(), "surveillance-log-004");
  const state = recordArchiveDocumentRead(opened, "surveillance-log-004");
  assert.ok(!state.readDocumentIds.includes("cam01-incident-report"));
  assert.ok(!state.readDocumentIds.includes("cam02-server-analysis"));
  const withContact = recordArchiveDocumentRead(recordArchiveDocumentOpened(state, "cam03-contact-log"), "cam03-contact-log");
  assert.ok(!withContact.readDocumentIds.includes("cam03-entity-report"));
  assert.ok(!withContact.readDocumentIds.includes("unknown-signal-report"));

  const migrated = loadStoryState({
    getItem: () => JSON.stringify({
      state: {
        ...createStoryState(),
        fileExplorerProgressVersion: undefined,
        discoveredFiles: ["MIRROR_MAP"],
        readDocumentIds: ["surveillance-log-004", "cam03-contact-log"],
      },
    }),
  });
  assert.ok(migrated.state.readDocumentIds.includes("mirror-map"));
  assert.ok(migrated.state.readDocumentIds.includes("cam01-incident-report"));
  assert.ok(migrated.state.readDocumentIds.includes("cam02-server-analysis"));
  assert.ok(migrated.state.readDocumentIds.includes("cam03-entity-report"));
  assert.ok(migrated.state.readDocumentIds.includes("unknown-signal-report"));
});


import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ARCHIVE_DOCUMENTS,
  VISIBLE_ARCHIVE_DOCUMENT_IDS,
  getArchiveDocument,
  getArchiveDocumentForStoryFile,
  getArchiveDocumentStatus,
  renderArchiveTextContent,
} from "../document-archive.js";
import {
  createStoryState,
  getInvestigationTasks,
  loadStoryState,
  recordArchiveDocumentRead,
  recordCamera03ScarePlayed,
  recordCameraEvidence,
  saveStoryState,
  SECRET_FILES,
  STORY_STORAGE_KEY,
} from "../server-story.js";

test("FILES exposes every registered real document while Nisahmet remains separate", () => {
  assert.deepEqual(VISIBLE_ARCHIVE_DOCUMENT_IDS, ARCHIVE_DOCUMENTS.map(({ id }) => id));
  assert.equal(VISIBLE_ARCHIVE_DOCUMENT_IDS.length, ARCHIVE_DOCUMENTS.length);
  assert.ok(!VISIBLE_ARCHIVE_DOCUMENT_IDS.includes("personal-photo"));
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
    if (doc.storyFile) assert.equal(getArchiveDocumentForStoryFile(doc.storyFile)?.id, doc.id);
  }
});

test("story records and all task document references resolve through the single physical archive registry", () => {
  for (const file of SECRET_FILES) {
    const document = getArchiveDocumentForStoryFile(file.id);
    assert.ok(document, `${file.id} must map to a catalogued file`);
    assert.ok(VISIBLE_ARCHIVE_DOCUMENT_IDS.includes(document.id));
    assert.ok(fs.existsSync(path.join(process.cwd(), "public", document.path.replace(/^\//, ""))));
  }
  const taskDocumentIds = getInvestigationTasks(createStoryState())
    .flatMap((task) => task.requiredDocumentIds ?? []);
  for (const id of taskDocumentIds) {
    assert.ok(getArchiveDocument(id), `task references unregistered archive id: ${id}`);
    assert.ok(VISIBLE_ARCHIVE_DOCUMENT_IDS.includes(id), `task references hidden archive id: ${id}`);
  }
});

test("archive lock conditions follow story and camera progress and explain why files remain locked", () => {
  const fresh = createStoryState();
  const boot = ARCHIVE_DOCUMENTS.find((doc) => doc.id === "boot-log");
  const log = ARCHIVE_DOCUMENTS.find((doc) => doc.id === "server-log-008");
  const nisaMemo = ARCHIVE_DOCUMENTS.find((doc) => doc.id === "nisa-memo");
  const personnel = ARCHIVE_DOCUMENTS.find((doc) => doc.id === "personnel-001");
  const cameraIndex = ARCHIVE_DOCUMENTS.find((doc) => doc.id === "cam-index");
  const classified = ARCHIVE_DOCUMENTS.find((doc) => doc.id === "classified-03");

  assert.equal(getArchiveDocumentStatus(boot, fresh).locked, true);
  assert.match(getArchiveDocumentStatus(boot, fresh).reason, /START INVESTIGATION/);
  assert.equal(getArchiveDocumentStatus(log, { ...fresh, gameStarted: true }).locked, false);
  assert.match(getArchiveDocumentStatus(nisaMemo, { ...fresh, gameStarted: true }).reason, /BOOT.LOG.txt/);
  assert.equal(getArchiveDocumentStatus(personnel, { ...fresh, readDocumentIds: ["nisa-memo"] }).locked, false);
  assert.ok(getArchiveDocumentStatus(cameraIndex, { ...fresh, readDocumentIds: ["nisa-memo"], cameraViews: ["01"] }).locked);
  assert.equal(getArchiveDocumentStatus(cameraIndex, { ...fresh, readDocumentIds: ["nisa-memo"], cameraViews: ["01", "02"] }).locked, false);
  assert.ok(getArchiveDocumentStatus(classified, { ...fresh, traceVisited: true }).locked);
  assert.equal(getArchiveDocumentStatus(classified, { ...fresh, traceVisited: true, readDocumentIds: ["mirror-map"] }).locked, false);
});

test("new evidence reports unlock in sequence and stay bound to their own camera events", () => {
  const fresh = createStoryState();
  const doc = (id) => ARCHIVE_DOCUMENTS.find((entry) => entry.id === id);
  const cam01Report = doc("cam01-incident-report");
  const cam02Report = doc("cam02-server-analysis");
  const crossLog = doc("surveillance-log-004");
  const personnel = doc("personnel-disappearance");
  const contactLog = doc("cam03-contact-log");
  const entityReport = doc("cam03-entity-report");
  const signalReport = doc("unknown-signal-report");

  assert.ok(getArchiveDocumentStatus(personnel, fresh).locked);
  assert.equal(getArchiveDocumentStatus(personnel, { ...fresh, readDocumentIds: ["nisa-memo"] }).locked, false);
  assert.ok(getArchiveDocumentStatus(cam01Report, fresh).locked);
  assert.ok(getArchiveDocumentStatus(cam02Report, fresh).locked);
  assert.ok(getArchiveDocumentStatus(crossLog, fresh).locked);

  let state = recordCameraEvidence(fresh, "CAM01_RELOCATED_SHADOW");
  assert.equal(getArchiveDocumentStatus(cam01Report, state).locked, false);
  assert.ok(getArchiveDocumentStatus(cam02Report, state).locked);
  state = recordCameraEvidence(state, "CAM02_FALSE_REFLECTION");
  assert.equal(getArchiveDocumentStatus(cam02Report, state).locked, false);
  assert.equal(getArchiveDocumentStatus(crossLog, state).locked, false);

  assert.ok(getArchiveDocumentStatus(contactLog, fresh).locked);
  state = normalizeWithCriticalCamera03(fresh);
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:54" });
  assert.equal(getArchiveDocumentStatus(contactLog, state).locked, false);
  assert.ok(getArchiveDocumentStatus(entityReport, state).locked);
  state = recordArchiveDocumentRead(state, "cam03-contact-log");
  assert.equal(getArchiveDocumentStatus(entityReport, state).read, false);
  assert.equal(getArchiveDocumentStatus(signalReport, state).read, false);
  assert.equal(getArchiveDocumentStatus(entityReport, state).locked, false);
  state = recordArchiveDocumentRead(state, "cam03-entity-report");
  assert.equal(getArchiveDocumentStatus(signalReport, state).locked, false);
});

test("story-file locks no longer require discovery of the same file they control", () => {
  const fresh = createStoryState();
  const incident = getArchiveDocument("incident-57");
  const map = getArchiveDocument("mirror-map");
  const lastPacket = getArchiveDocument("last-packet");
  const reportReady = {
    ...fresh,
    gameStarted: true,
    readDocumentIds: ["cam-index", "surveillance-log-004"],
    storyClues: ["a", "b", "c", "d"],
    cameraEvidence: ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"],
  };
  assert.equal(getArchiveDocumentStatus(incident, reportReady).locked, false);
  assert.match(incident.path, /\/documents\/INCIDENT_57\.txt$/);
  const mapReady = {
    ...reportReady,
    readDocumentIds: [...reportReady.readDocumentIds, "incident-57"],
    traceVisited: true,
    choices: { nisa: "trust", signal: "follow", evidence: null },
  };
  assert.equal(getArchiveDocumentStatus(map, mapReady).locked, false);
  assert.match(map.path, /\/documents\/MIRROR_MAP\.txt$/);
  const packetReady = {
    ...mapReady,
    readDocumentIds: [...mapReady.readDocumentIds, "mirror-map", "cam03-contact-log", "cam03-entity-report", "unknown-signal-report"],
    cameraViews: ["03"],
    camera03ScarePlayed: true,
    cameraEvidence: [...mapReady.cameraEvidence, "CAM03_ENTITY_CONTACT"],
    choices: { ...mapReady.choices, evidence: "preserve" },
  };
  assert.equal(getArchiveDocumentStatus(lastPacket, packetReady).locked, false);
  assert.match(lastPacket.path, /\/documents\/LAST_PACKET\.txt$/);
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
  let state = recordArchiveDocumentRead(initial, "server-log-008");
  state = recordArchiveDocumentRead(state, "server-log-008");
  state = recordArchiveDocumentRead(state, "not-a-real-doc");

  assert.deepEqual(state.readDocumentIds, ["server-log-008"]);
  assert.deepEqual(state.discoveredFiles, ["BOOT.LOG"]);
  assert.equal(saveStoryState(state, storage), true);
  const loaded = loadStoryState(storage);
  assert.equal(loaded.saved, true);
  assert.deepEqual(loaded.state.readDocumentIds, ["server-log-008"]);
  assert.deepEqual(loaded.state.discoveredFiles, ["BOOT.LOG"]);

  const corruptReadIds = {
    ...loaded.state,
    readDocumentIds: ["server-log-008", "unknown-id", null, 42],
  };
  values.set(STORY_STORAGE_KEY, JSON.stringify({ state: corruptReadIds }));
  assert.deepEqual(loadStoryState(storage).state.readDocumentIds, ["server-log-008"]);
});

test("new file reads stay independent while legacy saves retain bundled report progress", () => {
  const state = recordArchiveDocumentRead(createStoryState(), "surveillance-log-004");
  assert.ok(!state.readDocumentIds.includes("cam01-incident-report"));
  assert.ok(!state.readDocumentIds.includes("cam02-server-analysis"));
  const withContact = recordArchiveDocumentRead(state, "cam03-contact-log");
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


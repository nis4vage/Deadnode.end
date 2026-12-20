import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ARCHIVE_DOCUMENTS,
  getArchiveDocumentStatus,
} from "../document-archive.js";
import {
  createStoryState,
  loadStoryState,
  recordArchiveDocumentRead,
  saveStoryState,
  STORY_STORAGE_KEY,
} from "../server-story.js";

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
  assert.match(getArchiveDocumentStatus(nisaMemo, { ...fresh, gameStarted: true }).reason, /BOOT.LOG/);
  assert.equal(getArchiveDocumentStatus(personnel, { ...fresh, discoveredFiles: ["NISA.MEMO"] }).locked, false);
  assert.ok(getArchiveDocumentStatus(cameraIndex, { ...fresh, discoveredFiles: ["NISA.MEMO"], cameraViews: ["01"] }).locked);
  assert.equal(getArchiveDocumentStatus(cameraIndex, { ...fresh, discoveredFiles: ["NISA.MEMO"], cameraViews: ["01", "02"] }).locked, false);
  assert.ok(getArchiveDocumentStatus(classified, { ...fresh, traceVisited: true }).locked);
  assert.equal(getArchiveDocumentStatus(classified, { ...fresh, traceVisited: true, discoveredFiles: ["MIRROR_MAP"] }).locked, false);
});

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


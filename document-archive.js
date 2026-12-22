const hasRead = (state, id) => Boolean(state.readDocumentIds?.includes(id));

function incident57UnlockReason(state) {
  if (!hasRead(state, "cam-index")) return "READ CAM_INDEX.html FIRST";
  if (state.storyClues.length < 4) return `DISCOVER ${4 - state.storyClues.length} MORE CLUE(S)`;
  if (!["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"].every((id) => state.cameraEvidence.includes(id))) {
    return "REVISIT CAMERAS 01 AND 02 AND ARCHIVE BOTH CRITICAL-VISIT EVENTS";
  }
  if (!hasRead(state, "surveillance-log-004")) return "READ SURVEILLANCE_LOG_004.log";
  return null;
}

function mirrorMapUnlockReason(state) {
  if (!["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"].every((id) => state.cameraEvidence.includes(id))) {
    return "CAPTURE BOTH CRITICAL CAMERA EVENTS";
  }
  if (!state.readDocumentIds.includes("surveillance-log-004")) return "READ SURVEILLANCE_LOG_004.log";
  if (!state.traceVisited) return "RUN TRACE";
  if (!state.choices.nisa) return "CHOOSE NISA'S ROUTE";
  const requiredSignal = state.choices.nisa === "trust" ? "FOLLOW SIGNAL" : "SEVER LINK";
  if (state.choices.signal !== (requiredSignal === "FOLLOW SIGNAL" ? "follow" : "sever")) {
    return `CHOOSE ${requiredSignal} FOR THE SELECTED NISA ROUTE`;
  }
  return null;
}

export const ARCHIVE_DOCUMENTS = [
  { id: "boot-log", fileName: "BOOT.LOG.txt", title: "Impossible Boot Record", format: "TXT", category: "SYSTEM LOGS", path: "/documents/BOOT.LOG.txt", folder: "SYSTEM / BOOT", access: "ARCHIVE-01", date: "2026-11-04 03:17", storyFile: "BOOT.LOG", unlock: (s) => s.gameStarted ? null : "START INVESTIGATION" },
  { id: "server-log-008", fileName: "SERVER_LOG_008.log", title: "Mirror Segment Runtime Log", format: "LOG", category: "SYSTEM LOGS", path: "/documents/SERVER_LOG_008.log", folder: "SYSTEM / RUNTIME", access: "ARCHIVE-01", date: "2026-11-04 03:18", unlock: (s) => s.gameStarted ? null : "START INVESTIGATION" },
  { id: "nisa-memo", fileName: "NISA.MEMO.txt", title: "Private Buffer Memo", format: "TXT", category: "PERSONNEL FILES", path: "/documents/NISA.MEMO.txt", folder: "PERSONNEL", access: "ARCHIVE-02", date: "2026-11-04 03:22", storyFile: "NISA.MEMO", unlock: (s) => s.readDocumentIds.includes("boot-log") ? null : "READ BOOT.LOG.txt" },
  { id: "personnel-001", fileName: "PERSONNEL_001.pdf", title: "Nisa Personnel File", format: "PDF", category: "PERSONNEL FILES", path: "/documents/PERSONNEL_001.pdf", folder: "PERSONNEL", access: "PERSONNEL-2", date: "2026-11-04 03:24", unlock: (s) => s.readDocumentIds.includes("nisa-memo") ? null : "READ NISA.MEMO.txt" },
  { id: "personnel-disappearance", fileName: "PERSONNEL_DISAPPEARANCE.pdf", title: "Operator 57 Disappearance Review", format: "PDF", category: "PERSONNEL FILES", path: "/documents/PERSONNEL_DISAPPEARANCE.pdf", folder: "", access: "PERSONNEL-3", date: "2026-11-04 03:25", unlock: (s) => s.gameStarted ? null : "START INVESTIGATION" },
  { id: "cam-index", fileName: "CAM_INDEX.html", title: "Camera Registry & Map", format: "HTML", category: "CCTV FOOTAGE", path: "/documents/CAM_INDEX.html", folder: "SURVEILLANCE", access: "CAMERA-INDEX", date: "2026-11-04 03:26", storyFile: "CAM_INDEX", unlock: (s) => s.readDocumentIds.includes("nisa-memo") && ["01", "02"].every((id) => s.cameraViews.includes(id)) ? null : "READ NISA.MEMO.txt AND VIEW CAMERAS 01 + 02" },
  { id: "cam01-review", fileName: "CAMERA_01_REVIEW.txt", title: "Service Corridor Evidence", format: "TXT", category: "CCTV FOOTAGE", path: "/documents/CAMERA_01_REVIEW.txt", folder: "SURVEILLANCE / CAM_01", access: "CAMERA-01", date: "2026-11-04 03:29", unlock: (s) => s.cameraViews.includes("01") ? null : "VIEW CAMERA 01" },
  { id: "cam02-review", fileName: "CAMERA_02_REVIEW.txt", title: "B1 Stairwell Evidence", format: "TXT", category: "CCTV FOOTAGE", path: "/documents/CAMERA_02_REVIEW.txt", folder: "SURVEILLANCE / CAM_02", access: "CAMERA-02", date: "2026-11-04 03:30", unlock: (s) => s.cameraViews.includes("02") ? null : "VIEW CAMERA 02" },
  { id: "cam01-incident-report", fileName: "CAMERA_01_INCIDENT_REPORT.pdf", title: "Service Corridor Visit Comparison", format: "PDF", category: "INCIDENT REPORTS", path: "/documents/CAMERA_01_INCIDENT_REPORT.pdf", folder: "SURVEILLANCE / CAM_01", access: "CAMERA-01 / EVIDENCE", date: "2026-11-04 03:34", unlock: (s) => s.cameraEvidence.includes("CAM01_RELOCATED_SHADOW") ? null : "REPLAY CAMERA 01 AND LOG THE CRITICAL-VISIT SHADOW" },
  { id: "cam02-server-analysis", fileName: "CAMERA_02_SERVER_ANALYSIS.pdf", title: "Access Stairwell Reflection Analysis", format: "PDF", category: "INCIDENT REPORTS", path: "/documents/CAMERA_02_SERVER_ANALYSIS.pdf", folder: "SURVEILLANCE / CAM_02", access: "CAMERA-02 / EVIDENCE", date: "2026-11-04 03:35", unlock: (s) => s.cameraEvidence.includes("CAM02_FALSE_REFLECTION") ? null : "REPLAY CAMERA 02 AND RECORD THE STAIRWELL REFLECTION" },
  { id: "surveillance-log-004", fileName: "SURVEILLANCE_LOG_004.log", title: "Cross-Camera Timeline", format: "LOG", category: "SYSTEM LOGS", path: "/documents/SURVEILLANCE_LOG_004.log", folder: "", access: "CAMERA-01 + CAMERA-02", date: "2026-11-04 03:36", unlock: (s) => ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"].every((id) => s.cameraEvidence.includes(id)) ? null : "CAPTURE CRITICAL-VISIT EVIDENCE FROM CAMERAS 01 AND 02" },
  { id: "incident-57", fileName: "INCIDENT_57.txt", title: "Original Operator Account", format: "TXT", category: "INCIDENT REPORTS", path: "/documents/INCIDENT_57.txt", folder: "INCIDENTS", access: "INTERNAL", date: "2026-11-04 03:31", storyFile: "INCIDENT_57", unlock: incident57UnlockReason },
  { id: "incident-report-04", fileName: "INCIDENT_REPORT_04.pdf", title: "Mirror Segment Incident Report", format: "PDF", category: "INCIDENT REPORTS", path: "/documents/INCIDENT_REPORT_04.pdf", folder: "INCIDENTS", access: "INTERNAL-3", date: "2026-11-04 03:33", unlock: (s) => s.readDocumentIds.includes("incident-57") ? null : "READ INCIDENT_57.txt" },
  { id: "mirror-map", fileName: "MIRROR_MAP.txt", title: "Mirror Route Table", format: "TXT", category: "SYSTEM LOGS", path: "/documents/MIRROR_MAP.txt", folder: "", access: "TRACE-4", date: "2026-11-04 03:31", storyFile: "MIRROR_MAP", unlock: mirrorMapUnlockReason },
  { id: "unknown-signal", fileName: "UNKNOWN_SIGNAL.html", title: "Unassigned Buffer Analysis", format: "HTML", category: "UNKNOWN DATA", path: "/documents/UNKNOWN_SIGNAL.html", folder: "UNKNOWN / CAM_03", access: "TRACE-4", date: "2026-11-04 03:41", unlock: (s) => s.cameraViews.includes("03") && s.readDocumentIds.includes("mirror-map") ? null : "VIEW CAMERA 03 AND READ MIRROR_MAP.txt" },
  { id: "cam03-contact-log", fileName: "CAM03_ENTITY_CONTACT.log", title: "Entity Contact Event Record", format: "LOG", category: "UNKNOWN DATA", path: "/documents/CAM03_ENTITY_CONTACT.log", folder: "UNKNOWN / CAM_03", access: "CAM_03 / CRITICAL", date: "2026-11-04 03:22", unlock: (s) => s.cameraEvidence.includes("CAM03_ENTITY_CONTACT") ? null : "COMPLETE CAMERA 03 VISIT 02 CONTACT EVENT" },
  { id: "cam03-entity-report", fileName: "CAMERA_03_UNKNOWN_ENTITY.pdf", title: "Unknown Entity Frame Analysis", format: "PDF", category: "UNKNOWN DATA", path: "/documents/CAMERA_03_UNKNOWN_ENTITY.pdf", folder: "UNKNOWN / CAM_03", access: "CAM_03 / CRITICAL", date: "2026-11-04 03:43", unlock: (s) => s.readDocumentIds.includes("cam03-contact-log") ? null : "READ CAM03_ENTITY_CONTACT.log FIRST" },
  { id: "unknown-signal-report", fileName: "UNKNOWN_SIGNAL_REPORT.pdf", title: "Unassigned Signal Source Report", format: "PDF", category: "UNKNOWN DATA", path: "/documents/UNKNOWN_SIGNAL_REPORT.pdf", folder: "UNKNOWN / CAM_03", access: "TRACE-4 / ENTITY", date: "2026-11-04 03:44", unlock: (s) => s.readDocumentIds.includes("cam03-entity-report") ? null : "READ CAMERA_03_UNKNOWN_ENTITY.pdf FIRST" },
  { id: "cam03-reference", fileName: "CAM_03_REFERENCE.webp", title: "Unassigned Source Reference Frame", format: "IMAGE", category: "CCTV FOOTAGE", path: "/media/dead-node-cam03-warehouse-1200.webp", folder: "SURVEILLANCE / CAM_03", access: "CAMERA-03", date: "2026-11-04 03:42", unlock: (s) => s.cameraViews.includes("03") ? null : "VIEW CAMERA 03" },
  { id: "classified-03", fileName: "CLASSIFIED_03.pdf", title: "Relay Containment Protocol", format: "PDF", category: "CLASSIFIED DOCUMENTS", path: "/documents/CLASSIFIED_03.pdf", folder: "RESTRICTED", access: "TRACE-4 REQUIRED", date: "2026-11-04 03:45", unlock: (s) => s.traceVisited && s.readDocumentIds.includes("mirror-map") ? null : "RUN TRACE AND READ MIRROR_MAP.txt" },
  { id: "last-packet", fileName: "LAST_PACKET.txt", title: "Unsent Final Buffer", format: "TXT", category: "UNKNOWN DATA", path: "/documents/LAST_PACKET.txt", folder: "UNKNOWN / FINAL", access: "TRACE-4", storyFile: "LAST_PACKET", unlock: (s) => s.readDocumentIds.includes("mirror-map") && s.cameraViews.includes("03") && s.camera03ScarePlayed && s.cameraEvidence.includes("CAM03_ENTITY_CONTACT") && s.readDocumentIds.includes("cam03-contact-log") && s.readDocumentIds.includes("cam03-entity-report") && s.readDocumentIds.includes("unknown-signal-report") && s.choices.evidence ? null : "READ MIRROR_MAP.txt, ARCHIVE THE CAM_03 CONTACT, READ ITS REPORTS, AND CHOOSE FOOTAGE PRESERVATION" },
];

export const ARCHIVE_DOCUMENT_IDS = new Set(ARCHIVE_DOCUMENTS.map(({ id }) => id));
export const ARCHIVE_DOCUMENTS_BY_ID = new Map(ARCHIVE_DOCUMENTS.map((document) => [document.id, document]));
export const ARCHIVE_DOCUMENTS_BY_STORY_FILE = new Map(
  ARCHIVE_DOCUMENTS.filter((document) => document.storyFile).map((document) => [document.storyFile, document]),
);
export const CORE_STORY_DOCUMENT_IDS = Object.freeze([
  "personnel-disappearance",
  "surveillance-log-004",
  "mirror-map",
]);
export const VISIBLE_ARCHIVE_DOCUMENT_IDS = Object.freeze(ARCHIVE_DOCUMENTS.map(({ id }) => id));

export function getArchiveDocument(id) {
  return ARCHIVE_DOCUMENTS_BY_ID.get(id) ?? null;
}

export function getArchiveDocumentForStoryFile(storyFile) {
  return ARCHIVE_DOCUMENTS_BY_STORY_FILE.get(storyFile) ?? null;
}

export function getArchiveDocumentStatus(document, state) {
  const read = Boolean(state.readDocumentIds?.includes(document.id));
  const opened = Boolean(state.openedDocumentIds?.includes(document.id) || read);
  const openable = Boolean(
    document.path
    && ["PDF", "LOG", "TXT", "HTML", "IMAGE"].includes(document.format),
  );
  return {
    locked: false,
    reason: null,
    read,
    opened,
    openable,
    status: !openable ? "UNSUPPORTED" : read ? "REVIEWED" : opened ? "OPENED" : "AVAILABLE",
  };
}

export function getArchiveReviewRequirement(document, state) {
  return document?.unlock?.(state) ?? null;
}

export function getArchiveLoadErrorKey(error) {
  return Number(error?.status) === 404
    ? "archive.documentNotFound"
    : "archive.documentLoadError";
}

export function renderArchiveTextContent(document, content, state) {
  if (document.id !== "cam03-contact-log") return String(content);
  const contact = state.cameraEvidenceRecords?.find((record) => record.id === "CAM03_ENTITY_CONTACT");
  if (!contact) return String(content);
  return String(content)
    .replaceAll("03:22:52", contact.timestamp)
    .replaceAll("SIGNAL INTERRUPTED // 0%", contact.signalStatus);
}

export const ARCHIVE_DOCUMENTS = [
  { id: "boot-log", fileName: "BOOT.LOG.txt", title: "Impossible Boot Record", format: "TXT", category: "SYSTEM LOGS", path: "/documents/BOOT.LOG.txt", folder: "SYSTEM / BOOT", access: "ARCHIVE-01", date: "2026-11-04 03:17", storyFile: "BOOT.LOG", unlock: (s) => s.gameStarted ? null : "START INVESTIGATION" },
  { id: "server-log-008", fileName: "SERVER_LOG_008.log", title: "Mirror Segment Runtime Log", format: "LOG", category: "SYSTEM LOGS", path: "/documents/SERVER_LOG_008.log", folder: "SYSTEM / RUNTIME", access: "ARCHIVE-01", date: "2026-11-04 03:18", unlock: (s) => s.gameStarted ? null : "START INVESTIGATION" },
  { id: "nisa-memo", fileName: "NISA.MEMO.txt", title: "Private Buffer Memo", format: "TXT", category: "PERSONNEL FILES", path: "/documents/NISA.MEMO.txt", folder: "PERSONNEL", access: "ARCHIVE-02", date: "2026-11-04 03:22", storyFile: "NISA.MEMO", unlock: (s) => s.discoveredFiles.includes("BOOT.LOG") ? null : "READ BOOT.LOG" },
  { id: "personnel-001", fileName: "PERSONNEL_001.pdf", title: "Nisa Personnel File", format: "PDF", category: "PERSONNEL FILES", path: "/documents/PERSONNEL_001.pdf", folder: "PERSONNEL", access: "PERSONNEL-2", date: "2026-11-04 03:24", unlock: (s) => s.discoveredFiles.includes("NISA.MEMO") ? null : "READ NISA.MEMO" },
  { id: "personnel-disappearance", fileName: "PERSONNEL_DISAPPEARANCE.pdf", title: "Operator 57 Disappearance Review", format: "PDF", category: "PERSONNEL FILES", path: "/documents/PERSONNEL_DISAPPEARANCE.pdf", folder: "PERSONNEL / INCIDENTS", access: "PERSONNEL-3", date: "2026-11-04 03:25", unlock: (s) => s.discoveredFiles.includes("NISA.MEMO") ? null : "READ NISA.MEMO" },
  { id: "cam-index", fileName: "CAM_INDEX.html", title: "Camera Registry & Map", format: "HTML", category: "CCTV FOOTAGE", path: "/documents/CAM_INDEX.html", folder: "SURVEILLANCE", access: "CAMERA-INDEX", date: "2026-11-04 03:26", storyFile: "CAM_INDEX", unlock: (s) => s.discoveredFiles.includes("NISA.MEMO") && ["01", "02"].every((id) => s.cameraViews.includes(id)) ? null : "READ NISA.MEMO AND VIEW CAMERAS 01 + 02" },
  { id: "cam01-review", fileName: "CAMERA_01_REVIEW.txt", title: "Service Corridor Evidence", format: "TXT", category: "CCTV FOOTAGE", path: "/documents/CAMERA_01_REVIEW.txt", folder: "SURVEILLANCE / CAM_01", access: "CAMERA-01", date: "2026-11-04 03:29", unlock: (s) => s.cameraViews.includes("01") ? null : "VIEW CAMERA 01" },
  { id: "cam02-review", fileName: "CAMERA_02_REVIEW.txt", title: "Server Room Evidence", format: "TXT", category: "CCTV FOOTAGE", path: "/documents/CAMERA_02_REVIEW.txt", folder: "SURVEILLANCE / CAM_02", access: "CAMERA-02", date: "2026-11-04 03:30", unlock: (s) => s.cameraViews.includes("02") ? null : "VIEW CAMERA 02" },
  { id: "cam01-incident-report", fileName: "CAMERA_01_INCIDENT_REPORT.pdf", title: "Service Corridor Visit Comparison", format: "PDF", category: "INCIDENT REPORTS", path: "/documents/CAMERA_01_INCIDENT_REPORT.pdf", folder: "SURVEILLANCE / CAM_01", access: "CAMERA-01 / EVIDENCE", date: "2026-11-04 03:34", unlock: (s) => s.cameraEvidence.includes("CAM01_RELOCATED_SHADOW") ? null : "REPLAY CAMERA 01 AND LOG THE CRITICAL-VISIT SHADOW" },
  { id: "cam02-server-analysis", fileName: "CAMERA_02_SERVER_ANALYSIS.pdf", title: "Rack Reflection Analysis", format: "PDF", category: "INCIDENT REPORTS", path: "/documents/CAMERA_02_SERVER_ANALYSIS.pdf", folder: "SURVEILLANCE / CAM_02", access: "CAMERA-02 / EVIDENCE", date: "2026-11-04 03:35", unlock: (s) => s.cameraEvidence.includes("CAM02_FALSE_REFLECTION") ? null : "REPLAY CAMERA 02 AND RECORD THE FALSE REFLECTION" },
  { id: "surveillance-log-004", fileName: "SURVEILLANCE_LOG_004.log", title: "Cross-Camera Timeline", format: "LOG", category: "SYSTEM LOGS", path: "/documents/SURVEILLANCE_LOG_004.log", folder: "SURVEILLANCE / CROSS-CAMERA", access: "CAMERA-01 + CAMERA-02", date: "2026-11-04 03:36", unlock: (s) => ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"].every((id) => s.cameraEvidence.includes(id)) ? null : "CAPTURE CRITICAL-VISIT EVIDENCE FROM CAMERAS 01 AND 02" },
  { id: "incident-57", fileName: "INCIDENT_57.txt", title: "Original Operator Account", format: "TXT", category: "INCIDENT REPORTS", path: "/documents/INCIDENT_57.txt", folder: "INCIDENTS", access: "INTERNAL", date: "2026-11-04 03:31", storyFile: "INCIDENT_57", unlock: (s) => s.discoveredFiles.includes("INCIDENT_57") ? null : "UNLOCKS THROUGH STORY PROGRESSION" },
  { id: "incident-report-04", fileName: "INCIDENT_REPORT_04.pdf", title: "Mirror Segment Incident Report", format: "PDF", category: "INCIDENT REPORTS", path: "/documents/INCIDENT_REPORT_04.pdf", folder: "INCIDENTS", access: "INTERNAL-3", date: "2026-11-04 03:33", unlock: (s) => s.discoveredFiles.includes("INCIDENT_57") ? null : "READ INCIDENT_57" },
  { id: "mirror-map", fileName: "MIRROR_MAP.txt", title: "Mirror Route Table", format: "TXT", category: "SYSTEM LOGS", path: "/documents/MIRROR_MAP.txt", folder: "ROUTING", access: "TRACE-4", date: "2026-11-04 03:38", storyFile: "MIRROR_MAP", unlock: (s) => s.discoveredFiles.includes("MIRROR_MAP") ? null : "RUN TRACE AND FOLLOW THE STORY ROUTE" },
  { id: "unknown-signal", fileName: "UNKNOWN_SIGNAL.html", title: "Unassigned Buffer Analysis", format: "HTML", category: "UNKNOWN DATA", path: "/documents/UNKNOWN_SIGNAL.html", folder: "UNKNOWN / CAM_03", access: "TRACE-4", date: "2026-11-04 03:41", unlock: (s) => s.cameraViews.includes("03") && s.discoveredFiles.includes("MIRROR_MAP") ? null : "VIEW CAMERA 03 AND READ MIRROR_MAP" },
  { id: "cam03-contact-log", fileName: "CAM03_ENTITY_CONTACT.log", title: "Entity Contact Event Record", format: "LOG", category: "UNKNOWN DATA", path: "/documents/CAM03_ENTITY_CONTACT.log", folder: "UNKNOWN / CAM_03", access: "CAM_03 / CRITICAL", date: "2026-11-04 03:22", unlock: (s) => s.cameraEvidence.includes("CAM03_ENTITY_CONTACT") ? null : "COMPLETE CAMERA 03 VISIT 02 CONTACT EVENT" },
  { id: "cam03-entity-report", fileName: "CAMERA_03_UNKNOWN_ENTITY.pdf", title: "Unknown Entity Frame Analysis", format: "PDF", category: "UNKNOWN DATA", path: "/documents/CAMERA_03_UNKNOWN_ENTITY.pdf", folder: "UNKNOWN / CAM_03", access: "CAM_03 / CRITICAL", date: "2026-11-04 03:43", unlock: (s) => s.readDocumentIds.includes("cam03-contact-log") ? null : "READ CAM03_ENTITY_CONTACT.log FIRST" },
  { id: "unknown-signal-report", fileName: "UNKNOWN_SIGNAL_REPORT.pdf", title: "Unassigned Signal Source Report", format: "PDF", category: "UNKNOWN DATA", path: "/documents/UNKNOWN_SIGNAL_REPORT.pdf", folder: "UNKNOWN / CAM_03", access: "TRACE-4 / ENTITY", date: "2026-11-04 03:44", unlock: (s) => s.readDocumentIds.includes("cam03-entity-report") ? null : "READ CAMERA_03_UNKNOWN_ENTITY.pdf FIRST" },
  { id: "cam03-reference", fileName: "CAM_03_REFERENCE.webp", title: "Unassigned Source Reference Frame", format: "IMAGE", category: "CCTV FOOTAGE", path: "/media/dead-node-cam03-warehouse-1200.webp", folder: "SURVEILLANCE / CAM_03", access: "CAMERA-03", date: "2026-11-04 03:42", unlock: (s) => s.cameraViews.includes("03") ? null : "VIEW CAMERA 03" },
  { id: "classified-03", fileName: "CLASSIFIED_03.pdf", title: "Relay Containment Protocol", format: "PDF", category: "CLASSIFIED DOCUMENTS", path: "/documents/CLASSIFIED_03.pdf", folder: "RESTRICTED", access: "TRACE-4 REQUIRED", date: "2026-11-04 03:45", unlock: (s) => s.traceVisited && s.discoveredFiles.includes("MIRROR_MAP") ? null : "RUN TRACE AND READ MIRROR_MAP" },
  { id: "last-packet", fileName: "LAST_PACKET.txt", title: "Unsent Final Buffer", format: "TXT", category: "UNKNOWN DATA", path: "/documents/LAST_PACKET.txt", folder: "UNKNOWN / FINAL", access: "TRACE-4", date: "2026-11-04 03:49", storyFile: "LAST_PACKET", unlock: (s) => s.discoveredFiles.includes("LAST_PACKET") ? null : "UNLOCKS THROUGH STORY PROGRESSION" },
];

export const VISIBLE_ARCHIVE_DOCUMENT_IDS = Object.freeze([
  "personnel-disappearance",
  "surveillance-log-004",
  "cam03-contact-log",
]);

export const ARCHIVE_DOCUMENT_IDS = new Set(ARCHIVE_DOCUMENTS.map(({ id }) => id));

export function getArchiveDocumentStatus(document, state) {
  const reason = document.unlock?.(state) ?? null;
  const storyRead = document.storyFile && state.discoveredFiles.includes(document.storyFile);
  const read = Boolean(storyRead || state.readDocumentIds?.includes(document.id));
  return { locked: Boolean(reason), reason, read, status: reason ? "LOCKED" : read ? "READ" : "UNREAD" };
}

export function renderArchiveTextContent(document, content, state) {
  if (document.id !== "cam03-contact-log") return String(content);
  const contact = state.cameraEvidenceRecords?.find((record) => record.id === "CAM03_ENTITY_CONTACT");
  if (!contact) return String(content);
  return String(content)
    .replaceAll("03:22:52", contact.timestamp)
    .replaceAll("SIGNAL INTERRUPTED // 0%", contact.signalStatus);
}

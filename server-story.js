import { ARCHIVE_DOCUMENT_IDS } from "./document-archive.js";

export const SECRET_FILES = [
  {
    id: "BOOT.LOG",
    title: "BOOT.LOG // MIRROR SEGMENT 7",
    lines: [
      "The archive rebooted at 03:17, eleven minutes after power was cut.",
      "A second operator signed in using the dead maintenance account: NISA.",
      "The boot record ends with: 'do not let it learn your voice.'",
    ],
  },
  {
    id: "NISA.MEMO",
    title: "NISA.MEMO // PRIVATE BUFFER",
    lines: [
      "Nisa wrote that NODE_57 copied the memories of anyone who watched its feeds.",
      "She stayed inside the archive to keep the copied voices from reaching the relay.",
      "Last line: 'If it sounds like me, ask what I called the empty room.'",
    ],
  },
  {
    id: "CAM_INDEX",
    title: "CAM_INDEX // CAMERA MAP",
    lines: [
      "CAM_01 watches the service corridor. CAM_02 watches the server racks.",
      "CAM_03 has no physical camera attached, but its feed keeps recording.",
      "Every recording is a fictional archive playback; no real camera is accessed.",
    ],
  },
  {
    id: "INCIDENT_57",
    title: "INCIDENT_57 // REDACTED REPORT",
    lines: [
      "Three operators entered the room. Four silhouettes left the frame.",
      "The incident report lists Nisa as both the missing operator and the author.",
      "Witness note: the extra silhouette moved only when the monitors went dark.",
    ],
  },
  {
    id: "MIRROR_MAP",
    title: "MIRROR_MAP // ROUTE TABLE",
    lines: [
      "A mirror route loops through the archive instead of leaving it.",
      "NODE_57 is not a machine address. It is the name the archive gave its occupant.",
      "The route's final hop points back to the first person who opened this file.",
    ],
  },
  {
    id: "LAST_PACKET",
    title: "LAST_PACKET // UNSENT",
    lines: [
      "The packet contains two voices speaking in perfect synchronization.",
      "One says: 'Seal the relay.' The other says: 'Please don't leave me here.'",
      "Checksum comment: NISA WAS NEVER DISCONNECTED.",
    ],
  },
];

const FILES_BY_ID = new Map(SECRET_FILES.map((file) => [file.id, file]));

const CAMERA_FEEDS = {
  "01": {
    title: "CAM_01 // SERVICE CORRIDOR // 03:17:08",
    lines: [
      "STATIC ████ SERVICE CORRIDOR ████ FRAME 0001",
      "VISIT 01: the corridor appears empty except for one unstable fluorescent tube.",
      "VISIT 02: a distant shadow crosses; a cart changes position; a silhouette waits beyond the door.",
    ],
    anomalies: [
      "VISIT 01 // A distant movement appears only at the edge of the emergency light.",
      "VISIT 02 // A shadow crosses before the cart changes position; a threatening silhouette holds at the far door.",
    ],
  },
  "02": {
    title: "CAM_02 // SERVER RACKS // 03:17:41",
    lines: [
      "STATIC ████ RACK ROW C ████ FRAME 0001",
      "VISIT 01: rack indicators blink out of sequence; a brief signal fault interrupts the recording.",
      "VISIT 02: a rack shifts, its reflection moves independently, and movement crosses the aisle.",
    ],
    anomalies: [
      "VISIT 01 // Rack status lights desynchronize during a short electrical interference burst.",
      "VISIT 02 // A rack changes position, then its reflection moves without it.",
    ],
  },
  "03": {
    title: "CAM_03 // UNASSIGNED SOURCE // ARCHIVE BUFFER",
    lines: [
      "NO CAMERA REGISTERED // PLAYBACK SOURCE: UNKNOWN_NODE_57",
      "VISIT 01: the yard is empty; a distant elongated figure appears briefly beyond the chains.",
      "VISIT 02: the entity is closer; the signal breaks, then the figure returns in a new position.",
    ],
    anomalies: [
      "VISIT 01 // A pale figure is barely visible at the yard's far edge. No sudden event occurs.",
      "VISIT 02 // The entity shifts nearer; an abrupt signal interruption precedes its return.",
    ],
  },
};

export const CAMERA_EVIDENCE_DEFINITIONS = [
  {
    id: "CAM01_RELOCATED_SHADOW",
    cameraId: "01",
    eventCode: "INC-57-CAM01",
    timestamp: "03:51:10",
    signalStatus: "STABLE // 53%",
    label: "The corridor shadow moved before the cart.",
    labelKey: "server.evidence.label.01",
  },
  {
    id: "CAM02_FALSE_REFLECTION",
    cameraId: "02",
    eventCode: "INC-57-CAM02",
    timestamp: "03:14:32",
    signalStatus: "INTERFERENCE // 38%",
    label: "The server reflection moved independently.",
    labelKey: "server.evidence.label.02",
  },
  {
    id: "CAM03_POSITION_SHIFT",
    cameraId: "03",
    eventCode: "INC-57-CAM03-POSITION",
    timestamp: "03:22:55",
    signalStatus: "SIGNAL RETURN // 6%",
    label: "The entity returned in a new position.",
    labelKey: "server.evidence.label.03",
  },
  {
    id: "CAM03_ENTITY_CONTACT",
    cameraId: "03",
    eventCode: "CAM03-ENTITY-CONTACT",
    timestamp: "03:22:52",
    signalStatus: "SIGNAL INTERRUPTED // 0%",
    label: "The entity contact frame was captured.",
    labelKey: "server.evidence.label.contact",
  },
];
const CAMERA_EVIDENCE_BY_ID = new Map(CAMERA_EVIDENCE_DEFINITIONS.map((entry) => [entry.id, entry]));

export const STORY_CLUES = [
  { id: "BOOT_RECORD", label: "The impossible 03:17 reboot" },
  { id: "NISA_IDENTITY", label: "Nisa's dead-account login" },
  { id: "CORRIDOR_FIGURE", label: "The corridor figure moves" },
  { id: "RACK_FACES", label: "The rack monitors share a face" },
  { id: "NISA_IN_MONITOR", label: "A voice is trapped in CAM_03" },
  { id: "MIRROR_ROUTE", label: "The route loops into the archive" },
];

export const STORY_STORAGE_KEY = "dead-node-story-v1";
const FILE_IDS = new Set(SECRET_FILES.map(({ id }) => id));
const CAMERA_IDS = new Set(Object.keys(CAMERA_FEEDS));
const CAMERA_EVIDENCE_IDS = new Set(CAMERA_EVIDENCE_BY_ID.keys());
const CLUE_IDS = new Set(STORY_CLUES.map(({ id }) => id));
const ENDINGS = new Set(["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]);
const CHOICE_VALUES = {
  nisa: new Set(["trust", "report"]),
  evidence: new Set(["preserve", "purge"]),
  signal: new Set(["follow", "sever"]),
};

const FILE_CLUES = {
  "BOOT.LOG": "BOOT_RECORD",
  "NISA.MEMO": "NISA_IDENTITY",
};

const CAMERA_CLUES = {
  "01": "CORRIDOR_FIGURE",
  "02": "RACK_FACES",
  "03": "NISA_IN_MONITOR",
};

export function createStoryState() {
  return {
    gameStarted: false,
    discoveredFiles: [],
    cameraViews: [],
    cameraDiscoveries: [],
    cameraVisitCounts: { "01": 0, "02": 0, "03": 0 },
    cameraScaresPlayed: [],
    camera03ScarePlayed: false,
    cameraEvidence: [],
    cameraEvidenceRecords: [],
    storyClues: [],
    choices: { nisa: null, evidence: null, signal: null },
    choiceHistory: [],
    traceVisited: false,
    ending: null,
    finalScareStarted: false,
    finalScareRevealPlayed: false,
    finalScarePlayed: false,
    readDocumentIds: [],
  };
}

function safeUniqueList(value, allowedValues) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry) => allowedValues.has(entry)))];
}

export function normalizeStoryState(value) {
  const state = value && typeof value === "object" ? value : {};
  const discoveredFiles = safeUniqueList(state.discoveredFiles, FILE_IDS);
  const cameraViews = safeUniqueList(state.cameraViews, CAMERA_IDS);
  const legacyChoices = state.choices && typeof state.choices === "object" ? state.choices : {};
  const oldEndingAliases = { RESCUE: "RESCUE NISA", CONTAIN: "SHUT DOWN NODE", BROADCAST: "PUBLISH EVIDENCE" };
  const ending = oldEndingAliases[state.ending] ?? state.ending;
  const normalizedEnding = ENDINGS.has(ending) ? ending : null;
  const cameraVisitCounts = Object.fromEntries([...CAMERA_IDS].map((id) => {
    const count = Number(state.cameraVisitCounts?.[id]);
    const normalized = Number.isFinite(count) ? Math.floor(count) : (cameraViews.includes(id) ? 1 : 0);
    return [id, Math.min(2, Math.max(cameraViews.includes(id) ? 1 : 0, normalized))];
  }));
  const cameraDiscoveries = safeUniqueList(
    [...(Array.isArray(state.cameraDiscoveries) ? state.cameraDiscoveries : []), ...cameraViews],
    CAMERA_IDS,
  );
  const cameraScaresPlayed = safeUniqueList(state.cameraScaresPlayed, CAMERA_IDS);
  const camera03ScarePlayed = Boolean(state.camera03ScarePlayed)
    && cameraViews.includes("03")
    && cameraVisitCounts["03"] >= 2;
  const cameraEvidence = safeUniqueList(state.cameraEvidence, CAMERA_EVIDENCE_IDS);
  if (camera03ScarePlayed && !cameraEvidence.includes("CAM03_ENTITY_CONTACT")) {
    cameraEvidence.push("CAM03_ENTITY_CONTACT");
  }
  const savedEvidenceRecords = Array.isArray(state.cameraEvidenceRecords) ? state.cameraEvidenceRecords : [];
  const cameraEvidenceRecords = cameraEvidence.map((id) => {
    const definition = CAMERA_EVIDENCE_BY_ID.get(id);
    const saved = savedEvidenceRecords.find((record) => record?.id === id);
    return {
      id,
      cameraId: definition.cameraId,
      eventCode: definition.eventCode,
      timestamp: /^\d{2}:\d{2}:\d{2}$/.test(saved?.timestamp ?? "") ? saved.timestamp : definition.timestamp,
      signalStatus: definition.signalStatus,
      label: definition.label,
    };
  });
  const storyClues = safeUniqueList(
    [
      ...(Array.isArray(state.storyClues) ? state.storyClues : []),
      ...discoveredFiles.map((id) => FILE_CLUES[id]).filter(Boolean),
      ...cameraDiscoveries.map((id) => CAMERA_CLUES[id]),
      ...((state.traceVisited || legacyChoices.signal) ? ["MIRROR_ROUTE"] : []),
    ],
    CLUE_IDS,
  );
  const choices = Object.fromEntries(Object.entries(CHOICE_VALUES).map(([key, allowed]) => [
    key,
    allowed.has(legacyChoices[key]) ? legacyChoices[key] : null,
  ]));
  const savedChoiceHistory = Array.isArray(state.choiceHistory)
    ? state.choiceHistory
      .filter((entry) => entry && CHOICE_VALUES[entry.key]?.has(entry.value))
      .slice(-30)
      .map(({ key, value }) => ({ key, value }))
    : [];
  const choiceHistory = savedChoiceHistory.length
    ? savedChoiceHistory
    : Object.entries(choices).filter(([, value]) => value).map(([key, value]) => ({ key, value }));
  const finalScarePlayed = Boolean(normalizedEnding) && (
    typeof state.finalScarePlayed === "boolean"
      ? state.finalScarePlayed
      : true
  );
  const finalScareRevealPlayed = Boolean(normalizedEnding)
    && Boolean(state.finalScareRevealPlayed || finalScarePlayed);
  const finalScareStarted = Boolean(normalizedEnding)
    && Boolean(state.finalScareStarted || finalScareRevealPlayed || finalScarePlayed);
  return {
    gameStarted: Boolean(state.gameStarted || discoveredFiles.length || cameraViews.length || state.ending || state.traceVisited || Object.values(choices).some(Boolean)),
    discoveredFiles,
    cameraViews,
    cameraDiscoveries,
    cameraVisitCounts,
    cameraScaresPlayed,
    camera03ScarePlayed,
    cameraEvidence,
    cameraEvidenceRecords,
    storyClues,
    choices,
    choiceHistory,
    traceVisited: Boolean(state.traceVisited || legacyChoices.signal),
    ending: normalizedEnding,
    finalScareStarted,
    finalScareRevealPlayed,
    finalScarePlayed,
    readDocumentIds: safeUniqueList(state.readDocumentIds, ARCHIVE_DOCUMENT_IDS),
  };
}

export function recordArchiveDocumentRead(previousState, documentId) {
  const state = normalizeStoryState(previousState);
  if (ARCHIVE_DOCUMENT_IDS.has(documentId) && !state.readDocumentIds.includes(documentId)) {
    state.readDocumentIds.push(documentId);
  }
  return state;
}

export function recordCameraScarePlayed(previousState, cameraId) {
  const state = normalizeStoryState(previousState);
  if (!CAMERA_IDS.has(cameraId) || state.cameraScaresPlayed.includes(cameraId)) return state;
  state.cameraScaresPlayed.push(cameraId);
  return state;
}

export function recordCamera03ScarePlayed(previousState, event = {}) {
  const state = normalizeStoryState(previousState);
  if (!state.cameraViews.includes("03") || state.cameraVisitCounts["03"] < 2) return state;
  const withEvidence = recordCameraEvidence(state, "CAM03_ENTITY_CONTACT", event);
  withEvidence.camera03ScarePlayed = true;
  return withEvidence;
}

export function recordFinalScareStarted(previousState) {
  const state = normalizeStoryState(previousState);
  if (!state.ending || state.finalScarePlayed) return state;
  state.finalScareStarted = true;
  return state;
}

export function recordFinalScareReveal(previousState) {
  const state = normalizeStoryState(previousState);
  if (!state.ending || state.finalScarePlayed || state.finalScareRevealPlayed) return state;
  state.finalScareStarted = true;
  state.finalScareRevealPlayed = true;
  return state;
}

export function recordFinalScareCompleted(previousState) {
  const state = normalizeStoryState(previousState);
  if (!state.ending || state.finalScarePlayed) return state;
  state.finalScareStarted = true;
  state.finalScareRevealPlayed = true;
  state.finalScarePlayed = true;
  return state;
}

export function recordCameraEvidence(previousState, evidenceId, event = {}) {
  const state = normalizeStoryState(previousState);
  if (CAMERA_EVIDENCE_IDS.has(evidenceId) && !state.cameraEvidence.includes(evidenceId)) {
    state.cameraEvidence.push(evidenceId);
    const definition = CAMERA_EVIDENCE_BY_ID.get(evidenceId);
    state.cameraEvidenceRecords.push({
      ...definition,
      timestamp: /^\d{2}:\d{2}:\d{2}$/.test(event.timestamp ?? "") ? event.timestamp : definition.timestamp,
    });
  }
  return state;
}

export function getCurrentChapter(state) {
  if (!state.gameStarted) return { number: 1, title: "CONNECTION" };
  if (!state.discoveredFiles.includes("BOOT.LOG")) return { number: 1, title: "CONNECTION" };
  if (!state.discoveredFiles.includes("NISA.MEMO")) {
    return { number: 2, title: "NISA" };
  }
  if (!state.discoveredFiles.includes("CAM_INDEX") || !state.discoveredFiles.includes("INCIDENT_57")) {
    return { number: 3, title: "CAMERA ARCHIVE" };
  }
  if (!state.discoveredFiles.includes("MIRROR_MAP")) return { number: 4, title: "TRACE" };
  return { number: 5, title: state.ending ? "ENDING" : "LAST PACKET" };
}

export function getNextObjective(state) {
  if (!state.gameStarted) return "Select START INVESTIGATION to begin the local story.";
  if (state.ending) return `ENDING RECORDED: ${state.ending}. Select NEW GAME to replay.`;
  if (!state.discoveredFiles.includes("BOOT.LOG")) return "Open BOOT.LOG to learn why the server restarted.";
  if (!state.discoveredFiles.includes("NISA.MEMO")) return "Read NISA.MEMO and decide whether to trust her.";
  if (!state.readDocumentIds.includes("personnel-disappearance")) {
    return "Read PERSONNEL_DISAPPEARANCE.pdf; its time references identify the first camera checks.";
  }
  if (!state.cameraViews.includes("01")) return "Review CAMERA 01 and find the moving corridor figure.";
  if (!state.cameraViews.includes("02")) return "Review CAMERA 02 and inspect the server rack monitors.";
  if (!state.discoveredFiles.includes("CAM_INDEX")) return "Read CAM_INDEX to compare the recordings with the camera map.";
  if (!state.readDocumentIds.includes("cam01-review") || !state.readDocumentIds.includes("cam02-review")) {
    return "Read CAMERA_01_REVIEW.txt and CAMERA_02_REVIEW.txt before replaying either feed.";
  }
  if (!state.cameraEvidence.includes("CAM01_RELOCATED_SHADOW")) {
    return "Replay CAMERA 01 and capture the shadow's critical-visit position change.";
  }
  if (!state.cameraEvidence.includes("CAM02_FALSE_REFLECTION")) {
    return "Replay CAMERA 02 and compare the rack reflection during the signal fault.";
  }
  if (!["cam01-incident-report", "cam02-server-analysis", "surveillance-log-004"]
    .every((id) => state.readDocumentIds.includes(id))) {
    return "Read CAMERA_01_INCIDENT_REPORT.pdf, CAMERA_02_SERVER_ANALYSIS.pdf, and SURVEILLANCE_LOG_004.log.";
  }
  if (!state.discoveredFiles.includes("INCIDENT_57")) return "Open INCIDENT_57 now that the CCTV clues are collected.";
  if (!state.choices.signal) return "Run TRACE, then choose FOLLOW SIGNAL or SEVER LINK.";
  if (!state.discoveredFiles.includes("MIRROR_MAP")) {
    if (state.choices.nisa === "trust" && state.choices.signal !== "follow") return "Change the trace decision to FOLLOW SIGNAL to honor Nisa's route.";
    if (state.choices.nisa === "report" && state.choices.signal !== "sever") return "Change the trace decision to SEVER LINK to quarantine the reported node.";
    return "Read MIRROR_MAP to examine the selected route.";
  }
  if (!state.cameraViews.includes("03")) return "Open CAMERA 03 and inspect the unassigned source.";
  if (!state.camera03ScarePlayed) return "Replay CAMERA 03 to capture the second-visit entity contact event.";
  if (!state.readDocumentIds.includes("cam03-contact-log")) return "Read CAM03_ENTITY_CONTACT.log to verify the recorded contact event.";
  if (!state.readDocumentIds.includes("cam03-entity-report")) return "Read CAMERA_03_UNKNOWN_ENTITY.pdf and compare its frame analysis.";
  if (!state.readDocumentIds.includes("unknown-signal-report")) return "Read UNKNOWN_SIGNAL_REPORT.pdf to resolve the source mismatch.";
  if (!state.choices.evidence) return "Choose PRESERVE FOOTAGE or PURGE FOOTAGE for CAMERA 03.";
  if (!state.discoveredFiles.includes("LAST_PACKET")) return "Read LAST_PACKET to reveal the final message.";
  const endings = getEndingActions(state).filter(({ disabled }) => !disabled).map(({ label }) => label);
  if (endings.length) return `Choose an ending: ${endings.join(" / ")}.`;
  return "Revisit NISA.MEMO, CAMERA 03, or TRACE to change a decision and unlock an ending.";
}

export function getInvestigationTasks(state) {
  const hasRead = (id) => state.readDocumentIds.includes(id);
  const hasAllReads = (ids) => ids.every(hasRead);
  const hasBothEarlyEvidence = ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"]
    .every((id) => state.cameraEvidence.includes(id));
  const reportFiles = ["cam01-incident-report", "cam02-server-analysis", "surveillance-log-004"];
  const entityFiles = ["cam03-contact-log", "cam03-entity-report", "unknown-signal-report"];
  const taskStates = [
    {
      id: "personnel",
      titleKey: "server.task.personnel",
      unlocked: state.gameStarted && state.discoveredFiles.includes("NISA.MEMO"),
      complete: hasRead("personnel-disappearance"),
    },
    {
      id: "first-feeds",
      titleKey: "server.task.firstFeeds",
      unlocked: state.gameStarted,
      complete: state.cameraViews.includes("01") && state.cameraViews.includes("02"),
    },
    {
      id: "compare-reports",
      titleKey: "server.task.compareReports",
      unlocked: state.cameraViews.includes("01") && state.cameraViews.includes("02"),
      complete: hasRead("cam01-review") && hasRead("cam02-review"),
    },
    {
      id: "critical-revisits",
      titleKey: "server.task.criticalRevisits",
      unlocked: hasRead("cam01-review") && hasRead("cam02-review"),
      complete: hasBothEarlyEvidence,
    },
    {
      id: "camera-records",
      titleKey: "server.task.cameraRecords",
      unlocked: hasBothEarlyEvidence,
      complete: hasAllReads(reportFiles),
    },
    {
      id: "incident-route",
      titleKey: "server.task.incidentRoute",
      unlocked: hasAllReads(reportFiles),
      complete: state.discoveredFiles.includes("INCIDENT_57")
        && state.discoveredFiles.includes("MIRROR_MAP"),
    },
    {
      id: "entity-contact",
      titleKey: "server.task.entityContact",
      unlocked: state.discoveredFiles.includes("MIRROR_MAP"),
      complete: state.camera03ScarePlayed,
    },
    {
      id: "entity-records",
      titleKey: "server.task.entityRecords",
      unlocked: state.camera03ScarePlayed,
      complete: hasAllReads(entityFiles),
    },
  ];
  return taskStates.map((task) => ({
    ...task,
    status: task.complete ? "complete" : task.unlocked ? "active" : "locked",
  }));
}

function getStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadStoryState(storage) {
  const store = getStorage(storage);
  if (!store) return { state: createStoryState(), available: false, saved: false, corrupted: false };
  try {
    const raw = store.getItem(STORY_STORAGE_KEY);
    if (!raw) return { state: createStoryState(), available: true, saved: false, corrupted: false };
    const payload = JSON.parse(raw);
    return {
      state: normalizeStoryState(payload?.state ?? payload),
      available: true,
      saved: true,
      corrupted: false,
    };
  } catch {
    return { state: createStoryState(), available: false, saved: false, corrupted: true };
  }
}

export function saveStoryState(state, storage) {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    store.setItem(STORY_STORAGE_KEY, JSON.stringify({ version: 1, state: normalizeStoryState(state) }));
    return true;
  } catch {
    return false;
  }
}

export function normalizeServerCommand(rawCommand) {
  const command = String(rawCommand ?? "").trim().replace(/\s+/g, " ");
  const upper = command.toUpperCase();
  if (upper === "ABORT" || upper === "ABORT CONNECTION") return "ABORT CONNECTION";
  const aliases = [
    ["ARAŞTIRMAYI BAŞLAT", "START INVESTIGATION"],
    ["ARASTIRMAYI BASLAT", "START INVESTIGATION"],
    ["BAĞLANTIYI İPTAL ET", "ABORT CONNECTION"],
    ["BAĞLANTIYI IPTAL ET", "ABORT CONNECTION"],
    ["BAGLANTIYI IPTAL ET", "ABORT CONNECTION"],
    ["BAĞLANTIYI DURDUR", "ABORT CONNECTION"],
    ["BAGLANTIYI DURDUR", "ABORT CONNECTION"],
    ["NİSA'YI KURTAR", "CHOOSE RESCUE NISA"],
    ["NISA'YI KURTAR", "CHOOSE RESCUE NISA"],
    ["DÜĞÜMÜ KAPAT", "CHOOSE SHUT DOWN NODE"],
    ["DUGUMU KAPAT", "CHOOSE SHUT DOWN NODE"],
    ["KANITI YAYINLA", "CHOOSE PUBLISH EVIDENCE"],
    ["NİSA'YA GÜVEN", "CHOOSE TRUST NISA"],
    ["NISA'YA GÜVEN", "CHOOSE TRUST NISA"],
    ["NISA'YA GUVEN", "CHOOSE TRUST NISA"],
    ["NİSA'YI BİLDİR", "CHOOSE REPORT NISA"],
    ["NISA'YI BİLDİR", "CHOOSE REPORT NISA"],
    ["NISA'YI BILDIR", "CHOOSE REPORT NISA"],
    ["SİNYALİ TAKİP ET", "CHOOSE FOLLOW SIGNAL"],
    ["SİNYALİ TAKIP ET", "CHOOSE FOLLOW SIGNAL"],
    ["SINYALI TAKIP ET", "CHOOSE FOLLOW SIGNAL"],
    ["BAĞLANTIYI KES", "CHOOSE SEVER LINK"],
    ["BAGLANTIYI KES", "CHOOSE SEVER LINK"],
    ["GÖRÜNTÜYÜ KORU", "CHOOSE PRESERVE FOOTAGE"],
    ["GORUNTUYU KORU", "CHOOSE PRESERVE FOOTAGE"],
    ["GÖRÜNTÜYÜ SİL", "CHOOSE PURGE FOOTAGE"],
    ["GÖRÜNTÜYÜ SIL", "CHOOSE PURGE FOOTAGE"],
    ["GORUNTUYU SIL", "CHOOSE PURGE FOOTAGE"],
    ["İZ SÜR", "TRACE"],
    ["IZ SÜR", "TRACE"],
    ["IZ SUR", "TRACE"],
    ["YARDIM", "HELP"],
    ["DOSYALAR", "FILES"],
    ["DURUM", "STATUS"],
    ["KAMERA", "CAMERA"],
    ["ÇIKIŞ", "EXIT"],
    ["CIKIS", "EXIT"],
  ];
  for (const [alias, canonical] of aliases) {
    if (upper === alias) return canonical;
    if (upper.startsWith(`${alias} `)) return `${canonical}${command.slice(alias.length)}`;
  }
  if (upper.startsWith("OKU ")) return `READ ${command.slice(4)}`;
  if (upper.startsWith("SEÇ ") || upper.startsWith("SEC ") || upper.startsWith("CHOOSE ")) {
    const rawChoice = command.slice(command.indexOf(" ") + 1);
    const choiceUpper = rawChoice.toUpperCase();
    const choiceAliases = new Map([
      ["NİSA'YA GÜVEN", "TRUST NISA"],
      ["NISA'YA GÜVEN", "TRUST NISA"],
      ["NISA'YA GUVEN", "TRUST NISA"],
      ["NİSA'YI BİLDİR", "REPORT NISA"],
      ["NISA'YI BİLDİR", "REPORT NISA"],
      ["NISA'YI BILDIR", "REPORT NISA"],
      ["SİNYALİ TAKİP ET", "FOLLOW SIGNAL"],
      ["SİNYALİ TAKIP ET", "FOLLOW SIGNAL"],
      ["SINYALI TAKIP ET", "FOLLOW SIGNAL"],
      ["BAĞLANTIYI KES", "SEVER LINK"],
      ["BAGLANTIYI KES", "SEVER LINK"],
      ["GÖRÜNTÜYÜ KORU", "PRESERVE FOOTAGE"],
      ["GORUNTUYU KORU", "PRESERVE FOOTAGE"],
      ["GÖRÜNTÜYÜ SİL", "PURGE FOOTAGE"],
      ["GÖRÜNTÜYÜ SIL", "PURGE FOOTAGE"],
      ["GORUNTUYU SIL", "PURGE FOOTAGE"],
      ["NİSA'YI KURTAR", "RESCUE NISA"],
      ["NISA'YI KURTAR", "RESCUE NISA"],
      ["DÜĞÜMÜ KAPAT", "SHUT DOWN NODE"],
      ["DUGUMU KAPAT", "SHUT DOWN NODE"],
      ["KANITI YAYINLA", "PUBLISH EVIDENCE"],
    ]);
    return `CHOOSE ${choiceAliases.get(choiceUpper) ?? choiceUpper.replaceAll("_", " ")}`;
  }
  return command;
}

function line(text, type = "dim") {
  return { text, type };
}

function addClue(state, clue) {
  if (!state.storyClues.includes(clue)) state.storyClues.push(clue);
}

function getFileLockReason(fileId, state) {
  if (state.discoveredFiles.includes(fileId)) return null;
  if (!state.gameStarted) return "SELECT START INVESTIGATION";
  if (fileId === "NISA.MEMO" && !state.discoveredFiles.includes("BOOT.LOG")) return "READ BOOT.LOG FIRST";
  if (fileId === "CAM_INDEX") {
    if (!state.discoveredFiles.includes("NISA.MEMO")) return "READ NISA.MEMO FIRST";
    if (!["01", "02"].every((id) => state.cameraViews.includes(id))) return "VIEW CAMERA 01 AND CAMERA 02";
  }
  if (fileId === "INCIDENT_57") {
    if (!state.discoveredFiles.includes("CAM_INDEX")) return "READ CAM_INDEX FIRST";
    if (state.storyClues.length < 4) return `DISCOVER ${4 - state.storyClues.length} MORE CLUE(S)`;
    if (!["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"].every((id) => state.cameraEvidence.includes(id))) {
      return "READ BOTH CAMERA REVIEW FILES, THEN REVISIT CAMERAS 01 AND 02";
    }
    if (!["cam01-incident-report", "cam02-server-analysis", "surveillance-log-004"]
      .every((id) => state.readDocumentIds.includes(id))) {
      return "READ CAMERA_01_INCIDENT_REPORT.pdf, CAMERA_02_SERVER_ANALYSIS.pdf, AND SURVEILLANCE_LOG_004.log";
    }
  }
  if (fileId === "MIRROR_MAP") {
    if (!state.discoveredFiles.includes("INCIDENT_57")) return "READ INCIDENT_57 FIRST";
    if (!state.traceVisited) return "RUN TRACE FIRST";
    if (!state.choices.nisa) return "CHOOSE TRUST NISA OR REPORT NISA";
    if (state.choices.nisa === "trust" && state.choices.signal !== "follow") return "TRUST NISA, THEN CHOOSE FOLLOW SIGNAL";
    if (state.choices.nisa === "report" && state.choices.signal !== "sever") return "REPORT NISA, THEN CHOOSE SEVER LINK";
    if (!["cam01-incident-report", "cam02-server-analysis", "surveillance-log-004"]
      .every((id) => state.readDocumentIds.includes(id))) {
      return "READ THE CAMERA INCIDENT REPORTS AND SURVEILLANCE_LOG_004.log";
    }
  }
  if (fileId === "LAST_PACKET") {
    if (!state.discoveredFiles.includes("MIRROR_MAP")) return "READ MIRROR_MAP FIRST";
    if (!state.cameraViews.includes("03")) return "VIEW CAMERA 03";
    if (!state.camera03ScarePlayed || !state.cameraEvidence.includes("CAM03_ENTITY_CONTACT")) {
      return "REPLAY CAMERA 03 AND ARCHIVE THE CAM03_ENTITY_CONTACT.log EVENT";
    }
    if (!["cam03-contact-log", "cam03-entity-report", "unknown-signal-report"]
      .every((id) => state.readDocumentIds.includes(id))) {
      return "READ CAM03_ENTITY_CONTACT.log, CAMERA_03_UNKNOWN_ENTITY.pdf, AND UNKNOWN_SIGNAL_REPORT.pdf";
    }
    if (!state.choices.evidence) return "PRESERVE OR PURGE CAMERA 03 FOOTAGE";
  }
  return null;
}

function endingReadiness(state) {
  const missing = [];
  for (const id of ["BOOT.LOG", "NISA.MEMO", "CAM_INDEX", "INCIDENT_57", "MIRROR_MAP", "LAST_PACKET"]) {
    if (!state.discoveredFiles.includes(id)) missing.push(`READ ${id}`);
  }
  for (const id of ["01", "02", "03"]) {
    if (!state.cameraDiscoveries.includes(id)) missing.push(`INSPECT CAMERA ${id}`);
  }
  if (!state.choices.signal) missing.push("RUN TRACE, THEN CHOOSE FOLLOW SIGNAL OR SEVER LINK");
  return { ready: missing.length === 0, missing };
}

function getEndingActions(state) {
  if (!endingReadiness(state).ready) return [];
  return ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"].map((label) => {
    const reason = endingPrerequisiteMessage(label, state);
    return {
      label,
      command: `CHOOSE ${label}`,
      disabled: Boolean(reason),
      reason: reason ?? `Choose ${label}`,
    };
  });
}

function attachEndingActions(result) {
  const { state } = result;
  if (state.ending) return;
  const readiness = endingReadiness(state);
  if (readiness.ready) {
    result.lines.push(line("FINAL DECISION UNLOCKED // SELECT AN AVAILABLE ENDING.", "white"));
    result.actions = [...result.actions, ...getEndingActions(state)];
  }
}

function endingPrerequisiteMessage(ending, state) {
  const readiness = endingReadiness(state);
  if (!readiness.ready) return `ENDING LOCKED // ${readiness.missing.join(" · ")}.`;
  if (ending === "RESCUE NISA" && (state.choices.nisa !== "trust" || state.choices.signal !== "follow" || state.choices.evidence !== "preserve")) {
    return "RESCUE NISA LOCKED // TRUST NISA, FOLLOW SIGNAL, AND PRESERVE CAMERA 03 FOOTAGE.";
  }
  if (ending === "SHUT DOWN NODE" && (state.choices.nisa !== "report" || state.choices.signal !== "sever")) {
    return "SHUT DOWN NODE LOCKED // REPORT NISA AND CHOOSE SEVER LINK.";
  }
  if (ending === "PUBLISH EVIDENCE" && (state.choices.evidence !== "preserve" || state.discoveredFiles.length < 4)) {
    return "PUBLISH EVIDENCE LOCKED // PRESERVE CAMERA 03 FOOTAGE AND READ AT LEAST FOUR FILES.";
  }
  return null;
}

function recordChoice(state, key, value) {
  const previous = state.choices[key];
  if (previous === value) return "unchanged";
  state.choices[key] = value;
  state.choiceHistory.push({ key, value });
  state.choiceHistory = state.choiceHistory.slice(-30);
  return previous ? "changed" : "new";
}

export function processServerCommand(previousState, rawCommand) {
  const state = normalizeStoryState(previousState);
  const command = normalizeServerCommand(rawCommand);
  const upper = command.toUpperCase();
  const result = { state, lines: [], actions: [], camera: null, exit: false };

  if (!command) {
    result.lines.push(line("! EMPTY COMMAND // TYPE HELP TO LIST AVAILABLE COMMANDS.", "red"));
    return result;
  }

  if (upper === "START INVESTIGATION") {
    if (state.gameStarted) {
      result.lines.push(line("INVESTIGATION ALREADY ACTIVE // YOUR LOCAL SAVE IS INTACT.", "ok"));
      return result;
    }
    state.gameStarted = true;
    result.lines.push(line("INVESTIGATION STARTED // SESSION 57 IS LISTENING.", "ok"));
    result.lines.push(line("< UNKNOWN_NODE_57: you found the terminal. now find what I buried.", "red"));
    result.lines.push(line(`NEXT OBJECTIVE // ${getNextObjective(state)}`, "white"));
    return result;
  }

  if (state.ending && !["HELP", "STATUS", "FILES", "EXIT", "ABORT CONNECTION"].includes(upper)) {
    result.lines.push(line("! SESSION TERMINATED // TYPE HELP, STATUS, FILES, OR EXIT. USE NEW GAME TO START OVER.", "red"));
    return result;
  }

  if (upper === "HELP") {
    if (!state.gameStarted) {
      result.lines.push(line("CHAPTER 1 // CONNECTION", "white"));
      result.lines.push(line("START INVESTIGATION begins the story. Then use the buttons or type commands below.", "dim"));
    }
    result.lines.push(line("AVAILABLE: HELP · FILES · STATUS · CAMERA [01|02|03] · TRACE · READ <FILE> · CHOOSE <ACTION> · ABORT CONNECTION · EXIT", "white"));
    result.lines.push(line("CAMERA 03 REQUIRES MIRROR_MAP. EXIT AND ABORT CONNECTION RETURN HOME WITHOUT RESETTING PROGRESS.", "dim"));
    result.lines.push(line("Choices are saved locally. Use NEW GAME only when you want to erase this story.", "dim"));
    result.lines.push(line("All files and camera feeds are fictional simulations contained in this page.", "dim"));
    if (state.ending) result.lines.push(line(`ENDING RECORDED: ${state.ending}. EXIT RETURNS TO THE ARCHIVE.`, "red"));
    return result;
  }

  if (upper === "FILES") {
    if (!state.gameStarted) {
      result.lines.push(line("! ARCHIVE SEALED // SELECT START INVESTIGATION FIRST.", "red"));
      return result;
    }
    result.lines.push(line("CLASSIFIED ARCHIVE // READABLE RECORDS AND UNLOCK CONDITIONS:", "white"));
    for (const file of SECRET_FILES) {
      const opened = state.discoveredFiles.includes(file.id);
      const lockReason = getFileLockReason(file.id, state);
      const status = opened ? "[OPEN]" : lockReason ? `[SEALED: ${lockReason}]` : "[AVAILABLE]";
      result.lines.push(line(`${status} ${file.id} — ${file.title.split("//")[1].trim()}`, opened ? "ok" : lockReason ? "dim" : "white"));
      result.actions.push({
        label: `${opened ? "REOPEN" : lockReason ? "SEALED" : "READ"} ${file.id}`,
        command: `READ ${file.id}`,
        disabled: Boolean(lockReason),
        reason: lockReason ? `UNLOCK: ${lockReason}` : `Open ${file.title}`,
      });
    }
    result.showPersonalPhoto = true;
    result.lines.push(line("OPEN A RECORD WITH: READ <FILE_ID> // SEALED RECORDS SHOW THEIR REQUIREMENTS.", "dim"));
    return result;
  }

  if (upper.startsWith("READ ")) {
    if (!state.gameStarted) {
      result.lines.push(line("! SELECT START INVESTIGATION BEFORE OPENING ARCHIVE FILES.", "red"));
      return result;
    }
    const rawTarget = command.slice(5).trim();
    const fileId = upper.slice(5).trim();
    if (fileId === "NISAHMET🤍" || fileId === "NISAHMET" || rawTarget === "Nisahmet🤍") {
      result.showPersonalPhoto = true;
      result.personalPhoto = { name: "Nisahmet🤍", src: "/assets/nisahmet.jpg" };
      return result;
    }
    const file = FILES_BY_ID.get(fileId);
    if (!file) {
      result.lines.push(line("! FILE NOT FOUND // TYPE FILES TO LIST THE SIX ARCHIVED RECORDS.", "red"));
      return result;
    }
    const lockReason = getFileLockReason(file.id, state);
    if (lockReason) {
      result.lines.push(line(`! ${file.id} IS SEALED // REQUIREMENT: ${lockReason}.`, "red"));
      return result;
    }
    if (!state.discoveredFiles.includes(file.id)) state.discoveredFiles.push(file.id);
    if (FILE_CLUES[file.id]) addClue(state, FILE_CLUES[file.id]);
    result.lines.push(line(file.title, "white"));
    const fileLines = [...file.lines];
    if (file.id === "INCIDENT_57" && state.choices.nisa === "report") {
      fileLines[2] = "The archive countersigned Nisa's report using a credential that was revoked before the incident.";
    }
    if (file.id === "LAST_PACKET" && state.choices.evidence === "purge") {
      fileLines[0] = "The packet survives the purge as an echo in the terminal buffer.";
    }
    fileLines.forEach((text) => result.lines.push(line(text, "dim")));
    result.lines.push(line(`ARCHIVE CLUES: ${state.storyClues.length}/6 // RECORDS OPENED: ${state.discoveredFiles.length}/6`, "ok"));
    if (file.id === "NISA.MEMO") {
      result.lines.push(line(`CURRENT DECISION: ${state.choices.nisa?.toUpperCase() ?? "UNDECIDED"} // TRUST OR REPORT NISA.`, "red"));
      result.actions = [
        { label: "TRUST NISA", command: "CHOOSE TRUST NISA" },
        { label: "REPORT NISA", command: "CHOOSE REPORT NISA" },
      ];
    }
    attachEndingActions(result);
    return result;
  }

  if (upper === "STATUS") {
    const readiness = endingReadiness(state);
    const chapter = getCurrentChapter(state);
    result.lines.push(line("NODE_57 // STATUS: CORRUPTED BUT RESPONSIVE", "red"));
    result.lines.push(line(`CHAPTER ${chapter.number}/5 // ${chapter.title} // NEXT OBJECTIVE: ${getNextObjective(state)}`, "white"));
    result.lines.push(line(`ARCHIVE MIRROR INTEGRITY: 61% // FIXED MIRROR CHECKSUM // RECORDS OPENED: ${state.discoveredFiles.length}/6`, "white"));
    result.lines.push(line(`CCTV RECORDINGS VIEWED: ${state.cameraDiscoveries.length}/3 (${state.cameraDiscoveries.map((id) => `CAM_${id}`).join(", ") || "NONE"}) // TOTAL VISITS: ${Object.values(state.cameraVisitCounts).reduce((sum, count) => sum + count, 0)}`, "dim"));
    const cameraStages = ["01", "02", "03"]
      .map((id) => {
        const visits = state.cameraVisitCounts[id];
        const stage = visits === 0
          ? "NOT VISITED"
          : `VISIT 0${visits} ${visits === 2 ? "CRITICAL" : "SUSPICIOUS"}`;
        return `CAM_${id} ${stage}`;
      })
      .join(" // ");
    result.lines.push(line(`CCTV VISITS: ${cameraStages} // CAM_03 JUMPSCARE: ${state.camera03ScarePlayed ? "PLAYED" : "PENDING"} // NEW EVIDENCE: ${state.cameraEvidence.length}/${CAMERA_EVIDENCE_DEFINITIONS.length}`, "dim"));
    result.lines.push(line(`NISA: ${state.choices.nisa?.toUpperCase() ?? "UNDECIDED"} // CAMERA 03 FOOTAGE: ${state.choices.evidence?.toUpperCase() ?? "UNDECIDED"}`, "dim"));
    result.lines.push(line(`CLUES: ${state.storyClues.length}/6 // TRACE: ${state.choices.signal?.toUpperCase() ?? "UNRESOLVED"} // ENDING: ${state.ending ?? "NONE"}`, "dim"));
    result.lines.push(line(`FINAL INVESTIGATION: ${readiness.ready ? "COMPLETE" : readiness.missing.join(" · ")}`, readiness.ready ? "ok" : "red"));
    const rescueReady = readiness.ready && state.choices.nisa === "trust" && state.choices.signal === "follow" && state.choices.evidence === "preserve";
    const shutdownReady = readiness.ready && state.choices.nisa === "report" && state.choices.signal === "sever";
    const publishReady = readiness.ready && state.choices.evidence === "preserve" && state.discoveredFiles.length >= 4;
    result.lines.push(line(
      `RESCUE NISA: ${rescueReady ? "READY" : "TRUST + FOLLOW + PRESERVE"} // SHUT DOWN NODE: ${shutdownReady ? "READY" : "REPORT + SEVER"} // PUBLISH EVIDENCE: ${publishReady ? "READY" : "PRESERVE + 4 FILES"}${readiness.ready ? "" : " + COMPLETE INVESTIGATION"}`,
      "dim",
    ));
    result.lines.push(line("03:17:08 — POWER LOSS RECORDED; CURRENT DRAW CONTINUES.", "dim"));
    result.lines.push(line(`03:17:09 — UNKNOWN_NODE_57: "${state.choices.nisa === "trust" ? "you heard me." : state.choices.nisa === "report" ? "you gave me your name." : "I CAN SEE THE OTHER SCREEN."}"`, "red"));
    attachEndingActions(result);
    return result;
  }

  if (upper === "CAMERA") {
    if (!state.gameStarted) {
      result.lines.push(line("! CCTV ARCHIVE SEALED // SELECT START INVESTIGATION FIRST.", "red"));
      return result;
    }
    result.lines.push(line(`SIMULATED CCTV ARCHIVE // VIEWED ${state.cameraViews.length}/3 // NO DEVICE CAMERA ACCESS`, "white"));
    result.lines.push(line("CAMERA 01: service corridor. CAMERA 02: server racks. CAMERA 03: unassigned source, unlocked after MIRROR_MAP.", "dim"));
    result.actions = ["01", "02", "03"].map((feed) => {
      const locked = feed === "03" && !state.discoveredFiles.includes("MIRROR_MAP");
      return {
        label: `${locked ? "SEALED" : "OPEN"} CAMERA ${feed}${state.cameraViews.includes(feed) ? " // VIEWED" : ""}`,
        command: `CAMERA ${feed}`,
        disabled: locked,
        reason: locked ? "READ MIRROR_MAP FIRST" : `Open CAMERA ${feed}`,
      };
    });
    return result;
  }

  const cameraMatch = upper.match(/^CAMERA\s+(01|02|03)$/);
  if (cameraMatch) {
    if (!state.gameStarted) {
      result.lines.push(line("! CCTV ARCHIVE SEALED // SELECT START INVESTIGATION FIRST.", "red"));
      return result;
    }
    const feedId = cameraMatch[1];
    const feed = CAMERA_FEEDS[feedId];
    if (feedId === "03" && !state.discoveredFiles.includes("MIRROR_MAP")) {
      result.lines.push(line("! CAMERA_03 IS SEALED // REQUIREMENT: READ MIRROR_MAP FIRST.", "red"));
      return result;
    }
    const firstView = !state.cameraDiscoveries.includes(feedId);
    if (firstView) state.cameraViews.push(feedId);
    if (!state.cameraDiscoveries.includes(feedId)) state.cameraDiscoveries.push(feedId);
    state.cameraVisitCounts[feedId] = Math.min(2, state.cameraVisitCounts[feedId] + 1);
    const visitCount = Math.max(1, state.cameraVisitCounts[feedId]);
    const anomalyIndex = visitCount - 1;
    const anomaly = feed.anomalies[anomalyIndex];
    addClue(state, CAMERA_CLUES[feedId]);
    result.camera = {
      id: feedId,
      title: feed.title,
      lines: feed.lines,
      anomaly,
      anomalyIndex,
      firstView,
      visitCount,
      stage: visitCount,
      scare: feedId === "03" && visitCount === 2 && !state.camera03ScarePlayed,
    };
    result.lines.push(line(`CAMERA VIEW OPENED: ${feed.title} // VISIT ${String(visitCount).padStart(2, "0")} // ${visitCount === 2 ? "CRITICAL" : "SUSPICIOUS"}${firstView ? "" : " // NO DUPLICATE CORE CLUE"}`, "white"));
    result.lines.push(line("STATIC REFERENCE FRAME // NO CCTV VIDEO ASSET OR DEVICE CAMERA IS LOADED.", "dim"));
    result.lines.push(line(anomaly, firstView ? "ok" : "dim"));
    if (firstView) result.lines.push(line(`CLUE DISCOVERED: ${STORY_CLUES.find(({ id }) => id === CAMERA_CLUES[feedId]).label}.`, "ok"));
    if (feedId === "03") {
      result.lines.push(line(`CURRENT FOOTAGE DECISION: ${state.choices.evidence?.toUpperCase() ?? "UNDECIDED"} // PRESERVE OR PURGE.`, "red"));
      result.actions = [
        { label: "PRESERVE FOOTAGE", command: "CHOOSE PRESERVE FOOTAGE" },
        { label: "PURGE FOOTAGE", command: "CHOOSE PURGE FOOTAGE" },
      ];
    }
    attachEndingActions(result);
    return result;
  }

  if (upper === "TRACE") {
    if (!state.gameStarted) {
      result.lines.push(line("! TRACE CONSOLE SEALED // SELECT START INVESTIGATION FIRST.", "red"));
      return result;
    }
    state.traceVisited = true;
    addClue(state, "MIRROR_ROUTE");
    const route = state.choices.signal === "follow"
      ? `UNKNOWN_NODE_57 → MIRROR SEGMENT 7 → ${state.choices.nisa === "report" ? "ARCHIVE AUTHORITY" : "NISA / SESSION 57"} → FOLLOWED SIGNAL`
      : state.choices.signal === "sever"
        ? `UNKNOWN_NODE_57 → MIRROR SEGMENT 7 → ${state.choices.nisa === "trust" ? "NISA / SESSION 57" : "ARCHIVE AUTHORITY"} → LINK SEVERED`
        : "UNKNOWN_NODE_57 → MIRROR SEGMENT 7 → NISA / SESSION 57 // DECISION PENDING";
    result.lines.push(line("SIMULATED TRACE // FICTIONAL ROUTE WITHIN THE STORY", "white"));
    result.lines.push(line(route, "dim"));
    result.lines.push(line("No external network or visitor information is accessed.", "dim"));
    result.lines.push(line(`CURRENT DECISION: ${state.choices.signal?.toUpperCase() ?? "UNDECIDED"} // FOLLOW OR SEVER.`, "red"));
    result.actions = [
      { label: "FOLLOW SIGNAL", command: "CHOOSE FOLLOW SIGNAL" },
      { label: "SEVER LINK", command: "CHOOSE SEVER LINK" },
    ];
    attachEndingActions(result);
    return result;
  }

  if (upper.startsWith("CHOOSE ")) {
    const choice = upper.slice(7).trim().replaceAll("_", " ");
    if (choice === "TRUST NISA" || choice === "REPORT NISA") {
      if (!state.discoveredFiles.includes("NISA.MEMO")) {
        result.lines.push(line("! DECISION UNAVAILABLE // READ NISA.MEMO FIRST.", "red"));
        return result;
      }
      const decision = choice === "TRUST NISA" ? "trust" : "report";
      const change = recordChoice(state, "nisa", decision);
      result.lines.push(line(
        change === "unchanged"
          ? `DECISION ALREADY SAVED: ${choice}. NO DUPLICATE STORY EVENT WAS CREATED.`
          : change === "changed"
            ? `DECISION UPDATED: ${choice}. THE PREVIOUS CHOICE REMAINS IN YOUR HISTORY.`
            : choice === "TRUST NISA"
              ? "CHOICE SAVED: YOU TRUST NISA. NODE_57 REPLIES, 'THEN DON'T LOOK AWAY.'"
              : "CHOICE SAVED: YOU REPORT NISA. THE ARCHIVE ACKNOWLEDGES YOU AS AN OPERATOR.",
        choice === "TRUST NISA" ? "ok" : "red",
      ));
      if (change !== "unchanged") {
        result.lines.push(line(choice === "TRUST NISA"
          ? "NISA'S CHANNEL OPENS // UNKNOWN_NODE_57: I REMEMBER YOUR VOICE."
          : "ARCHIVE AUTHORITY INCREASED // UNKNOWN_NODE_57: YOU AREN'T THE ONLY ONE REPORTING ME.",
        "dim"));
      }
      attachEndingActions(result);
      return result;
    }
    if (choice === "PRESERVE FOOTAGE" || choice === "PURGE FOOTAGE") {
      if (!state.cameraViews.includes("03")) {
        result.lines.push(line("! DECISION UNAVAILABLE // OPEN CAMERA 03 FIRST.", "red"));
        return result;
      }
      const decision = choice === "PRESERVE FOOTAGE" ? "preserve" : "purge";
      const change = recordChoice(state, "evidence", decision);
      result.lines.push(line(
        change === "unchanged"
          ? `DECISION ALREADY SAVED: ${choice}. THE CAMERA CLUE WAS NOT DUPLICATED.`
          : change === "changed"
            ? `DECISION UPDATED: ${choice}. THE PREVIOUS CHOICE REMAINS IN YOUR HISTORY.`
            : choice === "PRESERVE FOOTAGE"
              ? "CHOICE SAVED: CAMERA 03 FOOTAGE IS PRESERVED IN THE LOCAL STORY ARCHIVE."
              : "CHOICE SAVED: CAMERA 03 FOOTAGE IS MARKED PURGED. THE SOURCE STILL PLAYS.",
        choice === "PRESERVE FOOTAGE" ? "ok" : "red",
      ));
      attachEndingActions(result);
      return result;
    }
    if (choice === "FOLLOW SIGNAL" || choice === "SEVER LINK") {
      if (!state.traceVisited) {
        result.lines.push(line("! DECISION UNAVAILABLE // RUN TRACE FIRST.", "red"));
        return result;
      }
      const decision = choice === "FOLLOW SIGNAL" ? "follow" : "sever";
      const change = recordChoice(state, "signal", decision);
      result.lines.push(line(
        change === "unchanged"
          ? `DECISION ALREADY SAVED: ${choice}. NO DUPLICATE TRACE EVENT WAS CREATED.`
          : change === "changed"
            ? `DECISION UPDATED: ${choice}. THE PREVIOUS CHOICE REMAINS IN YOUR HISTORY.`
            : choice === "FOLLOW SIGNAL"
              ? "CHOICE SAVED: YOU FOLLOW THE LOOP. A SECOND CURSOR APPEARS."
              : "CHOICE SAVED: THE LINK IS SEVERED. UNKNOWN_NODE_57 KEEPS TALKING.",
        choice === "FOLLOW SIGNAL" ? "red" : "ok",
      ));
      if (change !== "unchanged") {
        result.lines.push(line(choice === "FOLLOW SIGNAL"
          ? state.choices.nisa === "report"
            ? "UNKNOWN_NODE_57: YOU GAVE THEM A ROUTE. THEY SENT YOU THE WRONG ONE."
            : "UNKNOWN_NODE_57: THAT'S THE WAY I CAME IN."
          : state.choices.nisa === "trust"
            ? "NISA: THE LINE IS QUIET. I CAN STILL HEAR YOU."
            : "UNKNOWN_NODE_57: YOU CLOSED THE WRONG DOOR.",
        "dim"));
      }
      const readiness = endingReadiness(state);
      if (readiness.ready) {
        result.lines.push(line("FINAL DECISION UNLOCKED // SELECT AN AVAILABLE ENDING.", "white"));
        result.actions = getEndingActions(state);
      } else {
        result.lines.push(line(`FINAL DECISION LOCKED // STILL REQUIRED: ${readiness.missing.join(" · ")}.`, "dim"));
      }
      return result;
    }
    const ending = {
      RESCUE: "RESCUE NISA",
      "RESCUE NISA": "RESCUE NISA",
      CONTAIN: "SHUT DOWN NODE",
      "SHUT DOWN NODE": "SHUT DOWN NODE",
      BROADCAST: "PUBLISH EVIDENCE",
      "PUBLISH EVIDENCE": "PUBLISH EVIDENCE",
    }[choice];
    if (ending) {
      const lockedReason = endingPrerequisiteMessage(ending, state);
      if (lockedReason) {
        result.lines.push(line(`! ${lockedReason}`, "red"));
        result.actions = getEndingActions(state);
        return result;
      }
      const endings = {
        "RESCUE NISA": [
          "ENDING 01 // THE OTHER SIDE",
          "Nisa reaches through the mirror route and takes your hand.",
          "The preserved footage proves which face is hers.",
          "You pull her out. The signal follows both of you.",
        ],
        "SHUT DOWN NODE": [
          "ENDING 02 // SEALED ROOM",
          "Your report gives the archive authority to isolate the relay.",
          "You sever the link. NODE_57 goes silent.",
          "One final knock answers from your side of the screen.",
        ],
        "PUBLISH EVIDENCE": [
          "ENDING 03 // PUBLIC SIGNAL",
          "You release the preserved evidence and the six recovered files.",
          "Across the network, dormant screens wake at 03:17.",
          "The world believes the footage. Something in the mirrors does too.",
        ],
      };
      state.ending = ending;
      endings[ending].forEach((text, index) => result.lines.push(line(text, index === 0 ? "red" : "dim")));
      result.lines.push(line("ENDING SAVED LOCALLY // TYPE EXIT TO RETURN OR HELP TO REVIEW THE SESSION.", "dim"));
      result.ending = ending;
      return result;
    }
    result.lines.push(line("! UNKNOWN CHOICE // TYPE HELP OR STATUS FOR VALID STORY CHOICES AND REQUIREMENTS.", "red"));
    return result;
  }

  if (upper === "EXIT") {
    result.lines.push(line("SESSION CLOSED // RETURNING TO THE ARCHIVE. STORY PROGRESS IS SAVED.", "dim"));
    result.exit = true;
    return result;
  }

  if (upper === "ABORT CONNECTION") {
    result.lines.push(line("CONNECTION ABORTED // LOCAL STORY PROGRESS REMAINS SAVED.", "red"));
    result.exit = true;
    result.aborted = true;
    return result;
  }

  result.lines.push(line("! COMMAND NOT RECOGNIZED // TYPE HELP.", "red"));
  return result;
}

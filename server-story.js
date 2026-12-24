import {
  ARCHIVE_DOCUMENTS,
  ARCHIVE_DOCUMENT_IDS,
  CORE_STORY_DOCUMENT_IDS,
  getArchiveDocument,
  getArchiveDocumentForStoryFile,
  getArchiveDocumentStatus,
  getArchiveReviewRequirement,
  VISIBLE_ARCHIVE_DOCUMENT_IDS,
} from "./document-archive.js";
import { AUDIO_RECORDINGS, isSignalCarrierLocked } from "./console-systems.js";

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
      "CAM_01 watches the service corridor. CAM_02 watches the B1 stairwell and access landing.",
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
    title: "CAM_02 // B1 STAIRWELL // 03:17:41",
    lines: [
      "STATIC ████ B1 ACCESS LANDING ████ FRAME 0001",
      "VISIT 01: landing lights blink out of sequence; a brief signal fault interrupts the recording.",
      "VISIT 02: the handrail reflection moves first, then a shadow crosses between the landings.",
    ],
    anomalies: [
      "VISIT 01 // Landing lights desynchronize during a short electrical interference burst.",
      "VISIT 02 // A stairwell reflection shifts before the shadow changes position.",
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
  { id: "RACK_FACES", label: "The handrail reflection shows another stair flight" },
  { id: "NISA_IN_MONITOR", label: "A voice is trapped in CAM_03" },
  { id: "MIRROR_ROUTE", label: "The route loops into the archive" },
];

export const STORY_STORAGE_KEY = "dead-node-story-v1";
export const FILE_EXPLORER_PROGRESS_VERSION = 3;
const FILE_IDS = new Set(SECRET_FILES.map(({ id }) => id));
const CAMERA_IDS = new Set(Object.keys(CAMERA_FEEDS));
const CAMERA_EVIDENCE_IDS = new Set(CAMERA_EVIDENCE_BY_ID.keys());
const CLUE_IDS = new Set(STORY_CLUES.map(({ id }) => id));
const ENDINGS = new Set(["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]);
const AUDIO_RECORDING_IDS = new Set(AUDIO_RECORDINGS.map(({ id }) => id));
const CHOICE_VALUES = {
  nisa: new Set(["trust", "report"]),
  evidence: new Set(["preserve", "purge"]),
  signal: new Set(["follow", "sever"]),
};

const FILE_CLUES = {
  "BOOT.LOG": "BOOT_RECORD",
  "NISA.MEMO": "NISA_IDENTITY",
};
const ARCHIVE_DOCUMENT_CLUES = {
  "personnel-disappearance": "NISA_IDENTITY",
  "surveillance-log-004": "BOOT_RECORD",
};
const CAMERA_CLUES = {
  "01": "CORRIDOR_FIGURE",
  "02": "RACK_FACES",
  "03": "NISA_IN_MONITOR",
};

export function createStoryState() {
  return {
    fileExplorerProgressVersion: FILE_EXPLORER_PROGRESS_VERSION,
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
    openedDocumentIds: [],
    readDocumentIds: [],
    investigationPuzzles: {
      version: 1,
      personnelDiscrepancySolved: false,
      cameraOrderSolved: false,
      routeLoopSolved: false,
      carrierLocks: [],
      audioSpectrumSamples: [],
    },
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
  const readDocumentIds = safeUniqueList(state.readDocumentIds, ARCHIVE_DOCUMENT_IDS);
  const openedDocumentIds = safeUniqueList(state.openedDocumentIds, ARCHIVE_DOCUMENT_IDS);
  if (state.fileExplorerProgressVersion !== FILE_EXPLORER_PROGRESS_VERSION) {
    for (const fileId of discoveredFiles) {
      const document = getArchiveDocumentForStoryFile(fileId);
      if (document && !readDocumentIds.includes(document.id)) readDocumentIds.push(document.id);
    }
    if (
      readDocumentIds.includes("nisa-memo")
      && !readDocumentIds.includes("personnel-disappearance")
    ) {
      readDocumentIds.push("personnel-disappearance");
    }
    if (readDocumentIds.includes("surveillance-log-004")) {
      for (const id of ["cam01-incident-report", "cam02-server-analysis"]) {
        if (!readDocumentIds.includes(id)) readDocumentIds.push(id);
      }
    }
    if (readDocumentIds.includes("cam03-contact-log")) {
      for (const id of ["cam03-entity-report", "unknown-signal-report"]) {
        if (!readDocumentIds.includes(id)) readDocumentIds.push(id);
      }
    }
  }
  readDocumentIds.forEach((id) => {
    if (!openedDocumentIds.includes(id)) openedDocumentIds.push(id);
  });
  const savedPuzzles = state.investigationPuzzles && typeof state.investigationPuzzles === "object"
    ? state.investigationPuzzles
    : {};
  const carrierLocks = safeUniqueList(savedPuzzles.carrierLocks, CAMERA_IDS)
    .filter((id) => cameraViews.includes(id));
  const audioSpectrumSamples = Array.isArray(savedPuzzles.audioSpectrumSamples)
    ? savedPuzzles.audioSpectrumSamples
      .filter((sample) =>
        sample
        && AUDIO_RECORDING_IDS.has(sample.recordingId)
        && Number.isFinite(Number(sample.peakHz))
        && Number(sample.peakHz) > 0
        && Number(sample.peakHz) <= 20_000
        && Number.isFinite(Number(sample.playbackSeconds))
        && Number(sample.playbackSeconds) >= 2.5,
      )
      .reduce((samples, sample) => {
        const normalized = {
          recordingId: sample.recordingId,
          peakHz: Math.round(Number(sample.peakHz)),
          playbackSeconds: Math.round(Number(sample.playbackSeconds) * 10) / 10,
        };
        const existingIndex = samples.findIndex(({ recordingId }) => recordingId === normalized.recordingId);
        if (existingIndex >= 0) samples[existingIndex] = normalized;
        else samples.push(normalized);
        return samples;
      }, [])
      .slice(-AUDIO_RECORDING_IDS.size)
    : [];
  return {
    fileExplorerProgressVersion: FILE_EXPLORER_PROGRESS_VERSION,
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
    openedDocumentIds,
    readDocumentIds,
    investigationPuzzles: {
      version: savedPuzzles.version === 1 ? 1 : 0,
      personnelDiscrepancySolved: savedPuzzles.personnelDiscrepancySolved === true,
      cameraOrderSolved: savedPuzzles.cameraOrderSolved === true,
      routeLoopSolved: savedPuzzles.routeLoopSolved === true,
      carrierLocks,
      audioSpectrumSamples,
    },
  };
}

const PUZZLE_PREREQUISITES = {
  personnelDiscrepancy: (state) =>
    state.gameStarted && hasArchiveDocumentBeenRead(state, "personnel-disappearance"),
  cameraOrder: (state) =>
    state.gameStarted
    && hasArchiveDocumentBeenRead(state, "surveillance-log-004")
    && ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"].every((id) => state.cameraEvidence.includes(id)),
  routeLoop: (state) =>
    state.gameStarted
    && hasArchiveDocumentBeenRead(state, "mirror-map")
    && state.traceVisited,
};

export function getInvestigationPuzzleStatuses(previousState) {
  const state = normalizeStoryState(previousState);
  const puzzleState = state.investigationPuzzles;
  const audioSamplesComplete = puzzleState.audioSpectrumSamples.length >= AUDIO_RECORDING_IDS.size;
  const carrierLocksComplete = puzzleState.carrierLocks.length >= CAMERA_IDS.size;
  return {
    personnelDiscrepancy: puzzleState.personnelDiscrepancySolved
      ? "solved"
      : PUZZLE_PREREQUISITES.personnelDiscrepancy(state) ? "available" : "locked",
    cameraOrder: puzzleState.cameraOrderSolved
      ? "solved"
      : PUZZLE_PREREQUISITES.cameraOrder(state) ? "available" : "locked",
    routeLoop: puzzleState.routeLoopSolved
      ? "solved"
      : PUZZLE_PREREQUISITES.routeLoop(state) ? "available" : "locked",
    audioAnalysis: audioSamplesComplete ? "solved" : state.gameStarted ? "available" : "locked",
    carrierTuning: carrierLocksComplete ? "solved" : state.gameStarted ? "available" : "locked",
  };
}

export function getInvestigationPuzzleProgress(previousState) {
  const state = normalizeStoryState(previousState);
  return {
    audioAnalysis: {
      complete: state.investigationPuzzles.audioSpectrumSamples.length,
      total: AUDIO_RECORDING_IDS.size,
    },
    carrierTuning: {
      complete: state.investigationPuzzles.carrierLocks.length,
      total: CAMERA_IDS.size,
    },
  };
}

export function submitInvestigationPuzzleAnswer(previousState, puzzleId, answer = {}) {
  const state = normalizeStoryState(previousState);
  const status = getInvestigationPuzzleStatuses(state)[puzzleId];
  if (!status) return { state, solved: false, alreadySolved: false, reason: "unknown-puzzle" };
  if (status === "locked") return { state, solved: false, alreadySolved: false, reason: "prerequisite" };
  if (status === "solved") return { state, solved: true, alreadySolved: true, reason: null };

  const normalizedAnswer = Object.fromEntries(
    Object.entries(answer).map(([key, value]) => [key, String(value ?? "").trim().toLowerCase()]),
  );
  const solutions = {
    personnelDiscrepancy: {
      departures: "3",
      silhouettes: "4",
      credential: "disabled-account",
      identity: "not-proven",
    },
    cameraOrder: {
      cam01: "shadow-before-cart",
      cam02: "reflection-before-shadow",
      clockBasis: "within-feed-order",
    },
    routeLoop: {
      firstNode: "node_57",
      mirrorSegment: "mirror_segment_7",
      leavesArchive: "no",
      returnNode: "node_57",
    },
  }[puzzleId];
  const correct = Object.entries(solutions).every(([key, value]) => normalizedAnswer[key] === value);
  if (!correct) return { state, solved: false, alreadySolved: false, reason: "review-source" };

  const progressKeys = {
    personnelDiscrepancy: "personnelDiscrepancySolved",
    cameraOrder: "cameraOrderSolved",
    routeLoop: "routeLoopSolved",
  };
  state.investigationPuzzles[progressKeys[puzzleId]] = true;
  return { state: normalizeStoryState(state), solved: true, alreadySolved: false, reason: null };
}

export function recordInvestigationCarrierLock(previousState, cameraId, frequency, gain) {
  const state = normalizeStoryState(previousState);
  if (
    !state.gameStarted
    || !CAMERA_IDS.has(cameraId)
    || !state.cameraViews.includes(cameraId)
    || !isSignalCarrierLocked(cameraId, frequency, gain)
    || state.investigationPuzzles.carrierLocks.includes(cameraId)
  ) return state;
  state.investigationPuzzles.carrierLocks.push(cameraId);
  return normalizeStoryState(state);
}

export function recordInvestigationSpectrumSample(previousState, {
  recordingId,
  peakHz,
  playbackSeconds,
} = {}) {
  const state = normalizeStoryState(previousState);
  const peak = Number(peakHz);
  const duration = Number(playbackSeconds);
  if (
    !state.gameStarted
    || !AUDIO_RECORDING_IDS.has(recordingId)
    || !Number.isFinite(peak)
    || peak <= 0
    || peak > 20_000
    || !Number.isFinite(duration)
    || duration < 2.5
  ) return state;
  const samples = state.investigationPuzzles.audioSpectrumSamples;
  const existingIndex = samples.findIndex((sample) => sample.recordingId === recordingId);
  const sample = {
    recordingId,
    peakHz: Math.round(peak),
    playbackSeconds: Math.round(duration * 10) / 10,
  };
  if (existingIndex >= 0) samples[existingIndex] = sample;
  else samples.push(sample);
  return normalizeStoryState(state);
}

export function getEndingEvidenceContext(previousState) {
  const state = normalizeStoryState(previousState);
  const puzzles = state.investigationPuzzles;
  const deductions = [
    puzzles.personnelDiscrepancySolved,
    puzzles.cameraOrderSolved,
    puzzles.routeLoopSolved,
  ].filter(Boolean).length;
  return {
    deductions,
    deductionTotal: 3,
    spectrumSamples: puzzles.audioSpectrumSamples.length,
    spectrumSampleTotal: AUDIO_RECORDING_IDS.size,
    carrierLocks: puzzles.carrierLocks.length,
    carrierLockTotal: CAMERA_IDS.size,
    personnelDiscrepancySolved: puzzles.personnelDiscrepancySolved,
    cameraOrderSolved: puzzles.cameraOrderSolved,
    routeLoopSolved: puzzles.routeLoopSolved,
  };
}

export function recordArchiveDocumentOpened(previousState, documentId) {
  const state = normalizeStoryState(previousState);
  const document = getArchiveDocument(documentId);
  if (
    !document
    || !VISIBLE_ARCHIVE_DOCUMENT_IDS.includes(documentId)
    || !getArchiveDocumentStatus(document, state).openable
    || state.openedDocumentIds.includes(documentId)
  ) return state;
  state.openedDocumentIds.push(documentId);
  return normalizeStoryState(state);
}

export function recordArchiveDocumentRead(previousState, documentId) {
  const state = normalizeStoryState(previousState);
  if (!state.openedDocumentIds.includes(documentId)) return state;
  if (ARCHIVE_DOCUMENT_IDS.has(documentId) && !state.readDocumentIds.includes(documentId)) {
    state.readDocumentIds.push(documentId);
  }
  const clue = ARCHIVE_DOCUMENT_CLUES[documentId];
  if (clue) addClue(state, clue);
  return normalizeStoryState(state);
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
  if (state.ending) return { number: 5, title: "ENDING" };
  if (!hasArchiveDocumentBeenRead(state, "personnel-disappearance")) return { number: 1, title: "PERSONNEL FILE" };
  if (!hasArchiveDocumentBeenRead(state, "surveillance-log-004")) return { number: 2, title: "CAMERA ARCHIVE" };
  if (!hasArchiveDocumentBeenRead(state, "mirror-map")) return { number: 3, title: "TRACE" };
  return { number: 4, title: "CAMERA 03" };
}

export function hasArchiveDocumentBeenRead(state, documentId) {
  return Boolean(state?.readDocumentIds?.includes(documentId));
}

export function canOpenCamera03(state) {
  return hasArchiveDocumentBeenRead(state, "mirror-map");
}

function archiveFileName(documentId) {
  return getArchiveDocument(documentId)?.fileName ?? documentId;
}

function storyFileName(storyFileId) {
  return getArchiveDocumentForStoryFile(storyFileId)?.fileName ?? storyFileId;
}

export function getNextObjective(state) {
  if (!state.gameStarted) return "Select START INVESTIGATION to begin the local story.";
  if (state.ending) return `ENDING RECORDED: ${state.ending}. Select NEW GAME to replay.`;
  if (!hasArchiveDocumentBeenRead(state, "personnel-disappearance")) {
    return `Read ${archiveFileName("personnel-disappearance")}; its time references identify the first camera checks.`;
  }
  if (!state.choices.nisa) return "Choose whether to TRUST NISA or REPORT NISA after reviewing the personnel record.";
  if (!state.cameraViews.includes("01")) return "Review CAMERA 01 and find the moving corridor figure.";
  if (!state.cameraViews.includes("02")) return "Review CAMERA 02 and inspect the B1 stairwell landing.";
  if (!state.cameraEvidence.includes("CAM01_RELOCATED_SHADOW")) {
    return "Replay CAMERA 01 and capture the shadow's critical-visit position change.";
  }
  if (!state.cameraEvidence.includes("CAM02_FALSE_REFLECTION")) {
    return "Replay CAMERA 02 and compare the handrail reflection during the signal fault.";
  }
  if (!hasArchiveDocumentBeenRead(state, "surveillance-log-004")) {
    return `Read ${archiveFileName("surveillance-log-004")} to review the two critical camera events.`;
  }
  if (!state.traceVisited) return "Run TRACE to reveal the mirror route.";
  if (!hasArchiveDocumentBeenRead(state, "mirror-map")) {
    return `Read ${storyFileName("MIRROR_MAP")} in FILES to examine the route and unlock CAM_03.`;
  }
  if (!state.cameraViews.includes("03")) return "Open CAMERA 03 and inspect the unassigned source.";
  if (!state.camera03ScarePlayed) return "Replay CAMERA 03 to capture the second-visit entity contact event.";
  if (!state.choices.signal) return "Choose FOLLOW SIGNAL or SEVER LINK in TRACKING.";
  const requiredSignal = state.choices.nisa === "trust" ? "follow" : "sever";
  if (state.choices.signal !== requiredSignal) {
    return requiredSignal === "follow"
      ? "Change the trace decision to FOLLOW SIGNAL to honor Nisa's route."
      : "Change the trace decision to SEVER LINK to quarantine the reported node.";
  }
  if (!state.choices.evidence) return "Choose PRESERVE FOOTAGE or PURGE FOOTAGE for CAMERA 03.";
  const endings = getEndingActions(state).filter(({ disabled }) => !disabled).map(({ label }) => label);
  if (endings.length) return `Choose an ending: ${endings.join(" / ")}.`;
  return "Review the NISA, TRACE, and CAMERA 03 footage decisions to unlock a consistent ending.";
}

export function getPendingSignalActions(previousState) {
  const state = normalizeStoryState(previousState);
  if (
    !state.gameStarted
    || !hasArchiveDocumentBeenRead(state, "surveillance-log-004")
    || !state.traceVisited
    || !hasArchiveDocumentBeenRead(state, "mirror-map")
    || !state.cameraViews.includes("03")
    || !state.camera03ScarePlayed
    || !state.cameraEvidence.includes("CAM03_ENTITY_CONTACT")
    || state.choices.signal
    || state.ending
  ) return [];
  return [
    { label: "FOLLOW SIGNAL", command: "CHOOSE FOLLOW SIGNAL" },
    { label: "SEVER LINK", command: "CHOOSE SEVER LINK" },
  ];
}

export function getPendingStoryActions(previousState) {
  const state = normalizeStoryState(previousState);
  if (!state.gameStarted) return [];
  if (state.ending) return getEndingActions(state);
  const personnelDocument = getArchiveDocument("personnel-disappearance");
  if (
    state.openedDocumentIds.includes(personnelDocument.id)
    && !hasArchiveDocumentBeenRead(state, personnelDocument.id)
    && !getStoryReviewRequirement(personnelDocument, state)
  ) {
    return [{ label: `READ ${personnelDocument.fileName}`, command: `READ ${personnelDocument.fileName}` }];
  }
  if (!state.choices.nisa && hasArchiveDocumentBeenRead(state, "personnel-disappearance")) {
    return [
      { label: "TRUST NISA", command: "CHOOSE TRUST NISA" },
      { label: "REPORT NISA", command: "CHOOSE REPORT NISA" },
    ];
  }
  const surveillanceDocument = getArchiveDocument("surveillance-log-004");
  if (
    !hasArchiveDocumentBeenRead(state, surveillanceDocument.id)
    && state.openedDocumentIds.includes(surveillanceDocument.id)
    && !getStoryReviewRequirement(surveillanceDocument, state)
  ) {
    return [{ label: `READ ${surveillanceDocument.fileName}`, command: `READ ${surveillanceDocument.fileName}` }];
  }
  const mirrorMap = getArchiveDocument("mirror-map");
  if (!hasArchiveDocumentBeenRead(state, "mirror-map")) {
    if (
      state.openedDocumentIds.includes("mirror-map")
      && getStoryReviewRequirement(mirrorMap, state) === null
    ) {
      return [{
        label: `READ ${mirrorMap.fileName}`,
        command: `READ ${mirrorMap.fileName}`,
      }];
    }
    return [];
  }
  if (!state.camera03ScarePlayed) {
    return [{ label: "CAMERA 03", command: "CAMERA 03" }];
  }
  const pendingSignal = getPendingSignalActions(state);
  if (pendingSignal.length) return pendingSignal;
  if (state.choices.nisa && state.choices.signal) {
    const requiredSignal = state.choices.nisa === "trust" ? "follow" : "sever";
    if (state.choices.signal !== requiredSignal) {
      const label = requiredSignal === "follow" ? "FOLLOW SIGNAL" : "SEVER LINK";
      return [{ label, command: `CHOOSE ${label}` }];
    }
  }
  if (!state.choices.evidence && state.camera03ScarePlayed) {
    return [
      { label: "PRESERVE FOOTAGE", command: "CHOOSE PRESERVE FOOTAGE" },
      { label: "PURGE FOOTAGE", command: "CHOOSE PURGE FOOTAGE" },
    ];
  }
  return endingReadiness(state).ready ? getEndingActions(state) : [];
}

export function getInvestigationTasks(state) {
  const hasRead = (id) => hasArchiveDocumentBeenRead(state, id);
  const hasBothEarlyEvidence = ["CAM01_RELOCATED_SHADOW", "CAM02_FALSE_REFLECTION"]
    .every((id) => state.cameraEvidence.includes(id));
  const taskStates = [
    {
      id: "personnel",
      titleKey: "server.task.personnel",
      requiredDocumentIds: ["personnel-disappearance"],
      unlocked: state.gameStarted,
      complete: hasRead("personnel-disappearance"),
    },
    {
      id: "first-feeds",
      titleKey: "server.task.firstFeeds",
      unlocked: state.gameStarted,
      complete: state.cameraViews.includes("01") && state.cameraViews.includes("02"),
    },
    {
      id: "critical-revisits",
      titleKey: "server.task.criticalRevisits",
      unlocked: state.cameraViews.includes("01") && state.cameraViews.includes("02"),
      complete: hasBothEarlyEvidence,
    },
    {
      id: "camera-records",
      titleKey: "server.task.cameraRecords",
      requiredDocumentIds: ["surveillance-log-004"],
      unlocked: hasBothEarlyEvidence,
      complete: hasRead("surveillance-log-004"),
    },
    {
      id: "mirror-route",
      titleKey: "server.task.incidentRoute",
      requiredDocumentIds: ["mirror-map"],
      unlocked: hasRead("surveillance-log-004") && state.traceVisited,
      complete: hasRead("mirror-map"),
    },
    {
      id: "entity-contact",
      titleKey: "server.task.entityContact",
      requiredDocumentIds: [],
      unlocked: hasRead("mirror-map"),
      complete: state.camera03ScarePlayed,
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
    if (!raw) return { state: createStoryState(), available: true, saved: false, corrupted: false, revision: 0 };
    const payload = JSON.parse(raw);
    return {
      state: normalizeStoryState(payload?.state ?? payload),
      available: true,
      saved: true,
      corrupted: false,
      revision: Number.isSafeInteger(payload?.revision) && payload.revision >= 0 ? payload.revision : 0,
    };
  } catch {
    return { state: createStoryState(), available: false, saved: false, corrupted: true, revision: 0 };
  }
}

const MERGED_PROGRESS_ARRAYS = [
  "discoveredFiles",
  "cameraViews",
  "cameraDiscoveries",
  "cameraScaresPlayed",
  "cameraEvidence",
  "storyClues",
  "openedDocumentIds",
  "readDocumentIds",
];

function mergeStoryProgress(savedValue, incomingValue, { preserveSavedChoices = false } = {}) {
  const saved = normalizeStoryState(savedValue);
  const incoming = normalizeStoryState(incomingValue);
  const merged = { ...incoming };
  for (const key of MERGED_PROGRESS_ARRAYS) {
    merged[key] = [...new Set([...saved[key], ...incoming[key]])];
  }
  merged.gameStarted = saved.gameStarted || incoming.gameStarted;
  merged.traceVisited = saved.traceVisited || incoming.traceVisited;
  merged.camera03ScarePlayed = saved.camera03ScarePlayed || incoming.camera03ScarePlayed;
  merged.finalScareStarted = saved.finalScareStarted || incoming.finalScareStarted;
  merged.finalScareRevealPlayed = saved.finalScareRevealPlayed || incoming.finalScareRevealPlayed;
  merged.finalScarePlayed = saved.finalScarePlayed || incoming.finalScarePlayed;
  merged.cameraVisitCounts = Object.fromEntries([...CAMERA_IDS].map((id) => [
    id,
    Math.max(saved.cameraVisitCounts[id], incoming.cameraVisitCounts[id]),
  ]));
  const evidenceById = new Map(saved.cameraEvidenceRecords.map((record) => [record.id, record]));
  incoming.cameraEvidenceRecords.forEach((record) => {
    if (!evidenceById.has(record.id)) evidenceById.set(record.id, record);
  });
  merged.cameraEvidenceRecords = [...evidenceById.values()];
  if (preserveSavedChoices) {
    merged.choiceHistory = saved.choiceHistory;
  } else {
    const historyCounts = new Map();
    const history = [...saved.choiceHistory];
    saved.choiceHistory.forEach((entry) => {
      const key = `${entry.key}:${entry.value}`;
      historyCounts.set(key, (historyCounts.get(key) ?? 0) + 1);
    });
    const incomingCounts = new Map();
    incoming.choiceHistory.forEach((entry) => {
      const key = `${entry.key}:${entry.value}`;
      const count = (incomingCounts.get(key) ?? 0) + 1;
      incomingCounts.set(key, count);
      if (count > (historyCounts.get(key) ?? 0)) history.push(entry);
    });
    merged.choiceHistory = history.slice(-30);
  }
  merged.choices = preserveSavedChoices ? saved.choices : incoming.choices;
  // A recorded ending is a one-way commit. Replaying requires the explicit reset path.
  merged.ending = saved.ending || incoming.ending;
  merged.investigationPuzzles = {
    version: Math.max(saved.investigationPuzzles.version, incoming.investigationPuzzles.version),
    personnelDiscrepancySolved: saved.investigationPuzzles.personnelDiscrepancySolved
      || incoming.investigationPuzzles.personnelDiscrepancySolved,
    cameraOrderSolved: saved.investigationPuzzles.cameraOrderSolved
      || incoming.investigationPuzzles.cameraOrderSolved,
    routeLoopSolved: saved.investigationPuzzles.routeLoopSolved
      || incoming.investigationPuzzles.routeLoopSolved,
    carrierLocks: [...new Set([
      ...saved.investigationPuzzles.carrierLocks,
      ...incoming.investigationPuzzles.carrierLocks,
    ])],
    audioSpectrumSamples: [...new Map(
      [...saved.investigationPuzzles.audioSpectrumSamples, ...incoming.investigationPuzzles.audioSpectrumSamples]
        .map((sample) => [sample.recordingId, sample]),
    ).values()],
  };
  return normalizeStoryState(merged);
}

export function saveStoryStateWithStatus(state, storage, { expectedRevision, allowReset = false } = {}) {
  const store = getStorage(storage);
  if (!store) return { saved: false, stale: false, revision: 0, state: normalizeStoryState(state) };
  try {
    const raw = store.getItem(STORY_STORAGE_KEY);
    let savedState = null;
    let currentRevision = 0;
    if (raw) {
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        return { saved: false, stale: false, corrupted: true, revision: 0, state: normalizeStoryState(state) };
      }
      savedState = normalizeStoryState(payload?.state ?? payload);
      currentRevision = Number.isSafeInteger(payload?.revision) && payload.revision >= 0
        ? payload.revision
        : 0;
    }
    const stale = Number.isSafeInteger(expectedRevision) && expectedRevision !== currentRevision;
    if (stale && allowReset) {
      return { saved: false, stale: true, revision: currentRevision, state: savedState ?? createStoryState() };
    }
    const nextState = allowReset || !savedState
      ? normalizeStoryState(state)
      : mergeStoryProgress(savedState, state, { preserveSavedChoices: stale });
    const revision = currentRevision + 1;
    store.setItem(STORY_STORAGE_KEY, JSON.stringify({ version: 1, revision, state: nextState }));
    return { saved: true, stale, revision, state: nextState };
  } catch {
    return { saved: false, stale: false, revision: 0, state: normalizeStoryState(state) };
  }
}

export function saveStoryState(state, storage) {
  return saveStoryStateWithStatus(state, storage).saved;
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

function getStoryReviewRequirement(document, state) {
  return getArchiveReviewRequirement(document, state);
}

function endingReadiness(state) {
  const missing = [];
  for (const id of CORE_STORY_DOCUMENT_IDS) {
    const document = getArchiveDocument(id);
    if (!hasArchiveDocumentBeenRead(state, id)) missing.push(`READ ${document?.fileName ?? id}`);
  }
  for (const id of ["01", "02", "03"]) {
    if (!state.cameraDiscoveries.includes(id)) missing.push(`INSPECT CAMERA ${id}`);
  }
  if (!state.choices.nisa) missing.push("CHOOSE TRUST NISA OR REPORT NISA");
  if (!state.traceVisited || !state.choices.signal) missing.push("RUN TRACE, THEN CHOOSE FOLLOW SIGNAL OR SEVER LINK");
  if (!state.camera03ScarePlayed) missing.push("COMPLETE THE CAMERA 03 CONTACT EVENT");
  if (!state.choices.evidence) missing.push("CHOOSE PRESERVE OR PURGE CAMERA 03 FOOTAGE");
  return { ready: missing.length === 0, missing };
}

function endingDecisionRequirements(state, ending) {
  const required = {
    "RESCUE NISA": { nisa: "trust", signal: "follow", evidence: "preserve" },
    "SHUT DOWN NODE": { nisa: "report", signal: "sever" },
    "PUBLISH EVIDENCE": { evidence: "preserve" },
  }[ending];
  if (!required) return [];
  const choiceNames = {
    nisa: { trust: "TRUST NISA", report: "REPORT NISA" },
    signal: { follow: "FOLLOW SIGNAL", sever: "SEVER LINK" },
    evidence: { preserve: "PRESERVE FOOTAGE", purge: "PURGE FOOTAGE" },
  };
  return Object.entries(required)
    .filter(([key, value]) => state.choices[key] !== value)
    .map(([key, value]) => `CHOOSE ${choiceNames[key][value]}`);
}

function getEndingActions(state) {
  const endings = ["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"];
  if (state.ending) {
    return endings.map((label) => ({
      label,
      command: `CHOOSE ${label}`,
      disabled: true,
      reason: `ENDING ALREADY RECORDED: ${state.ending}`,
    }));
  }
  if (!endingReadiness(state).ready) return [];
  return endings.map((label) => ({
    label,
    command: `CHOOSE ${label}`,
    disabled: endingDecisionRequirements(state, label).length > 0,
    reason: endingDecisionRequirements(state, label).length
      ? endingDecisionRequirements(state, label).join(" · ")
      : `Choose ${label}`,
  }));
}

function attachEndingActions(result) {
  const { state } = result;
  if (state.ending) {
    result.actions = [...result.actions, ...getEndingActions(state)];
    return;
  }
  const readiness = endingReadiness(state);
  if (readiness.ready) {
    const endingActions = getEndingActions(state);
    const hasAvailableEnding = endingActions.some(({ disabled }) => !disabled);
    result.lines.push(line(
      hasAvailableEnding
        ? "FINAL DECISION UNLOCKED // SELECT AN AVAILABLE ENDING."
        : "FINAL ROUTES LOCKED // REVIEW THE NISA, TRACE, AND FOOTAGE DECISIONS.",
      hasAvailableEnding ? "white" : "dim",
    ));
    result.actions = [...result.actions, ...endingActions];
  }
}

function endingPrerequisiteMessage(state, ending) {
  const readiness = endingReadiness(state);
  if (!readiness.ready) return `ENDING LOCKED // ${readiness.missing.join(" · ")}.`;
  const decisionRequirements = endingDecisionRequirements(state, ending);
  if (decisionRequirements.length) {
    return `ENDING LOCKED // ${decisionRequirements.join(" · ")}.`;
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
    result.actions = getEndingActions(state);
    return result;
  }

  if (upper === "HELP") {
    if (!state.gameStarted) {
      result.lines.push(line("CHAPTER 1 // CONNECTION", "white"));
      result.lines.push(line("START INVESTIGATION begins the story. Then use the buttons or type commands below.", "dim"));
    }
    const traceCommand = hasArchiveDocumentBeenRead(state, "surveillance-log-004") ? " · TRACE" : "";
    result.lines.push(line(`AVAILABLE: HELP · FILES · STATUS · CAMERA [01|02|03]${traceCommand} · READ <FILE> · CHOOSE <ACTION> · ABORT CONNECTION · EXIT`, "white"));
    result.lines.push(line("CAMERA 03 REQUIRES MIRROR_MAP. EXIT AND ABORT CONNECTION RETURN HOME WITHOUT RESETTING PROGRESS.", "dim"));
    result.lines.push(line("Choices are saved locally. Use NEW GAME only when you want to erase this story.", "dim"));
    result.lines.push(line("All files and camera feeds are fictional simulations contained in this page.", "dim"));
    if (state.ending) result.lines.push(line(`ENDING RECORDED: ${state.ending}. EXIT RETURNS TO THE ARCHIVE.`, "red"));
    attachEndingActions(result);
    return result;
  }

  if (upper === "FILES") {
    if (!state.gameStarted) {
      result.lines.push(line("! ARCHIVE SEALED // SELECT START INVESTIGATION FIRST.", "red"));
      return result;
    }
    result.lines.push(line("PLAYER ARCHIVE // THREE STORY DOCUMENTS AND ONE SEPARATE PERSONAL FILE.", "white"));
    result.actions = getPendingStoryActions(state);
    result.openArchive = true;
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
      result.lines.push(line("OPEN NISAHMET🤍 FROM ITS PERSONAL FILE CARD IN FILES.", "white"));
      return result;
    }
    const requestedDocument = ARCHIVE_DOCUMENTS.find((document) =>
      VISIBLE_ARCHIVE_DOCUMENT_IDS.includes(document.id)
      &&
      [document.id, document.fileName, document.storyFile]
        .filter(Boolean)
        .some((name) => name.toUpperCase() === fileId),
    );
    if (!requestedDocument) {
      result.lines.push(line("! FILE NOT FOUND // OPEN THE FILES TAB TO BROWSE THE ARCHIVE.", "red"));
      return result;
    }
    if (!state.openedDocumentIds.includes(requestedDocument.id)) {
      result.lines.push(line(`OPEN ${requestedDocument.fileName} IN THE FILE EXPLORER TO VERIFY AND RECORD THE FILE READ.`, "white"));
      return result;
    }
    const reviewRequirement = getStoryReviewRequirement(requestedDocument, state);
    if (reviewRequirement) {
      result.lines.push(line(`DOCUMENT IS OPENED // STORY REVIEW WAITS FOR: ${reviewRequirement}.`, "dim"));
      return result;
    }
    if (state.readDocumentIds.includes(requestedDocument.id)) {
      result.lines.push(line(`DOCUMENT ALREADY REVIEWED // ${requestedDocument.fileName}.`, "dim"));
      attachEndingActions(result);
      return result;
    }
    Object.assign(state, recordArchiveDocumentRead(state, requestedDocument.id));
    const file = requestedDocument.storyFile ? FILES_BY_ID.get(requestedDocument.storyFile) : null;
    if (file) {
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
    }
    const reviewedStoryFiles = CORE_STORY_DOCUMENT_IDS.filter((id) => hasArchiveDocumentBeenRead(state, id)).length;
    result.lines.push(line(`DOCUMENT REVIEW RECORDED // ${requestedDocument.fileName} // STORY FILES ${reviewedStoryFiles}/3.`, "ok"));
    if (requestedDocument.id === "personnel-disappearance" && !state.choices.nisa) {
      result.actions = [
        { label: "TRUST NISA", command: "CHOOSE TRUST NISA" },
        { label: "REPORT NISA", command: "CHOOSE REPORT NISA" },
      ];
    }
    if (!result.actions.length) result.actions = getPendingStoryActions(state);
    attachEndingActions(result);
    return result;
  }

  if (upper === "STATUS") {
    const readiness = endingReadiness(state);
    const chapter = getCurrentChapter(state);
    result.lines.push(line("NODE_57 // STATUS: CORRUPTED BUT RESPONSIVE", "red"));
    result.lines.push(line(`CHAPTER ${chapter.number}/5 // ${chapter.title} // NEXT OBJECTIVE: ${getNextObjective(state)}`, "white"));
    const visibleReads = CORE_STORY_DOCUMENT_IDS.filter((id) => hasArchiveDocumentBeenRead(state, id)).length;
    result.lines.push(line(`ARCHIVE MIRROR INTEGRITY: 61% // FIXED MIRROR CHECKSUM // STORY FILES OPENED: ${visibleReads}/3`, "white"));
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
    const actionsByEnding = new Map(getEndingActions(state).map((action) => [action.label, action]));
    const endingAvailability = (label) => {
      if (state.ending) return state.ending === label ? "SELECTED" : "DISABLED";
      if (!readiness.ready) return "INCOMPLETE";
      const action = actionsByEnding.get(label);
      return action?.disabled ? `LOCKED // ${action.reason}` : "READY";
    };
    result.lines.push(line(
      `RESCUE NISA: ${endingAvailability("RESCUE NISA")} // SHUT DOWN NODE: ${endingAvailability("SHUT DOWN NODE")} // PUBLISH EVIDENCE: ${endingAvailability("PUBLISH EVIDENCE")}${readiness.ready ? "" : " + COMPLETE INVESTIGATION"}`,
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
    result.lines.push(line(`CAMERA 01: service corridor. CAMERA 02: B1 stairwell and access landing. CAMERA 03: unassigned source, unlocked after ${storyFileName("MIRROR_MAP")}.`, "dim"));
    result.actions = ["01", "02", "03"].map((feed) => {
      const locked = feed === "03" && !canOpenCamera03(state);
      return {
        label: `${locked ? "SEALED" : "OPEN"} CAMERA ${feed}${state.cameraViews.includes(feed) ? " // VIEWED" : ""}`,
        command: `CAMERA ${feed}`,
        disabled: locked,
        reason: locked ? `READ ${storyFileName("MIRROR_MAP")} FIRST` : `Open CAMERA ${feed}`,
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
    if (feedId === "03" && !canOpenCamera03(state)) {
      result.lines.push(line(`! CAMERA_03 IS SEALED // REQUIREMENT: READ ${storyFileName("MIRROR_MAP")} IN FILES FIRST.`, "red"));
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
    if (feedId === "03" && state.camera03ScarePlayed && state.cameraEvidence.includes("CAM03_ENTITY_CONTACT")) {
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
    if (!hasArchiveDocumentBeenRead(state, "surveillance-log-004")) {
      result.lines.push(line("! TRACE CONSOLE SEALED // READ SURVEILLANCE_LOG_004.log IN FILES FIRST.", "red"));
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
    result.actions = getPendingSignalActions(state);
    attachEndingActions(result);
    return result;
  }

  if (upper.startsWith("CHOOSE ")) {
    const choice = upper.slice(7).trim().replaceAll("_", " ");
    if (choice === "TRUST NISA" || choice === "REPORT NISA") {
      if (!hasArchiveDocumentBeenRead(state, "personnel-disappearance")) {
        result.lines.push(line("! DECISION UNAVAILABLE // READ PERSONNEL_DISAPPEARANCE.pdf IN FILES FIRST.", "red"));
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
      if (!state.camera03ScarePlayed || !state.cameraEvidence.includes("CAM03_ENTITY_CONTACT")) {
        result.lines.push(line("! DECISION UNAVAILABLE // COMPLETE THE CAMERA 03 CONTACT EVENT FIRST.", "red"));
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
      if (
        !hasArchiveDocumentBeenRead(state, "surveillance-log-004")
        || !state.traceVisited
        || !hasArchiveDocumentBeenRead(state, "mirror-map")
        || !state.cameraViews.includes("03")
        || !state.camera03ScarePlayed
        || !state.cameraEvidence.includes("CAM03_ENTITY_CONTACT")
      ) {
        result.lines.push(line("! DECISION UNAVAILABLE // COMPLETE THE CAMERA 03 CONTACT EVENT AFTER READING MIRROR_MAP.", "red"));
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
        const endingActions = getEndingActions(state);
        const hasAvailableEnding = endingActions.some(({ disabled }) => !disabled);
        result.lines.push(line(
          hasAvailableEnding
            ? "FINAL DECISION UNLOCKED // SELECT AN AVAILABLE ENDING."
            : "FINAL ROUTES LOCKED // REVIEW THE NISA, TRACE, AND FOOTAGE DECISIONS.",
          hasAvailableEnding ? "white" : "dim",
        ));
        result.actions = endingActions;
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
      const lockedReason = endingPrerequisiteMessage(state, ending);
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
          "You release the preserved evidence and the three recovered files.",
          "Across the network, dormant screens wake at 03:17.",
          "The world believes the footage. Something in the mirrors does too.",
        ],
      };
      state.ending = ending;
      endings[ending].forEach((text, index) => result.lines.push(line(text, index === 0 ? "red" : "dim")));
      result.lines.push(line("ENDING SAVED LOCALLY // TYPE EXIT TO RETURN OR HELP TO REVIEW THE SESSION.", "dim"));
      result.ending = ending;
      result.actions = getEndingActions(state);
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

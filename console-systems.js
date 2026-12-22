export const CONSOLE_STORAGE_KEY = "dead-node-console-v1";
export const CONSOLE_CAMERA_IDS = Object.freeze(["01", "02", "03"]);
export const SIGNAL_CHANNELS = Object.freeze({
  "01": { target: 313, anomalyId: "signal-corridor-carrier", reveal: ["SECOND VOICE DETECTED UNDER CORRIDOR HUM", "KORİDOR UĞULTUSUNDA İKİNCİ SES SAPTANDI"] },
  "02": { target: 417, anomalyId: "signal-rack-carrier", reveal: ["UNREGISTERED REFLECTION CARRIER IN RACK GLASS", "RAF CAMINDA KAYITSIZ YANSIMA TAŞIYICISI"] },
  "03": { target: 57, anomalyId: "signal-entity-return", reveal: ["ENTITY REPLY DETECTED IN THE RETURN TONE", "GERİ DÖNÜŞ TONUNDA VARLIK YANITI SAPTANDI"] },
});
export const AUDIO_RECORDINGS = Object.freeze([
  {
    id: "REC-001",
    title: "UNLISTED INTERCOM",
    source: "SERVICE LEVEL // WALL TERMINAL",
    src: "/audio/recordings/rec-001-service-channel.mp3",
    timestamp: "03:51:12",
    date: "2026-11-04",
    durationSeconds: 7.71,
    unlockCondition: "game-started",
  },
  {
    id: "REC-002",
    title: "RACK C DISPATCH",
    source: "SECURITY DESK // HANDSET BUFFER",
    src: "/audio/recordings/rec-002-dispatch-handset.mp3",
    timestamp: "03:14:32",
    date: "2026-11-04",
    durationSeconds: 10.4,
    unlockCondition: "cam01-visited",
  },
  {
    id: "REC-003",
    title: "THE REFLECTION STAYED",
    source: "MAINTENANCE OFFICE // VOICE NOTE",
    src: "/audio/recordings/rec-003-technician-note.mp3",
    timestamp: "03:15:06",
    date: "2026-11-04",
    durationSeconds: 10.48,
    unlockCondition: "cam02-reflection",
  },
  {
    id: "REC-004",
    title: "TWO BREATHS",
    source: "UNASSIGNED BUFFER // POST-CONTACT",
    src: "/audio/recordings/rec-004-unassigned-buffer.mp3",
    timestamp: "03:22:52",
    date: "2026-11-04",
    durationSeconds: 7.31,
    unlockCondition: "cam03-contact",
  },
  {
    id: "ORIGINAL-AUD-001",
    title: "MIDNIGHT HOUR BROADCAST",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/audio/recordings/original/midnight-hour-broadcast.mp3",
    timestamp: "TIME UNKNOWN",
    date: "DATE UNKNOWN",
    durationSeconds: 8.646531,
    unlockCondition: "game-started",
  },
  {
    id: "ORIGINAL-AUD-002",
    title: "BINARY / AUMENTE...",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/audio/recordings/original/binary-aumente.mp3",
    timestamp: "TIME UNKNOWN",
    date: "DATE UNKNOWN",
    durationSeconds: 41.482449,
    unlockCondition: "game-started",
  },
  {
    id: "ORIGINAL-AUD-003",
    title: "A RECORDING PULLED FROM THE DARK WEB",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/audio/recordings/original/dark-web-recording.mp3",
    timestamp: "TIME UNKNOWN",
    date: "DATE UNKNOWN",
    durationSeconds: 28.081633,
    unlockCondition: "game-started",
  },
  {
    id: "ORIGINAL-AUD-004",
    title: "ANOTHER VICTIM",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/audio/recordings/original/another-victim.mp3",
    timestamp: "TIME UNKNOWN",
    date: "DATE UNKNOWN",
    durationSeconds: 12.199184,
    unlockCondition: "game-started",
  },
  {
    id: "ORIGINAL-AUD-005",
    title: "SCARY VOICES ON THE PHONE",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/audio/recordings/original/scary-voices-phone.mp3",
    timestamp: "TIME UNKNOWN",
    date: "DATE UNKNOWN",
    durationSeconds: 10.553469,
    unlockCondition: "game-started",
  },
]);
export const VIDEO_RECORDINGS = Object.freeze([
  {
    id: "ORIGINAL-VID-004",
    title: "VIDEOPLAYBACK (4)",
    fileName: "videoplayback (4).mp4",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/video/recordings/videoplayback-4.mp4",
    durationSeconds: 63.042177,
  },
  {
    id: "ORIGINAL-VID-003",
    title: "VIDEOPLAYBACK (3)",
    fileName: "videoplayback (3).mp4",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/video/recordings/videoplayback-3.mp4",
    durationSeconds: 15.487710,
  },
  {
    id: "ORIGINAL-VID-002",
    title: "VIDEOPLAYBACK (2)",
    fileName: "videoplayback (2).mp4",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/video/recordings/videoplayback-2.mp4",
    durationSeconds: 28.444444,
  },
  {
    id: "ORIGINAL-VID-001",
    title: "VIDEOPLAYBACK (1)",
    fileName: "videoplayback (1).mp4",
    source: "USER-SUPPLIED ORIGINAL // SOURCE DATE UNKNOWN",
    src: "/video/recordings/videoplayback-1.mp4",
    durationSeconds: 29.582222,
  },
]);
const FILE_VIEWER_APPLICATIONS = Object.freeze({
  PDF: "PERSONNEL RECORDS",
  LOG: "EVENT LOG VIEWER",
  TXT: "NOTEPAD // READ-ONLY",
  IMAGE: "FRAME VIEWER",
  HTML: "ARCHIVE EDITOR",
});

const cameraIdSet = new Set(CONSOLE_CAMERA_IDS);
const audioRecordingIdSet = new Set(AUDIO_RECORDINGS.map(({ id }) => id));
const transmissionIdSet = new Set([
  "node-buffer",
  "corridor-echo",
  "rack-return",
  "carrier-lock",
  "unassigned-feed",
  "contact-reply",
]);
const anomalyIdPattern = /^CAM(?:01|02|03):[A-Za-z0-9_-]{1,64}$/;
const timestampPattern = /^\d{2}:\d{2}:\d{2}$/;

export function createConsoleState() {
  return {
    anomalies: [],
    signalFindings: [],
    readTransmissions: [],
    playedAudioRecordings: [],
    signalTuning: { cameraId: "01", frequency: 480, gain: 62 },
  };
}

export function normalizeConsoleState(value) {
  const state = value && typeof value === "object" ? value : {};
  const seen = new Set();
  const anomalies = (Array.isArray(state.anomalies) ? state.anomalies : [])
    .filter((record) => record && anomalyIdPattern.test(record.id ?? "") && cameraIdSet.has(record.cameraId))
    .slice(-80)
    .map((record, index) => {
      if (seen.has(record.id)) return null;
      seen.add(record.id);
      return {
        id: record.id,
        number: Number.isInteger(record.number) && record.number > 0 ? record.number : index + 1,
        cameraId: record.cameraId,
        date: /^\d{4}-\d{2}-\d{2}$/.test(record.date ?? "") ? record.date : "2026-11-04",
        timestamp: timestampPattern.test(record.timestamp ?? "") ? record.timestamp : "03:17:00",
        label: String(record.label ?? "SIGNAL EVENT").slice(0, 180),
        source: record.source === "signal" ? "signal" : "camera",
      };
    })
    .filter(Boolean);
  const signalFindings = [...new Set(
    (Array.isArray(state.signalFindings) ? state.signalFindings : []).filter((id) => cameraIdSet.has(id)),
  )];
  const readTransmissions = [...new Set(
    (Array.isArray(state.readTransmissions) ? state.readTransmissions : [])
      .filter((id) => transmissionIdSet.has(id)),
  )];
  const playedAudioRecordings = [...new Set(
    (Array.isArray(state.playedAudioRecordings) ? state.playedAudioRecordings : [])
      .filter((id) => audioRecordingIdSet.has(id)),
  )];
  const tuning = state.signalTuning && typeof state.signalTuning === "object" ? state.signalTuning : {};
  const signalTuning = {
    cameraId: cameraIdSet.has(tuning.cameraId) ? tuning.cameraId : "01",
    frequency: Number.isFinite(Number(tuning.frequency)) ? Math.max(0, Math.min(1000, Math.round(Number(tuning.frequency)))) : 480,
    gain: Number.isFinite(Number(tuning.gain)) ? Math.max(0, Math.min(100, Math.round(Number(tuning.gain)))) : 62,
  };
  return { anomalies, signalFindings, readTransmissions, playedAudioRecordings, signalTuning };
}

export function loadConsoleState(storage = globalThis.localStorage) {
  if (!storage) return { state: createConsoleState(), available: false };
  try {
    const raw = storage.getItem(CONSOLE_STORAGE_KEY);
    if (!raw) return { state: createConsoleState(), available: true };
    const parsed = JSON.parse(raw);
    return { state: normalizeConsoleState(parsed), available: true };
  } catch {
    return { state: createConsoleState(), available: false };
  }
}

export function saveConsoleState(state, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    storage.setItem(CONSOLE_STORAGE_KEY, JSON.stringify(normalizeConsoleState(state)));
    return true;
  } catch {
    return false;
  }
}

export function recordConsoleAnomaly(previousState, event) {
  const state = normalizeConsoleState(previousState);
  if (!event || !anomalyIdPattern.test(event.id ?? "") || !cameraIdSet.has(event.cameraId)) return state;
  if (state.anomalies.some((record) => record.id === event.id)) return state;
  const number = state.anomalies.reduce((max, record) => Math.max(max, record.number), 0) + 1;
  state.anomalies.push({
    id: event.id,
    number,
    cameraId: event.cameraId,
    date: /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? "") ? event.date : "2026-11-04",
    timestamp: timestampPattern.test(event.timestamp ?? "") ? event.timestamp : "03:17:00",
    label: String(event.label ?? "SIGNAL EVENT").slice(0, 180),
    source: event.source === "signal" ? "signal" : "camera",
  });
  return normalizeConsoleState(state);
}

export function recordSignalFinding(previousState, cameraId) {
  const state = normalizeConsoleState(previousState);
  if (cameraIdSet.has(cameraId) && !state.signalFindings.includes(cameraId)) {
    state.signalFindings.push(cameraId);
  }
  return state;
}

export function recordTransmissionRead(previousState, transmissionId) {
  const state = normalizeConsoleState(previousState);
  if (transmissionIdSet.has(transmissionId) && !state.readTransmissions.includes(transmissionId)) {
    state.readTransmissions.push(transmissionId);
  }
  return state;
}

export function recordAudioRecordingPlayed(previousState, recordingId) {
  const state = normalizeConsoleState(previousState);
  if (audioRecordingIdSet.has(recordingId) && !state.playedAudioRecordings.includes(recordingId)) {
    state.playedAudioRecordings.push(recordingId);
  }
  return normalizeConsoleState(state);
}

export function isAudioRecordingUnlocked(recording, storyState) {
  if (!recording || !storyState) return false;
  switch (recording.unlockCondition) {
    case "game-started":
      return Boolean(storyState.gameStarted);
    case "cam01-visited":
      return Array.isArray(storyState.cameraViews) && storyState.cameraViews.includes("01");
    case "cam02-reflection":
      return Array.isArray(storyState.cameraEvidence) && storyState.cameraEvidence.includes("CAM02_FALSE_REFLECTION");
    case "cam03-contact":
      return Array.isArray(storyState.cameraEvidence) && storyState.cameraEvidence.includes("CAM03_ENTITY_CONTACT");
    default:
      return false;
  }
}

export function getAvailableAudioRecordings(storyState, consoleState) {
  const state = normalizeConsoleState(consoleState);
  return AUDIO_RECORDINGS.map((recording) => ({
    ...recording,
    unlocked: isAudioRecordingUnlocked(recording, storyState),
    listened: state.playedAudioRecordings.includes(recording.id),
  }));
}

export function updateSignalTuning(previousState, values) {
  const state = normalizeConsoleState(previousState);
  const requested = values && typeof values === "object" ? values : {};
  state.signalTuning = {
    cameraId: cameraIdSet.has(requested.cameraId) ? requested.cameraId : state.signalTuning.cameraId,
    frequency: Number.isFinite(Number(requested.frequency))
      ? Math.max(0, Math.min(1000, Math.round(Number(requested.frequency))))
      : state.signalTuning.frequency,
    gain: Number.isFinite(Number(requested.gain))
      ? Math.max(0, Math.min(100, Math.round(Number(requested.gain))))
      : state.signalTuning.gain,
  };
  return normalizeConsoleState(state);
}

export function isSignalCarrierLocked(cameraId, frequency, gain) {
  const channel = SIGNAL_CHANNELS[cameraId];
  return Boolean(channel)
    && Number.isFinite(Number(frequency))
    && Number.isFinite(Number(gain))
    && Math.abs(Number(frequency) - channel.target) <= 3
    && Number(gain) >= 72;
}

export function getSignalNoise(cameraId, frequency, gain, unlocked = false) {
  if (unlocked) return 0;
  const channel = SIGNAL_CHANNELS[cameraId];
  if (!channel) return 100;
  const frequencyError = Math.min(100, Math.abs(Number(frequency) - channel.target) / 4);
  const gainError = Math.max(0, 72 - Number(gain)) * 0.7;
  return Math.max(6, Math.min(100, Math.round(frequencyError + gainError)));
}

export function getFileManagerEntries(documents, currentFolder = [], query = "") {
  const folders = Array.isArray(currentFolder) ? currentFolder : [];
  const normalizedQuery = String(query).trim().toLowerCase();
  if (normalizedQuery) {
    return documents
      .filter((doc) => `${doc.fileName} ${doc.title} ${doc.folder}`.toLowerCase().includes(normalizedQuery))
      .map((doc) => ({ kind: "file", document: doc, path: doc.folder.split("/").map((part) => part.trim()) }))
      .sort((a, b) => a.document.fileName.localeCompare(b.document.fileName));
  }

  const directories = new Set();
  const files = [];
  documents.forEach((doc) => {
    const path = doc.folder.split("/").map((part) => part.trim()).filter(Boolean);
    if (path.length < folders.length || !folders.every((segment, index) => path[index] === segment)) return;
    if (path.length > folders.length) {
      directories.add(path[folders.length]);
      return;
    }
    files.push({ kind: "file", document: doc, path });
  });
  return [
    ...[...directories].sort((a, b) => a.localeCompare(b)).map((name) => ({ kind: "folder", name })),
    ...files.sort((a, b) => a.document.fileName.localeCompare(b.document.fileName)),
  ];
}

export function getFileViewerApplication(format) {
  return FILE_VIEWER_APPLICATIONS[format] ?? "FILE VIEWER";
}

export function formatLogRows(content) {
  return String(content ?? "").split(/\r?\n/).map((line, index) => ({
    lineNumber: String(index + 1).padStart(3, "0"),
    content: line || " ",
  }));
}

export function getTransmissionMessages(storyState, consoleState) {
  const state = normalizeConsoleState(consoleState);
  const available = [];
  const add = (id, title, body, timestamp, condition) => {
    if (condition) available.push({ id, title, body, timestamp, read: state.readTransmissions.includes(id) });
  };
  add("node-buffer", "NODE_57 // BUFFER 01",
    ["Kanal açık. Yalnızca ikinci bakışta değişen şeyleri kaydet.", "Channel open. Log only what changes when you look again."],
    "03:17:08", storyState.gameStarted);
  add("corridor-echo", "NISA // SERVICE CHANNEL",
    ["Koridordaki gölge, ışık kesilmeden önce hareket etti.", "The corridor shadow moved before the light failed."],
    "03:51:12", storyState.cameraViews.includes("01"));
  add("rack-return", "NODE_57 // RETURN PACKET",
    ["Yansıma, rafın yer değiştirmesinden önce geri döndü.", "The reflection returned before the rack moved."],
    "03:14:32", storyState.cameraViews.includes("01") && storyState.cameraViews.includes("02"));
  add("carrier-lock", "UNASSIGNED // CARRIER 057",
    ["Frekans kilitlendi. Bu yanıt sunucu kayıtlarından gelmiyor.", "Carrier locked. This reply did not come from the server logs."],
    "03:20:57", state.signalFindings.length > 0);
  add("unassigned-feed", "NISA // BUFFER 03",
    storyState.camera03ScarePlayed
      ? ["Görüntüyü gördün. Buna kamera deme.", "You saw the frame. Stop calling it a camera."]
      : ["Bu kayıt başlamadan önce kanalı kapatma.", "Do not close the channel before this recording starts."],
    "03:22:45", storyState.cameraViews.includes("03"));
  add("contact-reply", "UNKNOWN SOURCE // CONTACT REPLY",
    ["Temas kaydedildi. Olaydan sonra arşiv yanıt verdi.", "Contact archived. The archive replied after the event."],
    "03:22:52", storyState.cameraEvidence.includes("CAM03_ENTITY_CONTACT"));
  return available;
}

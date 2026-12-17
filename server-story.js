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
      "The corridor is empty. A shadow crosses against the emergency light.",
      "FRAME 0012: the shadow stops beneath the camera and looks up.",
      "FRAME 0013: signal lost. A voice whispers, 'you came back.'",
    ],
  },
  "02": {
    title: "CAM_02 // SERVER RACKS // 03:17:41",
    lines: [
      "STATIC ████ RACK ROW C ████ FRAME 0001",
      "A tall shape stands behind the powered-down monitors.",
      "FRAME 0009: every CRT shows the same face, one second out of sync.",
      "FRAME 0010: the shape is closer. No intervening frames exist.",
    ],
  },
  "03": {
    title: "CAM_03 // UNASSIGNED SOURCE // LIVE BUFFER",
    lines: [
      "NO CAMERA REGISTERED // PLAYBACK SOURCE: UNKNOWN_NODE_57",
      "A woman sits inside a monitor. She holds up a handwritten word: TRUST.",
      "A second face appears over hers and mouths: DO NOT TRUST THE FIRST.",
      "The feed records the viewer-shaped reflection, then cuts to black.",
    ],
  },
};

export const STORY_STORAGE_KEY = "dead-node-story-v1";
const FILE_IDS = new Set(SECRET_FILES.map(({ id }) => id));
const CAMERA_IDS = new Set(Object.keys(CAMERA_FEEDS));
const CLUE_IDS = new Set([...FILE_IDS, ...[...CAMERA_IDS].map((id) => `CAM_${id}`), "TRACE_ROUTE"]);
const ENDINGS = new Set(["RESCUE NISA", "SHUT DOWN NODE", "PUBLISH EVIDENCE"]);

export function createStoryState() {
  return {
    discoveredFiles: [],
    cameraViews: [],
    storyClues: [],
    choices: { nisa: null, evidence: null, signal: null },
    traceVisited: false,
    ending: null,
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
  return {
    discoveredFiles,
    cameraViews,
    storyClues: safeUniqueList(
      [...(Array.isArray(state.storyClues) ? state.storyClues : []), ...discoveredFiles, ...cameraViews.map((id) => `CAM_${id}`)],
      CLUE_IDS,
    ),
    choices: {
      nisa: ["trust", "report"].includes(legacyChoices.nisa) ? legacyChoices.nisa : null,
      evidence: ["preserve", "purge"].includes(legacyChoices.evidence) ? legacyChoices.evidence : null,
      signal: ["follow", "sever"].includes(legacyChoices.signal) ? legacyChoices.signal : null,
    },
    traceVisited: Boolean(state.traceVisited || legacyChoices.signal),
    ending: ENDINGS.has(ending) ? ending : null,
  };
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

function line(text, type = "dim") {
  return { text, type };
}

function addClue(state, clue) {
  if (!state.storyClues.includes(clue)) state.storyClues.push(clue);
}

function getFileLockReason(fileId, state) {
  if (state.discoveredFiles.includes(fileId)) return null;
  if (fileId === "NISA.MEMO" && !state.discoveredFiles.includes("BOOT.LOG")) return "READ BOOT.LOG FIRST";
  if (fileId === "CAM_INDEX" && !state.discoveredFiles.includes("NISA.MEMO")) return "READ NISA.MEMO FIRST";
  if (fileId === "INCIDENT_57") {
    if (!state.discoveredFiles.includes("CAM_INDEX")) return "READ CAM_INDEX FIRST";
    if (!["01", "02"].every((id) => state.cameraViews.includes(id))) return "VIEW CAMERA 01 AND CAMERA 02";
  }
  if (fileId === "MIRROR_MAP") {
    if (!state.discoveredFiles.includes("INCIDENT_57")) return "READ INCIDENT_57 FIRST";
    if (!state.choices.signal) return "RUN TRACE, THEN FOLLOW OR SEVER THE SIGNAL";
  }
  if (fileId === "LAST_PACKET") {
    if (!state.discoveredFiles.includes("MIRROR_MAP")) return "READ MIRROR_MAP FIRST";
    if (!state.cameraViews.includes("03")) return "VIEW CAMERA 03";
    if (!state.choices.evidence) return "PRESERVE OR PURGE CAMERA 03 FOOTAGE";
  }
  return null;
}

function endingReadiness(state) {
  const missing = [];
  for (const id of ["INCIDENT_57", "MIRROR_MAP", "LAST_PACKET"]) {
    if (!state.discoveredFiles.includes(id)) missing.push(`READ ${id}`);
  }
  if (!state.cameraViews.length) missing.push("VIEW AT LEAST ONE CAMERA");
  if (!state.choices.signal) missing.push("RUN TRACE, THEN CHOOSE FOLLOW SIGNAL OR SEVER LINK");
  return { ready: missing.length === 0, missing };
}

function getEndingActions(state) {
  if (!endingReadiness(state).ready) return [];
  const actions = [];
  if (state.choices.signal === "sever") {
    actions.push({ label: "SHUT DOWN NODE", command: "CHOOSE SHUT DOWN NODE" });
  }
  if (state.choices.nisa === "trust" && state.choices.evidence === "preserve") {
    actions.push({ label: "RESCUE NISA", command: "CHOOSE RESCUE NISA" });
  }
  if (state.choices.evidence === "preserve" && state.discoveredFiles.length >= 4) {
    actions.push({ label: "PUBLISH EVIDENCE", command: "CHOOSE PUBLISH EVIDENCE" });
  }
  return actions;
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
  if (ending === "RESCUE NISA" && (state.choices.nisa !== "trust" || state.choices.evidence !== "preserve")) {
    return "RESCUE NISA LOCKED // READ NISA.MEMO AND CHOOSE TRUST NISA; VIEW CAMERA 03 AND PRESERVE ITS FOOTAGE.";
  }
  if (ending === "SHUT DOWN NODE" && state.choices.signal !== "sever") {
    return "SHUT DOWN NODE LOCKED // RUN TRACE AGAIN AND CHOOSE SEVER LINK.";
  }
  if (ending === "PUBLISH EVIDENCE" && (state.choices.evidence !== "preserve" || state.discoveredFiles.length < 4)) {
    return "PUBLISH EVIDENCE LOCKED // PRESERVE CAMERA 03 FOOTAGE AND READ AT LEAST FOUR FILES.";
  }
  return null;
}

export function processServerCommand(previousState, rawCommand) {
  const state = normalizeStoryState(previousState);
  const command = String(rawCommand ?? "").trim().replace(/\s+/g, " ");
  const upper = command.toUpperCase();
  const result = { state, lines: [], actions: [], camera: null, exit: false };

  if (!command) {
    result.lines.push(line("! EMPTY COMMAND // TYPE HELP TO LIST AVAILABLE COMMANDS.", "red"));
    return result;
  }

  if (state.ending && !["HELP", "EXIT"].includes(upper)) {
    result.lines.push(line("! SESSION TERMINATED // TYPE HELP OR EXIT. NEW GAME STARTS A SEPARATE STORY.", "red"));
    return result;
  }

  if (upper === "HELP") {
    result.lines.push(line("AVAILABLE: HELP · FILES · READ <FILE> · STATUS · CAMERA [01|02|03] · TRACE · CHOOSE <ACTION> · EXIT", "white"));
    result.lines.push(line("Choices are saved locally. Use NEW GAME only when you want to erase this story.", "dim"));
    result.lines.push(line("All files and camera feeds are fictional simulations contained in this page.", "dim"));
    if (state.ending) result.lines.push(line(`ENDING RECORDED: ${state.ending}. EXIT RETURNS TO THE ARCHIVE.`, "red"));
    return result;
  }

  if (upper === "FILES") {
    result.lines.push(line("CLASSIFIED ARCHIVE // READABLE RECORDS AND UNLOCK CONDITIONS:", "white"));
    for (const file of SECRET_FILES) {
      const opened = state.discoveredFiles.includes(file.id);
      const lockReason = getFileLockReason(file.id, state);
      const status = opened ? "[OPEN]" : lockReason ? `[SEALED: ${lockReason}]` : "[AVAILABLE]";
      result.lines.push(line(`${status} ${file.id} — ${file.title.split("//")[1].trim()}`, opened ? "ok" : lockReason ? "dim" : "white"));
    }
    result.lines.push(line("OPEN A RECORD WITH: READ <FILE_ID> // SEALED RECORDS SHOW THEIR REQUIREMENTS.", "dim"));
    return result;
  }

  if (upper.startsWith("READ ")) {
    const fileId = upper.slice(5).trim();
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
    addClue(state, file.id);
    result.lines.push(line(file.title, "white"));
    file.lines.forEach((text) => result.lines.push(line(text, "dim")));
    result.lines.push(line(`ARCHIVE CLUES: ${state.storyClues.length}/10 // RECORDS OPENED: ${state.discoveredFiles.length}/6`, "ok"));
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
    const integrity = Math.max(20, 100 - state.discoveredFiles.length * 10 - state.cameraViews.length * 3 - (state.traceVisited ? 4 : 0));
    const readiness = endingReadiness(state);
    result.lines.push(line("NODE_57 // STATUS: CORRUPTED BUT RESPONSIVE", "red"));
    result.lines.push(line(`ARCHIVE INTEGRITY: ${integrity}% // RECORDS OPENED: ${state.discoveredFiles.length}/6`, "white"));
    result.lines.push(line(`CCTV RECORDINGS VIEWED: ${state.cameraViews.length}/3 (${state.cameraViews.map((id) => `CAM_${id}`).join(", ") || "NONE"})`, "dim"));
    result.lines.push(line(`STORY CLUES DISCOVERED: ${state.storyClues.length}/10 // TRACE: ${state.choices.signal?.toUpperCase() ?? "UNRESOLVED"}`, "dim"));
    result.lines.push(line(`NISA: ${state.choices.nisa?.toUpperCase() ?? "UNDECIDED"} // CAMERA 03 FOOTAGE: ${state.choices.evidence?.toUpperCase() ?? "UNDECIDED"}`, "dim"));
    result.lines.push(line(`ENDING: ${state.ending ?? "NONE"} // FINAL REQUIREMENTS: ${readiness.ready ? "MET" : readiness.missing.join(" · ")}`, readiness.ready ? "ok" : "red"));
    result.lines.push(line(
      `RESCUE NISA: ${state.choices.nisa === "trust" && state.choices.evidence === "preserve" ? "READY" : "TRUST NISA + PRESERVE CAM_03"} // SHUT DOWN NODE: ${state.choices.signal === "sever" ? "READY" : "SEVER LINK"} // PUBLISH EVIDENCE: ${state.choices.evidence === "preserve" && state.discoveredFiles.length >= 4 ? "READY" : "PRESERVE CAM_03 + OPEN 4 FILES"}`,
      "dim",
    ));
    result.lines.push(line("03:17:08 — POWER LOSS RECORDED; CURRENT DRAW CONTINUES.", "dim"));
    result.lines.push(line("03:17:09 — UNKNOWN_NODE_57: 'I CAN SEE THE OTHER SCREEN.'", "red"));
    result.lines.push(line("03:17:10 — OPERATOR COUNT: 1 // REFLECTION COUNT: 2", "red"));
    attachEndingActions(result);
    return result;
  }

  if (upper === "CAMERA") {
    result.lines.push(line(`SIMULATED CCTV ARCHIVE // VIEWED ${state.cameraViews.length}/3 // NO DEVICE CAMERA ACCESS`, "white"));
    result.lines.push(line("CAMERA 01: service corridor. CAMERA 02: server racks. CAMERA 03: unassigned source.", "dim"));
    result.actions = ["01", "02", "03"].map((feed) => ({
      label: `OPEN CAMERA ${feed}${state.cameraViews.includes(feed) ? " // VIEWED" : ""}`,
      command: `CAMERA ${feed}`,
    }));
    return result;
  }

  const cameraMatch = upper.match(/^CAMERA\s+(01|02|03)$/);
  if (cameraMatch) {
    const feedId = cameraMatch[1];
    const feed = CAMERA_FEEDS[feedId];
    const firstView = !state.cameraViews.includes(feedId);
    if (firstView) state.cameraViews.push(feedId);
    addClue(state, `CAM_${feedId}`);
    result.camera = { id: feedId, title: feed.title, lines: feed.lines };
    result.lines.push(line(`PLAYBACK OPENED: ${feed.title}${firstView ? "" : " // PREVIOUSLY VIEWED; NO DUPLICATE PROGRESS"}`, "white"));
    result.lines.push(line("This is a fictional recording generated by the website; no real camera is used.", "dim"));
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
    state.traceVisited = true;
    addClue(state, "TRACE_ROUTE");
    const route = state.choices.signal === "follow"
      ? "UNKNOWN_NODE_57 → MIRROR SEGMENT 7 → NISA / SESSION 57 → FOLLOWED SIGNAL"
      : state.choices.signal === "sever"
        ? "UNKNOWN_NODE_57 → MIRROR SEGMENT 7 → LINK SEVERED // ARCHIVE CONTAINMENT"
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
      state.choices.nisa = choice === "TRUST NISA" ? "trust" : "report";
      result.lines.push(line(
        choice === "TRUST NISA"
          ? "CHOICE SAVED: YOU TRUST NISA. NODE_57 REPLIES, 'THEN DON'T LOOK AWAY.'"
          : "CHOICE SAVED: YOU REPORT NISA. THE ARCHIVE ACKNOWLEDGES YOU AS AN OPERATOR.",
        choice === "TRUST NISA" ? "ok" : "red",
      ));
      attachEndingActions(result);
      return result;
    }
    if (choice === "PRESERVE FOOTAGE" || choice === "PURGE FOOTAGE") {
      if (!state.cameraViews.includes("03")) {
        result.lines.push(line("! DECISION UNAVAILABLE // OPEN CAMERA 03 FIRST.", "red"));
        return result;
      }
      state.choices.evidence = choice === "PRESERVE FOOTAGE" ? "preserve" : "purge";
      result.lines.push(line(
        choice === "PRESERVE FOOTAGE"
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
      state.choices.signal = choice === "FOLLOW SIGNAL" ? "follow" : "sever";
      result.lines.push(line(
        choice === "FOLLOW SIGNAL"
          ? "CHOICE SAVED: YOU FOLLOW THE LOOP. A SECOND CURSOR APPEARS."
          : "CHOICE SAVED: THE LINK IS SEVERED. UNKNOWN_NODE_57 KEEPS TALKING.",
        choice === "FOLLOW SIGNAL" ? "red" : "ok",
      ));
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
        "RESCUE NISA": state.choices.signal === "follow"
          ? "ENDING 01 // THE OTHER SIDE: Nisa takes your hand through the mirror route. The signal follows both of you."
          : "ENDING 01 // THE LAST OPERATOR: You pull Nisa from the buffer. The archive seals behind you, still whispering.",
        "SHUT DOWN NODE": "ENDING 02 // SEALED ROOM: You sever the relay. NODE_57 goes silent; one final knock answers from your side.",
        "PUBLISH EVIDENCE": "ENDING 03 // PUBLIC SIGNAL: The evidence reaches every mirror. Across the network, dormant screens wake at 03:17.",
      };
      state.ending = ending;
      result.lines.push(line(endings[ending], "red"));
      result.lines.push(line("ENDING SAVED LOCALLY // TYPE EXIT TO RETURN OR HELP TO REVIEW THE SESSION.", "dim"));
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

  result.lines.push(line("! COMMAND NOT RECOGNIZED // TYPE HELP.", "red"));
  return result;
}

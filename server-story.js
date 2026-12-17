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

export function createStoryState() {
  return {
    discoveredFiles: [],
    cameraViews: [],
    choices: { nisa: null, evidence: null, signal: null },
    ending: null,
  };
}

function line(text, type = "dim") {
  return { text, type };
}

function getEndingActions(state) {
  const actions = [{ label: "CONTAIN THE NODE", command: "CHOOSE CONTAIN" }];
  if (state.choices.nisa === "trust" && state.choices.evidence === "preserve") {
    actions.unshift({ label: "RESCUE NISA", command: "CHOOSE RESCUE" });
  }
  if (state.choices.evidence === "preserve" && state.discoveredFiles.length >= 4) {
    actions.push({ label: "BROADCAST THE EVIDENCE", command: "CHOOSE BROADCAST" });
  }
  return actions;
}

export function processServerCommand(previousState, rawCommand) {
  const state = {
    ...previousState,
    discoveredFiles: [...previousState.discoveredFiles],
    cameraViews: [...previousState.cameraViews],
    choices: { ...previousState.choices },
  };
  const command = String(rawCommand ?? "").trim().replace(/\s+/g, " ");
  const upper = command.toUpperCase();
  const result = { state, lines: [], actions: [], camera: null, exit: false };

  if (!command) {
    result.lines.push(line("! EMPTY COMMAND // TYPE HELP TO LIST AVAILABLE COMMANDS.", "red"));
    return result;
  }

  if (state.ending && !["HELP", "EXIT"].includes(upper)) {
    result.lines.push(line("! SESSION TERMINATED // TYPE HELP OR EXIT.", "red"));
    return result;
  }

  if (upper === "HELP") {
    result.lines.push(line("AVAILABLE: HELP · FILES · READ <FILE> · STATUS · CAMERA [01|02|03] · TRACE · CHOOSE <ACTION> · EXIT", "white"));
    result.lines.push(line("All records and feeds are fictional simulations contained in this page.", "dim"));
    if (state.ending) result.lines.push(line(`ENDING RECORDED: ${state.ending}. EXIT RETURNS TO THE ARCHIVE.`, "red"));
    return result;
  }

  if (upper === "FILES") {
    result.lines.push(line("CLASSIFIED ARCHIVE // SIX SEALED RECORDS DETECTED:", "white"));
    for (const file of SECRET_FILES) {
      const discovered = state.discoveredFiles.includes(file.id);
      result.lines.push(line(`${discovered ? "[READ]" : "[SEALED]"} ${file.id} — ${file.title.split("//")[1].trim()}`, discovered ? "ok" : "dim"));
    }
    result.lines.push(line("OPEN A RECORD WITH: READ <FILE_ID>", "dim"));
    return result;
  }

  if (upper.startsWith("READ ")) {
    const fileId = upper.slice(5).trim();
    const file = FILES_BY_ID.get(fileId);
    if (!file) {
      result.lines.push(line("! FILE NOT FOUND // TYPE FILES TO LIST THE SIX ARCHIVED RECORDS.", "red"));
      return result;
    }
    if (!state.discoveredFiles.includes(file.id)) state.discoveredFiles.push(file.id);
    result.lines.push(line(file.title, "white"));
    file.lines.forEach((text) => result.lines.push(line(text, "dim")));
    result.lines.push(line(`ARCHIVE CLUES: ${state.discoveredFiles.length}/${SECRET_FILES.length}`, "ok"));
    if (file.id === "NISA.MEMO") {
      result.lines.push(line("DECISION REQUIRED: TRUST NISA'S MESSAGE OR REPORT IT TO THE ARCHIVE.", "red"));
      result.actions = [
        { label: "TRUST NISA", command: "CHOOSE TRUST NISA" },
        { label: "REPORT NISA", command: "CHOOSE REPORT NISA" },
      ];
    }
    return result;
  }

  if (upper === "STATUS") {
    result.lines.push(line("NODE_57 // STATUS: CORRUPTED BUT RESPONSIVE", "red"));
    result.lines.push(line(`ARCHIVE INTEGRITY: ${Math.max(9, 100 - state.discoveredFiles.length * 13)}% // ${state.discoveredFiles.length} RECORD(S) OPENED`, "white"));
    result.lines.push(line(`CCTV BUFFERS: ${state.cameraViews.length}/3 // TRACE: ${state.choices.signal ?? "UNRESOLVED"}`, "dim"));
    result.lines.push(line("03:17:08 — POWER LOSS RECORDED; CURRENT DRAW CONTINUES.", "dim"));
    result.lines.push(line("03:17:09 — UNKNOWN_NODE_57: 'I CAN SEE THE OTHER SCREEN.'", "red"));
    result.lines.push(line("03:17:10 — OPERATOR COUNT: 1 // REFLECTION COUNT: 2", "red"));
    return result;
  }

  if (upper === "CAMERA") {
    result.lines.push(line("SIMULATED CCTV ARCHIVE // NO DEVICE CAMERA ACCESS", "white"));
    result.lines.push(line("Three impossible recordings remain in the local story buffer.", "dim"));
    result.actions = ["01", "02", "03"].map((feed) => ({
      label: `OPEN CAMERA ${feed}`,
      command: `CAMERA ${feed}`,
    }));
    return result;
  }

  const cameraMatch = upper.match(/^CAMERA\s+(01|02|03)$/);
  if (cameraMatch) {
    const feedId = cameraMatch[1];
    const feed = CAMERA_FEEDS[feedId];
    if (!state.cameraViews.includes(feedId)) state.cameraViews.push(feedId);
    result.camera = { id: feedId, title: feed.title, lines: feed.lines };
    result.lines.push(line(`PLAYBACK OPENED: ${feed.title}`, "white"));
    result.lines.push(line("This is a fictional recording generated by the website; no real camera is used.", "dim"));
    if (feedId === "03") {
      result.lines.push(line("DECISION REQUIRED: PRESERVE THE RECORDING OR PURGE IT.", "red"));
      result.actions = [
        { label: "PRESERVE FOOTAGE", command: "CHOOSE PRESERVE FOOTAGE" },
        { label: "PURGE FOOTAGE", command: "CHOOSE PURGE FOOTAGE" },
      ];
    }
    return result;
  }

  if (upper === "TRACE") {
    result.lines.push(line("SIMULATED TRACE // FICTIONAL ROUTE WITHIN THE STORY", "white"));
    result.lines.push(line("UNKNOWN_NODE_57 → MIRROR SEGMENT 7 → NISA / SESSION 57", "dim"));
    result.lines.push(line("A second route loops back to the UNKNOWN SERVER terminal.", "red"));
    result.lines.push(line("DECISION REQUIRED: FOLLOW THE SIGNAL OR SEVER THE LINK.", "red"));
    result.actions = [
      { label: "FOLLOW SIGNAL", command: "CHOOSE FOLLOW SIGNAL" },
      { label: "SEVER LINK", command: "CHOOSE SEVER LINK" },
    ];
    return result;
  }

  if (upper.startsWith("CHOOSE ")) {
    const choice = upper.slice(7).trim().replaceAll("_", " ");
    if (choice === "TRUST NISA" || choice === "REPORT NISA") {
      state.choices.nisa = choice === "TRUST NISA" ? "trust" : "report";
      result.lines.push(line(
        choice === "TRUST NISA"
          ? "CHOICE STORED: YOU TRUST NISA. NODE_57 REPLIES, 'THEN DON'T LOOK AWAY.'"
          : "CHOICE STORED: YOU REPORT NISA. THE ARCHIVE ACKNOWLEDGES YOU AS AN OPERATOR.",
        choice === "TRUST NISA" ? "ok" : "red",
      ));
      return result;
    }
    if (choice === "PRESERVE FOOTAGE" || choice === "PURGE FOOTAGE") {
      state.choices.evidence = choice === "PRESERVE FOOTAGE" ? "preserve" : "purge";
      result.lines.push(line(
        choice === "PRESERVE FOOTAGE"
          ? "CHOICE STORED: THE FOOTAGE IS COPIED INTO THE FICTIONAL ARCHIVE."
          : "CHOICE STORED: THE RECORDING IS PURGED. SOMETHING CONTINUES PLAYING.",
        choice === "PRESERVE FOOTAGE" ? "ok" : "red",
      ));
      return result;
    }
    if (choice === "FOLLOW SIGNAL" || choice === "SEVER LINK") {
      state.choices.signal = choice === "FOLLOW SIGNAL" ? "follow" : "sever";
      result.lines.push(line(
        choice === "FOLLOW SIGNAL"
          ? "CHOICE STORED: YOU FOLLOW THE LOOP. A SECOND CURSOR APPEARS."
          : "CHOICE STORED: THE LINK IS SEVERED. UNKNOWN_NODE_57 KEEPS TALKING.",
        choice === "FOLLOW SIGNAL" ? "red" : "ok",
      ));
      const ready = state.discoveredFiles.length >= 3 && state.cameraViews.length > 0;
      if (ready) {
        result.lines.push(line("FINAL DECISION UNLOCKED // THE NODE IS WAITING.", "white"));
        result.actions = getEndingActions(state);
      } else {
        result.lines.push(line(`FINAL DECISION LOCKED // OPEN ${Math.max(0, 3 - state.discoveredFiles.length)} MORE FILE(S) AND REVIEW A CAMERA FEED.`, "dim"));
      }
      return result;
    }
    if (["RESCUE", "CONTAIN", "BROADCAST"].includes(choice)) {
      const ready = state.discoveredFiles.length >= 3 && state.cameraViews.length > 0 && state.choices.signal;
      if (!ready) {
        result.lines.push(line("! FINAL DECISION LOCKED // TRACE THE SIGNAL, REVIEW A CAMERA, AND READ THREE FILES.", "red"));
        return result;
      }
      if (choice === "RESCUE" && !(state.choices.nisa === "trust" && state.choices.evidence === "preserve")) {
        result.lines.push(line("! RESCUE ROUTE LOCKED // TRUST NISA AND PRESERVE CAMERA 03 FOOTAGE FIRST.", "red"));
        return result;
      }
      if (choice === "BROADCAST" && !(state.choices.evidence === "preserve" && state.discoveredFiles.length >= 4)) {
        result.lines.push(line("! BROADCAST ROUTE LOCKED // PRESERVE CAMERA 03 AND READ FOUR FILES FIRST.", "red"));
        return result;
      }
      const endings = {
        RESCUE: state.choices.signal === "follow"
          ? "ENDING 01 // THE OTHER SIDE: Nisa takes your hand through the mirror route. The signal follows both of you."
          : "ENDING 01 // THE LAST OPERATOR: You pull Nisa from the buffer. The archive seals behind you, still whispering.",
        CONTAIN: state.choices.signal === "sever"
          ? "ENDING 02 // SEALED ROOM: The link collapses. NODE_57 goes silent; one final knock answers from your side."
          : "ENDING 02 // TWO INSIDE: The relay closes around you and Nisa. The outside world receives an empty status page.",
        BROADCAST: "ENDING 03 // PUBLIC SIGNAL: The evidence reaches every mirror. Across the network, dormant screens wake at 03:17.",
      };
      state.ending = choice;
      result.lines.push(line(endings[choice], "red"));
      result.lines.push(line("END OF SESSION // TYPE EXIT TO RETURN TO THE ARCHIVE.", "dim"));
      return result;
    }
    result.lines.push(line("! UNKNOWN CHOICE // TYPE HELP FOR VALID STORY CHOICES.", "red"));
    return result;
  }

  if (upper === "EXIT") {
    result.lines.push(line("SESSION CLOSED // RETURNING TO THE ARCHIVE.", "dim"));
    result.exit = true;
    return result;
  }

  result.lines.push(line("! COMMAND NOT RECOGNIZED // TYPE HELP.", "red"));
  return result;
}

import "./style.css";
import {
  createStoryState,
  getCurrentChapter,
  getNextObjective,
  loadStoryState,
  processServerCommand,
  saveStoryState,
  STORY_CLUES,
} from "./server-story.js";
import {
  getSavedLanguage,
  localizeDom,
  saveLanguage,
  t,
  translateStoryText,
} from "./i18n.js";
import cameraOneScene from "./attached_assets/generated_images/dead-node-cctv-figure.jpg?url";
import cameraTwoScene from "./attached_assets/generated_images/dead-node-cursed-server-room.jpg?url";
import cameraThreeScene from "./attached_assets/generated_images/dead-node-merged-faces.jpg?url";

/* ============================================================
   DEAD NODE — homepage simulation
   Everything here is fictional. No real network activity.
   ============================================================ */

const $ = (sel) => document.querySelector(sel);
let currentLanguage = getSavedLanguage();
localizeDom(document, currentLanguage);

/* ---------------- Clock ---------------- */
const clockEl = $("#clock");
function tickClock() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}
tickClock();
setInterval(tickClock, 1000);

/* ---------------- Session id (random, fictional) ---------------- */
function randomHex(len) {
  const chars = "0123456789ABCDEF";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * 16)];
  return out;
}
$("#session-id").textContent = `SESSION ${randomHex(4)}-${randomHex(4)}-${randomHex(4)}`;
$("#first-seen").textContent = `2026-11-${String(1 + Math.floor(Math.random() * 30)).padStart(2, "0")} // [REDACTED]`;

/* ---------------- Ping + uptime readouts ---------------- */
const pingEl = $("#ping");
let ping = 137;
function updatePing() {
  ping = Math.max(96, Math.min(240, ping + Math.round((Math.random() - 0.5) * 22)));
  pingEl.textContent = String(ping);
}
updatePing();
setInterval(updatePing, 2600);

const uptimeEl = $("#uptime");
const bootTime = Date.now() - Math.floor(1_000 * 60 * 60 * (17 + Math.random() * 40));
function updateUptime() {
  const s = Math.floor((Date.now() - bootTime) / 1000) + Math.floor(Math.random() * 3);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  uptimeEl.textContent = t("home.uptimeFormat", currentLanguage, {
    d,
    h: String(h).padStart(2, "0"),
    m: String(m).padStart(2, "0"),
  });
}
updateUptime();
setInterval(updateUptime, 30_000);

/* ---------------- Intercept log ---------------- */
const logEl = $("#log");
const LOG_POOL = [
  { text: "packet capture resumed on relay 0x{HEX4}", cls: "" },
  { text: "UNKNOWN_NODE_57 → heartbeat received ({N} bytes)", cls: "" },
  { text: "handshake attempt from unlisted origin // dropped", cls: "log__line--red" },
  { text: "checksum mismatch in mirror segment 7", cls: "log__line--red" },
  { text: "recalibrating passive sniffer array…", cls: "log__line--dim" },
  { text: "traffic pattern anomaly: node 57 unresponsive to ARP", cls: "log__line--red" },
  { text: "archive mirror sync {N}% complete", cls: "" },
  { text: "rotating intercept keys… done", cls: "log__line--dim" },
  { text: "audio channel 3 carries no carrier signal", cls: "log__line--dim" },
  { text: "UNKNOWN_NODE_57 broadcast received — payload unreadable", cls: "log__line--red" },
  { text: "operator presence detected on monitoring channel", cls: "log__line--red" },
  { text: "cooling anomaly in rack C // within tolerance", cls: "" },
  { text: "signal strength fluctuation {N} dB logged", cls: "" },
];

function pushLog(text, cls = "") {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const line = document.createElement("p");
  line.className = `log__line ${cls}`.trim();
  line.dataset.sourceText = text;
  const time = document.createElement("span");
  time.className = "log__time";
  time.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  line.appendChild(time);
  line.appendChild(document.createTextNode(translateStoryText(text, currentLanguage)));
  logEl.appendChild(line);
  while (logEl.children.length > 40) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}

function pushRandomLog() {
  const entry = LOG_POOL[Math.floor(Math.random() * LOG_POOL.length)];
  const text = entry.text
    .replace("{HEX4}", randomHex(4))
    .replace("{HEX4}", randomHex(4))
    .replaceAll("{N}", String(20 + Math.floor(Math.random() * 900)));
  pushLog(text, entry.cls);
}
pushLog("monitoring channel open // passive mode", "log__line--dim");
pushRandomLog();
pushRandomLog();
setInterval(pushRandomLog, 4200);

/* ---------------- Network visualization (canvas) ---------------- */
const canvas = $("#net-canvas");
const ctx = canvas.getContext("2d");
let width = 0;
let height = 0;
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  if (width <= 0 || height <= 0) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

/* Nodes: center hub = UNKNOWN_NODE_57, satellites drift around it.
   All node data is fictional simulation only. */
const SATELLITE_COUNT = 14;
const NODE_NAMES = [
  "MOTHER-9", "OKO-4", "VESNA-2", "ICE-01", "LANTERN-7", "HUSK-3",
  "WIDOW-2", "CAIRN-5", "MOTH-8", "STATIC-6", "VESSEL-1", "RELAY-12",
  "EMBER-4", "ASH-9",
];
const NODE_STATUSES = [
  ["ONLINE", "node-panel__status--ok"],
  ["LISTENING", "node-panel__status--ok"],
  ["DORMANT", "node-panel__status--warn"],
  ["DEGRADED", "node-panel__status--warn"],
  ["UNREACHABLE", "node-panel__status--bad"],
];
const ACTIVITY_POOL = [
  "heartbeat {N}s ago",
  "last packet {N}m ago",
  "key rotation {N}m ago",
  "silence for {N}h",
  "carrier dropped {N}s ago",
  "sync ended {N}m ago",
];

const satellites = Array.from({ length: SATELLITE_COUNT }, (_, i) => {
  const angle = (i / SATELLITE_COUNT) * Math.PI * 2 + Math.random() * 0.6;
  const [status, statusCls] = NODE_STATUSES[Math.floor(Math.random() * NODE_STATUSES.length)];
  return {
    angle,
    baseR: 0.22 + Math.random() * 0.2, // fraction of min(width, height)
    speed: 0.00018 + Math.random() * 0.0004,
    r: 2 + Math.random() * 1.6,
    drift: Math.random() * Math.PI * 2,
    meta: {
      name: NODE_NAMES[i % NODE_NAMES.length],
      ip: `10.57.${i + 1}.${10 + Math.floor(Math.random() * 240)}`,
      status,
      statusCls,
      activity: ACTIVITY_POOL[Math.floor(Math.random() * ACTIVITY_POOL.length)]
        .replace("{N}", String(3 + Math.floor(Math.random() * 59)) ),
    },
  };
});

/* Packets travel hub <-> satellite; a few are "corrupted" (red) */
const packets = [];
function spawnPacket() {
  const sat = Math.floor(Math.random() * SATELLITE_COUNT);
  packets.push({
    sat,
    t: 0,
    speed: 0.006 + Math.random() * 0.008,
    dir: Math.random() < 0.5 ? 1 : -1,
    bad: Math.random() < 0.18,
  });
}

let hubPulse = 0;
let glitchUntil = 0;

/* latest on-screen positions for hit testing (updated every frame) */
let lastPositions = [];
let hubPos = null;
let hoverKey = null;   // "hub" | number | null
let selectedKey = null;

const HUB_HIT = 26;
const NODE_HIT = 24; /* generous radius for touch */

function drawNetwork(ts) {
  if (width <= 0 || height <= 0 || canvas.width <= 0 || canvas.height <= 0) {
    requestAnimationFrame(drawNetwork);
    return;
  }

  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const unit = Math.min(width, height);

  /* subtle background grid */
  ctx.strokeStyle = "rgba(255,255,255,0.03)";
  ctx.lineWidth = 1;
  const gridStep = 44;
  ctx.beginPath();
  for (let x = (cx % gridStep); x < width; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = (cy % gridStep); y < height; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  /* satellite positions */
  const positions = satellites.map((s) => {
    const r = s.baseR * unit + Math.sin(ts * 0.0004 + s.drift) * 8;
    return {
      x: cx + Math.cos(s.angle + ts * s.speed) * r,
      y: cy + Math.sin(s.angle + ts * s.speed) * r * 0.78,
    };
  });
  lastPositions = positions;
  hubPos = { x: cx, y: cy };

  /* links */
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const toHub = Math.hypot(p.x - cx, p.y - cy) / unit;
    const alpha = 0.05 + Math.max(0, 0.14 - toHub * 0.1);
    ctx.strokeStyle = `rgba(224,27,47,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    /* faint ring pass-through between neighbors */
    const next = positions[(i + 1) % positions.length];
    ctx.strokeStyle = "rgba(255,255,255,0.028)";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
  }

  /* satellites */
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const selected = selectedKey === i;
    const hovered = hoverKey === i;
    ctx.fillStyle = selected
      ? "rgba(255,46,67,0.95)"
      : hovered
        ? "rgba(232,230,227,0.9)"
        : "rgba(232,230,227,0.55)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, selected ? 3.4 : hovered ? 3 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    /* hover / selection ring (also the tap feedback on touch) */
    if (hovered || selected) {
      const ringR = 8 + (selected ? Math.sin(ts * 0.008) * 1.5 + 2 : 0);
      ctx.strokeStyle = selected
        ? "rgba(255,46,67,0.9)"
        : "rgba(255,46,67,0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,46,67,0.18)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, ringR + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }

  /* hub glow */
  hubPulse += 0.03;
  const pulse = 1 + Math.sin(hubPulse) * 0.18;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26 * pulse);
  glow.addColorStop(0, "rgba(224,27,47,0.55)");
  glow.addColorStop(0.5, "rgba(224,27,47,0.14)");
  glow.addColorStop(1, "rgba(224,27,47,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ff2e43";
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5 * pulse, 0, Math.PI * 2);
  ctx.fill();

  /* hub hover / selection ring */
  if (hoverKey === "hub" || selectedKey === "hub") {
    ctx.strokeStyle = "rgba(255,46,67,0.9)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 11 + Math.sin(ts * 0.008) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,46,67,0.18)";
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  /* hub label */
  ctx.font = "10px 'Share Tech Mono', monospace";
  ctx.fillStyle = "rgba(255,46,67,0.85)";
  ctx.textAlign = "center";
  ctx.fillText("UNKNOWN_NODE_57", cx, cy + 24);

  /* packets */
  if (Math.random() < 0.14 && packets.length < 26) spawnPacket();
  for (let i = packets.length - 1; i >= 0; i--) {
    const pk = packets[i];
    pk.t += pk.speed;
    if (pk.t >= 1) {
      packets.splice(i, 1);
      continue;
    }
    const p = positions[pk.sat];
    const x = pk.dir === 1 ? cx + (p.x - cx) * pk.t : p.x + (cx - p.x) * pk.t;
    const y = pk.dir === 1 ? cy + (p.y - cy) * pk.t : p.y + (cy - p.y) * pk.t;
    ctx.fillStyle = pk.bad ? "rgba(255,46,67,0.95)" : "rgba(120,220,255,0.8)";
    ctx.beginPath();
    ctx.arc(x, y, pk.bad ? 2 : 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /* occasional whole-canvas glitch slice */
  if (ts < glitchUntil) {
    const sliceY = Math.random() * height;
    const sliceH = 6 + Math.random() * 22;
    const offset = (Math.random() - 0.5) * 30;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, sliceY, width, sliceH);
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(255,46,67,0.05)";
    ctx.fillRect(0, sliceY, width, sliceH);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.drawImage(canvas, offset, 0, width * dpr, height * dpr, 0, 0, width, height);
    ctx.restore();
  } else if (Math.random() < 0.002) {
    glitchUntil = ts + 90 + Math.random() * 130;
  }

  requestAnimationFrame(drawNetwork);
}
requestAnimationFrame(drawNetwork);

/* ---------------- Node interaction (mouse + touch) ---------------- */
const HUB_META = {
  name: "UNKNOWN_NODE_57",
  ip: "0.57.∞.57",
  status: "IDENTITY UNKNOWN",
  statusCls: "node-panel__status--bad",
  activity: "answering queries before they are sent",
};
const HUB_HIDDEN_TX = [
  "…the operator before you never disconnected. he is still logged in. look at session 57 and count the chairs.",
  "we kept the port open because closing it meant admitting what came through it. keep it open. keep looking.",
  "you pinged us twice. we replied four times. work out which two of you we are.",
  "the archive is not empty. it is full of people who selected this node.",
];
const SAT_HIDDEN_TX = [
  "fragment recovered: '…not a backup. a rehearsal…'",
  "fragment recovered: '…they mapped the dark and the dark mapped back…'",
  "fragment recovered: '…packet 57 contains packet 57 contains…'",
  "fragment recovered: '…the checksum is a heartbeat…'",
];

const nodePanel = $("#node-panel");
const nodePanelTitle = $("#node-panel-title");
const nodePanelName = $("#node-panel-name");
const nodePanelIp = $("#node-panel-ip");
const nodePanelStatus = $("#node-panel-status");
const nodePanelActivity = $("#node-panel-activity");
const nodePanelWarning = $("#node-panel-warning");
const nodePanelHidden = $("#node-panel-hidden");
const nodePanelHiddenText = $("#node-panel-hidden-text");
const nodePanelClose = $("#node-panel-close");

function metaFor(key) {
  if (key === "hub") return HUB_META;
  if (typeof key === "number" && satellites[key]) return satellites[key].meta;
  return null;
}

function showNodePanel(key) {
  const meta = metaFor(key);
  if (!meta) return;
  selectedKey = key;
  nodePanelTitle.textContent = meta.name;
  nodePanelName.textContent = meta.name;
  nodePanelIp.textContent = meta.ip;
  setLocalizedText(nodePanelStatus, meta.status);
  nodePanelStatus.className = `node-panel__status ${meta.statusCls || ""}`.trim();
  setLocalizedText(nodePanelActivity, meta.activity);
  nodePanelWarning.hidden = key !== "hub";
  const isHub = key === "hub";
  nodePanelHidden.hidden = false;
  setLocalizedText(nodePanelHiddenText, (isHub ? HUB_HIDDEN_TX : SAT_HIDDEN_TX)[
    Math.floor(Math.random() * (isHub ? HUB_HIDDEN_TX : SAT_HIDDEN_TX).length)
  ]);
  nodePanel.hidden = false;
  pushLog(
    isHub
      ? "operator inspecting UNKNOWN_NODE_57 // identity unresolved"
      : `operator inspecting ${meta.name} // ${meta.ip}`,
    isHub ? "log__line--red" : ""
  );
}

function hideNodePanel() {
  selectedKey = null;
  nodePanel.hidden = true;
}

nodePanelClose.addEventListener("click", () => {
  hideNodePanel();
  canvas.focus?.();
});

/* hit testing against latest drawn positions */
function nodeAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  if (hubPos && Math.hypot(x - hubPos.x, y - hubPos.y) <= HUB_HIT) return "hub";
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < lastPositions.length; i++) {
    const p = lastPositions[i];
    const d = Math.hypot(x - p.x, y - p.y);
    if (d <= NODE_HIT && d < bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}

/* Pointer events cover mouse, touch, and pen with one handler */
canvas.addEventListener("pointerdown", (e) => {
  const key = nodeAt(e.clientX, e.clientY);
  if (key === null) return;
  e.preventDefault();
  showNodePanel(key);
});

/* hover feedback with mouse only (no hover on touch) */
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
  const key = nodeAt(e.clientX, e.clientY);
  hoverKey = key;
  canvas.classList.toggle("node-hover", key !== null);
});

canvas.addEventListener("pointerleave", () => {
  hoverKey = null;
  canvas.classList.remove("node-hover");
});

/* keyboard access: tab to canvas, arrows to move between nodes, enter opens */
canvas.setAttribute("tabindex", "0");
canvas.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    showNodePanel(hoverKey ?? 0);
  } else if (e.key === "Escape") {
    hideNodePanel();
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const current = typeof selectedKey === "number" ? selectedKey : -dir;
    const next = (current + dir + SATELLITE_COUNT) % SATELLITE_COUNT;
    hoverKey = next;
    showNodePanel(next);
  }
});

/* ---------------- Connect modal / fictional handshake ---------------- */
const modal = $("#modal");
const modalTerminal = $("#modal-terminal");
const modalBar = $("#modal-bar");
const modalStatus = $("#modal-status");
const connectBtn = $("#connect-btn");
const disconnectBtn = $("#disconnect-btn");
const serverAbortBtn = $("#server-abort-btn");
const serverNewGameBtn = $("#server-new-game-btn");
const serverSoundToggle = $("#server-sound-toggle");
const serverMotionToggle = $("#server-motion-toggle");
const modalClose = $("#modal-close");
const statusText = $("#status-text");
const statusDot = document.querySelector(".status-dot");
const app = $("#app");
const topbar = document.querySelector(".topbar");
const footer = document.querySelector(".footer");
const serverInterface = $("#server-interface");
const warningText = $("#warning-banner span:last-child");
const serverTerminal = $(".server-interface__terminal");
const serverTerminalForm = $("#server-terminal-form");
const serverTerminalInput = $("#server-terminal-input");
const serverStoryChoices = $("#server-story-choices");
const serverCamera = $("#server-camera");
const serverTutorial = $("#server-tutorial");
const serverGameplay = $("#server-gameplay");
const startInvestigationBtn = $("#start-investigation-btn");
const serverChapter = $("#server-chapter");
const serverObjective = $("#server-objective");
const serverClueCount = $("#server-clue-count");
const serverClueList = $("#server-clue-list");
const serverChoiceHistory = $("#server-choice-history-text");
const serverTraceMap = $("#server-trace-map");
const serverTraceDestination = $("#server-trace-destination");
const serverCameraTitle = $("#server-camera-title");
const serverCameraImage = $("#server-camera-image");
const serverCameraTimestamp = $("#server-camera-timestamp");
const serverCameraSignal = $("#server-camera-signal");
const serverCameraAlert = $("#server-camera-alert");
const serverCameraCaption = $("#server-camera-caption");
const serverCameraFrame = $("#server-camera-frame");
const serverCameraTimeline = $("#server-camera-timeline");
const serverCameraScreen = $("#server-camera-screen");
const cameraPlayBtn = $("#camera-play-btn");
const cameraPauseBtn = $("#camera-pause-btn");
const cameraCloseBtn = $("#camera-close-btn");
const serverEnding = $("#server-ending");
const serverEndingTitle = $("#server-ending-title");
const serverEndingCopy = $("#server-ending-copy");
const endingNewGameBtn = $("#ending-new-game-btn");

let connecting = false;
let connected = false;
let sequenceTimers = [];
let currentStoryActions = [];
let currentModalStatusKey = "modal.connecting";
setLocalizedText(statusText, "UNKNOWN_NODE_57 — SIGNAL PRESENT");
setLocalizedText(warningText, "UNAUTHORIZED CONNECTION DETECTED");
const loadedStory = loadStoryState();
let serverStoryState = loadedStory.state;
let storyPersistenceAvailable = loadedStory.available;
let storySaveCorrupted = loadedStory.corrupted;
let activeCameraFeed = null;
let cameraPlaybackTimer = null;
let cameraElapsed = 0;
const CAMERA_PLAYBACK_DURATION = 12_000;
const CAMERA_SCENES = {
  "01": {
    src: cameraOneScene,
    alt: "Fictional green-tinted CCTV still of an abandoned service corridor with an unnaturally tall figure",
    timestamp: "03:17:08",
    signal: "61%",
    clue: "MOTION ALERT // THE FIGURE IS CLOSER THAN THE LAST FRAME.",
  },
  "02": {
    src: cameraTwoScene,
    alt: "Fictional CCTV still of a dark server room with broken CRTs, faces, and figures behind the racks",
    timestamp: "03:17:41",
    signal: "38%",
    clue: "FRAME CORRUPTION // EVERY MONITOR SHOWS THE SAME FACE.",
  },
  "03": {
    src: cameraThreeScene,
    alt: "Fictional CCTV still of overlapping human faces looking outward from an impossible dark room",
    timestamp: "03:17:57",
    signal: "07%",
    clue: "UNASSIGNED SOURCE // ONE OF THE FACES IS MOUTHING YOUR LAST CHOICE.",
  },
};

const ENDING_PRESENTATIONS = {
  "RESCUE NISA": {
    title: "ENDING 01 // THE OTHER SIDE",
    copy: "You trusted Nisa, followed her signal, and preserved the frame that proved her identity. You pull her from the mirror route. The signal follows both of you into the waking world.",
  },
  "SHUT DOWN NODE": {
    title: "ENDING 02 // SEALED ROOM",
    copy: "You reported Nisa and severed the route. The archive isolates UNKNOWN_NODE_57 and the relay goes dark. One final knock answers from your side of the screen.",
  },
  "PUBLISH EVIDENCE": {
    title: "ENDING 03 // PUBLIC SIGNAL",
    copy: "You preserved the footage and recovered the archive. The evidence reaches every mirror. At 03:17, dormant screens around the world wake up.",
  },
};

function setLocalizedText(element, sourceText) {
  if (!element) return;
  element.dataset.sourceText = sourceText;
  element.textContent = translateStoryText(sourceText, currentLanguage);
}

function updateLocalizedDynamicText() {
  document.querySelectorAll("[data-source-text]").forEach((element) => {
    element.textContent = translateStoryText(element.dataset.sourceText, currentLanguage);
  });
  if (statusText?.dataset.sourceText) {
    statusText.textContent = translateStoryText(statusText.dataset.sourceText, currentLanguage);
  }
  if (warningText?.dataset.sourceText) {
    warningText.textContent = translateStoryText(warningText.dataset.sourceText, currentLanguage);
  }
  if (!modal.hidden) modalStatus.textContent = t(currentModalStatusKey, currentLanguage);
  updateSoundUi();
  updateMotionUi();
  renderStoryProgress();
  renderServerChoices(currentStoryActions);
  refreshCameraLanguage();
}

function setLanguage(language) {
  if (!["tr", "en"].includes(language) || language === currentLanguage) return;
  currentLanguage = language;
  saveLanguage(currentLanguage);
  localizeDom(document, currentLanguage);
  updateUptime();
  updateLocalizedDynamicText();
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-language]");
  if (button) setLanguage(button.dataset.language);
});

function renderStoryProgress() {
  const chapter = getCurrentChapter(serverStoryState);
  setLocalizedText(serverChapter, `CHAPTER ${chapter.number} // ${chapter.title}`);
  setLocalizedText(serverObjective, getNextObjective(serverStoryState));
  serverClueCount.textContent = `${serverStoryState.storyClues.length}/${STORY_CLUES.length}`;
  serverClueList.replaceChildren();
  STORY_CLUES.forEach((clue) => {
    const item = document.createElement("li");
    const found = serverStoryState.storyClues.includes(clue.id);
    item.className = found ? "server-interface__clue--found" : "server-interface__clue--missing";
    item.textContent = `${translateStoryText(found ? "RECOVERED" : "UNRESOLVED", currentLanguage)} // ${translateStoryText(clue.label, currentLanguage)}`;
    serverClueList.appendChild(item);
  });
  const choiceLabels = {
    nisa: { label: "NISA", value: { trust: "TRUST NISA", report: "REPORT NISA" } },
    evidence: { label: "CAM_03 FOOTAGE", value: { preserve: "PRESERVE FOOTAGE", purge: "PURGE FOOTAGE" } },
    signal: { label: "TRACE", value: { follow: "FOLLOW SIGNAL", sever: "SEVER LINK" } },
  };
  const history = serverStoryState.choiceHistory.map(({ key, value }) => {
    const label = translateStoryText(choiceLabels[key]?.label ?? key, currentLanguage);
    const choice = translateStoryText(choiceLabels[key]?.value[value] ?? value, currentLanguage);
    return `${label}: ${choice}`;
  });
  serverChoiceHistory.textContent = history.length ? history.join(" → ") : t("server.noDecisions", currentLanguage);
  serverTraceMap.hidden = !serverStoryState.traceVisited;
  const routeChoice = serverStoryState.choices.signal;
  setLocalizedText(serverTraceDestination, routeChoice === "sever"
    ? "ARCHIVE // LINK SEVERED"
    : routeChoice === "follow"
      ? (serverStoryState.choices.nisa === "report" ? "ARCHIVE AUTHORITY" : "NISA / SESSION 57")
      : "NISA / SESSION 57");
  serverTraceMap.dataset.signal = routeChoice ?? "pending";
  serverTutorial.hidden = serverStoryState.gameStarted;
  serverGameplay.hidden = !serverStoryState.gameStarted;
  renderEnding();
}

function renderEnding() {
  const ending = serverStoryState.ending;
  const presentation = ENDING_PRESENTATIONS[ending];
  serverEnding.hidden = !presentation;
  if (!presentation) {
    serverEnding.removeAttribute("data-ending");
    return;
  }
  serverEnding.dataset.ending = ending.toLowerCase().replaceAll(" ", "-");
  setLocalizedText(serverEndingTitle, presentation.title);
  setLocalizedText(serverEndingCopy, presentation.copy);
}

function refreshCameraLanguage() {
  if (!activeCameraFeed || serverCamera.hidden) return;
  const feed = activeCameraFeed;
  const scene = CAMERA_SCENES[feed.id];
  setLocalizedText(serverCameraTitle, feed.title);
  serverCameraImage.alt = translateStoryText(scene.alt, currentLanguage);
  setLocalizedText(serverCameraSignal, `SIGNAL ${scene.signal}`);
  setLocalizedText(serverCameraCaption, feed.firstView
    ? `FIRST INSPECTION // VISIT ${feed.visitCount}`
    : `REVISIT ${feed.visitCount} // SUBJECT POSITION CHANGED`);
  if (!feed.alertShown) {
    setLocalizedText(serverCameraAlert, feed.firstView
      ? "MOTION DETECTED // PLAYBACK RUNNING."
      : "MOTION DETECTED // SUBJECT MOVED SINCE LAST VISIT.");
  } else {
    setLocalizedText(serverCameraAlert, scene.clue);
  }
  setLocalizedText(serverCameraFrame, `FRAME ${String(Math.round((cameraElapsed / CAMERA_PLAYBACK_DURATION) * 300)).padStart(4, "0")}`);
  cameraPlayBtn.title = translateStoryText(cameraPlayBtn.disabled ? "Recording is playing" : "Play or replay this recording", currentLanguage);
  cameraPauseBtn.title = translateStoryText(cameraPauseBtn.disabled ? "Recording is paused" : "Pause the recording", currentLanguage);
}

function stopCameraPlayback() {
  if (cameraPlaybackTimer) window.clearInterval(cameraPlaybackTimer);
  cameraPlaybackTimer = null;
}

function updateCameraPlaybackControls(playing) {
  cameraPlayBtn.disabled = playing;
  cameraPlayBtn.title = translateStoryText(playing ? "Recording is playing" : "Play or replay this recording", currentLanguage);
  cameraPauseBtn.disabled = !playing;
  cameraPauseBtn.title = translateStoryText(playing ? "Pause the recording" : "Recording is paused", currentLanguage);
  serverCameraScreen.classList.toggle("server-interface__camera-screen--playing", playing);
}

function playCameraPlayback() {
  if (!activeCameraFeed) return;
  if (cameraElapsed >= CAMERA_PLAYBACK_DURATION) cameraElapsed = 0;
  stopCameraPlayback();
  updateCameraPlaybackControls(true);
  cameraPlaybackTimer = window.setInterval(() => {
    cameraElapsed = Math.min(CAMERA_PLAYBACK_DURATION, cameraElapsed + 250);
    const progress = Math.round((cameraElapsed / CAMERA_PLAYBACK_DURATION) * 100);
    serverCameraTimeline.value = progress;
    setLocalizedText(serverCameraFrame, `FRAME ${String(Math.round(progress * 3)).padStart(4, "0")}`);
    if (cameraElapsed >= 4_000 && !activeCameraFeed.alertShown) {
      activeCameraFeed.alertShown = true;
      serverCameraAlert.textContent = CAMERA_SCENES[activeCameraFeed.id].clue;
      appendServerTerminalLine(CAMERA_SCENES[activeCameraFeed.id].clue, "red");
      playCctvStatic();
    }
    if (cameraElapsed >= CAMERA_PLAYBACK_DURATION) {
      stopCameraPlayback();
      setLocalizedText(serverCameraCaption, "BUFFER COMPLETE // REPLAY OR SELECT ANOTHER CAMERA");
      updateCameraPlaybackControls(false);
    }
  }, 250);
}

function renderCameraFeed(feed) {
  if (!feed) return;
  stopCameraPlayback();
  cameraElapsed = 0;
  activeCameraFeed = { ...feed, alertShown: false };
  const scene = CAMERA_SCENES[feed.id];
  serverCamera.hidden = false;
  setLocalizedText(serverCameraTitle, feed.title);
  serverCameraImage.src = scene.src;
  serverCameraImage.alt = translateStoryText(scene.alt, currentLanguage);
  serverCameraTimestamp.textContent = scene.timestamp;
  setLocalizedText(serverCameraSignal, `SIGNAL ${scene.signal}`);
  setLocalizedText(serverCameraCaption, feed.firstView
    ? `FIRST INSPECTION // VISIT ${feed.visitCount}`
    : `REVISIT ${feed.visitCount} // SUBJECT POSITION CHANGED`);
  setLocalizedText(serverCameraAlert, feed.firstView ? "MOTION DETECTED // PLAYBACK RUNNING." : "MOTION DETECTED // SUBJECT MOVED SINCE LAST VISIT.");
  serverCameraTimeline.value = 0;
  setLocalizedText(serverCameraFrame, "FRAME 0000");
  serverCameraScreen.dataset.camera = feed.id;
  serverCameraScreen.classList.toggle("server-interface__camera-screen--repeat", feed.visitCount > 1);
  playCameraPlayback();
  playCctvStatic();
  serverCamera.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function closeCameraFeed() {
  stopCameraPlayback();
  activeCameraFeed = null;
  serverCamera.hidden = true;
  updateCameraPlaybackControls(false);
}

function clearSequence() {
  sequenceTimers.forEach(clearTimeout);
  sequenceTimers = [];
}

function openModal() {
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  modalClose.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = "";
  document.body.classList.remove("connection-impact");
  clearSequence();
  connecting = false;
  modalStatus.classList.remove("modal__status--connecting");
  if (!connected) connectBtn.focus();
}

function showServerInterface() {
  const wasHidden = serverInterface.hidden;
  connected = true;
  connectBtn.hidden = true;
  disconnectBtn.hidden = false;
  if (statusText) setLocalizedText(statusText, "UNKNOWN_NODE_57 — LINK ACTIVE");
  if (statusDot) {
    statusDot.style.background = "var(--red-bright)";
    statusDot.style.boxShadow = "0 0 10px var(--red-glow)";
  }
  if (warningText) setLocalizedText(warningText, "UNKNOWN SERVER DETECTED");
  app.hidden = true;
  topbar.hidden = true;
  footer.hidden = true;
  serverInterface.hidden = false;
  window.location.hash = "unknown-server";
  renderStoryProgress();
  if (wasHidden) announceStoryProgress();
  window.setTimeout(() => {
    if (soundEnabled) startServerAmbientAudio();
  }, 0);
  if (serverStoryState.gameStarted && !window.matchMedia("(pointer: coarse)").matches) serverTerminalInput.focus();
}

function returnToArchive() {
  closeCameraFeed();
  stopServerAmbientAudio();
  serverInterface.hidden = true;
  app.hidden = false;
  topbar.hidden = false;
  footer.hidden = false;
  resizeCanvas();
  if (window.location.hash === "#unknown-server") {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }
}

function triggerConnectionImpact() {
  document.body.classList.remove("connection-impact");
  void document.body.offsetWidth;
  document.body.classList.add("connection-impact");
  playHorrorSting(0.28);
  sequenceTimers.push(setTimeout(() => {
    document.body.classList.remove("connection-impact");
  }, 760));
}

/* Esc closes modal */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.hidden) closeModal();
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});
modalClose.addEventListener("click", closeModal);

const STEPS = [
  { delay: 300,  bar: 8,  statusKey: "modal.locating", line: ["t-dim", "> initiating handshake protocol v0.57"] },
  { delay: 900,  bar: 20, statusKey: "modal.routing", line: ["t-dim", "> relays: ICE-01 · VESNA-2 · ▓▓▓ · MOTHER-9 · OKO-4 · ▓▓▓"] },
  { delay: 1600, bar: 34, statusKey: "modal.negotiating", line: ["t-white", "> cipher exchange: LATTICE-256 (broken)"] },
  { delay: 2200, bar: 46, statusKey: "modal.receiving", line: ["t-ok", "< UNKNOWN_NODE_57: who is there?"] },
  { delay: 2800, bar: 58, statusKey: "modal.unexpected", line: ["t-red", "! anomaly: node answered before query was sent"] },
  { delay: 3400, bar: 70, statusKey: "modal.verifying", line: ["t-dim", "> mirror segment 7 checksum FAILED — retrying"] },
  { delay: 4000, bar: 82, statusKey: "modal.mirrorIntegrity", line: ["t-white", "> warning: 39% of archive unreadable"] },
  { delay: 4700, bar: 92, statusKey: "modal.finalGate", line: ["t-ok", "< UNKNOWN_NODE_57: you may look. do not touch."] },
  { delay: 5400, bar: 100, statusKey: "modal.handshakeComplete", line: ["t-dim", "> handshake complete // remote identity unresolved"] },
];

function appendLine(cls, text) {
  const span = document.createElement("span");
  span.className = cls;
  span.dataset.sourceText = text;
  span.textContent = `${translateStoryText(text, currentLanguage)}\n`;
  modalTerminal.appendChild(span);
  modalTerminal.scrollTop = modalTerminal.scrollHeight;
}

connectBtn.addEventListener("click", () => {
  if (connecting || connected) return;
  connecting = true;
  modalTerminal.textContent = "";
  modalBar.style.width = "0%";
  currentModalStatusKey = "modal.connect";
  modalStatus.textContent = t(currentModalStatusKey, currentLanguage);
  modalStatus.classList.add("modal__status--connecting");
  appendLine("t-dim", "> CONNECTING TO UNKNOWN SERVER");
  openModal();

  STEPS.forEach((step) => {
    sequenceTimers.push(setTimeout(() => {
      appendLine(step.line[0], step.line[1]);
      modalBar.style.width = step.bar + "%";
      currentModalStatusKey = step.statusKey;
      modalStatus.textContent = t(step.statusKey, currentLanguage);
    }, step.delay));
  });

  sequenceTimers.push(setTimeout(() => {
    triggerConnectionImpact();
    modalStatus.classList.remove("modal__status--connecting");
    currentModalStatusKey = "modal.signalBreach";
    modalStatus.textContent = t(currentModalStatusKey, currentLanguage);
    appendLine("t-red", "! redaction layer destabilized");
  }, 6100));

  sequenceTimers.push(setTimeout(() => {
    currentModalStatusKey = "modal.serverDetected";
    modalStatus.textContent = t(currentModalStatusKey, currentLanguage);
    appendLine("t-red", "! UNKNOWN SERVER DETECTED — trace initiated");
    if (warningText) setLocalizedText(warningText, "UNKNOWN SERVER DETECTED");
  }, 6900));

  sequenceTimers.push(setTimeout(() => {
    connected = true;
    connecting = false;
    connectBtn.hidden = true;
    disconnectBtn.hidden = false;
    if (statusText) setLocalizedText(statusText, "UNKNOWN_NODE_57 — LINK ACTIVE");
    if (statusDot) {
      statusDot.style.background = "var(--red-bright)";
      statusDot.style.boxShadow = "0 0 10px var(--red-glow)";
    }
    pushLog("link established with UNKNOWN_NODE_57 // trace initiated", "log__line--red");
    pushLog("archive stage 2 locked — return later", "log__line--dim");
    closeModal();
    showServerInterface();
  }, 8200));
});

function disconnectFromServer() {
  clearSequence();
  connected = false;
  connecting = false;
  disconnectBtn.hidden = true;
  connectBtn.hidden = false;
  modal.hidden = true;
  document.body.style.overflow = "";
  document.body.classList.remove("connection-impact");
  modalStatus.classList.remove("modal__status--connecting");
  returnToArchive();
  if (statusText) setLocalizedText(statusText, "UNKNOWN_NODE_57 — SIGNAL PRESENT");
  if (warningText) setLocalizedText(warningText, "UNAUTHORIZED CONNECTION DETECTED");
  if (statusDot) {
    statusDot.style.background = "var(--ok)";
    statusDot.style.boxShadow = "0 0 10px rgba(61, 220, 132, 0.6)";
  }
  pushLog("operator aborted link // node still listening", "log__line--red");
  connectBtn.focus();
}

disconnectBtn.addEventListener("click", disconnectFromServer);
serverAbortBtn.addEventListener("click", disconnectFromServer);

function announceStoryProgress() {
  renderStoryProgress();
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine(
      storySaveCorrupted
        ? "! LOCAL SAVE COULD NOT BE READ // START NEW GAME TO CREATE A CLEAN SAVE."
        : "! LOCAL STORAGE IS UNAVAILABLE // PROGRESS MAY NOT SURVIVE A REFRESH.",
      "red",
    );
    return;
  }
  const hasProgress = serverStoryState.gameStarted && (
    serverStoryState.discoveredFiles.length > 0 ||
    serverStoryState.cameraViews.length > 0 ||
    serverStoryState.choices.nisa ||
    serverStoryState.choices.evidence ||
    serverStoryState.choices.signal ||
    serverStoryState.ending
  );
  if (!hasProgress) return;
  appendServerTerminalLine(
    `LOCAL STORY SAVE RESTORED // ${serverStoryState.discoveredFiles.length}/6 FILES · ${serverStoryState.cameraDiscoveries.length}/3 CAMERAS · ${serverStoryState.storyClues.length}/6 CLUES`,
    "ok",
  );
  if (serverStoryState.ending) {
    appendServerTerminalLine(`ENDING RECORDED: ${serverStoryState.ending} // TYPE STATUS, FILES, OR EXIT.`, "red");
  }
}

function appendServerTerminalLine(text, type = "dim") {
  const entry = document.createElement("p");
  entry.className = `server-interface__terminal-line t-${type}`;
  entry.dataset.sourceText = text;
  entry.textContent = translateStoryText(text, currentLanguage);
  serverTerminal.appendChild(entry);
  while (serverTerminal.children.length > 90) {
    serverTerminal.removeChild(serverTerminal.children[5]);
  }
  serverTerminal.scrollTop = serverTerminal.scrollHeight;
}

function renderServerChoices(actions) {
  currentStoryActions = actions;
  serverStoryChoices.replaceChildren();
  serverStoryChoices.hidden = actions.length === 0;
  actions.forEach((action) => {
    const button = document.createElement("button");
    button.className = `btn btn--ghost${action.disabled ? " server-interface__choice--sealed" : ""}`;
    button.type = "button";
    button.dataset.terminalCommand = action.command;
    button.textContent = translateStoryText(action.label, currentLanguage);
    button.disabled = Boolean(action.disabled);
    if (action.reason) {
      button.title = translateStoryText(action.reason, currentLanguage);
      button.setAttribute("aria-label", `${translateStoryText(action.label, currentLanguage)}. ${translateStoryText(action.reason, currentLanguage)}`);
    }
    serverStoryChoices.appendChild(button);
  });
}

function resetServerTerminal() {
  closeCameraFeed();
  serverStoryState = createStoryState();
  storyPersistenceAvailable = saveStoryState(serverStoryState);
  storySaveCorrupted = false;
  while (serverTerminal.children.length > 5) {
    serverTerminal.removeChild(serverTerminal.lastElementChild);
  }
  serverTerminal.scrollTop = serverTerminal.scrollHeight;
  renderServerChoices([]);
  renderStoryProgress();
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! LOCAL STORAGE IS UNAVAILABLE // THIS STORY MAY NOT SURVIVE A REFRESH.", "red");
  }
  startInvestigationBtn.focus();
}

function runServerCommand(rawCommand) {
  const command = String(rawCommand ?? "").trim();
  if (!command) return;
  appendServerTerminalLine(`NODE_57@UNKNOWN_SERVER:~$ ${command}`, "white");
  const result = processServerCommand(serverStoryState, command);
  serverStoryState = result.state;
  storyPersistenceAvailable = saveStoryState(serverStoryState);
  storySaveCorrupted = false;
  result.lines.forEach(({ text, type }) => appendServerTerminalLine(text, type));
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", "red");
  }
  renderServerChoices(result.actions);
  renderCameraFeed(result.camera);
  renderStoryProgress();
  if (result.ending) playHorrorSting(0.45);

  if (result.camera === null && command.toUpperCase() === "CAMERA") {
    closeCameraFeed();
  }

  if (result.lines.some(({ type }) => type === "red")) {
    serverTerminal.classList.remove("server-interface__terminal--glitch");
    void serverTerminal.offsetWidth;
    serverTerminal.classList.add("server-interface__terminal--glitch");
    window.setTimeout(() => serverTerminal.classList.remove("server-interface__terminal--glitch"), 420);
  }

  if (result.exit) disconnectFromServer();
}

serverTerminalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const command = serverTerminalInput.value;
  serverTerminalInput.value = "";
  runServerCommand(command);
  if (!serverInterface.hidden) serverTerminalInput.focus();
});

startInvestigationBtn.addEventListener("click", () => {
  runServerCommand("START INVESTIGATION");
});

cameraPlayBtn.addEventListener("click", playCameraPlayback);
cameraPauseBtn.addEventListener("click", () => {
  stopCameraPlayback();
  setLocalizedText(serverCameraCaption, "PLAYBACK PAUSED");
  updateCameraPlaybackControls(false);
});
cameraCloseBtn.addEventListener("click", closeCameraFeed);
endingNewGameBtn.addEventListener("click", () => serverNewGameBtn.click());

serverInterface.addEventListener("click", (event) => {
  const button = event.target.closest("[data-terminal-command]");
  if (!button || !serverInterface.contains(button)) return;
  runServerCommand(button.dataset.terminalCommand);
  if (!serverInterface.hidden && serverStoryState.gameStarted && !window.matchMedia("(pointer: coarse)").matches) {
    serverTerminalInput.focus();
  }
});

serverNewGameBtn.addEventListener("click", () => {
  const accepted = window.confirm(t("server.confirmReset", currentLanguage));
  if (accepted) resetServerTerminal();
});

window.setInterval(() => {
  if (serverInterface.hidden || document.hidden) return;
  serverTerminal.classList.remove("server-interface__terminal--glitch");
  void serverTerminal.offsetWidth;
  serverTerminal.classList.add("server-interface__terminal--glitch");
  window.setTimeout(() => serverTerminal.classList.remove("server-interface__terminal--glitch"), 280);
}, 18_000);

window.addEventListener("hashchange", () => {
  if (window.location.hash === "#unknown-server") {
    showServerInterface();
  } else if (connected && !serverInterface.hidden) {
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#unknown-server`,
    );
  }
});

if (window.location.hash === "#unknown-server") {
  showServerInterface();
}

/* ---------------- Sound control (Web Audio, opt-in, persistent) ---------------- */
const soundToggle = $("#sound-toggle");
const soundToggleText = soundToggle?.querySelector(".sound-toggle__text");
const SOUND_STORAGE_KEY = "dead_node_sound";
let soundEnabled = false;
let audioCtx = null;
let activeAudioCleanup = null;
let ambientAudioCleanup = null;
const MOTION_STORAGE_KEY = "dead_node_motion";
const motionPreferenceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let systemMotionReduced = motionPreferenceQuery.matches;
let motionReduced = systemMotionReduced;
try {
  const savedMotion = localStorage.getItem(MOTION_STORAGE_KEY);
  if (savedMotion !== null) motionReduced = savedMotion === "on" || systemMotionReduced;
} catch {
  motionReduced = systemMotionReduced;
}

try {
  const savedPreference = localStorage.getItem(SOUND_STORAGE_KEY);
  const oldSessionPreference = sessionStorage.getItem(SOUND_STORAGE_KEY);
  soundEnabled = savedPreference === "on" || (savedPreference === null && oldSessionPreference === "on");
  if (savedPreference === null && oldSessionPreference !== null) {
    localStorage.setItem(SOUND_STORAGE_KEY, oldSessionPreference);
  }
} catch {
  soundEnabled = false;
}

function saveSoundPreference() {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, soundEnabled ? "on" : "off");
  } catch {
    /* ignore storage errors in restricted contexts */
  }
}

function stopActiveAudio() {
  if (typeof activeAudioCleanup === "function") {
    const fn = activeAudioCleanup;
    activeAudioCleanup = null;
    try {
      fn();
    } catch {
      /* ignore already-stopped nodes */
    }
  }
}

function stopServerAmbientAudio() {
  if (typeof ambientAudioCleanup === "function") {
    const cleanup = ambientAudioCleanup;
    ambientAudioCleanup = null;
    try {
      cleanup();
    } catch {
      /* ignore already-stopped nodes */
    }
  }
}

function ensureAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function startServerAmbientAudio() {
  if (!soundEnabled || !audioCtx || audioCtx.state !== "running" || serverInterface.hidden || ambientAudioCleanup) return;
  const now = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(0.027, now);
  master.connect(audioCtx.destination);

  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.setValueAtTime(180, now);
  lowpass.connect(master);

  const humA = audioCtx.createOscillator();
  humA.type = "sine";
  humA.frequency.setValueAtTime(47, now);
  const humAGain = audioCtx.createGain();
  humAGain.gain.setValueAtTime(0.24, now);
  humA.connect(humAGain);
  humAGain.connect(lowpass);

  const humB = audioCtx.createOscillator();
  humB.type = "triangle";
  humB.frequency.setValueAtTime(53.4, now);
  const humBGain = audioCtx.createGain();
  humBGain.gain.setValueAtTime(0.11, now);
  humB.connect(humBGain);
  humBGain.connect(lowpass);

  const noiseLength = Math.floor(audioCtx.sampleRate * 1.5);
  const noiseBuffer = audioCtx.createBuffer(1, noiseLength, audioCtx.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let index = 0; index < noiseLength; index++) noiseData[index] = (Math.random() * 2 - 1) * 0.22;
  const noise = audioCtx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const noiseFilter = audioCtx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(980, now);
  noiseFilter.Q.setValueAtTime(0.7, now);
  const noiseGain = audioCtx.createGain();
  noiseGain.gain.setValueAtTime(0.018, now);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);

  humA.start(now);
  humB.start(now);
  noise.start(now);
  ambientAudioCleanup = () => {
    humA.stop();
    humB.stop();
    noise.stop();
    humA.disconnect();
    humB.disconnect();
    noise.disconnect();
    humAGain.disconnect();
    humBGain.disconnect();
    noiseFilter.disconnect();
    noiseGain.disconnect();
    lowpass.disconnect();
    master.disconnect();
  };
}

function playCctvStatic() {
  if (!soundEnabled || !audioCtx || audioCtx.state !== "running") return;
  stopActiveAudio();
  const now = audioCtx.currentTime;
  const size = Math.floor(audioCtx.sampleRate * 0.2);
  const buffer = audioCtx.createBuffer(1, size, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < size; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / size);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1700, now);
  filter.Q.setValueAtTime(0.8, now);
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  source.start(now);
  source.stop(now + 0.2);
  activeAudioCleanup = () => {
    source.stop();
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

function playRelayConfirm() {
  if (!soundEnabled || !audioCtx || audioCtx.state !== "running") return;
  stopActiveAudio();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
  activeAudioCleanup = () => {
    osc.stop();
    osc.disconnect();
    gain.disconnect();
  };
}

function playIntroBuildup(durationSec = 1.28) {
  if (!soundEnabled || !audioCtx || audioCtx.state !== "running") return;
  stopActiveAudio();
  const now = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.exponentialRampToValueAtTime(0.16, now + durationSec * 0.85);
  master.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
  master.connect(audioCtx.destination);

  const drone = audioCtx.createOscillator();
  drone.type = "sawtooth";
  drone.frequency.setValueAtTime(48, now);
  drone.frequency.linearRampToValueAtTime(64, now + durationSec);

  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.setValueAtTime(160, now);
  lowpass.frequency.exponentialRampToValueAtTime(420, now + durationSec);

  drone.connect(lowpass);
  lowpass.connect(master);
  drone.start(now);
  drone.stop(now + durationSec + 0.02);

  activeAudioCleanup = () => {
    drone.stop();
    drone.disconnect();
    lowpass.disconnect();
    master.disconnect();
  };
}

function playHorrorSting(volume = 0.38) {
  if (!soundEnabled || !audioCtx || audioCtx.state !== "running") return;
  stopActiveAudio();
  const now = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(volume, now);
  master.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
  master.connect(audioCtx.destination);

  /* Sub-bass impact drop */
  const sub = audioCtx.createOscillator();
  sub.type = "sine";
  sub.frequency.setValueAtTime(112, now);
  sub.frequency.exponentialRampToValueAtTime(30, now + 0.44);
  sub.connect(master);
  sub.start(now);
  sub.stop(now + 0.5);

  /* Dissonant analog shriek */
  const shriek = audioCtx.createOscillator();
  const shriekGain = audioCtx.createGain();
  shriek.type = "sawtooth";
  shriek.frequency.setValueAtTime(640, now);
  shriek.frequency.exponentialRampToValueAtTime(170, now + 0.38);
  shriekGain.gain.setValueAtTime(0.26, now);
  shriekGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  shriek.connect(shriekGain);
  shriekGain.connect(master);
  shriek.start(now);
  shriek.stop(now + 0.42);

  /* Short VHS static burst */
  const bufferSize = Math.floor(audioCtx.sampleRate * 0.36);
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = noiseBuffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1450, now);
  filter.Q.setValueAtTime(0.85, now);
  const noiseGain = audioCtx.createGain();
  noiseGain.gain.setValueAtTime(0.48, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(master);
  noise.start(now);

  activeAudioCleanup = () => {
    sub.stop();
    shriek.stop();
    noise.stop();
    sub.disconnect();
    shriek.disconnect();
    noise.disconnect();
    master.disconnect();
  };
}

function updateSoundUi() {
  const label = t(soundEnabled ? "sound.on" : "sound.off", currentLanguage);
  if (soundToggle && soundToggleText) {
    soundToggle.setAttribute("aria-pressed", String(soundEnabled));
    soundToggle.classList.toggle("sound-toggle--on", soundEnabled);
    soundToggleText.textContent = label;
  }
  if (serverSoundToggle) {
    serverSoundToggle.setAttribute("aria-pressed", String(soundEnabled));
    serverSoundToggle.textContent = t(soundEnabled ? "server.soundOn" : "server.soundOff", currentLanguage);
    serverSoundToggle.setAttribute("aria-label", t(soundEnabled ? "server.soundOn" : "server.soundOff", currentLanguage));
  }
}

function updateMotionUi() {
  const effectiveReduced = motionReduced || systemMotionReduced;
  document.body.classList.toggle("server-motion-reduced", effectiveReduced);
  if (!serverMotionToggle) return;
  serverMotionToggle.disabled = systemMotionReduced;
  serverMotionToggle.setAttribute("aria-pressed", String(effectiveReduced));
  serverMotionToggle.textContent = systemMotionReduced
    ? t("server.motionSystem", currentLanguage)
    : effectiveReduced
      ? t("server.motionReduced", currentLanguage)
      : t("server.motionReduce", currentLanguage);
  serverMotionToggle.title = systemMotionReduced
    ? t("server.motionSystemTitle", currentLanguage)
    : effectiveReduced
      ? t("server.motionOnTitle", currentLanguage)
      : t("server.motionOffTitle", currentLanguage);
}

function saveMotionPreference() {
  try {
    localStorage.setItem(MOTION_STORAGE_KEY, motionReduced ? "on" : "off");
  } catch {
    /* motion can still be reduced for this page without storage */
  }
}

function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  saveSoundPreference();
  updateSoundUi();
  if (!soundEnabled) {
    stopActiveAudio();
    stopServerAmbientAudio();
    return;
  }
  const context = ensureAudioContext();
  const startSound = () => {
    if (!soundEnabled || context !== audioCtx) return;
    playRelayConfirm();
    if (connected) startServerAmbientAudio();
  };
  if (context?.state === "running") startSound();
  else context?.resume().then(startSound).catch(() => {});
}

function unlockAudioOnGesture() {
  if (!soundEnabled) return;
  const context = ensureAudioContext();
  if (context?.state === "running") startServerAmbientAudio();
  else context?.resume().then(startServerAmbientAudio).catch(() => {});
}

if (soundEnabled) {
  window.addEventListener("pointerdown", unlockAudioOnGesture, { once: true, passive: true });
  window.addEventListener("keydown", unlockAudioOnGesture, { once: true, passive: true });
}

soundToggle?.addEventListener("click", () => {
  setSoundEnabled(!soundEnabled);
});
serverSoundToggle?.addEventListener("click", () => setSoundEnabled(!soundEnabled));
serverMotionToggle?.addEventListener("click", () => {
  if (systemMotionReduced) return;
  motionReduced = !motionReduced;
  saveMotionPreference();
  updateMotionUi();
});

updateSoundUi();
updateMotionUi();
motionPreferenceQuery.addEventListener("change", (event) => {
  systemMotionReduced = event.matches;
  if (systemMotionReduced) motionReduced = true;
  updateMotionUi();
});

/* ---------------- Opening CCTV jumpscare (once per session, user-gated) ---------------- */
const introScare = $("#intro-scare");
const introGate = $("#intro-gate");
const enterSoundBtn = $("#enter-sound-btn");
const enterSilentBtn = $("#enter-silent-btn");
const introClock = $("#intro-clock");
const introFeedLabel = $("#intro-feed-label");
const INTRO_STORAGE_KEY = "dead_node_intro_seen";

function runOpeningIntro() {
  if (!introScare || !introGate) return;
  if (window.location.hash === "#unknown-server") return;

  const introParam = new URLSearchParams(window.location.search).get("intro");
  if (introParam === "0") return;
  const forceIntro = introParam === "1";
  let alreadySeen = false;
  try {
    alreadySeen = sessionStorage.getItem(INTRO_STORAGE_KEY) === "1";
  } catch {
    alreadySeen = false;
  }
  if (alreadySeen && !forceIntro) return;

  let finished = false;
  let sequenceStarted = false;
  const timers = [];
  const INTRO_CLASSES = [
    "intro-scare--emerge",
    "intro-scare--merge",
    "intro-scare--strike",
    "intro-scare--exit",
  ];

  function setIntroStage(stageClass) {
    introScare.classList.remove(...INTRO_CLASSES);
    if (stageClass) introScare.classList.add(stageClass);
  }

  function markIntroSeen() {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      /* ignore storage errors in restricted contexts */
    }
  }

  function finishIntro() {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    stopActiveAudio();
    setIntroStage(null);
    introGate.hidden = true;
    introScare.hidden = true;
    introScare.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onIntroKey);
  }

  function onIntroKey(e) {
    if (e.key === "Escape") {
      markIntroSeen();
      finishIntro();
    }
  }

  function startSequence() {
    if (sequenceStarted || finished) return;
    sequenceStarted = true;
    markIntroSeen();
    introGate.hidden = true;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || motionReduced) {
      finishIntro();
      return;
    }

    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    if (introClock) {
      introClock.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    }

    /* Step 1: Brief pitch-black screen */
    setIntroStage(null);

    /* Step 2: Faint overlapping faces emerge in the darkness + subtle buildup hum */
    timers.push(setTimeout(() => {
      if (introFeedLabel) setLocalizedText(introFeedLabel, "FEED UNSTABLE // CAM-57");
      setIntroStage("intro-scare--emerge");
      playIntroBuildup(1.26);
    }, 300));

    /* Step 3: Faces blend together and swell toward the camera */
    timers.push(setTimeout(() => {
      if (introFeedLabel) setLocalizedText(introFeedLabel, "SIGNAL OVERLAP // DO NOT LOOK");
      setIntroStage("intro-scare--merge");
    }, 960));

    /* Step 4: Sudden VHS/red glitch distortion, shake, and synchronized horror sting */
    timers.push(setTimeout(() => {
      if (introFeedLabel) setLocalizedText(introFeedLabel, "SIGNAL BREACH // CAM-57");
      setIntroStage("intro-scare--strike");
      playHorrorSting(0.42);
    }, 1560));

    /* Step 5: Rapid cut to the untouched DEAD NODE homepage */
    timers.push(setTimeout(() => {
      introScare.classList.add("intro-scare--exit");
    }, 2100));

    timers.push(setTimeout(finishIntro, 2260));
  }

  enterSoundBtn?.addEventListener("click", () => {
    soundEnabled = true;
    saveSoundPreference();
    updateSoundUi();
    ensureAudioContext();
    startSequence();
  }, { once: true });

  enterSilentBtn?.addEventListener("click", () => {
    soundEnabled = false;
    saveSoundPreference();
    updateSoundUi();
    stopActiveAudio();
    startSequence();
  }, { once: true });

  setIntroStage(null);
  introScare.hidden = false;
  introScare.removeAttribute("aria-hidden");
  introGate.hidden = false;
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", onIntroKey);
  enterSoundBtn?.focus();
}

runOpeningIntro();

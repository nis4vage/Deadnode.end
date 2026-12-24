import "./style.css";
import {
  createStoryState,
  CAMERA_EVIDENCE_DEFINITIONS,
  canOpenCamera03,
  getCurrentChapter,
  getEndingEvidenceContext,
  getInvestigationPuzzleProgress,
  getInvestigationPuzzleStatuses,
  getInvestigationTasks,
  getNextObjective,
  getPendingStoryActions,
  hasArchiveDocumentBeenRead,
  loadStoryState,
  normalizeServerCommand,
  processServerCommand,
  recordCamera03ScarePlayed,
  recordCameraEvidence,
  saveStoryStateWithStatus,
  recordArchiveDocumentOpened,
  recordInvestigationCarrierLock,
  recordInvestigationSpectrumSample,
  submitInvestigationPuzzleAnswer,
  STORY_CLUES,
  STORY_STORAGE_KEY,
} from "./server-story.js";
import {
  ARCHIVE_DOCUMENTS,
  CORE_STORY_DOCUMENT_IDS,
  VISIBLE_ARCHIVE_DOCUMENT_IDS,
  getArchiveLoadErrorKey,
  getArchiveDocument,
  getArchiveDocumentStatus,
  renderArchiveTextContent,
} from "./document-archive.js";
import { createHorrorAudioSystem } from "./audio-system.js";
import { createAudioSpectrumAnalyzer } from "./audio-spectrum.js";
import { AUDIO_TRACKS, CAMERA_ANOMALY_SFX, createSoundtrackManager } from "./soundtrack-manager.js";
import { createOpeningSequence } from "./opening-sequence.js";
import { CAMERA_PROFILES, createCctvAnimator, getCameraEscalation } from "./cctv-animator.js";
import { createCameraMonitorInterference } from "./camera-monitor-interference.js";
import { getCameraArtwork } from "./camera-artwork.js";
import {
  canonicalizeStoryText,
  getSavedLanguage,
  localizeDom,
  saveLanguage,
  t,
  translateArchiveDocumentContent,
  translateArchiveDocumentMetadata,
  translateAudioRecordingTitle,
  translateStoryText,
  translateTransmissionTitle,
} from "./i18n.js";
import { getGa4Consent, initializeGa4, setGa4Consent } from "./ga4-analytics.js";
import {
  AUDIO_RECORDINGS,
  VIDEO_RECORDINGS,
  SIGNAL_CHANNELS,
  createConsoleState,
  formatLogRows,
  getFileManagerEntries,
  getFileViewerApplication,
  getAvailableAudioRecordings,
  getSignalNoise,
  getSignalTuningFeedback,
  getTransmissionMessages,
  isSignalCarrierLocked,
  loadConsoleState,
  recordConsoleAnomaly,
  recordAudioRecordingPlayed,
  recordSignalFinding,
  recordTransmissionRead,
  saveConsoleState,
  updateSignalTuning,
} from "./console-systems.js";

const cameraOneScene = getCameraArtwork("01");
const cameraTwoScene = getCameraArtwork("02");
const cameraThreeScene = getCameraArtwork("03");

/* ------------------------------------------------------------
   DEAD NODE — homepage simulation
   Everything here is fictional. No real network activity.
   ------------------------------------------------------------ */

const $ = (sel) => document.querySelector(sel);
const analytics = initializeGa4();
let currentLanguage = getSavedLanguage();
localizeDom(document, currentLanguage);

const analyticsConsentPanel = $("#analytics-consent");
const analyticsConsentStatus = $("#analytics-consent-status");

function updateAnalyticsConsentStatus() {
  if (!analyticsConsentStatus) return;
  const consent = getGa4Consent();
  const statusKey = consent === "granted"
    ? "privacy.status.allowed"
    : consent === "denied"
      ? "privacy.status.denied"
      : "privacy.status.none";
  analyticsConsentStatus.textContent = t(statusKey, currentLanguage);
}

function showAnalyticsConsentIfNeeded(force = false) {
  if (!analyticsConsentPanel) return;
  updateAnalyticsConsentStatus();
  if (force || getGa4Consent() === null) analyticsConsentPanel.hidden = false;
}

function hideAnalyticsConsent() {
  if (analyticsConsentPanel) analyticsConsentPanel.hidden = true;
}

["#analytics-settings-home", "#analytics-settings-server"].forEach((selector) => {
  $(selector)?.addEventListener("click", () => showAnalyticsConsentIfNeeded(true));
});
$("#analytics-consent-allow")?.addEventListener("click", () => {
  setGa4Consent("granted");
  updateAnalyticsConsentStatus();
  hideAnalyticsConsent();
});
$("#analytics-consent-deny")?.addEventListener("click", () => {
  setGa4Consent("denied");
  updateAnalyticsConsentStatus();
  hideAnalyticsConsent();
});
$("#analytics-consent-dismiss")?.addEventListener("click", hideAnalyticsConsent);

/* ---------------- Clock ---------------- */
const clockEl = $("#clock");
const compactViewport = window.matchMedia("(max-width: 640px)");
let clockInterval = 0;
function tickClock() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function syncClockInterval() {
  const shouldTick = !compactViewport.matches && !document.hidden;
  if (shouldTick && !clockInterval) {
    tickClock();
    clockInterval = window.setInterval(tickClock, 1000);
  } else if (!shouldTick && clockInterval) {
    window.clearInterval(clockInterval);
    clockInterval = 0;
  }
}

tickClock();
syncClockInterval();
compactViewport.addEventListener("change", syncClockInterval);
document.addEventListener("visibilitychange", syncClockInterval);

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
let statusVisible = false;
let pingInterval = 0;
let uptimeInterval = 0;

function syncStatusIntervals() {
  const shouldUpdate = statusVisible && !document.hidden;
  if (shouldUpdate && !pingInterval) {
    pingInterval = window.setInterval(updatePing, 2600);
  } else if (!shouldUpdate && pingInterval) {
    window.clearInterval(pingInterval);
    pingInterval = 0;
  }
  if (shouldUpdate && !uptimeInterval) {
    uptimeInterval = window.setInterval(updateUptime, 30_000);
  } else if (!shouldUpdate && uptimeInterval) {
    window.clearInterval(uptimeInterval);
    uptimeInterval = 0;
  }
}

if ("IntersectionObserver" in window) {
  const statusObserver = new IntersectionObserver(([entry]) => {
    statusVisible = entry.isIntersecting;
    syncStatusIntervals();
  });
  statusObserver.observe($(".status-grid"));
} else {
  statusVisible = true;
  syncStatusIntervals();
}
document.addEventListener("visibilitychange", syncStatusIntervals);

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
  const time = document.createElement("span");
  time.className = "log__time";
  time.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const body = document.createElement("span");
  body.className = "log__text";
  body.dataset.sourceText = text;
  body.textContent = translateStoryText(text, currentLanguage);
  line.appendChild(time);
  line.appendChild(body);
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
let interceptLogInterval = 0;
let interceptLogVisible = false;

function syncInterceptLogInterval() {
  const shouldUpdate = interceptLogVisible && !document.hidden;
  if (shouldUpdate && !interceptLogInterval) {
    interceptLogInterval = window.setInterval(pushRandomLog, 4200);
  } else if (!shouldUpdate && interceptLogInterval) {
    window.clearInterval(interceptLogInterval);
    interceptLogInterval = 0;
  }
}

if ("IntersectionObserver" in window) {
  const logObserver = new IntersectionObserver(([entry]) => {
    interceptLogVisible = entry.isIntersecting;
    syncInterceptLogInterval();
  });
  logObserver.observe(logEl);
} else {
  interceptLogVisible = true;
  syncInterceptLogInterval();
}
document.addEventListener("visibilitychange", syncInterceptLogInterval);

/* ---------------- Network visualization (canvas) ---------------- */
const canvas = $("#net-canvas");
let ctx = null;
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
  ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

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
let networkFrame = 0;
let networkVisible = false;
let networkLastFrameTime = 0;
const mobileCanvasViewport = window.matchMedia("(pointer: coarse), (max-width: 860px)");
let networkFrameInterval = mobileCanvasViewport.matches ? 1000 / 40 : 1000 / 60;

mobileCanvasViewport.addEventListener("change", () => {
  networkFrameInterval = mobileCanvasViewport.matches ? 1000 / 40 : 1000 / 60;
});

const HUB_HIT = 26;
const NODE_HIT = 24; /* generous radius for touch */

function scheduleNetworkFrame() {
  if (!networkVisible || document.hidden || networkFrame) return;
  networkFrame = requestAnimationFrame(drawNetwork);
}

function drawNetwork(ts) {
  networkFrame = 0;
  if (!networkVisible || document.hidden) return;
  if (ts - networkLastFrameTime < networkFrameInterval) {
    scheduleNetworkFrame();
    return;
  }
  const frameScale = networkLastFrameTime
    ? Math.min((ts - networkLastFrameTime) / (1000 / 60), 2)
    : 1;
  networkLastFrameTime = ts;

  if (!ctx || width <= 0 || height <= 0 || canvas.width <= 0 || canvas.height <= 0) {
    scheduleNetworkFrame();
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
  hubPulse += 0.03 * frameScale;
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
    pk.t += pk.speed * frameScale;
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

  scheduleNetworkFrame();
}

if ("IntersectionObserver" in window) {
  const networkObserver = new IntersectionObserver(([entry]) => {
    networkVisible = entry.isIntersecting;
    if (networkVisible) {
      resizeCanvas();
      scheduleNetworkFrame();
    } else if (networkFrame) {
      cancelAnimationFrame(networkFrame);
      networkFrame = 0;
    }
  }, { rootMargin: "80px" });
  networkObserver.observe(canvas);
} else {
  networkVisible = true;
  resizeCanvas();
  scheduleNetworkFrame();
}

window.addEventListener("resize", () => {
  if (networkVisible) resizeCanvas();
}, { passive: true });

document.addEventListener("visibilitychange", () => {
  if (document.hidden && networkFrame) {
    cancelAnimationFrame(networkFrame);
    networkFrame = 0;
  } else {
    scheduleNetworkFrame();
  }
});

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
const connectionAudioStatus = $("#connection-audio-status");
const connectionAudioRetry = $("#connection-audio-retry");
const connectionAudioEnable = $("#connection-audio-enable");
const connectBtn = $("#connect-btn");
const disconnectBtn = $("#disconnect-btn");
const serverAbortBtn = $("#server-abort-btn");
const serverNewGameBtn = $("#server-new-game-btn");
const serverSoundToggle = $("#server-sound-toggle");
const serverMotionToggle = $("#server-motion-toggle");
const modalClose = $("#modal-close");
const personalPhotoModal = $("#personal-photo-modal");
const personalPhotoClose = $("#personal-photo-close");
const personalPhotoCloseBtn = $("#personal-photo-close-btn");
const personalTerminalLines = $("#personal-terminal-lines");
const personalTerminalCursor = $("#personal-terminal-cursor");
const personalTerminalActions = $("#personal-terminal-actions");
const personalPhotoRevealBtn = $("#personal-photo-reveal-btn");
const personalPhotoViewer = $("#personal-photo-viewer");
const personalViewerClose = $("#personal-viewer-close");
const personalViewerCloseBtn = $("#personal-viewer-close-btn");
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
const traceCommandButton = document.querySelector('[data-terminal-command="TRACE"]');
const serverStoryChoices = $("#server-story-choices");
const documentArchive = $("#document-archive");
const documentArchiveList = $("#document-archive-list");
const fileManagerItems = $("#file-manager-items");
const fileManagerBreadcrumbs = $("#file-manager-breadcrumbs");
const fileManagerUp = $("#file-manager-up");
const fileManagerStatus = $("#file-manager-status");
const documentArchiveSearch = $("#document-archive-search");
const documentArchiveCount = $("#document-archive-count");
const documentArchiveClose = $("#document-archive-close");
const archiveDocumentViewer = $("#archive-document-viewer");
const archiveViewerApp = $("#archive-viewer-app");
const archiveViewerTitle = $("#archive-viewer-title");
const archiveViewerMeta = $("#archive-viewer-meta");
const archiveViewerContent = $("#archive-viewer-content");
const archiveViewerStoryActions = $("#archive-viewer-story-actions");
const archiveViewerClose = $("#archive-viewer-close");
const serverCamera = $("#server-camera");
const serverTutorial = $("#server-tutorial");
const serverGameplay = $("#server-gameplay");
const startInvestigationBtn = $("#start-investigation-btn");
const serverChapter = $("#server-chapter");
const serverObjective = $("#server-objective");
const serverTaskCount = $("#server-task-count");
const serverTaskList = $("#server-investigation-task-list");
const serverClueCount = $("#server-clue-count");
const serverClueList = $("#server-clue-list");
const serverEvidenceCount = $("#server-evidence-count");
const serverEvidenceList = $("#server-evidence-list");
const serverChoiceHistory = $("#server-choice-history-text");
const serverTraceMap = $("#server-trace-map");
const serverTraceDestination = $("#server-trace-destination");
const serverWorkspaceNav = $("#server-workspace-nav");
const workspacePanels = new Map(
  [...document.querySelectorAll("[data-workspace-panel]")].map((panel) => [panel.dataset.workspacePanel, panel]),
);
const workspaceTabs = [...document.querySelectorAll("[data-workspace-tab]")];
const workspaceBackButton = $("#workspace-back");
const recordingList = $("#server-recording-list");
const recordingsCatalog = $("#server-recordings-catalog");
const videoRecordingList = $("#server-video-recording-list");
const videoViewer = $("#server-video-viewer");
const videoViewerBackButton = $("#server-video-viewer-back");
const videoViewerTitle = $("#server-video-viewer-title");
const videoViewerFilename = $("#server-video-viewer-filename");
const videoViewerStatus = $("#server-video-viewer-status");
const videoPlayer = $("#server-video-player");
const videoPlayButton = $("#server-video-play");
const videoPauseButton = $("#server-video-pause");
const videoSeekBackButton = $("#server-video-seek-back");
const videoSeekForwardButton = $("#server-video-seek-forward");
const videoFullscreenButton = $("#server-video-fullscreen");
const videoSeekInput = $("#server-video-seek");
const videoTimeReadout = $("#server-video-time");
const audioRecordingList = $("#server-audio-recording-list");
const signalCameraSelect = $("#signal-camera-select");
const signalFrequency = $("#signal-frequency");
const signalFrequencyValue = $("#signal-frequency-value");
const signalGain = $("#signal-gain");
const signalGainValue = $("#signal-gain-value");
const signalLockButton = $("#signal-lock-button");
const signalStatus = $("#signal-status");
const signalSearchFeedback = $("#signal-search-feedback");
const signalPreview = $("#signal-preview");
const signalPreviewImage = $("#signal-preview-image");
const signalPreviewReveal = $("#signal-preview-reveal");
const signalPreviewReadout = $("#signal-preview-readout");
const transmissionList = $("#transmission-list");
const transmissionDetail = $("#transmission-detail");
const transmissionUnreadCount = $("#transmission-unread-count");
const cameraBankStatuses = {
  "01": $("#camera-bank-status-01"),
  "02": $("#camera-bank-status-02"),
  "03": $("#camera-bank-status-03"),
};
const cameraBankSelect03 = $("#camera-bank-select-03");
const anomalyLog = $("#workspace-anomaly-log");
const anomalyCount = $("#workspace-anomaly-count");
const systemReadout = $("#workspace-system-readout");
const trackingProgressStatus = $("#workspace-progress-status");
const serverTrackingPanel = $("#server-tracking-panel");
const investigationPuzzlePanel = $("#investigation-puzzles");
const investigationPuzzleList = $("#investigation-puzzle-list");
const investigationPuzzleCount = $("#investigation-puzzles-count");
const serverSystemPanel = $("#server-system-panel");
const transmissionTerminalPanel = $(".transmission-console__terminal");
const serverQuickCommands = $(".server-interface__quick-commands");
const serverStoryHud = $(".server-interface__story-hud");
const serverInvestigation = $(".server-interface__investigation");
const serverClueTracker = $(".server-interface__clue-tracker");
const serverEvidenceTracker = $(".server-interface__evidence-tracker");
const serverChoiceHistoryPanel = $("#server-choice-history");
const serverPrivacyPanel = $(".server-interface__privacy");
let activeWorkspaceTab = "cameras";
let workspaceHistory = [];
let fileManagerFolder = [];
let selectedArchiveId = null;
let selectedArchiveAt = 0;
let archiveViewerLoadToken = 0;
let activeArchiveDocumentId = null;
let openTransmissionId = null;
let cameraReturnTab = null;
let activeRecordingPlayback = null;
let liveSpectrumSession = null;
let spectrumErrorId = null;
let puzzleFeedback = null;
const spectrumAnalyzer = createAudioSpectrumAnalyzer();
let activeVideoPlayback = null;
let selectedVideoRecording = null;
const archiveRecordingVolumes = new Map();
const DEFAULT_ARCHIVE_RECORDING_VOLUME = 0.58;
let archiveSoundscapeSuspended = false;
let audioRecordingErrorId = null;
let cameraResumeAfterTabReturn = false;
let offCameraAlertTimer = null;
const offCameraEventsSeen = new Set();
const offCameraVisualsSeen = new Set();
let offCameraVisualTimer = null;
let activeOffCameraVisualId = null;
let anomalyEventCount = 0;
const serverCameraTitle = $("#server-camera-title");
const serverCameraVisit = $("#server-camera-visit");
const serverCameraStage = $("#server-camera-stage");
const serverCameraImage = $("#server-camera-image");
const serverCameraGlitchBar = $("#server-camera-glitch-bar");
const cameraLayerGroups = {
  "01": $("#cctv-layers-01"),
  "02": $("#cctv-layers-02"),
  "03": $("#cctv-layers-03"),
};
const serverCameraMediaStatus = $("#server-camera-media-status");
const serverCameraTimestamp = $("#server-camera-timestamp");
const serverCameraSignal = $("#server-camera-signal");
const serverCameraFrame = $("#server-camera-frame");
const camera03ScareOverlay = $("#camera03-scare-overlay");
const camera03ScareImage = $("#camera03-scare-image");
const serverCameraScreen = $("#server-camera-screen");
const cameraSelect03 = $("#camera-select-03");
const cameraPlayBtn = $("#camera-play-btn");
const cameraPauseBtn = $("#camera-pause-btn");
const cameraReplayBtn = $("#camera-replay-btn");
const cameraCloseBtn = $("#camera-close-btn");
const serverEnding = $("#server-ending");
const serverEndingTitle = $("#server-ending-title");
const serverEndingCopy = $("#server-ending-copy");
const endingNewGameBtn = $("#ending-new-game-btn");
const serverEndingArt = $("#server-ending-art");
const endingAfterword = $("#server-ending-afterword");
const serverEndingEvidence = $("#server-ending-evidence");
const cctvAnimator = createCctvAnimator();
const camera01MonitorInterference = createCameraMonitorInterference({
  targets: cameraLayerGroups["01"]?.querySelectorAll(".cctv-cam01-crt") ?? [],
});

let connecting = false;
let connected = false;
let sequenceTimers = [];
let currentStoryActions = [];
let archiveVisible = false;
let currentModalStatusKey = "modal.connecting";
let connectionAudioStatusKey = null;
let activeCameraJumpSfx = null;
setLocalizedText(statusText, "UNKNOWN_NODE_57 — SIGNAL PRESENT");
setLocalizedText(warningText, "UNAUTHORIZED CONNECTION DETECTED");
const loadedStory = loadStoryState();
let serverStoryState = loadedStory.state;
let storyPersistenceAvailable = loadedStory.available;
let storySaveCorrupted = loadedStory.corrupted;
let storySaveRevision = loadedStory.revision;
const loadedConsole = loadConsoleState();
let consoleState = loadedConsole.state;
let consoleSaveAvailable = loadedConsole.available;
consoleState.anomalies
  .map((event) => event.id)
  .filter((id) => /^CAM0[123]:off-camera-visit-[12]$/.test(id))
  .forEach((id) => offCameraEventsSeen.add(id));
let analyticsTaskStates = new Map(
  getInvestigationTasks(serverStoryState).map((task) => [task.id, task.status]),
);
let activeCameraFeed = null;
const anomalyEventIdsSeen = new Set(
  consoleState.anomalies
    .filter((event) => event.source === "camera")
    .map((event) => event.id.match(/^CAM0[123]:(0[123]-v[12]-[a-z0-9-]+)$/)?.[1])
    .filter(Boolean),
);
const SIGNAL_CAMERA_IMAGES = {
  "01": cameraOneScene.src,
  "02": cameraTwoScene.src,
  "03": cameraThreeScene.src,
};
const SIGNAL_LABELS = {
  "01": ["THE CORRIDOR HUM HIDES A SECOND FOOTSTEP.", "KORİDOR UĞULTUSU İKİNCİ BİR AYAK SESİNİ GİZLİYOR."],
  "02": ["THE HANDRAIL REFLECTION RETURNS A SIGNAL THE CAMERA DID NOT RECORD.", "KORKULUK YANSIMASI KAMERANIN KAYDETMEDİĞİ BİR SİNYALİ GERİ VERİYOR."],
  "03": ["A VOICE ANSWERS FROM THE UNASSIGNED BUFFER.", "KAYITSIZ ÖNBELLEKTEN BİR SES YANIT VERİYOR."],
};
const SIGNAL_TIMES = { "01": "03:51:12", "02": "03:14:32", "03": "03:22:52" };
const AUDIO_RECORDING_KEYS = AUDIO_RECORDINGS.map(({ id }) => id);
const signalNoiseReadings = new Map();

function persistConsoleState() {
  consoleSaveAvailable = saveConsoleState(consoleState);
  if (systemReadout) renderSystemReadout();
  return consoleSaveAvailable;
}

function addConsoleAnomaly(event) {
  consoleState = recordConsoleAnomaly(consoleState, event);
  persistConsoleState();
  renderAnomalyRegister();
  renderTrackingPanel();
  renderTransmissionList();
}

function updateWorkspaceBackButton() {
  if (!workspaceBackButton) return;
  const canGoBack = Boolean(
    archiveDocumentViewer && !archiveDocumentViewer.hidden
    || openTransmissionId
    || fileManagerFolder.length
    || activeCameraFeed
    || workspaceHistory.length
    || activeWorkspaceTab !== "cameras",
  );
  workspaceBackButton.hidden = !canGoBack;
}

function relocateWorkspaceElements() {
  const panel = (name) => workspacePanels.get(name);
  panel("cameras")?.append(serverCamera);
  panel("files")?.append(documentArchive);
  document.body.append(archiveDocumentViewer);
  panel("tracking")?.append(
    serverStoryHud,
    serverInvestigation,
    serverClueTracker,
    serverEvidenceTracker,
    serverChoiceHistoryPanel,
    serverTraceMap,
  );
  panel("tracking")?.append(
    serverEnding,
    serverSystemPanel,
    transmissionTerminalPanel,
    serverPrivacyPanel,
  );
  transmissionTerminalPanel?.append(serverTerminal, serverQuickCommands, serverTerminalForm);
}

function setWorkspaceTab(name, { focus = false, resumeCamera = true } = {}) {
  if (!workspacePanels.has(name)) return;
  if (activeWorkspaceTab === "recordings" && name !== "recordings") {
    if (videoViewer && !videoViewer.hidden) closeVideoRecordingViewer({ focusFile: false });
    else pauseVideoRecordingPlayback({ reset: true });
    stopAudioRecordingPlayback();
  }
  if (activeWorkspaceTab === "cameras" && name !== "cameras" && activeCameraFeed) {
    clearOffCameraVisualReveal();
    const playback = cctvAnimator.getState();
    cameraResumeAfterTabReturn = playback.active && !playback.paused;
    if (cameraResumeAfterTabReturn) cctvAnimator.pause();
    if (offCameraAlertTimer !== null) {
      window.clearTimeout(offCameraAlertTimer);
      offCameraAlertTimer = null;
    }
    soundtrack.setCameraAmbience(null);
    soundtrack.stopSfx([
      "cameraSwitch",
      "cameraMalfunction",
      "camera03Jumpscare",
      "openingJumpscare",
      "endingJumpscare",
      "anomalyFootsteps",
      "anomalyMetallic",
      "anomalyRadioWhisper",
      "systemAlert",
    ]);
    activeCameraJumpSfx = null;
  } else if (activeWorkspaceTab !== "cameras" && name === "cameras" && activeCameraFeed) {
    if (resumeCamera) {
      soundtrack.setCameraAmbience(activeCameraFeed.id);
      if (cameraResumeAfterTabReturn) cctvAnimator.resume();
    }
    cameraResumeAfterTabReturn = false;
  }
  activeWorkspaceTab = name;
  serverInterface.dataset.activeTab = name;
  for (const [panelName, panel] of workspacePanels) {
    panel.hidden = panelName !== name;
  }
  for (const tab of workspaceTabs) {
    const selected = tab.dataset.workspaceTab === name;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  if (name === "files" && serverStoryState.gameStarted && !archiveVisible) {
    archiveVisible = true;
    archiveDocumentViewer.hidden = true;
    documentArchive.hidden = false;
    documentArchiveSearch.value = "";
    fileManagerFolder = [];
    selectedArchiveId = null;
    renderDocumentArchive();
  }
  if (name === "anomalies") renderAnomalyRegister();
  if (name === "tracking") renderTrackingPanel();
  if (name === "recordings") renderRecordingList();
  if (name === "signal") updateSignalConsole();
  if (name === "signal") renderTransmissionList();
  updateWorkspaceBackButton();
  syncCamera01MonitorInterference();
  if (focus) {
    workspaceTabs.find((tab) => tab.dataset.workspaceTab === name)?.focus();
  }
}

function navigateWorkspaceTab(name, options = {}) {
  if (name !== activeWorkspaceTab) {
    workspaceHistory.push(activeWorkspaceTab);
    if (workspaceHistory.length > 20) workspaceHistory.shift();
  }
  setWorkspaceTab(name, options);
}

function navigateBack() {
  if (videoViewer && !videoViewer.hidden) {
    closeVideoRecordingViewer();
    return;
  }
  if (archiveDocumentViewer && !archiveDocumentViewer.hidden) {
    closeArchiveDocument();
    return;
  }
  if (openTransmissionId) {
    closeTransmissionDetail();
    return;
  }
  if (activeWorkspaceTab === "files" && fileManagerFolder.length) {
    fileManagerFolder.pop();
    selectedArchiveId = null;
    renderDocumentArchive();
    updateWorkspaceBackButton();
    return;
  }
  if (activeWorkspaceTab === "files" && archiveVisible && documentArchive && !documentArchive.hidden) {
    archiveVisible = false;
    documentArchive.hidden = true;
    renderServerChoices(currentStoryActions);
  }
  if (activeCameraFeed) {
    const returnTab = cameraReturnTab;
    cameraReturnTab = null;
    closeCameraFeed();
    if (returnTab && workspacePanels.has(returnTab)) {
      setWorkspaceTab(returnTab);
    }
    return;
  }
  const previous = workspaceHistory.pop();
  setWorkspaceTab(previous && workspacePanels.has(previous) ? previous : "cameras");
}

function appendAnomalyLog(cameraId, label, timestamp = "03:17:00", anomalyId = `event-${Date.now()}`) {
  addConsoleAnomaly({
    id: `CAM${cameraId}:${String(anomalyId).replace(/[^A-Za-z0-9_-]/g, "-")}`,
    cameraId,
    date: "2026-11-04",
    timestamp,
    label,
    source: "camera",
  });
}

function renderAnomalyRegister() {
  if (!anomalyLog) return;
  anomalyLog.replaceChildren();
  const events = [...consoleState.anomalies].sort((a, b) => b.number - a.number);
  if (anomalyCount) {
    anomalyCount.textContent = t(events.length === 1 ? "server.discoveredEvent" : "server.discoveredEvents", currentLanguage, { count: events.length });
  }
  if (!events.length) {
    const empty = document.createElement("li");
    empty.className = "server-anomaly-log__empty";
    empty.textContent = t("server.noEvents", currentLanguage);
    anomalyLog.appendChild(empty);
    return;
  }
  events.forEach((event) => {
    const item = document.createElement("li");
    item.className = "server-anomaly-log__entry";
    item.dataset.camera = event.cameraId;
    const heading = document.createElement("div");
    heading.className = "server-anomaly-log__heading";
    const code = document.createElement("strong");
    code.textContent = `ANOM-${String(event.number).padStart(3, "0")}`;
    const status = document.createElement("b");
    status.textContent = t("server.discovered", currentLanguage);
    heading.append(code, status);
    const detail = document.createElement("p");
    detail.textContent = `${event.date} ${event.timestamp} // CAM_${event.cameraId} // ${translateStoryText(canonicalizeStoryText(event.label), currentLanguage)}`;
    const source = document.createElement("small");
    source.textContent = t(event.source === "signal" ? "server.signalRecovery" : "server.cctvRecording", currentLanguage);
    const open = document.createElement("button");
    open.type = "button";
    open.className = "btn btn--ghost";
    open.dataset.openCamera = event.cameraId;
    open.textContent = t("server.openRecording", currentLanguage, { camera: event.cameraId });
    item.append(heading, detail, source, open);
    anomalyLog.appendChild(item);
  });
}

function renderSystemReadout() {
  if (!systemReadout) return;
  const values = [
    ["tracking.storySave", storyPersistenceAvailable ? t("tracking.localAvailable", currentLanguage) : t("tracking.localUnavailable", currentLanguage)],
    ["tracking.consoleSave", consoleSaveAvailable ? t("tracking.localAvailable", currentLanguage) : t("tracking.localUnavailable", currentLanguage)],
    ["tracking.chapter", `${getCurrentChapter(serverStoryState).number} / 5`],
    ["tracking.cameraVisits", `${Object.values(serverStoryState.cameraVisitCounts).reduce((sum, count) => sum + count, 0)} / 6`],
    ["tracking.evidence", `${serverStoryState.cameraEvidence.length} / ${CAMERA_EVIDENCE_DEFINITIONS.length}`],
    ["tracking.audio", serverSoundToggle?.getAttribute("aria-pressed") === "true" ? t("tracking.enabled", currentLanguage) : t("tracking.muted", currentLanguage)],
    ["tracking.ending", serverStoryState.ending ? translateStoryText(serverStoryState.ending, currentLanguage) : t("tracking.unresolved", currentLanguage)],
  ];
  systemReadout.replaceChildren();
  values.forEach(([label, value]) => {
    const term = document.createElement("dt");
    term.textContent = t(label, currentLanguage);
    const description = document.createElement("dd");
    description.textContent = value;
    systemReadout.append(term, description);
  });
  if (trackingProgressStatus) {
    trackingProgressStatus.textContent = storyPersistenceAvailable
      ? t("tracking.saveVerified", currentLanguage)
      : t("tracking.saveUnavailable", currentLanguage);
  }
}

function renderTrackingPanel() {
  renderSystemReadout();
  if (!serverTrackingPanel) return;
  serverTrackingPanel.replaceChildren();
  const latestByCamera = new Map();
  consoleState.anomalies.forEach((event) => {
    const previous = latestByCamera.get(event.cameraId);
    if (!previous || event.number > previous.number) latestByCamera.set(event.cameraId, event);
  });
  const trackers = [
    { cameraId: "01", id: "corridor-shadow", titleKey: "tracking.entity01", condition: serverStoryState.cameraViews.includes("01"), defaultTime: "03:51:02" },
    { cameraId: "02", id: "stairwell-reflection", titleKey: "tracking.entity02", condition: serverStoryState.cameraViews.includes("02"), defaultTime: "03:14:27" },
    { cameraId: "03", id: "unknown-entity", titleKey: "tracking.entity03", condition: serverStoryState.cameraViews.includes("03"), defaultTime: "03:22:45" },
  ];
  const visible = trackers.filter((entity) => entity.condition);
  if (!visible.length) {
    const empty = document.createElement("p");
    empty.className = "tracking-empty";
    empty.textContent = t("tracking.noSignatures", currentLanguage);
    serverTrackingPanel.appendChild(empty);
  }
  visible.forEach((entity) => {
    const event = latestByCamera.get(entity.cameraId);
    const evidence = [...serverStoryState.cameraEvidenceRecords].reverse()
      .find((record) => record.cameraId === entity.cameraId);
    const card = document.createElement("article");
    card.className = `tracking-card tracking-card--cam${entity.cameraId}`;
    card.dataset.entity = entity.id;
    const header = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = t(entity.titleKey, currentLanguage);
    const status = document.createElement("span");
    status.textContent = t(entity.cameraId === "03" && serverStoryState.camera03ScarePlayed
      ? "tracking.contact"
      : "tracking.tracked", currentLanguage);
    header.append(title, status);
    const lastSeen = document.createElement("p");
    lastSeen.textContent = t("tracking.lastSeen", currentLanguage, {
      camera: entity.cameraId,
      date: `${event?.date ?? "2026-11-04"} ${event?.timestamp ?? evidence?.timestamp ?? entity.defaultTime}`,
    });
    const lastSignal = document.createElement("p");
    lastSignal.textContent = event
      ? t("tracking.signalStatus", currentLanguage, {
        status: t(event.source === "signal" ? "tracking.signalCarrier" : "tracking.signalAnomaly", currentLanguage),
      })
      : t("tracking.visit", currentLanguage, { count: serverStoryState.cameraVisitCounts[entity.cameraId] });
    const open = document.createElement("button");
    open.type = "button";
    open.className = "btn btn--ghost";
    open.dataset.openCamera = entity.cameraId;
    open.textContent = t("tracking.viewCamera", currentLanguage, { camera: entity.cameraId });
    card.append(header, lastSeen, lastSignal, open);
    serverTrackingPanel.appendChild(card);
  });
}

function renderRecordingList() {
  if (!recordingList) return;
  recordingList.replaceChildren();
  renderVideoRecordingList();
  const cameraNames = {
    "01": "workspace.camera01",
    "02": "workspace.camera02",
    "03": "workspace.camera03",
  };
  for (const id of ["01", "02", "03"]) {
    const visits = serverStoryState.cameraVisitCounts[id];
    const locked = id === "03" && !canOpenCamera03(serverStoryState);
    const card = document.createElement("article");
    card.className = "server-recording-card";
    card.dataset.camera = id;
    const header = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = `CAM_${id}`;
    const status = document.createElement("span");
    status.textContent = locked
      ? t("recordings.sealed", currentLanguage)
      : t("recordings.visits", currentLanguage, { count: visits });
    header.append(title, status);
    const place = document.createElement("p");
    place.textContent = t(cameraNames[id], currentLanguage);
    const recordingTime = document.createElement("p");
    recordingTime.className = "server-recording-card__time";
    recordingTime.textContent = `2026-11-04 // ${CAMERA_SCENES[id].timestamp}`;
    const meter = document.createElement("div");
    meter.className = "server-recording-card__meter";
    meter.setAttribute("aria-label", t("recordings.visitsAria", currentLanguage, { count: visits }));
    for (let visit = 0; visit < 2; visit += 1) {
      const segment = document.createElement("i");
      segment.classList.toggle("is-complete", visit < visits);
      meter.appendChild(segment);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--ghost";
    button.dataset.terminalCommand = `CAMERA ${id}`;
    button.disabled = locked;
    button.textContent = locked
      ? t("recordings.lockedReadMirror", currentLanguage)
      : t(visits ? "recordings.reopenRecording" : "recordings.openRecording", currentLanguage);
    card.append(header, place, recordingTime, meter, button);
    recordingList.appendChild(card);
  }
  updateCameraBankStatus();
  renderAudioRecordingList();
}

function renderVideoRecordingList() {
  if (!videoRecordingList) return;
  videoRecordingList.replaceChildren();
  for (const recording of VIDEO_RECORDINGS) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "video-file-row";
    row.dataset.openVideo = recording.id;
    row.setAttribute("aria-label", t("recordings.openFile", currentLanguage, { file: `${recording.fileName}, MP4, ${formatVideoTime(recording.durationSeconds)}` }));

    const icon = document.createElement("span");
    icon.className = "video-file-row__icon";
    icon.setAttribute("aria-hidden", "true");
    const identity = document.createElement("span");
    identity.className = "video-file-row__identity";
    const fileName = document.createElement("strong");
    fileName.textContent = recording.fileName;
    const title = document.createElement("small");
    title.textContent = recording.title;
    identity.append(fileName, title);
    const extension = document.createElement("span");
    extension.className = "video-file-row__extension";
    extension.textContent = "MP4";
    const duration = document.createElement("span");
    duration.className = "video-file-row__duration";
    duration.textContent = formatVideoTime(recording.durationSeconds);
    row.append(icon, identity, extension, duration);
    videoRecordingList.appendChild(row);
  }
}

function formatVideoTime(value) {
  const seconds = Math.max(0, Math.round(Number(value) || 0));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function updateVideoViewerControls() {
  if (!videoPlayer) return;
  const ready = Number.isFinite(videoPlayer.duration) && videoPlayer.duration > 0;
  if (videoSeekInput) {
    videoSeekInput.disabled = !ready;
    videoSeekInput.max = ready ? String(videoPlayer.duration) : "0";
  }
  if (videoPlayButton) videoPlayButton.disabled = !ready || !videoPlayer.paused;
  if (videoPauseButton) videoPauseButton.disabled = !ready || videoPlayer.paused;
  for (const button of [videoSeekBackButton, videoSeekForwardButton, videoFullscreenButton]) {
    if (button) button.disabled = !ready;
  }
}

function updateVideoViewerProgress() {
  if (!videoPlayer || !videoTimeReadout) return;
  const duration = Number.isFinite(videoPlayer.duration) ? videoPlayer.duration : 0;
  const current = Number.isFinite(videoPlayer.currentTime) ? videoPlayer.currentTime : 0;
  videoTimeReadout.textContent = `${formatVideoTime(current)} / ${formatVideoTime(duration)}`;
  if (videoSeekInput && duration > 0) videoSeekInput.value = String(Math.min(current, duration));
}

function openVideoRecording(recordingId) {
  const recording = VIDEO_RECORDINGS.find((entry) => entry.id === recordingId);
  if (!recording || !videoPlayer || !videoViewer || !recordingsCatalog) return;
  if (activeRecordingPlayback) stopAudioRecordingPlayback();
  if (activeVideoPlayback) pauseVideoRecordingPlayback({ reset: true });

  selectedVideoRecording = recording;
  videoViewerTitle.textContent = recording.title;
  videoViewerFilename.textContent = `${recording.fileName} // MP4`;
  videoViewerStatus.textContent = t("recordings.loading", currentLanguage);
  videoTimeReadout.textContent = `00:00 / ${formatVideoTime(recording.durationSeconds)}`;
  videoSeekInput.value = "0";
  recordingsCatalog.hidden = true;
  videoViewer.hidden = false;
  document.body.classList.add("server-video-open");
  videoPlayer.volume = 0.7;
  videoPlayer.preload = "metadata";
  videoPlayer.removeAttribute("src");
  videoPlayer.load();
  videoPlayer.src = recording.src;
  videoPlayer.load();
  updateVideoViewerControls();
  updateWorkspaceBackButton();
  videoViewerBackButton?.focus();
}

function closeVideoRecordingViewer({ focusFile = true } = {}) {
  if (!videoViewer || videoViewer.hidden) return;
  const previousId = selectedVideoRecording?.id;
  if (videoPlayer) {
    if (activeVideoPlayback === videoPlayer) {
      pauseVideoRecordingPlayback({ reset: true });
    } else {
      videoPlayer.pause();
      try {
        videoPlayer.currentTime = 0;
      } catch {
        // A file can be closed before its metadata has loaded.
      }
    }
    videoPlayer.removeAttribute("src");
    videoPlayer.load();
  }
  if (archiveSoundscapeSuspended) {
    if (soundEnabled) {
      soundtrack.resume();
      resumeArchiveSoundscape();
    } else {
      archiveSoundscapeSuspended = false;
    }
  }
  activeVideoPlayback = null;
  selectedVideoRecording = null;
  videoViewer.hidden = true;
  document.body.classList.remove("server-video-open");
  recordingsCatalog.hidden = false;
  videoViewerStatus.textContent = t("recordings.noFileOpen", currentLanguage);
  videoViewerFilename.textContent = "";
  videoTimeReadout.textContent = "00:00 / 00:00";
  videoSeekInput.value = "0";
  updateVideoViewerControls();
  updateWorkspaceBackButton();
  if (focusFile && previousId) {
    videoRecordingList.querySelector(`[data-open-video="${previousId}"]`)?.focus();
  }
}

function resumeArchiveSoundscape() {
  if (!archiveSoundscapeSuspended) return;
  archiveSoundscapeSuspended = false;
  if (!soundEnabled) return;
  const scene = serverInterface.hidden
    ? (connecting ? "connecting" : "opening")
    : ENDING_AUDIO_SCENES[serverStoryState.ending] ?? `chapter-${getCurrentChapter(serverStoryState).number}`;
  horrorAudio.setScene(scene === "connecting" ? "opening" : scene);
  horrorAudio.resume();
}

function stopAudioRecordingPlayback({ resumeSoundscape = true } = {}) {
  const playback = activeRecordingPlayback;
  spectrumAnalyzer.stop();
  liveSpectrumSession = null;
  if (playback?.audio && playback.listeners) {
    for (const [eventName, listener] of Object.entries(playback.listeners)) {
      playback.audio.removeEventListener(eventName, listener);
    }
  }
  soundtrack.stopRecording(playback?.id ?? null, { resumeScene: resumeSoundscape });
  soundtrack.stopSfx(AUDIO_RECORDING_KEYS);
  activeRecordingPlayback = null;
  if (resumeSoundscape) resumeArchiveSoundscape();
  if (audioRecordingList) renderAudioRecordingList();
}

function pauseVideoRecordingPlayback({ resumeSoundscape = true, reset = false } = {}) {
  const playback = activeVideoPlayback;
  activeVideoPlayback = null;
  if (playback && !playback.paused) playback.pause();
  if (reset && playback) {
    try {
      playback.currentTime = 0;
    } catch {
      // Metadata may not be available yet.
    }
  }
  if (resumeSoundscape && playback && soundEnabled) {
    soundtrack.resume();
    resumeArchiveSoundscape();
  }
  updateVideoViewerControls();
}

function activateVideoRecording(video) {
  if (!videoRecordingList || !selectedVideoRecording) return;
  activeVideoPlayback = video;
  if (activeRecordingPlayback) stopAudioRecordingPlayback({ resumeSoundscape: false });
  archiveSoundscapeSuspended = true;
  horrorAudio.suspend();
  soundtrack.suspend();
  videoViewerStatus.textContent = t("recordings.playingVideo", currentLanguage);
  updateVideoViewerControls();
}

function finishVideoRecording(video) {
  if (activeVideoPlayback !== video) return;
  activeVideoPlayback = null;
  if (soundEnabled) {
    soundtrack.resume();
    resumeArchiveSoundscape();
  } else {
    archiveSoundscapeSuspended = false;
  }
  videoViewerStatus.textContent = t(video.ended ? "recordings.playbackComplete" : "recordings.pausedVideo", currentLanguage);
  updateVideoViewerControls();
}

async function playSelectedVideo() {
  if (!selectedVideoRecording || !videoPlayer) return;
  videoViewerStatus.textContent = t("recordings.startingVideo", currentLanguage);
  try {
    await videoPlayer.play();
  } catch (error) {
    videoViewerStatus.textContent = t("recordings.playbackBlocked", currentLanguage, {
      reason: error?.name ?? t("recordings.retry", currentLanguage),
    });
    updateVideoViewerControls();
  }
}

function seekSelectedVideo(offset) {
  if (!videoPlayer || !Number.isFinite(videoPlayer.duration)) return;
  videoPlayer.currentTime = Math.max(0, Math.min(videoPlayer.duration, videoPlayer.currentTime + offset));
  updateVideoViewerProgress();
}

async function enterVideoFullscreen() {
  if (!videoPlayer || !selectedVideoRecording) return;
  try {
    if (typeof videoPlayer.requestFullscreen === "function") {
      await videoPlayer.requestFullscreen();
    } else if (typeof videoPlayer.webkitEnterFullscreen === "function") {
      videoPlayer.webkitEnterFullscreen();
    } else {
      throw new Error("Fullscreen is unavailable");
    }
  } catch {
    videoViewerStatus.textContent = t("recordings.fullscreenUnavailable", currentLanguage);
  }
}

function openTransmissionDetail(id) {
  const message = getTransmissionMessages(serverStoryState, consoleState).find((entry) => entry.id === id);
  if (!message) return;
  openTransmissionId = id;
  consoleState = recordTransmissionRead(consoleState, id);
  persistConsoleState();
  renderTransmissionList();
  updateWorkspaceBackButton();
}

function closeTransmissionDetail() {
  openTransmissionId = null;
  renderTransmissionList();
  updateWorkspaceBackButton();
}

function renderTransmissionList() {
  if (!transmissionList || !transmissionDetail) return;
  const messages = getTransmissionMessages(serverStoryState, consoleState);
  const unread = messages.filter((message) => !message.read).length;
  if (transmissionUnreadCount) {
    transmissionUnreadCount.hidden = unread === 0;
    transmissionUnreadCount.textContent = String(unread);
  }
  transmissionList.replaceChildren();
  messages.forEach((message) => {
    const item = document.createElement("li");
    item.className = `transmission-list__item${message.read ? " is-read" : " is-unread"}`;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.transmissionId = message.id;
    const status = document.createElement("span");
    status.textContent = t(message.read ? "archive.status.read" : "archive.status.unread", currentLanguage);
    const title = document.createElement("strong");
    title.textContent = translateTransmissionTitle(message.title, currentLanguage);
    const time = document.createElement("small");
    time.textContent = `2026-11-04 // ${message.timestamp}`;
    button.append(status, title, time);
    item.appendChild(button);
    transmissionList.appendChild(item);
  });
  const selected = messages.find((message) => message.id === openTransmissionId);
  transmissionDetail.hidden = !selected;
  transmissionList.hidden = Boolean(selected);
  if (selected) {
    transmissionDetail.replaceChildren();
    const title = document.createElement("h3");
    title.textContent = translateTransmissionTitle(selected.title, currentLanguage);
    const metadata = document.createElement("p");
    metadata.textContent = `2026-11-04 ${selected.timestamp} // ${t("recordings.sourceUnverified", currentLanguage)}`;
    const body = document.createElement("p");
    body.textContent = selected.body[currentLanguage === "tr" ? 0 : 1];
    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn btn--ghost";
    close.dataset.closeTransmission = "true";
    close.textContent = t("recordings.closeMessage", currentLanguage);
    transmissionDetail.append(title, metadata, body, close);
  }
}

function updateSignalConsole() {
  if (!signalCameraSelect || !signalFrequency || !signalGain || !signalPreview) return;
  const cameraId = signalCameraSelect.value;
  const frequency = Number(signalFrequency.value);
  const gain = Number(signalGain.value);
  const locked = consoleState.signalFindings.includes(cameraId);
  const visited = serverStoryState.cameraViews.includes(cameraId);
  const carrierReady = visited && isSignalCarrierLocked(cameraId, frequency, gain);
  const noise = getSignalNoise(cameraId, frequency, gain, locked);
  signalFrequencyValue.textContent = `${frequency} kHz`;
  signalGainValue.textContent = `${gain}%`;
  signalPreviewReadout.textContent = t("workspace.signalPreviewReadout", currentLanguage, {
    camera: cameraId,
    frequency,
    noise,
  });
  if (signalPreviewImage.dataset.camera !== cameraId) {
    signalPreviewImage.src = SIGNAL_CAMERA_IMAGES[cameraId];
    signalPreviewImage.dataset.camera = cameraId;
  }
  signalPreview.dataset.state = locked ? "locked" : carrierReady ? "carrier-ready" : visited ? "searching" : "sealed";
  signalPreview.style.setProperty("--signal-noise", `${noise}%`);
  signalPreview.style.setProperty("--signal-noise-opacity", String((noise / 115).toFixed(2)));
  signalPreviewImage.style.filter = locked
    ? "grayscale(.2) contrast(1.35) brightness(1.08)"
    : !visited
      ? "grayscale(1) brightness(.16)"
      : `grayscale(.65) contrast(${(0.82 + (100 - noise) / 240).toFixed(2)}) brightness(${(0.54 + (100 - noise) / 210).toFixed(2)})`;
  if (signalPreviewReveal) {
    signalPreviewReveal.hidden = !locked;
    signalPreviewReveal.textContent = locked
      ? SIGNAL_CHANNELS[cameraId].reveal[currentLanguage === "tr" ? 0 : 1]
      : "";
  }
  if (signalStatus) {
     signalStatus.textContent = t(locked
       ? "workspace.carrierArchived"
       : !visited
         ? "workspace.noCarrierBeforeTuning"
         : carrierReady
           ? "workspace.carrierStable"
           : "workspace.searchingCarrier", currentLanguage, { camera: cameraId });
  }
  if (signalSearchFeedback) {
    const previousNoise = signalNoiseReadings.get(cameraId);
    const feedbackKey = !visited
      ? "workspace.signalFeedback.adjust"
      : locked
      ? "workspace.signalFeedback.stable"
      : getSignalTuningFeedback(cameraId, frequency, gain, previousNoise);
    signalSearchFeedback.textContent = t(feedbackKey, currentLanguage);
    if (visited && !locked) signalNoiseReadings.set(cameraId, noise);
  }
  if (signalLockButton) {
    signalLockButton.disabled = !visited || locked;
     signalLockButton.textContent = t(locked ? "workspace.frameRecovered" : "workspace.lockCarrier", currentLanguage);
  }
  if (serverCameraStage?.dataset.tunerCamera && serverCameraStage.dataset.tunerCamera !== cameraId) {
    serverCameraStage.removeAttribute("data-tuner-state");
    serverCameraStage.removeAttribute("data-tuner-camera");
    serverCameraStage.style.removeProperty("--signal-noise");
  }
  if (serverCameraStage && activeCameraFeed?.id === cameraId) {
    serverCameraStage.dataset.tunerCamera = cameraId;
    serverCameraStage.dataset.tunerState = locked ? "locked" : carrierReady ? "ready" : "searching";
    serverCameraStage.style.setProperty("--signal-noise", `${noise}%`);
  }
}

function lockSignalCarrier() {
  const cameraId = signalCameraSelect?.value;
  const frequency = Number(signalFrequency?.value);
  const gain = Number(signalGain?.value);
  if (!cameraId || !serverStoryState.cameraViews.includes(cameraId)) {
    updateSignalConsole();
    return;
  }
  if (!isSignalCarrierLocked(cameraId, frequency, gain)) {
    if (signalStatus) signalStatus.textContent = t("workspace.carrierLost", currentLanguage);
    soundtrack.playSfx("cameraMalfunction", { gain: 0.42, cooldownMs: 300 });
    signalPreview?.classList.remove("signal-console__preview--miss");
    void signalPreview?.offsetWidth;
    signalPreview?.classList.add("signal-console__preview--miss");
    window.setTimeout(() => signalPreview?.classList.remove("signal-console__preview--miss"), 460);
    return;
  }
  if (consoleState.signalFindings.includes(cameraId)) return;
  const definition = SIGNAL_CHANNELS[cameraId];
  consoleState = recordSignalFinding(consoleState, cameraId);
  serverStoryState = recordInvestigationCarrierLock(serverStoryState, cameraId, frequency, gain);
  persistStoryState();
  renderInvestigationPuzzlePanel();
  addConsoleAnomaly({
    id: `CAM${cameraId}:${definition.anomalyId}`,
    cameraId,
    date: "2026-11-04",
    timestamp: SIGNAL_TIMES[cameraId],
    label: SIGNAL_LABELS[cameraId][0],
    source: "signal",
  });
  void analytics.trackEventOnce(`anomaly_discovered:${cameraId}:${definition.anomalyId}`, "anomaly_discovered", {
    camera_id: cameraId,
    anomaly_id: definition.anomalyId,
    visit_level: serverStoryState.cameraVisitCounts[cameraId] === 1 ? "SUSPICIOUS" : "CRITICAL",
  });
  soundtrack.playSfx("systemAlert", { gain: 0.42, cooldownMs: 200 });
  updateSignalConsole();
}

function renderAudioRecordingList() {
  if (!audioRecordingList) return;
  audioRecordingList.replaceChildren();
  const recordings = getAvailableAudioRecordings(serverStoryState, consoleState);
  recordings.forEach((recording) => {
    const isActive = activeRecordingPlayback?.id === recording.id;
    const card = document.createElement("article");
    card.className = "server-audio-recording";
    card.dataset.recording = recording.id;
    card.dataset.locked = String(!recording.unlocked);
    const heading = document.createElement("h4");
    heading.textContent = translateAudioRecordingTitle(recording.id, recording.title, currentLanguage);
    const meta = document.createElement("p");
    meta.textContent = recording.id.startsWith("ORIGINAL-AUD-")
      ? `${t("recordings.sourceOriginal", currentLanguage)} // ${t("recordings.originalFile", currentLanguage)}`
      : `${translateStoryText(recording.source, currentLanguage)} // ${recording.date} ${recording.timestamp}`;
    const status = document.createElement("span");
    status.className = "server-audio-recording__status";
    if (!recording.unlocked) {
      status.textContent = t("recordings.audioSealed", currentLanguage);
    } else if (audioRecordingErrorId === recording.id) {
      status.textContent = t("recordings.audioUnavailable", currentLanguage);
    } else if (isActive) {
      status.textContent = t(activeRecordingPlayback.status === "paused" ? "recordings.audioPaused" : "recordings.audioPlaying", currentLanguage);
    } else {
      status.textContent = t(recording.listened ? "recordings.audioListened" : "recordings.audioRecovered", currentLanguage);
    }

    const top = document.createElement("div");
    top.className = "server-audio-recording__top";
    const identity = document.createElement("span");
    identity.className = "server-audio-recording__identity";
    identity.textContent = recording.id;
    top.append(identity, status);

    const duration = document.createElement("span");
    duration.className = "server-audio-recording__duration";
    duration.textContent = `${formatAudioTime(recording.durationSeconds)} // ${t("recordings.monoMp3", currentLanguage)}`;

    const progress = document.createElement("progress");
    progress.className = "server-audio-recording__progress";
    progress.max = recording.durationSeconds;
    progress.value = isActive ? Math.min(activeRecordingPlayback.audio.currentTime || 0, recording.durationSeconds) : 0;
    progress.dataset.audioProgress = recording.id;
    progress.setAttribute("aria-label", `${recording.id} ${t("recordings.progress", currentLanguage)}`);

    const timer = document.createElement("span");
    timer.className = "server-audio-recording__timer";
    timer.dataset.audioTimer = recording.id;
    timer.textContent = `${formatAudioTime(isActive ? activeRecordingPlayback.audio.currentTime : 0)} / ${formatAudioTime(recording.durationSeconds)}`;

    const volumeLabel = document.createElement("label");
    volumeLabel.className = "server-audio-recording__volume";
    const volumeText = document.createElement("span");
    volumeText.textContent = t("recordings.playbackLevel", currentLanguage);
    const volume = document.createElement("input");
    volume.type = "range";
    volume.min = "0";
    volume.max = "1";
    volume.step = "0.01";
    volume.value = String(getArchiveRecordingVolume(recording.id));
    volume.dataset.audioRecordingVolume = recording.id;
    volume.setAttribute("aria-label", `${translateAudioRecordingTitle(recording.id, recording.title, currentLanguage)} ${t("recordings.playbackVolume", currentLanguage)}`);
    volumeLabel.append(volumeText, volume);

    const controls = document.createElement("div");
    controls.className = "server-audio-recording__controls";
    const makeControl = (action, label, disabled = false) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn--ghost";
      button.dataset.audioRecording = recording.id;
      button.dataset.audioAction = action;
      button.disabled = !recording.unlocked || disabled;
      const controlKey = {
        PLAY: "recordings.play",
        RESUME: "recordings.resume",
        PAUSE: "recordings.pause",
        STOP: "recordings.stop",
        REPLAY: "recordings.replay",
      }[label] ?? label;
      button.textContent = t(controlKey, currentLanguage);
      return button;
    };
    controls.append(
      makeControl("play", isActive && activeRecordingPlayback.status === "paused" ? "RESUME" : "PLAY", isActive && activeRecordingPlayback.status === "playing"),
      makeControl("pause", "PAUSE", !isActive || activeRecordingPlayback.status !== "playing"),
      makeControl("stop", "STOP", !isActive),
      makeControl("replay", "REPLAY"),
    );

    const spectrumPanel = document.createElement("section");
    spectrumPanel.className = "audio-spectrum";
    spectrumPanel.setAttribute("aria-label", t("recordings.spectrumTitle", currentLanguage));
    spectrumPanel.dataset.spectrumRecording = recording.id;
    const spectrumHeading = document.createElement("h5");
    spectrumHeading.textContent = t("recordings.spectrumTitle", currentLanguage);
    const spectrumBars = document.createElement("div");
    spectrumBars.className = "audio-spectrum__bars";
    spectrumBars.setAttribute("role", "img");
    spectrumBars.setAttribute("aria-label", t("recordings.spectrumIdle", currentLanguage));
    for (let index = 0; index < 32; index += 1) {
      const bar = document.createElement("i");
      bar.className = "audio-spectrum__bar";
      bar.style.height = "4%";
      spectrumBars.appendChild(bar);
    }
    const spectrumReadout = document.createElement("output");
    spectrumReadout.className = "audio-spectrum__readout";
    spectrumReadout.dataset.spectrumReadout = recording.id;
    const savedSample = serverStoryState.investigationPuzzles.audioSpectrumSamples
      .find((sample) => sample.recordingId === recording.id);
    if (spectrumErrorId === recording.id) {
      spectrumReadout.textContent = t("recordings.spectrumUnavailable", currentLanguage);
    } else if (liveSpectrumSession?.recordingId === recording.id && liveSpectrumSession.latestPeakHz > 0) {
      spectrumReadout.textContent = t("recordings.spectrumPeak", currentLanguage, {
        frequency: liveSpectrumSession.latestPeakHz,
      });
    } else if (savedSample) {
      spectrumReadout.textContent = `${t("recordings.spectrumSaved", currentLanguage)} // ${t("recordings.spectrumPeak", currentLanguage, { frequency: savedSample.peakHz })}`;
    } else {
      spectrumReadout.textContent = t("recordings.spectrumIdle", currentLanguage);
    }
    const spectrumControls = document.createElement("div");
    spectrumControls.className = "audio-spectrum__controls";
    const analyze = document.createElement("button");
    analyze.type = "button";
    analyze.className = "btn btn--ghost";
    analyze.dataset.audioSpectrum = recording.id;
    analyze.dataset.spectrumAction = "toggle";
    analyze.disabled = !recording.unlocked || !isActive || activeRecordingPlayback.status !== "playing";
    analyze.textContent = t(
      liveSpectrumSession?.recordingId === recording.id
        ? "recordings.spectrumStop"
        : "recordings.spectrumAnalyze",
      currentLanguage,
    );
    const saveSample = document.createElement("button");
    saveSample.type = "button";
    saveSample.className = "btn btn--ghost";
    saveSample.dataset.audioSpectrum = recording.id;
    saveSample.dataset.spectrumAction = "save";
    saveSample.disabled = !liveSpectrumSession
      || liveSpectrumSession.recordingId !== recording.id
      || !liveSpectrumSession.latestPeakHz
      || activeRecordingPlayback.audio.currentTime - liveSpectrumSession.startedAt < 2.5
      || Boolean(savedSample);
    saveSample.textContent = savedSample
      ? t("recordings.spectrumSaved", currentLanguage)
      : t("recordings.spectrumSave", currentLanguage);
    const spectrumNote = document.createElement("p");
    spectrumNote.className = "audio-spectrum__note";
    spectrumNote.textContent = t("recordings.spectrumIdle", currentLanguage);
    spectrumControls.append(analyze, saveSample);
    spectrumPanel.append(spectrumHeading, spectrumBars, spectrumReadout, spectrumControls, spectrumNote);

    card.append(top, heading, meta, duration, progress, timer, volumeLabel, controls, spectrumPanel);
    audioRecordingList.appendChild(card);
  });
  if (liveSpectrumSession?.summary) {
    updateLiveSpectrumReadout(liveSpectrumSession.recordingId, liveSpectrumSession.summary);
  }
}

function updateLiveSpectrumReadout(recordingId, summary) {
  const card = audioRecordingList?.querySelector(`[data-spectrum-recording="${recordingId}"]`);
  if (!card) return;
  const bars = card.querySelectorAll(".audio-spectrum__bar");
  summary.bars.forEach((level, index) => {
    if (bars[index]) bars[index].style.height = `${Math.max(4, level * 100)}%`;
  });
  const readout = card.querySelector(`[data-spectrum-readout="${recordingId}"]`);
  if (readout) {
    readout.textContent = summary.peakHz
      ? t("recordings.spectrumPeak", currentLanguage, { frequency: summary.peakHz })
      : t("recordings.spectrumNoPeak", currentLanguage);
  }
  const image = card.querySelector(".audio-spectrum__bars");
  image?.setAttribute("aria-label", summary.peakHz
    ? t("recordings.spectrumPeak", currentLanguage, { frequency: summary.peakHz })
    : t("recordings.spectrumNoPeak", currentLanguage));
  const saveButton = card.querySelector('[data-spectrum-action="save"]');
  const alreadySaved = serverStoryState.investigationPuzzles.audioSpectrumSamples
    .some((sample) => sample.recordingId === recordingId);
  if (saveButton) {
    saveButton.disabled = !summary.peakHz
      || !activeRecordingPlayback
      || activeRecordingPlayback.id !== recordingId
      || activeRecordingPlayback.audio.currentTime - liveSpectrumSession.startedAt < 2.5
      || alreadySaved;
  }
  const note = card.querySelector(".audio-spectrum__note");
  if (note) {
    const elapsed = activeRecordingPlayback?.id === recordingId
      ? activeRecordingPlayback.audio.currentTime - liveSpectrumSession.startedAt
      : 0;
    note.textContent = elapsed < 2.5
      ? t("recordings.spectrumNeedTime", currentLanguage)
      : t("recordings.spectrumIdle", currentLanguage);
  }
}

async function toggleLiveSpectrum(recordingId) {
  const playback = activeRecordingPlayback;
  if (!playback || playback.id !== recordingId || playback.status !== "playing") return;
  if (liveSpectrumSession?.recordingId === recordingId) {
    spectrumAnalyzer.stop();
    liveSpectrumSession = null;
    renderAudioRecordingList();
    return;
  }
  spectrumAnalyzer.stop();
  liveSpectrumSession = {
    recordingId,
    playback,
    startedAt: playback.audio.currentTime || 0,
    latestPeakHz: 0,
    summary: null,
  };
  spectrumErrorId = null;
  try {
    await spectrumAnalyzer.start(playback.audio, (summary) => {
      if (liveSpectrumSession?.playback !== playback) return;
      liveSpectrumSession.latestPeakHz = summary.peakHz;
      liveSpectrumSession.summary = summary;
      updateLiveSpectrumReadout(recordingId, summary);
    });
    renderAudioRecordingList();
  } catch {
    spectrumAnalyzer.stop();
    liveSpectrumSession = null;
    spectrumErrorId = recordingId;
    renderAudioRecordingList();
  }
}

function saveLiveSpectrumSample(recordingId) {
  const session = liveSpectrumSession;
  const playback = activeRecordingPlayback;
  if (!session || !playback || session.recordingId !== recordingId || session.playback !== playback) return;
  const playbackSeconds = (playback.audio.currentTime || 0) - session.startedAt;
  const alreadySaved = serverStoryState.investigationPuzzles.audioSpectrumSamples
    .some((sample) => sample.recordingId === recordingId);
  if (playbackSeconds < 2.5 || !session.latestPeakHz || alreadySaved) return;
  const nextState = recordInvestigationSpectrumSample(serverStoryState, {
    recordingId,
    peakHz: session.latestPeakHz,
    playbackSeconds,
  });
  serverStoryState = nextState;
  persistStoryState();
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine(t("recordings.spectrumSaveFailed", currentLanguage), "red");
  }
  renderAudioRecordingList();
  renderInvestigationPuzzlePanel();
  renderEnding();
}

function getArchiveRecordingVolume(recordingId) {
  return archiveRecordingVolumes.get(recordingId) ?? DEFAULT_ARCHIVE_RECORDING_VOLUME;
}

function formatAudioTime(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function startAudioRecordingPlayback(recording) {
  if (activeVideoPlayback) {
    pauseVideoRecordingPlayback({ resumeSoundscape: false, reset: true });
    if (soundEnabled) soundtrack.resume();
  }
  if (!soundEnabled) setSoundEnabled(true, { feedback: false });
  archiveSoundscapeSuspended = true;
  horrorAudio.suspend();
  audioRecordingErrorId = null;
  const audio = soundtrack.playRecording(recording.id, { src: recording.src, gain: getArchiveRecordingVolume(recording.id) });
  if (!audio) {
    audioRecordingErrorId = recording.id;
    resumeArchiveSoundscape();
    renderAudioRecordingList();
    return false;
  }

  const playback = { id: recording.id, audio, status: "playing", listeners: {} };
  const onPlaying = () => {
    if (activeRecordingPlayback !== playback) return;
    playback.status = "playing";
    if (!consoleState.playedAudioRecordings.includes(recording.id)) {
      consoleState = recordAudioRecordingPlayed(consoleState, recording.id);
      persistConsoleState();
      analytics.trackEvent("audio_recording_played", { recording_id: recording.id });
    }
    renderAudioRecordingList();
  };
  const onPause = () => {
    if (activeRecordingPlayback !== playback || audio.ended) return;
    if (liveSpectrumSession?.playback === playback) {
      spectrumAnalyzer.stop();
      liveSpectrumSession = null;
    }
    playback.status = "paused";
    renderAudioRecordingList();
  };
  const onTimeUpdate = () => {
    if (activeRecordingPlayback !== playback) return;
    const progress = audioRecordingList?.querySelector(`[data-audio-progress="${recording.id}"]`);
    const timer = audioRecordingList?.querySelector(`[data-audio-timer="${recording.id}"]`);
    const current = audio.currentTime || 0;
    if (progress) progress.value = Math.min(current, recording.durationSeconds);
    if (timer) timer.textContent = `${formatAudioTime(current)} / ${formatAudioTime(recording.durationSeconds)}`;
  };
  const onEnded = () => {
    if (activeRecordingPlayback !== playback) return;
    stopAudioRecordingPlayback();
  };
  const onError = () => {
    if (activeRecordingPlayback !== playback) return;
    audioRecordingErrorId = recording.id;
    stopAudioRecordingPlayback();
    renderAudioRecordingList();
  };
  playback.listeners = { playing: onPlaying, pause: onPause, timeupdate: onTimeUpdate, ended: onEnded, error: onError };
  for (const [eventName, listener] of Object.entries(playback.listeners)) {
    audio.addEventListener(eventName, listener);
  }
  activeRecordingPlayback = playback;
  renderAudioRecordingList();
  return true;
}

function handleAudioRecording(recordingId, action) {
  const recording = getAvailableAudioRecordings(serverStoryState, consoleState)
    .find((entry) => entry.id === recordingId);
  if (!recording?.unlocked) return;
  if (action === "play" || action === "replay") {
    void spectrumAnalyzer.resumePlaybackContext().catch(() => {});
  }

  if (action === "pause") {
    if (activeRecordingPlayback?.id !== recordingId) return;
    if (soundtrack.pauseRecording(recordingId)) {
      activeRecordingPlayback.status = "paused";
      renderAudioRecordingList();
    }
    return;
  }

  if (action === "stop") {
    if (activeRecordingPlayback?.id === recordingId) stopAudioRecordingPlayback();
    return;
  }

  if (action === "play" && activeRecordingPlayback?.id === recordingId) {
    if (activeRecordingPlayback.status === "paused" && soundtrack.resumeRecording(recordingId)) {
      activeRecordingPlayback.status = "playing";
      renderAudioRecordingList();
    }
    return;
  }

  if (action === "replay" && activeRecordingPlayback?.id === recordingId) {
    if (soundtrack.replayRecording(recordingId, { src: recording.src, gain: getArchiveRecordingVolume(recordingId) })) {
      activeRecordingPlayback.status = "playing";
      renderAudioRecordingList();
    }
    return;
  }

  if (activeRecordingPlayback) {
    stopAudioRecordingPlayback({ resumeSoundscape: false });
  }
  startAudioRecordingPlayback(recording);
}
function updateCameraBankStatus() {
  for (const id of ["01", "02", "03"]) {
    const count = serverStoryState.cameraVisitCounts[id];
    const status = cameraBankStatuses[id];
    if (status) {
    status.textContent = id === "03" && !canOpenCamera03(serverStoryState)
        ? t("server.sealed", currentLanguage)
        : count === 0
          ? t("server.notVisited", currentLanguage)
          : t("server.visitStatus", currentLanguage, { count: `0${count}` });
    }
  }
}

function scheduleOffCameraAlert(activeCameraId) {
  if (offCameraAlertTimer !== null) window.clearTimeout(offCameraAlertTimer);
  const candidates = ["01", "02", "03"].filter((id) =>
    id !== activeCameraId
    && serverStoryState.cameraVisitCounts[id] > 0
    && !offCameraEventsSeen.has(`CAM${id}:off-camera-visit-${serverStoryState.cameraVisitCounts[id]}`),
  );
  if (!candidates.length) return;
  const backgroundId = candidates[Math.floor(Math.random() * candidates.length)];
  const visit = serverStoryState.cameraVisitCounts[backgroundId];
  const eventId = `CAM${backgroundId}:off-camera-visit-${visit}`;
  const messages = {
    "01": "BACKGROUND MOTION // SERVICE DOOR POSITION CHANGED WHILE THE FEED WAS UNOBSERVED.",
    "02": "BACKGROUND ALERT // B1 LANDING LIGHTS DROPPED OUT WHILE THE FEED WAS UNOBSERVED.",
    "03": "BACKGROUND ALERT // UNKNOWN SOURCE SIGNAL LOST WHILE THE FEED WAS UNOBSERVED.",
  };
  const sounds = { "01": "anomalyFootsteps", "02": "cameraMalfunction", "03": "anomalyRadioWhisper" };
  offCameraAlertTimer = window.setTimeout(() => {
    offCameraAlertTimer = null;
    if (!activeCameraFeed || activeCameraFeed.id !== activeCameraId || serverCamera.hidden || activeWorkspaceTab !== "cameras") return;
    offCameraEventsSeen.add(eventId);
    const message = messages[backgroundId];
    appendAnomalyLog(backgroundId, message, serverCameraTimestamp?.textContent ?? "--:--:--", `off-camera-visit-${visit}`);
    appendServerTerminalLine(message, "red");
    soundtrack.playSfx(sounds[backgroundId], { gain: 0.34, cooldownMs: 450 });
  }, 2200);
}

function clearOffCameraVisualReveal({ markSeen = false } = {}) {
  if (offCameraVisualTimer !== null) {
    window.clearTimeout(offCameraVisualTimer);
    offCameraVisualTimer = null;
  }
  if (markSeen && activeOffCameraVisualId) {
    offCameraVisualsSeen.add(activeOffCameraVisualId);
  }
  activeOffCameraVisualId = null;
  serverCameraStage?.removeAttribute("data-off-camera-reveal");
}

function playPendingOffCameraVisualReveal(cameraId) {
  const event = [...consoleState.anomalies]
    .sort((a, b) => b.number - a.number)
    .find((entry) => entry.cameraId === cameraId
      && /^CAM0[123]:off-camera-visit-[12]$/.test(entry.id)
      && !offCameraVisualsSeen.has(entry.id));
  if (!event || !serverCameraStage) return;
  const reveal = {
    "01": "corridor-door",
    "02": "landing-lights",
    "03": "yard-reflection",
  }[cameraId];
  if (!reveal) return;
  clearOffCameraVisualReveal();
  activeOffCameraVisualId = event.id;
  serverCameraStage.dataset.offCameraReveal = reveal;
  offCameraVisualTimer = window.setTimeout(() => {
    offCameraVisualTimer = null;
    clearOffCameraVisualReveal({ markSeen: true });
  }, 1800);
}

relocateWorkspaceElements();
setWorkspaceTab("cameras");

const CAMERA_SCENES = {
  "01": {
    displayTitle: "CAM_01 // SERVICE CORRIDOR",
    image: cameraOneScene,
    width: cameraOneScene.width,
    height: cameraOneScene.height,
    alt: "Fictional CCTV view of a dark access tunnel and hub with monitors",
    scareAlert: "CAM_01 // A THREATENING SILHOUETTE HOLDS AT THE FAR END OF THE CORRIDOR.",
    timestamp: "03:51:02",
    signal: "61%",
    clue: "MOTION ALERT // THE FIGURE IS CLOSER THAN THE LAST FRAME.",
  },
  "02": {
    displayTitle: "CAM_02 // B1 STAIRWELL",
    image: cameraTwoScene,
    width: cameraTwoScene.width,
    height: cameraTwoScene.height,
    alt: "Fictional CCTV view of the B1 stairwell",
    scareAlert: "CAM_02 // ELECTRICAL ARC DETECTED ABOVE THE ACCESS LANDING.",
    timestamp: "03:14:27",
    signal: "38%",
    clue: "FRAME CORRUPTION // A SECOND STAIRWELL APPEARS IN THE HANDRAIL REFLECTION.",
  },
  "03": {
    displayTitle: "CAM_03 // WAREHOUSE YARD",
    image: cameraThreeScene,
    width: 1200,
    height: 900,
    alt: "Fictional animated CCTV view of the green night-vision industrial warehouse yard with hanging chains",
    scareAlert: "CAM_03 // UNKNOWN ENTITY BREACH // PLAYBACK RECOVERED.",
    timestamp: "03:22:45",
    signal: "14%",
    clue: "UNASSIGNED SOURCE // ONE OF THE FACES IS MOUTHING YOUR LAST CHOICE.",
  },
};

const CAMERA_EVIDENCE_DETAILS = {
  "01": {
    evidenceId: "CAM01_RELOCATED_SHADOW",
    taskKey: "server.cameraTask.01",
    foundKey: "server.cameraEvidence.01",
  },
  "02": {
    evidenceId: "CAM02_FALSE_REFLECTION",
    taskKey: "server.cameraTask.02",
    foundKey: "server.cameraEvidence.02",
  },
  "03": {
    evidenceId: "CAM03_POSITION_SHIFT",
    taskKey: "server.cameraTask.03",
    foundKey: "server.cameraEvidence.03",
    contactEvidenceId: "CAM03_ENTITY_CONTACT",
    contactFoundKey: "server.cameraEvidence.contact",
  },
};
const CAMERA_EVENT_SFX = {
  "01": {
    light: "cameraMalfunction",
    shadow: "anomalyFootsteps",
    environment: "anomalyMetallic",
    silhouette: "anomalyFootsteps",
  },
  "02": {
    light: "systemAlert",
    signal: "cameraMalfunction",
    environment: "anomalyRadioWhisper",
    reflection: "anomalyMetallic",
    silhouette: "anomalyRadioWhisper",
  },
  "03": {
    environment: "cameraMalfunction",
    reflection: "anomalyMetallic",
    creature: "anomalyRadioWhisper",
    signal: "cameraMalfunction",
  },
};
const CAMERA_PEAK_JUMPSCARE_SFX = {
  "01": { anomalyId: "01-v2-silhouette", sfx: "anomalyFootsteps" },
  "02": { anomalyId: "02-v2-silhouette", sfx: "anomalyRadioWhisper" },
};
const CCTV_SFX_PRELOAD_KEYS = [...new Set([
  ...Object.values(CAMERA_EVENT_SFX).flatMap((events) => Object.values(events)),
  ...Object.values(CAMERA_PEAK_JUMPSCARE_SFX).map(({ sfx }) => sfx),
  "camera03Jumpscare",
])];

function preloadCameraSoundEffects() {
  return soundtrack.preloadSfx(CCTV_SFX_PRELOAD_KEYS).then((results) => {
    const failed = results.filter((result) => !result.ok);
    if (failed.length) console.error("CCTV audio failed to preload", failed);
    return results;
  });
}

const ENDING_PRESENTATIONS = {
  "RESCUE NISA": {
    title: "server.ending.title.rescue",
    copy: "server.ending.copy.rescue",
    afterword: "server.ending.afterword.rescue",
  },
  "SHUT DOWN NODE": {
    title: "server.ending.title.shutdown",
    copy: "server.ending.copy.shutdown",
    afterword: "server.ending.afterword.shutdown",
  },
  "PUBLISH EVIDENCE": {
    title: "server.ending.title.publish",
    copy: "server.ending.copy.publish",
    afterword: "server.ending.afterword.publish",
  },
};
const ENDING_AUDIO_SCENES = {
  "RESCUE NISA": "ending-rescue",
  "SHUT DOWN NODE": "ending-shutdown",
  "PUBLISH EVIDENCE": "ending-publish",
};

function setLocalizedText(element, sourceText) {
  if (!element) return;
  delete element.dataset.i18n;
  element.dataset.sourceText = sourceText;
  element.textContent = translateStoryText(sourceText, currentLanguage);
}

function setLocalizedKey(element, key) {
  if (!element) return;
  delete element.dataset.sourceText;
  element.dataset.i18n = key;
  element.textContent = t(key, currentLanguage);
}

function updateCamera03Access() {
  const locked = !canOpenCamera03(serverStoryState);
  [cameraSelect03, cameraBankSelect03].forEach((button) => {
    if (!button) return;
    button.disabled = locked;
    button.title = t(locked ? "server.camera03Locked" : "server.cameraButton3", currentLanguage);
    button.setAttribute("aria-label", button.title);
  });
  updateCameraBankStatus();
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
  if (connectionAudioStatusKey && connectionAudioStatus) {
    connectionAudioStatus.textContent = t(connectionAudioStatusKey, currentLanguage);
  }
  updateSoundUi();
  updateMotionUi();
  renderStoryProgress();
  renderServerChoices(currentStoryActions);
  if (archiveVisible && !documentArchive.hidden) renderDocumentArchive();
  if (activeWorkspaceTab === "signal") renderTransmissionList();
  refreshCameraLanguage();
  updateAnalyticsConsentStatus();
  if (!archiveDocumentViewer.hidden && activeArchiveDocumentId) {
    const documentRecord = getArchiveDocument(activeArchiveDocumentId);
    if (documentRecord) {
      archiveViewerLoadToken += 1;
      archiveDocumentViewer.hidden = true;
      documentArchive.hidden = false;
      void openArchiveDocument(documentRecord);
    }
  }
}

function setLanguage(language) {
  if (!["tr", "en"].includes(language) || language === currentLanguage) return;
  currentLanguage = language;
  saveLanguage(currentLanguage);
  localizeDom(document, currentLanguage);
  updateUptime();
  updateLocalizedDynamicText();
  updateCamera03Access();
  if (archiveVisible) renderDocumentArchive();
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-language]");
  if (button) setLanguage(button.dataset.language);
});

function makePuzzleSelect(name, labelKey, options) {
  const label = document.createElement("label");
  label.className = "investigation-puzzle__field";
  const caption = document.createElement("span");
  caption.textContent = t(labelKey, currentLanguage);
  const select = document.createElement("select");
  select.name = name;
  select.required = true;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = t("puzzles.option.choose", currentLanguage);
  placeholder.disabled = true;
  placeholder.selected = true;
  select.appendChild(placeholder);
  options.forEach(({ value, key }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = t(key, currentLanguage);
    select.appendChild(option);
  });
  label.append(caption, select);
  return label;
}

function buildPuzzleFields(puzzleId) {
  const option = (value, key) => ({ value, key });
  const threeFourUnknown = [
    option("3", "puzzles.option.three"),
    option("4", "puzzles.option.four"),
    option("unknown", "puzzles.option.unknown"),
  ];
  if (puzzleId === "personnelDiscrepancy") {
    return [
      makePuzzleSelect("departures", "puzzles.personnel.departures", threeFourUnknown),
      makePuzzleSelect("silhouettes", "puzzles.personnel.silhouettes", threeFourUnknown),
      makePuzzleSelect("credential", "puzzles.personnel.credential", [
        option("disabled-account", "puzzles.option.disabled"),
        option("active-account", "puzzles.option.enabled"),
      ]),
      makePuzzleSelect("identity", "puzzles.personnel.identity", [
        option("not-proven", "puzzles.option.notProven"),
        option("proven", "puzzles.option.proven"),
      ]),
    ];
  }
  if (puzzleId === "cameraOrder") {
    return [
      makePuzzleSelect("cam01", "puzzles.camera.cam01", [
        option("shadow-before-cart", "puzzles.option.shadowBeforeCart"),
        option("cart-before-shadow", "puzzles.option.cartBeforeShadow"),
      ]),
      makePuzzleSelect("cam02", "puzzles.camera.cam02", [
        option("reflection-before-shadow", "puzzles.option.reflectionBeforeShadow"),
        option("shadow-before-reflection", "puzzles.option.shadowBeforeReflection"),
      ]),
      makePuzzleSelect("clockBasis", "puzzles.camera.clockBasis", [
        option("within-feed-order", "puzzles.option.withinFeed"),
        option("raw-wall-clock", "puzzles.option.wallClock"),
      ]),
    ];
  }
  return [
    makePuzzleSelect("firstNode", "puzzles.route.firstNode", [
      option("node_57", "puzzles.option.node57"),
      option("archive_local", "puzzles.option.archiveLocal"),
      option("relay_ice_01", "puzzles.option.relayIce"),
    ]),
    makePuzzleSelect("mirrorSegment", "puzzles.route.segment", [
      option("mirror_segment_7", "puzzles.option.mirror7"),
      option("relay_ice_01", "puzzles.option.relayIce"),
      option("archive_local", "puzzles.option.archiveLocal"),
    ]),
    makePuzzleSelect("leavesArchive", "puzzles.route.leavesArchive", [
      option("no", "puzzles.option.no"),
      option("yes", "puzzles.option.yes"),
    ]),
    makePuzzleSelect("returnNode", "puzzles.route.returnNode", [
      option("node_57", "puzzles.option.node57"),
      option("archive_local", "puzzles.option.archiveLocal"),
      option("relay_ice_01", "puzzles.option.relayIce"),
    ]),
  ];
}

function renderInvestigationPuzzlePanel() {
  if (!investigationPuzzlePanel || !investigationPuzzleList) return;
  investigationPuzzlePanel.hidden = !serverStoryState.gameStarted;
  investigationPuzzleList.replaceChildren();
  if (!serverStoryState.gameStarted) return;
  const statuses = getInvestigationPuzzleStatuses(serverStoryState);
  const progress = getInvestigationPuzzleProgress(serverStoryState);
  const puzzleDefinitions = [
    {
      id: "personnelDiscrepancy",
      titleKey: "puzzles.personnel.title",
      promptKey: "puzzles.personnel.prompt",
    },
    {
      id: "cameraOrder",
      titleKey: "puzzles.camera.title",
      promptKey: "puzzles.camera.prompt",
    },
    {
      id: "routeLoop",
      titleKey: "puzzles.route.title",
      promptKey: "puzzles.route.prompt",
    },
    {
      id: "audioAnalysis",
      titleKey: "puzzles.audio.title",
      promptKey: "puzzles.audio.prompt",
      progressKey: "puzzles.audio.progress",
      completionKey: "puzzles.audio.complete",
      actionKey: "puzzles.audio.open",
      workspace: "recordings",
      progress: progress.audioAnalysis,
    },
    {
      id: "carrierTuning",
      titleKey: "puzzles.carrier.title",
      promptKey: "puzzles.carrier.prompt",
      progressKey: "puzzles.carrier.progress",
      completionKey: "puzzles.carrier.complete",
      actionKey: "puzzles.carrier.open",
      workspace: "signal",
      progress: progress.carrierTuning,
    },
  ];
  const solvedCount = puzzleDefinitions.filter(({ id }) => statuses[id] === "solved").length;
  if (investigationPuzzleCount) investigationPuzzleCount.textContent = `${solvedCount}/${puzzleDefinitions.length}`;

  puzzleDefinitions.forEach((definition) => {
    const status = statuses[definition.id];
    const card = document.createElement("article");
    card.className = "investigation-puzzle";
    card.dataset.puzzle = definition.id;
    card.dataset.status = status;
    const header = document.createElement("header");
    const title = document.createElement("h4");
    title.textContent = t(definition.titleKey, currentLanguage);
    const statusLabel = document.createElement("span");
    statusLabel.textContent = t(`puzzles.${status}`, currentLanguage);
    header.append(title, statusLabel);
    card.appendChild(header);
    if (status === "locked") {
      const locked = document.createElement("p");
      locked.textContent = t("puzzles.locked", currentLanguage);
      card.appendChild(locked);
    } else if (status === "solved") {
      const solved = document.createElement("p");
      solved.textContent = t("puzzles.solved", currentLanguage);
      card.appendChild(solved);
      if (definition.progress) {
        const detail = document.createElement("p");
        detail.textContent = t(definition.completionKey, currentLanguage);
        const count = document.createElement("p");
        count.textContent = t(definition.progressKey, currentLanguage, definition.progress);
        card.append(detail, count);
      }
    } else if (definition.workspace) {
      const prompt = document.createElement("p");
      prompt.textContent = t(definition.promptKey, currentLanguage);
      const count = document.createElement("p");
      count.textContent = t(definition.progressKey, currentLanguage, definition.progress);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "btn btn--ghost investigation-puzzle__action";
      open.dataset.openInvestigationWorkspace = definition.workspace;
      open.textContent = t(definition.actionKey, currentLanguage);
      card.append(prompt, count, open);
    } else {
      const prompt = document.createElement("p");
      prompt.textContent = t(definition.promptKey, currentLanguage);
      const form = document.createElement("form");
      form.dataset.investigationPuzzle = definition.id;
      form.className = "investigation-puzzle__form";
      buildPuzzleFields(definition.id).forEach((field) => form.appendChild(field));
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "btn btn--ghost";
      submit.textContent = t("puzzles.submit", currentLanguage);
      form.appendChild(submit);
      card.append(prompt, form);
      if (puzzleFeedback?.id === definition.id) {
        const feedback = document.createElement("p");
        feedback.className = "investigation-puzzle__feedback";
        feedback.setAttribute("role", "status");
        feedback.textContent = t(puzzleFeedback.key, currentLanguage);
        card.appendChild(feedback);
      }
    }
    investigationPuzzleList.appendChild(card);
  });
}

serverInterface.addEventListener("submit", (event) => {
  const form = event.target instanceof HTMLFormElement
    ? event.target.closest("[data-investigation-puzzle]")
    : null;
  if (!form) return;
  event.preventDefault();
  const answer = Object.fromEntries(new FormData(form).entries());
  const result = submitInvestigationPuzzleAnswer(
    serverStoryState,
    form.dataset.investigationPuzzle,
    answer,
  );
  if (result.solved) {
    serverStoryState = result.state;
    puzzleFeedback = null;
    persistStoryState();
    if (!result.alreadySolved) {
      appendServerTerminalLine(t("puzzles.recorded", currentLanguage), "green");
    }
  } else {
    puzzleFeedback = {
      id: form.dataset.investigationPuzzle,
      key: result.reason === "prerequisite" ? "puzzles.locked" : "puzzles.incorrect",
    };
  }
  renderStoryProgress();
});

function renderStoryProgress() {
  const chapter = getCurrentChapter(serverStoryState);
  updateCamera03Access();
  if (traceCommandButton) {
    traceCommandButton.disabled = !serverStoryState.gameStarted
      || !hasArchiveDocumentBeenRead(serverStoryState, "surveillance-log-004");
  }
  setLocalizedText(serverChapter, `CHAPTER ${chapter.number} // ${chapter.title}`);
  setLocalizedText(serverObjective, getNextObjective(serverStoryState));
  const tasks = getInvestigationTasks(serverStoryState);
  const nextTaskStates = new Map();
  tasks.forEach((task) => {
    const previousStatus = analyticsTaskStates.get(task.id);
    if (task.status === "complete" && previousStatus !== "complete") {
      void analytics.trackEventOnce(`mission_completed:${task.id}`, "mission_completed", { mission_id: task.id });
    }
    nextTaskStates.set(task.id, task.status);
  });
  analyticsTaskStates = nextTaskStates;
  const completeTasks = tasks.filter((task) => task.status === "complete").length;
  serverTaskCount.textContent = `${completeTasks}/${tasks.length}`;
  serverTaskList.replaceChildren();
  tasks.filter((task) => task.status !== "locked").forEach((task) => {
    const item = document.createElement("li");
    item.dataset.state = task.status;
    const status = t(`server.taskStatus.${task.status}`, currentLanguage);
    item.textContent = `${status} // ${t(task.titleKey, currentLanguage)}`;
    serverTaskList.appendChild(item);
  });
  serverClueCount.textContent = `${serverStoryState.storyClues.length}/${STORY_CLUES.length}`;
  serverClueList.replaceChildren();
  STORY_CLUES.forEach((clue) => {
    const item = document.createElement("li");
    const found = serverStoryState.storyClues.includes(clue.id);
    item.className = found ? "server-interface__clue--found" : "server-interface__clue--missing";
    item.textContent = `${translateStoryText(found ? "RECOVERED" : "UNRESOLVED", currentLanguage)} // ${translateStoryText(clue.label, currentLanguage)}`;
    serverClueList.appendChild(item);
  });
  const evidence = serverStoryState.cameraEvidenceRecords;
  serverEvidenceCount.textContent = `${evidence.length}/${CAMERA_EVIDENCE_DEFINITIONS.length}`;
  serverEvidenceList.replaceChildren();
  evidence.forEach((record) => {
    const item = document.createElement("li");
    item.textContent = `CAMERA ${record.cameraId} // ${record.timestamp} // ${t(record.labelKey, currentLanguage)}`;
    serverEvidenceList.appendChild(item);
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
  renderAnomalyRegister();
  renderTrackingPanel();
  renderRecordingList();
  updateCameraBankStatus();
  renderInvestigationPuzzlePanel();
  renderTransmissionList();
  updateSignalConsole();
  serverTutorial.hidden = serverStoryState.gameStarted;
  serverGameplay.hidden = !serverStoryState.gameStarted;
  renderEnding();
}

function renderEnding() {
  const ending = serverStoryState.ending;
  const presentation = ENDING_PRESENTATIONS[ending];
  if (!presentation) {
    serverEnding.hidden = true;
    serverEnding.removeAttribute("data-ending");
    serverEnding.classList.remove("server-interface__ending--arriving");
    serverEndingArt?.removeAttribute("data-ending");
    if (serverEndingEvidence) serverEndingEvidence.textContent = "";
    return;
  }
  const endingKey = ending.toLowerCase().replaceAll(" ", "-");
  const newlyShown = serverEnding.hidden;
  serverEnding.dataset.ending = endingKey;
  if (serverEndingArt) serverEndingArt.dataset.ending = endingKey;
  setLocalizedKey(serverEndingTitle, presentation.title);
  setLocalizedKey(serverEndingCopy, presentation.copy);
  setLocalizedKey(endingAfterword, presentation.afterword);
  if (serverEndingEvidence) {
    const evidence = getEndingEvidenceContext(serverStoryState);
    serverEndingEvidence.textContent = `${t("puzzles.endingEvidence", currentLanguage, evidence)} // ${t("puzzles.endingEvidenceNote", currentLanguage)}`;
  }
  serverEnding.hidden = false;
  if (newlyShown) serverEnding.classList.add("server-interface__ending--arriving");
  if (activeWorkspaceTab !== "tracking") setWorkspaceTab("tracking");
  if (newlyShown) serverEndingTitle.focus({ preventScroll: true });
}

function updateCameraVisitHud(feed) {
  if (!feed) return;
  const visits = Math.max(1, Number(feed.visitCount) || 1);
  const esc = getCameraEscalation(visits);
  const visitPadded = String(visits).padStart(2, "0");
  if (serverCameraVisit) {
    serverCameraVisit.textContent = `${t("server.cameraVisit", currentLanguage)} ${feed.id} — ${t("server.visitWord", currentLanguage)} ${visitPadded}`;
  }
  const baseSignal = CAMERA_PROFILES[feed.id]?.baseSignal ?? 50;
  const adjustedSignal = Math.max(6, baseSignal + esc.signalDelta);
  setLocalizedText(serverCameraSignal, `SIGNAL ${adjustedSignal}%`);
}

function refreshCameraLanguage() {
  if (!activeCameraFeed || serverCamera.hidden) return;
  const feed = activeCameraFeed;
  const scene = CAMERA_SCENES[feed.id];
  setLocalizedText(serverCameraTitle, scene.displayTitle);
  serverCameraImage.alt = translateStoryText(scene.alt, currentLanguage);
  updateCameraVisitHud(feed);
  updateCameraPlaybackControls();
}

function updateCameraPlaybackControls() {
  if (!cameraPlayBtn || !cameraPauseBtn) return;
  const state = cctvAnimator.getState();
  const isActive = Boolean(activeCameraFeed) && state.active;
  const isPaused = state.paused;
  setLocalizedKey(
    serverCameraMediaStatus,
    isActive && !isPaused ? "server.mediaAnimatedStatus" : "server.mediaPausedStatus",
  );
  const playLabel = isPaused ? "server.resume" : "server.play";
  cameraPlayBtn.hidden = false;
  cameraPauseBtn.hidden = false;
  cameraPlayBtn.disabled = !isActive || !isPaused;
  cameraPauseBtn.disabled = !isActive || isPaused;
  setLocalizedKey(cameraPlayBtn, playLabel);
  setLocalizedKey(cameraPauseBtn, "server.pause");
  cameraPlayBtn.setAttribute("aria-label", t(playLabel, currentLanguage));
  cameraPauseBtn.setAttribute("aria-label", t("server.pause", currentLanguage));
  cameraPlayBtn.title = t(playLabel, currentLanguage);
  cameraPauseBtn.title = t("server.pause", currentLanguage);
  if (serverCameraStage) {
    serverCameraStage.classList.toggle("cctv-stage--paused", !isActive || isPaused || document.hidden);
  }
  syncCamera01MonitorInterference();
}

function syncCamera01MonitorInterference() {
  const playback = cctvAnimator.getState();
  const shouldRun = activeCameraFeed?.id === "01"
    && activeWorkspaceTab === "cameras"
    && !serverCamera.hidden
    && playback.active
    && !playback.paused
    && !document.hidden
    && !motionReduced
    && !systemMotionReduced;
  if (shouldRun) camera01MonitorInterference.start();
  else camera01MonitorInterference.stop();
}

function clearCameraStageTransientClasses() {
  if (!serverCameraStage) return;
  serverCameraStage.classList.remove(
    "cctv-stage--glitch",
    "cctv-stage--glitch-heavy",
    "cctv-stage--freeze",
    "cctv-stage--scare-blackout",
    "cctv-stage--scare-reveal",
    "cctv-stage--paused",
  );
  serverCameraStage.removeAttribute("data-anomaly");
  serverCameraStage.removeAttribute("data-off-camera-reveal");
}

function hideCamera03ScareOverlay() {
  if (!camera03ScareOverlay) return;
  camera03ScareOverlay.hidden = true;
  camera03ScareOverlay.setAttribute("aria-hidden", "true");
  camera03ScareOverlay.dataset.phase = "idle";
}

function applyCameraGlitch({ active, topPercent, heightPx, intensity }) {
  if (!serverCameraStage || !serverCameraGlitchBar) return;
  if (!active) {
    serverCameraStage.classList.remove("cctv-stage--glitch", "cctv-stage--glitch-heavy");
    return;
  }
  serverCameraGlitchBar.style.top = `${topPercent}%`;
  serverCameraGlitchBar.style.height = `${heightPx}px`;
  serverCameraStage.classList.add("cctv-stage--glitch");
  serverCameraStage.classList.toggle("cctv-stage--glitch-heavy", intensity === "heavy");
}

function handleCameraScarePhase({ cameraId, phase, timestamp }) {
  if (cameraId !== "03" || !activeCameraFeed || activeCameraFeed.id !== cameraId || !serverCameraStage) return;
  const scene = CAMERA_SCENES[cameraId];
  if (phase === "tension") {
    soundtrack.stopSfx([
      "cameraMalfunction",
      "anomalyFootsteps",
      "anomalyMetallic",
      "anomalyRadioWhisper",
      "systemAlert",
    ]);
    soundtrack.playSfx("cameraMalfunction", { gain: 0.42, cooldownMs: 0 });
    return;
  }
  if (phase === "cancelled") {
    soundtrack.stopSfx([
      "cameraMalfunction",
      "anomalyFootsteps",
      "anomalyMetallic",
      "anomalyRadioWhisper",
      "systemAlert",
    ]);
    return;
  }
  if (phase === "blackout") {
    serverCameraStage.classList.remove("cctv-stage--scare-reveal");
    serverCameraStage.classList.add("cctv-stage--scare-blackout");
    return;
  }
  if (phase === "reveal") {
    serverCameraStage.classList.remove("cctv-stage--scare-blackout");
    if (activeCameraFeed.scareTriggered || serverStoryState.camera03ScarePlayed) return;
    if (!camera03ScareImage?.complete || camera03ScareImage.naturalWidth === 0) {
      activeCameraFeed.scareTriggered = true;
      appendServerTerminalLine(t("server.cameraScareMissing", currentLanguage), "red");
      return;
    }
    activeCameraFeed.scareTriggered = true;
    const hadContactEvidence = serverStoryState.cameraEvidence.includes("CAM03_ENTITY_CONTACT");
    serverStoryState = recordCamera03ScarePlayed(serverStoryState, { timestamp });
    persistStoryState();
    void analytics.trackEventOnce(
      "jumpscare:camera03",
      "jumpscare_triggered",
      { scare_type: "camera03", camera_id: "03" },
    );
    if (!hadContactEvidence && serverStoryState.cameraEvidence.includes("CAM03_ENTITY_CONTACT")) {
      void analytics.trackEventOnce("evidence_collected:CAM03_ENTITY_CONTACT", "evidence_collected", {
        camera_id: "03",
        evidence_id: "CAM03_ENTITY_CONTACT",
      });
    }
    camera03ScareOverlay.hidden = false;
    camera03ScareOverlay.setAttribute("aria-hidden", "false");
    camera03ScareOverlay.dataset.phase = "reveal";
    soundtrack.stopSfx([
      "cameraMalfunction",
      "anomalyFootsteps",
      "anomalyMetallic",
      "anomalyRadioWhisper",
      "systemAlert",
      "camera03Jumpscare",
      "openingJumpscare",
      "endingJumpscare",
    ]);
    activeCameraJumpSfx = null;
    soundtrack.playSfx("camera03Jumpscare", {
      gain: 0.84,
      cooldownMs: 0,
      onEnded: () => {
        if (
          !activeCameraFeed
          || activeCameraFeed.id !== "03"
          || !activeCameraFeed.scareTriggered
          || !serverStoryState.camera03ScarePlayed
        ) return;
        soundtrack.playSfx("anomalyRadioWhisper", { gain: 0.24, cooldownMs: 0 });
      },
    });
    appendServerTerminalLine(scene.scareAlert, "red");
    appendServerTerminalLine(scene.clue, "red");
    appendServerTerminalLine("EVIDENCE ARCHIVED // CAMERA 03 CONTACT EVENT.", "ok");
    appendServerTerminalLine("EVIDENCE REGISTER UPDATED // THE CONTACT RECORD IS SAVED.", "red");
    if (!storyPersistenceAvailable) {
      appendServerTerminalLine(translateStoryText("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", currentLanguage), "red");
    }
    renderStoryProgress();
    renderServerChoices(getPendingStoryActions(serverStoryState), { focusScene: true });
    return;
  }
  if (phase === "done") {
    serverCameraStage.classList.remove("cctv-stage--scare-blackout", "cctv-stage--scare-reveal");
    camera03ScareOverlay.dataset.phase = "done";
    hideCamera03ScareOverlay();
  }
}

function renderCameraFeed(feed) {
  if (!feed) return;
  if (!activeCameraFeed) {
    cameraReturnTab = activeWorkspaceTab === "cameras" ? null : activeWorkspaceTab;
  }
  clearOffCameraVisualReveal();
  cctvAnimator.stop();
  soundtrack.stopSfx([
    "cameraSwitch",
    "cameraMalfunction",
    "camera03Jumpscare",
    "openingJumpscare",
    "endingJumpscare",
    "anomalyFootsteps",
    "anomalyMetallic",
    "anomalyRadioWhisper",
    "systemAlert",
  ]);
  activeCameraJumpSfx = null;
  setWorkspaceTab("cameras", { resumeCamera: false });
  clearCameraStageTransientClasses();
  hideCamera03ScareOverlay();
  activeCameraFeed = { ...feed, scareTriggered: false };
  const scene = CAMERA_SCENES[feed.id];
  const imageAsset = scene.image;
  serverCamera.hidden = false;
  document.body.classList.add("server-camera-open");
  const visitLevel = feed.stage === 1 ? "SUSPICIOUS" : "CRITICAL";
  analytics.trackEvent("camera_opened", {
    camera_id: feed.id,
    visit_count: feed.visitCount,
    visit_level: visitLevel,
  });
  setLocalizedText(serverCameraTitle, scene.displayTitle);
  serverCameraImage.width = scene.width;
  serverCameraImage.height = scene.height;
  serverCameraImage.sizes = imageAsset.sizes;
  serverCameraImage.srcset = imageAsset.srcSet;
  serverCameraImage.src = imageAsset.src;
  serverCameraImage.dataset.artworkSlot = imageAsset.incomingAsset;
  serverCameraImage.dataset.awaitingUserArtwork = String(!imageAsset.incomingArtworkReceived);
  serverCameraImage.alt = translateStoryText(scene.alt, currentLanguage);
  serverCameraTimestamp.textContent = scene.timestamp;
  updateCameraVisitHud(feed);
  setLocalizedText(serverCameraFrame, "FRAME 0000");

  if (serverCameraStage) {
    const escalation = getCameraEscalation(feed.visitCount);
    serverCameraStage.dataset.camera = feed.id;
    serverCameraStage.dataset.stage = String(feed.stage);
    serverCameraStage.dataset.visit = String(escalation.visitCount);
    serverCameraStage.dataset.escalationLevel = String(escalation.level);
    serverCameraStage.removeAttribute("data-anomaly");
  }
  for (const [id, group] of Object.entries(cameraLayerGroups)) {
    if (group) group.hidden = id !== feed.id;
  }

  void preloadCameraSoundEffects();
  soundtrack.setCameraAmbience(feed.id);
  soundtrack.playSfx("cameraSwitch", { gain: 0.62, cooldownMs: 120 });
  let cameraVisitCompletionSent = false;
  cctvAnimator.start({
    id: feed.id,
    stage: feed.stage,
    visitCount: feed.visitCount,
    scare: feed.id === "03"
      && feed.stage === 2
      && feed.scare
      && !serverStoryState.camera03ScarePlayed
      && Boolean(camera03ScareImage?.complete && camera03ScareImage.naturalWidth > 0),
    reducedMotion: motionReduced || systemMotionReduced,
    hidden: document.hidden,
    onTick: ({ timestamp, frame, elapsedSeconds }) => {
      serverCameraTimestamp.textContent = timestamp;
      setLocalizedText(serverCameraFrame, `FRAME ${String(frame).padStart(4, "0")}`);
      if (!cameraVisitCompletionSent && elapsedSeconds >= 24) {
        cameraVisitCompletionSent = true;
        analytics.trackEvent("camera_visit_completed", {
          camera_id: feed.id,
          visit_count: feed.visitCount,
          visit_level: visitLevel,
        });
      }
    },
    onGlitch: applyCameraGlitch,
    onScarePhase: handleCameraScarePhase,
    onAnomalyChange: ({ anomalyId, kind, label, active, freeze, firstOccurrence, evidenceId, timestamp }) => {
      if (!serverCameraStage || !activeCameraFeed || activeCameraFeed.id !== feed.id) return;
      if (active && anomalyId) {
        const peakScare = CAMERA_PEAK_JUMPSCARE_SFX[feed.id];
        if (feed.id !== "03" && activeCameraJumpSfx && peakScare?.sfx !== activeCameraJumpSfx) {
          soundtrack.stopSfx([activeCameraJumpSfx]);
          activeCameraJumpSfx = null;
        }
        serverCameraStage.dataset.anomaly = anomalyId;
        serverCameraStage.classList.toggle("cctv-stage--freeze", Boolean(freeze));
        if (firstOccurrence && !anomalyEventIdsSeen.has(anomalyId)) {
          anomalyEventIdsSeen.add(anomalyId);
          void analytics.trackEventOnce(`anomaly_discovered:${feed.id}:${anomalyId}`, "anomaly_discovered", {
            camera_id: feed.id,
            anomaly_id: anomalyId,
            visit_level: visitLevel,
          });
          appendAnomalyLog(feed.id, label ?? anomalyId, timestamp, anomalyId);
          if (peakScare?.anomalyId === anomalyId) {
            soundtrack.stopSfx([
              "cameraSwitch",
              "cameraMalfunction",
              "camera03Jumpscare",
              "openingJumpscare",
              "endingJumpscare",
              "anomalyFootsteps",
              "anomalyMetallic",
              "anomalyRadioWhisper",
              "systemAlert",
            ]);
            activeCameraJumpSfx = peakScare.sfx;
            soundtrack.playSfx(peakScare.sfx, { gain: 0.72, cooldownMs: 0 });
          } else if (!activeCameraFeed.scareTriggered) {
            const anomalySfx = CAMERA_EVENT_SFX[feed.id]?.[kind] ?? CAMERA_ANOMALY_SFX[feed.id];
            if (anomalySfx) soundtrack.playSfx(anomalySfx, { gain: 0.38, cooldownMs: 420 });
          }
        }
        if (firstOccurrence && evidenceId) {
          const details = CAMERA_EVIDENCE_DETAILS[feed.id];
          if (details && details.evidenceId === evidenceId && !serverStoryState.cameraEvidence.includes(evidenceId)) {
            serverStoryState = recordCameraEvidence(serverStoryState, evidenceId, { timestamp });
            persistStoryState();
            void analytics.trackEventOnce(`evidence_collected:${evidenceId}`, "evidence_collected", {
              camera_id: feed.id,
              evidence_id: evidenceId,
            });
            appendServerTerminalLine(t(details.foundKey, currentLanguage), "ok");
            appendServerTerminalLine(t(details.taskKey, currentLanguage), "red");
            if (!storyPersistenceAvailable) {
              appendServerTerminalLine(translateStoryText("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", currentLanguage), "red");
            }
            renderStoryProgress();
          }
        }
      } else {
        if (activeCameraJumpSfx) {
          soundtrack.stopSfx([activeCameraJumpSfx]);
          activeCameraJumpSfx = null;
        }
        serverCameraStage.removeAttribute("data-anomaly");
        serverCameraStage.classList.remove("cctv-stage--freeze");
      }
    },
    onStateChange: updateCameraPlaybackControls,
  });
  updateCameraPlaybackControls();
  playPendingOffCameraVisualReveal(feed.id);
  scheduleOffCameraAlert(feed.id);
  serverCamera.scrollIntoView({ block: "nearest", behavior: motionReduced ? "auto" : "smooth" });
}

function playCameraPlayback() {
  if (!activeCameraFeed) return;
  cctvAnimator.resume();
  soundtrack.setCameraAmbience(activeCameraFeed.id);
  updateCameraPlaybackControls();
}

function pauseCameraPlayback() {
  if (!activeCameraFeed) return;
  cctvAnimator.pause();
  soundtrack.setCameraAmbience(null);
  soundtrack.stopSfx([
    "cameraMalfunction",
    "camera03Jumpscare",
    "openingJumpscare",
    "endingJumpscare",
    "anomalyFootsteps",
    "anomalyMetallic",
    "anomalyRadioWhisper",
    "systemAlert",
  ]);
  activeCameraJumpSfx = null;
  updateCameraPlaybackControls();
}

function closeCameraFeed() {
  if (offCameraAlertTimer !== null) {
    window.clearTimeout(offCameraAlertTimer);
    offCameraAlertTimer = null;
  }
  clearOffCameraVisualReveal();
  camera01MonitorInterference.stop();
  cctvAnimator.stop();
  hideCamera03ScareOverlay();
  soundtrack.setCameraAmbience(null);
  soundtrack.stopSfx([
    "cameraSwitch",
    "cameraMalfunction",
    "camera03Jumpscare",
    "openingJumpscare",
    "endingJumpscare",
    "anomalyFootsteps",
    "anomalyMetallic",
    "anomalyRadioWhisper",
    "systemAlert",
  ]);
  activeCameraJumpSfx = null;
  clearCameraStageTransientClasses();
  activeCameraFeed = null;
  serverCamera.hidden = true;
  document.body.classList.remove("server-camera-open");
  cameraResumeAfterTabReturn = false;
  cameraReturnTab = null;
  serverCameraStage?.removeAttribute("data-tuner-state");
  serverCameraStage?.removeAttribute("data-tuner-camera");
  serverCameraStage?.style.removeProperty("--signal-noise");
  const pendingActions = getPendingStoryActions(serverStoryState);
  if (pendingActions.length) {
    renderServerChoices(pendingActions, { focusScene: true });
  } else if (activeWorkspaceTab === "cameras" && serverStoryState.gameStarted) {
    setWorkspaceTab("recordings");
  }
}

function leaveCameraFeed() {
  const returnTab = cameraReturnTab;
  cameraReturnTab = null;
  closeCameraFeed();
  if (returnTab && workspacePanels.has(returnTab)) setWorkspaceTab(returnTab);
  updateWorkspaceBackButton();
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
  if (connecting && !connected) {
    horrorAudio.playInteractionCue("disconnect");
    soundtrack.playSfx("systemAlert", { gain: 0.52, cooldownMs: 200 });
    soundtrack.setScene("opening", { fadeMs: 650 });
  } else {
    horrorAudio.playInteractionCue("panelClose");
  }
  modal.hidden = true;
  document.body.style.overflow = "";
  document.body.classList.remove("connection-impact");
  clearSequence();
  connecting = false;
  setConnectionAudioFeedback(null);
  modalStatus.classList.remove("modal__status--connecting");
  if (!connected) connectBtn.focus();
}

function getStoryAudioScene() {
  return ENDING_AUDIO_SCENES[serverStoryState.ending] ?? `chapter-${getCurrentChapter(serverStoryState).number}`;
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
  document.body.classList.add("server-interface-open");
  window.location.hash = "unknown-server";
  analytics.trackPageView();
  const pendingStoryActions = getPendingStoryActions(serverStoryState);
  if (pendingStoryActions.length) renderServerChoices(pendingStoryActions, { focusScene: true });
  renderStoryProgress();
  if (wasHidden) announceStoryProgress();
  window.setTimeout(() => {
    const targetScene = getStoryAudioScene();
    soundtrack.setScene(targetScene, { fadeMs: 1100 });
    if (soundEnabled) {
      horrorAudio.setScene(targetScene);
    }
  }, 0);
  if (serverStoryState.gameStarted && !window.matchMedia("(pointer: coarse)").matches) serverTerminalInput.focus();
}

function returnToArchive() {
  closePersonalPhotoViewer();
  archiveVisible = false;
  documentArchive.hidden = true;
  archiveDocumentViewer.hidden = true;
  document.body.classList.remove("server-document-open");
  closeCameraFeed();
  soundtrack.stopSfx();
  horrorAudio.setScene("opening");
  soundtrack.setScene("opening", { fadeMs: 900 });
  serverInterface.hidden = true;
  document.body.classList.remove("server-interface-open");
  app.hidden = false;
  topbar.hidden = false;
  footer.hidden = false;
  resizeCanvas();
  if (window.location.hash === "#unknown-server") {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }
  analytics.trackPageView();
}

function triggerConnectionImpact() {
  document.body.classList.remove("connection-impact");
  void document.body.offsetWidth;
  document.body.classList.add("connection-impact");
  horrorAudio.playImpact(0.24);
  sequenceTimers.push(setTimeout(() => {
    document.body.classList.remove("connection-impact");
  }, 760));
}

const PERSONAL_TERMINAL_SEQUENCE = [
  { text: "UNKNOWN_NODE_57 // PRIVATE ARCHIVE", cls: "personal-terminal__line--header", pauseAfterMs: 360 },
  { text: "CONNECTING TO PERSONAL MEMORY...", cls: "personal-terminal__line--connect", pauseAfterMs: 460 },
  { text: "[OK] PRIVATE FILE FOUND", cls: "personal-terminal__line--ok", pauseAfterMs: 280 },
  { text: "[OK] IMAGE DATA RESTORED", cls: "personal-terminal__line--ok", pauseAfterMs: 280 },
  { text: "[OK] MEMORY PRESERVED", cls: "personal-terminal__line--ok", pauseAfterMs: 340 },
  { text: "NISAHMET🤍.jpg", cls: "personal-terminal__line--file", pauseAfterMs: 260 },
];
let personalTerminalTimers = [];

function clearPersonalTerminalTimers() {
  personalTerminalTimers.forEach(clearTimeout);
  personalTerminalTimers = [];
}

function openPersonalImageOverlay() {
  if (!personalPhotoViewer) return;
  personalPhotoViewer.hidden = false;
  soundtrack.playSfx("personalChime", { gain: 0.46, cooldownMs: 120 });
  personalViewerClose?.focus();
}

function closePersonalImageOverlay() {
  if (!personalPhotoViewer || personalPhotoViewer.hidden) return;
  personalPhotoViewer.hidden = true;
  horrorAudio.playInteractionCue("softClose");
  personalPhotoRevealBtn?.focus();
}

function startPersonalTerminalAnimation() {
  clearPersonalTerminalTimers();
  if (!personalTerminalLines || !personalTerminalActions) return;
  personalTerminalLines.replaceChildren();
  personalTerminalActions.hidden = true;
  if (personalTerminalCursor) personalTerminalCursor.hidden = false;

  const instant = motionReduced || systemMotionReduced;
  if (instant) {
    PERSONAL_TERMINAL_SEQUENCE.forEach(({ text, cls }) => {
      const p = document.createElement("p");
      p.className = `personal-terminal__line ${cls}`;
      p.textContent = translateStoryText(text, currentLanguage);
      personalTerminalLines.appendChild(p);
    });
    personalTerminalActions.hidden = false;
    return;
  }

  let lineIndex = 0;

  function typeNextLine() {
    if (!personalPhotoModal || personalPhotoModal.hidden) return;
    if (lineIndex >= PERSONAL_TERMINAL_SEQUENCE.length) {
      personalTerminalActions.hidden = false;
      soundtrack.playSfx("personalChime", { gain: 0.34, cooldownMs: 150 });
      personalPhotoRevealBtn?.focus();
      return;
    }
    const { text, cls, pauseAfterMs } = PERSONAL_TERMINAL_SEQUENCE[lineIndex];
    const chars = Array.from(translateStoryText(text, currentLanguage));
    const p = document.createElement("p");
    p.className = `personal-terminal__line ${cls}`;
    personalTerminalLines.appendChild(p);

    let charIndex = 0;
    function typeNextChar() {
      if (!personalPhotoModal || personalPhotoModal.hidden) return;
      charIndex += 1;
      p.textContent = chars.slice(0, charIndex).join("");
      if (charIndex < chars.length) {
        personalTerminalTimers.push(window.setTimeout(typeNextChar, 26));
      } else {
        lineIndex += 1;
        personalTerminalTimers.push(window.setTimeout(typeNextLine, pauseAfterMs));
      }
    }
    personalTerminalTimers.push(window.setTimeout(typeNextChar, 24));
  }

  personalTerminalTimers.push(window.setTimeout(typeNextLine, 420));
}

function openPersonalPhotoViewer() {
  if (!personalPhotoModal) return;
  if (personalPhotoViewer) personalPhotoViewer.hidden = true;
  personalPhotoModal.hidden = false;
  document.body.classList.add("server-personal-open");
  document.body.style.overflow = "hidden";
  soundtrack.playSfx("personalChime", { gain: 0.42, cooldownMs: 120 });
  personalPhotoClose?.focus();
  startPersonalTerminalAnimation();
}

function closePersonalPhotoViewer() {
  clearPersonalTerminalTimers();
  if (personalPhotoViewer) personalPhotoViewer.hidden = true;
  if (!personalPhotoModal || personalPhotoModal.hidden) return;
  personalPhotoModal.hidden = true;
  document.body.classList.remove("server-personal-open");
  document.body.style.overflow = "";
  horrorAudio.playInteractionCue("softClose");
  const archiveCard = documentArchiveList?.querySelector(".document-archive__card--personal");
  if (!documentArchive.hidden && archiveCard) {
    archiveCard.focus();
    return;
  }
  const personalBtn = serverStoryChoices?.querySelector("[data-personal-photo='true']");
  if (personalBtn && !serverInterface.hidden) personalBtn.focus();
}

/* Esc closes overlays in order: photo viewer -> secret terminal -> connect modal */
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (archiveDocumentViewer && !archiveDocumentViewer.hidden) {
    closeArchiveDocument();
    return;
  }
  if (documentArchive && !documentArchive.hidden) {
    closeDocumentArchive();
    return;
  }
  if (personalPhotoViewer && !personalPhotoViewer.hidden) {
    closePersonalImageOverlay();
    return;
  }
  if (personalPhotoModal && !personalPhotoModal.hidden) {
    closePersonalPhotoViewer();
    return;
  }
  if (!modal.hidden) closeModal();
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});
modalClose.addEventListener("click", closeModal);
personalPhotoClose?.addEventListener("click", closePersonalPhotoViewer);
personalPhotoCloseBtn?.addEventListener("click", closePersonalPhotoViewer);
personalPhotoRevealBtn?.addEventListener("click", openPersonalImageOverlay);
personalPhotoViewer?.addEventListener("click", (e) => {
  if (e.target === personalPhotoViewer) closePersonalImageOverlay();
});
personalViewerClose?.addEventListener("click", closePersonalImageOverlay);
personalViewerCloseBtn?.addEventListener("click", closePersonalImageOverlay);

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

function setConnectionAudioFeedback(key, {
  error = false,
  retry = false,
  enable = false,
} = {}) {
  connectionAudioStatusKey = key;
  if (connectionAudioStatus) {
    connectionAudioStatus.hidden = !key;
    connectionAudioStatus.dataset.error = String(error);
    connectionAudioStatus.textContent = key ? t(key, currentLanguage) : "";
  }
  if (connectionAudioRetry) connectionAudioRetry.hidden = !retry;
  if (connectionAudioEnable) connectionAudioEnable.hidden = !enable;
}

function waitForConnectionMusicOutput(audio, {
  timeoutMs = 2400,
  minimumVolume = 0.03,
  minimumProgressSeconds = 0.08,
} = {}) {
  if (!audio) {
    return Promise.resolve({ ok: false, reason: "missing-audio-element" });
  }

  const startedAt = performance.now();
  const startingTime = Number(audio.currentTime) || 0;
  return new Promise((resolve) => {
    const inspect = () => {
      if (!connecting || connected || !soundEnabled) {
        resolve({ ok: false, cancelled: true });
        return;
      }

      const currentTime = Number(audio.currentTime) || 0;
      const volume = Number(audio.volume) || 0;
      const progressed = currentTime >= startingTime + minimumProgressSeconds;
      const playing = !audio.paused && !audio.ended;
      const audibleElement = playing
        && !audio.muted
        && volume >= minimumVolume
        && progressed
        && audio.readyState >= 2;

      if (audibleElement) {
        resolve({
          ok: true,
          currentTime,
          volume,
          muted: Boolean(audio.muted),
          paused: Boolean(audio.paused),
          readyState: audio.readyState,
        });
        return;
      }

      if (performance.now() - startedAt >= timeoutMs) {
        resolve({
          ok: false,
          tooQuiet: playing && progressed && (!audio.muted && volume < minimumVolume),
          currentTime,
          volume,
          muted: Boolean(audio.muted),
          paused: Boolean(audio.paused),
          readyState: audio.readyState,
          error: audio.error?.message ?? null,
        });
        return;
      }

      window.setTimeout(inspect, 80);
    };

    inspect();
  });
}

function verifyConnectionAudio() {
  if (!soundEnabled) {
    setConnectionAudioFeedback("modal.audioMuted", { enable: true });
    return Promise.resolve({ ok: false, skipped: true, muted: true, tracks: [] });
  }
  setConnectionAudioFeedback("modal.audioPending");
  soundtrack.setScene("connecting", {
    fadeMs: 650,
    tension: 0.05,
  });
  return soundtrack.waitForTrackPlayback(AUDIO_TRACKS.gameplay, { timeoutMs: 5000 }).then(async (result) => {
    if (!connecting || connected || !soundEnabled) return result;
    const musicStarted = Boolean(result.ok && result.audio);
    if (!musicStarted) {
      const reason = result.error?.name || result.error?.message || "MEDIA_ERROR";
      setConnectionAudioFeedback("modal.audioFailed", { error: true, retry: true });
      appendLine("t-red", `! CONNECTION MUSIC FAILED // ${reason} // RETRY AVAILABLE`);
      return result;
    }

    const output = await waitForConnectionMusicOutput(result.audio);
    if (!connecting || connected || !soundEnabled || output.cancelled) return result;
    if (output.ok) {
      setConnectionAudioFeedback("modal.audioReady");
      return { ...result, audible: true, output };
    }
    if (output.tooQuiet) {
      setConnectionAudioFeedback("modal.audioVolumeTooLow", { error: true });
      return { ...result, ok: false, audible: false, output };
    }
    setConnectionAudioFeedback("modal.audioFailed", { error: true, retry: true });
    appendLine("t-red", `! CONNECTION MUSIC NOT AUDIBLE // ${output.error || "PLAYBACK DID NOT ADVANCE"} // RETRY AVAILABLE`);
    return { ...result, ok: false, audible: false, output };
  }).catch((error) => {
    if (!connecting || connected) return { ok: false, error };
    setConnectionAudioFeedback("modal.audioFailed", { error: true, retry: true });
    appendLine("t-red", `! CONNECTION MUSIC FAILED // ${error?.name || "MEDIA_ERROR"} // RETRY AVAILABLE`);
    return { ok: false, error };
  });
}

connectionAudioRetry.addEventListener("click", () => {
  if (!connecting || connected || !soundEnabled) return;
  soundtrack.unlock();
  verifyConnectionAudio();
});

connectionAudioEnable.addEventListener("click", () => {
  if (!connecting || connected || soundEnabled) return;
  setSoundEnabled(true, { feedback: false, verifyConnection: false });
  soundtrack.unlock();
  void verifyConnectionAudio();
});

connectBtn.addEventListener("click", () => {
  if (connecting || connected) return;
  connecting = true;
  soundtrack.setScene("connecting", { fadeMs: 650, tension: 0.05 });
  if (!soundEnabled && !soundPreferenceWasSet) {
    setSoundEnabled(true, { feedback: false, verifyConnection: false });
  }
  if (soundEnabled) {
    soundtrack.unlock();
    void preloadCameraSoundEffects();
    horrorAudio.playInteractionCue("panelOpen");
    soundtrack.playSfx("serverStartup", { gain: 0.28, cooldownMs: 300 });
  } else {
    setConnectionAudioFeedback(null);
  }
  modalTerminal.textContent = "";
  modalBar.style.width = "0%";
  currentModalStatusKey = "modal.connect";
  modalStatus.textContent = t(currentModalStatusKey, currentLanguage);
  modalStatus.classList.add("modal__status--connecting");
  appendLine("t-dim", "> CONNECTING TO UNKNOWN SERVER");
  openModal();
  verifyConnectionAudio();

  sequenceTimers.push(setTimeout(() => {
    if (connecting && !connected) soundtrack.setScene("connecting", { fadeMs: 1500, tension: 0.48 });
  }, 2800));
  sequenceTimers.push(setTimeout(() => {
    if (connecting && !connected) soundtrack.setScene("connecting", { fadeMs: 1700, tension: 1 });
  }, 5400));

  STEPS.forEach((step) => {
    sequenceTimers.push(setTimeout(() => {
      appendLine(step.line[0], step.line[1]);
      if (step.line[1].startsWith("< UNKNOWN_NODE_57:")) {
        horrorAudio.playInteractionCue("notification");
      }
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
  horrorAudio.playInteractionCue("disconnect");
  setConnectionAudioFeedback(null);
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
    serverStoryState.readDocumentIds.some((id) => CORE_STORY_DOCUMENT_IDS.includes(id)) ||
    serverStoryState.cameraViews.length > 0 ||
    serverStoryState.choices.nisa ||
    serverStoryState.choices.evidence ||
    serverStoryState.choices.signal ||
    serverStoryState.ending
  );
  if (!hasProgress) return;
  appendServerTerminalLine(
    `LOCAL STORY SAVE RESTORED // ${serverStoryState.readDocumentIds.filter((id) => CORE_STORY_DOCUMENT_IDS.includes(id)).length}/3 STORY FILES · ${serverStoryState.cameraDiscoveries.length}/3 CAMERAS · ${serverStoryState.storyClues.length}/6 CLUES`,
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

const archiveFileSizes = new Map();
const archiveSizeRequests = new Set();
const visibleArchiveDocumentIds = new Set(VISIBLE_ARCHIVE_DOCUMENT_IDS);
const visibleArchiveDocuments = ARCHIVE_DOCUMENTS.filter((doc) => visibleArchiveDocumentIds.has(doc.id));

function requestArchiveFileSize(doc) {
  if (archiveFileSizes.has(doc.id) || archiveSizeRequests.has(doc.id)) return;
  archiveSizeRequests.add(doc.id);
  fetch(doc.path, { method: "HEAD", cache: "force-cache" })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      archiveFileSizes.set(doc.id, Number(response.headers.get("content-length")) || null);
    })
    .catch(() => archiveFileSizes.set(doc.id, null))
    .finally(() => {
      archiveSizeRequests.delete(doc.id);
      if (archiveVisible && !documentArchive.hidden) renderDocumentArchive();
    });
}

function renderDocumentArchive() {
  if (!fileManagerItems || !documentArchiveList) return;
  const query = String(documentArchiveSearch?.value ?? "");
  const entries = getFileManagerEntries(visibleArchiveDocuments, fileManagerFolder, query);
  fileManagerItems.replaceChildren();
  const root = document.createElement("button");
  root.type = "button";
  root.className = "file-manager__crumb";
  root.textContent = t("archive.localDisk", currentLanguage);
  root.dataset.folderDepth = "0";
  fileManagerBreadcrumbs?.replaceChildren(root);
  fileManagerFolder.forEach((segment, index) => {
    const separator = document.createElement("span");
    separator.textContent = "›";
    separator.setAttribute("aria-hidden", "true");
    const crumb = document.createElement("button");
    crumb.type = "button";
    crumb.className = "file-manager__crumb";
    crumb.textContent = segment;
    crumb.dataset.folderDepth = String(index + 1);
    fileManagerBreadcrumbs?.append(separator, crumb);
  });
  if (fileManagerUp) fileManagerUp.disabled = fileManagerFolder.length === 0;

  entries.forEach((entry) => {
    if (entry.kind === "folder") {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "file-manager__row file-manager__row--folder";
      row.setAttribute("role", "option");
      row.dataset.fileFolder = entry.name;
      const name = document.createElement("span");
      name.className = "file-manager__name";
      const icon = document.createElement("span");
      icon.className = "file-manager__icon file-manager__icon--folder";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "";
      const label = document.createElement("span");
      label.textContent = entry.name;
      name.append(icon, label);
      [name, t("archive.fileFolder", currentLanguage), "—", "—", t("archive.local", currentLanguage)].forEach((value) => {
        const cell = typeof value === "string" ? document.createElement("span") : value;
        if (typeof value === "string") cell.textContent = value;
        row.appendChild(cell);
      });
      fileManagerItems.appendChild(row);
      return;
    }
    const doc = entry.document;
    requestArchiveFileSize(doc);
    const status = getArchiveDocumentStatus(doc, serverStoryState);
    const row = document.createElement("button");
    row.type = "button";
    row.className = `file-manager__row${status.locked || !status.openable ? " is-locked" : ""}${selectedArchiveId === doc.id ? " is-selected" : ""}`;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", String(selectedArchiveId === doc.id));
    row.dataset.fileId = doc.id;
    row.dataset.locked = String(status.locked || !status.openable);
    row.dataset.openable = String(status.openable);
    const statusKey = !status.openable
      ? "archive.status.unsupported"
      : status.read
        ? "archive.status.reviewed"
        : status.opened
          ? "archive.status.opened"
          : "archive.status.available";
    const statusText = t(statusKey, currentLanguage);
    const localizedTitle = translateArchiveDocumentMetadata(doc, "title", currentLanguage);
    row.setAttribute("aria-label", `${doc.fileName}, ${localizedTitle}, ${doc.format}, ${doc.date}, ${statusText}`);
    if (localizedTitle) row.title = localizedTitle;
    const name = document.createElement("span");
    name.className = "file-manager__name";
    const icon = document.createElement("span");
    icon.className = `file-manager__icon file-manager__icon--${doc.format.toLowerCase()}`;
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = doc.format === "PDF" || doc.format === "LOG" || doc.format === "HTML"
      ? doc.format
      : doc.format === "IMAGE" ? "IMG" : "TXT";
    const filename = document.createElement("span");
    filename.textContent = doc.fileName;
    name.append(icon, filename);
    const type = document.createElement("span");
    type.textContent = t("archive.fileType", currentLanguage, { format: doc.format });
    const date = document.createElement("span");
    date.textContent = doc.date;
    const bytes = archiveFileSizes.get(doc.id);
    const size = document.createElement("span");
    size.textContent = Number.isFinite(bytes) ? `${bytes.toLocaleString()} B` : archiveSizeRequests.has(doc.id) ? "…" : "—";
    const access = document.createElement("span");
    access.className = status.locked || !status.openable ? "file-manager__access file-manager__access--locked" : "file-manager__access";
    access.textContent = statusText;
    row.append(name, type, date, size, access);
    fileManagerItems.appendChild(row);
  });
  if (fileManagerStatus) {
    fileManagerStatus.textContent = query.trim()
      ? t(entries.length === 1 ? "archive.singleMatch" : "archive.matchCount", currentLanguage, { count: entries.length })
      : fileManagerFolder.length
        ? t("archive.folderStatus", currentLanguage, {
          count: entries.filter((entry) => entry.kind === "file").length,
          folder: fileManagerFolder.join(" / "),
        })
        : t("archive.openInstruction", currentLanguage);
  }
  if (documentArchiveCount) {
    const documentCount = visibleArchiveDocuments.length;
    documentArchiveCount.textContent = t("archive.localDiskCount", currentLanguage, {
      total: documentCount + 1,
      documents: documentCount,
    });
  }

  // Nisahmet🤍 remains the original special card and click handler, outside the ordinary file rows.
  documentArchiveList.hidden = Boolean(fileManagerFolder.length || query.trim());
  documentArchiveList.replaceChildren();
  const personalCard = document.createElement("button");
  personalCard.type = "button";
  personalCard.className = "document-archive__card document-archive__card--personal";
  personalCard.setAttribute("aria-label", t("archive.personalAria", currentLanguage));
  const personalHead = document.createElement("span");
  personalHead.className = "document-archive__card-head";
  const personalIcon = document.createElement("span");
  personalIcon.className = "document-archive__icon";
  personalIcon.textContent = "IMG";
  const personalStatus = document.createElement("span");
  personalStatus.className = "document-archive__status";
  personalStatus.textContent = t("archive.private", currentLanguage);
  personalHead.append(personalIcon, personalStatus);
  const personalName = document.createElement("span");
  personalName.className = "document-archive__filename";
  personalName.textContent = "Nisahmet🤍";
  const personalTitle = document.createElement("span");
  personalTitle.className = "document-archive__title";
  personalTitle.textContent = t("archive.personalFile", currentLanguage);
  const personalMeta = document.createElement("span");
  personalMeta.className = "document-archive__card-meta";
  const personalBytes = archiveFileSizes.get("personal-photo");
  personalMeta.textContent = t("archive.personalMeta", currentLanguage, {
    size: Number.isFinite(personalBytes) ? `${personalBytes.toLocaleString()} B` : "OPTIONAL",
  });
  if (!archiveFileSizes.has("personal-photo") && !archiveSizeRequests.has("personal-photo")) {
    archiveSizeRequests.add("personal-photo");
    fetch("/assets/nisahmet.jpg", { method: "HEAD", cache: "force-cache" })
      .then((response) => archiveFileSizes.set("personal-photo", Number(response.headers.get("content-length")) || null))
      .catch(() => archiveFileSizes.set("personal-photo", null))
      .finally(() => {
        archiveSizeRequests.delete("personal-photo");
        if (archiveVisible && !documentArchive.hidden) renderDocumentArchive();
      });
  }
  personalCard.append(personalHead, personalName, personalTitle, personalMeta);
  personalCard.addEventListener("click", openPersonalPhotoViewer);
  documentArchiveList.appendChild(personalCard);
}

async function openArchiveDocument(doc) {
  const status = getArchiveDocumentStatus(doc, serverStoryState);
  if (status.locked || !status.openable || !archiveDocumentViewer?.hidden) return;
  setWorkspaceTab("files");
  activeArchiveDocumentId = doc.id;
  documentArchive.hidden = true;
  archiveDocumentViewer.hidden = false;
  archiveViewerStoryActions.hidden = true;
  document.body.classList.add("server-document-open");
  const loadToken = ++archiveViewerLoadToken;
  let readRecorded = false;
  archiveViewerTitle.textContent = doc.fileName;
  archiveViewerMeta.textContent = `${doc.date} · ${t("archive.accessCode", currentLanguage, { access: doc.access })}`;
  archiveViewerApp.textContent = t(`archive.viewer${doc.format[0]}${doc.format.slice(1).toLowerCase()}`, currentLanguage)
    || getFileViewerApplication(doc.format);
  archiveViewerContent.replaceChildren();
  const recordSuccessfulOpen = () => {
    if (readRecorded || loadToken !== archiveViewerLoadToken || archiveDocumentViewer.hidden) return;
    readRecorded = true;
    serverStoryState = recordArchiveDocumentOpened(serverStoryState, doc.id);
    persistStoryState();
    renderStoryProgress();
    renderServerChoices(getPendingStoryActions(serverStoryState));
    renderDocumentArchive();
    analytics.trackEvent("file_opened", { file_format: doc.format });
  };
  try {
    const response = await fetch(doc.path, { cache: "no-cache" });
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    const fileManagerBytes = await response.arrayBuffer();
    if (loadToken !== archiveViewerLoadToken || archiveDocumentViewer.hidden) return;
    const size = response.headers.get("content-length");
    const sizeBytes = Number(size) || fileManagerBytes.byteLength;
    archiveViewerMeta.textContent = `${doc.date} · ${sizeBytes.toLocaleString()} ${t("archive.bytes", currentLanguage)} · ${t("archive.accessCode", currentLanguage, { access: doc.access })}`;
    if (doc.format === "IMAGE") {
      const image = document.createElement("img");
      image.className = "computer-app__image";
      image.src = doc.path;
      image.alt = doc.title;
      image.addEventListener("load", recordSuccessfulOpen, { once: true });
      image.addEventListener("error", showArchiveLoadError, { once: true });
      archiveViewerContent.appendChild(image);
      updateWorkspaceBackButton();
      return;
    }
    if (doc.format === "PDF") {
      const bytes = new Uint8Array(fileManagerBytes);
      const header = new TextDecoder().decode(bytes.slice(0, 8));
      const trailer = new TextDecoder().decode(bytes.slice(-Math.min(bytes.length, 1024)));
      if (!header.startsWith("%PDF-") || !trailer.includes("%%EOF")) {
        throw new Error("The response is not a complete PDF document.");
      }
      if (currentLanguage === "tr") {
        const paper = document.createElement("pre");
        paper.className = "computer-app__report";
        paper.textContent = translateArchiveDocumentContent(doc.id, "", currentLanguage);
        archiveViewerContent.appendChild(paper);
        recordSuccessfulOpen();
        updateWorkspaceBackButton();
        return;
      }
      const pdf = document.createElement("iframe");
      pdf.className = "computer-app__pdf";
      pdf.title = doc.fileName;
      pdf.src = doc.path;
      pdf.addEventListener("load", recordSuccessfulOpen, { once: true });
      pdf.addEventListener("error", showArchiveLoadError, { once: true });
      archiveViewerContent.appendChild(pdf);
      updateWorkspaceBackButton();
      return;
    }
    let content = new TextDecoder("utf-8", { fatal: false }).decode(fileManagerBytes);
    if (!content.trim()) throw new Error("The file is empty.");
    content = renderArchiveTextContent(doc, content, serverStoryState);
    content = translateArchiveDocumentContent(doc.id, content, currentLanguage);
    if (doc.format === "HTML") {
      const parsed = new DOMParser().parseFromString(content, "text/html");
      content = parsed.body.textContent ?? parsed.documentElement.textContent ?? "";
    }
    if (!content.trim()) throw new Error("The file has no readable content.");
    if (doc.format === "LOG") {
      const log = document.createElement("div");
      log.className = "computer-app__log";
      formatLogRows(content).forEach(({ lineNumber, content: line }) => {
        const row = document.createElement("p");
        const number = document.createElement("span");
        number.textContent = lineNumber;
        const message = document.createElement("span");
        message.textContent = line || " ";
        row.append(number, message);
        log.appendChild(row);
      });
      archiveViewerContent.appendChild(log);
    } else {
      const paper = document.createElement("pre");
      paper.className = doc.format === "PDF" ? "computer-app__report" : "computer-app__text";
      paper.textContent = content;
      archiveViewerContent.appendChild(paper);
    }
    recordSuccessfulOpen();
  } catch (error) {
    if (loadToken === archiveViewerLoadToken && !archiveDocumentViewer.hidden) showArchiveLoadError(error);
  }
  updateWorkspaceBackButton();
}

function showArchiveLoadError(cause) {
  const message = document.createElement("p");
  message.className = "archive-viewer__error";
  const status = Number(cause?.status);
  const detail = status && status !== 404 ? ` // HTTP ${status}` : "";
  message.textContent = `${t(getArchiveLoadErrorKey(cause), currentLanguage)}${detail}`;
  archiveViewerContent.replaceChildren(message);
}

function closeArchiveDocument({ focusPendingRead = true } = {}) {
  if (!archiveDocumentViewer || archiveDocumentViewer.hidden) return;
  const archiveReadPending = currentStoryActions.some(
    ({ command }) => command.toUpperCase().startsWith("READ "),
  );
  archiveViewerLoadToken += 1;
  activeArchiveDocumentId = null;
  archiveDocumentViewer.hidden = true;
  archiveViewerStoryActions.hidden = true;
  document.body.classList.remove("server-document-open");
  documentArchive.hidden = false;
  if (serverStoryChoices.parentElement === archiveViewerStoryActions) {
    workspacePanels.get("files")?.append(serverStoryChoices);
  }
  if (!archiveReadPending) documentArchiveSearch?.focus();
  updateWorkspaceBackButton();
  if (focusPendingRead && archiveReadPending) {
    window.requestAnimationFrame(() => {
      if (!serverStoryChoices.hidden) {
        serverStoryChoices.scrollIntoView({
          block: "center",
          behavior: motionReduced ? "auto" : "smooth",
        });
      }
    });
  }
}

function openDocumentArchive() {
  navigateWorkspaceTab("files");
  archiveVisible = true;
  archiveDocumentViewer.hidden = true;
  document.body.classList.remove("server-document-open");
  documentArchive.hidden = false;
  documentArchiveSearch.value = "";
  fileManagerFolder = [];
  selectedArchiveId = null;
  renderDocumentArchive();
  documentArchive.scrollIntoView({ block: "nearest", behavior: motionReduced ? "auto" : "smooth" });
  updateWorkspaceBackButton();
}

function closeDocumentArchive() {
  if (archiveDocumentViewer && !archiveDocumentViewer.hidden) {
    closeArchiveDocument();
    return;
  }
  archiveVisible = false;
  documentArchive.hidden = true;
  renderServerChoices(currentStoryActions);
  const previous = workspaceHistory.pop();
  setWorkspaceTab(previous && workspacePanels.has(previous) ? previous : "cameras");
}

function initializeDocumentArchiveFilters() {
  documentArchiveSearch?.addEventListener("input", renderDocumentArchive);
  documentArchiveClose?.addEventListener("click", closeDocumentArchive);
  archiveViewerClose?.addEventListener("click", closeArchiveDocument);
  fileManagerUp?.addEventListener("click", () => {
    fileManagerFolder.pop();
    selectedArchiveId = null;
    renderDocumentArchive();
    updateWorkspaceBackButton();
  });
  fileManagerBreadcrumbs?.addEventListener("click", (event) => {
    const crumb = event.target.closest("[data-folder-depth]");
    if (!crumb) return;
    fileManagerFolder = fileManagerFolder.slice(0, Number(crumb.dataset.folderDepth));
    selectedArchiveId = null;
    renderDocumentArchive();
    updateWorkspaceBackButton();
  });
  fileManagerItems?.addEventListener("click", (event) => {
    const row = event.target.closest("[data-file-folder], [data-file-id]");
    if (!row) return;
    if (row.dataset.fileFolder) {
      fileManagerFolder.push(row.dataset.fileFolder);
      selectedArchiveId = null;
      renderDocumentArchive();
      updateWorkspaceBackButton();
      return;
    }
    const doc = visibleArchiveDocuments.find((entry) => entry.id === row.dataset.fileId);
    if (!doc) return;
    const now = Date.now();
    if (selectedArchiveId === doc.id && now - selectedArchiveAt < 650) {
      if (row.dataset.locked === "true") {
        const status = getArchiveDocumentStatus(doc, serverStoryState);
        if (fileManagerStatus) fileManagerStatus.textContent = t("archive.accessDenied", currentLanguage, {
          reason: translateStoryText(status.reason, currentLanguage),
        });
        horrorAudio.playInteractionCue("error");
      } else {
        openArchiveDocument(doc);
      }
    } else {
      selectedArchiveId = doc.id;
      selectedArchiveAt = now;
      renderDocumentArchive();
      if (fileManagerStatus) fileManagerStatus.textContent = t("archive.selectedFile", currentLanguage, {
        file: doc.fileName,
      });
    }
  });
  fileManagerItems?.addEventListener("dblclick", (event) => {
    const row = event.target.closest("[data-file-id]");
    if (!row || row.dataset.locked === "true") return;
    const doc = visibleArchiveDocuments.find((entry) => entry.id === row.dataset.fileId);
    if (doc) openArchiveDocument(doc);
  });
  fileManagerItems?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const row = event.target.closest("[data-file-id]");
    if (!row || row.dataset.locked === "true") return;
    const doc = visibleArchiveDocuments.find((entry) => entry.id === row.dataset.fileId);
    if (doc) {
      event.preventDefault();
      openArchiveDocument(doc);
    }
  });
}

initializeDocumentArchiveFilters();

archiveViewerStoryActions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-terminal-command]");
  if (!button || button.disabled || !archiveViewerStoryActions.contains(button)) return;
  runServerCommand(button.dataset.terminalCommand);
});

function renderServerChoices(actions, { focusScene = false } = {}) {
  const availableActions = actions?.length ? actions : getPendingStoryActions(serverStoryState);
  const choiceGroups = [
    { tab: "files", matches: (command) => ["CHOOSE TRUST NISA", "CHOOSE REPORT NISA"].includes(command) },
    { tab: "files", matches: (command) => command.startsWith("READ ") },
    { tab: "tracking", matches: (command) => ["CHOOSE FOLLOW SIGNAL", "CHOOSE SEVER LINK"].includes(command) },
    { tab: "cameras", matches: (command) => ["CHOOSE PRESERVE FOOTAGE", "CHOOSE PURGE FOOTAGE"].includes(command) },
    { tab: "cameras", matches: (command) => /^CAMERA(?:\s|$)/.test(command) },
    { tab: "tracking", matches: (command) => command.startsWith("CHOOSE ") },
  ];
  const selectedGroup = choiceGroups.find((group) =>
    availableActions.some(({ command }) => group.matches(command)),
  );
  const context = selectedGroup?.tab ?? "tracking";
  const visibleActions = selectedGroup
    ? availableActions.filter(({ command }) => selectedGroup.matches(command))
    : [];
  const viewerActionCommands = {
    "personnel-disappearance": new Set([
      "READ PERSONNEL_DISAPPEARANCE.PDF",
      "CHOOSE TRUST NISA",
      "CHOOSE REPORT NISA",
    ]),
    "surveillance-log-004": new Set(["READ SURVEILLANCE_LOG_004.LOG"]),
    "mirror-map": new Set(["READ MIRROR_MAP.TXT", "CAMERA 03"]),
  };
  const allowedViewerActions = viewerActionCommands[activeArchiveDocumentId];
  const showArchiveDocumentActions = context === "files"
    && Boolean(allowedViewerActions)
    && !archiveDocumentViewer.hidden
    && visibleActions.length > 0
    && visibleActions.every(({ command }) => allowedViewerActions.has(command.toUpperCase()));
  currentStoryActions = visibleActions;
  archiveViewerStoryActions.hidden = !showArchiveDocumentActions;
  (showArchiveDocumentActions ? archiveViewerStoryActions : workspacePanels.get(context))
    ?.append(serverStoryChoices);
  serverStoryChoices.replaceChildren();
  serverStoryChoices.hidden = visibleActions.length === 0;
  visibleActions.forEach((action) => {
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
  if (focusScene && visibleActions.length && !activeCameraFeed) {
    setWorkspaceTab(context);
    window.requestAnimationFrame(() => {
      if (!serverStoryChoices.hidden) {
        serverStoryChoices.scrollIntoView({
          block: "center",
          behavior: motionReduced ? "auto" : "smooth",
        });
      }
    });
  }
}

function resetServerTerminal() {
  closePersonalPhotoViewer();
  stopAudioRecordingPlayback();
  archiveVisible = false;
  documentArchive.hidden = true;
  archiveDocumentViewer.hidden = true;
  document.body.classList.remove("server-document-open");
  closeCameraFeed();
  workspaceHistory = [];
  fileManagerFolder = [];
  selectedArchiveId = null;
  openTransmissionId = null;
  cameraReturnTab = null;
  serverStoryState = createStoryState();
  if (!persistStoryState({ allowReset: true }) && storyPersistenceAvailable) return;
  analytics.resetEventClaims();
  anomalyEventIdsSeen.clear();
  consoleState = createConsoleState();
  persistConsoleState();
  storySaveCorrupted = false;
  while (serverTerminal.children.length > 5) {
    serverTerminal.removeChild(serverTerminal.lastElementChild);
  }
  serverTerminal.scrollTop = serverTerminal.scrollHeight;
  renderServerChoices([]);
  renderStoryProgress();
  const chapterScene = `chapter-${getCurrentChapter(serverStoryState).number}`;
  horrorAudio.setScene(chapterScene);
  soundtrack.setScene(chapterScene, { fadeMs: 900 });
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! LOCAL STORAGE IS UNAVAILABLE // THIS STORY MAY NOT SURVIVE A REFRESH.", "red");
  }
  startInvestigationBtn.focus();
}

function syncStoryStateFromStorage({ announce = false } = {}) {
  const loaded = loadStoryState();
  if (!loaded.available || !loaded.saved) return false;
  if (loaded.revision < storySaveRevision) return false;
  const changed = loaded.revision !== storySaveRevision
    || JSON.stringify(loaded.state) !== JSON.stringify(serverStoryState);
  if (!changed) return false;
  const previousGameStarted = serverStoryState.gameStarted;
  serverStoryState = loaded.state;
  storySaveRevision = loaded.revision;
  storyPersistenceAvailable = true;
  storySaveCorrupted = false;
  if (previousGameStarted && !serverStoryState.gameStarted) {
    analytics.resetEventClaims();
    anomalyEventIdsSeen.clear();
  }
  if (announce) appendServerTerminalLine(t("server.staleSave", currentLanguage), "red");
  renderStoryProgress();
  return true;
}

function persistStoryState({ allowReset = false } = {}) {
  const result = saveStoryStateWithStatus(serverStoryState, undefined, {
    expectedRevision: storySaveRevision,
    allowReset,
  });
  storyPersistenceAvailable = result.saved;
  if (result.stale) {
    serverStoryState = result.state;
    storySaveRevision = result.revision;
    storyPersistenceAvailable = true;
    storySaveCorrupted = false;
    appendServerTerminalLine(t("server.staleSave", currentLanguage), "red");
    renderStoryProgress();
    renderServerChoices(getPendingStoryActions(serverStoryState));
    return false;
  }
  if (result.saved) {
    serverStoryState = result.state;
    storySaveRevision = result.revision;
    storySaveCorrupted = false;
  }
  return result.saved;
}

function runServerCommand(rawCommand) {
  const canonicalCommand = normalizeServerCommand(String(rawCommand ?? "").trim());
  const isEndingChoice = [
    "CHOOSE RESCUE NISA",
    "CHOOSE SHUT DOWN NODE",
    "CHOOSE PUBLISH EVIDENCE",
  ].includes(canonicalCommand);

  if (isEndingChoice && navigator.locks?.request) {
    navigator.locks.request("dead-node-ending-choice", () => {
      syncStoryStateFromStorage({ announce: true });
      runServerCommandNow(rawCommand);
    }).catch(() => {
      appendServerTerminalLine(t("server.endingLockFailed", currentLanguage), "red");
    });
    return;
  }

  if (isEndingChoice) {
    appendServerTerminalLine(t("server.endingLockFailed", currentLanguage), "red");
    return;
  }
  syncStoryStateFromStorage({ announce: true });
  runServerCommandNow(rawCommand);
}

function runServerCommandNow(rawCommand) {
  const command = String(rawCommand ?? "").trim();
  if (!command) {
    const emptyResult = processServerCommand(serverStoryState, "");
    emptyResult.lines.forEach(({ text, type }) => appendServerTerminalLine(text, type));
    horrorAudio.playInteractionCue("error");
    serverTerminal.classList.remove("server-interface__terminal--glitch");
    void serverTerminal.offsetWidth;
    serverTerminal.classList.add("server-interface__terminal--glitch");
    return;
  }
  const canonicalCommand = normalizeServerCommand(command);
  const wasGameStarted = serverStoryState.gameStarted;
  const previousEnding = serverStoryState.ending;
  const openingArchive = canonicalCommand === "FILES";
  const openingNewFile = canonicalCommand.startsWith("READ ")
    && !serverStoryState.discoveredFiles.includes(canonicalCommand.slice(5).trim());
  appendServerTerminalLine(`NODE_57@UNKNOWN_SERVER:~$ ${command}`, "white");
  const result = processServerCommand(serverStoryState, command);
  serverStoryState = result.state;
  if (!wasGameStarted && serverStoryState.gameStarted) {
    navigateWorkspaceTab("tracking");
  }
  if (openingArchive && result.openArchive) {
    result.lines = [];
  }
  if (!wasGameStarted && serverStoryState.gameStarted) {
    void analytics.trackEventOnce("game_started", "game_started");
  }
  if (!previousEnding && serverStoryState.ending) {
    void analytics.trackEventOnce("ending_reached", "ending_reached", {
      ending_id: serverStoryState.ending.toLowerCase().replaceAll(" ", "_"),
    });
  }
  persistStoryState();
  result.lines.forEach(({ text, type }) => appendServerTerminalLine(text, type));
  const hasExplicitError = result.lines.some(({ text }) => text.startsWith("!"));
  const hasIncomingMessage = result.lines.some(({ text }) =>
    text.startsWith("< UNKNOWN_NODE_57:") || text.startsWith("UNKNOWN_NODE_57:") || text.startsWith("NISA:"),
  );
  const successfulChoice = canonicalCommand.startsWith("CHOOSE ")
    && result.lines.some(({ text }) => /CHOICE SAVED|DECISION UPDATED|DECISION ALREADY SAVED|ENDING SAVED LOCALLY/.test(text));
  const traceActivation = canonicalCommand === "TRACE"
    && result.lines.some(({ text }) => text.startsWith("SIMULATED TRACE"));
  const warning = result.lines.some(({ text }) =>
    text.startsWith("!") && /SEALED|LOCKED|UNAVAILABLE|NOT FOUND|REQUIREMENT|WARNING|MISSING/.test(text),
  );
  if (successfulChoice && ["CHOOSE FOLLOW SIGNAL", "CHOOSE SEVER LINK"].includes(canonicalCommand)) {
    horrorAudio.playInteractionCue("traceComplete");
  } else if (successfulChoice) horrorAudio.playInteractionCue("choice");
  else if (traceActivation) {
    horrorAudio.playTraceHeartbeat();
  } else if (hasExplicitError) horrorAudio.playInteractionCue(warning ? "warning" : "error");
  else if (canonicalCommand.startsWith("READ ")) {
    horrorAudio.playInteractionCue(openingNewFile ? "unlock" : "file");
  } else if (canonicalCommand === "START INVESTIGATION" || hasIncomingMessage) {
    horrorAudio.playInteractionCue("notification");
  } else if (!result.camera && !result.exit) {
    horrorAudio.playInteractionCue("command");
  }
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", "red");
    horrorAudio.playInteractionCue("error");
  }
  if (canonicalCommand === "FILES" && result.openArchive) {
    openDocumentArchive();
  } else if (!canonicalCommand.startsWith("READ ")) {
    if (!archiveDocumentViewer.hidden) {
      closeArchiveDocument({ focusPendingRead: false });
    }
    archiveVisible = false;
    documentArchive.hidden = true;
  }
  const normalizedCommand = canonicalCommand.toUpperCase();
  const mirrorMapReviewed = normalizedCommand === "READ MIRROR_MAP.TXT"
    && hasArchiveDocumentBeenRead(serverStoryState, "mirror-map");
  const surveillanceLogReviewed = normalizedCommand === "READ SURVEILLANCE_LOG_004.LOG"
    && hasArchiveDocumentBeenRead(serverStoryState, "surveillance-log-004");
  if (mirrorMapReviewed) {
    if (!archiveDocumentViewer.hidden) closeArchiveDocument({ focusPendingRead: false });
    archiveVisible = false;
    documentArchive.hidden = true;
  } else if (surveillanceLogReviewed) {
    if (activeArchiveDocumentId === "surveillance-log-004" && !archiveDocumentViewer.hidden) {
      closeArchiveDocument({ focusPendingRead: false });
    }
    archiveVisible = false;
    documentArchive.hidden = true;
    setWorkspaceTab("tracking");
  }
  const pendingActions = result.actions.length
    ? result.actions
    : getPendingStoryActions(serverStoryState);
  renderServerChoices(pendingActions, { focusScene: Boolean(pendingActions.length) });
  if (archiveVisible && !documentArchive.hidden) renderDocumentArchive();
  renderCameraFeed(result.camera);
  const nextScene = getStoryAudioScene();
  horrorAudio.setScene(nextScene);
  soundtrack.setScene(nextScene, { fadeMs: 850 });
  renderStoryProgress();

  if (result.camera === null && /^CAMERA(?:\s+(?:01|02|03))?$/.test(canonicalCommand)) {
    closeCameraFeed();
  }

  if (result.lines.some(({ type }) => type === "red")) {
    soundtrack.playSfx("systemAlert", { gain: 0.54, cooldownMs: 260 });
    serverTerminal.classList.remove("server-interface__terminal--glitch");
    void serverTerminal.offsetWidth;
    serverTerminal.classList.add("server-interface__terminal--glitch");
    window.setTimeout(() => serverTerminal.classList.remove("server-interface__terminal--glitch"), 420);
  }

  if (result.exit) disconnectFromServer();
}

window.addEventListener("storage", (event) => {
  if (event.key !== STORY_STORAGE_KEY || !event.newValue) return;
  const previousEnding = serverStoryState.ending;
  if (!syncStoryStateFromStorage({ announce: true })) return;

  const pendingActions = getPendingStoryActions(serverStoryState);
  renderServerChoices(pendingActions, { focusScene: pendingActions.length > 0 });

  if (!previousEnding && serverStoryState.ending) {
    closeCameraFeed();
    const scene = getStoryAudioScene();
    horrorAudio.setScene(scene);
    soundtrack.setScene(scene, { fadeMs: 850 });
  }
});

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

cameraPlayBtn.addEventListener("click", () => {
  horrorAudio.playInteractionCue("playback");
  playCameraPlayback();
});
cameraPauseBtn.addEventListener("click", () => {
  horrorAudio.playInteractionCue("playback");
  pauseCameraPlayback();
});
cameraReplayBtn?.addEventListener("click", () => {
  if (!activeCameraFeed || serverCamera.hidden) return;
  runServerCommand(`CAMERA ${activeCameraFeed.id}`);
});
cameraCloseBtn.addEventListener("click", () => {
  horrorAudio.playInteractionCue("cameraClose");
  leaveCameraFeed();
});
endingNewGameBtn.addEventListener("click", () => serverNewGameBtn.click());
workspaceBackButton?.addEventListener("click", navigateBack);
videoViewerBackButton?.addEventListener("click", () => closeVideoRecordingViewer());
videoPlayButton?.addEventListener("click", playSelectedVideo);
videoPauseButton?.addEventListener("click", () => videoPlayer?.pause());
videoSeekBackButton?.addEventListener("click", () => seekSelectedVideo(-10));
videoSeekForwardButton?.addEventListener("click", () => seekSelectedVideo(10));
videoFullscreenButton?.addEventListener("click", enterVideoFullscreen);
videoSeekInput?.addEventListener("input", () => {
  if (videoPlayer && Number.isFinite(videoPlayer.duration)) {
    videoPlayer.currentTime = Math.min(videoPlayer.duration, Math.max(0, Number(videoSeekInput.value) || 0));
    updateVideoViewerProgress();
  }
});
videoPlayer?.addEventListener("loadedmetadata", () => {
  if (!selectedVideoRecording) return;
  videoViewerStatus.textContent = t("recordings.videoReady", currentLanguage, {
    width: videoPlayer.videoWidth,
    height: videoPlayer.videoHeight,
  });
  updateVideoViewerControls();
  updateVideoViewerProgress();
});
videoPlayer?.addEventListener("durationchange", updateVideoViewerProgress);
videoPlayer?.addEventListener("timeupdate", updateVideoViewerProgress);
videoPlayer?.addEventListener("play", () => activateVideoRecording(videoPlayer));
videoPlayer?.addEventListener("pause", () => finishVideoRecording(videoPlayer));
videoPlayer?.addEventListener("ended", () => {
  finishVideoRecording(videoPlayer);
  videoViewerStatus.textContent = t("recordings.playbackComplete", currentLanguage);
});
videoPlayer?.addEventListener("error", () => {
  if (activeVideoPlayback === videoPlayer) finishVideoRecording(videoPlayer);
  videoViewerStatus.textContent = t("recordings.videoUnavailable", currentLanguage);
  updateVideoViewerControls();
});
signalLockButton?.addEventListener("click", lockSignalCarrier);
signalCameraSelect?.addEventListener("change", () => {
  consoleState = updateSignalTuning(consoleState, { cameraId: signalCameraSelect.value });
  persistConsoleState();
  updateSignalConsole();
});
[signalFrequency, signalGain].forEach((control) => {
  control?.addEventListener("input", () => updateSignalConsole());
  control?.addEventListener("change", () => {
    consoleState = updateSignalTuning(consoleState, {
      cameraId: signalCameraSelect.value,
      frequency: signalFrequency.value,
      gain: signalGain.value,
    });
    persistConsoleState();
    updateSignalConsole();
  });
});
if (signalCameraSelect && signalFrequency && signalGain) {
  signalCameraSelect.value = consoleState.signalTuning.cameraId;
  signalFrequency.value = String(consoleState.signalTuning.frequency);
  signalGain.value = String(consoleState.signalTuning.gain);
}

serverInterface.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const openPuzzleWorkspace = target.closest("[data-open-investigation-workspace]");
  if (openPuzzleWorkspace) {
    serverWorkspaceNav?.querySelector(
      `[data-workspace-tab="${openPuzzleWorkspace.dataset.openInvestigationWorkspace}"]`,
    )?.click();
    return;
  }
  const videoFileButton = target.closest("[data-open-video]");
  if (videoFileButton) {
    openVideoRecording(videoFileButton.dataset.openVideo);
    return;
  }
  const audioButton = target.closest("[data-audio-recording][data-audio-action]");
  if (audioButton) {
    handleAudioRecording(audioButton.dataset.audioRecording, audioButton.dataset.audioAction);
    return;
  }
  const spectrumButton = target.closest("[data-audio-spectrum][data-spectrum-action]");
  if (spectrumButton) {
    if (spectrumButton.dataset.spectrumAction === "save") {
      saveLiveSpectrumSample(spectrumButton.dataset.audioSpectrum);
    } else {
      void toggleLiveSpectrum(spectrumButton.dataset.audioSpectrum);
    }
    return;
  }
  const openCameraButton = target.closest("[data-open-camera]");
  if (openCameraButton) {
    runServerCommand(`CAMERA ${openCameraButton.dataset.openCamera}`);
    return;
  }
  const messageButton = target.closest("[data-transmission-id]");
  if (messageButton) {
    openTransmissionDetail(messageButton.dataset.transmissionId);
    return;
  }
  if (target.closest("[data-close-transmission]")) {
    closeTransmissionDetail();
    return;
  }
  const button = target.closest("[data-terminal-command]");
  if (button && serverInterface.contains(button)) {
    runServerCommand(button.dataset.terminalCommand);
    if (!serverInterface.hidden && serverStoryState.gameStarted && !window.matchMedia("(pointer: coarse)").matches) {
      serverTerminalInput.focus();
    }
  }
});
serverInterface.addEventListener("input", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.id === "server-video-seek") {
    if (videoPlayer && Number.isFinite(videoPlayer.duration)) {
      videoPlayer.currentTime = Math.min(videoPlayer.duration, Math.max(0, Number(target.value) || 0));
      updateVideoViewerProgress();
    }
    return;
  }
  const volumeControl = target?.closest("[data-audio-recording-volume]");
  if (!volumeControl) return;
  const recordingId = volumeControl.dataset.audioRecordingVolume;
  const volume = Number(volumeControl.value);
  archiveRecordingVolumes.set(recordingId, volume);
  soundtrack.setRecordingVolume(recordingId, volume);
});

serverWorkspaceNav?.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-workspace-tab]");
  if (!tab) return;
  if (tab.dataset.workspaceTab === "files") {
    runServerCommand("FILES");
    return;
  }
  navigateWorkspaceTab(tab.dataset.workspaceTab);
});

serverWorkspaceNav?.addEventListener("keydown", (event) => {
  const currentIndex = workspaceTabs.indexOf(event.target.closest("[data-workspace-tab]"));
  if (currentIndex < 0) return;
  const movement = event.key === "ArrowRight" || event.key === "ArrowDown"
    ? 1
    : event.key === "ArrowLeft" || event.key === "ArrowUp"
      ? -1
      : event.key === "Home"
        ? -currentIndex
        : event.key === "End"
          ? workspaceTabs.length - 1 - currentIndex
          : 0;
  if (!movement) return;
  event.preventDefault();
  const nextIndex = (currentIndex + movement + workspaceTabs.length) % workspaceTabs.length;
  const nextTab = workspaceTabs[nextIndex];
  if (nextTab.dataset.workspaceTab === "files") runServerCommand("FILES");
  else navigateWorkspaceTab(nextTab.dataset.workspaceTab, { focus: true });
});

serverNewGameBtn.addEventListener("click", () => {
  const accepted = window.confirm(t("server.confirmReset", currentLanguage));
  if (accepted) {
    horrorAudio.playInteractionCue("button");
    resetServerTerminal();
  }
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
const soundVolume = $("#sound-volume");
const serverSoundVolume = $("#server-sound-volume");
const serverMusicVolume = $("#server-music-volume");
const serverAmbientVolume = $("#server-ambient-volume");
const serverSfxVolume = $("#server-sfx-volume");
const SOUND_STORAGE_KEY = "dead_node_sound";
const VOLUME_STORAGE_KEY = "dead_node_volume";
const MUSIC_VOLUME_STORAGE_KEY = "dead_node_music_volume";
const AMBIENT_VOLUME_STORAGE_KEY = "dead_node_ambient_volume";
const SFX_VOLUME_STORAGE_KEY = "dead_node_sfx_volume";
let audioVolume = 0.78;
let musicVolume = 0.72;
let ambientVolume = 0.65;
let sfxVolume = 0.82;
let soundEnabled = false;
let soundPreferenceWasSet = false;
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
  soundPreferenceWasSet = savedPreference !== null || oldSessionPreference !== null;
  soundEnabled = savedPreference === "on" || (savedPreference === null && oldSessionPreference === "on");
  if (savedPreference === null && oldSessionPreference !== null) {
    localStorage.setItem(SOUND_STORAGE_KEY, oldSessionPreference);
  }
} catch {
  soundEnabled = false;
}

try {
  const storedVolume = localStorage.getItem(VOLUME_STORAGE_KEY);
  if (storedVolume !== null) {
    const savedVolume = Number(storedVolume);
    if (Number.isFinite(savedVolume)) audioVolume = Math.max(0, Math.min(1, savedVolume));
  }
  const storedMusic = localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY);
  if (storedMusic !== null) {
    const savedMusic = Number(storedMusic);
    if (Number.isFinite(savedMusic)) musicVolume = Math.max(0, Math.min(1, savedMusic));
  }
  const storedAmbient = localStorage.getItem(AMBIENT_VOLUME_STORAGE_KEY);
  if (storedAmbient !== null) {
    const savedAmbient = Number(storedAmbient);
    if (Number.isFinite(savedAmbient)) ambientVolume = Math.max(0, Math.min(1, savedAmbient));
  }
  const storedSfx = localStorage.getItem(SFX_VOLUME_STORAGE_KEY);
  if (storedSfx !== null) {
    const savedSfx = Number(storedSfx);
    if (Number.isFinite(savedSfx)) sfxVolume = Math.max(0, Math.min(1, savedSfx));
  }
} catch {
  audioVolume = 0.78;
  musicVolume = 0.72;
  ambientVolume = 0.65;
  sfxVolume = 0.82;
}

const horrorAudio = createHorrorAudioSystem({ isEnabled: () => soundEnabled });
horrorAudio.setVolume(audioVolume * sfxVolume);
const soundtrack = createSoundtrackManager({ isEnabled: () => soundEnabled });
soundtrack.setMasterVolume(audioVolume);
soundtrack.setMusicVolume(musicVolume);
soundtrack.setAmbientVolume(ambientVolume);
soundtrack.setSfxVolume(sfxVolume);
let audioGestureUnlocked = false;

const BUTTON_SOUND_EXCLUSIONS = [
  "#sound-toggle",
  "#server-sound-toggle",
  "#enter-sound-btn",
  "#enter-silent-btn",
  "#connect-btn",
  "#disconnect-btn",
  "#server-abort-btn",
  "#start-investigation-btn",
  "#server-new-game-btn",
  "#ending-new-game-btn",
  "#camera-play-btn",
  "#camera-pause-btn",
  "#camera-replay-btn",
  "#camera-close-btn",
  "#modal-close",
  "#personal-photo-close",
  "#personal-photo-close-btn",
  "#personal-photo-reveal-btn",
  "#personal-viewer-close",
  "#personal-viewer-close-btn",
  "[data-personal-photo]",
  "[data-terminal-command]",
  "button[type='submit']",
];

document.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!button || button.disabled || button.matches(BUTTON_SOUND_EXCLUSIONS.join(","))) return;
  if (button.matches(".language-picker__button")) {
    horrorAudio.playInteractionCue("tab");
    return;
  }
  horrorAudio.playInteractionCue("button");
}, true);

let lastHoverCueAt = 0;
document.addEventListener("mouseover", (event) => {
  if (!soundEnabled || window.matchMedia?.("(pointer: coarse)").matches) return;
  const target = event.target instanceof Element ? event.target.closest("button:not(:disabled), .nav a") : null;
  if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
  const now = performance.now();
  if (now - lastHoverCueAt < 95) return;
  lastHoverCueAt = now;
  horrorAudio.playInteractionCue("hover");
});

serverTerminalInput.addEventListener("input", () => {
  horrorAudio.playTerminalTypingTick();
});

function saveSoundPreference() {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, soundEnabled ? "on" : "off");
    soundPreferenceWasSet = true;
  } catch {
    /* ignore storage errors in restricted contexts */
  }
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
  [soundVolume, serverSoundVolume].forEach((control) => {
    if (!control) return;
    control.value = String(audioVolume);
    control.setAttribute("aria-valuetext", `${Math.round(audioVolume * 100)}%`);
  });
  if (serverMusicVolume) {
    serverMusicVolume.value = String(musicVolume);
    serverMusicVolume.setAttribute("aria-valuetext", `${Math.round(musicVolume * 100)}%`);
  }
  if (serverAmbientVolume) {
    serverAmbientVolume.value = String(ambientVolume);
    serverAmbientVolume.setAttribute("aria-valuetext", `${Math.round(ambientVolume * 100)}%`);
  }
  if (serverSfxVolume) {
    serverSfxVolume.value = String(sfxVolume);
    serverSfxVolume.setAttribute("aria-valuetext", `${Math.round(sfxVolume * 100)}%`);
  }
  if (activeWorkspaceTab === "system") renderSystemReadout();
}

function updateAudioVolume(value, persist = false) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return;
  audioVolume = Math.max(0, Math.min(1, volume));
  horrorAudio.setVolume(audioVolume * sfxVolume);
  soundtrack.setMasterVolume(audioVolume);
  updateSoundUi();
  if (persist) {
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(audioVolume));
    } catch {
      /* Volume remains adjustable for this page if storage is blocked. */
    }
  }
}

function updateSfxVolume(value, persist = false) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return;
  sfxVolume = Math.max(0, Math.min(1, volume));
  horrorAudio.setVolume(audioVolume * sfxVolume);
  soundtrack.setSfxVolume(sfxVolume);
  updateSoundUi();
  if (persist) {
    try {
      localStorage.setItem(SFX_VOLUME_STORAGE_KEY, String(sfxVolume));
    } catch {
      /* ignore storage errors */
    }
  }
}

function updateMusicVolume(value, persist = false) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return;
  musicVolume = Math.max(0, Math.min(1, volume));
  soundtrack.setMusicVolume(musicVolume);
  updateSoundUi();
  if (persist) {
    try {
      localStorage.setItem(MUSIC_VOLUME_STORAGE_KEY, String(musicVolume));
    } catch {
      /* ignore storage errors */
    }
  }
}

function updateAmbientVolume(value, persist = false) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return;
  ambientVolume = Math.max(0, Math.min(1, volume));
  soundtrack.setAmbientVolume(ambientVolume);
  updateSoundUi();
  if (persist) {
    try {
      localStorage.setItem(AMBIENT_VOLUME_STORAGE_KEY, String(ambientVolume));
    } catch {
      /* ignore storage errors */
    }
  }
}

function updateMotionUi() {
  const effectiveReduced = motionReduced || systemMotionReduced;
  document.body.classList.toggle("server-motion-reduced", effectiveReduced);
  cctvAnimator.setReducedMotion(effectiveReduced);
  syncCamera01MonitorInterference();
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

function setSoundEnabled(enabled, { feedback = true, verifyConnection = true } = {}) {
  soundEnabled = Boolean(enabled);
  saveSoundPreference();
  updateSoundUi();
  if (!soundEnabled) {
    stopAudioRecordingPlayback();
    horrorAudio.setEnabled(false);
    soundtrack.setEnabled(false);
    if (connecting && !connected) setConnectionAudioFeedback(null);
    return;
  }
  const scene = serverInterface.hidden
    ? (connecting ? "connecting" : "opening")
    : ENDING_AUDIO_SCENES[serverStoryState.ending] ?? `chapter-${getCurrentChapter(serverStoryState).number}`;
  horrorAudio.setScene(scene === "connecting" ? "opening" : scene);
  soundtrack.setScene(scene, { fadeMs: 700 });
  soundtrack.setEnabled(true);
  if (connecting && !connected && verifyConnection) void verifyConnectionAudio();
  horrorAudio.setEnabled(true).then((started) => {
    if (!started || !soundEnabled) return;
    audioGestureUnlocked = true;
    window.removeEventListener("pointerdown", unlockAudioOnGesture);
    window.removeEventListener("keydown", unlockAudioOnGesture);
    if (archiveSoundscapeSuspended) {
      horrorAudio.suspend();
      return;
    }
    if (feedback) horrorAudio.playRelayConfirm();
  });
}

function unlockAudioOnGesture(event) {
  if (!soundEnabled || audioGestureUnlocked) return;
  const target = event.target instanceof Element
    ? event.target.closest("#sound-toggle, #server-sound-toggle, #connect-btn")
    : null;
  if (target) return;
  soundtrack.unlock();
  horrorAudio.unlock().then((started) => {
    if (!started) return;
    audioGestureUnlocked = true;
    window.removeEventListener("pointerdown", unlockAudioOnGesture);
    window.removeEventListener("keydown", unlockAudioOnGesture);
  });
}

if (soundEnabled) {
  window.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true });
  window.addEventListener("keydown", unlockAudioOnGesture);
}

document.addEventListener("visibilitychange", () => {
  cctvAnimator.setHidden(document.hidden);
  syncCamera01MonitorInterference();
  if (document.hidden) {
    pauseVideoRecordingPlayback({ resumeSoundscape: false, reset: true });
    stopAudioRecordingPlayback();
    horrorAudio.suspend();
    soundtrack.suspend();
  } else {
    if (soundEnabled) {
      horrorAudio.resume();
      soundtrack.resume();
    }
  }
});
window.addEventListener("pagehide", (event) => {
  clearSequence();
  camera01MonitorInterference.stop();
  cctvAnimator.stop();
  pauseVideoRecordingPlayback({ resumeSoundscape: false, reset: true });
  stopAudioRecordingPlayback();
  if (event.persisted) {
    horrorAudio.suspend();
    soundtrack.suspend();
  } else {
    horrorAudio.dispose();
    soundtrack.dispose();
  }
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    if (soundEnabled) {
      horrorAudio.resume();
      soundtrack.resume();
    }
  }
});

soundToggle?.addEventListener("click", () => {
  setSoundEnabled(!soundEnabled);
});
serverSoundToggle?.addEventListener("click", () => setSoundEnabled(!soundEnabled));
[soundVolume, serverSoundVolume].forEach((control) => {
  control?.addEventListener("input", (event) => updateAudioVolume(event.currentTarget.value));
  control?.addEventListener("change", (event) => updateAudioVolume(event.currentTarget.value, true));
});
serverMusicVolume?.addEventListener("input", (event) => updateMusicVolume(event.currentTarget.value));
serverMusicVolume?.addEventListener("change", (event) => updateMusicVolume(event.currentTarget.value, true));
serverAmbientVolume?.addEventListener("input", (event) => updateAmbientVolume(event.currentTarget.value));
serverAmbientVolume?.addEventListener("change", (event) => updateAmbientVolume(event.currentTarget.value, true));
serverSfxVolume?.addEventListener("input", (event) => updateSfxVolume(event.currentTarget.value));
serverSfxVolume?.addEventListener("change", (event) => updateSfxVolume(event.currentTarget.value, true));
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

/* ---------------- Opening jumpscare (once per fresh launch) ---------------- */
const introScare = $("#intro-scare");
const INTRO_STORAGE_KEY = "dead_node_intro_seen";
const openingSequence = createOpeningSequence();
let openingIntroInitialized = false;

function runOpeningIntro() {
  if (openingIntroInitialized || !introScare) return;
  openingIntroInitialized = true;
  if (window.location.hash === "#unknown-server") {
    showAnalyticsConsentIfNeeded();
    return;
  }

  const introParam = new URLSearchParams(window.location.search).get("intro");
  if (introParam === "0") {
    showAnalyticsConsentIfNeeded();
    return;
  }
  const forceIntro = introParam === "1";
  let alreadySeen = false;
  try {
    alreadySeen = sessionStorage.getItem(INTRO_STORAGE_KEY) === "1";
  } catch {
    alreadySeen = false;
  }
  if (alreadySeen && !forceIntro) {
    showAnalyticsConsentIfNeeded();
    return;
  }

  let finished = false;
  const INTRO_CLASSES = [
    "intro-scare--darkness",
    "intro-scare--impact",
    "intro-scare--fade-black",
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

  function unlockIntroAudioSilently() {
    if (!soundEnabled || audioGestureUnlocked) return;
    soundtrack.unlock();
    horrorAudio.unlock().then((started) => {
      if (!started) return;
      audioGestureUnlocked = true;
      window.removeEventListener("pointerdown", unlockIntroAudioSilently);
      window.removeEventListener("keydown", unlockIntroAudioSilently);
      window.removeEventListener("pointerdown", unlockAudioOnGesture);
      window.removeEventListener("keydown", unlockAudioOnGesture);
    });
  }

  function cleanupIntroListeners() {
    document.removeEventListener("keydown", onIntroKey);
    window.removeEventListener("pagehide", onIntroPageHide);
    window.removeEventListener("pointerdown", unlockIntroAudioSilently);
    window.removeEventListener("keydown", unlockIntroAudioSilently);
  }

  function finishIntro() {
    if (finished) return;
    finished = true;
    openingSequence.cancel({ markCompleted: true });
    cleanupIntroListeners();
    setIntroStage(null);
    introScare.hidden = true;
    introScare.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    horrorAudio.resumeAfterOpeningScare();
    soundtrack.setScene("opening", { fadeMs: 1200 });
    soundtrack.setSilenced(false, { fadeMs: 1200 });
    showAnalyticsConsentIfNeeded();
  }

  function onIntroKey(e) {
    if (e.key === "Escape") {
      markIntroSeen();
      finishIntro();
    }
  }

  function onIntroPageHide() {
    openingSequence.cancel({ markCompleted: false });
    cleanupIntroListeners();
  }

  markIntroSeen();
  introScare.hidden = false;
  introScare.removeAttribute("aria-hidden");
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", onIntroKey);
  window.addEventListener("pagehide", onIntroPageHide, { once: true });

  if (soundEnabled) {
    window.addEventListener("pointerdown", unlockIntroAudioSilently, { passive: true });
    window.addEventListener("keydown", unlockIntroAudioSilently);
  }

  openingSequence.start({
    reducedMotion: motionReduced || systemMotionReduced,
    onDarkness: () => {
      horrorAudio.silenceForOpeningScare();
      soundtrack.setSilenced(true);
      setIntroStage("intro-scare--darkness");
    },
    onImpact: () => {
      setIntroStage("intro-scare--impact");
      void analytics.trackEventOnce("jumpscare:opening", "jumpscare_triggered", { scare_type: "opening" });
      if (soundEnabled) {
        soundtrack.playSfx("openingJumpscare", { allowWhileSilenced: true, gain: 0.96, cooldownMs: 0 });
        if (!horrorAudio.playOpeningJumpscare()) {
          horrorAudio.unlock().then((started) => {
            if (started && !finished) horrorAudio.playOpeningJumpscare();
          });
        }
      }
    },
    onFadeToBlack: () => {
      setIntroStage("intro-scare--fade-black");
    },
    onExit: () => {
      setIntroStage("intro-scare--exit");
    },
    onComplete: finishIntro,
  });
}

renderStoryProgress();
const restoredStoryActions = getPendingStoryActions(serverStoryState);
renderServerChoices(restoredStoryActions, { focusScene: restoredStoryActions.length > 0 });
if (serverStoryState.ending) renderEnding();
runOpeningIntro();

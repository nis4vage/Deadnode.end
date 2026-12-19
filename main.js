import "./style.css";
import {
  createStoryState,
  getCurrentChapter,
  getNextObjective,
  loadStoryState,
  normalizeServerCommand,
  processServerCommand,
  recordCameraScarePlayed,
  saveStoryState,
  STORY_CLUES,
} from "./server-story.js";
import { createHorrorAudioSystem } from "./audio-system.js";
import { createFinalScareSequence } from "./ending-sequence.js";
import {
  getSavedLanguage,
  localizeDom,
  saveLanguage,
  t,
  translateStoryText,
} from "./i18n.js";

const cameraImage = (name, widths) => ({
  src: `/media/${name}-${widths.at(-1)}.webp`,
  srcSet: widths.map((width) => `/media/${name}-${width}.webp ${width}w`).join(", "),
  sizes: "(max-width: 640px) calc(100vw - 56px), (max-width: 1200px) calc(100vw - 96px), 1100px",
});

const cameraOneScene = cameraImage("dead-node-cctv-corridor", [480, 960]);
const cameraTwoScene = cameraImage("dead-node-cctv-server-room", [480, 960]);
const cameraThreeScene = cameraImage("dead-node-cctv-observer", [480, 960]);
const CAMERA_VIDEO_ASSETS = {
  "01": "/media/dead-node-camera-01-corridor.mp4",
  "02": "/media/dead-node-camera-02-server-room.mp4",
  "03": "/media/dead-node-camera-03-observer.mp4",
};

/* ============================================================
   DEAD NODE — homepage simulation
   Everything here is fictional. No real network activity.
   ============================================================ */

const $ = (sel) => document.querySelector(sel);
let currentLanguage = getSavedLanguage();
localizeDom(document, currentLanguage);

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
const serverCameraVideo = $("#server-camera-video");
const serverCameraMediaStatus = $("#server-camera-media-status");
const serverCameraSourceNotice = $("#server-camera-source-notice");
const serverCameraTimestamp = $("#server-camera-timestamp");
const serverCameraSignal = $("#server-camera-signal");
const serverCameraAlert = $("#server-camera-alert");
const serverCameraCaption = $("#server-camera-caption");
const serverCameraFrame = $("#server-camera-frame");
const serverCameraTimeline = $("#server-camera-timeline");
const serverCameraScreen = $("#server-camera-screen");
const cameraSelect03 = $("#camera-select-03");
const cameraPlayBtn = $("#camera-play-btn");
const cameraPauseBtn = $("#camera-pause-btn");
const cameraCloseBtn = $("#camera-close-btn");
const serverEnding = $("#server-ending");
const serverEndingTitle = $("#server-ending-title");
const serverEndingCopy = $("#server-ending-copy");
const endingNewGameBtn = $("#ending-new-game-btn");
const serverEndingArt = $("#server-ending-art");
const endingAfterword = $("#server-ending-afterword");
const endingScare = $("#ending-scare");
const finalScareSequence = createFinalScareSequence();
let endingScareActive = false;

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
let cameraClipReady = false;
let cameraPlaybackGeneration = 0;
let cameraFrameCallbackId = null;
let cameraLoadCancel = null;
const CAMERA_SCARE_REVEAL_TIME = 6.9;
const CAMERA_START_OFFSETS = [0, 2, 4.8, 1.1, 3.2, 5.2];
const CAMERA_STAGE_LABELS = [
  "CAMERA STAGE 1 // SUBTLE ANOMALY",
  "CAMERA STAGE 2 // FIGURE DETECTED",
  "CAMERA STAGE 3 // CLOSE PROXIMITY",
  "CAMERA STAGE 4 // RETURNING SIGNAL",
  "CAMERA STAGE 5 // POSITION CHANGED",
  "CAMERA STAGE 6 // NEW FRAMES",
];
const CAMERA_SCENES = {
  "01": {
    image: cameraOneScene,
    alt: "Fictional CCTV reference still of a distant human-shaped silhouette at the far end of a concrete service corridor",
    scareStill: cameraImage("dead-node-jumpscare-face", [480, 960]),
    scareAlt: "Fictional static close frame of an unnatural face appearing in the corridor signal",
    timestamp: "03:17:08",
    signal: "61%",
    clue: "MOTION ALERT // THE FIGURE IS CLOSER THAN THE LAST FRAME.",
    stages: [
      "MOTION DELTA: 0.004 // A shadow crosses against the emergency light.",
      "SUBJECT AT SECTOR 3 // No intervening frames show it crossing the corridor.",
      "LENS PROXIMITY: 0.2 M // The face is not part of the corridor recording.",
      "REVISIT 04 // The figure now stands on the camera's side of the corridor.",
      "REVISIT 05 // A second shadow moves while the corridor remains empty.",
      "REVISIT 06 // The timestamp advances, but the figure walks backward.",
    ],
  },
  "02": {
    image: cameraTwoScene,
    alt: "Fictional CCTV reference still of a distant shadow between rows of old server racks",
    scareStill: cameraImage("dead-node-tall-entity", [480, 960]),
    scareAlt: "Fictional static CCTV close frame of a tall, distorted humanoid in darkness",
    timestamp: "03:17:41",
    signal: "38%",
    clue: "FRAME CORRUPTION // EVERY MONITOR SHOWS THE SAME FACE.",
    stages: [
      "CRT SYNC LOST // One powered-down screen is receiving a signal.",
      "RACK ROW C // A figure moved between two frames without crossing the aisle.",
      "MONITOR ARRAY OVERRIDE // The face has replaced every live feed.",
      "REVISIT 04 // A face appears on a monitor that is not connected.",
      "REVISIT 05 // A figure moves behind the racks while its reflection stays still.",
      "REVISIT 06 // The CRTs show this room from an angle with no camera.",
    ],
  },
  "03": {
    image: cameraThreeScene,
    alt: "Fictional CCTV reference still of a humanoid figure approaching inside a dark server vestibule",
    scareStill: cameraImage("dead-node-merged-faces", [480, 960]),
    scareAlt: "Fictional static archive frame of overlapping human-like faces",
    timestamp: "03:17:57",
    signal: "07%",
    clue: "UNASSIGNED SOURCE // ONE OF THE FACES IS MOUTHING YOUR LAST CHOICE.",
    stages: [
      "SOURCE MISMATCH // A reflection appears before the room is visible.",
      "FRAME DEPTH ERROR // The overlapping faces are moving out of sync.",
      "VIEWER REFLECTION DETECTED // The figure is closer than the lens can focus.",
      "REVISIT 04 // The overlapping faces move in different directions.",
      "REVISIT 05 // The figure appears closer in every frame that is missing.",
      "REVISIT 06 // The reflection turns toward the camera before you do.",
    ],
  },
};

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
  if (!cameraSelect03) return;
  const locked = !serverStoryState.discoveredFiles.includes("MIRROR_MAP");
  cameraSelect03.disabled = locked;
  cameraSelect03.title = t(locked ? "server.camera03Locked" : "server.cameraButton3", currentLanguage);
  cameraSelect03.setAttribute("aria-label", cameraSelect03.title);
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
  updateCamera03Access();
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-language]");
  if (button) setLanguage(button.dataset.language);
});

function renderStoryProgress() {
  const chapter = getCurrentChapter(serverStoryState);
  updateCamera03Access();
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
  if (!presentation) {
    serverEnding.hidden = true;
    serverEnding.removeAttribute("data-ending");
    serverEnding.classList.remove("server-interface__ending--arriving");
    serverEndingArt?.removeAttribute("data-ending");
    return;
  }
  const endingKey = ending.toLowerCase().replaceAll(" ", "-");
  serverEnding.dataset.ending = endingKey;
  if (serverEndingArt) serverEndingArt.dataset.ending = endingKey;
  setLocalizedKey(serverEndingTitle, presentation.title);
  setLocalizedKey(serverEndingCopy, presentation.copy);
  setLocalizedKey(endingAfterword, presentation.afterword);
  if (endingScareActive) {
    serverEnding.hidden = true;
    return;
  }
  if (!serverStoryState.finalScarePlayed) {
    serverStoryState.finalScarePlayed = true;
    storyPersistenceAvailable = saveStoryState(serverStoryState);
    startFinalScare();
    return;
  }
  serverEnding.hidden = false;
  serverEnding.classList.remove("server-interface__ending--arriving");
}

function startFinalScare() {
  if (!endingScare) {
    serverEnding.hidden = false;
    return;
  }
  endingScareActive = true;
  serverEnding.hidden = true;
  serverInterface.inert = true;
  endingScare.hidden = false;
  endingScare.classList.remove("ending-scare--reveal", "ending-scare--exit");
  endingScare.dataset.ending = serverStoryState.ending.toLowerCase().replaceAll(" ", "-");
  endingScare.dataset.phase = "blackout";
  document.body.classList.add("ending-scare-active");
  horrorAudio.silenceForFinalScare();

  finalScareSequence.start({
    reducedMotion: motionReduced || systemMotionReduced,
    onReveal: () => {
      endingScare.dataset.phase = "reveal";
      endingScare.classList.add("ending-scare--reveal");
      horrorAudio.playFinalJumpscare({ impactDelay: 0.78 });
    },
    onEnding: () => {
      serverEnding.hidden = false;
      serverEnding.classList.add("server-interface__ending--arriving");
      endingScare.dataset.phase = "exit";
      endingScare.classList.add("ending-scare--exit");
    },
    onComplete: finishFinalScare,
  });
}

function finishFinalScare() {
  endingScare.hidden = true;
  endingScare.classList.remove("ending-scare--reveal", "ending-scare--exit");
  serverInterface.inert = false;
  document.body.classList.remove("ending-scare-active");
  endingScareActive = false;
  const endingScene = ENDING_AUDIO_SCENES[serverStoryState.ending];
  if (endingScene) horrorAudio.setScene(endingScene);
  horrorAudio.resumeAfterFinalScare();
  serverEndingTitle.focus({ preventScroll: true });
}

function cancelFinalScare() {
  finalScareSequence.cancel();
  endingScare.hidden = true;
  endingScare.classList.remove("ending-scare--reveal", "ending-scare--exit");
  endingScare.removeAttribute("data-ending");
  serverInterface.inert = false;
  document.body.classList.remove("ending-scare-active");
  if (endingScareActive) horrorAudio.resumeAfterFinalScare();
  endingScareActive = false;
}

function refreshCameraLanguage() {
  if (!activeCameraFeed || serverCamera.hidden) return;
  const feed = activeCameraFeed;
  const scene = CAMERA_SCENES[feed.id];
  setLocalizedText(serverCameraTitle, feed.title);
  serverCameraImage.alt = translateStoryText(
    feed.scareTriggered ? scene.scareAlt : scene.alt,
    currentLanguage,
  );
  serverCameraVideo.setAttribute("aria-label", serverCameraImage.alt);
  setLocalizedText(serverCameraSignal, `SIGNAL ${scene.signal}`);
  setLocalizedText(serverCameraCaption, CAMERA_STAGE_LABELS[feed.stage - 1] ?? CAMERA_STAGE_LABELS[0]);
  setLocalizedText(
    serverCameraAlert,
    feed.scareTriggered
      ? "STATIC CLOSE FRAME // THIS IS A STILL IMAGE, NOT VIDEO."
      : feed.anomaly ?? scene.stages[feed.stage - 1] ?? scene.stages[2],
  );
  if (serverCameraSourceNotice) {
    serverCameraSourceNotice.textContent = t(cameraClipReady ? "server.videoSource" : "server.videoUnavailable", currentLanguage);
  }
  updateCameraPlaybackControls();
}

function updateCameraPlaybackControls() {
  if (!serverCameraVideo || !cameraPlayBtn || !cameraPauseBtn) return;
  const playing = cameraClipReady && !serverCameraVideo.paused && !serverCameraVideo.ended;
  setLocalizedKey(
    serverCameraMediaStatus,
    cameraClipReady ? "server.mediaPlaybackStatus" : "server.mediaStaticStatus",
  );
  const playLabel = serverCameraVideo.ended
    ? "server.replay"
    : activeCameraFeed?.hasPlayed
      ? "server.resume"
      : "server.play";
  cameraPlayBtn.hidden = !cameraClipReady;
  cameraPauseBtn.hidden = !cameraClipReady;
  cameraPlayBtn.disabled = !cameraClipReady || playing;
  cameraPauseBtn.disabled = !cameraClipReady || !playing;
  setLocalizedKey(cameraPlayBtn, playLabel);
  setLocalizedKey(cameraPauseBtn, "server.pause");
  cameraPlayBtn.setAttribute("aria-label", t(playLabel, currentLanguage));
  cameraPauseBtn.setAttribute("aria-label", t("server.pause", currentLanguage));
  cameraPlayBtn.title = t(playLabel, currentLanguage);
  cameraPauseBtn.title = t("server.pause", currentLanguage);
  serverCameraScreen.classList.toggle("server-interface__camera-screen--playing", playing);
  serverCameraTimeline.hidden = !cameraClipReady;
}

function updateCameraProgress(mediaTime = serverCameraVideo.currentTime) {
  if (!cameraClipReady || !Number.isFinite(serverCameraVideo.duration) || serverCameraVideo.duration <= 0) return;
  const duration = serverCameraVideo.duration;
  const progress = clamp(mediaTime / duration, 0, 1);
  serverCameraTimeline.value = Math.round(progress * 100);
  setLocalizedText(serverCameraFrame, `FRAME ${String(Math.round(progress * 300)).padStart(4, "0")}`);
  const feed = activeCameraFeed;
  const revealAt = Math.min(CAMERA_SCARE_REVEAL_TIME, Math.max(0, duration - 0.35));
  if (feed?.scare && !feed.scareTriggered && mediaTime >= revealAt) {
    feed.scareTriggered = true;
    serverCameraScreen.classList.add("server-interface__camera-screen--scare-reveal");
    serverStoryState = recordCameraScarePlayed(serverStoryState, feed.id);
    storyPersistenceAvailable = saveStoryState(serverStoryState);
    setLocalizedText(serverCameraAlert, CAMERA_SCENES[feed.id].stages[2]);
    horrorAudio.playCameraStageCue(feed.id, 3);
    appendServerTerminalLine(CAMERA_SCENES[feed.id].clue, "red");
    if (!storyPersistenceAvailable) {
      appendServerTerminalLine("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", "red");
    }
    renderStoryProgress();
  }
}

function scheduleCameraFrameCheck(generation) {
  if (typeof serverCameraVideo.requestVideoFrameCallback !== "function") return;
  cameraFrameCallbackId = serverCameraVideo.requestVideoFrameCallback((_now, metadata) => {
    cameraFrameCallbackId = null;
    if (generation !== cameraPlaybackGeneration || serverCameraVideo.paused) return;
    updateCameraProgress(metadata.mediaTime);
    scheduleCameraFrameCheck(generation);
  });
}

function resetCameraVideo() {
  cameraLoadCancel?.();
  cameraLoadCancel = null;
  cameraPlaybackGeneration += 1;
  if (cameraFrameCallbackId !== null && typeof serverCameraVideo.cancelVideoFrameCallback === "function") {
    serverCameraVideo.cancelVideoFrameCallback(cameraFrameCallbackId);
  }
  cameraFrameCallbackId = null;
  serverCameraVideo.pause();
  serverCameraVideo.removeAttribute("src");
  serverCameraVideo.load();
  serverCameraVideo.hidden = true;
  serverCameraImage.hidden = false;
  cameraClipReady = false;
  cameraPlayBtn.hidden = true;
  cameraPauseBtn.hidden = true;
  serverCameraTimeline.hidden = true;
  setLocalizedKey(serverCameraMediaStatus, "server.mediaStaticStatus");
}

function showStaticCameraScare(feed) {
  if (!feed?.scare || activeCameraFeed?.id !== feed.id || activeCameraFeed.scareTriggered) return;
  if (serverStoryState.cameraScaresPlayed.includes(feed.id)) return;
  const scene = CAMERA_SCENES[feed.id];
  const imageAsset = scene.scareStill;
  activeCameraFeed.scareTriggered = true;
  serverCameraImage.sizes = imageAsset.sizes;
  serverCameraImage.srcset = imageAsset.srcSet;
  serverCameraImage.src = imageAsset.src;
  serverCameraImage.alt = translateStoryText(scene.scareAlt, currentLanguage);
  serverCameraVideo.setAttribute("aria-label", serverCameraImage.alt);
  serverCameraScreen.classList.add("server-interface__camera-screen--still-reveal");
  serverStoryState = recordCameraScarePlayed(serverStoryState, feed.id);
  storyPersistenceAvailable = saveStoryState(serverStoryState);
  horrorAudio.playCameraStageCue(feed.id, 3);
  setLocalizedText(serverCameraAlert, "STATIC CLOSE FRAME // THIS IS A STILL IMAGE, NOT VIDEO.");
  appendServerTerminalLine("STATIC CLOSE FRAME // THIS IS A STILL IMAGE, NOT VIDEO.", "red");
  appendServerTerminalLine(scene.clue, "red");
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", "red");
  }
  renderStoryProgress();
}

async function loadCameraVideo(feed) {
  resetCameraVideo();
  const generation = cameraPlaybackGeneration;
  const source = CAMERA_VIDEO_ASSETS[feed.id];
  setLocalizedKey(serverCameraMediaStatus, "server.mediaCheckingStatus");
  serverCameraSourceNotice.textContent = t("server.videoLoading", currentLanguage);
  try {
    const response = await fetch(source, { method: "HEAD", cache: "force-cache" });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.toLowerCase().startsWith("video/")) {
      if (generation === cameraPlaybackGeneration) {
        serverCameraSourceNotice.textContent = t("server.videoUnavailable", currentLanguage);
        updateCameraPlaybackControls();
        showStaticCameraScare(feed);
      }
      return false;
    }
  } catch {
    if (generation === cameraPlaybackGeneration) {
      serverCameraSourceNotice.textContent = t("server.videoUnavailable", currentLanguage);
      updateCameraPlaybackControls();
      showStaticCameraScare(feed);
    }
    return false;
  }

  if (generation !== cameraPlaybackGeneration || activeCameraFeed?.id !== feed.id) return false;
  const loaded = new Promise((resolve) => {
    let timeout = 0;
    const finish = (success) => {
      if (timeout) window.clearTimeout(timeout);
      if (cameraLoadCancel === cancel) cameraLoadCancel = null;
      serverCameraVideo.removeEventListener("loadedmetadata", onLoaded);
      serverCameraVideo.removeEventListener("error", onError);
      resolve(success);
    };
    const onLoaded = () => finish(true);
    const onError = () => finish(false);
    const cancel = () => finish(false);
    cameraLoadCancel = cancel;
    serverCameraVideo.addEventListener("loadedmetadata", onLoaded, { once: true });
    serverCameraVideo.addEventListener("error", onError, { once: true });
    timeout = window.setTimeout(cancel, 12000);
  });
  serverCameraVideo.src = source;
  serverCameraVideo.load();
  const mediaLoaded = await loaded;
  if (generation !== cameraPlaybackGeneration || activeCameraFeed?.id !== feed.id) return false;
  if (!mediaLoaded || !Number.isFinite(serverCameraVideo.duration) || serverCameraVideo.duration <= 0) {
    serverCameraSourceNotice.textContent = t("server.videoError", currentLanguage);
    resetCameraVideo();
    updateCameraPlaybackControls();
    showStaticCameraScare(feed);
    return false;
  }

  cameraClipReady = true;
  serverCameraVideo.muted = true;
  serverCameraVideo.currentTime = Math.min(
    CAMERA_START_OFFSETS[feed.stage - 1] ?? 0,
    Math.max(0, serverCameraVideo.duration - 0.2),
  );
  activeCameraFeed.startOffset = serverCameraVideo.currentTime;
  serverCameraVideo.hidden = false;
  serverCameraImage.hidden = true;
  serverCameraSourceNotice.textContent = t("server.videoSource", currentLanguage);
  serverCameraTimeline.value = 0;
  updateCameraPlaybackControls();
  return true;
}

function playCameraPlayback() {
  if (!activeCameraFeed || !cameraClipReady) return;
  const feed = activeCameraFeed;
  if (serverCameraVideo.ended || !feed.hasPlayed) {
    serverCameraVideo.currentTime = feed.startOffset ?? 0;
  }
  feed.hasPlayed = true;
  const generation = cameraPlaybackGeneration;
  serverCameraVideo.play().then(() => {
    if (generation !== cameraPlaybackGeneration) return;
    updateCameraPlaybackControls();
    scheduleCameraFrameCheck(generation);
  }).catch(() => {
    setLocalizedText(serverCameraCaption, "CAMERA PLAYBACK COULD NOT START // TAP PLAY TO TRY AGAIN.");
    updateCameraPlaybackControls();
  });
}

serverCameraVideo.addEventListener("timeupdate", () => updateCameraProgress());
serverCameraVideo.addEventListener("ended", () => {
  updateCameraProgress();
  setLocalizedText(serverCameraCaption, "CAMERA PLAYBACK COMPLETE // PRESS REPLAY TO WATCH AGAIN.");
  updateCameraPlaybackControls();
});
serverCameraVideo.addEventListener("pause", updateCameraPlaybackControls);
serverCameraVideo.addEventListener("play", updateCameraPlaybackControls);
serverCameraVideo.addEventListener("error", () => {
  if (!cameraClipReady || !activeCameraFeed) return;
  resetCameraVideo();
  serverCameraSourceNotice.textContent = t("server.videoError", currentLanguage);
  updateCameraPlaybackControls();
});

function renderCameraFeed(feed) {
  if (!feed) return;
  resetCameraVideo();
  activeCameraFeed = { ...feed, hasPlayed: false, scareTriggered: false };
  const scene = CAMERA_SCENES[feed.id];
  const imageAsset = scene.image;
  serverCamera.hidden = false;
  setLocalizedText(serverCameraTitle, feed.title);
  serverCameraImage.sizes = imageAsset.sizes;
  serverCameraImage.srcset = imageAsset.srcSet;
  serverCameraImage.src = imageAsset.src;
  serverCameraImage.hidden = false;
  serverCameraImage.alt = translateStoryText(scene.alt, currentLanguage);
  serverCameraVideo.setAttribute("aria-label", serverCameraImage.alt);
  serverCameraTimestamp.textContent = scene.timestamp;
  setLocalizedText(serverCameraSignal, `SIGNAL ${scene.signal}`);
  setLocalizedText(serverCameraCaption, CAMERA_STAGE_LABELS[feed.stage - 1] ?? CAMERA_STAGE_LABELS[0]);
  setLocalizedText(serverCameraAlert, feed.anomaly ?? scene.stages[feed.stage - 1] ?? scene.stages[2]);
  serverCameraSourceNotice.textContent = t("server.videoUnavailable", currentLanguage);
  serverCameraTimeline.value = 0;
  setLocalizedText(serverCameraFrame, "FRAME 0000");
  serverCameraScreen.dataset.camera = feed.id;
  serverCameraScreen.dataset.stage = String(feed.stage);
  serverCameraScreen.classList.toggle("server-interface__camera-screen--repeat", feed.visitCount > 1);
  serverCameraScreen.classList.remove(
    "server-interface__camera-screen--playing",
    "server-interface__camera-screen--blackout",
    "server-interface__camera-screen--scare-reveal",
    "server-interface__camera-screen--still-reveal",
  );
  horrorAudio.playCameraStageCue(feed.id, feed.stage === 1 ? 1 : 2);
  loadCameraVideo(activeCameraFeed);
  serverCamera.scrollIntoView({ block: "nearest", behavior: motionReduced ? "auto" : "smooth" });
}

function closeCameraFeed() {
  resetCameraVideo();
  activeCameraFeed = null;
  serverCamera.hidden = true;
  serverCameraScreen.classList.remove(
    "server-interface__camera-screen--blackout",
    "server-interface__camera-screen--scare-reveal",
    "server-interface__camera-screen--still-reveal",
    "server-interface__camera-screen--playing",
  );
}

function pauseCameraPlayback() {
  if (!cameraClipReady) return;
  serverCameraVideo.pause();
  updateCameraProgress();
  setLocalizedText(serverCameraCaption, "PLAYBACK PAUSED");
  updateCameraPlaybackControls();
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
  if (connecting && !connected) horrorAudio.playInteractionCue("disconnect");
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
    if (soundEnabled) {
      horrorAudio.setScene(
        ENDING_AUDIO_SCENES[serverStoryState.ending] ?? `chapter-${getCurrentChapter(serverStoryState).number}`,
      );
    }
  }, 0);
  if (serverStoryState.gameStarted && !window.matchMedia("(pointer: coarse)").matches) serverTerminalInput.focus();
}

function returnToArchive() {
  closeCameraFeed();
  horrorAudio.setScene("opening");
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
  horrorAudio.playImpact(0.24);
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
  horrorAudio.playInteractionCue("connect");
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
  horrorAudio.playInteractionCue("disconnect");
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
  cancelFinalScare();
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
  horrorAudio.setScene(`chapter-${getCurrentChapter(serverStoryState).number}`);
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! LOCAL STORAGE IS UNAVAILABLE // THIS STORY MAY NOT SURVIVE A REFRESH.", "red");
  }
  startInvestigationBtn.focus();
}

function runServerCommand(rawCommand) {
  if (endingScareActive) return;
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
  const openingNewFile = canonicalCommand.startsWith("READ ")
    && !serverStoryState.discoveredFiles.includes(canonicalCommand.slice(5).trim());
  appendServerTerminalLine(`NODE_57@UNKNOWN_SERVER:~$ ${command}`, "white");
  const result = processServerCommand(serverStoryState, command);
  serverStoryState = result.state;
  storyPersistenceAvailable = saveStoryState(serverStoryState);
  storySaveCorrupted = false;
  result.lines.forEach(({ text, type }) => appendServerTerminalLine(text, type));
  const hasError = result.lines.some(({ type }) => type === "red");
  const successfulChoice = canonicalCommand.startsWith("CHOOSE ")
    && result.lines.some(({ text }) => /CHOICE SAVED|DECISION UPDATED|DECISION ALREADY SAVED|ENDING SAVED LOCALLY/.test(text));
  const traceActivation = canonicalCommand === "TRACE"
    && result.lines.some(({ text }) => text.startsWith("SIMULATED TRACE"));
  const warning = result.lines.some(({ type, text }) =>
    type === "red" && /SEALED|LOCKED|UNAVAILABLE|NOT FOUND|REQUIREMENT|WARNING|MISSING/.test(text),
  );
  if (successfulChoice && ["CHOOSE FOLLOW SIGNAL", "CHOOSE SEVER LINK"].includes(canonicalCommand)) {
    horrorAudio.playInteractionCue("traceComplete");
  } else if (successfulChoice) horrorAudio.playInteractionCue("choice");
  else if (traceActivation) {
    horrorAudio.playTraceHeartbeat();
  } else if (hasError) horrorAudio.playInteractionCue(warning ? "warning" : "error");
  else if (canonicalCommand.startsWith("READ ")) {
    horrorAudio.playInteractionCue(openingNewFile ? "unlock" : "file");
  } else if (canonicalCommand === "START INVESTIGATION") horrorAudio.playInteractionCue("notification");
  else if (!result.camera && !result.exit) horrorAudio.playInteractionCue("success");
  if (!storyPersistenceAvailable) {
    appendServerTerminalLine("! STORY SAVE FAILED // CHECK BROWSER STORAGE PERMISSIONS.", "red");
    horrorAudio.playInteractionCue("error");
  }
  renderServerChoices(result.actions);
  renderCameraFeed(result.camera);
  horrorAudio.setScene(`chapter-${getCurrentChapter(serverStoryState).number}`);
  renderStoryProgress();

  if (result.camera === null && /^CAMERA(?:\s+(?:01|02|03))?$/.test(canonicalCommand)) {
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

cameraPlayBtn.addEventListener("click", () => {
  horrorAudio.playInteractionCue("playback");
  playCameraPlayback();
});
cameraPauseBtn.addEventListener("click", () => {
  horrorAudio.playInteractionCue("playback");
  pauseCameraPlayback();
});
cameraCloseBtn.addEventListener("click", () => {
  horrorAudio.playInteractionCue("cameraClose");
  closeCameraFeed();
});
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
const SOUND_STORAGE_KEY = "dead_node_sound";
const VOLUME_STORAGE_KEY = "dead_node_volume";
let audioVolume = 0.78;
let soundEnabled = false;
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

try {
  const storedVolume = localStorage.getItem(VOLUME_STORAGE_KEY);
  if (storedVolume !== null) {
    const savedVolume = Number(storedVolume);
    if (Number.isFinite(savedVolume)) audioVolume = Math.max(0, Math.min(1, savedVolume));
  }
} catch {
  audioVolume = 0.78;
}

const horrorAudio = createHorrorAudioSystem({ isEnabled: () => soundEnabled });
horrorAudio.setVolume(audioVolume);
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
  "#camera-close-btn",
  "#modal-close",
  "[data-terminal-command]",
  "button[type='submit']",
];

document.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!button || button.disabled || button.matches(BUTTON_SOUND_EXCLUSIONS.join(","))) return;
  horrorAudio.playInteractionCue("button");
}, true);

serverTerminalInput.addEventListener("input", () => {
  horrorAudio.playTerminalTypingTick();
});

function saveSoundPreference() {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, soundEnabled ? "on" : "off");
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
}

function updateAudioVolume(value, persist = false) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return;
  audioVolume = Math.max(0, Math.min(1, volume));
  horrorAudio.setVolume(audioVolume);
  updateSoundUi();
  if (persist) {
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(audioVolume));
    } catch {
      /* Volume remains adjustable for this page if storage is blocked. */
    }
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

function setSoundEnabled(enabled, { feedback = true } = {}) {
  soundEnabled = Boolean(enabled);
  saveSoundPreference();
  updateSoundUi();
  if (!soundEnabled) {
    horrorAudio.setEnabled(false);
    return;
  }
  const scene = serverInterface.hidden
    ? "opening"
    : ENDING_AUDIO_SCENES[serverStoryState.ending] ?? `chapter-${getCurrentChapter(serverStoryState).number}`;
  horrorAudio.setScene(scene);
  horrorAudio.setEnabled(true).then((started) => {
    if (!started || !soundEnabled) return;
    audioGestureUnlocked = true;
    window.removeEventListener("pointerdown", unlockAudioOnGesture);
    window.removeEventListener("keydown", unlockAudioOnGesture);
    if (feedback) horrorAudio.playRelayConfirm();
  });
}

function unlockAudioOnGesture(event) {
  if (!soundEnabled || audioGestureUnlocked) return;
  const target = event.target instanceof Element
    ? event.target.closest("#sound-toggle, #server-sound-toggle, #enter-silent-btn")
    : null;
  if (target) return;
  const introGateElement = document.querySelector("#intro-gate");
  if (introGateElement && !introGateElement.hidden) return;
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
  if (document.hidden) horrorAudio.suspend();
  else if (soundEnabled) horrorAudio.resume();
});
window.addEventListener("pagehide", () => horrorAudio.dispose());
window.addEventListener("pageshow", (event) => {
  if (event.persisted && soundEnabled) horrorAudio.resume();
});

soundToggle?.addEventListener("click", () => {
  setSoundEnabled(!soundEnabled);
});
serverSoundToggle?.addEventListener("click", () => setSoundEnabled(!soundEnabled));
[soundVolume, serverSoundVolume].forEach((control) => {
  control?.addEventListener("input", (event) => updateAudioVolume(event.currentTarget.value));
  control?.addEventListener("change", (event) => updateAudioVolume(event.currentTarget.value, true));
});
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
      "intro-scare--silence",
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
    setIntroStage(null);
    introGate.hidden = true;
    introScare.hidden = true;
    introScare.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onIntroKey);
    horrorAudio.resumeAfterOpeningScare();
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
      horrorAudio.playIntroBuildup(1.26);
    }, 650));

    /* Step 3: Faces blend together and swell toward the camera */
    timers.push(setTimeout(() => {
      if (introFeedLabel) setLocalizedText(introFeedLabel, "SIGNAL OVERLAP // DO NOT LOOK");
      setIntroStage("intro-scare--merge");
    }, 2100));

    /* Brief silence before the reveal clears the continuous soundtrack. */
    timers.push(setTimeout(() => {
      setIntroStage("intro-scare--silence");
      horrorAudio.silenceForOpeningScare();
    }, 3300));

    /* Step 4: Sudden VHS/red glitch distortion, shake, and synchronized horror sting */
    timers.push(setTimeout(() => {
      if (introFeedLabel) setLocalizedText(introFeedLabel, "SIGNAL BREACH // CAM-57");
      setIntroStage("intro-scare--strike");
      horrorAudio.playOpeningJumpscare();
    }, 4250));

    /* Step 5: Rapid cut to the untouched DEAD NODE homepage */
    timers.push(setTimeout(() => {
      introScare.classList.add("intro-scare--exit");
    }, 5000));

    timers.push(setTimeout(finishIntro, 5400));
  }

  enterSoundBtn?.addEventListener("click", () => {
    setSoundEnabled(true, { feedback: false });
    startSequence();
  }, { once: true });

  enterSilentBtn?.addEventListener("click", () => {
    setSoundEnabled(false);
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

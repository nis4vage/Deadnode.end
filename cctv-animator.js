/**
 * Code-driven animated CCTV scene controller for DEAD NODE.
 * Coordinates live timestamps, irregular analog interference pulses,
 * camera-specific Visit 3 scare sequences, and clean pause/stop lifecycles.
 * No continuous requestAnimationFrame canvas loop is used; CSS handles smooth
 * ambient loops while lightweight timers schedule irregular anomalies.
 */

export const ESCALATION_LEVELS = [
  { level: 1, code: "NORMAL", signalDelta: 0 },
  { level: 2, code: "SUSPICIOUS", signalDelta: -7 },
  { level: 3, code: "DISTURBING", signalDelta: -15 },
  { level: 4, code: "DANGEROUS", signalDelta: -24 },
  { level: 5, code: "CRITICAL", signalDelta: -34 },
];

export function getCameraEscalation(visitCount) {
  const visits = Math.max(1, Math.floor(Number(visitCount) || 1));
  const index = Math.min(ESCALATION_LEVELS.length - 1, visits - 1);
  return { ...ESCALATION_LEVELS[index], visitCount: visits };
}

/**
 * Deterministic within-recording anomaly timelines per camera and visit level.
 * Strictly isolated: Camera 03's pale elongated creature NEVER appears in Camera 01 or 02.
 */
export const CAMERA_VISIT_ANOMALIES = {
  "01": {
    1: [
      { id: "01-v1-flicker", kind: "light", startSec: 3, endSec: 5, freeze: false, label: "CORRIDOR FLUORESCENT INSTABILITY" },
    ],
    2: [
      { id: "01-v1-flicker", kind: "light", startSec: 2, endSec: 4, freeze: false, label: "CORRIDOR FLUORESCENT INSTABILITY" },
      { id: "01-v2-shadow", kind: "shadow", startSec: 5, endSec: 8, freeze: false, label: "DISTANT SHADOW IN CORRIDOR" },
    ],
    3: [
      { id: "01-v3-shift", kind: "environment", startSec: 3, endSec: 6, freeze: true, label: "CORRIDOR OBJECT SHIFT // FRAME FREEZE" },
      { id: "01-v2-shadow", kind: "shadow", startSec: 7, endSec: 10, freeze: false, label: "DISTANT SHADOW LINGERING" },
    ],
    4: [
      { id: "01-v3-shift", kind: "environment", startSec: 2, endSec: 4, freeze: false, label: "CORRIDOR LAYOUT INCONSISTENCY" },
      { id: "01-v4-relocated-shadow", kind: "shadow", startSec: 5, endSec: 9, freeze: true, label: "SHADOW RELOCATED NEAR HUB" },
    ],
    5: [
      { id: "01-v4-relocated-shadow", kind: "shadow", startSec: 2, endSec: 4, freeze: false, label: "CORRIDOR SHADOW APPROACHING" },
      { id: "01-v5-silhouette", kind: "silhouette", startSec: 5, endSec: 9, freeze: true, label: "DISTURBING CORRIDOR SILHOUETTE DETECTED" },
    ],
  },
  "02": {
    1: [
      { id: "02-v1-leds", kind: "light", startSec: 3, endSec: 5, freeze: false, label: "ORDINARY SERVER STATUS BLINK" },
    ],
    2: [
      { id: "02-v2-irregular-leds", kind: "light", startSec: 2, endSec: 6, freeze: false, label: "IRREGULAR RACK LED PATTERN" },
    ],
    3: [
      { id: "02-v2-irregular-leds", kind: "light", startSec: 2, endSec: 4, freeze: false, label: "IRREGULAR RACK LED PATTERN" },
      { id: "02-v3-reflection", kind: "reflection", startSec: 5, endSec: 8, freeze: true, label: "SUSPICIOUS REFLECTION ON GLASS" },
    ],
    4: [
      { id: "02-v4-rack-shift", kind: "environment", startSec: 3, endSec: 6, freeze: true, label: "SERVER RACK POSITION ALTERED" },
      { id: "02-v3-reflection", kind: "reflection", startSec: 7, endSec: 10, freeze: false, label: "REFLECTION DOES NOT MATCH ROOM" },
    ],
    5: [
      { id: "02-v4-rack-shift", kind: "environment", startSec: 2, endSec: 4, freeze: false, label: "ELECTRICAL INTERFERENCE BETWEEN RACKS" },
      { id: "02-v5-silhouette", kind: "silhouette", startSec: 5, endSec: 9, freeze: true, label: "UNEXPLAINED SILHOUETTE BETWEEN RACKS" },
    ],
  },
  "03": {
    1: [
      { id: "03-v1-subtle", kind: "environment", startSec: 3, endSec: 5, freeze: false, label: "FAINT YARD LIGHT IRREGULARITY" },
    ],
    2: [
      { id: "03-v2-far-silhouette", kind: "creature", startSec: 4, endSec: 7, freeze: false, label: "BARELY VISIBLE ELONGATED SILHOUETTE FAR BACK" },
    ],
    3: [
      { id: "03-v3-shifted-creature", kind: "creature", startSec: 3, endSec: 7, freeze: true, label: "PALE CREATURE SHIFTED POSITION IN YARD" },
    ],
    4: [
      { id: "03-v3-shifted-creature", kind: "creature", startSec: 2, endSec: 4, freeze: false, label: "ELONGATED LIMBS VISIBLE NEAR FENCE" },
      { id: "03-v4-anatomy", kind: "creature", startSec: 5, endSec: 9, freeze: true, label: "PALE ELONGATED ANATOMY RECOGNIZABLE" },
    ],
    5: [
      { id: "03-v4-anatomy", kind: "creature", startSec: 2, endSec: 4, freeze: false, label: "CREATURE TURNING TOWARD CAMERA 03" },
      { id: "03-v5-close-creature", kind: "creature", startSec: 5, endSec: 10, freeze: true, label: "PALE ELONGATED CREATURE CLOSER TO LENS" },
    ],
  },
};

export function getCameraVisitAnomalies(cameraId, visitCount) {
  const table = CAMERA_VISIT_ANOMALIES[cameraId];
  if (!table) return [];
  const visits = Math.max(1, Math.floor(Number(visitCount) || 1));
  const tier = Math.min(5, visits);
  const base = table[tier] ?? [];
  // Later visits (6+) keep escalating timing subtly without losing continuity
  if (visits <= 5) return base;
  const shift = (visits - 5) % 2;
  return base.map((event) => ({
    ...event,
    startSec: Math.max(1, event.startSec - shift),
    endSec: event.endSec + 1,
    evolved: true,
  }));
}

export const CAMERA_PROFILES = {
  "01": {
    id: "01",
    name: "ACCESS TUNNEL & HUB",
    width: 1376,
    height: 768,
    baseTimestamp: "03:51:02",
    baseSignal: 61,
    glitchInterval: { 1: [4200, 7600], 2: [2200, 4600], 3: [1500, 3200] },
    scare: {
      delayMs: 2100,
      blackoutMs: 540,
      revealMs: 1250,
    },
  },
  "02": {
    id: "02",
    name: "B1 STAIRWELL",
    width: 1599,
    height: 1200,
    baseTimestamp: "03:14:27",
    baseSignal: 38,
    glitchInterval: { 1: [4600, 8200], 2: [2400, 4900], 3: [1600, 3400] },
    scare: {
      delayMs: 2250,
      blackoutMs: 600,
      revealMs: 1300,
    },
  },
  "03": {
    id: "03",
    name: "WAREHOUSE YARD",
    width: 1599,
    height: 1200,
    baseTimestamp: "03:22:45",
    baseSignal: 14,
    glitchInterval: { 1: [3900, 7200], 2: [2000, 4300], 3: [1400, 2900] },
    scare: {
      delayMs: 2000,
      blackoutMs: 560,
      revealMs: 1350,
    },
  },
};

export function parseTimestampSeconds(timestamp) {
  const parts = String(timestamp || "03:17:00").split(":").map((part) => Number.parseInt(part, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return 3 * 3600 + 17 * 60;
  return (parts[0] * 3600 + parts[1] * 60 + parts[2]) % 86400;
}

export function formatTimestampSeconds(totalSeconds) {
  const normalized = ((Math.floor(totalSeconds) % 86400) + 86400) % 86400;
  const hours = Math.floor(normalized / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  const seconds = normalized % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

export function createCctvAnimator({
  setTimeoutFn = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeoutFn = (id) => globalThis.clearTimeout(id),
  setIntervalFn = (fn, ms) => globalThis.setInterval(fn, ms),
  clearIntervalFn = (id) => globalThis.clearInterval(id),
  randomFn = () => Math.random(),
} = {}) {
  let active = false;
  let paused = false;
  let hidden = false;
  let reducedMotion = false;
  let cameraId = null;
  let stage = 1;
  let visitCount = 1;
  let escalation = getCameraEscalation(1);
  let activeAnomalies = [];
  let activeAnomalyId = null;
  let triggeredAnomalyIds = new Set();
  let scarePending = false;
  let scarePhase = "idle"; // "idle" | "blackout" | "reveal" | "done"
  let elapsedSeconds = 0;
  let baseSeconds = 0;
  let frameCount = 0;
  let callbacks = {};

  let clockIntervalId = null;
  let glitchTimeoutId = null;
  let glitchClearTimeoutId = null;
  let scareDelayTimeoutId = null;
  let scareRevealTimeoutId = null;
  let scareFinishTimeoutId = null;

  function clearClock() {
    if (clockIntervalId !== null) {
      clearIntervalFn(clockIntervalId);
      clockIntervalId = null;
    }
  }

  function clearGlitchTimers() {
    if (glitchTimeoutId !== null) {
      clearTimeoutFn(glitchTimeoutId);
      glitchTimeoutId = null;
    }
    if (glitchClearTimeoutId !== null) {
      clearTimeoutFn(glitchClearTimeoutId);
      glitchClearTimeoutId = null;
    }
  }

  function clearScareTimers() {
    if (scareDelayTimeoutId !== null) {
      clearTimeoutFn(scareDelayTimeoutId);
      scareDelayTimeoutId = null;
    }
    if (scareRevealTimeoutId !== null) {
      clearTimeoutFn(scareRevealTimeoutId);
      scareRevealTimeoutId = null;
    }
    if (scareFinishTimeoutId !== null) {
      clearTimeoutFn(scareFinishTimeoutId);
      scareFinishTimeoutId = null;
    }
  }

  function isRunning() {
    return active && !paused && !hidden;
  }

  function currentStageTier() {
    if (escalation.level <= 1) return 1;
    if (escalation.level <= 2) return 2;
    return 3;
  }

  function evaluateTimedAnomalies(sec) {
    if (!cameraId || !activeAnomalies.length) return;
    // Loop recording anomaly cycle every 12 seconds so players can inspect repeated passes
    const cycleSec = sec % 12;
    const match = activeAnomalies.find((ev) => cycleSec >= ev.startSec && cycleSec < ev.endSec) ?? null;
    const nextId = match ? match.id : null;
    if (nextId === activeAnomalyId) return;
    activeAnomalyId = nextId;
    if (match) {
      const firstOccurrence = !triggeredAnomalyIds.has(match.id);
      triggeredAnomalyIds.add(match.id);
      callbacks.onAnomalyChange?.({
        cameraId,
        visitCount,
        level: escalation.level,
        anomalyId: match.id,
        kind: match.kind,
        label: match.label,
        freeze: Boolean(match.freeze) && !reducedMotion,
        firstOccurrence,
        active: true,
      });
    } else {
      callbacks.onAnomalyChange?.({
        cameraId,
        visitCount,
        level: escalation.level,
        anomalyId: null,
        kind: null,
        label: null,
        freeze: false,
        firstOccurrence: false,
        active: false,
      });
    }
  }

  function scheduleNextGlitch() {
    clearGlitchTimers();
    if (!isRunning() || reducedMotion || !cameraId) return;
    const profile = CAMERA_PROFILES[cameraId];
    if (!profile) return;
    const tier = currentStageTier();
    const [minMs, maxMs] = profile.glitchInterval[tier] ?? profile.glitchInterval[1];
    const delay = Math.round(minMs + randomFn() * (maxMs - minMs));

    glitchTimeoutId = setTimeoutFn(() => {
      glitchTimeoutId = null;
      if (!isRunning() || reducedMotion) return;
      const topPercent = Math.round(12 + randomFn() * 72);
      const heightPx = tier === 1 ? Math.round(4 + randomFn() * 6) : Math.round(8 + randomFn() * 14);
      const durationMs = tier === 1 ? 160 : tier === 2 ? 230 : 280;
      const intensity = tier === 1 ? "subtle" : tier === 2 ? "medium" : "heavy";
      callbacks.onGlitch?.({ cameraId, topPercent, heightPx, intensity, active: true });

      glitchClearTimeoutId = setTimeoutFn(() => {
        glitchClearTimeoutId = null;
        callbacks.onGlitch?.({ cameraId, topPercent, heightPx, intensity, active: false });
        if (isRunning() && !reducedMotion) scheduleNextGlitch();
      }, durationMs);
    }, delay);
  }

  function startClock() {
    clearClock();
    if (!isRunning()) return;
    clockIntervalId = setIntervalFn(() => {
      if (!isRunning()) return;
      elapsedSeconds += 1;
      frameCount = (frameCount + 15) % 9999;
      evaluateTimedAnomalies(elapsedSeconds);
      callbacks.onTick?.({
        cameraId,
        timestamp: formatTimestampSeconds(baseSeconds + elapsedSeconds),
        frame: frameCount,
        elapsedSeconds,
      });
    }, 1000);
  }

  function scheduleScareIfNeeded() {
    clearScareTimers();
    if (!isRunning() || !scarePending || scarePhase !== "idle" || !cameraId) return;
    const profile = CAMERA_PROFILES[cameraId];
    if (!profile) return;
    const { delayMs, blackoutMs, revealMs } = profile.scare;
    const effectiveDelay = reducedMotion ? 900 : delayMs;
    const effectiveBlackout = reducedMotion ? 320 : blackoutMs;
    const effectiveReveal = reducedMotion ? 900 : revealMs;

    scareDelayTimeoutId = setTimeoutFn(() => {
      scareDelayTimeoutId = null;
      if (!isRunning() || !scarePending) return;
      scarePhase = "blackout";
      callbacks.onScarePhase?.({ cameraId, phase: "blackout" });

      scareRevealTimeoutId = setTimeoutFn(() => {
        scareRevealTimeoutId = null;
        if (!active) return;
        scarePending = false;
        scarePhase = "reveal";
        callbacks.onScarePhase?.({ cameraId, phase: "reveal" });

        scareFinishTimeoutId = setTimeoutFn(() => {
          scareFinishTimeoutId = null;
          if (!active) return;
          scarePhase = "done";
          callbacks.onScarePhase?.({ cameraId, phase: "done" });
        }, effectiveReveal);
      }, effectiveBlackout);
    }, effectiveDelay);
  }

  function syncRunningState() {
    if (!active) {
      clearClock();
      clearGlitchTimers();
      clearScareTimers();
      return;
    }
    if (!isRunning()) {
      clearClock();
      clearGlitchTimers();
      if (scarePhase === "idle") clearScareTimers();
      callbacks.onGlitch?.({ cameraId, active: false });
      callbacks.onStateChange?.(getState());
      return;
    }
    startClock();
    if (!reducedMotion) scheduleNextGlitch();
    else {
      clearGlitchTimers();
      callbacks.onGlitch?.({ cameraId, active: false });
    }
    if (scarePending && scarePhase === "idle") scheduleScareIfNeeded();
    callbacks.onStateChange?.(getState());
  }

  function start({
    id,
    stage: nextStage = 1,
    visitCount: nextVisitCount = nextStage,
    scare = false,
    reducedMotion: nextReduced = reducedMotion,
    hidden: nextHidden = hidden,
    onTick,
    onGlitch,
    onScarePhase,
    onAnomalyChange,
    onStateChange,
  }) {
    stop();
    const profile = CAMERA_PROFILES[id];
    if (!profile) return;
    active = true;
    paused = false;
    cameraId = id;
    stage = Math.max(1, Number(nextStage) || 1);
    visitCount = Math.max(1, Number(nextVisitCount) || stage);
    escalation = getCameraEscalation(visitCount);
    activeAnomalies = getCameraVisitAnomalies(id, visitCount);
    activeAnomalyId = null;
    triggeredAnomalyIds = new Set();
    scarePending = Boolean(scare);
    scarePhase = "idle";
    reducedMotion = Boolean(nextReduced);
    hidden = Boolean(nextHidden);
    baseSeconds = parseTimestampSeconds(profile.baseTimestamp);
    elapsedSeconds = 0;
    frameCount = (stage - 1) * 45;
    callbacks = { onTick, onGlitch, onScarePhase, onAnomalyChange, onStateChange };

    callbacks.onAnomalyChange?.({
      cameraId,
      visitCount,
      level: escalation.level,
      anomalyId: null,
      kind: null,
      label: null,
      freeze: false,
      firstOccurrence: false,
      active: false,
    });
    callbacks.onTick?.({
      cameraId,
      timestamp: formatTimestampSeconds(baseSeconds),
      frame: frameCount,
      elapsedSeconds: 0,
    });
    syncRunningState();
  }

  function pause() {
    if (!active || paused) return;
    paused = true;
    syncRunningState();
  }

  function resume() {
    if (!active || !paused) return;
    paused = false;
    syncRunningState();
  }

  function stop() {
    const wasActive = active;
    const prevCamera = cameraId;
    active = false;
    paused = false;
    cameraId = null;
    activeAnomalies = [];
    activeAnomalyId = null;
    triggeredAnomalyIds = new Set();
    scarePending = false;
    scarePhase = "idle";
    clearClock();
    clearGlitchTimers();
    clearScareTimers();
    if (wasActive) {
      callbacks.onGlitch?.({ cameraId: prevCamera, active: false });
      callbacks.onAnomalyChange?.({ cameraId: prevCamera, active: false, anomalyId: null, freeze: false });
      callbacks.onStateChange?.(getState());
    }
    callbacks = {};
  }

  function setReducedMotion(nextReduced) {
    const normalized = Boolean(nextReduced);
    if (normalized === reducedMotion) return;
    reducedMotion = normalized;
    syncRunningState();
  }

  function setHidden(nextHidden) {
    const normalized = Boolean(nextHidden);
    if (normalized === hidden) return;
    hidden = normalized;
    syncRunningState();
  }

  function getState() {
    return {
      active,
      paused,
      hidden,
      reducedMotion,
      running: isRunning(),
      cameraId,
      stage,
      visitCount,
      escalationLevel: escalation.level,
      escalationCode: escalation.code,
      activeAnomalyId,
      scarePending,
      scarePhase,
      elapsedSeconds,
      frameCount,
    };
  }

  return {
    start,
    pause,
    resume,
    stop,
    setReducedMotion,
    setHidden,
    getState,
  };
}

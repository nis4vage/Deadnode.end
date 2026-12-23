/**
 * Code-driven animated CCTV scene controller for DEAD NODE.
 * Coordinates live timestamps, irregular analog interference pulses,
 * the one-time Camera 03 second-visit scare, and clean pause/stop lifecycles.
 * No continuous requestAnimationFrame canvas loop is used; CSS handles smooth
 * ambient loops while lightweight timers schedule irregular anomalies.
 */

export const ESCALATION_LEVELS = [
  { level: 1, code: "SUSPICIOUS", signalDelta: -8 },
  { level: 2, code: "CRITICAL", signalDelta: -32 },
];

export function getCameraEscalation(visitCount) {
  const visits = Math.max(1, Math.min(2, Math.floor(Number(visitCount) || 1)));
  return { ...ESCALATION_LEVELS[visits - 1], visitCount: visits };
}

/**
 * Deterministic within-recording anomaly timelines per camera and visit level.
 * Strictly isolated: Camera 03's pale elongated creature NEVER appears in Camera 01 or 02.
 */
export const CAMERA_VISIT_ANOMALIES = {
  "01": {
    1: [
      { id: "01-v1-flicker", kind: "light", startSec: 2, endSec: 4, freeze: false, label: "CORRIDOR FLUORESCENT INSTABILITY" },
      { id: "01-v1-motion", kind: "shadow", startSec: 6, endSec: 8, freeze: false, label: "UNRESOLVED MOTION AT FAR CORRIDOR EDGE" },
      { id: "01-v1-door-seal", kind: "environment", startSec: 10, endSec: 12, freeze: false, label: "SERVICE DOOR SEAL SHIFTS WITHOUT OPENING" },
    ],
    2: [
      { id: "01-v2-shadow", kind: "shadow", startSec: 1, endSec: 3, freeze: false, label: "DISTANT SHADOW CROSSES CORRIDOR" },
      { id: "01-v2-object-shift", kind: "environment", startSec: 4, endSec: 6, freeze: true, label: "CORRIDOR OBJECT HAS CHANGED POSITION" },
      { id: "01-v2-door-opening", kind: "environment", startSec: 7, endSec: 9, freeze: false, label: "SERVICE DOOR OPENS A FEW CENTIMETERS" },
      { id: "01-v2-silhouette", kind: "silhouette", startSec: 10, endSec: 12, freeze: true, label: "THREATENING SILHOUETTE AT FAR CORRIDOR END", evidenceId: "CAM01_RELOCATED_SHADOW" },
    ],
  },
  "02": {
    1: [
      { id: "02-v1-leds", kind: "light", startSec: 2, endSec: 4, freeze: false, label: "B1 LANDING LIGHTS DESYNCHRONIZED" },
      { id: "02-v1-interference", kind: "signal", startSec: 6, endSec: 8, freeze: false, label: "BRIEF ELECTRICAL SIGNAL INTERFERENCE" },
      { id: "02-v1-fan-stop", kind: "environment", startSec: 10, endSec: 12, freeze: false, label: "LANDING LIGHT FADES WHILE THE EXIT SIGN STAYS LIT" },
    ],
    2: [
      { id: "02-v2-rack-shift", kind: "environment", startSec: 1, endSec: 3, freeze: true, label: "STAIRWELL SHADOW POSITION HAS SHIFTED" },
      { id: "02-v2-reflection", kind: "reflection", startSec: 4, endSec: 6, freeze: false, label: "HANDRAIL REFLECTION MOVES BEFORE THE LANDING LIGHTS", evidenceId: "CAM02_FALSE_REFLECTION" },
      { id: "02-v2-electrical-arc", kind: "signal", startSec: 7, endSec: 9, freeze: false, label: "ELECTRICAL ARC FLASHES ABOVE THE ACCESS LANDING" },
      { id: "02-v2-silhouette", kind: "silhouette", startSec: 10, endSec: 12, freeze: true, label: "MOVEMENT BETWEEN STAIRWELL LANDINGS" },
    ],
  },
  "03": {
    1: [
      { id: "03-v1-subtle", kind: "environment", startSec: 1, endSec: 3, freeze: false, label: "FAINT YARD LIGHT IRREGULARITY" },
      { id: "03-v1-far-silhouette", kind: "creature", startSec: 6, endSec: 8, freeze: false, label: "ELONGATED FIGURE BARELY VISIBLE AT DISTANCE" },
      { id: "03-v1-reflection", kind: "reflection", startSec: 10, endSec: 12, freeze: false, label: "A SECOND SHADOW REFLECTS IN THE WET GROUND" },
    ],
    2: [
      { id: "03-v2-close-creature", kind: "creature", startSec: 2, endSec: 5, freeze: false, label: "PALE ENTITY HAS MOVED SIGNIFICANTLY CLOSER" },
      { id: "03-v2-reflection", kind: "reflection", startSec: 6, endSec: 8, freeze: false, label: "ENTITY REFLECTION REMAINS AFTER THE SIGNAL BREAK" },
      { id: "03-v2-position-change", kind: "creature", startSec: 9, endSec: 12, freeze: true, label: "ENTITY POSITION CHANGED AFTER SIGNAL LOSS", evidenceId: "CAM03_POSITION_SHIFT" },
    ],
  },
};

export function getCameraVisitAnomalies(cameraId, visitCount) {
  const table = CAMERA_VISIT_ANOMALIES[cameraId];
  if (!table) return [];
  const tier = Math.max(1, Math.min(2, Math.floor(Number(visitCount) || 1)));
  return table[tier] ?? [];
}

const clampUnit = (value) => Math.max(0, Math.min(0.999999, Number(value) || 0));

/**
 * Reorders known events and shifts their reveal times per recording. Event
 * identities and camera restrictions stay fixed, while replay timing varies.
 */
export function createAnomalySchedule(events, randomFn = Math.random) {
  if (!Array.isArray(events) || events.length === 0) return [];
  const ordered = [...events];
  for (let index = ordered.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(clampUnit(randomFn()) * (index + 1));
    [ordered[index], ordered[swapIndex]] = [ordered[swapIndex], ordered[index]];
  }

  const cycleLengthSeconds = 24;
  const firstStart = 2;
  const lastStart = Math.max(firstStart, 18 - Math.min(1, ordered.length * 0.15));
  const interval = ordered.length > 1 ? (lastStart - firstStart) / (ordered.length - 1) : 0;
  return ordered.map((event, index) => {
    const jitterLimit = Math.min(0.85, interval * 0.18);
    const jitter = (clampUnit(randomFn()) * 2 - 1) * jitterLimit;
    const startSec = Math.max(firstStart, Math.min(lastStart, firstStart + interval * index + jitter));
    return {
      ...event,
      startSec,
      endSec: startSec + 2,
      cycleLengthSeconds,
    };
  }).sort((a, b) => a.startSec - b.startSec);
}

export const CAMERA_PROFILES = {
  "01": {
    id: "01",
    name: "SERVICE CORRIDOR",
    width: 960,
    height: 720,
    baseTimestamp: "03:51:02",
    baseSignal: 61,
    glitchInterval: { 1: [5200, 8400], 2: [2800, 5200] },
  },
  "02": {
    id: "02",
    name: "B1 STAIRWELL",
    width: 1599,
    height: 1200,
    baseTimestamp: "03:14:27",
    baseSignal: 38,
    glitchInterval: { 1: [5400, 8600], 2: [2600, 4800] },
  },
  "03": {
    id: "03",
    name: "WAREHOUSE YARD",
    width: 1200,
    height: 900,
    baseTimestamp: "03:22:45",
    baseSignal: 14,
    glitchInterval: { 1: [6000, 9200], 2: [2200, 4200] },
    scare: {
      delayMs: 7600,
      tensionMs: 1100,
      blackoutMs: 160,
      revealMs: 1250,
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
  let anomalyCycleSeconds = 24;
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
  let scareTensionTimeoutId = null;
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
    if (scareTensionTimeoutId !== null) {
      clearTimeoutFn(scareTensionTimeoutId);
      scareTensionTimeoutId = null;
    }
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
    return Math.min(2, escalation.level);
  }

  function evaluateTimedAnomalies(sec) {
    if (!cameraId || !activeAnomalies.length) return;
    const cycleSec = sec % anomalyCycleSeconds;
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
        evidenceId: match.evidenceId ?? null,
        freeze: Boolean(match.freeze) && !reducedMotion,
        firstOccurrence,
        active: true,
        timestamp: formatTimestampSeconds(baseSeconds + sec),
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
        timestamp: formatTimestampSeconds(baseSeconds + sec),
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
    const effectiveTension = Math.min(
      effectiveDelay,
      Math.max(0, Math.floor(Number(profile.scare.tensionMs) || 0)),
    );
    const effectiveBlackout = reducedMotion ? 320 : blackoutMs;
    const effectiveReveal = reducedMotion ? 900 : revealMs;

    if (effectiveTension > 0) {
      scareTensionTimeoutId = setTimeoutFn(() => {
        scareTensionTimeoutId = null;
        if (!isRunning() || !scarePending || scarePhase !== "idle") return;
        scarePhase = "tension";
        callbacks.onScarePhase?.({
          cameraId,
          phase: "tension",
          timestamp: formatTimestampSeconds(baseSeconds + elapsedSeconds),
          elapsedSeconds,
        });
      }, Math.max(0, effectiveDelay - effectiveTension));
    }

    scareDelayTimeoutId = setTimeoutFn(() => {
      scareDelayTimeoutId = null;
      if (!isRunning() || !scarePending) return;
      scarePhase = "blackout";
      callbacks.onScarePhase?.({
        cameraId,
        phase: "blackout",
        timestamp: formatTimestampSeconds(baseSeconds + elapsedSeconds),
        elapsedSeconds,
      });

      scareRevealTimeoutId = setTimeoutFn(() => {
        scareRevealTimeoutId = null;
        if (!active) return;
        scarePending = false;
        scarePhase = "reveal";
        callbacks.onScarePhase?.({
          cameraId,
          phase: "reveal",
          timestamp: formatTimestampSeconds(baseSeconds + elapsedSeconds),
          elapsedSeconds,
        });

        scareFinishTimeoutId = setTimeoutFn(() => {
          scareFinishTimeoutId = null;
          if (!active) return;
          scarePhase = "done";
          callbacks.onScarePhase?.({
            cameraId,
            phase: "done",
            timestamp: formatTimestampSeconds(baseSeconds + elapsedSeconds),
            elapsedSeconds,
          });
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
      if (scarePhase === "tension") {
        clearScareTimers();
        scarePhase = "idle";
        callbacks.onScarePhase?.({
          cameraId,
          phase: "cancelled",
          timestamp: formatTimestampSeconds(baseSeconds + elapsedSeconds),
          elapsedSeconds,
        });
      } else if (scarePhase === "idle") clearScareTimers();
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
    stage = Math.max(1, Math.min(2, Number(nextStage) || 1));
    visitCount = Math.max(1, Number(nextVisitCount) || stage);
    escalation = getCameraEscalation(visitCount);
    activeAnomalies = createAnomalySchedule(getCameraVisitAnomalies(id, visitCount), randomFn);
    anomalyCycleSeconds = activeAnomalies[0]?.cycleLengthSeconds ?? 24;
    activeAnomalyId = null;
    triggeredAnomalyIds = new Set();
    scarePending = Boolean(scare && id === "03" && stage === 2);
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
    anomalyCycleSeconds = 24;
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

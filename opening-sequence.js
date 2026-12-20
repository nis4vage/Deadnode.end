/**
 * Opening jumpscare sequence controller for DEAD NODE.
 * Enforces the 4-phase startup sequence:
 *   1. Total darkness (4500ms, silent, no visible elements)
 *   2. Sudden reveal (no fade-in) + synchronized opening audio
 *   3. Visual impact (rapid zoom-in, screen shake, VHS/RGB, brief white flash)
 *   4. Brief hold -> fade to black -> reveal main menu
 */

export const OPENING_TIMING = {
  darknessMs: 4500,
  impactHoldMs: 1150,
  fadeToBlackMs: 380,
  exitFadeMs: 340,
};

export function createOpeningSequence({
  setTimeoutFn = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeoutFn = (id) => globalThis.clearTimeout(id),
} = {}) {
  let active = false;
  let completed = false;
  let phase = "idle"; // "idle" | "darkness" | "impact" | "fade-black" | "exit" | "done"
  let timers = [];

  function clearTimers() {
    for (const id of timers) clearTimeoutFn(id);
    timers = [];
  }

  function start({
    reducedMotion = false,
    onDarkness,
    onImpact,
    onFadeToBlack,
    onExit,
    onComplete,
  } = {}) {
    if (active || completed) return false;
    active = true;
    phase = "darkness";
    clearTimers();
    onDarkness?.();

    const darknessMs = OPENING_TIMING.darknessMs;
    const impactHoldMs = reducedMotion ? 900 : OPENING_TIMING.impactHoldMs;
    const fadeToBlackMs = reducedMotion ? 220 : OPENING_TIMING.fadeToBlackMs;
    const exitFadeMs = reducedMotion ? 180 : OPENING_TIMING.exitFadeMs;

    timers.push(setTimeoutFn(() => {
      if (!active) return;
      phase = "impact";
      onImpact?.();

      timers.push(setTimeoutFn(() => {
        if (!active) return;
        phase = "fade-black";
        onFadeToBlack?.();

        timers.push(setTimeoutFn(() => {
          if (!active) return;
          phase = "exit";
          onExit?.();

          timers.push(setTimeoutFn(() => {
            if (!active) return;
            active = false;
            completed = true;
            phase = "done";
            clearTimers();
            onComplete?.();
          }, exitFadeMs));
        }, fadeToBlackMs));
      }, impactHoldMs));
    }, darknessMs));

    return true;
  }

  function cancel({ markCompleted = true } = {}) {
    const wasActive = active;
    active = false;
    if (markCompleted) completed = true;
    phase = markCompleted ? "done" : "idle";
    clearTimers();
    return wasActive;
  }

  function getState() {
    return { active, completed, phase };
  }

  return { start, cancel, getState };
}

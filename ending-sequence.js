export const FINAL_SCARE_TIMING = Object.freeze({
  normal: Object.freeze({ blackout: 3500, face: 1400, transition: 500 }),
  reducedMotion: Object.freeze({ blackout: 3000, face: 1400, transition: 250 }),
});

export function createFinalScareSequence({
  setTimer = (callback, delay) => setTimeout(callback, delay),
  clearTimer = (timer) => clearTimeout(timer),
  now = () => Date.now(),
} = {}) {
  let active = false;
  let paused = false;
  let timer = null;
  let pendingCallback = null;
  let remainingMs = 0;
  let deadline = 0;

  function schedule(callback, delay) {
    pendingCallback = callback;
    remainingMs = delay;
    if (paused) return;
    deadline = now() + delay;
    timer = setTimer(() => {
      timer = null;
      pendingCallback = null;
      remainingMs = 0;
      if (active) callback();
    }, delay);
  }

  function start({
    reducedMotion = false,
    onBlackout = () => {},
    onReveal = () => {},
    onEnding = () => {},
    onComplete = () => {},
  } = {}) {
    if (active) return false;
    active = true;
    paused = false;
    const timing = reducedMotion ? FINAL_SCARE_TIMING.reducedMotion : FINAL_SCARE_TIMING.normal;

    onBlackout();
    schedule(() => {
      onReveal();
      schedule(() => {
        onEnding();
        schedule(() => {
          active = false;
          pendingCallback = null;
          onComplete();
        }, timing.transition);
      }, timing.face);
    }, timing.blackout);
    return true;
  }

  function pause() {
    if (!active || paused) return false;
    paused = true;
    if (timer !== null) {
      remainingMs = Math.max(0, deadline - now());
      clearTimer(timer);
      timer = null;
    }
    return true;
  }

  function resume() {
    if (!active || !paused) return false;
    paused = false;
    if (pendingCallback) {
      const callback = pendingCallback;
      schedule(callback, remainingMs);
    }
    return true;
  }

  function cancel() {
    if (!active) return false;
    active = false;
    paused = false;
    if (timer !== null) clearTimer(timer);
    timer = null;
    pendingCallback = null;
    remainingMs = 0;
    return true;
  }

  return {
    start,
    pause,
    resume,
    cancel,
    get active() {
      return active;
    },
    get paused() {
      return paused;
    },
  };
}

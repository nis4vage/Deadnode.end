export const FINAL_SCARE_TIMING = Object.freeze({
  normal: Object.freeze({ blackout: 3500, face: 1400, transition: 500 }),
  reducedMotion: Object.freeze({ blackout: 3000, face: 1400, transition: 250 }),
});

export function createFinalScareSequence({
  setTimer = (callback, delay) => setTimeout(callback, delay),
  clearTimer = (timer) => clearTimeout(timer),
} = {}) {
  let active = false;
  const timers = new Set();

  function schedule(callback, delay) {
    const timer = setTimer(() => {
      timers.delete(timer);
      if (active) callback();
    }, delay);
    timers.add(timer);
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
    const timing = reducedMotion ? FINAL_SCARE_TIMING.reducedMotion : FINAL_SCARE_TIMING.normal;

    onBlackout();
    schedule(() => {
      onReveal();
      schedule(() => {
        onEnding();
        schedule(() => {
          active = false;
          onComplete();
        }, timing.transition);
      }, timing.face);
    }, timing.blackout);
    return true;
  }

  function cancel() {
    if (!active) return false;
    active = false;
    timers.forEach(clearTimer);
    timers.clear();
    return true;
  }

  return {
    start,
    cancel,
    get active() {
      return active;
    },
  };
}

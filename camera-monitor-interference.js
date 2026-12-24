const DEFAULT_TIMINGS = Object.freeze({
  firstWaitMs: [5200, 9800],
  repeatWaitMs: [12000, 19000],
  powerOffMs: [450, 850],
  noSignalMs: [850, 1350],
  recoveryMs: [900, 1500],
});

export function createCameraMonitorInterference({
  targets = [],
  random = Math.random,
  setTimeoutFn = globalThis.setTimeout?.bind(globalThis),
  clearTimeoutFn = globalThis.clearTimeout?.bind(globalThis),
} = {}) {
  const monitors = Array.from(targets).filter(Boolean);
  let timer = null;
  let generation = 0;
  let running = false;
  let lastMonitorIndex = -1;

  const randomUnit = () => Math.max(0, Math.min(0.999999999, Number(random()) || 0));
  const randomBetween = ([minimum, maximum]) =>
    minimum + Math.floor(randomUnit() * (maximum - minimum + 1));
  const clearMonitorStates = () => {
    for (const monitor of monitors) monitor.removeAttribute("data-monitor-state");
  };
  const schedule = (token, delay, callback) => {
    timer = setTimeoutFn(() => {
      timer = null;
      if (!running || token !== generation) return;
      callback();
    }, delay);
  };
  const chooseMonitor = () => {
    if (monitors.length === 1) {
      lastMonitorIndex = 0;
      return monitors[0];
    }
    let index = Math.floor(randomUnit() * monitors.length);
    if (index === lastMonitorIndex) {
      index = (index + 1 + Math.floor(randomUnit() * (monitors.length - 1))) % monitors.length;
    }
    lastMonitorIndex = index;
    return monitors[index];
  };

  function scheduleCycle(token, delayRange) {
    schedule(token, randomBetween(delayRange), () => runCycle(token));
  }

  function runCycle(token) {
    if (!running || token !== generation || monitors.length === 0) return;
    const monitor = chooseMonitor();
    monitor.dataset.monitorState = "off";
    schedule(token, randomBetween(DEFAULT_TIMINGS.powerOffMs), () => {
      monitor.dataset.monitorState = "no-signal";
      schedule(token, randomBetween(DEFAULT_TIMINGS.noSignalMs), () => {
        monitor.dataset.monitorState = "recovering";
        schedule(token, randomBetween(DEFAULT_TIMINGS.recoveryMs), () => {
          monitor.removeAttribute("data-monitor-state");
          scheduleCycle(token, DEFAULT_TIMINGS.repeatWaitMs);
        });
      });
    });
  }

  return {
    start() {
      if (running || monitors.length === 0 || typeof setTimeoutFn !== "function") return;
      running = true;
      const token = ++generation;
      scheduleCycle(token, DEFAULT_TIMINGS.firstWaitMs);
    },
    stop() {
      running = false;
      generation += 1;
      if (timer !== null && typeof clearTimeoutFn === "function") clearTimeoutFn(timer);
      timer = null;
      lastMonitorIndex = -1;
      clearMonitorStates();
    },
    getState() {
      return {
        running,
        activeMonitorIndex: monitors.findIndex((monitor) => Boolean(monitor.dataset.monitorState)),
      };
    },
  };
}

export { DEFAULT_TIMINGS as CAMERA_MONITOR_INTERFERENCE_TIMINGS };

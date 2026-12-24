import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CAMERA_MONITOR_INTERFERENCE_TIMINGS,
  createCameraMonitorInterference,
} from "../camera-monitor-interference.js";
import { t } from "../i18n.js";

function createMonitor() {
  const attributes = new Map();
  return {
    dataset: {},
    setAttribute(name, value) {
      attributes.set(name, value);
    },
    removeAttribute(name) {
      attributes.delete(name);
      if (name === "data-monitor-state") delete this.dataset.monitorState;
    },
    hasAttribute(name) {
      return attributes.has(name);
    },
  };
}

function createFakeTimers() {
  let nextId = 1;
  const timers = new Map();
  return {
    timers,
    setTimeoutFn(callback, delay) {
      const id = nextId++;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeoutFn(id) {
      timers.delete(id);
    },
    runNext() {
      const [id, timer] = timers.entries().next().value ?? [];
      assert.ok(timer, "expected a scheduled monitor transition");
      timers.delete(id);
      timer.callback();
      return timer.delay;
    },
  };
}

test("CAMERA 01 monitors cycle through blackout, no-signal, recovery, then wait again", () => {
  const monitors = Array.from({ length: 4 }, createMonitor);
  const timers = createFakeTimers();
  const effect = createCameraMonitorInterference({
    targets: monitors,
    random: () => 0,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  effect.start();
  effect.start();
  assert.equal(timers.timers.size, 1, "starting twice must not stack cycles");
  assert.equal(timers.runNext(), CAMERA_MONITOR_INTERFERENCE_TIMINGS.firstWaitMs[0]);

  const firstIndex = effect.getState().activeMonitorIndex;
  assert.equal(monitors[firstIndex].dataset.monitorState, "off");
  assert.equal(monitors.filter((monitor) => monitor.dataset.monitorState).length, 1);
  assert.equal(timers.runNext(), CAMERA_MONITOR_INTERFERENCE_TIMINGS.powerOffMs[0]);
  assert.equal(monitors[firstIndex].dataset.monitorState, "no-signal");
  assert.equal(timers.runNext(), CAMERA_MONITOR_INTERFERENCE_TIMINGS.noSignalMs[0]);
  assert.equal(monitors[firstIndex].dataset.monitorState, "recovering");
  assert.equal(timers.runNext(), CAMERA_MONITOR_INTERFERENCE_TIMINGS.recoveryMs[0]);
  assert.equal(monitors[firstIndex].dataset.monitorState, undefined);
  assert.equal(timers.runNext(), CAMERA_MONITOR_INTERFERENCE_TIMINGS.repeatWaitMs[0]);

  const secondIndex = effect.getState().activeMonitorIndex;
  assert.notEqual(secondIndex, firstIndex, "neighboring failures should affect different screens");
  assert.equal(monitors.filter((monitor) => monitor.dataset.monitorState).length, 1);
  effect.stop();
  assert.equal(effect.getState().running, false);
  assert.equal(timers.timers.size, 0);
  assert.ok(monitors.every((monitor) => monitor.dataset.monitorState === undefined));
});

test("monitor signal layers and localized label are limited to CAMERA 01", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  const camera01Markup = html.match(/<div id="cctv-layers-01"[\s\S]*?<\/div>/)?.[0] ?? "";

  assert.equal((camera01Markup.match(/class="cctv-cam01-crt /g) ?? []).length, 4);
  assert.equal((camera01Markup.match(/data-i18n="camera\.monitorNoSignal"/g) ?? []).length, 4);
  assert.equal(t("camera.monitorNoSignal", "tr"), "SİNYAL YOK");
  assert.equal(t("camera.monitorNoSignal", "en"), "NO SIGNAL");
  assert.match(css, /\.cctv-stage\[data-camera="01"\] \.cctv-cam01-crt\[data-monitor-state="off"\]/);
  assert.match(css, /\.cctv-stage\[data-camera="01"\] \.cctv-cam01-crt\[data-monitor-state="no-signal"\]/);
  assert.match(css, /\.cctv-stage\[data-camera="01"\] \.cctv-cam01-crt\[data-monitor-state="recovering"\]/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const main = readFileSync(new URL("../main.js", import.meta.url), "utf8");

test("all eight console sections have a panel and the ending has no separate scare overlay", () => {
  const expected = ["cameras", "anomalies", "audio", "files", "tracking", "control", "system", "recordings"];
  const tabs = [...html.matchAll(/data-workspace-tab="([^"]+)"/g)].map((match) => match[1]);
  const panels = [...html.matchAll(/data-workspace-panel="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, expected);
  assert.deepEqual(panels, expected);
  assert.doesNotMatch(html, /id="ending-scare"/);
  assert.doesNotMatch(main, /createFinalScareSequence|startFinalScare\(/);
});

test("opening and Camera 03 scare images are contained in their CCTV monitor/feed markup", () => {
  const openingMonitor = html.indexOf('class="intro-scare__monitor"');
  const openingFeed = html.indexOf('class="intro-scare__feed"', openingMonitor);
  const openingImage = html.indexOf('id="intro-scare-image"', openingFeed);
  const cameraStage = html.indexOf('id="server-camera-stage"');
  const camera03Overlay = html.indexOf('id="camera03-scare-overlay"', cameraStage);
  const cameraCaption = html.indexOf('id="server-camera-caption"', camera03Overlay);

  assert.ok(openingMonitor >= 0 && openingFeed > openingMonitor && openingImage > openingFeed);
  assert.ok(cameraStage >= 0 && camera03Overlay > cameraStage && cameraCaption > camera03Overlay);
});

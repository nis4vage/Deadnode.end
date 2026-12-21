import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const main = readFileSync(new URL("../main.js", import.meta.url), "utf8");

test("seven requested workstation sections have panels and the ending has no separate scare overlay", () => {
  const expected = ["cameras", "anomalies", "files", "tracking", "recordings", "signal", "transmissions"];
  const tabs = [...html.matchAll(/data-workspace-tab="([^"]+)"/g)].map((match) => match[1]);
  const panels = [...html.matchAll(/data-workspace-panel="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, expected);
  assert.deepEqual(panels, expected);
  assert.doesNotMatch(html, /data-workspace-tab="(?:audio|control|system)"/);
  assert.match(html, /id="workspace-back"/);
  assert.match(html, /id="server-audio-recording-list"/);
  assert.doesNotMatch(html, /id="ending-scare"/);
  assert.doesNotMatch(main, /createFinalScareSequence|startFinalScare\(/);
});

test("files section uses app-style windows while preserving Nisahmet special viewer", () => {
  assert.match(html, /class="file-manager__titlebar"/);
  assert.match(html, /id="file-manager-items"/);
  assert.match(html, /class="computer-app__titlebar"/);
  assert.doesNotMatch(main, /archiveViewerOriginal|documentArchiveCategory|documentArchiveFolder/);
  assert.match(main, /personalCard\.addEventListener\("click", openPersonalPhotoViewer\)/);
  assert.match(main, /function openPersonalPhotoViewer\(/);
  assert.match(main, /addEventListener\("dblclick"/);
  assert.match(main, /function openArchiveDocument\(/);
  assert.match(main, /fileManagerBytes/);
  assert.match(main, /archiveViewerApp\.textContent/);
});

test("secondary workstations connect to persisted discoveries and playable source audio", () => {
  assert.match(main, /function renderAnomalyRegister\(/);
  assert.match(main, /function renderTrackingPanel\(/);
  assert.match(main, /function updateSignalConsole\(/);
  assert.match(main, /function lockSignalCarrier\(/);
  assert.match(main, /recordSignalFinding/);
  assert.match(main, /data-audio-recording/);
  assert.match(main, /soundtrack\.playRecording/);
  assert.match(main, /function renderTransmissionList\(/);
  assert.match(main, /recordTransmissionRead/);
  assert.doesNotMatch(html, /data-terminal-command="HELP"/);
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

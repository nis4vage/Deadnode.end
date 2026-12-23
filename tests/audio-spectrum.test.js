import test from "node:test";
import assert from "node:assert/strict";
import { createAudioSpectrumAnalyzer, summarizeSpectrum } from "../audio-spectrum.js";

test("spectrum summary locates the strongest audible band and returns bounded bars", () => {
  const bins = new Float32Array(1024).fill(-100);
  bins[20] = -28;
  bins[48] = -45;
  const summary = summarizeSpectrum(bins, 48_000, 2_048);
  assert.equal(summary.peakHz, 469);
  assert.equal(summary.peakDb, -28);
  assert.equal(summary.bars.length, 32);
  assert.ok(summary.bars.every((level) => level >= 0 && level <= 1));
  assert.ok(summary.bars.some((level) => level > 0));
});

test("empty spectrum data is reported as no peak instead of an invented frequency", () => {
  const summary = summarizeSpectrum(new Float32Array(512).fill(-Infinity), 44_100, 1_024);
  assert.equal(summary.peakHz, 0);
  assert.equal(summary.peakDb, -Infinity);
  assert.deepEqual(summary.bars, Array(32).fill(0));
});

test("live analyzer resumes audio context and analyzes the same media element", async () => {
  let resumeCalls = 0;
  let closeCalls = 0;
  let scheduled;
  let connectedTo = [];
  const fakeContext = {
    state: "suspended",
    sampleRate: 48_000,
    destination: { kind: "destination" },
    async resume() {
      resumeCalls += 1;
      this.state = "running";
    },
    async close() {
      closeCalls += 1;
      this.state = "closed";
    },
    createMediaElementSource(element) {
      assert.equal(element, mediaElement);
      return { connect: (node) => connectedTo.push(node) };
    },
    createAnalyser() {
      return {
        fftSize: 2_048,
        frequencyBinCount: 1_024,
        smoothingTimeConstant: 0,
        getFloatFrequencyData(data) {
          data.fill(-100);
          data[20] = -24;
        },
        connect: (node) => connectedTo.push(node),
      };
    },
  };
  const mediaElement = { tagName: "AUDIO" };
  const analyzer = createAudioSpectrumAnalyzer({
    createAudioContext: () => fakeContext,
    requestFrame: (callback) => {
      scheduled = callback;
      return 17;
    },
    cancelFrame: () => {
      scheduled = null;
    },
  });
  let latest;
  const graph = await analyzer.start(mediaElement, (summary) => {
    latest = summary;
  });
  assert.equal(resumeCalls, 1);
  assert.equal(graph.sampleRate, 48_000);
  assert.equal(latest.peakHz, 469);
  assert.equal(connectedTo.length, 2);
  assert.equal(connectedTo[1], fakeContext.destination);
  analyzer.stop();
  assert.equal(scheduled, null);
  await analyzer.dispose();
  assert.equal(closeCalls, 1);
});

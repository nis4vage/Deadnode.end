import test from "node:test";
import assert from "node:assert/strict";
import { createHorrorAudioSystem } from "../audio-system.js";

class FakeAudioParam {
  value = 0;
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
  cancelScheduledValues() {}
}

class FakeAudioNode {
  constructor() {
    this.connections = [];
    this.disconnected = false;
    this.started = false;
    this.stopped = false;
    this.frequency = new FakeAudioParam();
    this.gain = new FakeAudioParam();
    this.Q = new FakeAudioParam();
    this.delayTime = new FakeAudioParam();
    this.threshold = new FakeAudioParam();
    this.knee = new FakeAudioParam();
    this.ratio = new FakeAudioParam();
    this.attack = new FakeAudioParam();
    this.release = new FakeAudioParam();
  }
  connect(node) { this.connections.push(node); }
  disconnect() { this.disconnected = true; }
  start(when) { this.started = true; this.startTime = when ?? null; }
  stop(when) { this.stopped = true; this.stopTime = when ?? null; }
}

class FakeAudioBuffer {
  constructor(length) { this.channel = new Float32Array(length); }
  getChannelData() { return this.channel; }
}

class FakeAudioContext {
  state = "suspended";
  currentTime = 4;
  sampleRate = 8000;
  destination = new FakeAudioNode();
  nodes = [];
  makeNode() {
    const node = new FakeAudioNode();
    this.nodes.push(node);
    return node;
  }
  createGain() { return this.makeNode(); }
  createDynamicsCompressor() { return this.makeNode(); }
  createOscillator() {
    const node = this.makeNode();
    node.kind = "oscillator";
    return node;
  }
  createBiquadFilter() { return this.makeNode(); }
  createBufferSource() {
    const node = this.makeNode();
    node.kind = "buffer-source";
    return node;
  }
  createDelay() { return this.makeNode(); }
  createBuffer(_channels, length) { return new FakeAudioBuffer(length); }
  resume() { this.state = "running"; return Promise.resolve(); }
  suspend() { this.state = "suspended"; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
}

test("audio waits for a gesture, changes scenes without stacking ambience, and stops cleanly", async () => {
  let enabled = false;
  const context = new FakeAudioContext();
  let creations = 0;
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => { creations += 1; return context; },
    random: () => 0.5,
  });

  await audio.setScene("chapter-3");
  assert.equal(creations, 0, "setting a scene must not start audio before opt-in");
  assert.equal(audio.getState().contextState, "uninitialized");

  enabled = true;
  await audio.setScene("chapter-3");
  assert.equal(creations, 0, "a saved sound preference must still wait for a user gesture");
  await audio.unlock();
  assert.equal(context.state, "running");
  assert.equal(audio.getState().scene, "chapter-3");
  assert.equal(audio.getState().ambienceRunning, true);
  const nodesAfterStart = context.nodes.length;

  await audio.setScene("chapter-4");
  assert.equal(audio.getState().scene, "chapter-4");
  assert.equal(context.nodes.length, nodesAfterStart, "chapter transitions should reuse the same ambient nodes");
  for (const endingScene of ["ending-rescue", "ending-shutdown", "ending-publish"]) {
    await audio.setScene(endingScene);
    assert.equal(audio.getState().scene, endingScene, `${endingScene} has its own ambient profile`);
    assert.equal(context.nodes.length, nodesAfterStart, "ending changes reuse the existing soundscape");
  }

  audio.playJumpscare();
  const startedAfterFirstScare = context.nodes.filter((node) => node.started).length;
  assert.equal(audio.getState().activeTransient, true);
  audio.playJumpscare();
  assert.equal(context.nodes.filter((node) => node.started).length, startedAfterFirstScare,
    "a repeated scare inside the guard window must not start another sound");

  enabled = false;
  await audio.setEnabled(false);
  assert.equal(audio.getState().ambienceRunning, false);
  assert.equal(audio.getState().activeTransient, false);
  assert.ok(context.nodes.filter((node) => node.started).every((node) => node.stopped));
  audio.playJumpscare();
  assert.equal(context.nodes.filter((node) => node.started).length, startedAfterFirstScare,
    "muted playback must not create another sound");

  audio.dispose();
  assert.equal(context.state, "closed");
});

test("backgrounding stops loops and resumes the selected chapter after audio was unlocked", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });

  await audio.unlock();
  await audio.setScene("chapter-5");
  audio.suspend();
  assert.equal(context.state, "suspended");
  assert.equal(audio.getState().ambienceRunning, false);

  await audio.resume();
  assert.equal(context.state, "running");
  assert.equal(audio.getState().ambienceRunning, true);
  assert.equal(audio.getState().scene, "chapter-5");

  enabled = false;
  await audio.setEnabled(false);
  audio.dispose();
});

test("random atmosphere cues and transient timers are cancelled on mute", async () => {
  let enabled = true;
  let timerId = 0;
  const timers = new Map();
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
    setTimer: (callback) => {
      const id = ++timerId;
      timers.set(id, callback);
      return id;
    },
    clearTimer: (id) => timers.delete(id),
  });

  await audio.unlock();
  const [atmosphereTimer, fireAtmosphere] = timers.entries().next().value;
  timers.delete(atmosphereTimer);
  fireAtmosphere();
  assert.equal(audio.getState().activeTransient, true, "a scheduled whisper/static cue should play");

  audio.playJumpscare();
  assert.equal(audio.getState().activeTransient, true, "the jumpscare replaces, rather than overlaps, the ambient cue");

  enabled = false;
  await audio.setEnabled(false);
  assert.equal(timers.size, 0, "muting should clear both ambience and one-shot cleanup timers");
  assert.equal(audio.getState().ambienceRunning, false);
  assert.equal(audio.getState().activeTransient, false);
  audio.dispose();
});

test("camera stage cues differ by camera and stage three is gated by mute", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });
  await audio.unlock();

  assert.equal(audio.playCameraStageCue("01", 1), true);
  assert.equal(audio.getState().lastCameraCue, "CAM_01_STAGE_1");
  const firstCueNodes = context.nodes.length;

  assert.equal(audio.playCameraStageCue("02", 2), true);
  assert.equal(audio.getState().lastCameraCue, "CAM_02_STAGE_2");
  assert.ok(context.nodes.length > firstCueNodes, "new cue replaces the previous transient");

  for (const id of ["01", "02", "03"]) {
    context.currentTime += 2;
    assert.equal(audio.playCameraStageCue(id, 3), true);
    assert.equal(audio.getState().lastCameraCue, `CAM_${id}_STAGE_3`);
  }

  const nodesBeforeMute = context.nodes.length;
  enabled = false;
  await audio.setEnabled(false);
  assert.equal(audio.playCameraStageCue("03", 3), false);
  assert.equal(context.nodes.length, nodesBeforeMute, "muted camera scares do not create audio nodes");
  audio.dispose();
});

test("each camera adds its own synthesized footsteps, metallic strike, or whisper layer", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });
  await audio.unlock();
  const cameraSources = {};
  const cameraTimes = {};
  try {
    for (const id of ["01", "02", "03"]) {
      context.currentTime += 1;
      cameraTimes[id] = context.currentTime;
      const startedBefore = context.nodes.length;
      assert.equal(audio.playCameraStageCue(id, 2), true);
      cameraSources[id] = context.nodes.slice(startedBefore).filter((node) => node.started);
    }
    const corridorSteps = cameraSources["01"].filter((node) =>
      node.kind === "oscillator" && node.startTime > cameraTimes["01"] && node.startTime <= cameraTimes["01"] + 0.7,
    );
    const serverMetal = cameraSources["02"].filter((node) =>
      node.kind === "oscillator" && node.startTime > cameraTimes["02"] + 0.1,
    );
    const observerWhispers = cameraSources["03"].filter((node) => node.kind === "buffer-source");
    assert.equal(corridorSteps.length, 3, "CAMERA 01 should add three short, distant footstep pulses");
    assert.equal(serverMetal.length, 1, "CAMERA 02 should add one resonant metallic strike");
    assert.equal(observerWhispers.length, 2, "CAMERA 03 should layer a filtered whisper over its signal static");
  } finally {
    audio.dispose();
  }
});

test("TRACE can trigger a restrained heartbeat and mute still stops it", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });
  await audio.unlock();
  assert.equal(audio.playTraceHeartbeat(), true);
  assert.equal(audio.getState().activeTransient, true);
  const started = context.nodes.filter((node) => node.started).length;
  enabled = false;
  await audio.setEnabled(false);
  assert.equal(audio.playTraceHeartbeat(), false);
  assert.equal(context.nodes.filter((node) => node.started).length, started);
  audio.dispose();
});

test("final scare silences ambient loops and delays its distortion impact", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });

  await audio.unlock();
  await audio.setScene("chapter-5");
  assert.equal(audio.getState().ambienceRunning, true);
  audio.silenceForFinalScare();
  assert.equal(audio.getState().ambienceRunning, false);
  const firstScareNode = context.nodes.length;

  assert.equal(audio.playJumpscare({ impactDelay: 0.78 }), true);
  const scareSources = context.nodes.slice(firstScareNode).filter((node) => node.started);
  assert.equal(scareSources.filter((node) => node.startTime === context.currentTime).length, 3,
    "the ending scream and its low-frequency signature begin at the visual reveal");
  assert.equal(scareSources.filter((node) => node.startTime === context.currentTime + 0.78).length, 2,
    "the digital burst and impact follow the scream");
  assert.equal(audio.getState().activeTransient, true);

  await audio.resumeAfterFinalScare();
  assert.equal(audio.getState().ambienceRunning, true, "the ending ambience resumes after the scare");
  enabled = false;
  await audio.setEnabled(false);
  assert.equal(audio.getState().ambienceRunning, false);
  audio.dispose();
});

test("volume persists independently from mute and distinct interface cues replace each other", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });

  await audio.unlock();
  assert.equal(audio.setVolume(0.34), 0.34);
  assert.equal(audio.getState().volume, 0.34);
  assert.equal(context.nodes[0].gain.value, 0.34);

  assert.equal(audio.playInteractionCue("file"), true);
  const fileCueNodes = context.nodes.slice(-6);
  assert.equal(audio.getState().lastInteractionCue, "file");
  assert.equal(audio.playInteractionCue("choice"), true);
  assert.ok(fileCueNodes.every((node) => node.disconnected), "the next sound replaces rather than overlaps the file cue");
  assert.equal(audio.getState().lastInteractionCue, "choice");

  audio.silenceForOpeningScare();
  assert.equal(audio.getState().ambienceRunning, false);
  assert.equal(audio.playOpeningJumpscare(), true);
  assert.equal(audio.getState().lastJumpscareVariant, "opening");
  context.currentTime += 2;
  await audio.resumeAfterOpeningScare();
  assert.equal(audio.getState().ambienceRunning, true);
  assert.equal(audio.playFinalJumpscare(), true);
  assert.equal(audio.getState().lastJumpscareVariant, "ending");

  enabled = false;
  await audio.setEnabled(false);
  const nodesBeforeMutedCue = context.nodes.length;
  assert.equal(audio.playInteractionCue("error"), false);
  assert.equal(audio.playFinalJumpscare(), false);
  assert.equal(context.nodes.length, nodesBeforeMutedCue, "mute prevents every interaction and scare sound");
  assert.equal(audio.getState().volume, 0.34, "mute does not erase the user's volume setting");
  audio.dispose();
});

test("all synthesized interaction categories play as separate, non-stacking cues", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });

  await audio.unlock();
  const categories = [
    "button",
    "command",
    "success",
    "file",
    "unlock",
    "choice",
    "notification",
    "warning",
    "error",
    "traceComplete",
    "connect",
    "disconnect",
    "playback",
    "cameraClose",
  ];
  for (const category of categories) {
    context.currentTime += 0.5;
    assert.equal(audio.playInteractionCue(category), true, `${category} should create a cue`);
    assert.equal(audio.getState().lastInteractionCue, category);
    assert.equal(audio.getState().activeTransient, true);
  }

  context.currentTime += 0.05;
  assert.equal(audio.playTerminalTypingTick(), true, "terminal typing should have its own subtle sound");
  assert.equal(audio.getState().lastInteractionCue, "typing");
  assert.equal(audio.playTerminalTypingTick(), false, "typing ticks should be rate-limited");
  context.currentTime += 0.05;
  assert.equal(audio.playTerminalTypingTick(), true);

  enabled = false;
  await audio.setEnabled(false);
  assert.equal(audio.playTerminalTypingTick(), false, "mute must block typing sounds");
  assert.equal(audio.playInteractionCue("unlock"), false, "mute must block archive unlock sounds");
  audio.dispose();
});

test("opening silence remains silent during volume adjustments and includes a filtered whisper texture", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });

  await audio.unlock();
  audio.playIntroBuildup();
  const sources = context.nodes.filter((node) => node.started);
  assert.ok(sources.some((node) => node.startTime === context.currentTime + 0.12),
    "the opening buildup should contain a delayed synthesized whisper layer");
  assert.equal(audio.getState().activeTransient, true);
  audio.silenceForOpeningScare();
  audio.setVolume(0.42);
  assert.equal(context.nodes[0].gain.value, 0, "changing volume during the opening blackout must not reopen audio");
  assert.equal(audio.getState().activeTransient, false, "the blackout should cut off the buildup");
  assert.equal(audio.playIntroBuildup(), undefined, "the buildup must not restart during the blackout");
  audio.dispose();
});

test("repeated identical interaction cues are rate-limited and TRACE plays a multi-layer tension ramp", async () => {
  let enabled = true;
  const context = new FakeAudioContext();
  const audio = createHorrorAudioSystem({
    isEnabled: () => enabled,
    audioContextFactory: () => context,
    random: () => 0.5,
  });

  await audio.unlock();
  assert.equal(audio.playInteractionCue("command"), true);
  assert.equal(audio.playInteractionCue("command"), false, "identical interaction cue inside cooldown must be throttled");
  assert.equal(audio.playInteractionCue("error"), true, "a distinct cue replaces immediately without stacking");
  context.currentTime += 0.1;
  assert.equal(audio.playInteractionCue("error"), true, "identical cue is allowed again after cooldown");

  const nodesBeforeTrace = context.nodes.length;
  assert.equal(audio.playTraceHeartbeat(), true);
  const traceOscillators = context.nodes.slice(nodesBeforeTrace).filter((node) => node.kind === "oscillator");
  assert.equal(traceOscillators.length, 2, "TRACE tension ramp layers a heartbeat pulse and rising filtered sweep");
  assert.equal(audio.getState().lastInteractionCue, "trace");
  assert.equal(audio.getState().ambienceRunning, true, "TRACE does not cut out the continuous chapter bed");

  for (const chapter of ["chapter-1", "chapter-2", "chapter-3", "chapter-4", "chapter-5"]) {
    await audio.setScene(chapter);
    assert.equal(audio.getState().scene, chapter);
    assert.equal(audio.getState().ambienceRunning, true);
  }

  audio.silenceForFinalScare();
  audio.setVolume(0.5);
  assert.equal(context.nodes[0].gain.value, 0, "volume change during final blackout stays silent");
  assert.equal(audio.playFinalJumpscare({ impactDelay: 0.78 }), true);
  assert.equal(context.nodes[0].gain.value, 0.5, "final jumpscare restores master volume on reveal");

  enabled = false;
  await audio.setEnabled(false);
  audio.dispose();
});

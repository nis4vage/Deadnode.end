import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUDIO_TRACKS, CAMERA_ANOMALY_SFX, SCENE_AUDIO_MAP, SFX_TRACKS, createSoundtrackManager } from "../soundtrack-manager.js";
import { AUDIO_RECORDINGS } from "../console-systems.js";

function createFakeAudioEnv() {
  const created = [];
  const rejectedSources = new Set();
  let nextIntervalId = 1;
  const intervals = new Map();

  function createAudio(src) {
    const el = {
      src,
      loop: false,
      volume: 0,
      paused: true,
      ended: false,
      currentTime: 0,
      playCount: 0,
      pauseCount: 0,
      readyState: 3,
      preload: "none",
      listeners: new Map(),
      addEventListener(type, listener) {
        const listeners = this.listeners.get(type) ?? new Set();
        listeners.add(listener);
        this.listeners.set(type, listeners);
      },
      removeEventListener(type, listener) {
        this.listeners.get(type)?.delete(listener);
      },
      dispatch(type) {
        for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
      },
      load() {
        this.loadCount = (this.loadCount ?? 0) + 1;
      },
      play() {
        this.paused = false;
        this.ended = false;
        this.playCount += 1;
        if (rejectedSources.has(this.src)) {
          const error = new Error("Playback requires an allowed user gesture");
          error.name = "NotAllowedError";
          return Promise.reject(error);
        }
        return Promise.resolve();
      },
      pause() {
        this.paused = true;
        this.pauseCount += 1;
      },
      removeAttribute(attr) {
        if (attr === "src") this.src = "";
      },
    };
    created.push(el);
    return el;
  }

  function setIntervalFn(fn) {
    const id = nextIntervalId++;
    intervals.set(id, fn);
    return id;
  }

  function clearIntervalFn(id) {
    intervals.delete(id);
  }

  function flushFades(steps = 40) {
    for (let i = 0; i < steps; i += 1) {
      for (const fn of [...intervals.values()]) fn();
    }
  }

  return { created, intervals, rejectedSources, createAudio, setIntervalFn, clearIntervalFn, flushFades };
}

test("all eight original soundtrack and ambient MP3 assets exist in public/audio/", () => {
  const trackPaths = Object.values(AUDIO_TRACKS);
  assert.equal(trackPaths.length, 8);
  for (const webPath of trackPaths) {
    const diskPath = path.join(process.cwd(), "public", webPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `missing audio file: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 50_000, `audio file unexpectedly small: ${diskPath} (${stat.size} bytes)`);
  }
});

test("each archive recording has a distinct playable MP3 file", () => {
  assert.equal(AUDIO_RECORDINGS.length, 5);
  const sources = new Set();
  const digests = new Set();
  for (const recording of AUDIO_RECORDINGS) {
    assert.ok(recording.src.endsWith(".mp3"));
    assert.ok(!sources.has(recording.src), `duplicate archive source: ${recording.src}`);
    sources.add(recording.src);
    const diskPath = path.join(process.cwd(), "public", recording.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `missing archive recording: ${diskPath}`);
    const bytes = fs.readFileSync(diskPath);
    assert.ok(bytes.length > 10_000, `archive recording is unexpectedly small: ${diskPath}`);
    const digest = createHash("sha256").update(bytes).digest("hex");
    assert.ok(!digests.has(digest), `archive recording content is duplicated: ${recording.src}`);
    digests.add(digest);
  }
});

test("recording volume can be adjusted independently of the game's master levels", () => {
  const env = createFakeAudioEnv();
  const mgr = createSoundtrackManager({
    isEnabled: () => true,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
  });
  mgr.unlock();
  const audio = mgr.playRecording("ORIGINAL-AUD-001", {
    src: "/audio/recordings/original/midnight-hour-broadcast.mp3",
    gain: 0.58,
  });
  assert.ok(audio);
  assert.equal(mgr.setRecordingVolume("ORIGINAL-AUD-001", 0.2), true);
  assert.equal(audio._sfxGain, 0.2);
  assert.equal(mgr.setRecordingVolume("ANOTHER-ID", 0.9), false);
  mgr.stopRecording("ORIGINAL-AUD-001", { resumeScene: false });
});

test("gameplay background music stays continuous across chapters and camera switches without restarting", () => {
  const env = createFakeAudioEnv();
  let enabled = true;
  const mgr = createSoundtrackManager({
    isEnabled: () => enabled,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
    defaultFadeMs: 120,
    fadeStepMs: 30,
  });

  mgr.unlock();
  mgr.setScene("opening");
  env.flushFades();
  assert.equal(mgr.getState().activeMusicSrc, AUDIO_TRACKS.menu);

  // The gameplay score starts during connection so the same element carries into gameplay.
  mgr.setScene("connecting", { tension: 0 });
  env.flushFades();
  assert.equal(mgr.getState().activeMusicSrc, AUDIO_TRACKS.gameplay);
  assert.equal(mgr.getState().activeAmbientSrc, AUDIO_TRACKS.serverAmbience);
  const gameplayAudio = env.created.find((el) => el.src === AUDIO_TRACKS.gameplay);
  assert.equal(gameplayAudio.playCount, 1, "the score begins with the connection gesture");
  const initialConnectionGain = gameplayAudio.volume;
  mgr.setScene("connecting", { tension: 1, fadeMs: 180 });
  env.flushFades();
  assert.ok(gameplayAudio.volume > initialConnectionGain, "connection tension rises over time");

  // Enter gameplay chapter-1
  mgr.setScene("chapter-1");
  env.flushFades();
  assert.ok(gameplayAudio);
  assert.equal(gameplayAudio.paused, false);
  assert.equal(gameplayAudio.playCount, 1);

  // Progress through chapters and open/switch/close all 3 cameras: gameplay music must NEVER restart
  mgr.setScene("chapter-2");
  mgr.setCameraAmbience("01");
  env.flushFades();
  const cctvAudio = env.created.find((el) => el.src === AUDIO_TRACKS.cctvAmbience);
  assert.ok(cctvAudio);
  assert.equal(cctvAudio.paused, false);
  assert.equal(mgr.getState().activeCameraSrc, AUDIO_TRACKS.cctvAmbience);

  mgr.setCameraAmbience("02");
  env.flushFades();
  assert.equal(mgr.getState().activeCameraSrc, AUDIO_TRACKS.serverAmbience);

  mgr.setCameraAmbience("03");
  env.flushFades();
  assert.equal(mgr.getState().activeCameraSrc, AUDIO_TRACKS.connect);

  // Close camera: CCTV ambience fades out & pauses, gameplay music keeps playing seamlessly
  mgr.setCameraAmbience(null);
  env.flushFades();
  const cameraThreeAudio = env.created.find((el) => el.src === AUDIO_TRACKS.connect);
  assert.equal(cameraThreeAudio.paused, true);
  assert.equal(gameplayAudio.paused, false);
  assert.equal(gameplayAudio.playCount, 1, "gameplay music never restarted during camera switching");

  mgr.dispose();
  assert.equal(env.intervals.size, 0);
});

test("connection scene starts the continuous gameplay score and reports autoplay rejection", async () => {
  const env = createFakeAudioEnv();
  const mgr = createSoundtrackManager({
    isEnabled: () => true,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
  });
  mgr.unlock();
  const ready = await mgr.setScene("connecting", {
    tension: 0.1,
    waitForPlayback: true,
  });
  assert.equal(ready.ok, true);
  assert.ok(ready.tracks.some(({ src }) => src === AUDIO_TRACKS.gameplay));
  assert.ok(ready.tracks.some(({ src }) => src === AUDIO_TRACKS.serverAmbience));
  const verifiedMusic = await mgr.waitForTrackPlayback(AUDIO_TRACKS.gameplay);
  assert.equal(verifiedMusic.ok, true);
  assert.equal(verifiedMusic.audio.paused, false);
  assert.equal(SCENE_AUDIO_MAP.connecting.musicGain, 0.76);

  env.rejectedSources.add(AUDIO_TRACKS.gameplay);
  mgr.setScene("opening");
  const retryResult = await mgr.setScene("connecting", { waitForPlayback: true });
  assert.equal(retryResult.ok, false);
  assert.equal(retryResult.tracks.find(({ src }) => src === AUDIO_TRACKS.gameplay).error.name, "NotAllowedError");
  const rejectedMusic = await mgr.waitForTrackPlayback(AUDIO_TRACKS.gameplay);
  assert.equal(rejectedMusic.ok, false);
  assert.equal(rejectedMusic.error.name, "NotAllowedError");
  mgr.dispose();
});

test("all three endings crossfade to distinct ending tracks and volume/mute/silence controls behave cleanly", () => {
  const env = createFakeAudioEnv();
  let enabled = true;
  const mgr = createSoundtrackManager({
    isEnabled: () => enabled,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
    defaultFadeMs: 90,
    fadeStepMs: 30,
  });

  mgr.unlock();
  mgr.setMasterVolume(1);
  mgr.setMusicVolume(0.5);
  mgr.setAmbientVolume(0.4);

  const endingScenes = ["ending-rescue", "ending-shutdown", "ending-publish"];
  const endingTracks = new Set();
  for (const scene of endingScenes) {
    mgr.setScene(scene);
    env.flushFades();
    const state = mgr.getState();
    endingTracks.add(state.activeMusicSrc);
    const activeTrack = env.created.find((el) => el.src === state.activeMusicSrc);
    assert.ok(activeTrack && !activeTrack.paused);
    const expectedVol = SCENE_AUDIO_MAP[scene].musicGain * 0.5;
    assert.ok(Math.abs(activeTrack.volume - expectedVol) < 0.02);
  }
  assert.equal(endingTracks.size, 3, "all three endings use distinct audio tracks");

  // Silence for opening/final scare drops immediately
  mgr.setSilenced(true);
  assert.ok(env.created.every((el) => el.paused));

  // Un-silence restores playback
  mgr.setSilenced(false);
  env.flushFades();
  assert.equal(mgr.getState().playing, true);

  // Mute pauses all tracks
  enabled = false;
  mgr.setEnabled(false);
  env.flushFades();
  assert.ok(env.created.every((el) => el.paused));

  mgr.dispose();
  assert.equal(env.intervals.size, 0);
});

test("all eleven SFX and jumpscare MP3 assets exist on disk and all three scare tracks are distinct", () => {
  const sfxEntries = Object.entries(SFX_TRACKS);
  assert.equal(sfxEntries.length, 11);
  assert.notEqual(SFX_TRACKS.openingJumpscare, SFX_TRACKS.endingJumpscare);
  assert.notEqual(SFX_TRACKS.camera03Jumpscare, SFX_TRACKS.openingJumpscare);
  assert.notEqual(SFX_TRACKS.camera03Jumpscare, SFX_TRACKS.endingJumpscare);
  assert.equal(new Set(Object.values(CAMERA_ANOMALY_SFX)).size, 3, "each camera has a distinct anomaly SFX");

  for (const [, webPath] of sfxEntries) {
    const diskPath = path.join(process.cwd(), "public", webPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `missing sfx file: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 10_000, `sfx file unexpectedly small: ${diskPath} (${stat.size} bytes)`);
  }
});

test("SFX channel enforces independent volume, anti-overlap deduplication, jumpscare silence override, and clean stop", () => {
  const env = createFakeAudioEnv();
  let enabled = true;
  const mgr = createSoundtrackManager({
    isEnabled: () => enabled,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
    defaultFadeMs: 60,
    fadeStepMs: 30,
  });

  mgr.unlock();
  mgr.setMasterVolume(1);
  mgr.setSfxVolume(0.5);

  assert.equal(mgr.playSfx("cameraSwitch", { gain: 0.8, cooldownMs: 500 }), true);
  assert.equal(mgr.playSfx("cameraSwitch", { gain: 0.8, cooldownMs: 500 }), false);
  const switchEl = env.created.find((el) => el.src === SFX_TRACKS.cameraSwitch);
  assert.ok(switchEl && !switchEl.paused);
  assert.ok(Math.abs(switchEl.volume - 0.4) < 0.01);

  mgr.setSilenced(true);
  assert.equal(switchEl.paused, true);
  assert.equal(mgr.playSfx("systemAlert", { cooldownMs: 0 }), false);
  assert.equal(mgr.playSfx("camera03Jumpscare", { cooldownMs: 0 }), false, "CCTV scares respect the mute setting");
  assert.equal(mgr.playSfx("openingJumpscare", { allowWhileSilenced: true, cooldownMs: 0 }), true);
  const openingEl = env.created.find((el) => el.src === SFX_TRACKS.openingJumpscare);
  assert.ok(openingEl && !openingEl.paused);

  mgr.stopSfx(["openingJumpscare"]);
  assert.equal(openingEl.paused, true);

  mgr.dispose();
  assert.equal(env.intervals.size, 0);
});

test("CCTV MP3s preload before their event and aftermath callbacks are cancelled on stop", async () => {
  const env = createFakeAudioEnv();
  const mgr = createSoundtrackManager({
    isEnabled: () => true,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
  });
  mgr.unlock();

  const loaded = await mgr.preloadSfx(["cameraMalfunction", "camera03Jumpscare", "anomalyRadioWhisper"]);
  assert.equal(loaded.length, 3);
  assert.ok(loaded.every((item) => item.ok));
  assert.ok(env.created
    .filter((audio) => Object.values(SFX_TRACKS).includes(audio.src))
    .every((audio) => audio.preload === "auto"));

  let aftermathCount = 0;
  assert.equal(mgr.playSfx("camera03Jumpscare", {
    cooldownMs: 0,
    onEnded: () => { aftermathCount += 1; },
  }), true);
  const scare = env.created.find((audio) => audio.src === SFX_TRACKS.camera03Jumpscare);
  scare.dispatch("ended");
  assert.equal(aftermathCount, 1, "the aftermath runs once after the real scare MP3 ends");

  mgr.playSfx("camera03Jumpscare", {
    cooldownMs: 0,
    onEnded: () => { aftermathCount += 1; },
  });
  mgr.stopSfx(["camera03Jumpscare"]);
  scare.dispatch("ended");
  assert.equal(aftermathCount, 1, "stopping on camera change cancels the pending aftermath");
  mgr.dispose();
});

test("audio recording playback uses real SFX assets and stops before another effect can overlap", () => {
  const env = createFakeAudioEnv();
  const mgr = createSoundtrackManager({
    isEnabled: () => true,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
  });
  mgr.unlock();
  mgr.setScene("chapter-1");
  env.flushFades();
  const gameplay = env.created.find((audio) => audio.src === AUDIO_TRACKS.gameplay);
  assert.ok(gameplay && !gameplay.paused);
  const recording = mgr.playRecording("anomalyFootsteps", { gain: 0.5 });
  assert.ok(recording);
  assert.equal(recording.src, SFX_TRACKS.anomalyFootsteps);
  assert.equal(recording.loop, false);
  assert.equal(recording.paused, false);
  assert.equal(recording.volume, 0.78 * 0.82 * 0.5);
  assert.equal(gameplay.paused, true, "gameplay loops are paused while the recovered recording plays");

  assert.equal(mgr.playSfx("systemAlert", { gain: 0.4, cooldownMs: 0 }), false, "effects cannot stack over an archived recording");
  assert.equal(recording.paused, false);
  recording.onended();
  env.flushFades();
  assert.equal(gameplay.paused, false, "the selected game scene resumes after the clip ends");

  const secondPlayback = mgr.playRecording("anomalyFootsteps", { gain: 0.5 });
  assert.ok(secondPlayback);
  assert.equal(mgr.stopRecording(), true);
  assert.equal(secondPlayback.paused, true);

  mgr.setSilenced(true);
  assert.equal(mgr.playRecording("anomalyFootsteps"), false);
  mgr.dispose();
});

test("archive playback supports pause, resume, replay, stop, and dedicated audio sources", () => {
  const env = createFakeAudioEnv();
  const mgr = createSoundtrackManager({
    isEnabled: () => true,
    createAudio: env.createAudio,
    setIntervalFn: env.setIntervalFn,
    clearIntervalFn: env.clearIntervalFn,
  });
  mgr.unlock();
  mgr.setScene("chapter-1");
  env.flushFades();
  const audio = mgr.playRecording("REC-001", {
    src: "/audio/recordings/rec-001-service-channel.mp3",
    gain: 0.58,
  });
  assert.ok(audio);
  assert.equal(audio.src, "/audio/recordings/rec-001-service-channel.mp3");
  assert.equal(mgr.pauseRecording("REC-001"), true);
  assert.equal(audio.paused, true);
  assert.equal(mgr.resumeRecording("REC-001"), true);
  assert.equal(audio.paused, false);
  assert.equal(mgr.replayRecording("REC-001", { gain: 0.58 }), true);
  assert.equal(audio.currentTime, 0);
  assert.equal(mgr.stopRecording("REC-001", { resumeScene: false }), true);
  assert.equal(audio.paused, true);
  assert.equal(mgr.getState().activeRecordingKey, null);
  mgr.dispose();
});

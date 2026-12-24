/**
 * Centralized multi-channel soundtrack & ambient audio manager for DEAD NODE.
 * Manages real MP3 audio assets across three coordinated layers:
 *   - Music channel (crossfaded per section; continuous across gameplay chapters & cameras)
 *   - Ambient channel (section-specific industrial/connection ambience)
 *   - CCTV ambience layer (subtle camera-specific overlay without restarting music)
 *
 * Uses lazy-loaded HTML5 Audio elements for low memory footprint and smooth
 * Android/mobile streaming, with deterministic timer-based fades and full cleanup.
 */

export const AUDIO_TRACKS = {
  menu: "/audio/dead-node-menu-theme.mp3",
  gameplay: "/audio/dead-node-gameplay-theme.mp3",
  connect: "/audio/dead-node-connect-tension.mp3",
  serverAmbience: "/audio/dead-node-server-ambience.mp3",
  cctvAmbience: "/audio/dead-node-cctv-ambience.mp3",
  endingRescue: "/audio/dead-node-ending-rescue.mp3",
  endingShutdown: "/audio/dead-node-ending-shutdown.mp3",
  endingPublish: "/audio/dead-node-ending-publish.mp3",
};

export const SFX_TRACKS = {
  openingJumpscare: "/audio/sfx/opening-jumpscare.mp3",
  endingJumpscare: "/audio/sfx/ending-jumpscare.mp3",
  camera03Jumpscare: "/audio/sfx/camera03-entity-jumpscare.mp3",
  serverStartup: "/audio/sfx/server-startup.mp3",
  cameraSwitch: "/audio/sfx/camera-switch.mp3",
  cameraMalfunction: "/audio/sfx/camera-malfunction.mp3",
  anomalyFootsteps: "/audio/sfx/anomaly-footsteps.mp3",
  anomalyMetallic: "/audio/sfx/anomaly-metallic.mp3",
  anomalyRadioWhisper: "/audio/sfx/anomaly-radio-whisper.mp3",
  personalChime: "/audio/sfx/ui-soft-chime.mp3",
  systemAlert: "/audio/sfx/system-alert.mp3",
};

export const CAMERA_ANOMALY_SFX = {
  "01": "anomalyFootsteps",
  "02": "anomalyMetallic",
  "03": "anomalyRadioWhisper",
};

export const SCENE_AUDIO_MAP = {
  opening: {
    music: AUDIO_TRACKS.menu,
    musicGain: 0.56,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.22,
  },
  connecting: {
    // Start the long-form horror score at the connection screen so gameplay
    // inherits the same Audio element without a late, autoplay-blocked start.
    music: AUDIO_TRACKS.gameplay,
    musicGain: 0.76,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.2,
  },
  "chapter-1": {
    music: AUDIO_TRACKS.gameplay,
    musicGain: 0.58,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.42,
  },
  "chapter-2": {
    music: AUDIO_TRACKS.gameplay,
    musicGain: 0.64,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.45,
  },
  "chapter-3": {
    music: AUDIO_TRACKS.gameplay,
    musicGain: 0.68,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.48,
  },
  "chapter-4": {
    music: AUDIO_TRACKS.gameplay,
    musicGain: 0.74,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.52,
  },
  "chapter-5": {
    music: AUDIO_TRACKS.gameplay,
    musicGain: 0.78,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.46,
  },
  "ending-rescue": {
    music: AUDIO_TRACKS.endingRescue,
    musicGain: 0.64,
    ambient: AUDIO_TRACKS.serverAmbience,
    ambientGain: 0.16,
  },
  "ending-shutdown": {
    music: AUDIO_TRACKS.endingShutdown,
    musicGain: 0.66,
    ambient: null,
    ambientGain: 0,
  },
  "ending-publish": {
    music: AUDIO_TRACKS.endingPublish,
    musicGain: 0.66,
    ambient: AUDIO_TRACKS.cctvAmbience,
    ambientGain: 0.24,
  },
};

const CAMERA_AMBIENCE_GAINS = {
  "01": 0.36,
  "02": 0.4,
  "03": 0.28,
};

const CAMERA_AMBIENCE_TRACKS = {
  "01": AUDIO_TRACKS.cctvAmbience,
  "02": AUDIO_TRACKS.serverAmbience,
  "03": AUDIO_TRACKS.connect,
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function defaultCreateAudio(src) {
  if (typeof globalThis.Audio !== "function") return null;
  const audio = new globalThis.Audio();
  audio.preload = "none";
  audio.loop = true;
  audio.volume = 0;
  audio.src = src;
  return audio;
}

export function createSoundtrackManager({
  isEnabled = () => false,
  createAudio = defaultCreateAudio,
  setIntervalFn = (fn, ms) => globalThis.setInterval(fn, ms),
  clearIntervalFn = (id) => globalThis.clearInterval(id),
  setTimeoutFn = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeoutFn = (id) => globalThis.clearTimeout(id),
  fadeStepMs = 30,
  defaultFadeMs = 900,
} = {}) {
  const pool = new Map(); // src -> Audio element (one instance per looping track, no duplicates)
  const sfxPool = new Map(); // key -> Audio element (one instance per SFX, prevents overlap)
  const sfxLastPlayed = new Map(); // key -> timestamp ms (prevents rapid double-triggers)
  const fades = new Map(); // Audio -> intervalId

  let masterVolume = 0.78;
  let musicVolume = 0.72;
  let ambientVolume = 0.65;
  let sfxVolume = 0.82;
  let unlocked = false;
  let silenced = false;
  let suspended = false;
  let currentScene = "opening";
  let activeMusicSrc = null;
  let activeAmbientSrc = null;
  let activeCameraId = null;
  let activeCameraSrc = null;
  let lastSfxKey = null;
  let activeRecordingKey = null;
  let connectingTension = 0;

  function getOrCreateTrack(src) {
    if (!src) return null;
    if (pool.has(src)) return pool.get(src);
    const audio = createAudio(src);
    if (!audio) return null;
    observeAudioPlayback(audio);
    audio.loop = true;
    audio.volume = 0;
    pool.set(src, audio);
    return audio;
  }

  function clearFade(audio) {
    const id = fades.get(audio);
    if (id !== undefined) {
      clearIntervalFn(id);
      fades.delete(audio);
    }
  }

  function fadeTrack(audio, targetVolume, durationMs = defaultFadeMs, { pauseAtZero = false } = {}) {
    if (!audio) return;
    clearFade(audio);
    const target = clamp(Number(targetVolume) || 0, 0, 1);
    const start = clamp(Number(audio.volume) || 0, 0, 1);
    if (durationMs <= 0 || Math.abs(target - start) < 0.005) {
      audio.volume = target;
      if (pauseAtZero && target === 0) audio.pause();
      return;
    }
    const steps = Math.max(1, Math.round(durationMs / fadeStepMs));
    let step = 0;
    const id = setIntervalFn(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      audio.volume = clamp(start + (target - start) * ratio, 0, 1);
      if (ratio >= 1) {
        clearFade(audio);
        if (pauseAtZero && target === 0) audio.pause();
      }
    }, fadeStepMs);
    fades.set(audio, id);
  }

  function safePlay(audio) {
    if (!audio) return false;
    observeAudioPlayback(audio);
    audio._playbackState = "pending";
    audio._playbackError = null;
    try {
      const result = audio.play();
      audio._lastPlayPromise = result && typeof result.then === "function"
        ? Promise.resolve(result).then(() => {
          if (audio._playbackState !== "error") audio._playbackState = "playing";
          return {
            ok: audio._playbackState === "playing",
            error: audio._playbackError,
            audio,
          };
        }).catch((error) => {
          audio._playbackState = error?.name === "NotAllowedError" ? "blocked" : "error";
          audio._playbackError = error;
          return { ok: false, error, audio };
        })
        : Promise.resolve({ ok: true, audio });
      return true;
    } catch (error) {
      audio._playbackState = error?.name === "NotAllowedError" ? "blocked" : "error";
      audio._playbackError = error;
      audio._lastPlayPromise = Promise.resolve({ ok: false, error, audio });
      return false;
    }
  }

  function observeAudioPlayback(audio) {
    if (!audio || audio._soundtrackPlaybackObserved) return;
    audio._soundtrackPlaybackObserved = true;
    audio.addEventListener?.("playing", () => {
      audio._playbackState = "playing";
      audio._playbackError = null;
    });
    audio.addEventListener?.("error", () => {
      const mediaError = audio.error;
      const error = new Error(mediaError?.message || `Audio media error ${mediaError?.code ?? "unknown"}`);
      error.name = "MediaError";
      audio._playbackState = "error";
      audio._playbackError = error;
      audio._lastPlayPromise = Promise.resolve({ ok: false, error, audio });
    });
  }

  function playbackResultForTrack(src) {
    const audio = pool.get(src);
    if (!audio) return Promise.resolve({ ok: false, src, error: new Error("Audio track was not created") });
    const lastPlay = audio._lastPlayPromise
      ?? Promise.resolve({ ok: !audio.paused && audio._playbackState === "playing", audio });
    return lastPlay.then((result) => ({
      ...result,
      src,
      ok: Boolean(result.ok) && audio._playbackState !== "error",
      error: audio._playbackError ?? result.error ?? null,
    }));
  }

  function waitForTrackPlayback(src, { timeoutMs = 5000 } = {}) {
    const boundedTimeout = Math.max(100, Number(timeoutMs) || 5000);
    return new Promise((resolve) => {
      let settled = false;
      const timeoutId = setTimeoutFn(() => {
        if (settled) return;
        settled = true;
        resolve({
          ok: false,
          src,
          audio: pool.get(src) ?? null,
          error: new Error("Timed out waiting for audio playback to start"),
        });
      }, boundedTimeout);
      playbackResultForTrack(src).then((result) => {
        if (settled) return;
        settled = true;
        clearTimeoutFn(timeoutId);
        resolve(result);
      }).catch((error) => {
        if (settled) return;
        settled = true;
        clearTimeoutFn(timeoutId);
        resolve({ ok: false, src, audio: pool.get(src) ?? null, error });
      });
    });
  }

  function canPlay() {
    return Boolean(isEnabled()) && unlocked && !silenced && !suspended;
  }

  function targetMusicGain(sceneName = currentScene) {
    const preset = SCENE_AUDIO_MAP[sceneName] ?? SCENE_AUDIO_MAP.opening;
    const sceneGain = sceneName === "connecting"
      ? (preset.musicGain ?? 0) + 0.2 * connectingTension
      : preset.musicGain ?? 0;
    return clamp(masterVolume * musicVolume * sceneGain, 0, 1);
  }

  function targetAmbientGain(sceneName = currentScene) {
    const preset = SCENE_AUDIO_MAP[sceneName] ?? SCENE_AUDIO_MAP.opening;
    const sceneGain = sceneName === "connecting"
      ? (preset.ambientGain ?? 0) + 0.12 * connectingTension
      : preset.ambientGain ?? 0;
    return clamp(masterVolume * ambientVolume * sceneGain, 0, 1);
  }

  function targetCameraGain(cameraId = activeCameraId) {
    if (!cameraId) return 0;
    const gain = CAMERA_AMBIENCE_GAINS[cameraId] ?? 0.42;
    return clamp(masterVolume * ambientVolume * gain, 0, 1);
  }

  function syncScene(fadeMs = defaultFadeMs) {
    const preset = SCENE_AUDIO_MAP[currentScene] ?? SCENE_AUDIO_MAP.opening;
    if (!canPlay()) {
      pauseAll(120);
      return;
    }

    // Music channel — crossfade only if track URL changed; never restart same track
    const nextMusicSrc = preset.music;
    if (activeMusicSrc && activeMusicSrc !== nextMusicSrc) {
      const prevMusic = pool.get(activeMusicSrc);
      fadeTrack(prevMusic, 0, fadeMs, { pauseAtZero: true });
    }
    activeMusicSrc = nextMusicSrc;
    if (nextMusicSrc) {
      const track = getOrCreateTrack(nextMusicSrc);
      if (track) {
        if (track.paused) safePlay(track);
        fadeTrack(track, targetMusicGain(currentScene), fadeMs);
      }
    }

    // Ambient channel — crossfade only if track URL changed
    const nextAmbientSrc = preset.ambient;
    if (activeAmbientSrc && activeAmbientSrc !== nextAmbientSrc) {
      const prevAmbient = pool.get(activeAmbientSrc);
      fadeTrack(prevAmbient, 0, fadeMs, { pauseAtZero: true });
    }
    activeAmbientSrc = nextAmbientSrc;
    if (nextAmbientSrc) {
      const track = getOrCreateTrack(nextAmbientSrc);
      if (track) {
        if (track.paused) safePlay(track);
        fadeTrack(track, targetAmbientGain(currentScene), fadeMs);
      }
    }

    // Dedicated CCTV ambience layer (stacked independently over gameplay music)
    syncCameraLayer(Math.min(fadeMs, 420));
  }

  function syncCameraLayer(fadeMs = 360) {
    const nextCameraSrc = activeCameraId ? CAMERA_AMBIENCE_TRACKS[activeCameraId] : null;
    if (activeCameraSrc && activeCameraSrc !== nextCameraSrc && activeCameraSrc !== activeAmbientSrc) {
      fadeTrack(pool.get(activeCameraSrc), 0, fadeMs, { pauseAtZero: true });
    }
    activeCameraSrc = nextCameraSrc;
    if (!nextCameraSrc) return;

    const cameraTrack = getOrCreateTrack(nextCameraSrc);
    if (!cameraTrack) return;
    // The scene ambient already supplies this sound; do not stack the same Audio element.
    if (activeAmbientSrc === nextCameraSrc) return;
    if (!canPlay()) {
      fadeTrack(cameraTrack, 0, fadeMs, { pauseAtZero: true });
      return;
    }
    if (cameraTrack.paused) safePlay(cameraTrack);
    fadeTrack(cameraTrack, targetCameraGain(activeCameraId), fadeMs);
  }

  function pauseAll(fadeMs = 0) {
    for (const audio of pool.values()) {
      fadeTrack(audio, 0, fadeMs, { pauseAtZero: true });
    }
  }

  function setScene(sceneName, { fadeMs = defaultFadeMs, waitForPlayback = false, tension } = {}) {
    const nextScene = SCENE_AUDIO_MAP[sceneName] ? sceneName : "opening";
    if (nextScene === "connecting") {
      if (Number.isFinite(Number(tension))) connectingTension = clamp(Number(tension), 0, 1);
      else if (currentScene !== "connecting") connectingTension = 0;
    } else {
      connectingTension = 0;
    }
    currentScene = nextScene;
    syncScene(fadeMs);
    if (!waitForPlayback) return Promise.resolve({ ok: true, tracks: [] });
    const preset = SCENE_AUDIO_MAP[currentScene];
    const sources = [...new Set([preset.music, preset.ambient].filter(Boolean))];
    return Promise.all(sources.map(playbackResultForTrack)).then((tracks) => ({
      ok: tracks.length > 0 && tracks.every((track) => track.ok),
      tracks,
    }));
  }

  function setCameraAmbience(cameraId) {
    const normalized = cameraId && CAMERA_AMBIENCE_GAINS[cameraId] ? cameraId : null;
    if (normalized === activeCameraId) return;
    activeCameraId = normalized;
    syncCameraLayer(360);
  }

  function setMasterVolume(value) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) masterVolume = clamp(parsed, 0, 1);
    if (canPlay()) syncScene(160);
    return masterVolume;
  }

  function setMusicVolume(value) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) musicVolume = clamp(parsed, 0, 1);
    if (canPlay()) syncScene(160);
    return musicVolume;
  }

  function setAmbientVolume(value) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) ambientVolume = clamp(parsed, 0, 1);
    if (canPlay()) syncScene(160);
    return ambientVolume;
  }

  function setSfxVolume(value) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) sfxVolume = clamp(parsed, 0, 1);
    for (const audio of sfxPool.values()) {
      if (!audio.paused) {
        audio.volume = clamp(masterVolume * sfxVolume * (audio._sfxGain ?? 0.85), 0, 1);
      }
    }
    return sfxVolume;
  }

  function getOrCreateSfx(key, sourceOverride = null) {
    const src = sourceOverride ?? SFX_TRACKS[key];
    if (!src) return null;
    if (sfxPool.has(key)) return sfxPool.get(key);
    const audio = createAudio(src);
    if (!audio) return null;
    observeAudioPlayback(audio);
    audio.loop = false;
    audio.volume = 0;
    sfxPool.set(key, audio);
    return audio;
  }

  function clearSfxEndedHandler(audio) {
    if (!audio?._sfxEndedListener) return;
    audio.removeEventListener?.("ended", audio._sfxEndedListener);
    audio._sfxEndedListener = null;
    audio._sfxOnEnded = null;
  }

  function preloadSfx(keys, { timeoutMs = 12000 } = {}) {
    const requested = [...new Set((Array.isArray(keys) ? keys : [keys]).filter(Boolean))];
    return Promise.all(requested.map((key) => new Promise((resolve) => {
      const audio = getOrCreateSfx(key);
      if (!audio) {
        resolve({ key, src: SFX_TRACKS[key] ?? null, ok: false, error: new Error("Unknown sound effect") });
        return;
      }
      audio.preload = "auto";
      if (audio.readyState >= 2) {
        resolve({ key, src: SFX_TRACKS[key], ok: true, audio });
        return;
      }

      let settled = false;
      let timeoutId = null;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        if (timeoutId !== null) clearTimeoutFn(timeoutId);
        audio.removeEventListener?.("canplay", onReady);
        audio.removeEventListener?.("error", onError);
        resolve(result);
      };
      const onReady = () => finish({ key, src: SFX_TRACKS[key], ok: true, audio });
      const onError = () => finish({
        key,
        src: SFX_TRACKS[key],
        ok: false,
        error: new Error(audio.error?.message || `Audio media error ${audio.error?.code ?? "unknown"}`),
      });

      audio.addEventListener?.("canplay", onReady, { once: true });
      audio.addEventListener?.("error", onError, { once: true });
      timeoutId = setTimeoutFn(() => finish({
        key,
        src: SFX_TRACKS[key],
        ok: false,
        error: new Error("Timed out while loading sound effect"),
      }), timeoutMs);
      try {
        audio.load?.();
      } catch (error) {
        finish({ key, src: SFX_TRACKS[key], ok: false, error });
      }
      if (audio.readyState >= 2) onReady();
    })));
  }

  function playSfx(key, {
    gain = 0.82,
    cooldownMs = 140,
    allowWhileSilenced = false,
    onEnded = null,
  } = {}) {
    if (!isEnabled() || suspended) return false;
    if (silenced && !allowWhileSilenced) return false;
    if (!SFX_TRACKS[key]) return false;
    if (activeRecordingKey) return false;
    const now = Date.now();
    const prevTime = sfxLastPlayed.get(key) ?? 0;
    if (cooldownMs > 0 && now - prevTime < cooldownMs) return false;
    const audio = getOrCreateSfx(key);
    if (!audio) return false;
    sfxLastPlayed.set(key, now);
    lastSfxKey = key;
    audio._sfxGain = clamp(gain, 0, 1);
    audio.volume = clamp(masterVolume * sfxVolume * audio._sfxGain, 0, 1);
    try {
      audio.pause();
      if ("currentTime" in audio) audio.currentTime = 0;
    } catch {
      /* ignore seek errors before metadata loads */
    }
    clearSfxEndedHandler(audio);
    if (typeof onEnded === "function" && typeof audio.addEventListener === "function") {
      const endedListener = () => {
        if (audio._sfxOnEnded !== onEnded) return;
        clearSfxEndedHandler(audio);
        onEnded();
      };
      audio._sfxOnEnded = onEnded;
      audio._sfxEndedListener = endedListener;
      audio.addEventListener("ended", endedListener, { once: true });
    }
    const started = safePlay(audio);
    if (!started) clearSfxEndedHandler(audio);
    else {
      audio._lastPlayPromise?.then((result) => {
        if (!result.ok) clearSfxEndedHandler(audio);
      });
    }
    return started;
  }

  function playRecording(key, { src = null, gain = 0.64 } = {}) {
    if (!isEnabled() || silenced || suspended || !(src || SFX_TRACKS[key])) return false;
    unlocked = true;
    stopSfx();
    const audio = getOrCreateSfx(key, src);
    if (!audio) return false;
    activeRecordingKey = key;
    audio.loop = false;
    audio.onended = () => {
      if (activeRecordingKey === key) {
        activeRecordingKey = null;
        if (canPlay()) syncScene(500);
      }
    };
    audio._sfxGain = clamp(gain, 0, 1);
    audio.volume = clamp(masterVolume * sfxVolume * audio._sfxGain, 0, 1);
    try {
      audio.pause();
      if ("currentTime" in audio) audio.currentTime = 0;
    } catch {
      /* ignore seek errors before metadata loads */
    }
    pauseAll(0);
    if (!safePlay(audio)) {
      activeRecordingKey = null;
      if (canPlay()) syncScene(300);
      return false;
    }
    return audio;
  }

  function pauseRecording(key = null) {
    if (!activeRecordingKey || (key && key !== activeRecordingKey)) return false;
    const audio = sfxPool.get(activeRecordingKey);
    if (!audio || audio.paused) return false;
    audio.pause();
    return true;
  }

  function resumeRecording(key = null) {
    if (!activeRecordingKey || (key && key !== activeRecordingKey)) return false;
    const audio = sfxPool.get(activeRecordingKey);
    if (!audio || !audio.paused) return false;
    audio.volume = clamp(masterVolume * sfxVolume * (audio._sfxGain ?? 0.85), 0, 1);
    return safePlay(audio);
  }

  function replayRecording(key, { src = null, gain = 0.64 } = {}) {
    if (activeRecordingKey !== key) return playRecording(key, { src, gain });
    const audio = sfxPool.get(key);
    if (!audio) return false;
    try {
      audio.pause();
      if ("currentTime" in audio) audio.currentTime = 0;
    } catch {
      /* ignore seek errors before metadata loads */
    }
    audio._sfxGain = clamp(gain, 0, 1);
    audio.volume = clamp(masterVolume * sfxVolume * audio._sfxGain, 0, 1);
    return safePlay(audio);
  }

  function setRecordingVolume(key, gain) {
    if (!activeRecordingKey || (key && key !== activeRecordingKey)) return false;
    const audio = sfxPool.get(activeRecordingKey);
    if (!audio) return false;
    audio._sfxGain = clamp(gain, 0, 1);
    audio.volume = clamp(masterVolume * sfxVolume * audio._sfxGain, 0, 1);
    return true;
  }

  function stopRecording(key = null, { resumeScene = true } = {}) {
    if (!activeRecordingKey || (key && key !== activeRecordingKey)) return false;
    const audio = sfxPool.get(activeRecordingKey);
    activeRecordingKey = null;
    if (audio) {
      try {
        audio.pause();
        if ("currentTime" in audio) audio.currentTime = 0;
      } catch {
        /* ignore stop errors */
      }
    }
    if (resumeScene && canPlay()) syncScene(400);
    return true;
  }

  function stopSfx(keys = null) {
    const entries = keys
      ? keys.map((k) => [k, sfxPool.get(k)]).filter(([, el]) => Boolean(el))
      : [...sfxPool.entries()];
    for (const [, audio] of entries) {
      clearSfxEndedHandler(audio);
      try {
        audio.pause();
        if ("currentTime" in audio) audio.currentTime = 0;
      } catch {
        /* ignore stop errors */
      }
    }
    if (!keys || keys.includes(activeRecordingKey)) activeRecordingKey = null;
  }

  function setEnabled(enabled) {
    if (!enabled) {
      stopSfx();
      pauseAll(120);
      return;
    }
    unlocked = true;
    suspended = false;
    syncScene(600);
  }

  function unlock() {
    if (!isEnabled()) return false;
    unlocked = true;
    suspended = false;
    syncScene(700);
    return true;
  }

  function setSilenced(nextSilenced, { fadeMs = 120 } = {}) {
    silenced = Boolean(nextSilenced);
    if (silenced) {
      stopSfx();
      pauseAll(0);
    } else if (canPlay()) {
      syncScene(fadeMs);
    }
  }

  function suspend() {
    suspended = true;
    stopSfx();
    pauseAll(0);
  }

  function resume() {
    suspended = false;
    if (canPlay()) syncScene(500);
  }

  function dispose() {
    stopSfx();
    for (const audio of sfxPool.values()) {
      try {
        audio.removeAttribute?.("src");
      } catch {
        /* ignore teardown errors */
      }
    }
    sfxPool.clear();
    sfxLastPlayed.clear();
    for (const audio of pool.values()) {
      clearFade(audio);
      try {
        audio.pause();
        audio.removeAttribute?.("src");
      } catch {
        /* ignore teardown errors */
      }
    }
    pool.clear();
    fades.clear();
    activeMusicSrc = null;
    activeAmbientSrc = null;
    activeCameraId = null;
    activeCameraSrc = null;
  }

  function getState() {
    return {
      scene: currentScene,
      activeMusicSrc,
      activeAmbientSrc,
      activeCameraId,
      activeCameraSrc,
      activeRecordingKey,
      connectingTension,
      masterVolume,
      musicVolume,
      ambientVolume,
      sfxVolume,
      lastSfxKey,
      unlocked,
      silenced,
      suspended,
      playing: canPlay(),
      loadedTracks: [...pool.keys()],
      loadedSfx: [...sfxPool.keys()],
    };
  }

  return {
    setScene,
    setCameraAmbience,
    setMasterVolume,
    setMusicVolume,
    setAmbientVolume,
    setSfxVolume,
    waitForTrackPlayback,
    preloadSfx,
    playSfx,
    playRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    replayRecording,
    setRecordingVolume,
    stopSfx,
    setEnabled,
    unlock,
    setSilenced,
    suspend,
    resume,
    dispose,
    getState,
  };
}

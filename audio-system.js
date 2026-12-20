const SCENES = {
  opening: {
    level: 0.12, low: 31, mid: 48, high: 112, air: 690,
    lowGain: 0.21, midGain: 0.075, highGain: 0.025, noiseGain: 0.09,
    interval: [11500, 22000], cutoutChance: 0.18,
    cues: ["metal", "whisper", "static"],
  },
  "chapter-1": {
    level: 0.12, low: 39, mid: 52.2, high: 130, air: 880,
    lowGain: 0.2, midGain: 0.08, highGain: 0.028, noiseGain: 0.075,
    interval: [14000, 24500], cutoutChance: 0.16,
    cues: ["metal", "static", "ping"],
  },
  "chapter-2": {
    level: 0.115, low: 28, mid: 36.7, high: 173, air: 540,
    lowGain: 0.2, midGain: 0.085, highGain: 0.022, noiseGain: 0.095,
    interval: [12500, 23000], cutoutChance: 0.2,
    cues: ["whisper", "ping", "static"],
  },
  "chapter-3": {
    level: 0.11, low: 45, mid: 63.5, high: 151, air: 1120,
    lowGain: 0.17, midGain: 0.07, highGain: 0.032, noiseGain: 0.07,
    interval: [15500, 27000], cutoutChance: 0.22,
    cues: ["static", "metal", "ping"],
  },
  "chapter-4": {
    level: 0.115, low: 29, mid: 43.1, high: 218, air: 740,
    lowGain: 0.19, midGain: 0.08, highGain: 0.03, noiseGain: 0.09,
    interval: [12000, 22000], cutoutChance: 0.24,
    cues: ["whisper", "static", "metal", "heartbeat", "electrical"],
  },
  "chapter-5": {
    level: 0.105, low: 22, mid: 31.2, high: 88, air: 420,
    lowGain: 0.2, midGain: 0.07, highGain: 0.02, noiseGain: 0.065,
    interval: [17000, 29000], cutoutChance: 0.28,
    cues: ["whisper", "metal", "ping", "heartbeat"],
  },
  "ending-rescue": {
    level: 0.085, low: 38, mid: 52, high: 164, air: 610,
    lowGain: 0.15, midGain: 0.06, highGain: 0.024, noiseGain: 0.06,
    interval: [19000, 32000], cutoutChance: 0.18,
    cues: ["whisper", "ping", "static"],
  },
  "ending-shutdown": {
    level: 0.09, low: 25, mid: 34, high: 96, air: 340,
    lowGain: 0.19, midGain: 0.055, highGain: 0.014, noiseGain: 0.045,
    interval: [21000, 34000], cutoutChance: 0.3,
    cues: ["metal", "electrical", "static"],
  },
  "ending-publish": {
    level: 0.09, low: 34, mid: 72, high: 246, air: 1060,
    lowGain: 0.16, midGain: 0.075, highGain: 0.032, noiseGain: 0.085,
    interval: [16000, 28000], cutoutChance: 0.24,
    cues: ["static", "ping", "whisper", "metal"],
  },
};

const CAMERA_SOUND_PROFILES = {
  "01": { low: 48, tone: 214, formant: 620, burst: 1320, impact: 82, scream: [146, 392, 206, 760] },
  "02": { low: 34, tone: 318, formant: 1040, burst: 1840, impact: 96, scream: [194, 508, 246, 1120] },
  "03": { low: 58, tone: 486, formant: 1480, burst: 2380, impact: 70, scream: [126, 354, 184, 1820] },
};

const GENERIC_SCARE_PROFILES = {
  opening: { scream: [238, 604, 152, 980], burst: 2250, impact: 116, formant: 1460 },
  ending: { scream: [178, 445, 228, 870], burst: 1900, impact: 92, formant: 1680 },
};

const INTERACTION_CUES = {
  button: { notes: [1060, 760], type: "triangle", interval: 0.022, duration: 0.045, peak: 0.007 },
  hover: { notes: [1280], type: "sine", interval: 0.01, duration: 0.028, peak: 0.0035 },
  tab: { notes: [880, 1140], type: "triangle", interval: 0.026, duration: 0.055, peak: 0.008 },
  panelOpen: { notes: [420, 680], type: "triangle", interval: 0.032, duration: 0.08, peak: 0.01 },
  panelClose: { notes: [640, 360], type: "triangle", interval: 0.032, duration: 0.075, peak: 0.009 },
  softClose: { notes: [520, 390], type: "sine", interval: 0.04, duration: 0.09, peak: 0.007 },
  command: { notes: [1120, 760], type: "square", interval: 0.045, duration: 0.1, peak: 0.016 },
  success: { notes: [520, 780, 620], type: "triangle", interval: 0.055, duration: 0.14, peak: 0.018 },
  file: { notes: [86, 286, 622], type: "triangle", interval: 0.075, duration: 0.22, peak: 0.025 },
  unlock: { notes: [72, 320, 520, 840], type: "sine", interval: 0.072, duration: 0.21, peak: 0.032 },
  choice: { notes: [790, 592, 444], type: "sine", interval: 0.075, duration: 0.22, peak: 0.022 },
  notification: { notes: [740, 1110], type: "sine", interval: 0.065, duration: 0.18, peak: 0.018 },
  warning: { notes: [380, 230], type: "triangle", interval: 0.055, duration: 0.18, peak: 0.018 },
  error: { notes: [318, 94], type: "sawtooth", interval: 0.045, duration: 0.2, peak: 0.024 },
  traceComplete: { notes: [620, 348, 174], type: "sine", interval: 0.095, duration: 0.22, peak: 0.024 },
  connect: { notes: [92, 184, 368], type: "triangle", interval: 0.08, duration: 0.2, peak: 0.022 },
  disconnect: { notes: [540, 270, 68], type: "sawtooth", interval: 0.075, duration: 0.18, peak: 0.02 },
  playback: { notes: [340, 510], type: "sine", interval: 0.05, duration: 0.11, peak: 0.014 },
  cameraClose: { notes: [500, 260], type: "triangle", interval: 0.045, duration: 0.12, peak: 0.012 },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function makeNoiseBuffer(context, duration, random, stepped = false) {
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    const sample = random() * 2 - 1;
    channel[index] = stepped ? Math.round(sample * 18) / 18 : sample;
  }
  return buffer;
}

export function createHorrorAudioSystem({
  isEnabled = () => false,
  audioContextFactory = () => {
    const AudioContextConstructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    return AudioContextConstructor ? new AudioContextConstructor() : null;
  },
  random = Math.random,
  setTimer = globalThis.setTimeout.bind(globalThis),
  clearTimer = globalThis.clearTimeout.bind(globalThis),
} = {}) {
  let context = null;
  let outputGain = null;
  let compressor = null;
  let ambience = null;
  let activeTransient = null;
  let atmosphereTimer = null;
  let desiredScene = "opening";
  let currentScene = null;
  let hasUserGesture = false;
  let masterVolume = 0.78;
  let lastJumpscareTime = -Infinity;
  let transientSequence = 0;
  let finaleSilenced = false;
  let introSilenced = false;
  let lastCameraCue = null;
  let lastInteractionCue = null;
  let lastInteractionAt = -Infinity;
  let lastJumpscareVariant = null;
  let lastTypingAt = -Infinity;

  function audioTime() {
    return context?.currentTime ?? 0;
  }

  function automate(parameter, value, duration = 0.25) {
    if (!context || !parameter) return;
    const now = audioTime();
    parameter.cancelScheduledValues(now);
    parameter.setValueAtTime(parameter.value, now);
    parameter.linearRampToValueAtTime(value, now + Math.max(0.005, duration));
  }

  function ensureContext() {
    if (context?.state === "closed") {
      context = null;
      outputGain = null;
      compressor = null;
    }
    if (context) return context;

    try {
      context = audioContextFactory();
    } catch {
      context = null;
      return null;
    }
    if (!context) return null;

    outputGain = context.createGain();
    outputGain.gain.setValueAtTime(0, context.currentTime);
    compressor = context.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, context.currentTime);
    compressor.knee.setValueAtTime(8, context.currentTime);
    compressor.ratio.setValueAtTime(6, context.currentTime);
    compressor.attack.setValueAtTime(0.004, context.currentTime);
    compressor.release.setValueAtTime(0.18, context.currentTime);
    outputGain.connect(compressor);
    compressor.connect(context.destination);
    return context;
  }

  function safeStop(node) {
    try {
      node?.stop?.();
    } catch {
      // A source that already ended does not need to be stopped again.
    }
  }

  function disconnectAll(nodes) {
    nodes.forEach((node) => {
      try {
        node.disconnect?.();
      } catch {
        // Some browsers already disconnect ended AudioNodes.
      }
    });
  }

  function clearAtmosphereTimer() {
    if (atmosphereTimer !== null) {
      clearTimer(atmosphereTimer);
      atmosphereTimer = null;
    }
  }

  function stopTransient() {
    if (!activeTransient) return;
    const transient = activeTransient;
    activeTransient = null;
    clearTimer(transient.timer);
    transient.sources.forEach(safeStop);
    disconnectAll(transient.nodes);
  }

  function registerTransient(nodes, sources, durationSeconds) {
    const sequence = ++transientSequence;
    const transient = { nodes, sources, timer: null, sequence };
    transient.timer = setTimer(() => {
      if (activeTransient?.sequence !== sequence) return;
      activeTransient = null;
      sources.forEach(safeStop);
      disconnectAll(nodes);
    }, Math.ceil((durationSeconds + 0.18) * 1000));
    activeTransient = transient;
  }

  function stopSoundscape() {
    clearAtmosphereTimer();
    if (!ambience) return;
    const active = ambience;
    ambience = null;
    active.sources.forEach(safeStop);
    disconnectAll(active.nodes);
  }

  function applyScene(sceneName) {
    if (!ambience || !context) return;
    const preset = SCENES[sceneName] ?? SCENES.opening;
    const now = audioTime();
    const fade = 1.35;
    const ramps = [
      [ambience.lowOscillator.frequency, preset.low],
      [ambience.midOscillator.frequency, preset.mid],
      [ambience.highOscillator.frequency, preset.high],
      [ambience.noiseFilter.frequency, preset.air],
      [ambience.lowGain.gain, preset.lowGain],
      [ambience.midGain.gain, preset.midGain],
      [ambience.highGain.gain, preset.highGain],
      [ambience.noiseGain.gain, preset.noiseGain],
      [ambience.sceneGain.gain, preset.level],
    ];
    ramps.forEach(([parameter, value]) => {
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(parameter.value, now);
      parameter.linearRampToValueAtTime(value, now + fade);
    });
    ambience.preset = preset;
    ambience.sceneName = sceneName;
    currentScene = sceneName;
    scheduleAtmosphere();
  }

  function createSoundscape() {
    if (!context || ambience || context.state !== "running" || !isEnabled()) return;
    const nodes = [];
    const sources = [];
    const create = (factory) => {
      const node = factory();
      nodes.push(node);
      return node;
    };
    const sceneGain = create(() => context.createGain());
    sceneGain.gain.setValueAtTime(0, audioTime());
    sceneGain.connect(outputGain);

    const lowOscillator = create(() => context.createOscillator());
    lowOscillator.type = "sine";
    const lowGain = create(() => context.createGain());
    lowGain.gain.setValueAtTime(0, audioTime());
    lowOscillator.connect(lowGain);
    lowGain.connect(sceneGain);

    const midOscillator = create(() => context.createOscillator());
    midOscillator.type = "triangle";
    const midFilter = create(() => context.createBiquadFilter());
    midFilter.type = "lowpass";
    midFilter.frequency.setValueAtTime(280, audioTime());
    const midGain = create(() => context.createGain());
    midGain.gain.setValueAtTime(0, audioTime());
    midOscillator.connect(midFilter);
    midFilter.connect(midGain);
    midGain.connect(sceneGain);

    const highOscillator = create(() => context.createOscillator());
    highOscillator.type = "sine";
    const highFilter = create(() => context.createBiquadFilter());
    highFilter.type = "bandpass";
    highFilter.Q.setValueAtTime(0.6, audioTime());
    const highGain = create(() => context.createGain());
    highGain.gain.setValueAtTime(0, audioTime());
    highOscillator.connect(highFilter);
    highFilter.connect(highGain);
    highGain.connect(sceneGain);

    const noise = create(() => context.createBufferSource());
    noise.buffer = makeNoiseBuffer(context, 2, random);
    noise.loop = true;
    const noiseFilter = create(() => context.createBiquadFilter());
    noiseFilter.type = "bandpass";
    noiseFilter.Q.setValueAtTime(0.55, audioTime());
    const noiseGain = create(() => context.createGain());
    noiseGain.gain.setValueAtTime(0, audioTime());
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(sceneGain);

    [lowOscillator, midOscillator, highOscillator, noise].forEach((source) => {
      sources.push(source);
      source.start(audioTime());
    });
    ambience = {
      nodes,
      sources,
      sceneGain,
      lowOscillator,
      midOscillator,
      highOscillator,
      lowGain,
      midGain,
      highGain,
      noiseFilter,
      noiseGain,
      preset: null,
      sceneName: null,
    };
    applyScene(desiredScene);
  }

  function performCutout() {
    if (!ambience || !isEnabled() || context?.state !== "running") return;
    const now = audioTime();
    const duration = 0.16 + random() * 0.34;
    const gain = ambience.sceneGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0.0002, now + 0.045);
    gain.setValueAtTime(0.0002, now + duration);
    gain.linearRampToValueAtTime(ambience.preset.level, now + duration + 0.35);
  }

  function scheduleAtmosphere() {
    clearAtmosphereTimer();
    if (!ambience || !isEnabled() || context?.state !== "running") return;
    const scheduledScene = ambience.sceneName;
    const [minimum, maximum] = ambience.preset.interval;
    atmosphereTimer = setTimer(() => {
      atmosphereTimer = null;
      if (!ambience || ambience.sceneName !== scheduledScene || !isEnabled()) return;
      if (random() < ambience.preset.cutoutChance) {
        performCutout();
      } else if (!activeTransient) {
        const cues = ambience.preset.cues;
        playAtmosphericCue(cues[Math.floor(random() * cues.length)]);
      }
      scheduleAtmosphere();
    }, Math.floor(minimum + random() * (maximum - minimum)));
  }

  function makeEnvelope(gain, now, peak, attack, release) {
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + release);
  }

  function playAtmosphericCue(type) {
    if (!isEnabled() || !context || context.state !== "running" || activeTransient) return;
    const now = audioTime();
    const nodes = [];
    const sources = [];
    const create = (factory) => {
      const node = factory();
      nodes.push(node);
      return node;
    };
    const duration = type === "whisper"
      ? 0.74
      : type === "metal"
        ? 0.82
        : type === "heartbeat"
          ? 0.72
          : type === "electrical"
            ? 0.48
            : 0.34;

    if (type === "whisper" || type === "static") {
      const source = create(() => context.createBufferSource());
      source.buffer = makeNoiseBuffer(context, duration, random, type === "static");
      const filter = create(() => context.createBiquadFilter());
      filter.type = "bandpass";
      filter.Q.setValueAtTime(type === "whisper" ? 2.6 : 0.8, now);
      filter.frequency.setValueAtTime(type === "whisper" ? 680 : 1450, now);
      if (type === "whisper") {
        filter.frequency.linearRampToValueAtTime(1750, now + 0.26);
        filter.frequency.linearRampToValueAtTime(620, now + duration);
      }
      const gain = create(() => context.createGain());
      makeEnvelope(gain, now, type === "whisper" ? 0.026 : 0.045, 0.045, duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(outputGain);
      sources.push(source);
      source.start(now);
      source.stop(now + duration);
    } else if (type === "metal") {
      const oscillator = create(() => context.createOscillator());
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(286 + random() * 120, now);
      oscillator.frequency.exponentialRampToValueAtTime(118 + random() * 40, now + 0.46);
      const filter = create(() => context.createBiquadFilter());
      filter.type = "bandpass";
      filter.Q.setValueAtTime(5.5, now);
      filter.frequency.setValueAtTime(780, now);
      const gain = create(() => context.createGain());
      makeEnvelope(gain, now, 0.04, 0.006, duration);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(outputGain);
      sources.push(oscillator);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } else if (type === "heartbeat") {
      const oscillator = create(() => context.createOscillator());
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(52, now);
      const gain = create(() => context.createGain());
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.052, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      gain.gain.setValueAtTime(0.001, now + 0.22);
      gain.gain.linearRampToValueAtTime(0.038, now + 0.26);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      oscillator.connect(gain);
      gain.connect(outputGain);
      sources.push(oscillator);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } else if (type === "electrical") {
      const oscillator = create(() => context.createOscillator());
      oscillator.type = "sawtooth";
      oscillator.frequency.setValueAtTime(76, now);
      oscillator.frequency.exponentialRampToValueAtTime(540, now + 0.11);
      oscillator.frequency.exponentialRampToValueAtTime(92, now + duration);
      const filter = create(() => context.createBiquadFilter());
      filter.type = "bandpass";
      filter.Q.setValueAtTime(2.4, now);
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.linearRampToValueAtTime(2100, now + 0.1);
      filter.frequency.exponentialRampToValueAtTime(380, now + duration);
      const gain = create(() => context.createGain());
      makeEnvelope(gain, now, 0.038, 0.008, duration);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(outputGain);
      sources.push(oscillator);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } else {
      const oscillator = create(() => context.createOscillator());
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(820 + random() * 260, now);
      oscillator.frequency.exponentialRampToValueAtTime(540, now + duration);
      const gain = create(() => context.createGain());
      makeEnvelope(gain, now, 0.025, 0.008, duration);
      oscillator.connect(gain);
      gain.connect(outputGain);
      sources.push(oscillator);
      oscillator.start(now);
      oscillator.stop(now + duration);
    }
    registerTransient(nodes, sources, duration);
  }

  function playCctvStatic() {
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return;
    stopTransient();
    const now = audioTime();
    const duration = 0.2;
    const nodes = [];
    const source = context.createBufferSource();
    source.buffer = makeNoiseBuffer(context, duration, random);
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1700, now);
    filter.Q.setValueAtTime(0.8, now);
    const gain = context.createGain();
    makeEnvelope(gain, now, 0.055, 0.004, duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(outputGain);
    nodes.push(source, filter, gain);
    source.start(now);
    source.stop(now + duration);
    registerTransient(nodes, [source], duration);
  }

  function playInteractionCue(kind) {
    const cue = INTERACTION_CUES[kind];
    if (!cue || !isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return false;
    const now = audioTime();
    if (lastInteractionCue === kind && now - lastInteractionAt < 0.07) return false;
    lastInteractionAt = now;
    stopTransient();
    const nodes = [];
    const sources = [];
    cue.notes.forEach((frequency, index) => {
      const at = now + index * cue.interval;
      const oscillator = context.createOscillator();
      oscillator.type = cue.type;
      oscillator.frequency.setValueAtTime(frequency, at);
      if (kind === "error" && index === 0) {
        oscillator.frequency.exponentialRampToValueAtTime(110, at + cue.duration * 0.55);
      }
      const gain = context.createGain();
      makeEnvelope(gain, at, cue.peak * (index === 0 ? 1 : 0.72), 0.008, cue.duration);
      oscillator.connect(gain);
      gain.connect(outputGain);
      oscillator.start(at);
      oscillator.stop(at + cue.duration);
      nodes.push(oscillator, gain);
      sources.push(oscillator);
    });
    if (kind === "error") {
      const noise = context.createBufferSource();
      noise.buffer = makeNoiseBuffer(context, 0.12, random, true);
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1760, now);
      filter.Q.setValueAtTime(0.8, now);
      const gain = context.createGain();
      makeEnvelope(gain, now + 0.025, 0.018, 0.004, 0.13);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(outputGain);
      noise.start(now + 0.025);
      noise.stop(now + 0.16);
      nodes.push(noise, filter, gain);
      sources.push(noise);
    }
    registerTransient(nodes, sources, cue.interval * (cue.notes.length - 1) + cue.duration);
    lastInteractionCue = kind;
    return true;
  }

  function playTerminalTypingTick() {
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return false;
    const now = audioTime();
    if (now - lastTypingAt < 0.04) return false;
    lastTypingAt = now;
    stopTransient();
    const oscillator = context.createOscillator();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(540 + random() * 260, now);
    const filter = context.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(380, now);
    const gain = context.createGain();
    makeEnvelope(gain, now, 0.008, 0.001, 0.028);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(outputGain);
    oscillator.start(now);
    oscillator.stop(now + 0.032);
    registerTransient([oscillator, filter, gain], [oscillator], 0.032);
    lastInteractionCue = "typing";
    return true;
  }

  function playCameraStageCue(cameraId, stage) {
    const profile = CAMERA_SOUND_PROFILES[cameraId];
    const normalizedStage = clamp(Math.floor(Number(stage) || 1), 1, 3);
    if (!profile) return false;
    if (normalizedStage === 3) {
      const played = playJumpscare({ cameraId, impactDelay: 0.62 });
      if (played) lastCameraCue = `CAM_${cameraId}_STAGE_3`;
      return played;
    }
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return false;

    stopTransient();
    const now = audioTime();
    const duration = normalizedStage === 1 ? 0.38 : 0.78;
    const nodes = [];
    const sources = [];
    const create = (factory) => {
      const node = factory();
      nodes.push(node);
      return node;
    };

    const drone = create(() => context.createOscillator());
    drone.type = normalizedStage === 1 ? "sine" : "triangle";
    drone.frequency.setValueAtTime(profile.low, now);
    drone.frequency.exponentialRampToValueAtTime(profile.low * (normalizedStage === 1 ? 0.82 : 1.34), now + duration * 0.72);
    const droneGain = create(() => context.createGain());
    makeEnvelope(droneGain, now, normalizedStage === 1 ? 0.042 : 0.075, 0.035, duration);
    drone.connect(droneGain);
    droneGain.connect(outputGain);
    sources.push(drone);
    drone.start(now);
    drone.stop(now + duration + 0.02);

    const tone = create(() => context.createOscillator());
    tone.type = cameraId === "02" ? "square" : "sine";
    tone.frequency.setValueAtTime(profile.tone, now + 0.025);
    tone.frequency.exponentialRampToValueAtTime(profile.tone * (normalizedStage === 1 ? 0.72 : 0.58), now + duration * 0.8);
    const filter = create(() => context.createBiquadFilter());
    filter.type = "bandpass";
    filter.Q.setValueAtTime(cameraId === "03" ? 4.4 : 2.2, now);
    filter.frequency.setValueAtTime(profile.formant, now);
    filter.frequency.linearRampToValueAtTime(profile.formant * 0.68, now + duration);
    const toneGain = create(() => context.createGain());
    makeEnvelope(toneGain, now, normalizedStage === 1 ? 0.018 : 0.032, 0.06, duration * 0.92);
    tone.connect(filter);
    filter.connect(toneGain);
    toneGain.connect(outputGain);
    sources.push(tone);
    tone.start(now);
    tone.stop(now + duration + 0.02);

    const noiseDuration = normalizedStage === 1 ? 0.12 : 0.3;
    const noise = create(() => context.createBufferSource());
    noise.buffer = makeNoiseBuffer(context, noiseDuration, random, true);
    const noiseFilter = create(() => context.createBiquadFilter());
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(profile.burst, now);
    noiseFilter.Q.setValueAtTime(cameraId === "03" ? 1.8 : 0.9, now);
    const noiseGain = create(() => context.createGain());
    makeEnvelope(noiseGain, now, normalizedStage === 1 ? 0.026 : 0.044, 0.008, noiseDuration);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(outputGain);
    sources.push(noise);
    noise.start(now);
    noise.stop(now + noiseDuration + 0.02);

    if (cameraId === "01") {
      const steps = normalizedStage === 1 ? [0.12, 0.43] : [0.08, 0.34, 0.62];
      steps.forEach((offset, index) => {
        const footstep = create(() => context.createOscillator());
        footstep.type = "sine";
        footstep.frequency.setValueAtTime(index % 2 === 0 ? 54 : 42, now + offset);
        footstep.frequency.exponentialRampToValueAtTime(31, now + offset + 0.095);
        const stepGain = create(() => context.createGain());
        makeEnvelope(stepGain, now + offset, normalizedStage === 1 ? 0.035 : 0.05, 0.003, 0.11);
        footstep.connect(stepGain);
        stepGain.connect(outputGain);
        sources.push(footstep);
        footstep.start(now + offset);
        footstep.stop(now + offset + 0.12);
      });
    } else if (cameraId === "02") {
      const metal = create(() => context.createOscillator());
      metal.type = "sine";
      metal.frequency.setValueAtTime(740, now + 0.11);
      metal.frequency.exponentialRampToValueAtTime(214, now + 0.58);
      const metalFilter = create(() => context.createBiquadFilter());
      metalFilter.type = "bandpass";
      metalFilter.Q.setValueAtTime(7.5, now);
      metalFilter.frequency.setValueAtTime(920, now + 0.11);
      const metalGain = create(() => context.createGain());
      makeEnvelope(metalGain, now + 0.11, normalizedStage === 1 ? 0.023 : 0.044, 0.003, 0.48);
      metal.connect(metalFilter);
      metalFilter.connect(metalGain);
      metalGain.connect(outputGain);
      sources.push(metal);
      metal.start(now + 0.11);
      metal.stop(now + 0.62);
    } else {
      const whisper = create(() => context.createBufferSource());
      const whisperDuration = normalizedStage === 1 ? 0.32 : 0.58;
      whisper.buffer = makeNoiseBuffer(context, whisperDuration, random);
      const whisperFilter = create(() => context.createBiquadFilter());
      whisperFilter.type = "bandpass";
      whisperFilter.Q.setValueAtTime(5.2, now);
      whisperFilter.frequency.setValueAtTime(920, now);
      whisperFilter.frequency.linearRampToValueAtTime(1660, now + whisperDuration * 0.35);
      whisperFilter.frequency.exponentialRampToValueAtTime(540, now + whisperDuration);
      const whisperGain = create(() => context.createGain());
      makeEnvelope(whisperGain, now, normalizedStage === 1 ? 0.012 : 0.021, 0.05, whisperDuration);
      whisper.connect(whisperFilter);
      whisperFilter.connect(whisperGain);
      whisperGain.connect(outputGain);
      sources.push(whisper);
      whisper.start(now);
      whisper.stop(now + whisperDuration);
    }

    registerTransient(nodes, sources, cameraId === "02" ? Math.max(duration, 0.62) : duration);
    lastCameraCue = `CAM_${cameraId}_STAGE_${normalizedStage}`;
    return true;
  }

  function playRelayConfirm() {
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return;
    stopTransient();
    const now = audioTime();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(140, now);
    oscillator.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    makeEnvelope(gain, now, 0.075, 0.004, 0.12);
    oscillator.connect(gain);
    gain.connect(outputGain);
    oscillator.start(now);
    oscillator.stop(now + 0.13);
    registerTransient([oscillator, gain], [oscillator], 0.13);
  }

  function playTraceHeartbeat() {
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return false;
    stopTransient();
    const now = audioTime();
    const duration = 1.38;
    const nodes = [];
    const sources = [];
    const create = (factory) => {
      const node = factory();
      nodes.push(node);
      return node;
    };

    const pulse = create(() => context.createOscillator());
    pulse.type = "sine";
    pulse.frequency.setValueAtTime(48, now);
    pulse.frequency.linearRampToValueAtTime(64, now + duration);
    const pulseGain = create(() => context.createGain());
    pulseGain.gain.setValueAtTime(0.001, now);
    const beats = [
      [0.0, 0.042, 0.16],
      [0.24, 0.032, 0.38],
      [0.54, 0.052, 0.69],
      [0.74, 0.038, 0.88],
      [0.98, 0.062, 1.16],
      [1.18, 0.044, 1.36],
    ];
    beats.forEach(([start, peak, end]) => {
      pulseGain.gain.setValueAtTime(0.001, now + start);
      pulseGain.gain.linearRampToValueAtTime(peak, now + start + 0.03);
      pulseGain.gain.exponentialRampToValueAtTime(0.001, now + end);
    });
    pulse.connect(pulseGain);
    pulseGain.connect(outputGain);
    sources.push(pulse);
    pulse.start(now);
    pulse.stop(now + duration + 0.02);

    const riser = create(() => context.createOscillator());
    riser.type = "triangle";
    riser.frequency.setValueAtTime(92, now);
    riser.frequency.exponentialRampToValueAtTime(248, now + duration);
    const riserFilter = create(() => context.createBiquadFilter());
    riserFilter.type = "bandpass";
    riserFilter.Q.setValueAtTime(3.2, now);
    riserFilter.frequency.setValueAtTime(180, now);
    riserFilter.frequency.exponentialRampToValueAtTime(760, now + duration);
    const riserGain = create(() => context.createGain());
    makeEnvelope(riserGain, now, 0.028, duration * 0.78, duration);
    riser.connect(riserFilter);
    riserFilter.connect(riserGain);
    riserGain.connect(outputGain);
    sources.push(riser);
    riser.start(now);
    riser.stop(now + duration + 0.02);

    registerTransient(nodes, sources, duration);
    lastInteractionCue = "trace";
    return true;
  }

  function playIntroBuildup(durationSeconds = 1.28) {
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return;
    stopTransient();
    const now = audioTime();
    const duration = clamp(durationSeconds, 0.25, 2.5);
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(48, now);
    oscillator.frequency.linearRampToValueAtTime(64, now + duration);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);
    makeEnvelope(gain, now, 0.11, duration * 0.72, duration);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(outputGain);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);

    const whisperDuration = Math.min(0.86, duration * 0.72);
    const whisper = context.createBufferSource();
    whisper.buffer = makeNoiseBuffer(context, whisperDuration, random);
    const whisperFilter = context.createBiquadFilter();
    whisperFilter.type = "bandpass";
    whisperFilter.Q.setValueAtTime(3.8, now);
    whisperFilter.frequency.setValueAtTime(760, now);
    whisperFilter.frequency.linearRampToValueAtTime(1480, now + whisperDuration * 0.38);
    whisperFilter.frequency.exponentialRampToValueAtTime(520, now + whisperDuration);
    const whisperGain = context.createGain();
    makeEnvelope(whisperGain, now + 0.12, 0.012, 0.04, whisperDuration);
    whisper.connect(whisperFilter);
    whisperFilter.connect(whisperGain);
    whisperGain.connect(outputGain);
    whisper.start(now + 0.12);
    whisper.stop(now + whisperDuration + 0.12);
    registerTransient([oscillator, filter, gain, whisper, whisperFilter, whisperGain], [oscillator, whisper], duration + 0.16);
  }

  function playImpact(volume = 0.28) {
    if (!isEnabled() || !context || context.state !== "running" || finaleSilenced || introSilenced) return;
    stopTransient();
    const now = audioTime();
    const duration = 0.58;
    const nodes = [];
    const sources = [];
    const sub = context.createOscillator();
    const subGain = context.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(104, now);
    sub.frequency.exponentialRampToValueAtTime(31, now + 0.42);
    makeEnvelope(subGain, now, clamp(volume, 0.05, 0.28) * 0.32, 0.003, 0.49);
    sub.connect(subGain);
    subGain.connect(outputGain);
    nodes.push(sub, subGain);
    sources.push(sub);
    sub.start(now);
    sub.stop(now + 0.51);

    const noise = context.createBufferSource();
    noise.buffer = makeNoiseBuffer(context, 0.2, random, true);
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1680, now);
    filter.Q.setValueAtTime(0.9, now);
    const impactGain = context.createGain();
    makeEnvelope(impactGain, now, clamp(volume, 0.05, 0.28) * 0.46, 0.002, 0.18);
    const delay = context.createDelay(0.3);
    delay.delayTime.setValueAtTime(0.085, now);
    const echoGain = context.createGain();
    echoGain.gain.setValueAtTime(0.085, now);
    echoGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    noise.connect(filter);
    filter.connect(impactGain);
    impactGain.connect(outputGain);
    impactGain.connect(delay);
    delay.connect(echoGain);
    echoGain.connect(outputGain);
    nodes.push(noise, filter, impactGain, delay, echoGain);
    sources.push(noise);
    noise.start(now);
    noise.stop(now + 0.2);
    registerTransient(nodes, sources, duration);
  }

  function playJumpscare({ impactDelay = 0, cameraId = null, kind = "ending" } = {}) {
    if (!isEnabled() || !context || context.state !== "running") return false;
    const now = audioTime();
    if (!cameraId && now - lastJumpscareTime < 1.25) return false;
    lastJumpscareTime = now;
    if (outputGain) automate(outputGain.gain, masterVolume, 0.01);
    const profile = CAMERA_SOUND_PROFILES[cameraId] ?? GENERIC_SCARE_PROFILES[kind] ?? GENERIC_SCARE_PROFILES.ending;
    lastJumpscareVariant = cameraId ? `camera-${cameraId}` : kind;
    const impactAt = now + clamp(Number(impactDelay) || 0, 0, 1.5);
    stopTransient();
    const nodes = [];
    const sources = [];
    const create = (factory) => {
      const node = factory();
      nodes.push(node);
      return node;
    };

    // Two swept, formant-filtered oscillators create an original voice-like scream.
    const scream = create(() => context.createOscillator());
    scream.type = "sawtooth";
    scream.frequency.setValueAtTime(profile.scream[0], now);
    scream.frequency.exponentialRampToValueAtTime(profile.scream[1], now + 0.1);
    scream.frequency.exponentialRampToValueAtTime(profile.scream[2], now + 0.66);
    const formant = create(() => context.createBiquadFilter());
    formant.type = "bandpass";
    formant.Q.setValueAtTime(3.2, now);
    formant.frequency.setValueAtTime(profile.scream[3], now);
    formant.frequency.exponentialRampToValueAtTime(profile.scream[3] * 1.92, now + 0.11);
    formant.frequency.exponentialRampToValueAtTime(profile.scream[3] * 0.88, now + 0.73);
    const screamGain = create(() => context.createGain());
    makeEnvelope(screamGain, now, 0.13, 0.045, 0.76);
    scream.connect(formant);
    formant.connect(screamGain);
    screamGain.connect(outputGain);
    sources.push(scream);
    scream.start(now);
    scream.stop(now + 0.78);

    const overtone = create(() => context.createOscillator());
    overtone.type = "triangle";
    overtone.frequency.setValueAtTime(profile.scream[0] * 1.72, now);
    overtone.frequency.exponentialRampToValueAtTime(profile.scream[1] * 1.62, now + 0.12);
    overtone.frequency.exponentialRampToValueAtTime(profile.scream[2] * 1.58, now + 0.48);
    const overtoneFilter = create(() => context.createBiquadFilter());
    overtoneFilter.type = "bandpass";
    overtoneFilter.Q.setValueAtTime(2.5, now);
    overtoneFilter.frequency.setValueAtTime(2120, now);
    overtoneFilter.frequency.linearRampToValueAtTime(2550, now + 0.16);
    const overtoneGain = create(() => context.createGain());
    makeEnvelope(overtoneGain, now, 0.034, 0.055, 0.52);
    overtone.connect(overtoneFilter);
    overtoneFilter.connect(overtoneGain);
    overtoneGain.connect(outputGain);
    sources.push(overtone);
    overtone.start(now);
    overtone.stop(now + 0.54);

    if (!cameraId && kind === "ending") {
      const sub = create(() => context.createOscillator());
      sub.type = "sine";
      sub.frequency.setValueAtTime(38, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.72);
      const subGain = create(() => context.createGain());
      makeEnvelope(subGain, now, 0.072, 0.006, 0.86);
      sub.connect(subGain);
      subGain.connect(outputGain);
      sources.push(sub);
      sub.start(now);
      sub.stop(now + 0.9);
    }

    // Short, stepped radio burst and low digital impact with a restrained echo.
    const burst = create(() => context.createBufferSource());
    burst.buffer = makeNoiseBuffer(context, 0.15, random, true);
    const burstFilter = create(() => context.createBiquadFilter());
    burstFilter.type = "bandpass";
    burstFilter.frequency.setValueAtTime(profile.burst, now);
    burstFilter.Q.setValueAtTime(0.85, now);
    const burstGain = create(() => context.createGain());
    const delay = create(() => context.createDelay(0.3));
    delay.delayTime.setValueAtTime(0.09, now);
    const echoGain = create(() => context.createGain());
    echoGain.gain.setValueAtTime(0.075, impactAt);
    echoGain.gain.exponentialRampToValueAtTime(0.001, impactAt + 0.38);
    burst.connect(burstFilter);
    burstFilter.connect(burstGain);
    burstGain.connect(outputGain);
    burstGain.connect(delay);
    delay.connect(echoGain);
    echoGain.connect(outputGain);
    sources.push(burst);
    makeEnvelope(burstGain, impactAt, 0.085, 0.002, 0.15);
    burst.start(impactAt);
    burst.stop(impactAt + 0.15);

    const impact = create(() => context.createOscillator());
    impact.type = "square";
    impact.frequency.setValueAtTime(profile.impact, impactAt);
    impact.frequency.exponentialRampToValueAtTime(28, impactAt + 0.2);
    const impactFilter = create(() => context.createBiquadFilter());
    impactFilter.type = "lowpass";
    impactFilter.frequency.setValueAtTime(profile.burst, now);
    const impactGain = create(() => context.createGain());
    makeEnvelope(impactGain, impactAt, 0.075, 0.002, 0.22);
    impact.connect(impactFilter);
    impactFilter.connect(impactGain);
    impactGain.connect(outputGain);
    sources.push(impact);
    impact.start(impactAt);
    impact.stop(impactAt + 0.24);

    registerTransient(nodes, sources, Math.max(0.82, impactAt - now + 0.58));
    if (cameraId) lastCameraCue = `CAM_${cameraId}_STAGE_3`;
    return true;
  }

  function playOpeningJumpscare() {
    return playJumpscare({ kind: "opening" });
  }

  function playFinalJumpscare(options = {}) {
    return playJumpscare({ ...options, kind: "ending" });
  }

  function silenceForOpeningScare() {
    introSilenced = true;
    stopTransient();
    stopSoundscape();
  }

  function resumeAfterOpeningScare() {
    introSilenced = false;
    if (!isEnabled() || !hasUserGesture) return Promise.resolve(false);
    return ensureRunning();
  }

  function silenceForFinalScare() {
    finaleSilenced = true;
    stopTransient();
    stopSoundscape();
  }

  function resumeAfterFinalScare() {
    finaleSilenced = false;
    if (!isEnabled() || !hasUserGesture) return Promise.resolve(false);
    return ensureRunning();
  }

  function startCurrentScene() {
    if (!isEnabled() || !context || context.state !== "running") return;
    automate(outputGain.gain, masterVolume, 0.18);
    if (finaleSilenced || introSilenced) return;
    if (!ambience) createSoundscape();
    else if (ambience.sceneName !== desiredScene) applyScene(desiredScene);
  }

  function ensureRunning() {
    if (!isEnabled()) return Promise.resolve(false);
    const activeContext = ensureContext();
    if (!activeContext) return Promise.resolve(false);
    const start = () => {
      if (activeContext !== context || !isEnabled()) return false;
      if (activeContext.state !== "running") return false;
      hasUserGesture = true;
      startCurrentScene();
      return true;
    };
    if (activeContext.state === "running") return Promise.resolve(start());
    try {
      return Promise.resolve(activeContext.resume()).then(start).catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  function setEnabled(enabled) {
    if (!enabled) {
      stopTransient();
      stopSoundscape();
      if (context?.state === "running" && outputGain) automate(outputGain.gain, 0, 0.025);
      return Promise.resolve(false);
    }
    hasUserGesture = true;
    return ensureRunning();
  }

  function setVolume(value) {
    const volume = Number(value);
    masterVolume = clamp(Number.isFinite(volume) ? volume : masterVolume, 0, 1);
    if (context?.state === "running" && outputGain) {
      automate(outputGain.gain, isEnabled() && !finaleSilenced && !introSilenced ? masterVolume : 0, 0.08);
    }
    return masterVolume;
  }

  function unlock() {
    if (!isEnabled()) return Promise.resolve(false);
    hasUserGesture = true;
    return ensureRunning();
  }

  function setScene(sceneName) {
    desiredScene = SCENES[sceneName] ? sceneName : "opening";
    if (!isEnabled() || !hasUserGesture) return Promise.resolve(false);
    return ensureRunning();
  }

  function suspend() {
    stopTransient();
    stopSoundscape();
    if (context?.state === "running") {
      try {
        context.suspend().catch(() => {});
      } catch {
        // Browsers may suspend the audio context while backgrounding a tab.
      }
    }
  }

  function resume() {
    if (!isEnabled() || !hasUserGesture) return Promise.resolve(false);
    return ensureRunning();
  }

  function dispose() {
    stopTransient();
    stopSoundscape();
    const oldContext = context;
    context = null;
    outputGain = null;
    compressor = null;
    if (oldContext && oldContext.state !== "closed") {
      try {
        oldContext.close().catch(() => {});
      } catch {
        // Closing audio is best-effort during page teardown.
      }
    }
  }

  return {
    setEnabled,
    setVolume,
    setScene,
    unlock,
    resume,
    suspend,
    dispose,
    playCctvStatic,
    playCameraStageCue,
    playInteractionCue,
    playTerminalTypingTick,
    playTraceHeartbeat,
    playRelayConfirm,
    playIntroBuildup,
    playImpact,
    playJumpscare,
    playOpeningJumpscare,
    playFinalJumpscare,
    silenceForOpeningScare,
    resumeAfterOpeningScare,
    silenceForFinalScare,
    resumeAfterFinalScare,
    getState: () => ({
      enabled: Boolean(isEnabled()),
      volume: masterVolume,
      contextState: context?.state ?? "uninitialized",
      scene: currentScene,
      desiredScene,
      activeTransient: Boolean(activeTransient),
      ambienceRunning: Boolean(ambience),
      lastCameraCue,
      lastInteractionCue,
      lastJumpscareVariant,
    }),
  };
}

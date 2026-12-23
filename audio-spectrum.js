const SPECTRUM_BAR_COUNT = 32;
const MIN_ANALYSIS_HZ = 70;
const MAX_ANALYSIS_HZ = 9_000;

export function summarizeSpectrum(frequencyData, sampleRate, fftSize) {
  const data = frequencyData instanceof Float32Array
    ? frequencyData
    : Float32Array.from(frequencyData ?? []);
  const rate = Number(sampleRate);
  const size = Number(fftSize);
  if (!data.length || !Number.isFinite(rate) || rate <= 0 || !Number.isFinite(size) || size <= 0) {
    return { peakHz: 0, peakDb: -Infinity, bars: Array(SPECTRUM_BAR_COUNT).fill(0) };
  }

  const binWidth = rate / size;
  const maxHz = Math.min(MAX_ANALYSIS_HZ, rate / 2);
  let peakBin = -1;
  let peakDb = -Infinity;
  for (let index = 1; index < data.length; index += 1) {
    const frequency = index * binWidth;
    const db = data[index];
    if (frequency < MIN_ANALYSIS_HZ || frequency > maxHz || !Number.isFinite(db)) continue;
    if (db > peakDb) {
      peakDb = db;
      peakBin = index;
    }
  }

  const bars = Array.from({ length: SPECTRUM_BAR_COUNT }, (_, index) => {
    const startHz = MIN_ANALYSIS_HZ * ((maxHz / MIN_ANALYSIS_HZ) ** (index / SPECTRUM_BAR_COUNT));
    const endHz = MIN_ANALYSIS_HZ * ((maxHz / MIN_ANALYSIS_HZ) ** ((index + 1) / SPECTRUM_BAR_COUNT));
    const startBin = Math.max(1, Math.floor(startHz / binWidth));
    const endBin = Math.min(data.length, Math.max(startBin + 1, Math.ceil(endHz / binWidth)));
    let highest = -Infinity;
    for (let bin = startBin; bin < endBin; bin += 1) {
      if (Number.isFinite(data[bin])) highest = Math.max(highest, data[bin]);
    }
    return Number.isFinite(highest) ? Math.max(0, Math.min(1, (highest + 100) / 100)) : 0;
  });

  return {
    peakHz: peakBin > 0 ? Math.round(peakBin * binWidth) : 0,
    peakDb,
    bars,
  };
}

function getAudioContextConstructor() {
  return globalThis.AudioContext ?? globalThis.webkitAudioContext ?? null;
}

export function createAudioSpectrumAnalyzer({
  createAudioContext = () => {
    const AudioContextConstructor = getAudioContextConstructor();
    return AudioContextConstructor ? new AudioContextConstructor() : null;
  },
  requestFrame = (callback) => globalThis.requestAnimationFrame(callback),
  cancelFrame = (id) => globalThis.cancelAnimationFrame(id),
} = {}) {
  let context = null;
  let activeChain = null;
  let frameId = 0;
  let generation = 0;
  const chainsByElement = new WeakMap();

  function stop() {
    generation += 1;
    if (frameId) cancelFrame(frameId);
    frameId = 0;
    activeChain = null;
  }

  async function start(mediaElement, onUpdate) {
    stop();
    if (!mediaElement || typeof onUpdate !== "function") {
      throw new TypeError("An audio element and spectrum callback are required.");
    }
    if (!context) context = createAudioContext();
    if (!context) throw new Error("Web Audio analysis is unavailable.");
    if (context.state === "suspended") await context.resume();

    let chain = chainsByElement.get(mediaElement);
    if (!chain) {
      let source = null;
      try {
        source = context.createMediaElementSource(mediaElement);
        const analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.76;
        source.connect(analyser);
        analyser.connect(context.destination);
        chain = { analyser, data: new Float32Array(analyser.frequencyBinCount) };
        chainsByElement.set(mediaElement, chain);
      } catch (error) {
        if (source) {
          try {
            source.connect(context.destination);
          } catch {
            // Preserve the original media element's normal playback if possible.
          }
        }
        throw error;
      }
    }

    activeChain = chain;
    const token = generation;
    const update = () => {
      if (token !== generation || activeChain !== chain) return;
      chain.analyser.getFloatFrequencyData(chain.data);
      onUpdate(summarizeSpectrum(chain.data, context.sampleRate, chain.analyser.fftSize));
      frameId = requestFrame(update);
    };
    update();
    return { sampleRate: context.sampleRate, fftSize: chain.analyser.fftSize };
  }

  async function resumePlaybackContext() {
    if (context?.state === "suspended") await context.resume();
  }

  async function dispose() {
    stop();
    if (context && context.state !== "closed") await context.close();
    context = null;
  }

  return { start, stop, resumePlaybackContext, dispose };
}

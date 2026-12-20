// Procedural audio: engine growl, wind rush, ring chime, parcel thump and stall horn.
// Everything is synthesized with WebAudio; the game ships no sound files.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let muted = false;

  function ensureStarted() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 58;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseLength = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start();
    return true;
  }

  function updateFlightSound(throttle, speed, stalled) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 96 + speed * 0.22, t, 0.08);
    engineGain.gain.setTargetAtTime(0.018 + throttle * 0.055, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.09, speed * 0.00075), t, 0.15);
    if (stalled) blip(880, 0.07, 0.035, 'square');
  }

  function blip(frequency, seconds, volume, type = 'sine', when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  return {
    ensureStarted,
    updateFlightSound,
    toggleMute() {
      muted = !muted;
      if (ctx && muted) {
        engineGain.gain.value = 0;
        windGain.gain.value = 0;
      }
      return muted;
    },
    ringChime() { blip(1046, 0.22, 0.07); blip(1568, 0.3, 0.055, 'sine', 0.09); },
    objectiveDone() { blip(784, 0.18, 0.06); blip(1046, 0.26, 0.06, 'sine', 0.12); },
    parcelDrop() { blip(320, 0.16, 0.05, 'triangle'); },
    parcelLand(good) { good ? blip(659, 0.3, 0.07) : blip(196, 0.35, 0.06, 'triangle'); },
    touchdown(quality) {
      blip(quality === 'greaser' ? 523 : 262, 0.2, 0.06, 'triangle');
      if (quality === 'greaser') blip(784, 0.32, 0.05, 'sine', 0.12);
    },
    crash() { blip(90, 0.7, 0.12, 'sawtooth'); blip(55, 0.9, 0.1, 'square', 0.05); },
    warning() { blip(1175, 0.1, 0.04, 'square'); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.34, 0.06, 'triangle', i * 0.13)); },
  };
}

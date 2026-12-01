// WebAudio synth sounds only — no audio files. The context is created lazily
// on the first user gesture (browsers block audio before one); every call is
// safe to make before that, and muting silences everything at once.

// A short tone: oscillator + gain envelope. `type` is the wave shape.
function tone(ctx, { freq, freqEnd, duration, type, volume, delay = 0 }) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), start + duration);
  }
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

// Filtered noise burst (dash whoosh, hit thud).
function noise(ctx, { duration, volume, filterFreq, delay = 0 }) {
  const start = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
}

export function createAudio() {
  return { ctx: null, muted: false };
}

// Create/resume the context. Call from a user gesture (keypress / click).
export function ensureAudio(audio) {
  if (!audio.ctx) {
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return;
      audio.ctx = new Ctor();
    } catch {
      return;
    }
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
}

// Every sound below is a no-op until ensureAudio has made a context.
function ready(audio) {
  return !audio.muted && audio.ctx && audio.ctx.state === 'running';
}

export function playPickup(audio) {
  if (!ready(audio)) return;
  tone(audio.ctx, { freq: 660, freqEnd: 990, duration: 0.12, type: 'sine', volume: 0.16 });
}

export function playDelivery(audio, parcels) {
  if (!ready(audio)) return;
  // A rising chime, one extra note per parcel delivered.
  const notes = [523, 659, 784, 1047, 1319];
  const count = Math.min(parcels, notes.length);
  for (let i = 0; i < count; i++) {
    tone(audio.ctx, { freq: notes[i], duration: 0.22, type: 'triangle', volume: 0.16, delay: i * 0.07 });
  }
}

export function playDash(audio) {
  if (!ready(audio)) return;
  noise(audio.ctx, { duration: 0.18, volume: 0.14, filterFreq: 2400 });
}

export function playNearMiss(audio) {
  if (!ready(audio)) return;
  tone(audio.ctx, { freq: 1320, freqEnd: 1760, duration: 0.07, type: 'square', volume: 0.05 });
}

export function playHit(audio) {
  if (!ready(audio)) return;
  noise(audio.ctx, { duration: 0.3, volume: 0.3, filterFreq: 420 });
  tone(audio.ctx, { freq: 160, freqEnd: 55, duration: 0.32, type: 'sawtooth', volume: 0.2 });
}

export function playWaveClear(audio) {
  if (!ready(audio)) return;
  const notes = [392, 523, 659, 784];
  notes.forEach((freq, i) => {
    tone(audio.ctx, { freq, duration: 0.3, type: 'triangle', volume: 0.16, delay: i * 0.09 });
  });
}

export function playGameOver(audio) {
  if (!ready(audio)) return;
  const notes = [392, 330, 262, 196];
  notes.forEach((freq, i) => {
    tone(audio.ctx, { freq, duration: 0.34, type: 'sine', volume: 0.15, delay: i * 0.14 });
  });
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}

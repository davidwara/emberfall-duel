// EMBERFALL — synthesised sound. No audio files: every effect and the
// courtly background loop are built from oscillators at runtime, so the
// game ships as plain text and plays offline. Sound starts on the first
// user gesture (browser policy) and M mutes it.

let ctx = null;
let master = null;
let musicTimer = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

// One shaped tone. type: oscillator waveform; slide: end frequency ratio.
function tone(freq, dur, { type = 'sine', gain = 0.18, slide = 1, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Short filtered noise burst for impacts and card flicks.
function noise(dur, { gain = 0.12, freq = 1200, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

const COURT_PITCH = { ember: 392, tide: 330, thorn: 262, storm: 523, relic: 440 };

export const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); },
  draw() { noise(0.09, { gain: 0.05, freq: 2400 }); },
  play(court) {
    const base = COURT_PITCH[court] || 392;
    tone(base, 0.16, { type: 'triangle', gain: 0.16, slide: 1.5 });
    noise(0.08, { gain: 0.06, freq: 1800 });
  },
  hit(big = false) {
    noise(big ? 0.28 : 0.16, { gain: big ? 0.22 : 0.13, freq: big ? 500 : 800 });
    tone(big ? 90 : 130, big ? 0.3 : 0.18, { type: 'sine', gain: 0.22, slide: 0.55 });
  },
  guard() { tone(220, 0.2, { type: 'square', gain: 0.05 }); tone(330, 0.24, { type: 'triangle', gain: 0.1, delay: 0.03 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, { type: 'sine', gain: 0.1, delay: i * 0.07 })); },
  burn() { noise(0.3, { gain: 0.1, freq: 700 }); tone(196, 0.3, { type: 'sawtooth', gain: 0.04, slide: 0.7 }); },
  resonance() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.13, delay: i * 0.06 })); },
  denied() { tone(160, 0.14, { type: 'square', gain: 0.07, slide: 0.8 }); },
  turn() { tone(440, 0.12, { type: 'triangle', gain: 0.09 }); tone(587, 0.16, { type: 'triangle', gain: 0.09, delay: 0.09 }); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.14, delay: i * 0.13 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, { type: 'sine', gain: 0.14, delay: i * 0.18 })); },
};

// A slow plucked court melody in D minor pentatonic over a soft drone.
// Deliberately sparse: it sits under the duel, never over it.
const MELODY = [293.7, 0, 349.2, 440, 0, 392, 349.2, 0, 293.7, 0, 261.6, 293.7, 0, 220, 0, 0];
let step = 0;

export function startMusic() {
  if (!ensure() || musicTimer) return;
  const tick = () => {
    if (!muted) {
      const note = MELODY[step % MELODY.length];
      if (note) tone(note, 0.9, { type: 'triangle', gain: 0.055 });
      if (step % 16 === 0) tone(73.4, 3.6, { type: 'sine', gain: 0.07 });
      if (step % 16 === 8) tone(110, 3.6, { type: 'sine', gain: 0.045 });
    }
    step++;
  };
  tick();
  musicTimer = setInterval(tick, 460);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}

// Short effects made with the Web Audio API, so there are no audio files to load.
let context = null;
let enabled = read() !== 'off';

function read() { try { return localStorage.getItem('krikbuzz_sound'); } catch { return null; } }
export const soundOn = () => enabled;
export function setSound(on) {
  enabled = on;
  try { localStorage.setItem('krikbuzz_sound', on ? 'on' : 'off'); } catch { /* Lasts until reload. */ }
}

// Browsers only allow audio after a tap or key press.
export function unlockSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  context = context || new Audio();
  if (context.state === 'suspended') context.resume();
}

function tone(from, to, start, length, type = 'triangle', volume = 0.18) {
  const osc = context.createOscillator(), gain = context.createGain(), at = context.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(context.destination);
  osc.start(at);
  osc.stop(at + length);
}

// A burst of filtered noise that swells and fades, like a crowd.
function crowd(length, frequency) {
  const buffer = context.createBuffer(1, context.sampleRate * length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / data.length);
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  gain.gain.value = 0.25;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
}

export function playSound(kind) {
  if (!enabled || !context || context.state !== 'running') return;
  if (kind === 'four') { tone(523, 540, 0, 0.14); tone(784, 800, 0.12, 0.25); crowd(0.8, 1200); }
  if (kind === 'six') { [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.02, i * 0.09, 0.3, 'square', 0.1)); crowd(1.3, 1400); }
  if (kind === 'wicket') { tone(330, 80, 0, 0.6, 'sawtooth', 0.2); tone(110, 50, 0.1, 0.5, 'square', 0.12); crowd(1, 500); }
}

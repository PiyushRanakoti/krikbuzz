// Gentle chimes made with the Web Audio API, so there are no audio files to load.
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

// A soft, rounded note: it fades in and out so there is no click or buzz.
function note(frequency, start, length, volume = 0.07) {
  const osc = context.createOscillator(), gain = context.createGain(), at = context.currentTime + start;
  osc.type = 'sine';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(context.destination);
  osc.start(at);
  osc.stop(at + length);
}

export function playSound(kind) {
  if (!enabled || !context || context.state !== 'running') return;
  if (kind === 'four') { note(659, 0, 0.25); note(880, 0.1, 0.35); }
  if (kind === 'six') { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.4)); }
  if (kind === 'wicket') { note(494, 0, 0.3); note(370, 0.16, 0.45); }
}

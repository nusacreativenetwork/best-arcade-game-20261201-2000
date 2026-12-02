// All sound is synthesised with WebAudio — no audio files, no network.
// The context is created lazily on the first user gesture (browsers require it),
// and every effect is a short oscillator or noise burst so nothing can leak
// into a long-running tone.

let audioContext = null;
let muted = false;
let noiseBuffer = null;

export function unlockAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    audioContext = new Ctor();
    const length = Math.floor(audioContext.sampleRate * 0.25);
    noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  } catch {
    audioContext = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() {
  return muted;
}

function tone({ frequency, slideTo, duration, type = 'sine', volume = 0.12, delay = 0 }) {
  if (!audioContext || muted) return;
  try {
    const start = audioContext.currentTime + delay;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(audioContext.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

function noise({ duration = 0.25, volume = 0.2, delay = 0 }) {
  if (!audioContext || muted || !noiseBuffer) return;
  try {
    const start = audioContext.currentTime + delay;
    const source = audioContext.createBufferSource();
    const gain = audioContext.createGain();
    source.buffer = noiseBuffer;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(gain).connect(audioContext.destination);
    source.start(start);
    source.stop(start + duration + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export const sfx = {
  shoot() { tone({ frequency: 920, slideTo: 420, duration: 0.06, type: 'square', volume: 0.045 }); },
  dash() { noise({ duration: 0.16, volume: 0.1 }); tone({ frequency: 300, slideTo: 900, duration: 0.14, type: 'sawtooth', volume: 0.05 }); },
  kill() { noise({ duration: 0.18, volume: 0.16 }); tone({ frequency: 220, slideTo: 60, duration: 0.18, type: 'triangle', volume: 0.12 }); },
  ember() { tone({ frequency: 1318, duration: 0.07, volume: 0.07 }); tone({ frequency: 1760, duration: 0.09, volume: 0.06, delay: 0.05 }); },
  dangerGrab() { tone({ frequency: 1568, duration: 0.07, volume: 0.09 }); tone({ frequency: 2093, duration: 0.1, volume: 0.08, delay: 0.05 }); },
  hurt() { noise({ duration: 0.35, volume: 0.25 }); tone({ frequency: 160, slideTo: 40, duration: 0.4, type: 'sawtooth', volume: 0.16 }); },
  nova() { noise({ duration: 0.4, volume: 0.22 }); tone({ frequency: 120, slideTo: 880, duration: 0.35, type: 'sawtooth', volume: 0.1 }); },
  waveClear() { tone({ frequency: 523, duration: 0.1, volume: 0.09 }); tone({ frequency: 659, duration: 0.1, volume: 0.09, delay: 0.09 }); tone({ frequency: 784, duration: 0.16, volume: 0.1, delay: 0.18 }); },
  waveStart() { tone({ frequency: 392, duration: 0.12, type: 'square', volume: 0.07 }); tone({ frequency: 523, duration: 0.14, type: 'square', volume: 0.07, delay: 0.1 }); },
  gameOver() { tone({ frequency: 392, duration: 0.22, type: 'triangle', volume: 0.12 }); tone({ frequency: 311, duration: 0.22, type: 'triangle', volume: 0.12, delay: 0.2 }); tone({ frequency: 233, duration: 0.45, type: 'triangle', volume: 0.12, delay: 0.4 }); },
};

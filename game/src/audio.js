// Synthesised sound effects with plain WebAudio — no audio files, no
// network. Every effect is a short oscillator/noise burst through a gain
// envelope. The context is created lazily on the first user gesture so
// browsers never block it.
let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  audio();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function blip(freqFrom, freqTo, seconds, kind, loud) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = kind;
  osc.frequency.setValueAtTime(freqFrom, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

function noiseBurst(seconds, loud, lowpass) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  thud(strength = 0.5) {
    blip(140, 55, 0.12, 'sine', 0.12 + strength * 0.25);
    noiseBurst(0.08, 0.05 + strength * 0.12, 500);
  },
  snap() {
    noiseBurst(0.09, 0.22, 2400);
    blip(900, 300, 0.07, 'square', 0.08);
  },
  boom() {
    noiseBurst(0.55, 0.5, 900);
    blip(90, 28, 0.5, 'sine', 0.5);
  },
  shoot() {
    blip(520, 180, 0.14, 'triangle', 0.16);
  },
  place() {
    blip(320, 240, 0.06, 'triangle', 0.12);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => blip(f, f, 0.22, 'triangle', 0.18), i * 110);
    });
  },
  click() {
    blip(700, 500, 0.05, 'square', 0.06);
  },
};

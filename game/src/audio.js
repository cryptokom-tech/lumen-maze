// Lumen Maze — sound, synthesized live with WebAudio.
// One clear job: every beep and chime the game makes, with no audio files.
// All sounds are short oscillator notes, so the game ships no samples at all.

let ctx = null;
let muted = false;
let unlocked = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function audioCtx() {
  // No sound before the first user gesture: browsers block it, and creating
  // the context early only spams warnings.
  if (!unlocked) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, startAt, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t = ac.currentTime + startAt;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Unlock the audio context on the first user gesture (browsers require it).
export function unlockAudio() {
  unlocked = true;
  audioCtx();
}

export const sfx = {
  step() {
    tone(210, 0, 0.05, 'triangle', 0.05);
  },
  bump() {
    tone(110, 0, 0.08, 'square', 0.06, 70);
  },
  shard() {
    tone(880, 0, 0.09, 'sine', 0.09);
    tone(1320, 0.06, 0.12, 'sine', 0.07);
  },
  key() {
    tone(523, 0, 0.1, 'triangle', 0.1);
    tone(659, 0.08, 0.1, 'triangle', 0.1);
    tone(784, 0.16, 0.18, 'triangle', 0.1);
  },
  unlocked() {
    [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.1));
  },
  hurt() {
    tone(220, 0, 0.25, 'sawtooth', 0.09, 55);
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.11));
  },
  click() {
    tone(660, 0, 0.05, 'sine', 0.06);
  },
};

// Tiny WebAudio bleeps — no audio files, everything synthesized.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch (e) { /* audio is decoration; never break the game */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(330, 0.1, 'triangle', 0.04, 120),
  hit: () => { tone(180, 0.14, 'square', 0.06, -90); tone(90, 0.18, 'sine', 0.09, -30); },
  crit: () => { tone(880, 0.16, 'square', 0.06, 440); tone(140, 0.2, 'sawtooth', 0.05, -60); },
  miss: () => tone(520, 0.12, 'sine', 0.04, -260),
  heal: () => { tone(523, 0.14, 'sine', 0.05); setTimeout(() => tone(784, 0.18, 'sine', 0.05), 90); },
  ability: () => { tone(440, 0.2, 'triangle', 0.07, 330); },
  death: () => tone(220, 0.35, 'sawtooth', 0.05, -160),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.07), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.07), i * 170)),
  turn: () => tone(494, 0.08, 'triangle', 0.035),
};

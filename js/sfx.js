// 효과음 — 소리 파일 없이 WebAudio 로 만든다
let ac = null, on = true;
export const setSound = (v) => { on = !!v; };
export function unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }

function tone(f, d = 0.1, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  if (!on || !ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
export const sfx = {
  tap: () => tone(700, 0.05, 'triangle', 0.08),
  jump: () => tone(420, 0.16, 'sine', 0.1, 0, 380),
  slide: () => tone(260, 0.12, 'sawtooth', 0.04, 0, -120),
  eat: (n = 0) => tone(SCALE[n % SCALE.length], 0.07, 'triangle', 0.07),
  coin: () => { tone(1320, 0.06, 'square', 0.04); tone(1760, 0.1, 'square', 0.04, 0.05); },
  item: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.1, 'triangle', 0.1, i * 0.06)),
  hit: () => tone(160, 0.25, 'sawtooth', 0.12, 0, -90),
  ok: () => [659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, i * 0.07)),
  hmm: () => { tone(392, 0.14, 'sine', 0.09); tone(330, 0.2, 'sine', 0.09, 0.12); },
  fever: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.14, 'square', 0.06, i * 0.05)),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.11, i * 0.11)),
  pop: () => tone(900, 0.08, 'sine', 0.1, 0, 500),
  roll: () => { for (let i = 0; i < 10; i++) tone(300 + i * 60, 0.05, 'square', 0.04, i * 0.07); },
  rare: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.09)),
};

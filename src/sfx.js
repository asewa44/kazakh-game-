let ac, muted = false;
export const setMuted = m => (muted = m);
export const isMuted = () => muted;
function tone(f, d, type = 'sine', v = 0.15, f2) {
  ac ??= new (window.AudioContext || window.webkitAudioContext)();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function noise(d, v = 0.2, hp = 800) {
  ac ??= new (window.AudioContext || window.webkitAudioContext)();
  const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start();
}
const S = {
  whoosh: () => noise(0.3, 0.15, 1200), tap: () => tone(900, 0.05, 'triangle', 0.08), knock: () => { tone(1400, 0.06, 'square', 0.06); tone(700, 0.08, 'triangle', 0.1); },
  win: () => { tone(660, 0.12, 'triangle', 0.1); setTimeout(() => tone(990, 0.2, 'triangle', 0.1), 110); }, miss: () => tone(300, 0.25, 'sawtooth', 0.05, 150),
  beep: () => tone(600, 0.15, 'square', 0.06), go: () => tone(1000, 0.3, 'square', 0.07), bump: () => tone(120, 0.1, 'sine', 0.1),
  hoof: () => tone(180 + Math.random() * 60, 0.05, 'triangle', 0.05), twang: () => tone(220, 0.25, 'sawtooth', 0.08, 110), thud: () => noise(0.12, 0.25, 200), creak: () => tone(140, 0.4, 'sawtooth', 0.02, 180),
};
export function sfx(n) { if (muted) return; try { S[n]?.(); } catch {} }

// All sound is made in the browser: short effects, plus a small looping tune for each game.
let ac, on = true, mgain, noise;
export const isUnlocked = () => !!ac && ac.state === 'running';
export const unlock = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { } };
export const setSound = v => { on = v; };
const note = (f, t = 0, d = .14, type = 'triangle', g = .16, to) => {
  if (!ac || !on || ac.state !== 'running') return; const o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  v.gain.setValueAtTime(.0001, s); v.gain.exponentialRampToValueAtTime(g, s + .012); v.gain.exponentialRampToValueAtTime(.0001, s + d);
  o.connect(v); v.connect(ac.destination); o.start(s); o.stop(s + d + .03);
};
const noiseBuf = () => { if (!noise) { noise = ac.createBuffer(1, Math.floor(ac.sampleRate * .5), ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
const hiss = (at, d, g, type, f, to, out) => { const n = ac.createBufferSource(), q = ac.createBiquadFilter(), v = ac.createGain(); n.buffer = noiseBuf(); q.type = type; q.frequency.setValueAtTime(f, at); if (to) q.frequency.exponentialRampToValueAtTime(to, at + d); v.gain.setValueAtTime(g, at); v.gain.exponentialRampToValueAtTime(.0001, at + d); n.connect(q); q.connect(v); v.connect(out); n.start(at); n.stop(at + d + .02); };
const swish = (t, d, g, type, f, to) => { if (!ac || !on || ac.state !== 'running') return; hiss(ac.currentTime + t, d, g, type, f, to, ac.destination); };
export const sfx = {
  join() { note(392, 0, .1); note(587, .08, .16); }, tick() { note(880, 0, .05, 'square', .05); }, pop() { note(520, 0, .09, 'sine', .2, 780); },
  next() { note(294, 0, .1); note(370, .07, .1); note(440, .14, .18); }, reveal() { [262, 330, 392, 523].forEach((f, i) => note(f, i * .08, .2)); },
  good() { note(659, 0, .08); note(988, .06, .14); }, bad() { note(180, 0, .22, 'sawtooth', .1, 90); }, alarm() { [0, .2, .4, .6].forEach((t, i) => note(i % 2 ? 740 : 988, t, .16, 'square', .08)); },
  crunch() { [0, .09, .2].forEach(t => note(150, t, .07, 'sawtooth', .16, 60)); [.42, .56].forEach(t => note(311, t, .12, 'square', .07)); },
  win() { [392, 392, 523, 659, 523, 784].forEach((f, i) => note(f, i * .13, i === 5 ? .7 : .16, 'triangle', .2)); [262, 330, 392].forEach(f => note(f, .65, .8, 'sine', .1)); },
  jump() { note(300, 0, .13, 'sine', .11, 620); }, boing() { note(160, 0, .1, 'triangle', .2, 480); note(480, .1, .22, 'triangle', .12, 240); },
  star() { [784, 988, 1319].forEach((f, i) => note(f, i * .06, .14, 'triangle', .13)); }, crown() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, i === 3 ? .5 : .13, 'square', .06)); [523, 659, 784].forEach(f => note(f, .27, .55, 'triangle', .09)); },
  coins() { for (let i = 0; i < 6; i++) note(1100 + (i % 2) * 380, i * .055, .07, 'square', .035); }, wipe() { swish(0, .38, .16, 'bandpass', 500, 4200); },
  splat() { swish(0, .16, .4, 'lowpass', 1400, 180); note(140, 0, .16, 'sine', .25, 50); }, freeze() { note(1200, 0, .7, 'sine', .12, 180); [98, 104].forEach(f => note(f, .12, 1.1, 'sawtooth', .07)); },
};
export const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };

// ---- Music. Patterns are strings of eighth notes: a digit is a step of the scale, '-' is a rest.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], MIN = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
// bpm, root (MIDI), scale, chords (scale steps), beats per bar in eighths, bass, chord, hat and kick rhythms, tune, sound, swing
const SONGS = {
  lobby: { b: 116, k: 48, s: MAJ, p: [0, 5, 3, 4], n: 8, bass: 'x--xx-x-', ch: '--x---x-', hat: 'x-xxx-xx', kick: 'x---x---', tune: ['4-4-5-42', '--2-4---', '5-5-7-54', '--4-2---', '4-4-5-42', '--7-9---', '7-5-4-21', '--0-----'], w: 'triangle', sw: .16 },
  podium: { b: 128, k: 50, s: MAJ, p: [0, 3, 4, 0], n: 8, bass: 'x-x-x-xx', ch: 'x--x--x-', hat: 'xxxxxxxx', kick: 'x-x-x-x-', tune: ['4-4457--', '5-5-7-9-', '8-7-5-4-', '7-----4-', '4-4457--', '9-8-7-5-', '4-5-6-8-', '7---7-7-'], w: 'square', sw: 0 },
  oneup: { b: 108, k: 53, s: MAJ, p: [0, 1, 4, 0], n: 8, bass: 'x-x-x-x-', ch: '--x---xx', hat: 'x-x-x-x-', kick: 'x-----x-', tune: ['--2-4-2-', '3-1-----', '--4-6-4-', '4-2-----', '--2-4-7-', '5-3-----', '6-4-3-1-', '0---0---'], w: 'triangle', sw: .24 },
  point: { b: 122, k: 52, s: MIN, p: [0, 0, 5, 4], n: 8, bass: 'x-xx--x-', ch: '---x---x', hat: '-x-x-x-x', kick: 'x---x-x-', tune: ['0-2-4---', '4-3-2-0-', '5-4-2---', '4---4-4-', '7-4-2---', '4-3-2-0-', '5-7-5-4-', '4-------'], w: 'square', sw: .1 },
  stitched: { b: 132, k: 50, s: MIN, p: [0, 3, 4, 0], n: 6, bass: 'x-----', ch: '--x-x-', hat: '--x-x-', kick: 'x-----', tune: ['4-5-4-', '3---5-', '4-3-1-', '0-----', '7-6-5-', '3---5-', '4-6-8-', '7-----'], w: 'triangle', sw: 0 },
  smuggler: { b: 100, k: 45, s: MIN, p: [0, 0, 3, 4], n: 8, bass: 'x-x-xx-x', ch: '------x-', hat: '--x---x-', kick: 'x-------', tune: ['--------', '0-2-3---', '--------', '4-3-2---', '--------', '7---6---', '4-------', '--4-3-2-'], w: 'triangle', sw: .2 },
  dial: { b: 96, k: 55, s: MAJ, p: [0, 5, 1, 4], n: 8, bass: 'x-----x-', ch: 'x---x---', hat: '--x---x-', kick: 'x-------', tune: ['4---7---', '5---4-2-', '3---5---', '4-------', '7---9---', '8---7-5-', '5---3---', '1-------'], w: 'sine', sw: 0 },
  gravy: { b: 146, k: 48, s: MAJ, p: [0, 0, 3, 4], n: 8, bass: 'x-x-x-x-', ch: '-x-x-x-x', hat: 'x-xxx-xx', kick: 'x---x---', tune: ['0-2-4-2-', '4-4-4---', '5-3-0-3-', '4-6-8-6-', '7-4-2-4-', '7-7-7---', '5-7-5-3-', '4-3-2-1-'], w: 'square', sw: 0 },
};
let want = null, playing = null, speed = 1, musicOn = true, ducked = false, step = 0, at = 0, clock = null;
const LEVEL = .5, level = () => (ducked ? .13 : LEVEL), hz = m => 440 * Math.pow(2, (m - 69) / 12);
const voice = (f, t, d, type, g) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .015); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v); v.connect(mgain); o.start(t); o.stop(t + d + .03); };
const deg = (S, i) => S.s[i % 7] + 12 * Math.floor(i / 7);
function playStep(S, n, t, len) {
  const bar = Math.floor(n / S.n), i = n % S.n, ch = S.p[bar % S.p.length];
  if (S.kick[i] === 'x') { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); v.gain.setValueAtTime(.3, t); v.gain.exponentialRampToValueAtTime(.0001, t + .15); o.connect(v); v.connect(mgain); o.start(t); o.stop(t + .17); }
  if (S.hat[i] === 'x') hiss(t, .04, i % 4 === 2 ? .07 : .035, 'highpass', 7000, 0, mgain);
  if (S.bass[i] === 'x') voice(hz(S.k - 12 + deg(S, ch) + (i % 4 === 2 && S.n === 8 ? 7 : 0)), t, len * 1.5, 'triangle', .26);
  if (S.ch[i] === 'x') [0, 2, 4].forEach(x => voice(hz(S.k + deg(S, ch + x)), t, len * .9, 'triangle', .055));
  const m = S.tune[bar % S.tune.length][i]; if (m !== '-' && bar % 16 < 12) voice(hz(S.k + 12 + S.s[+m]), t, len * 1.7, S.w, S.w === 'square' ? .032 : .085); // the tune rests now and then
}
function pump() {
  if (!isUnlocked()) return;
  if (!mgain) { mgain = ac.createGain(); mgain.gain.value = 0; mgain.connect(ac.destination); }
  const key = on && musicOn && document.visibilityState !== 'hidden' ? want : null;
  if (key !== playing) { playing = key; step = 0; at = ac.currentTime + .12; const now = ac.currentTime; mgain.gain.cancelScheduledValues(now); mgain.gain.setTargetAtTime(key ? level() : 0, now, .12); }
  if (!playing) return;
  const S = SONGS[playing], len = 30 / (S.b * speed); if (at < ac.currentTime - .3) at = ac.currentTime + .05; // the page was asleep
  while (at < ac.currentTime + .45) { playStep(S, step, at + (step % 2 ? len * S.sw : 0), len); step++; at += len; }
}
export function music(key, sp = 1) { want = SONGS[key] ? key : null; speed = Math.max(.6, Math.min(1.6, sp || 1)); if (!clock) clock = setInterval(pump, 150); }
export const setMusic = v => { musicOn = v; };
export const duck = v => { if (ducked === !!v) return; ducked = !!v; if (mgain && playing) mgain.gain.setTargetAtTime(level(), ac.currentTime, v ? .08 : .4); };

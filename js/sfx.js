let ac, on = true;
export const unlock = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { } };
export const setSound = v => { on = v; };
const note = (f, t = 0, d = .14, type = 'triangle', g = .16, to) => {
  if (!ac || !on || ac.state !== 'running') return; const o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  v.gain.setValueAtTime(.0001, s); v.gain.exponentialRampToValueAtTime(g, s + .012); v.gain.exponentialRampToValueAtTime(.0001, s + d);
  o.connect(v); v.connect(ac.destination); o.start(s); o.stop(s + d + .03);
};
export const sfx = {
  join() { note(392, 0, .1); note(587, .08, .16); }, tick() { note(880, 0, .05, 'square', .05); }, pop() { note(520, 0, .09, 'sine', .2, 780); },
  next() { note(294, 0, .1); note(370, .07, .1); note(440, .14, .18); }, reveal() { [262, 330, 392, 523].forEach((f, i) => note(f, i * .08, .2)); },
  good() { note(659, 0, .08); note(988, .06, .14); }, bad() { note(180, 0, .22, 'sawtooth', .1, 90); }, alarm() { [0, .2, .4, .6].forEach(t => note(t % .4 ? 740 : 988, t, .16, 'square', .08)); },
  crunch() { [0, .09, .2].forEach(t => note(150, t, .07, 'sawtooth', .16, 60)); [.42, .56].forEach(t => note(311, t, .12, 'square', .07)); },
  win() { [392, 392, 523, 659, 523, 784].forEach((f, i) => note(f, i * .13, i === 5 ? .7 : .16, 'triangle', .2)); [262, 330, 392].forEach(f => note(f, .65, .8, 'sine', .1)); },
};
export const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };

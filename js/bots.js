// Practice players: they answer, draw, vote and cook so one person can try any game alone.
import { BOTS } from './content.js';
const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);
const blob = (cx, cy, rx, ry, n = 22) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; o.push(Math.round(cx + rx * Math.cos(t)), Math.round(cy + ry * Math.sin(t))); } return o; };
const eye = (x, y, r = 3) => [[11, r, x, y, x + 1, y], [0, 1, ...blob(x, y, 15, 15, 14)], [0, 2, x + pick([-3, 0, 4]), y + 2, x + 1, y + 2]];
function doodle(part) {
  const c = 1 + Math.floor(rnd(0, 10)), c2 = 1 + Math.floor(rnd(0, 10)), w = Math.round(rnd(38, 62));
  if (part === 0) { const h = Math.round(rnd(36, 52)), d = [[c, 3, ...blob(150, 104, w, h)], [c, 3, 150 - w / 2, 104, 150 + w / 2, 104], [c, 3, 150 - w / 2, 88, 150 + w / 2, 88], [c, 3, 150 - w / 2, 120, 150 + w / 2, 120], [c, 3, 132, 150, 130, 200], [c, 3, 168, 150, 170, 200], [c, 3, 150, 150, 150, 200], ...eye(130, 90), ...eye(172, 90)]; d.push(pick([[0, 1, 122, 124, 150, 140, 178, 124], [0, 2, ...blob(150, 130, 9, 9, 10)], [0, 1, 126, 132, 138, 124, 150, 132, 162, 124, 174, 132]])); d.push(...pick([[[c2, 2, 110, 60, 96, 20], [c2, 2, 190, 60, 204, 20]], [[c2, 3, 105, 56, 195, 56], [c2, 3, 130, 34, 170, 34]], [[c2, 2, 150, 54, 140, 20, 160, 30, 150, 8]]])); return d; }
  if (part === 1) { const d = []; for (let x = 128; x <= 172; x += 14) d.push([c, 3, x, 0, x - (150 - x) * .8, 100, x, 200]); d.push([c, 3, 110, 60, 110, 150], [c, 3, 190, 60, 190, 150]); const a = Math.round(rnd(20, 150)); d.push([c2, 2, 98, 60, 55, 90, 28, a], [c2, 2, 202, 60, 245, 90, 272, 190 - a], [11, 2, 28, a, 29, a], [11, 2, 272, 190 - a, 271, 190 - a]); for (let y = 50; y < 180; y += 40) d.push([0, 2, 150, y, 151, y]); return d; }
  const k = Math.round(rnd(-40, 40)); return [[c, 3, 128, 0, 128 + k, 90, 112, 170], [c, 3, 172, 0, 172 - k, 90, 188, 170], [c2, 3, 112, 176, 74, 178], [c2, 3, 188, 176, 226, 178], [0, 1, 60, 192, 126, 192], [0, 1, 174, 192, 240, 192]];
}
const PLURAL = /^(spaghetti|custard|yogurt|pajamas|karate|marmalade|glitter|bubble bath|fireworks|lasagna|thunder|bagpipes|cheese|gravy|treasure|porridge|broccoli|trash day|velvet|ravioli|sunscreen|quicksand)$/;
const art = w => (PLURAL.test(w) ? w : (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w);
export class Bots {
  constructor() { this.at = {}; this.said = []; }
  line(list) { let x; for (let i = 0; i < 30; i++) { x = pick(list); if (!this.said.includes(x)) break; } this.said.push(x); if (this.said.length > 14) this.said.shift(); return x; }
  step(E, up = m => E.up(m)) {
    const S = E.S; if (S.screen !== 'game' || S.paused) return;
    const now = E.now(), ph = S.ph; if (this.ph !== ph.id) { this.ph = ph.id; this.at = {}; }
    for (const id of E.here()) {
      if (!S.players[id].bot || S.ph !== ph) continue;
      const pad = E.pad(id), act = d => E.up({ pid: id, t: 'act', k: ph.id, ...d });
      const due = (key, a, b) => { key = id + key; if (!this.at[key]) { this.at[key] = now + rnd(a, b) * 1000 * (this.fast || 1); return false; } return this.at[key] !== 1 && now >= this.at[key] && (this.at[key] = 1); };
      if (pad.k === 'cook' && !pad.deal) this.cook(E, id, pad, act, due);
      else if (pad.k === 'speak') this.speak(E, id, pad, act, due);
      else if (['write', 'vote', 'draw', 'dials', 'faces', 'confess'].includes(pad.k) && due('', pad.k === 'write' || pad.k === 'draw' ? 5 : 3, pad.k === 'write' || pad.k === 'draw' ? 13 : 8)) {
        if (pad.k === 'write') act({ text: this.line(pad.max === 28 ? BOTS.names2 : pad.max === 50 ? BOTS.lines : BOTS.answers), dbl: Math.random() < .12 });
        if (pad.k === 'draw') act({ d: doodle(pad.part) });
        if (pad.k === 'dials') act({ vals: [0, 0, 0, 0].map(() => Math.round(rnd(0, 100))) });
        if (pad.k === 'faces') act({ who: pick(pad.list).id });
        if (pad.k === 'confess') act({ yes: Math.random() < .55, guess: Math.round(rnd(0, pad.n)) });
        if (pad.k === 'vote') { const o = pad.opts.filter(x => !x.mine && !x.off).sort(() => Math.random() - .5), g = S.g; if (o.length) act({ v: pad.multi ? o.slice(0, pad.multi).map(x => x.i) : S.game === 'dial' && Math.random() < .35 ? g.secret[g.q[g.t]] : o[0].i }); }
      }
      if (pad.k === 'wait' && S.game === 'smuggler' && ph.name === 'talk' && due('star' + Math.floor(now / 9000), 1, 8)) up({ pid: id, t: 'fx', f: 2 });
    }
  }
  // A practice speaker's speech appears on the TV, one sentence at a time
  speak(E, id, pad, act, due) {
    if (!pad.live) { if (due('go', 3, 4)) act({ topic: Math.random() < .5 ? 0 : 1, go: 1 }); return; }
    const g = E.S.g;
    if (!g.speech) { const w = [...pad.real, ...pad.bluff].sort(() => Math.random() - .5), mid = [...BOTS.mid].sort(() => Math.random() - .5); this.script = [[pick(BOTS.open)], ...w.map((x, i) => [mid[i].replace('{w}', art(x)), x]), [pick(BOTS.end)]]; this.n = 0; g.speech = []; E.onChange(); }
    if (!this.script) { act({ go: 1 }); return; } // the TV was reloaded mid-speech
    if (due('s' + this.n, this.n ? E.S.ph.secs * .1 : .3, this.n ? E.S.ph.secs * .115 : .6)) { const x = this.script[this.n++]; if (!x) { this.script = null; act({ go: 1 }); return; } g.speech = [...g.speech, x[0]].slice(-2); if (pad.real.includes(x[1])) act({ w: x[1], on: true }); E.onChange(); }
  }
  cook(E, id, pad, act, due) {
    const g = E.S.g;
    if (pad.mis) { if (pad.mis.kind === 'tap') { if (pad.mis.got < pad.mis.need && due('m' + pad.mis.id + pad.mis.got, .4, .9)) act({ mis: pad.mis.id, c: 1 }); } else if (pad.mis.kind === 'freeze' && due('f' + pad.mis.id, 2, 3) && Math.random() < .12) act({ mis: pad.mis.id, c: 1 }); return; }
    for (const o of Object.values(g.orders)) if (pad.st.includes(o.s) && due('o' + o.id, 2, 7)) { act({ s: o.s }); return; }
    if (pad.thief && !pad.thief.me && !pad.thief.tried && due('t' + pad.thief.id, 2, 7) && Math.random() < .3) act({ who: pick(pad.thief.sus).id, tid: pad.thief.id });
    else if (pad.bite && due('b' + Math.floor(E.now() / 12000), 2, 11) && Math.random() < .25) act({ bite: 1 });
  }
}

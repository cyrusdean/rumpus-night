// Plays every game thousands of steps with random bots on a fake clock, including people dropping out, joining late and sending junk.
import { Engine } from '../js/engine.js'; import { GAMES } from '../js/content.js'; import { renderStage } from '../js/stage.js'; import { avatar } from '../js/avatars.js';
let runs = 0, bites = 0, maxView = 0, mins = {};
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
for (const chaos of [0, 1]) for (const game of Object.keys(GAMES)) for (let n = GAMES[game].min; n <= 10; n++) for (let seed = 0; seed < 6; seed++) {
  const R = mul(seed * 1000 + n * 10 + chaos); let t = 1.7e12, mid = 0; let E = new Engine({ code: 'TEST', now: () => t, rnd: R, mirror: seed % 2 > 0 });
  const ids = Array.from({ length: n }, (_, i) => 'p' + i), up = (pid, m) => E.up({ pid, n: 'm' + (++mid), ...m }); ids.forEach((p, i) => up(p, { t: 'join', name: i ? 'Bot<' + i : ' <script>', av: i })); ids.forEach(p => up(p, { t: 'hb' }));
  up('p0', { t: 'ctl', c: 'start', game }); if (E.S.screen !== 'game') throw Error(`did not start ${game} ${n}`);
  const t0 = t, off = new Set(), seen = new Set(); let steps = 0;
  while (E.S.screen === 'game') {
    if (++steps > 40000) throw Error(`stuck ${game} n=${n} ${E.S.ph.name}`);
    t += 200; const live = ids.filter(p => !off.has(p)); if (steps % 15 === 0) live.forEach(p => up(p, { t: 'hb' }));
    if (chaos) { if (R() < .002 && live.length > 1) off.add(live[Math.floor(R() * live.length)]); if (R() < .004 && off.size) off.delete([...off][0]); if (R() < .0008 && ids.length < 10) { const p = 'late' + ids.length; ids.push(p); up(p, { t: 'join', name: p, av: 3 }); }
      if (R() < .02) up(ids[0], { t: 'act', k: E.S.ph.id, v: { a: 1 }, text: 5, d: [[NaN, 'x', null, 1, 2]], vals: [1, 'a', null, {}], s: 'nope', mis: 1, w: 'no' }); if (R() < .001) { up(E.vip(), { t: 'ctl', c: 'pause' }); t += 9000; ids.forEach(p => !off.has(p) && up(p, { t: 'hb' })); up(E.vip(), { t: 'ctl', c: 'pause' }); if (E.S.paused) E.resume(); }
      if (R() < .002) { const s = JSON.parse(JSON.stringify(E.S)); s.at = t; E = new Engine({ saved: s, now: () => t, rnd: R }); } if (R() < .0004 && live.length > 3) { up(E.vip(), { t: 'ctl', c: 'kick', who: live[live.length - 1] }); } }
    E.tick(); if (E.S.screen !== 'game') break;
    const v = E.view(), k = E.S.ph.id; maxView = Math.max(maxView, JSON.stringify(v).length);
    if (steps % 10 === 0 || !seen.has(k)) { seen.add(k); const h = renderStage(v, v.stage, E.S.assets, true); if (/undefined|NaN|\[object|<script>/.test(h)) throw Error(`bad html ${game} ${v.stage.v}: ` + h.match(/.{60}(undefined|NaN|\[object|<script>).{30}/)); if (!h) throw Error('empty stage ' + v.stage.v); }
    for (const p of live) {
      const pad = v.pads[p]; if (!pad || R() > (pad.k === 'cook' ? .16 : .012)) continue; const a = d => up(p, { t: 'act', k, ...d });
      if (pad.k === 'write') a({ text: 'An answer from ' + p + ' that goes on for a little while' }); if (pad.k === 'vote') { const o = pad.opts.filter(o => !o.mine && !o.off).sort(() => R() - .5); const g = E.S.g; a({ v: pad.multi ? o.slice(0, 3).map(x => x.i) : game === 'dial' && R() < .5 ? g.secret[g.q[g.t]] : o[0].i }); }
      if (pad.k === 'draw') a({ d: [[1, 1, 10, 10, 200, 190, 50, 60], [2, 3, 5, 5]] }); if (pad.k === 'dials') a({ vals: [1, 99, 50, 20] }); if (pad.k === 'speak') a(pad.live ? { w: pad.real[Math.floor(R() * 3)], on: true } : { go: 1 });
      if (pad.k === 'cook' && !pad.deal) { if (pad.thief && !pad.thief.me && !pad.thief.tried && R() < .3) a({ who: pad.thief.sus[Math.floor(R() * pad.thief.sus.length)].id, tid: pad.thief.id }); else if (pad.bite && R() < .05) { a({ bite: 1 }); bites++; } else if (pad.mis) a({ mis: pad.mis.id, c: 2 }); else { const want = Object.values(v.pads).map(x => x.order && x.order.s).filter(s => pad.st.includes(s)); if (want[0]) a({ s: want[0] }); else if (R() < .1) a({ s: pad.st[0] }); } }
    }
  }
  const v = E.view(); if (v.screen !== 'podium') throw Error('no podium'); if (!v.players.every(p => Number.isFinite(p.score) && p.score >= 0)) throw Error('bad score'); renderStage(v, v.stage, E.S.assets, true);
  if (!chaos) { if (!v.players.some(p => p.score > 0)) throw Error('nobody scored ' + game); (mins[game + ' ' + n] ??= []).push((t - t0) / 60000); }
  up(E.vip(), { t: 'ctl', c: 'lobby' }); if (E.S.screen !== 'lobby') throw Error('no lobby'); runs++;
}
console.log(runs + ' full games finished. Biggest update ' + Math.round(maxView / 1024) + ' KB. Snacks stolen: ' + bites);
for (const g of Object.keys(GAMES)) console.log(g, Object.entries(mins).filter(([k]) => k.startsWith(g + ' ')).map(([k, v]) => k.split(' ')[1] + 'p:' + (v.reduce((a, b) => a + b) / v.length).toFixed(1) + 'min').join(' '));

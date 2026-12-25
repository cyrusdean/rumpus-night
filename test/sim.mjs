// Plays every game with simulated people and practice players on a fake clock: all sizes, all themes, trial rounds, dropouts, late joiners, reloads, pauses and junk input.
// RENDER=0 skips drawing the TV page. QUICK=1 does one seed per combination.
import { Engine } from '../js/engine.js'; import { Bots } from '../js/bots.js'; import * as K from '../js/content.js'; import { THEMES } from '../js/themes.js'; import { filled } from '../js/games.js';
const { GAMES, THEMED } = K, draw = process.env.RENDER === '0' ? null : (await import('../js/stage.js')).renderStage;
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const stat = { runs: 0, trials: 0, maxView: 0, maxAt: '', mis: {}, bites: 0, reloads: {}, coachPauses: 0, mins: {}, gravyMeter: [], longest: {} }, fail = (o, m) => { throw Error(`${m} [${JSON.stringify(o)}]`); };
// ---- the written material itself
const packs = { base: { prompts: K.PROMPTS, blanks: K.BLANKS, reviews: K.REVIEWS, advice: K.ADVICE, clubs: K.CLUBS, topics: K.TOPICS, things: K.THINGS, heads: K.HEADS, bodies: K.BODIES, legs: K.LEGS, points: K.POINTS, confess: K.CONFESS, rather: K.RATHER, about: K.ABOUT }, xmas: K.XMAS, ...THEMES };
const seenText = {};
for (const [t, p] of Object.entries(packs)) for (const [k, l] of Object.entries(p)) if (Array.isArray(l)) for (const x of l) {
  const s = String(x), at = `${t}.${k}: ${s}`; if (!s.trim()) fail({}, 'empty ' + at); if (seenText[t + k + s]) fail({}, 'duplicate ' + at); seenText[t + k + s] = 1;
  if (k === 'blanks' ? s.split('____').length !== 2 : s.includes('_')) fail({}, 'blank mark wrong in ' + at); if (k === 'about' ? !s.includes('{n}') : s.includes('{')) fail({}, 'name mark wrong in ' + at); if (k === 'rather' && x.length !== 2) fail({}, 'needs two choices: ' + at);
}
if (filled('A ____ b.', 'x$&y!') !== 'A x$&y b.') fail({}, 'blank filling');

function play(o) {
  const R = mul(o.seed * 7919 + o.n * 31 + (o.chaos ? 5 : 0) + (o.trial ? 11 : 0)), real = Math.random; Math.random = R;
  let t = o.dec ? Date.UTC(2026, 11, 25, 20) : Date.UTC(2026, 5, 10, 20), mid = 0, bots = new Bots(), paused = false; const now = () => t;
  let E = new Engine({ code: 'TEST', now, rnd: R, mirror: o.seed % 2 > 0 });
  const humans = Array.from({ length: o.humans }, (_, i) => 'p' + i), off = new Set(), up = (pid, m) => E.up({ pid, n: 'm' + (++mid), ...m }), rand = (a, b) => a + R() * (b - a), idle = p => o.idle && p === 'p0';
  humans.forEach((p, i) => up(p, { t: 'join', name: i ? 'Bot<' + i : ' <script>', av: i }));
  if (o.n > o.humans) { up('p0', { t: 'ctl', c: 'bots', count: o.n - o.humans }); if (E.here().length !== o.n) fail(o, 'practice players missing'); }
  up('p0', { t: 'ctl', c: 'start', game: o.game, theme: o.theme }); if (E.S.screen !== 'game') fail(o, 'did not start');
  if (THEMED.includes(o.game) && E.S.theme !== o.theme) fail(o, 'theme lost');
  if (o.trial) { up('p0', { t: 'ctl', c: 'trial' }); if (!E.S.trial) fail(o, 'no trial'); }
  let t0 = t, steps = 0, plan = {}, last = null, since = t, wasTrial = E.S.trial, scoresBefore = {}, prevPh = null, reloaded = new Set(), said = new Set();
  const save = () => { const s = JSON.parse(JSON.stringify(E.S)); s.at = t; const gap = R() < .5 ? 0 : 20000; t += gap; if (last) since += gap; for (const k in plan) plan[k] += gap; E = new Engine({ saved: s, now, rnd: R }); bots = new Bots(); };
  const onPhase = () => {
    const S = E.S, g = S.g, ph = S.ph;
    if (o.game === 'oneup' && ph.name === 'result') {
      let sum = 0; for (const r of g.opts) { sum += r.pts; const had = scoresBefore[r.by] || 0; if (E.P(r.by).score !== had + r.pts) fail(o, 'one-up score'); if (r.v.includes(r.by)) fail(o, 'voted for self'); }
      const q = g.rounds[g.r], x = !S.trial && g.r === g.rounds.length - 1 ? 2 : 1, best = Math.max(0, ...g.opts.map(r => r.n)), win = g.opts.filter(r => r.win), ties = g.opts.filter(r => r.n === best).length; if (win.length !== (best ? 1 : 0) || (best && (win[0].n !== best || g.crown !== win[0].by))) fail(o, 'wrong winner');
      for (const r of g.opts) { const n = r.v.reduce((a, p) => a + (p === q.who ? 3 : 1), 0); let e = n * 100; if (r.n !== n) fail(o, 'vote weight'); if (best && n === best) e += ties > 1 ? 100 : 200; if (r.win) { if (best >= 3 && r.v.length === Object.keys(g.votes).length) e += 200; if (scoresBefore.crown === r.by) e += Math.min(300, 100 * g.run); else if (scoresBefore.crown) e += 150; } e *= x * (g.bet[r.by] ? 2 : 1); if (e !== r.pts) fail(o, `one-up points ${e} vs ${r.pts}`); }
    }
    if (o.game === 'dial' && ph.name === 'reveal') { const who = g.q[g.t]; for (const p in g.guess) { const w = g.guess[p] === g.secret[who] ? [0, 250, 200, 150, 100][g.when[p]] : 0; if (E.P(p).score - (scoresBefore[p] || 0) !== w) fail(o, 'dial points'); } if (E.P(who).score - (scoresBefore[who] || 0) !== g.ok * 100) fail(o, 'dial owner points'); }
    if (S.trial === false && wasTrial) { if (Object.values(S.players).some(p => p.score)) fail(o, 'trial scores kept'); stat.trials++; wasTrial = false; t0 = t; }
  };
  while (E.S.screen === 'game') {
    if (++steps > 30000) fail(o, `stuck in ${E.S.ph.name}`); t += 250; const S = E.S, live = humans.filter(p => !off.has(p));
    if (steps % 12 === 0) live.forEach(p => up(p, { t: 'hb' }));
    if (o.chaos) {
      if (R() < .002 && live.length > 1) off.add(live[Math.floor(R() * live.length)]); if (R() < .004 && off.size) off.delete([...off][0]);
      if (R() < .0012 && E.here().length <= 15 && humans.length < 18) { const p = 'late' + humans.length, full = E.here().length === 15, nb = E.bots().length, away = E.here().some(id => !E.S.players[id].on && !E.S.players[id].bot); up(p, { t: 'join', name: p, av: 3 }); if (E.S.players[p]) { humans.push(p); if (full && E.bots().length !== nb - (away ? 0 : 1)) fail(o, 'wrong seat given up'); } else if (nb || away) fail(o, 'bot kept a real person out'); if (E.here().length > 15) fail(o, 'over capacity'); }
      if (R() < .03) { const p = humans[Math.floor(R() * humans.length)]; up(p, [{ t: 'act', k: E.S.ph.id, v: { a: 1 }, text: 5, d: [[NaN, 'x', null, 1, 2]], vals: [1, 'a', null, {}], s: 'nope', mis: 1, w: 'no', who: 'zz', yes: 'q', n2: -1 }, { t: 'fx', f: 'x' }, { t: 'fx' }, { t: 'ctl', c: 'nope' }, { t: 'act' }, { t: 'mv', x: 9 }, { t: 'act', k: E.S.ph.id, topic: 7, who: null, v: -1, tid: {} }][Math.floor(R() * 7)]); }
      if (R() < .0004 && live.length > 3) up(E.vip(), { t: 'ctl', c: 'kick', who: live[live.length - 1] });
      if (R() < (E.S.ph.name === 'coach' ? .02 : .001)) { if (E.S.ph.name === 'coach') stat.coachPauses++; const left = E.S.ph.end - t; up(E.vip(), { t: 'ctl', c: 'pause' }); if (E.S.paused) { for (let i = 0; i < 12; i++) { t += 1000; since += 1000; for (const k in plan) plan[k] += 1000; live.forEach(p => up(p, { t: 'hb' })); E.tick(); E.view(); if (i === 6 && R() < .5) save(); } E.resume(); if (E.S.ph.end && !E.S.ph.closing && Math.abs(E.S.ph.end - t - left) > 1500) fail(o, `pause moved the clock by ${E.S.ph.end - t - left}`); } }
    }
    const key = S.game + '.' + E.S.ph.name + (E.S.trial ? '.trial' : ''); if (o.reload && !reloaded.has(key)) { reloaded.add(key); stat.reloads[key] = 1; save(); }
    if (!last || E.S.ph.id !== last.id) { last = { ...E.S.ph }; since = t; plan = {}; onPhase(); }
    if (E.S.ph.name !== 'coach') { for (const id of Object.keys(E.S.players)) scoresBefore[id] = E.P(id).score; scoresBefore.crown = E.S.g && E.S.g.crown; }
    if (o.game === 'gravy' && E.S.g.mis) stat.mis[E.S.g.mis.kind + E.S.g.mis.id % 1] = 1;
    bots.step(E); if (E.S.screen !== 'game') break; if (E.vip() && E.P(E.vip()).bot) fail(o, 'a bot is in charge');
    if (E.S.ph.id !== last.id) { last = { ...E.S.ph }; since = t; plan = {}; onPhase(); }
    const v = E.view(), g = E.S.g, k = E.S.ph.id, js = JSON.stringify(v), changed = prevPh !== k; prevPh = k; if (js.length > stat.maxView) { stat.maxView = js.length; stat.maxAt = `${o.game} ${o.n}p ${E.S.ph.name}`; }
    if (changed || steps % 8 === 0) {
      if (/undefined|NaN|\[object|\{n\}|\{w\}/.test(js)) fail(o, 'bad text ' + js.match(/.{50}(undefined|NaN|\[object|\{n\}|\{w\}).{30}/)); if (js.includes('____') && !(g.rounds && g.rounds[g.r] && g.rounds[g.r].k === 'blank')) fail(o, 'stray blank'); if (o.game === 'dial' && v.stage.v === 'profile' && v.stage.worth) { const n = v.stage.vals.filter(x => x !== null).length; if (v.stage.worth !== [0, 250, 200, 150, 100][n]) fail(o, 'worth does not match the dials'); said.add(n); }
      if (draw) { const h = draw(v, v.stage, E.S.assets, true); if (!h) fail(o, 'empty stage ' + v.stage.v); if (/undefined|NaN|\[object|<script>/.test(h)) fail(o, `bad html ${v.stage.v}: ` + h.match(/.{0,60}(undefined|NaN|\[object|<script>).{0,30}/)); }
    }
    for (const p of live) {
      const pad = v.pads[p]; if (!pad || idle(p) || pad.k === 'wait') { if (pad && pad.k === 'wait' && !idle(p) && R() < .02) up(p, { t: 'fx', f: Math.floor(R() * 6) }); continue; } const a = d => up(p, { t: 'act', k, ...d }); if (E.S.ph.id !== k) break;
      const due = (key, x, y) => { key = p + key; if (!plan[key]) { plan[key] = t + rand(x, y) * 1000; return false; } return plan[key] > 1 && t >= plan[key] && (plan[key] = 1); };
      if (pad.k === 'howto') { if (p === E.vip() && due('', 6, 14)) up(p, { t: 'ctl', c: 'skip', k }); }
      else if (pad.k === 'coach') { if (due('', 4, 9)) a({ ok: 1 }); }
      else if (pad.k === 'write') { if (due('', 12, 45)) a({ text: 'An answer from ' + p + ' $& that goes on for a bit', dbl: R() < .2 }); }
      else if (pad.k === 'vote') { if (due('', 4, 13)) { const w = pad.opts.filter(x => !x.mine && !x.off).sort(() => R() - .5); a({ v: pad.multi ? w.slice(0, 3).map(x => x.i) : o.game === 'dial' && R() < .5 ? g.secret[g.q[g.t]] : w[0].i }); } }
      else if (pad.k === 'draw') { if (due('', 25, 70)) a({ d: [[1, 1, 10, 10, 200, 190, 50, 60], [2, 3, 5, 5]] }); }
      else if (pad.k === 'dials') { if (due('', 12, 32)) a({ vals: [1, 99, 50, 20] }); }
      else if (pad.k === 'faces') { if (due('', 3, 10)) a({ who: pad.list[Math.floor(R() * pad.list.length)].id }); }
      else if (pad.k === 'confess') { if (due('', 5, 13)) a({ yes: R() < .5, guess: Math.floor(R() * (pad.n + 1)) }); }
      else if (pad.k === 'speak') { if (!pad.live) { if (due('go', 6, 14)) a({ topic: 1, go: 1 }); } else { pad.real.forEach((w, i) => { if (due('w' + i, 5, 40)) a({ w, on: true }); }); if (due('end', 34, 60)) a({ go: 1 }); } }
      else if (pad.k === 'cook' && !pad.deal) {
        if (pad.mis) { if (pad.mis.kind === 'tap' ? due('m' + pad.mis.id + pad.mis.got, .3, .8) : pad.mis.kind === 'freeze' && due('f' + pad.mis.id, 1, 4) && R() < .1) a({ mis: pad.mis.id, c: 1 }); continue; }
        for (const x of Object.values(g.orders)) if (pad.st.includes(x.s) && due('o' + x.id, 3, 11)) { a({ s: x.s }); break; }
        if (due('x' + Math.floor(t / 15000), 3, 15) && R() < .2) a({ s: pad.st[0] });
        if (pad.thief && !pad.thief.me && !pad.thief.tried) { if (due('t' + pad.thief.id, 2, 8) && R() < .4) a({ who: pad.thief.sus[Math.floor(R() * pad.thief.sus.length)].id, tid: pad.thief.id }); } else if (pad.bite && due('b' + Math.floor(t / 15000), 2, 14) && R() < .3) { a({ bite: 1 }); stat.bites++; }
      }
      if (E.S.ph.id !== k || E.S.screen !== 'game') break;
    }
    if (E.S.screen !== 'game') break; E.tick(); if (E.S.screen !== 'game') break;
    const lim = (E.S.ph.id === last.id ? last.secs : 1e9) * 1000 + 4500; if (t - since > lim) fail(o, `phase ${last.name} ran ${(t - since) / 1000}s of ${last.secs}s`);
    if (o.game === 'gravy' && E.S.ph.name === 'shiftend' && E.S.ph.id !== last.id && !o.chaos) stat.gravyMeter.push([o.n, E.S.g.sh, Math.round(E.S.g.meter)]);
  }
  Math.random = real; const v = E.view();
  if (E.S.screen === 'lobby' && o.chaos) { stat.runs++; return; } if (v.screen !== 'podium') fail(o, 'no podium'); if (E.S.trial || wasTrial && !o.chaos) fail(o, 'the real game never started');
  if (!v.players.every(p => Number.isFinite(p.score) && p.score >= 0)) fail(o, 'bad score'); if (draw) draw(v, v.stage, E.S.assets, true); if (/undefined|NaN|\[object/.test(JSON.stringify(v))) fail(o, 'bad podium');
  const g = E.S.g, uniq = (l, w) => { if (new Set(l.map(String)).size !== l.length) fail(o, 'repeat in ' + w + ': ' + l.join(' | ')); }; if (g.rounds && g.rounds.length) uniq(g.rounds.filter(q => q.k !== 'caption').map(q => q.t), 'one-up'); if (g.qs) uniq(g.qs.map(q => q.q), 'pointers'); if (g.topics) uniq(g.topics, 'topics'); if (g.c) uniq(g.c.flatMap(c => c.clues), 'clues');
  if (o.game === 'dial' && !o.chaos && !o.reload && !said.has(2)) fail(o, 'dials never revealed'); if (!o.chaos && !o.idle && !v.players.some(p => p.score > 0)) fail(o, 'nobody scored');
  if (!o.chaos && !o.reload && !o.trial && o.humans === o.n) (stat.mins[o.game + ' ' + o.n] ??= []).push({ m: (t - t0) / 60000, s: v.players.map(p => p.score).sort((a, b) => b - a) });
  up(E.vip(), { t: 'ctl', c: 'lobby' }); if (E.S.screen !== 'lobby') fail(o, 'no lobby'); stat.runs++;
}
const themes = ['mix', 'xmas', ...Object.keys(THEMES)], seeds = process.env.QUICK ? 1 : 4, only = process.env.GAME;
for (const game of Object.keys(GAMES)) { if (only && only !== game) continue; let i = 0;
  for (let n = +process.env.FROM || GAMES[game].min; n <= (+process.env.TO || 15); n++) for (let seed = 0; seed < seeds; seed++) for (const mode of [{ humans: n }, { humans: n, chaos: 1 }, { humans: n, trial: 1 }, { humans: n, trial: 1, chaos: 1, reload: 1 }, { humans: 1 }, { humans: 1, idle: 1, trial: seed % 2 }, { humans: Math.max(1, n >> 1), chaos: 1, trial: seed % 2 }, { humans: n, reload: 1, trial: 1 }]) play({ game, n, seed, theme: THEMED.includes(game) ? themes[i++ % themes.length] : 'mix', dec: i % 2, ...mode });
  if (THEMED.includes(game)) for (const theme of themes) for (const dec of [0, 1]) play({ game, n: 15, seed: 9, theme, dec, humans: 15 });
}
console.log(`${stat.runs} full games finished, ${stat.trials} after a trial round. Biggest update ${(stat.maxView / 1024).toFixed(1)} KB (${stat.maxAt}). Snacks stolen: ${stat.bites}. Kitchen events: ${Object.keys(stat.mis)}. Reloaded in ${Object.keys(stat.reloads).length} kinds of phase. Pauses during tips: ${stat.coachPauses}`);
if (!only || only === 'gravy') for (const k of ['tap0', 'freeze0', 'swap0']) if (!stat.mis[k]) fail({}, 'never happened: ' + k);
for (const g of Object.keys(GAMES)) { const e = Object.entries(stat.mins).filter(([k]) => k.startsWith(g + ' ')); if (e.length) console.log(g.padEnd(9), e.map(([k, l]) => `${k.split(' ')[1]}p ${(l.reduce((a, b) => a + b.m, 0) / l.length).toFixed(1)}min top ${Math.round(l.reduce((a, b) => a + b.s[0], 0) / l.length)} low ${Math.round(l.reduce((a, b) => a + b.s.at(-1), 0) / l.length)}`).join(' | ')); }
if (stat.gravyMeter.length) for (const n of [2, 3, 6, 10, 15]) console.log(`gravy ${n}p pot at end of each shift:`, [0, 1, 2].map(s => stat.gravyMeter.filter(x => x[0] === n && x[1] === s).map(x => x[2]).join(',')).join(' / '));

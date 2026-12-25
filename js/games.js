import { PROMPTS, HEADS, BODIES, LEGS, CONTESTS, TOPICS, CARGO, THINGS, SCALES, STATIONS, MISHAPS, ABOUT, CURVES, RULES, SNACKS, ROUNDS, BLANKS, REVIEWS, ADVICE, POEMS, CLUBS, SCENES, LETTERS, POINTS, CONFESS, RATHER, ROOM, XMAS, isFestive } from './content.js';
import { clean } from './engine.js';

const RUDE = /[FKTX]{2}|FU|^(KKK|ASS|TIT|STD|FAG|FCK|SHT|WTF|DIK|DYK|COK|CUM|CNT|CLT|PNS|VAG|SEX|BJS|HOE|HOR|NIG|NGR|GAY|LSD|POO|PEE|PMS|JAP|KYS|SOB|MF.|.MF|BS.|.BS)$/, PICS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const idx = v => (Number.isInteger(v) ? v : -1), inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; }, s_ = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ───────────────────────── One-Up ─────────────────────────
// Seven rounds, each a different kind of challenge. One answer each, one vote each. The round winner takes the crown.
export const filled = (prompt, text) => (prompt.includes('____') ? prompt.replace('____', () => text.replace(/[.!?…]+$/, '')) : text);
const oneup = {
  over: E => E.S.ph.name === 'result',
  start(E) {
    const g = E.S.g, mix = E.shuffle(['classic', 'blank', 'letters', 'review', 'advice', 'poem']).slice(0, 4), order = [mix[0], 'caption', 'about', mix[1], mix[2], mix[3], 'about'];
    if (g.order.length > 10) order.splice(4, 2); // fifteen answers a round take a while to read out, so big rooms play five rounds
    if (E.S.trial) order.splice(0, 9, 'classic'); else if (E.rnd() < .5) { order[1] = mix[0]; order[0] = 'caption'; }
    const who = E.shuffle(g.order); let a = 0; const one = (k, base) => E.themed(k, base, 1)[0];
    g.rounds = order.map(k => {
      const q = { k };
      if (k === 'classic') q.t = one('prompts', PROMPTS);
      if (k === 'blank') q.t = one('blanks', BLANKS);
      if (k === 'about') { q.who = who[a++ % who.length]; q.t = E.deal('about', E.S.theme === 'xmas' || isFestive(E.now()) ? ABOUT.concat(XMAS.about) : ABOUT, 1)[0].split('{n}').join(E.P(q.who).name); }
      if (k === 'letters') { let l; do l = E.shuffle([...LETTERS]).slice(0, 3); while (RUDE.test(l.join(''))); const w = l.join('.') + '.'; q.t = `${w} is ${one('clubs', CLUBS)}. What does it stand for?`; q.big = w; }
      if (k === 'review') { q.t = one('reviews', REVIEWS); q.stars = true; }
      if (k === 'advice') q.t = one('advice', ADVICE);
      if (k === 'poem') { const p = E.deal('poems', POEMS, 1)[0]; q.t = p[0] + ' ' + p[1]; }
      if (k === 'caption') { q.t = E.deal('scenes', SCENES, 1)[0]; q.scene = { i: E.deal('pics', PICS, 1)[0], av: E.shuffle(g.order).slice(0, 2).map(p => E.P(p).av) }; }
      return q;
    });
    Object.assign(g, { r: -1, subs: {}, dbl: {}, crown: null, run: 0, tot: {}, wins: {}, close: {}, len: {} });
  },
  intro(E) { const g = E.S.g; if (++g.r >= g.rounds.length) return E.finish(); g.subs = {}; g.bet = {}; g.steal = null; g.sent = 'Lovely. Locked in!'; E.phase('intro', 4.5); },
  // Answers are read out one at a time before anyone votes
  read(E) { const g = E.S.g, o = g.opts[++g.ri]; if (!o) { g.sent = 'Vote counted!'; return E.phase('vote', 35, { input: true, need: E.active() }); } E.phase('read', Math.max(2.8, 1.7 + filled(g.rounds[g.r].t, o.text).length * .065)); },
  tally(E) {
    const g = E.S.g, q = g.rounds[g.r], x = !E.S.trial && g.r === g.rounds.length - 1 ? 2 : 1, had = g.crown, w = p => (p === q.who ? 3 : 1);
    for (const [i, o] of g.opts.entries()) { o.v = Object.keys(g.votes).filter(p => g.votes[p] === i); o.n = o.v.reduce((a, p) => a + w(p), 0); o.pts = o.n * 100; o.dbl = !!g.bet[o.by]; o.tags = []; }
    const best = Math.max(0, ...g.opts.map(o => o.n)), tied = best ? g.opts.filter(o => o.n === best).sort((a, b) => a.at - b.at) : [], win = tied[0]; // the quicker answer settles a tie
    if (win) {
      win.win = true; inc(g.wins, win.by);
      if (tied.length > 1) for (const o of tied) { o.pts += 100; o.tags.push(o === win ? 'Tied, but quicker +100' : 'Tied +100'); } else win.pts += 200;
      if (best >= 3 && win.v.length === Object.keys(g.votes).length) { win.pts += 200; win.tags.push('Clean sweep +200'); }
      if (had === win.by) { g.run++; const b = Math.min(300, 100 * g.run); win.pts += b; win.tags.push(`Kept the crown +${b}`); } else { if (had) { win.pts += 150; win.tags.push('Stole the crown +150'); } g.run = 0; }
      g.crown = win.by;
    }
    for (const o of g.opts) { o.pts *= x * (o.dbl ? 2 : 1); if (o.dbl) o.tags.push('Double!'); E.add(o.by, o.pts); inc(g.tot, o.by, o.v.length); inc(g.len, o.by, o.text.length); if (!o.win && o.n && best - o.n <= 1) inc(g.close, o.by); }
    g.opts.sort((a, b) => (b.win ? 1 : 0) - (a.win ? 1 : 0) || b.n - a.n);
    E.phase('result', g.opts.length ? 8 : 4);
  },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'howto' || n === 'result') return this.intro(E);
    if (n === 'intro') return E.phase('write', 70, { input: true, need: E.active() });
    if (n === 'write') { g.opts = E.shuffle(Object.entries(g.subs).map(([by, text], at) => ({ by, text, at }))); g.votes = {}; g.ri = -1; return g.opts.length < 2 ? this.tally(E) : this.read(E); }
    if (n === 'read') return this.read(E);
    if (n === 'vote') return this.tally(E);
  },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'write' && !g.subs[id]) { const t = clean(m.text, 80); if (t) { g.subs[id] = t; if (m.dbl && !g.dbl[id]) { g.dbl[id] = true; g.bet[id] = true; } E.done(id); } }
    if (n === 'vote') { const o = g.opts[idx(m.v)]; if (o && o.by !== id && !(id in g.votes)) { g.votes[id] = m.v; E.done(id); } }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, q = g.rounds[g.r], R = ROUNDS[q.k], last = !E.S.trial && g.r === g.rounds.length - 1, base = { round: [g.r, g.rounds.length], crown: g.crown, prompt: q.t, kind: q.k, scene: q.scene, big: q.big, stars: q.stars, honor: q.who };
    if (n === 'intro') return { v: 'intro', ...base, title: R.name, sub: R.rule, last };
    if (n === 'write') return { v: 'prompt', ...base, kick: R.name, title: q.t, sub: 'Write your answer on your phone' };
    if (n === 'read') return { v: 'read', ...base, kick: R.name, title: q.t, text: g.opts[g.ri].text, i: g.ri, of: g.opts.length };
    if (n === 'vote') return { v: 'ballot', ...base, kick: q.who ? `Vote now. ${E.P(q.who).name}’s vote counts three times` : 'Vote for your favorite', title: q.t, opts: g.opts.map(o => o.text) };
    return { v: 'results', ...base, kick: !g.opts.length ? 'Nobody wrote anything. Awkward.' : last ? 'Double points!' : R.name, title: q.t, rows: g.opts };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name, q = g.rounds[g.r], prompt = q.t;
    if (n === 'intro') return { k: 'wait', keep: true, title: ROUNDS[q.k].name, sub: ROUNDS[q.k].rule };
    if (n === 'write') return { k: 'write', prompt, scene: q.scene, stars: q.stars, tag: ROUNDS[q.k].name, ph: q.k === 'letters' ? q.big.split('.').filter(Boolean).map(x => x + '…').join(' ') : q.k === 'blank' ? 'The missing words' : q.k === 'poem' ? 'The last line' : 'Your answer', max: 80, btn: 'Lock it in', dbl: !g.dbl[id] };
    if (n === 'read') return { k: 'wait', keep: true, title: 'Listen up', sub: 'Voting starts once they’ve all been read out.' };
    if (n === 'vote') return { k: 'vote', prompt, ask: id === q.who ? 'It’s about you, so your vote counts three times.' : 'Which one’s best?', opts: g.opts.map((o, i) => ({ i, text: o.text, mine: o.by === id })) };
    const o = g.opts.find(o => o.by === id); return { k: 'wait', title: o && o.win ? 'You took the crown!' : o && o.n ? 'Somebody loved it' : 'Tough crowd', sub: o && o.pts ? `+${o.pts} points` : '' };
  },
  awards(E) { const g = E.S.g; return { awards: [E.most('Crowd favorite', g.tot, n => s_(n, 'vote') + ' in total'), E.most('So close', g.close, () => 'Nearly won. Didn’t.'), E.most('Most to say', g.len, n => s_(n, 'letter') + ' of comedy')].filter(Boolean) }; },
};

// ───────────────────────── Stitched Up ─────────────────────────
const BLANK = [
  [[0, 1, 150, 40, 90, 70, 80, 130, 115, 180, 120, 200], [0, 1, 150, 40, 210, 70, 220, 130, 185, 180, 180, 200], [0, 2, 125, 105, 126, 106], [0, 2, 175, 105, 176, 106], [0, 1, 125, 150, 150, 140, 175, 150]],
  [[0, 1, 120, 0, 85, 40, 90, 160, 120, 200], [0, 1, 180, 0, 215, 40, 210, 160, 180, 200], [0, 1, 88, 60, 40, 110], [0, 1, 212, 60, 260, 110]],
  [[0, 1, 120, 0, 115, 160, 80, 175], [0, 1, 180, 0, 185, 160, 220, 175], [0, 1, 135, 10, 165, 10]]];
export const okStrokes = d => {
  if (!Array.isArray(d)) return null; let n = 0; const out = [];
  for (const s of d) {
    if (!Array.isArray(s) || s.length < 4 || (n += s.length) > 9000) continue;
    out.push(s.map((v, i) => Math.round(Math.min(i === 0 ? 11 : i === 1 ? 3 : 320, Math.max(i < 2 ? 0 : -30, +v || 0)))));
  }
  return out.length ? out : null;
};
const stitched = {
  over: E => E.S.ph.name === 'result',
  start(E) {
    const g = E.S.g, n = g.order.length, clues = [E.themed('heads', HEADS, n), E.themed('bodies', BODIES, n), E.themed('legs', LEGS, n)];
    g.c = g.order.map((_, i) => ({ i, a: [0, 1, 2].map(s => g.order[(i + s) % n]), namer: g.order[(i + 3) % n], parts: [0, 1, 2].map(s => `${E.S.gid}-${i}-${s}`), clues: clues.map(x => x[i]), name: '', line: '', votes: 0, faced: 0 }));
  },
  mine(g, id) { return g.c.find(c => c.a[g.s] === id); },
  draw(E, s) { const g = E.S.g; g.s = s; g.sent = 'Masterpiece received'; E.phase('draw', E.S.trial ? 45 : 80, { input: true, need: g.order }); },
  match(E) {
    const g = E.S.g, m = g.matches[g.m]; g.votes = {}; g.sent = 'Vote counted!'; g.pts = {};
    E.phase('vote', m.final ? 25 : 20, { input: true, need: E.active() });
  },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'howto') return this.draw(E, 0);
    if (n === 'draw') {
      for (const c of g.c) if (!E.S.assets[c.parts[g.s]]) E.asset(c.parts[g.s], BLANK[g.s]);
      if (g.s < 2) return this.draw(E, g.s + 1);
      g.sent = 'What a name'; return E.phase('name', 45, { input: true, need: g.order });
    }
    if (n === 'name') { for (const c of g.c) c.name ||= 'Nameless Horror'; g.sent = 'It has spoken'; return E.phase('line', 40, { input: true, need: g.order }); }
    if (n === 'line') { g.i = 0; return E.phase('show', g.c.length > 10 ? 5 : g.c.length > 6 ? 7 : 9); }
    if (n === 'show') {
      if (++g.i < (E.S.trial ? 1 : g.c.length)) return E.phase('show', g.c.length > 10 ? 5 : g.c.length > 6 ? 7 : 9);
      const s = E.shuffle(g.c.map(c => c.i)), N = s.length, pairs = [];
      if (N <= 5) for (let i = 0; i < N; i++) pairs.push([s[i], s[(i + 1) % N]]);
      else for (let i = 0; i < N; i += 2) pairs.push([s[i], s[i + 1] ?? s[0]]);
      if (E.S.trial) pairs.unshift([0, 1]);
      const q = E.deal('contests', CONTESTS, pairs.length); g.matches = pairs.map((c, i) => ({ c, q: q[i] })); g.m = 0;
      return this.match(E);
    }
    if (n === 'vote') {
      const m = g.matches[g.m], tot = Object.keys(g.votes).length || 1; m.v = m.c.map((_, i) => Object.keys(g.votes).filter(p => g.votes[p] === i));
      m.c.forEach((ci, i) => {
        const c = g.c[ci], share = m.v[i].length / tot, mult = m.final ? 2 : 1; c.votes += share; c.faced++;
        c.a.forEach((p, s) => E.add(p, Math.round(share * (s === 0 ? 30 : 20)) * 10 * mult)); E.add(c.namer, Math.round(share * 10) * 10 * mult);
      });
      return E.phase('result', m.final ? 10 : 7);
    }
    if (n === 'result') {
      if (g.matches[g.m].final) { const m = g.matches[g.m], b = Math.max(...m.v.map(x => x.length)); g.best = m.c[Math.max(0, m.v.findIndex(x => x.length === b))]; return E.finish(); }
      if (++g.m >= g.matches.length) { const top = [...g.c].sort((a, b) => b.votes / b.faced - a.votes / a.faced).slice(0, 3).map(c => c.i); g.matches.push({ c: top, q: 'Best in Show', final: true }); g.scoreTitle = 'Before the grand final…'; return E.phase('scores', 7); }
      return this.match(E);
    }
    if (n === 'scores') return this.match(E);
  },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'draw') { const c = this.mine(g, id), d = okStrokes(m.d); if (c && d && !E.S.ph.done.includes(id)) { E.asset(c.parts[g.s], d); E.done(id); } }
    if (n === 'name') { const c = g.c.find(c => c.namer === id), t = clean(m.text, 28); if (c && t && !c.name) { c.name = t; E.done(id); } }
    if (n === 'line') { const c = g.c.find(c => c.a[1] === id), t = clean(m.text, 50); if (c && t && !c.line) { c.line = t; E.done(id); } }
    if (n === 'vote' && !(id in g.votes) && g.matches[g.m].c[idx(m.v)] !== undefined) { g.votes[id] = m.v; E.done(id); }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, art = c => ({ parts: c.parts, name: c.name, line: c.line });
    if (n === 'draw') return { v: 'prompt', kick: `Part ${g.s + 1} of 3`, part: g.s, title: ['Draw a head', 'Draw a body', 'Draw some legs'][g.s], sub: g.s ? 'You can see a sliver of the last artist’s work. Join up with it.' : 'Your clue is on your phone. No peeking at each other.' };
    if (n === 'name') return { v: 'prompt', kick: 'They’re alive', title: 'Name that creature', sub: 'One finished creature is on your phone. Give it the name it deserves.' };
    if (n === 'line') return { v: 'prompt', kick: 'It’s trying to talk', title: 'Give it a catchphrase', sub: 'What would your creature say when it walks into a room?' };
    if (n === 'show') { const c = g.c[g.i]; return { v: 'gallery', ...art(c), a: c.a, namer: c.namer, clues: c.clues, no: g.i + 1, of: g.c.length }; }
    const m = g.matches[g.m];
    return { v: 'duel', final: !!m.final, kick: m.final ? 'Grand final. Double points!' : `Contest ${g.m + 1} of ${g.matches.length}`, title: m.q, items: m.c.map((ci, i) => ({ ...art(g.c[ci]), votes: n === 'result' ? m.v[i] : null, win: n === 'result' && m.v[i].length > 0 && m.v[i].length === Math.max(...m.v.map(x => x.length)) })) };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'draw') { const c = this.mine(g, id); return c ? { k: 'draw', part: g.s, title: ['Draw a head', 'Draw a body', 'Draw some legs'][g.s], clue: c.clues[g.s], seam: g.s ? c.parts[g.s - 1] : null } : { k: 'wait', title: 'Artists at work', sub: 'You’ll get to vote soon.' }; }
    if (n === 'name') { const c = g.c.find(c => c.namer === id); return c ? { k: 'write', prompt: 'Name this creature', art: c.parts, ph: 'Its name', max: 28, btn: 'Name it' } : { k: 'wait', title: 'Creatures are being named' }; }
    if (n === 'line') { const c = g.c.find(c => c.a[1] === id); return c ? { k: 'write', prompt: `What does ${c.name} say?`, art: c.parts, ph: 'Its catchphrase', max: 50, btn: 'Say it' } : { k: 'wait', title: 'Creatures are finding their voices' }; }
    if (n === 'vote') { const m = g.matches[g.m]; return { k: 'vote', prompt: m.q, opts: m.c.map((ci, i) => ({ i, text: g.c[ci].name, art: g.c[ci].parts })) }; }
    return { k: 'wait', title: n === 'show' ? 'Behold!' : 'The votes are in' };
  },
  awards(E) {
    const g = E.S.g, c = g.c[g.best]; if (!c) return {}; const low = [...g.c].filter(x => x.i !== c.i).sort((a, b) => a.votes / (a.faced || 1) - b.votes / (b.faced || 1))[0];
    return { parts: c.parts, pname: c.name, pline: c.line, awards: [{ t: 'Best head', id: c.a[0], d: c.name }, { t: 'Best legs', id: c.a[2], d: c.name }, low && { t: 'Brave work', id: low.a[0], d: `The face of ${low.name}` }].filter(Boolean) };
  },
};

// ───────────────────────── Smooth Smuggler ─────────────────────────
const smuggler = {
  over: E => E.S.ph.name === 'reveal',
  start(E) { const g = E.S.g; g.turns = g.order.length <= 4 ? [...g.order, ...g.order] : [...g.order]; g.t = -1; g.topics = E.themed('topics', TOPICS, g.turns.length * 2); g.best = {}; g.ears = {}; g.love = {}; },
  turn(E) {
    const g = E.S.g; do g.t++; while (g.t < g.turns.length && !E.P(g.turns[g.t]).on); // skip anyone who has left
    if (g.t >= g.turns.length) return E.finish();
    const w = E.deal('cargo', CARGO, 8); g.real = w.slice(0, 3); g.bluff = w.slice(3, 5); g.board = E.shuffle(w); g.said = []; g.picks = {}; g.curve = ''; g.speech = null; g.claps = {}; g.pick = 0; g.sent = 'Suspicions noted';
    E.phase('ready', 30);
  },
  next(E) {
    const g = E.S.g, n = E.S.ph.name, who = g.turns[g.t];
    if (n === 'howto') return this.turn(E);
    if (n === 'ready') return E.phase('talk', g.order.length > 10 ? 25 : g.order.length > 6 ? 35 : 45);
    if (n === 'talk') return E.phase('guess', g.order.length > 10 ? 20 : g.order.length > 6 ? 25 : 30, { input: true, need: E.active().filter(p => p !== who) });
    if (n === 'guess') {
      const catchPts = g.order.length <= 4 ? 100 : g.order.length <= 6 ? 75 : 50; // big rooms listen far more often than they speak
      const voters = Object.keys(g.picks); g.res = g.board.map(w => ({ w, real: g.real.includes(w), said: g.said.includes(w), by: voters.filter(p => g.picks[p].includes(w)) }));
      g.earned = 0;
      for (const r of g.res) if (r.real && r.said) { const missed = voters.length ? 1 - r.by.length / voters.length : 0; r.pts = Math.round(missed * 30) * 10; g.earned += r.pts; for (const p of r.by) { E.add(p, catchPts); inc(g.ears, p); } }
      g.stars = Object.values(g.claps).reduce((a, b) => a + b, 0); g.best[who] = Math.max(g.best[who] || 0, g.earned); inc(g.love, who, g.stars);
      E.add(who, g.earned + g.stars * 10); return E.phase('reveal', g.order.length > 10 ? 8 : 10);
    }
    if (n === 'reveal') { if (g.t === Math.floor(g.turns.length / 2) - 1) { g.scoreTitle = 'Halfway through customs'; return E.phase('scores', 7); } return this.turn(E); }
    if (n === 'scores') return this.turn(E);
  },
  tick(E) { const g = E.S.g, ph = E.S.ph; if (ph.name !== 'talk') return false; if (E.P(g.turns[g.t]).gone) { this.next(E); return true; } if (g.curve || ph.end - E.now() > ph.secs * 600) return false; g.curve = E.deal('curves', CURVES, 1)[0]; return true; },
  cheer(E, id, f) { const g = E.S.g; if (f !== 2 || E.S.ph.name !== 'talk' || id === g.turns[g.t] || (g.claps[id] || 0) >= 5) return false; inc(g.claps, id); return true; },
  topic(g) { return g.topics[g.t * 2 + g.pick]; },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name, me = id === g.turns[g.t];
    if (me && n === 'ready') { if (m.topic === 0 || m.topic === 1) g.pick = m.topic; if (m.go) this.next(E); }
    else if (me && n === 'talk') {
      if (m.go) return this.next(E);
      if (g.real.includes(m.w)) g.said = m.on ? [...new Set([...g.said, m.w])] : g.said.filter(w => w !== m.w);
    } else if (!me && n === 'guess' && !g.picks[id] && Array.isArray(m.v)) { const v = [...new Set(m.v.map(i => g.board[idx(i)]).filter(Boolean))].slice(0, 3); if (v.length) { g.picks[id] = v; E.done(id); } }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, who = g.turns[g.t], topic = this.topic(g);
    if (n === 'ready' || n === 'talk') return { v: 'talk', live: n === 'talk', who, topic, speech: g.speech, curve: g.curve, stars: Object.values(g.claps).reduce((a, b) => a + b, 0) };
    if (n === 'guess') return { v: 'words', who, title: `What did ${E.P(who).name} smuggle?`, words: g.board.map(w => ({ w })) };
    return { v: 'words', who, open: true, stars: g.stars, title: g.earned ? `${E.P(who).name} got away with ${g.earned} points` : `${E.P(who).name} got away with nothing`, words: g.res };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name, me = id === g.turns[g.t], name = E.P(g.turns[g.t]).name;
    if (n === 'ready') return me ? { k: 'speak', live: false, topics: [g.topics[g.t * 2], g.topics[g.t * 2 + 1]], pick: g.pick, real: g.real, bluff: g.bluff, said: [] } : { k: 'wait', title: `${name} is up next`, sub: 'Listen for three words that don’t belong.' };
    if (n === 'talk') return me ? { k: 'speak', live: true, topic: this.topic(g), real: g.real, bluff: g.bluff, said: g.said, curve: g.curve } : { k: 'wait', title: `Listen to ${name}`, sub: 'Which words sound a bit too deliberate? Throw up to 5 stars. Each one is worth 10 points to the speaker.' };
    if (n === 'guess') return me ? { k: 'wait', title: 'Look innocent', sub: 'They’re deciding what you smuggled.' } : { k: 'vote', multi: 3, prompt: `Which 3 words did ${name} smuggle?`, opts: g.board.map((w, i) => ({ i, text: w })), btn: 'Accuse' };
    return { k: 'wait', title: me ? `You scored ${g.earned + g.stars * 10}` : 'Bags open!' };
  },
  awards(E) { const g = E.S.g; return { awards: [E.most('Smoothest smuggler', g.best, n => `${n} points in one speech`), E.most('Sharpest ears', g.ears, n => s_(n, 'word') + ' caught'), E.most('Star of the show', g.love, n => s_(n, 'star') + ' from the crowd')].filter(Boolean) }; },
};

// ───────────────────────── Dial It In ─────────────────────────
const WORTH = [0, 250, 200, 150, 100]; // fewer dials showing, more points
const dial = {
  over: E => E.S.ph.name === 'reveal',
  tick(E) { const g = E.S.g, ph = E.S.ph; if (ph.name !== 'guess' || ph.closing) return false; const n = Math.min(4, 1 + Math.floor((ph.secs * 1000 - (ph.end - E.now())) / 5500)); if (n <= g.shown) return false; g.shown = n; return true; },
  seen(g, who) { return g.vals[who].map((v, i) => (i < g.shown ? v : null)); },
  start(E) { const g = E.S.g, n = g.order.length; g.rounds = n <= 4 ? 3 : n <= 10 ? 2 : 1; g.r = 0; g.right = {}; g.open = {}; g.fast = {}; },
  set(E) {
    const g = E.S.g, size = g.order.length > 10 ? 20 : g.order.length >= 8 ? 16 : 12; g.grid = E.themed('things', THINGS, size); g.scales = E.deal('scales', SCALES, 4); g.people = !E.S.trial && g.r === g.rounds - 1;
    if (g.people) { const who = E.shuffle(g.order).slice(0, 5); g.grid = E.shuffle([...who.map(p => E.P(p).name), ...g.grid.slice(who.length)]); }
    const s = E.shuffle(g.grid.map((_, i) => i)); g.secret = {}; g.order.forEach((p, i) => g.secret[p] = s[i]); g.vals = {}; g.taken = []; g.sent = 'Dialed in!';
    E.phase('set', 60, { input: true, need: g.order });
  },
  turn(E) { const g = E.S.g; g.guess = {}; g.when = {}; g.shown = 1; g.sent = 'Guess locked'; const who = g.q[g.t]; E.phase('guess', 35, { input: true, need: E.active().filter(p => p !== who) }); },
  endRound(E) { const g = E.S.g; if (++g.r >= g.rounds) return E.finish(); g.scoreTitle = 'So far…'; E.phase('scores', 7); },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'howto' || n === 'scores') return this.set(E);
    if (n === 'set') { g.q = E.shuffle(Object.keys(g.vals)); g.t = 0; return g.q.length ? this.turn(E) : this.endRound(E); }
    if (n === 'guess') {
      const who = g.q[g.t], a = g.secret[who]; let ok = 0;
      for (const p in g.guess) if (g.guess[p] === a) { ok++; E.add(p, WORTH[g.when[p]]); inc(g.right, p); if (g.when[p] === 1) inc(g.fast, p); }
      E.add(who, ok * 100); inc(g.open, who, ok); g.ok = ok; g.shown = 4; return E.phase('reveal', 8);
    }
    if (n === 'reveal') { g.taken.push(g.secret[g.q[g.t]]); return ++g.t < g.q.length ? this.turn(E) : this.endRound(E); }
  },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'set' && id in g.secret && !g.vals[id] && Array.isArray(m.vals) && m.vals.length === 4) { g.vals[id] = m.vals.map(v => Math.max(0, Math.min(100, Math.round(+v || 0)))); E.done(id); }
    if (n === 'guess' && id !== g.q[g.t] && !(id in g.guess) && g.grid[idx(m.v)] && !g.taken.includes(m.v)) { g.guess[id] = m.v; g.when[id] = g.shown; E.done(id); }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, grid = g.grid;
    if (n === 'set') return { v: 'board', kick: g.people ? (g.rounds > 1 ? 'Last round. You’re on the board now!' : 'One big round. Some of you are on the board!') : `Round ${g.r + 1} of ${g.rounds}`, title: g.people ? 'Rate your secret thing. Or person' : 'Rate your secret thing', grid };
    const who = g.q[g.t], base = { v: 'profile', who, scales: g.scales, vals: this.seen(g, who), grid, taken: g.taken };
    if (n === 'guess') return { ...base, title: `What is ${E.P(who).name} describing?`, worth: WORTH[g.shown] };
    return { ...base, title: g.ok ? `It was: ${grid[g.secret[who]]}` : `Nobody got it! It was: ${grid[g.secret[who]]}`, answer: g.secret[who], by: grid.map((_, i) => Object.keys(g.guess).filter(p => g.guess[p] === i)) };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'set') return id in g.secret ? { k: 'dials', thing: g.grid[g.secret[id]], scales: g.scales } : { k: 'wait', title: 'Dials are being set', sub: 'You can guess in a moment.' };
    const who = g.q[g.t], name = E.P(who).name;
    if (n === 'guess') return who === id ? { k: 'wait', title: 'That’s yours!', sub: 'Keep a straight face.' } : { k: 'vote', compact: true, prompt: `What is ${name} describing?`, ask: `Guess now for ${WORTH[g.shown]}`, scales: g.scales, vals: this.seen(g, who), opts: g.grid.map((t, i) => ({ i, text: t, off: g.taken.includes(i) })) };
    return { k: 'wait', title: who === id ? (g.ok ? `${g.ok} got it!` : 'Too mysterious') : g.guess[id] === g.secret[who] ? 'You got it!' : 'Not this time' };
  },
  awards(E) { const g = E.S.g; return { awards: [E.most('Mind reader', g.right, n => s_(n, 'right guess').replace('guesss', 'guesses')), E.most('Open book', g.open, n => `Read correctly ${s_(n, 'time')}`), E.most('Quick on the draw', g.fast, n => `${s_(n, 'time')} from a single dial`)].filter(Boolean) }; },
};

// ───────────────────────── Gravy Emergency ─────────────────────────
const DUR = [16, 13, 11], COOL = [.28, .36, .44], TAPS = 6, KINDS = ['tap', 'tap', 'hold', 'mash', 'rub'], BITE = 150;
const gravy = {
  over: E => E.S.ph.name === 'shiftend',
  start(E) { Object.assign(E.S.g, { sh: 0, meter: 60, served: 0, missed: 0, orders: {}, st: {}, kind: {}, fb: {}, oid: 0, log: null, burnt: 0, rule: '', rules: E.deal('rules', RULES, 2), loot: {}, caught: {}, thief: null, streak: 0, bestRun: 0, sk: 0, jobs: {}, ate: {}, solved: {} }); },
  setup(E) {
    const g = E.S.g, n = g.order.length, per = n <= 3 ? 5 : n <= 6 ? 4 : 3;
    const pool = E.shuffle(E.deal('stations', STATIONS, Math.min(STATIONS.length, Math.ceil(n * per / 4))).flat()).slice(0, n * per);
    g.kind = {}; pool.forEach(s => g.kind[s] = KINDS[Math.floor(E.rnd() * KINDS.length)]);
    g.order.forEach((p, i) => g.st[p] = pool.slice(i * per, i * per + per)); g.orders = {}; g.mis = null; g.fb = {}; g.shServed = 0; g.log = null; g.recent = {}; g.streak = 0; g.sk++;
    g.loot = {}; g.thief = null; g.biteAt = 0; g.rule = g.sh ? g.rules[g.sh - 1] : '';
    E.phase('deal', g.sh ? 11 : 9);
  },
  cooks(E) { return E.S.g.order.filter(p => E.P(p).on && !E.P(p).gone); },
  give(E, p) {
    const g = E.S.g, busy = Object.values(g.orders).map(o => o.s), all = this.cooks(E);
    let from = all.filter(q => q !== p); if (!from.length || (all.length > 2 && E.rnd() < .12)) from = [p];
    let c = from.flatMap(q => g.st[q] || []).filter(s => !busy.includes(s)); if (!c.length) c = all.flatMap(q => g.st[q]).filter(s => !busy.includes(s));
    if (!c.length) return; const d = DUR[g.sh] * 1000;
    g.orders[p] = { id: ++g.oid, s: c[Math.floor(E.rnd() * c.length)], end: E.now() + d, d };
  },
  bump(g, v) { g.meter = Math.max(0, Math.min(100, g.meter + v)); },
  say(g, ok, t, by) { g.log = { ok, t, by, id: ++g.oid }; },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'howto') return this.setup(E);
    if (n === 'deal') { E.phase('cook', E.S.trial ? 40 : 60); const s = E.now(); g.biteAt = s + 6000; g.plan = E.shuffle(g.sh === 0 ? ['tap'] : g.sh === 1 ? ['tap', 'freeze'] : ['tap', 'freeze', 'swap']); g.misAt = g.sh === 0 ? [s + (E.S.trial ? 18000 : 33000)] : g.sh === 1 ? [s + 16000, s + 38000] : [s + 12000, s + 26000, s + 41000]; g.cool = s; for (const p of this.cooks(E)) this.give(E, p); return; }
    if (n === 'cook') {
      g.orders = {}; g.mis = null; g.thief = null;
      if (g.meter <= 0) g.burnt++; else for (const p in g.loot) E.add(p, g.loot[p]); // stolen food only counts if dinner survives
      return E.phase('shiftend', 11);
    }
    if (n === 'shiftend') { if (++g.sh >= 3) return E.finish(); g.meter = Math.max(50, g.meter); return this.setup(E); }
  },
  shift(E, ms) { const g = E.S.g; for (const o of Object.values(g.orders || {})) o.end += ms; if (g.mis) { g.mis.end += ms; g.mis.at += ms; } if (g.thief) g.thief.end += ms; if (g.misAt) g.misAt = g.misAt.map(t => t + ms); if (g.biteAt) g.biteAt += ms; if (g.cool) g.cool += ms; },
  tick(E) {
    const g = E.S.g, now = E.now(); if (E.S.ph.name !== 'cook') return false; let ch = false;
    const cooks = this.cooks(E);
    if (g.mis) {
      const kind = g.mis.kind, over = now > g.mis.end, all = cooks.every(p => (g.mis.n[p] || 0) >= TAPS);
      if (over || (kind === 'tap' && all)) {
        if (kind === 'swap') this.say(g, true, 'Everyone has new buttons now');
        else {
          const moved = cooks.filter(p => g.mis.n[p]), ok = kind === 'freeze' ? !moved.length : all;
          this.bump(g, ok ? 8 : kind === 'freeze' ? -5 * Math.min(3, moved.length) : -12);
          this.say(g, ok, kind === 'freeze' ? (ok ? 'Grandma suspects nothing' : `Grandma saw ${moved.slice(0, 3).map(p => E.P(p).name).join(' and ')} move!`) : ok ? 'Crisis averted!' : 'That could have gone better');
          cooks.forEach(p => { if (ok || (kind === 'freeze' && !moved.includes(p))) E.add(p, 50); });
        }
        for (const o of Object.values(g.orders)) o.end += now - g.mis.at; g.mis = null; ch = true;
      }
      g.cool = now;
    } else {
      // The pot cools by itself, so standing around is never safe. Past ten cooks it's harder to hear anyone, so extra people add less
      const was = Math.ceil(g.meter); g.meter = Math.max(0, g.meter - Math.min(1000, Math.max(0, now - (g.cool || now))) / 1000 * (cooks.length > 10 ? 10 + (cooks.length - 10) * .4 : cooks.length) * COOL[g.sh]); g.cool = now; if (Math.ceil(g.meter) !== was) ch = true;
      if (g.thief && now > g.thief.end) { this.say(g, false, `The thief got away with the ${g.thief.food}!`); g.thief = null; g.biteAt = now + 5000; ch = true; }
      if (!g.thief && g.misAt[0] && now > g.misAt[0] && E.S.ph.end - now > 8500) { g.misAt.shift(); let kind = g.plan.pop() || 'tap'; if (kind === 'swap' && cooks.length < 2) kind = 'tap';
        const m = kind === 'tap' ? E.deal('mishaps', MISHAPS, 1)[0] : kind === 'freeze' ? ['Grandma’s looking!', 'Freeze'] : ['Grandpa tidied up!', 'New buttons'];
        if (kind === 'swap') { const old = cooks.map(p => g.st[p]); cooks.forEach((p, i) => { g.st[p] = old[(i + 1) % old.length]; }); g.sk++; }
        g.mis = { kind, t: m[0], b: m[1], n: {}, at: now, end: now + (kind === 'tap' ? 8000 : kind === 'freeze' ? 6000 : 4000), id: ++g.oid }; return true; }
      for (const p of Object.keys(g.orders)) if (!cooks.includes(p)) { delete g.orders[p]; ch = true; }
      for (const p of cooks) {
        const o = g.orders[p];
        if (o && now > o.end) { g.missed++; g.recent[o.s] = now; this.bump(g, -7); g.streak = 0; this.say(g, false, `Too late: ${o.s}`); delete g.orders[p]; ch = true; }
        else if (o && !cooks.some(q => g.st[q].includes(o.s))) { delete g.orders[p]; ch = true; } // the person holding that button has left
        if (!g.orders[p]) { this.give(E, p); ch = true; }
      }
    }
    if (g.meter <= 0) { this.next(E); return true; }
    return ch;
  },
  canBite(E) { const g = E.S.g; return this.cooks(E).length >= 3 && !g.thief && !g.mis && E.S.ph.end - E.now() > 9000; },
  act(E, id, m) {
    const g = E.S.g; if (E.S.ph.name !== 'cook' || !g.st[id]) return;
    if (m.mis) { if (g.mis && g.mis.id === m.mis && g.mis.kind !== 'swap' && (g.mis.kind === 'tap' || E.now() - g.mis.at > 1500)) g.mis.n[id] = Math.min(TAPS, (g.mis.n[id] || 0) + Math.max(1, Math.min(TAPS, m.c | 0))); return; }
    const now = E.now();
    if (m.bite) {
      if (!this.canBite(E) || now < g.biteAt) return;
      const sus = E.shuffle([id, ...E.shuffle(this.cooks(E).filter(p => p !== id)).slice(0, 2)]);
      g.thief = { id: ++g.oid, who: id, sus, food: E.deal('snacks', SNACKS, 1)[0], end: now + 9000, tried: [] }; g.loot[id] = (g.loot[id] || 0) + BITE; inc(g.ate, id); this.bump(g, -3); return;
    }
    if (m.who) {
      const t = g.thief; if (!t || t.id !== m.tid || id === t.who || id === m.who || t.tried.includes(id) || !t.sus.includes(m.who)) return;
      t.tried.push(id); const N = E.P(m.who).name;
      if (m.who === t.who) { g.loot[t.who] -= BITE; inc(g.ate, t.who, -1); inc(g.solved, id); g.caught[t.who] = (g.caught[t.who] || 0) + 1; E.add(id, 150); this.say(g, true, `Caught! ${N} ate the ${t.food}`, id); g.thief = null; g.biteAt = now + 5000; }
      else { E.add(id, -50); this.say(g, false, `${N} is innocent! How dare you, ${E.P(id).name}`); if (this.cooks(E).every(p => p === t.who || t.tried.includes(p))) t.end = now; }
      return;
    }
    if (g.mis || !g.st[id].includes(m.s)) return;
    const hit = Object.entries(g.orders).find(([, o]) => o.s === m.s); // double taps, and taps that arrive a moment too late, are forgiven
    if (hit) { g.served++; g.shServed++; g.recent[m.s] = now; this.bump(g, g.meter > 80 ? 2 : 4); E.add(id, 50); E.add(hit[0], 50); delete g.orders[hit[0]]; inc(g.jobs, id); this.say(g, true, m.s, id); if (++g.streak % 10 === 0) { this.bump(g, 6); this.cooks(E).forEach(p => E.add(p, 50)); this.say(g, true, `${g.streak} in a row! Everyone gets 50`); } g.bestRun = Math.max(g.bestRun, g.streak); g.fb[id] = { ok: true, s: m.s, id: g.oid }; if (this.cooks(E).includes(hit[0])) this.give(E, hit[0]); }
    else if (now - (g.recent[m.s] || 0) > 1500) { g.recent[m.s] = now; g.streak = 0; this.bump(g, -3); this.say(g, false, `Nobody asked anyone to ${m.s.toLowerCase()}`, id); g.fb[id] = { ok: false, s: m.s, id: g.oid }; }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name;
    return { v: 'kitchen', step: n, sh: g.sh, meter: Math.ceil(g.meter), served: g.served, missed: g.missed, shServed: g.shServed, shouts: n === 'cook' && !g.mis ? Object.entries(g.orders).filter(([p]) => E.P(p).bot).map(([p, o]) => ({ p, s: o.s })).slice(0, 4) : [], streak: g.streak, log: g.log, cooks: g.order, rule: g.rule, thief: g.thief && { id: g.thief.id, food: g.thief.food, sus: g.thief.sus },
      loot: n === 'shiftend' ? Object.entries(g.loot).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) : null, mis: g.mis && { kind: g.mis.kind, t: g.mis.t, b: g.mis.b, ok: Object.keys(g.mis.n).filter(p => g.mis.n[p] >= TAPS) } };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name;
    if (!g.st[id]) return { k: 'wait', title: 'The kitchen is full', sub: 'Shout encouragement. You’re in for the next game.' };
    const st = g.st[id], base = { k: 'cook', st, kinds: st.map(s => g.kind[s]), rule: g.rule, sh: g.sh, sk: g.sk };
    if (n === 'deal') return { ...base, deal: true };
    if (n === 'cook') {
      const o = g.orders[id], t = g.thief;
      return { ...base, order: o && { id: o.id, s: o.s, d: o.d, left: Math.max(0, Math.round((o.end - (E.S.paused || E.now())))) }, fb: g.fb[id] || null, loot: g.loot[id] || 0, bite: this.canBite(E), solo: this.cooks(E).length < 3,
        thief: t && { id: t.id, food: t.food, me: t.who === id, tried: t.tried.includes(id), sus: t.sus.filter(p => p !== id).map(p => ({ id: p, name: E.P(p).name, av: E.P(p).av })) },
        mis: g.mis && { id: g.mis.id, kind: g.mis.kind, t: g.mis.t, b: g.mis.b, need: TAPS, got: g.mis.n[id] || 0 } };
    }
    const l = g.loot[id] || 0;
    return { k: 'wait', title: g.meter <= 0 ? 'It burned!' : 'Shift over', sub: l ? (g.meter <= 0 ? `You lose the ${l} points you stole.` : `You kept ${l} stolen points.`) : `${g.shServed} jobs done that shift.` };
  },
  outro(E) { const g = E.S.g, v = g.burnt >= 2 ? 'Dinner was a beautiful disaster' : g.meter >= 85 && !g.burnt ? 'A five-star feast' : g.meter >= 50 ? 'Dinner is served, and it’s good' : 'Edible. Mostly', c = Object.entries(g.caught).sort((a, b) => b[1] - a[1])[0]; return `${v}. ${g.served} jobs done, ${g.missed} missed.${c ? ` Worst thief: ${E.P(c[0]).name}, caught ${c[1] > 1 ? c[1] + ' times' : 'red-handed'}.` : ''}`; },
  awards(E) { const g = E.S.g; return { awards: [E.most('Head chef', g.jobs, n => s_(n, 'job') + ' done'), E.most('Snack goblin', g.ate, n => `Got away with ${s_(n, 'bite')}`), E.most('Kitchen detective', g.solved, n => s_(n, 'thief').replace('thiefs', 'thieves') + ' caught')].filter(Boolean) }; },
};
// ───────────────────────── Finger Pointers ─────────────────────────
const PLAN = ['point', 'confess', 'point', 'rather', 'confess', 'point', 'rather', 'confess', 'point', 'rather', 'confess', 'point'];
const point = {
  over: E => E.S.ph.name === 'open' && E.S.g.i === 2,
  start(E) {
    const g = E.S.g, plan = E.S.trial ? ['point', 'confess', 'rather'] : PLAN, n = k => plan.filter(x => x === k).length;
    const pool = { point: E.themed('points', POINTS, n('point')), confess: E.themed('confess', CONFESS, n('confess')), rather: E.themed('rather', RATHER, n('rather')) };
    Object.assign(g, { i: -1, qs: plan.map(k => ({ k, q: pool[k].pop() })), spot: E.shuffle(g.order), hits: {}, picked: {}, owned: {} });
  },
  ask(E) {
    const g = E.S.g, q = g.qs[++g.i]; if (!q) return E.finish(); g.a = {}; g.sent = 'Locked in'; g.res = null;
    g.who = E.active(); if (g.who.length < 2) return E.finish();
    if (q.k === 'rather') { g.tg = g.spot.find(p => g.who.includes(p)) || g.who[0]; g.spot = [...g.spot.filter(p => p !== g.tg), g.tg]; }
    E.phase('ask', q.k === 'confess' ? 35 : 25, { input: true, need: [...g.who] });
  },
  open(E) {
    const g = E.S.g, k = g.qs[g.i].k, x = !E.S.trial && g.i === g.qs.length - 1 ? 2 : 1, ids = Object.keys(g.a), hit = (p, pts) => { E.add(p, pts * x); inc(g.hits, p); };
    g.quip = E.deal('room', ROOM, 1)[0];
    if (k === 'point') {
      const rows = g.who.map(id => ({ id, by: ids.filter(p => g.a[p] === id) })).filter(r => r.by.length).sort((a, b) => b.by.length - a.by.length), top = rows.length ? rows[0].by.length : 0;
      for (const r of rows) { inc(g.picked, r.id, r.by.length); r.top = top > 1 && r.by.length === top; r.own = r.top && r.by.includes(r.id); if (r.top) for (const p of r.by) if (p === r.id) { hit(p, 300); inc(g.owned, p); } else hit(p, 100); }
      g.res = { rows, agree: top > 1 };
    } else if (k === 'confess') {
      const yes = ids.filter(p => g.a[p].yes).length;
      g.res = { yes, of: ids.length, rows: ids.map(id => { const d = Math.abs(g.a[id].n - yes), pts = d === 0 ? 200 : d === 1 ? 50 : 0; if (d === 0) hit(id, pts); else E.add(id, pts * x); return { id, n: g.a[id].n, pts: pts * x }; }).sort((a, b) => b.pts - a.pts) };
    } else {
      const t = g.a[g.tg], by = [0, 1].map(v => ids.filter(p => p !== g.tg && g.a[p] === v));
      if (t !== undefined) { by[t].forEach(p => hit(p, 150)); E.add(g.tg, by[t].length * 50 * x); }
      g.res = { truth: t === undefined ? -1 : t, by };
    }
    E.phase('open', k === 'point' ? 10 : 9);
  },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'ask') return this.open(E);
    if (n === 'open' && g.i === 5) { g.scoreTitle = 'Halfway. Who knows this family best?'; return E.phase('scores', 7); }
    return this.ask(E);
  },
  act(E, id, m) {
    const g = E.S.g; if (E.S.ph.name !== 'ask' || id in g.a || !g.who.includes(id)) return; const k = g.qs[g.i].k;
    if (k === 'point' && g.who.includes(m.who)) g.a[id] = m.who;
    else if (k === 'confess' && typeof m.yes === 'boolean' && idx(m.guess) >= 0 && m.guess <= g.who.length) g.a[id] = { yes: m.yes, n: m.guess };
    else if (k === 'rather' && (m.v === 0 || m.v === 1)) g.a[id] = m.v; else return;
    E.done(id);
  },
  stage(E) {
    const g = E.S.g, ask = E.S.ph.name === 'ask', { k, q } = g.qs[g.i], last = !E.S.trial && g.i === g.qs.length - 1, kick = last ? 'Last question. Double points!' : `Question ${g.i + 1} of ${g.qs.length}`, name = g.tg && E.P(g.tg).name;
    if (k === 'point') return ask ? { v: 'ask', kick, title: q, who: g.who, sub: 'Point at someone on your phone. If it’s you, own it for a bonus.' } : { v: 'pointed', kick: g.res.agree ? g.quip : 'Nobody could agree. How suspicious.', title: q, rows: g.res.rows };
    if (k === 'confess') return ask ? { v: 'ask', kick, title: q, secret: true, sub: 'Answer honestly. We only ever show how many said yes.' } : { v: 'confessed', kick: q, title: g.res.of ? `${g.res.yes} of ${g.res.of} said yes` : 'Nobody said a word', ...g.res };
    return { v: 'either', kick: ask ? kick : g.res.truth < 0 ? `${name} refused to answer` : g.res.by[g.res.truth].length ? 'You know them well' : 'Nobody saw that coming', who: g.tg, title: `Would ${name} rather…`, opts: q, truth: ask ? undefined : g.res.truth, by: ask ? null : g.res.by };
  },
  pad(E, id) {
    const g = E.S.g, { k, q } = g.qs[g.i], mine = g.a[id];
    if (E.S.ph.name === 'ask') {
      if (!g.who.includes(id)) return { k: 'wait', title: 'Next one’s yours', sub: 'You’ll join in on the next question.' };
      if (k === 'point') return { k: 'faces', prompt: q, list: g.who.map(p => ({ id: p, name: p === id ? 'Me!' : E.P(p).name, av: E.P(p).av })) };
      if (k === 'confess') return { k: 'confess', prompt: q, n: g.who.length };
      return { k: 'vote', prompt: g.tg === id ? 'Be honest. Would you rather…' : `Would ${E.P(g.tg).name} rather…`, ask: g.tg === id ? 'Everyone is guessing what you’ll pick.' : 'Guess what they’ll say.', opts: q.map((text, i) => ({ i, text })) };
    }
    if (k === 'point') { const r = g.res.rows.find(r => r.id === id && r.top); return { k: 'wait', title: r ? (r.own ? 'You owned it!' : 'It’s you. Sorry.') : g.res.rows.some(r => r.top && r.by.includes(id)) ? 'The room agrees with you' : 'You’re on your own there' }; }
    if (k === 'confess') { const r = g.res.rows.find(r => r.id === id); return { k: 'wait', title: !r ? 'No comment, then' : r.n === g.res.yes ? 'Spot on!' : r.pts ? 'So close' : 'Not quite', sub: 'Your own answer stays secret.' }; }
    return { k: 'wait', title: g.tg === id ? (g.res.truth >= 0 && g.res.by[g.res.truth].length ? 'They know you well' : 'You’re a mystery') : mine !== undefined && mine === g.res.truth ? 'You know them!' : 'Who even are they?' };
  },
  awards(E) { const g = E.S.g; return { awards: [E.most('Knows everybody', g.hits, n => s_(n, 'right answer')), E.most('The usual suspect', g.picked, n => `Pointed at ${s_(n, 'time')}`), E.most('Owned it', g.owned, n => `${s_(n, 'time')}, no regrets`)].filter(Boolean) }; },
};
export const MODS = { oneup, point, stitched, smuggler, dial, gravy };

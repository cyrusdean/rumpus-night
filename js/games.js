import { PROMPTS, HEADS, BODIES, LEGS, CONTESTS, TOPICS, CARGO, THINGS, SCALES, STATIONS, MISHAPS, ABOUT, CURVES, RULES, SNACKS } from './content.js';
import { clean } from './engine.js';

const idx = v => (Number.isInteger(v) ? v : -1);

// ───────────────────────── One-Up ─────────────────────────
const oneup = {
  start(E) { const g = E.S.g, a = E.deal('about', ABOUT, 2), who = E.shuffle(g.order); Object.assign(g, { r: 0, prompts: [E.deal('prompts', PROMPTS, 1)[0], ...a.map((t, i) => t.split('{n}').join(E.P(who[i]).name))], subs: {} }); },
  write(E) { const g = E.S.g; g.subs = {}; g.champ = null; g.top = false; g.sent = 'Lovely. Locked in!'; E.phase('write', 75, { input: true, need: E.active() }); },
  ballot(E) {
    const g = E.S.g; g.sent = 'Vote counted!';
    g.opts = Object.entries(g.subs).map(([by, text]) => ({ by, text }));
    if (g.top && g.champ) g.opts.push({ by: g.champ.by, text: g.champ.text, champ: true });
    g.opts = E.shuffle(g.opts); g.votes = {};
    if (g.opts.length < 2) return this.tally(E);
    // someone whose own answer is the only alternative still gets a vote for the other one
    E.phase('vote', 35, { input: true, need: E.active() });
  },
  tally(E) {
    const g = E.S.g, x = g.r === 2 ? 2 : 1, per = (g.top ? 150 : 100) * x;
    g.opts.forEach((o, i) => { o.v = Object.keys(g.votes).filter(p => g.votes[p] === i); o.pts = o.v.length * per; });
    const best = Math.max(0, ...g.opts.map(o => o.v.length));
    const win = E.shuffle(g.opts.filter(o => o.v.length === best))[0];
    if (win) { win.win = true; if (best > 0) win.pts += (g.top ? 250 : 100) * x; g.champ = { by: win.by, text: win.text, defended: !!win.champ }; }
    for (const o of g.opts) E.add(o.by, o.pts);
    g.opts.sort((a, b) => b.v.length - a.v.length || (b.win ? 1 : 0) - (a.win ? 1 : 0));
    E.phase('result', g.opts.length ? 11 : 4);
  },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'howto') return this.write(E);
    if (n === 'write' || n === 'topper') return this.ballot(E);
    if (n === 'vote') return this.tally(E);
    if (n === 'result') {
      if (!g.top && g.champ) { g.top = true; g.subs = {}; g.sent = 'Bold. Locked in!'; const need = E.active().filter(p => p !== g.champ.by); if (need.length) return E.phase('topper', 60, { input: true, need }); }
      g.r++;
      return g.r >= 3 ? E.finish() : E.phase('scores', 7);
    }
    if (n === 'scores') return this.write(E);
  },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name;
    if ((n === 'write' || (n === 'topper' && id !== g.champ.by)) && !g.subs[id]) { const t = clean(m.text, 80); if (t) { g.subs[id] = t; E.done(id); } }
    if (n === 'vote') { const o = g.opts[idx(m.v)]; if (o && o.by !== id && !(id in g.votes)) { g.votes[id] = m.v; E.done(id); } }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, title = g.prompts[g.r], kick = g.r === 2 ? 'Last prompt. Double points!' : `Prompt ${g.r + 1} of 3`;
    if (n === 'write') return { v: 'prompt', kick, title, sub: 'Write your answer on your phone' };
    if (n === 'topper') return { v: 'prompt', kick: 'Now top this', title, quote: g.champ.text, by: g.champ.by, sub: 'Everyone else: write something even better' };
    if (n === 'vote') return { v: 'ballot', kick: g.top ? 'Did anyone top it?' : 'Vote for your favorite', title, opts: g.opts.map(o => o.text) };
    return { v: 'results', kick: !g.opts.length ? 'Nobody wrote anything. Awkward.' : g.top ? (g.champ.defended ? 'Unbeatable! The champ holds on' : 'Topped!') : 'The one to beat', title, rows: g.opts };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name, prompt = g.prompts[g.r];
    if (n === 'write') return { k: 'write', prompt, ph: 'Your answer', max: 80, btn: 'Lock it in' };
    if (n === 'topper') return id === g.champ.by ? { k: 'wait', title: 'You’re the one to beat', sub: 'Feet up. Everyone else is trying to top you.' } : { k: 'write', prompt, quote: g.champ.text, ph: 'Something even better', max: 80, btn: 'Top it' };
    if (n === 'vote') return { k: 'vote', prompt, ask: 'Which one’s best?', opts: g.opts.map((o, i) => ({ i, text: o.text, mine: o.by === id })) };
    return { k: 'wait', title: g.opts.find(o => o.by === id && o.win) ? 'You won that one!' : 'And the winner is…' };
  },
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
  start(E) {
    const g = E.S.g, n = g.order.length, clues = [E.deal('heads', HEADS, n), E.deal('bodies', BODIES, n), E.deal('legs', LEGS, n)];
    g.c = g.order.map((_, i) => ({ i, a: [0, 1, 2].map(s => g.order[(i + s) % n]), namer: g.order[(i + 3) % n], parts: [0, 1, 2].map(s => `${E.S.gid}-${i}-${s}`), clues: clues.map(x => x[i]), name: '', line: '', votes: 0, faced: 0 }));
  },
  mine(g, id) { return g.c.find(c => c.a[g.s] === id); },
  draw(E, s) { const g = E.S.g; g.s = s; g.sent = 'Masterpiece received'; E.phase('draw', 80, { input: true, need: g.order }); },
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
    if (n === 'line') { g.i = 0; return E.phase('show', 9); }
    if (n === 'show') {
      if (++g.i < g.c.length) return E.phase('show', 9);
      const s = E.shuffle(g.c.map(c => c.i)), N = s.length, pairs = [];
      if (N <= 5) for (let i = 0; i < N; i++) pairs.push([s[i], s[(i + 1) % N]]);
      else for (let i = 0; i < N; i += 2) pairs.push([s[i], s[i + 1] ?? s[0]]);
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
      if (g.matches[g.m].final) return E.finish();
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
};

// ───────────────────────── Smooth Smuggler ─────────────────────────
const smuggler = {
  start(E) { const g = E.S.g; g.turns = g.order.length <= 4 ? [...g.order, ...g.order] : [...g.order]; g.t = -1; g.topics = E.deal('topics', TOPICS, g.turns.length); },
  turn(E) {
    const g = E.S.g; do g.t++; while (g.t < g.turns.length && !E.P(g.turns[g.t]).on); // skip anyone who has left
    if (g.t >= g.turns.length) return E.finish();
    const w = E.deal('cargo', CARGO, 8); g.real = w.slice(0, 3); g.bluff = w.slice(3, 5); g.board = E.shuffle(w); g.said = []; g.picks = {}; g.curve = ''; g.sent = 'Suspicions noted';
    E.phase('ready', 30);
  },
  next(E) {
    const g = E.S.g, n = E.S.ph.name, who = g.turns[g.t];
    if (n === 'howto') return this.turn(E);
    if (n === 'ready') return E.phase('talk', 45);
    if (n === 'talk') return E.phase('guess', 30, { input: true, need: E.active().filter(p => p !== who) });
    if (n === 'guess') {
      const voters = Object.keys(g.picks); g.res = g.board.map(w => ({ w, real: g.real.includes(w), said: g.said.includes(w), by: voters.filter(p => g.picks[p].includes(w)) }));
      g.earned = 0;
      for (const r of g.res) if (r.real && r.said) { const missed = voters.length ? 1 - r.by.length / voters.length : 0; r.pts = Math.round(missed * 30) * 10; g.earned += r.pts; for (const p of r.by) E.add(p, 100); }
      E.add(who, g.earned); return E.phase('reveal', 13);
    }
    if (n === 'reveal') { if (g.t === Math.floor(g.turns.length / 2) - 1) { g.scoreTitle = 'Halfway through customs'; return E.phase('scores', 7); } return this.turn(E); }
    if (n === 'scores') return this.turn(E);
  },
  tick(E) { const g = E.S.g, ph = E.S.ph; if (ph.name !== 'talk' || g.curve || ph.end - E.now() > 27000) return false; g.curve = E.deal('curves', CURVES, 1)[0]; return true; },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name, me = id === g.turns[g.t];
    if (me && n === 'ready' && m.go) this.next(E);
    else if (me && n === 'talk') {
      if (m.go) return this.next(E);
      if (g.real.includes(m.w)) g.said = m.on ? [...new Set([...g.said, m.w])] : g.said.filter(w => w !== m.w);
    } else if (!me && n === 'guess' && !g.picks[id] && Array.isArray(m.v)) { const v = [...new Set(m.v.map(i => g.board[idx(i)]).filter(Boolean))].slice(0, 3); if (v.length) { g.picks[id] = v; E.done(id); } }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, who = g.turns[g.t], topic = g.topics[g.t];
    if (n === 'ready' || n === 'talk') return { v: 'talk', live: n === 'talk', who, topic, curve: g.curve };
    if (n === 'guess') return { v: 'words', who, title: `What did ${E.P(who).name} smuggle?`, words: g.board.map(w => ({ w })) };
    return { v: 'words', who, open: true, title: g.earned ? `${E.P(who).name} got away with ${g.earned} points` : `${E.P(who).name} got away with nothing`, words: g.res };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name, me = id === g.turns[g.t], name = E.P(g.turns[g.t]).name;
    if (n === 'ready') return me ? { k: 'speak', live: false, topic: g.topics[g.t], real: g.real, bluff: g.bluff, said: [] } : { k: 'wait', title: `${name} is up next`, sub: 'Listen for three words that don’t belong.' };
    if (n === 'talk') return me ? { k: 'speak', live: true, topic: g.topics[g.t], real: g.real, bluff: g.bluff, said: g.said, curve: g.curve } : { k: 'wait', title: `Listen to ${name}`, sub: 'Which words sound a bit too deliberate?' };
    if (n === 'guess') return me ? { k: 'wait', title: 'Look innocent', sub: 'They’re deciding what you smuggled.' } : { k: 'vote', multi: 3, prompt: `Which 3 words did ${name} smuggle?`, opts: g.board.map((w, i) => ({ i, text: w })), btn: 'Accuse' };
    return { k: 'wait', title: me ? `You scored ${g.earned}` : 'Bags open!' };
  },
};

// ───────────────────────── Dial It In ─────────────────────────
const dial = {
  start(E) { const g = E.S.g, n = g.order.length; g.rounds = n <= 4 ? 3 : n <= 7 ? 2 : 1; g.r = 0; },
  set(E) {
    const g = E.S.g; g.grid = E.deal('things', THINGS, g.order.length >= 8 ? 16 : 12); g.scales = E.deal('scales', SCALES, 4);
    const s = E.shuffle(g.grid.map((_, i) => i)); g.secret = {}; g.order.forEach((p, i) => g.secret[p] = s[i]); g.vals = {}; g.taken = []; g.sent = 'Dialed in!';
    E.phase('set', 60, { input: true, need: g.order });
  },
  turn(E) { const g = E.S.g; g.guess = {}; g.sent = 'Guess locked'; const who = g.q[g.t]; E.phase('guess', 30, { input: true, need: E.active().filter(p => p !== who) }); },
  endRound(E) { const g = E.S.g; if (++g.r >= g.rounds) return E.finish(); g.scoreTitle = 'So far…'; E.phase('scores', 7); },
  next(E) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'howto' || n === 'scores') return this.set(E);
    if (n === 'set') { g.q = E.shuffle(Object.keys(g.vals)); g.t = 0; return g.q.length ? this.turn(E) : this.endRound(E); }
    if (n === 'guess') {
      const who = g.q[g.t], a = g.secret[who]; let ok = 0;
      for (const p in g.guess) if (g.guess[p] === a) { ok++; E.add(p, 200); }
      E.add(who, ok * 100); g.ok = ok; return E.phase('reveal', 8);
    }
    if (n === 'reveal') { g.taken.push(g.secret[g.q[g.t]]); return ++g.t < g.q.length ? this.turn(E) : this.endRound(E); }
  },
  act(E, id, m) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'set' && id in g.secret && !g.vals[id] && Array.isArray(m.vals) && m.vals.length === 4) { g.vals[id] = m.vals.map(v => Math.max(0, Math.min(100, Math.round(+v || 0)))); E.done(id); }
    if (n === 'guess' && id !== g.q[g.t] && !(id in g.guess) && g.grid[idx(m.v)] && !g.taken.includes(m.v)) { g.guess[id] = m.v; E.done(id); }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name, grid = g.grid;
    if (n === 'set') return { v: 'board', kick: `Round ${g.r + 1} of ${g.rounds}`, title: 'Rate your secret thing', grid };
    const who = g.q[g.t], base = { v: 'profile', who, scales: g.scales, vals: g.vals[who], grid, taken: g.taken };
    if (n === 'guess') return { ...base, title: `What is ${E.P(who).name} describing?` };
    return { ...base, title: g.ok ? `It was: ${grid[g.secret[who]]}` : `Nobody got it! It was: ${grid[g.secret[who]]}`, answer: g.secret[who], by: grid.map((_, i) => Object.keys(g.guess).filter(p => g.guess[p] === i)) };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name;
    if (n === 'set') return id in g.secret ? { k: 'dials', thing: g.grid[g.secret[id]], scales: g.scales } : { k: 'wait', title: 'Dials are being set', sub: 'You can guess in a moment.' };
    const who = g.q[g.t], name = E.P(who).name;
    if (n === 'guess') return who === id ? { k: 'wait', title: 'That’s yours!', sub: 'Keep a straight face.' } : { k: 'vote', compact: true, prompt: `What is ${name} describing?`, scales: g.scales, vals: g.vals[who], opts: g.grid.map((t, i) => ({ i, text: t, off: g.taken.includes(i) })) };
    return { k: 'wait', title: who === id ? (g.ok ? `${g.ok} got it!` : 'Too mysterious') : g.guess[id] === g.secret[who] ? 'You got it!' : 'Not this time' };
  },
};

// ───────────────────────── Gravy Emergency ─────────────────────────
const DUR = [16, 13, 11], TAPS = 6, KINDS = ['tap', 'tap', 'hold', 'mash', 'rub'], BITE = 150;
const gravy = {
  start(E) { Object.assign(E.S.g, { sh: 0, meter: 60, served: 0, missed: 0, orders: {}, st: {}, kind: {}, fb: {}, oid: 0, log: null, burnt: 0, rule: '', rules: E.deal('rules', RULES, 2), loot: {}, caught: {}, thief: null }); },
  setup(E) {
    const g = E.S.g, n = g.order.length, per = n <= 3 ? 5 : n <= 6 ? 4 : 3;
    const pool = E.shuffle(E.deal('stations', STATIONS, Math.min(STATIONS.length, Math.ceil(n * per / 4))).flat()).slice(0, n * per);
    g.kind = {}; pool.forEach(s => g.kind[s] = KINDS[Math.floor(E.rnd() * KINDS.length)]);
    g.order.forEach((p, i) => g.st[p] = pool.slice(i * per, i * per + per)); g.orders = {}; g.mis = null; g.fb = {}; g.shServed = 0; g.log = null; g.recent = {};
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
    if (n === 'deal') { E.phase('cook', 60); const s = E.now(); g.biteAt = s + 6000; g.misAt = g.sh === 0 ? [s + 33000] : g.sh === 1 ? [s + 18000, s + 42000] : [s + 12000, s + 30000, s + 47000]; for (const p of this.cooks(E)) this.give(E, p); return; }
    if (n === 'cook') {
      g.orders = {}; g.mis = null; g.thief = null;
      if (g.meter <= 0) g.burnt++; else for (const p in g.loot) E.add(p, g.loot[p]); // stolen food only counts if dinner survives
      return E.phase('shiftend', 11);
    }
    if (n === 'shiftend') { if (++g.sh >= 3) return E.finish(); g.meter = Math.max(50, g.meter); return this.setup(E); }
  },
  shift(E, ms) { const g = E.S.g; for (const o of Object.values(g.orders || {})) o.end += ms; if (g.mis) { g.mis.end += ms; g.mis.at += ms; } if (g.thief) g.thief.end += ms; if (g.misAt) g.misAt = g.misAt.map(t => t + ms); },
  tick(E) {
    const g = E.S.g, now = E.now(); if (E.S.ph.name !== 'cook') return false; let ch = false;
    const cooks = this.cooks(E);
    if (g.mis) {
      const ok = cooks.every(p => (g.mis.n[p] || 0) >= TAPS);
      if (ok || now > g.mis.end) {
        this.bump(g, ok ? 8 : -12); this.say(g, ok, ok ? 'Crisis averted!' : 'That could have gone better');
        if (ok) cooks.forEach(p => E.add(p, 50));
        for (const o of Object.values(g.orders)) o.end += now - g.mis.at; g.mis = null; ch = true;
      }
    } else {
      if (g.thief && now > g.thief.end) { this.say(g, false, `The thief got away with the ${g.thief.food}!`); g.thief = null; g.biteAt = now + 5000; ch = true; }
      if (!g.thief && g.misAt[0] && now > g.misAt[0] && E.S.ph.end - now > 9000) { g.misAt.shift(); const m = E.deal('mishaps', MISHAPS, 1)[0]; g.mis = { t: m[0], b: m[1], n: {}, at: now, end: now + 8000, id: ++g.oid }; return true; }
      for (const p of Object.keys(g.orders)) if (!cooks.includes(p)) { delete g.orders[p]; ch = true; }
      for (const p of cooks) {
        const o = g.orders[p];
        if (o && now > o.end) { g.missed++; g.recent[o.s] = now; this.bump(g, -7); this.say(g, false, `Too late: ${o.s}`); delete g.orders[p]; ch = true; }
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
    if (m.mis) { if (g.mis && g.mis.id === m.mis) g.mis.n[id] = Math.min(TAPS, (g.mis.n[id] || 0) + Math.max(1, Math.min(TAPS, m.c | 0))); return; }
    const now = E.now();
    if (m.bite) {
      if (!this.canBite(E) || now < g.biteAt) return;
      const sus = E.shuffle([id, ...E.shuffle(this.cooks(E).filter(p => p !== id)).slice(0, 2)]);
      g.thief = { id: ++g.oid, who: id, sus, food: E.deal('snacks', SNACKS, 1)[0], end: now + 9000, tried: [] }; g.loot[id] = (g.loot[id] || 0) + BITE; this.bump(g, -3); return;
    }
    if (m.who) {
      const t = g.thief; if (!t || t.id !== m.tid || id === t.who || id === m.who || t.tried.includes(id) || !t.sus.includes(m.who)) return;
      t.tried.push(id); const N = E.P(m.who).name;
      if (m.who === t.who) { g.loot[t.who] -= BITE; g.caught[t.who] = (g.caught[t.who] || 0) + 1; E.add(id, 150); this.say(g, true, `Caught! ${N} ate the ${t.food}`, id); g.thief = null; g.biteAt = now + 5000; }
      else { E.add(id, -50); this.say(g, false, `${N} is innocent! How dare you, ${E.P(id).name}`); if (this.cooks(E).every(p => p === t.who || t.tried.includes(p))) t.end = now; }
      return;
    }
    if (g.mis || !g.st[id].includes(m.s)) return;
    const hit = Object.entries(g.orders).find(([, o]) => o.s === m.s); // double taps, and taps that arrive a moment too late, are forgiven
    if (hit) { g.served++; g.shServed++; g.recent[m.s] = now; this.bump(g, 4); E.add(id, 50); E.add(hit[0], 50); delete g.orders[hit[0]]; this.say(g, true, m.s, id); g.fb[id] = { ok: true, s: m.s, id: g.oid }; if (this.cooks(E).includes(hit[0])) this.give(E, hit[0]); }
    else if (now - (g.recent[m.s] || 0) > 1500) { g.recent[m.s] = now; this.bump(g, -3); this.say(g, false, `Nobody asked anyone to ${m.s.toLowerCase()}`, id); g.fb[id] = { ok: false, s: m.s, id: g.oid }; }
  },
  stage(E) {
    const g = E.S.g, n = E.S.ph.name;
    return { v: 'kitchen', step: n, sh: g.sh, meter: g.meter, served: g.served, missed: g.missed, shServed: g.shServed, log: g.log, cooks: g.order, rule: g.rule, thief: g.thief && { id: g.thief.id, food: g.thief.food, sus: g.thief.sus },
      loot: n === 'shiftend' ? Object.entries(g.loot).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) : null, mis: g.mis && { t: g.mis.t, b: g.mis.b, ok: Object.keys(g.mis.n).filter(p => g.mis.n[p] >= TAPS) } };
  },
  pad(E, id) {
    const g = E.S.g, n = E.S.ph.name;
    if (!g.st[id]) return { k: 'wait', title: 'The kitchen is full', sub: 'Shout encouragement. You’re in for the next game.' };
    const st = g.st[id], base = { k: 'cook', st, kinds: st.map(s => g.kind[s]), rule: g.rule, sh: g.sh };
    if (n === 'deal') return { ...base, deal: true };
    if (n === 'cook') {
      const o = g.orders[id], t = g.thief;
      return { ...base, order: o && { id: o.id, s: o.s, d: o.d, left: Math.max(0, Math.round((o.end - (E.S.paused || E.now())))) }, fb: g.fb[id] || null, loot: g.loot[id] || 0, bite: this.canBite(E), solo: this.cooks(E).length < 3,
        thief: t && { id: t.id, food: t.food, me: t.who === id, tried: t.tried.includes(id), sus: t.sus.filter(p => p !== id).map(p => ({ id: p, name: E.P(p).name, av: E.P(p).av })) },
        mis: g.mis && { id: g.mis.id, t: g.mis.t, b: g.mis.b, need: TAPS, got: g.mis.n[id] || 0 } };
    }
    const l = g.loot[id] || 0;
    return { k: 'wait', title: g.meter <= 0 ? 'It burned!' : 'Shift over', sub: l ? (g.meter <= 0 ? `You lose the ${l} points you stole.` : `You kept ${l} stolen points.`) : `${g.shServed} jobs done that shift.` };
  },
  outro(E) { const g = E.S.g, v = g.burnt >= 2 ? 'Dinner was a beautiful disaster' : g.meter >= 85 && !g.burnt ? 'A five-star feast' : g.meter >= 50 ? 'Dinner is served, and it’s good' : 'Edible. Mostly', c = Object.entries(g.caught).sort((a, b) => b[1] - a[1])[0]; return `${v}. ${g.served} jobs done, ${g.missed} missed.${c ? ` Worst thief: ${E.P(c[0]).name}, caught ${c[1] > 1 ? c[1] + ' times' : 'red-handed'}.` : ''}`; },
};
export const MODS = { oneup, stitched, smuggler, dial, gravy };

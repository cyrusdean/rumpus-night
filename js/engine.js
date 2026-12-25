// The referee. Runs only on the host device; everyone else just draws what it says.
import { GAMES, BOTS, COACH, XMAS, THEMED, isFestive } from './content.js';
import { THEMES } from './themes.js';
import { MODS } from './games.js';
import { AV_COUNT } from './avatars.js';

const VER = 3, GRACE = 2500, AWAY = 15000, SWEEP = 60000, MAX = 15;
export const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export class Engine {
  constructor({ code, mirror = false, saved = null, now = Date.now, rnd = Math.random, used = {}, onChange = () => { } }) {
    this.now = now; this.rnd = rnd; this.onChange = onChange; this.last = now();
    this.S = saved || { code, mirror, players: {}, order: [], screen: 'lobby', game: null, theme: 'mix', g: null, assets: {}, used, ph: { name: 'lobby', id: 1, end: 0 }, paused: 0, night: {}, played: [], seq: 0, gid: 0 };
    if (saved) { if (!saved.paused) this.shift(now() - (saved.at || now())); for (const p of Object.values(saved.players)) p.seen = now(); if (saved.ver !== VER && saved.screen !== 'lobby') this.lobby(); } // a game saved by an older version can't be continued
    this.S.ver = VER;
  }
  // ---- helpers for games ----
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // Deals items nobody has seen yet, starting over only when a list runs dry
  deal(name, list, n) {
    const k = x => (typeof x === 'object' ? String(x.t || x[0]) : String(x)); let used = this.S.used[name] || []; if (used.some(x => typeof x === 'number')) used = [];
    let free = list.filter(x => !used.includes(k(x)));
    if (free.length < n) { const all = list.map(k); used = used.filter(x => !all.includes(x)); free = [...free, ...this.shuffle(list.filter(x => !free.includes(x)))]; free = [...free.slice(0, n)]; }
    const got = this.shuffle(free).slice(0, n); this.S.used[name] = [...used, ...got.map(k)]; return got;
  }
  // Deals from the chosen theme. The mixed bag draws on everything; a theme that runs short is topped up from the mixed bag.
  themed(key, base, n) {
    const T = this.packs(), th = T[this.S.theme] && T[this.S.theme][key], fest = isFestive(this.now());
    const mix = () => { const had = new Set(); return Object.keys(T).reduce((a, t) => (t === 'xmas' && !fest ? a : a.concat(T[t][key] || [])), base).filter(x => !had.has(String(x)) && had.add(String(x))); };
    if (!th) return this.deal(key, mix(), n);
    const a = this.deal(key, th, Math.min(n, th.length)); return a.length < n ? this.shuffle([...a, ...this.deal(key, mix().filter(x => !a.some(y => String(y) === String(x))), n - a.length)]) : a;
  }
  packs() { return { ...THEMES, xmas: XMAS }; }
  P(id) { return this.S.players[id] || { id, name: 'Someone', av: 7, score: 0, on: false }; }
  here() { return this.S.order.filter(id => !this.S.players[id].gone); }
  active() { return this.here().filter(id => this.S.players[id].on); }
  add(id, pts) { const p = this.S.players[id]; if (p) p.score = Math.max(0, p.score + Math.round(pts)); }
  phase(name, secs, { input = false, need = null } = {}) {
    this.S.ph = { name, id: this.S.ph.id + 1, end: secs ? this.now() + secs * 1000 : 0, secs: secs || 0, input, need, done: [] };
    const tip = this.S.trial && COACH[this.S.game][name]; if (tip && !this.S.told.includes(name)) { // in a trial round, explain each new step before it starts
      this.S.told.push(name); this.S.hold = { ph: this.S.ph, at: this.now() };
      this.S.ph = { name: 'coach', id: this.S.ph.id + 1, end: this.now() + 30000, secs: 30, input: false, need: this.active().filter(id => !this.S.players[id].bot), done: [], tip, no: this.S.told.length };
    }
  }
  done(id) {
    const ph = this.S.ph; if (!ph.done.includes(id)) ph.done.push(id);
    this.check();
  }
  check() {
    const ph = this.S.ph; if (!ph.need || ph.closing || !ph.done.length) return;
    if (ph.need.every(id => ph.done.includes(id) || !this.P(id).on || this.P(id).gone)) { ph.closing = true; ph.end = (this.S.paused || this.now()) + 700; ph.input = false; }
  }
  asset(id, data) { this.S.assets[id] = data; this.onAsset?.(id); }
  // ---- flow ----
  get mod() { return MODS[this.S.game]; }
  // A trial round plays one round with coaching, wipes the scores and starts the real thing
  trial() { const S = this.S; if (S.screen !== 'game' || S.ph.name !== 'howto') return; if (S.paused) this.resume(); S.trial = true; S.told = []; S.g = { order: S.g.order }; this.mod.start(this); this.mod.next(this); }
  endTrial() { this.phase('trialend', 9); }
  start(game, theme) {
    const S = this.S, G = GAMES[game]; if (!G || S.screen === 'game') return;
    const order = this.active(); if (order.length < G.min) return;
    for (const id of S.order) S.players[id].score = 0;
    S.assets = {}; S.gid++; S.game = game; S.theme = THEMED.includes(game) && this.packs()[theme] ? theme : 'mix'; S.screen = 'game'; S.paused = 0; S.trial = false; S.told = []; S.hold = null;
    S.g = { order: this.shuffle(order) };
    this.mod.start(this); this.phase('howto', 40);
  }
  next() {
    const S = this.S; if (S.screen !== 'game') return; const n = S.ph.name;
    if (n === 'coach') { const h = S.hold, id = S.ph.id + 1; S.hold = null; S.ph = { ...h.ph, id, end: h.ph.secs ? this.now() + h.ph.secs * 1000 : 0 }; this.mod.shift?.(this, this.now() - h.at); return; }
    if (n === 'trialend') { S.trial = false; for (const id of S.order) S.players[id].score = 0; S.assets = {}; S.gid++; S.g = { order: this.shuffle(this.active()) }; if (S.g.order.length < GAMES[S.game].min) return this.lobby(); this.mod.start(this); this.phase('howto', .1); this.mod.next(this); return; }
    if (S.trial && this.mod.over(this)) return this.endTrial();
    this.mod.next(this);
  }
  finish() {
    const S = this.S; if (S.trial) return this.endTrial(); S.screen = 'podium'; if (!S.played.includes(S.game)) S.played.push(S.game);
    const top = Math.max(0, ...S.g.order.map(id => this.P(id).score));
    S.g.champs = top > 0 ? S.g.order.filter(id => this.P(id).score === top) : [];
    for (const id of S.g.champs) S.night[id] = (S.night[id] || 0) + 1;
    this.phase('podium', 0);
  }
  lobby() { const S = this.S; S.screen = 'lobby'; S.game = null; S.g = null; S.assets = {}; S.paused = 0; S.trial = false; S.hold = null; for (const id of S.order.filter(id => S.players[id].bot && S.players[id].gone)) delete S.players[id]; S.order = S.order.filter(id => S.players[id]); this.phase('lobby', 0); }
  shift(ms) {
    const S = this.S; if (!(ms > 0)) return;
    if (S.ph.end) S.ph.end += ms;
    if (S.g && !S.hold) this.mod?.shift?.(this, ms); // while a trial tip is up, the whole wait is added when the step starts
  }
  vip() { const real = a => a.filter(id => !this.S.players[id].bot)[0]; return real(this.active()) || real(this.here()) || null; }
  bots() { return this.here().filter(id => this.S.players[id].bot); }
  addBots(n) {
    const S = this.S, names = this.shuffle(BOTS.names.filter(x => !this.here().some(id => S.players[id].name === x)));
    for (let i = 0; i < n && this.here().length < MAX && names.length; i++) { const id = 'bot' + S.gid + '-' + (++S.seq) + '-' + i; S.players[id] = { id, bot: true, name: names.pop(), av: this.freeAv(Math.floor(this.rnd() * AV_COUNT)), score: 0, on: true, seen: this.now(), acks: [] }; S.order.push(id); }
  }
  freeAv(av) { const taken = this.here().map(id => this.S.players[id].av); for (let i = 0; i < AV_COUNT && taken.includes(av); i++) av = (av + 1) % AV_COUNT; return av; }
  dropBots(n) { for (const id of this.bots().slice(0, n)) { this.S.players[id].gone = true; this.S.players[id].on = false; } if (this.S.screen === 'lobby') this.S.order = this.S.order.filter(id => !(this.S.players[id].bot && this.S.players[id].gone)); this.check(); }
  leave(p) { p.gone = true; p.on = false; }
  // Between games, seats go free a minute after a phone goes quiet, or at once if the same name is back on another phone. A phone that wakes up later rejoins by itself.
  sweep(now) {
    const all = this.here().map(id => this.S.players[id]).filter(p => !p.bot), names = all.filter(p => p.on).map(p => p.name.toLowerCase()); let ch = false;
    for (const p of all) if (!p.on && (now - p.seen > SWEEP || names.includes(p.name.toLowerCase()))) { this.leave(p); ch = true; } return ch;
  }
  // ---- input ----
  up(m) {
    if (!m || typeof m.pid !== 'string' || m.t === 'mv') return;
    const S = this.S, now = this.now();
    let p = S.players[m.pid];
    if (p && m.n) { // retried messages must only count once
      p.acks = p.acks || []; if (p.acks.includes(m.n)) { p.seen = now; this.onChange(); return; }
      p.acks.push(m.n); if (p.acks.length > 14) p.acks.shift();
    }
    if (m.t === 'join') {
      const name = clean(m.name, 14) || 'Mystery Guest';
      const twin = this.here().map(id => S.players[id]).find(x => x.id !== m.pid && !x.bot && !x.on && x.name.toLowerCase() === name.toLowerCase()); // the same person back in another browser
      if (twin) { this.leave(twin); if (S.night[twin.id]) { S.night[m.pid] = Math.max(S.night[m.pid] || 0, S.night[twin.id]); delete S.night[twin.id]; } }
      if ((!p || p.gone) && this.here().length >= MAX) { // whoever is here beats an empty seat, and a real person always beats a practice player
        const away = this.here().map(id => S.players[id]).filter(x => !x.on && !x.bot).sort((a, b) => a.seen - b.seen)[0]; if (away) this.leave(away); else this.dropBots(1); if (this.here().length >= MAX) { this.full = { ...(this.full || {}), [m.pid]: now }; return this.onChange(); }
      }
      if (!p) {
        const av = this.freeAv((m.av | 0) % AV_COUNT);
        p = S.players[m.pid] = { id: m.pid, name, av, score: 0, on: true, seen: now, acks: m.n ? [m.n] : [] };
        S.order.push(m.pid);
      } else { p.name = name; if (p.gone) p.av = this.freeAv(p.av); p.gone = p.kicked = false; }
      if (this.full) delete this.full[m.pid];
    }
    if (!p || p.gone) { this.onChange(); return; }
    const was = p.on; p.seen = now; p.on = true; if (!was) this.onChange();
    if (m.t === 'bye') { this.leave(p); this.check(); }
    if (m.t === 'fx' && S.screen === 'game' && !S.paused && S.ph.name !== 'coach' && this.mod.cheer?.(this, m.pid, m.f)) this.onChange();
    if (m.t === 'ctl' && m.pid === this.vip()) this.ctl(m);
    if (m.t === 'act' && S.screen === 'game' && !S.paused && m.k === S.ph.id) { if (S.ph.name === 'coach') this.done(m.pid); else if (S.ph.name !== 'trialend') this.mod.act(this, m.pid, m); }
    if (m.t !== 'hb' && m.t !== 'fx') this.onChange();
  }
  ctl(m) {
    const S = this.S;
    if (m.k && m.k !== S.ph.id && ['skip', 'start', 'trial'].includes(m.c)) return; // a late "skip" must not skip the next screen
    if (m.c === 'start') this.start(m.game, m.theme);
    if (m.c === 'trial') this.trial();
    if (m.c === 'skip' && S.screen === 'game') { if (S.paused) this.resume(); this.next(); }
    if (m.c === 'pause' && S.screen === 'game') S.paused ? this.resume() : (S.paused = this.now());
    if (m.c === 'lobby') this.lobby();
    if (m.c === 'bots' && S.screen === 'lobby') m.count > 0 ? this.addBots(Math.min(MAX - 1, m.count | 0)) : this.dropBots(MAX);
    if (m.c === 'mirror') S.mirror = !S.mirror;
    if (m.c === 'kick' && S.players[m.who]) { this.leave(S.players[m.who]); S.players[m.who].kicked = true; this.check(); }
    this.onChange();
  }
  resume() { const d = this.now() - this.S.paused; this.S.paused = 0; this.shift(d); }
  tick() {
    const S = this.S, now = this.now(), gap = now - this.last; this.last = now;
    if (gap > 4000) { if (!S.paused) this.shift(gap); for (const p of Object.values(S.players)) p.seen += gap; } // host was asleep
    let ch = false;
    for (const id of S.order) { const p = S.players[id]; if (p.bot) { p.seen = now; continue; } if (p.on && now - p.seen > AWAY) { p.on = false; ch = true; } }
    if (ch) this.check(); if (S.screen !== 'game' && this.sweep(now)) ch = true;
    if (S.screen === 'game' && !S.paused) {
      if (!['coach', 'trialend', 'howto'].includes(S.ph.name) && this.mod.tick?.(this)) ch = true;
      const ph = this.S.ph;
      if (ph.end && now >= ph.end + (ph.input ? GRACE : 0)) { this.next(); ch = true; }
    }
    if (ch) this.onChange();
  }
  // ---- output ----
  view() {
    const S = this.S, now = S.paused || this.now(), ph = S.ph, pads = {}, acks = {};
    const vip = this.vip();
    for (const id of this.here()) { if (S.players[id].bot) continue; pads[id] = this.pad(id); acks[id] = S.players[id].acks || []; }
    S.seq = Math.max(S.seq + 1, this.now());
    return {
      seq: S.seq, code: S.code, mirror: S.mirror, screen: S.screen, game: S.game, trial: !!S.trial, vip, paused: !!S.paused,
      timer: { id: ph.id, left: ph.end ? Math.max(0, ph.end - now) : null, secs: ph.secs || 0, closing: !!ph.closing },
      players: this.here().map(id => { const p = S.players[id]; return { id, name: p.name, av: p.av, score: p.score, on: p.on, bot: p.bot, crowns: S.night[id] || 0 }; }),
      stage: this.stage(), pads, acks, full: Object.keys(this.full || {}).filter(id => this.now() - this.full[id] < 5000 && !(S.players[id] && !S.players[id].gone)), kicked: S.order.filter(id => S.players[id].kicked),
    };
  }
  stage() {
    const S = this.S, ph = S.ph;
    const wait = ph.need ? { need: ph.need.filter(id => !this.P(id).gone), done: ph.done } : {};
    if (S.screen === 'lobby') return { v: 'lobby', played: S.played };
    if (S.screen === 'podium') return { v: 'podium', champs: S.g.champs, order: this.ranked(), note: this.mod.outro?.(this) || '', ...(this.mod.awards?.(this) || {}) };
    if (ph.name === 'howto') return { v: 'howto', game: S.game, theme: THEMED.includes(S.game) ? (S.theme === 'mix' ? 'Mixed Bag' : this.packs()[S.theme].name) : '' };
    if (ph.name === 'coach') return { v: 'coach', no: ph.no, title: ph.tip[0], text: ph.tip[1], ...wait };
    if (ph.name === 'trialend') return { v: 'coach', end: true, title: 'That’s the whole game!', text: 'Trial over. The scores go back to zero, and the real one starts now.' };
    if (ph.name === 'scores') return { v: 'scores', order: this.ranked(), title: S.g.scoreTitle || 'So far…' };
    return { ...wait, ...this.mod.stage(this) };
  }
  // Turns { player: number } into one award for whoever has the most
  most(t, map, d) { const e = Object.entries(map || {}).filter(([id, v]) => v > 0 && this.S.players[id] && !this.S.players[id].gone).sort((a, b) => b[1] - a[1])[0]; return e ? { t, id: e[0], d: d(e[1]) } : null; }
  ranked() { return this.here().filter(id => this.S.g.order.includes(id) || this.P(id).score > 0).sort((a, b) => this.P(b).score - this.P(a).score); }
  pad(id) {
    const S = this.S, ph = S.ph;
    if (S.screen === 'lobby') return { k: 'lobby' };
    if (S.screen === 'podium') return { k: 'podium' };
    if (ph.name === 'howto') return { k: 'howto', game: S.game };
    if (ph.name === 'trialend') return { k: 'wait', title: 'Trial over', sub: 'Now for real. Everyone starts from zero.' };
    if (ph.name === 'scores') return { k: 'wait', title: 'Scores are in' };
    if (ph.need && ph.done.includes(id)) return { k: 'wait', title: ph.name === 'coach' ? 'Ready!' : this.S.g.sent || 'Got it!', sub: 'Waiting for the others.', sent: true };
    if (ph.name === 'coach') return { k: 'coach', no: ph.no, title: ph.tip[0], text: ph.tip[1] };
    return this.mod.pad(this, id) || { k: 'wait', title: 'Sit tight' };
  }
}

// The referee. Runs only on the host device; everyone else just draws what it says.
import { GAMES } from './content.js';
import { MODS } from './games.js';
import { AV_COUNT } from './avatars.js';

const VER = 2, GRACE = 2500, AWAY = 15000, MAX = 10;
export const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export class Engine {
  constructor({ code, mirror = false, saved = null, now = Date.now, rnd = Math.random, used = {}, onChange = () => { } }) {
    this.now = now; this.rnd = rnd; this.onChange = onChange; this.last = now();
    this.S = saved || { code, mirror, players: {}, order: [], screen: 'lobby', game: null, g: null, assets: {}, used, ph: { name: 'lobby', id: 1, end: 0 }, paused: 0, night: {}, played: [], seq: 0, gid: 0 };
    if (saved) { this.shift(now() - (saved.at || now())); for (const p of Object.values(saved.players)) p.seen = now(); if (saved.ver !== VER && saved.screen !== 'lobby') this.lobby(); } // a game saved by an older version can't be continued
    this.S.ver = VER;
  }
  // ---- helpers for games ----
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  deal(name, list, n) {
    let used = this.S.used[name] || [];
    let free = list.map((_, i) => i).filter(i => !used.includes(i));
    if (free.length < n) { used = []; free = list.map((_, i) => i); }
    const got = this.shuffle(free).slice(0, n);
    this.S.used[name] = [...used, ...got];
    return got.map(i => list[i]);
  }
  P(id) { return this.S.players[id] || { id, name: 'Someone', av: 7, score: 0, on: false }; }
  here() { return this.S.order.filter(id => !this.S.players[id].gone); }
  active() { return this.here().filter(id => this.S.players[id].on); }
  add(id, pts) { const p = this.S.players[id]; if (p) p.score = Math.max(0, p.score + Math.round(pts)); }
  phase(name, secs, { input = false, need = null } = {}) {
    this.S.ph = { name, id: this.S.ph.id + 1, end: secs ? this.now() + secs * 1000 : 0, secs: secs || 0, input, need, done: [] };
  }
  done(id) {
    const ph = this.S.ph; if (!ph.done.includes(id)) ph.done.push(id);
    this.check();
  }
  check() {
    const ph = this.S.ph; if (!ph.need || ph.closing || !ph.done.length) return;
    if (ph.need.every(id => ph.done.includes(id) || !this.P(id).on || this.P(id).gone)) { ph.closing = true; ph.end = this.now() + 700; ph.input = false; }
  }
  asset(id, data) { this.S.assets[id] = data; this.onAsset?.(id); }
  // ---- flow ----
  get mod() { return MODS[this.S.game]; }
  start(game) {
    const S = this.S, G = GAMES[game]; if (!G || S.screen === 'game') return;
    const order = this.active(); if (order.length < G.min) return;
    for (const id of S.order) S.players[id].score = 0;
    S.assets = {}; S.gid++; S.game = game; S.screen = 'game'; S.paused = 0;
    S.g = { order: this.shuffle(order) };
    this.mod.start(this); this.phase('howto', 16);
  }
  next() {
    const S = this.S; if (S.screen !== 'game') return;
    this.mod.next(this);
  }
  finish() {
    const S = this.S; S.screen = 'podium'; if (!S.played.includes(S.game)) S.played.push(S.game);
    const top = Math.max(0, ...S.g.order.map(id => this.P(id).score));
    S.g.champs = top > 0 ? S.g.order.filter(id => this.P(id).score === top) : [];
    for (const id of S.g.champs) S.night[id] = (S.night[id] || 0) + 1;
    this.phase('podium', 0);
  }
  lobby() { const S = this.S; S.screen = 'lobby'; S.game = null; S.g = null; S.assets = {}; S.paused = 0; this.phase('lobby', 0); }
  shift(ms) {
    const S = this.S; if (!(ms > 0)) return;
    if (S.ph.end) S.ph.end += ms;
    if (S.g) this.mod?.shift?.(this, ms);
  }
  vip() { return this.active()[0] || this.here()[0] || null; }
  // ---- input ----
  up(m) {
    if (!m || typeof m.pid !== 'string') return;
    const S = this.S, now = this.now();
    let p = S.players[m.pid];
    if (p && m.n) { // retried messages must only count once
      p.acks = p.acks || []; if (p.acks.includes(m.n)) { p.seen = now; this.onChange(); return; }
      p.acks.push(m.n); if (p.acks.length > 14) p.acks.shift();
    }
    if (m.t === 'join') {
      const name = clean(m.name, 14) || 'Mystery Guest';
      if (!p) {
        if (this.here().length >= MAX) { this.full = { ...(this.full || {}), [m.pid]: now }; return this.onChange(); }
        const taken = this.here().map(id => S.players[id].av); let av = (m.av | 0) % AV_COUNT;
        for (let i = 0; i < AV_COUNT && taken.includes(av); i++) av = (av + 1) % AV_COUNT;
        p = S.players[m.pid] = { id: m.pid, name, av, score: 0, on: true, seen: now, acks: m.n ? [m.n] : [] };
        S.order.push(m.pid);
      } else { p.name = name; p.gone = false; }
    }
    if (!p || p.gone) { this.onChange(); return; }
    const was = p.on; p.seen = now; p.on = true; if (!was) this.onChange();
    if (m.t === 'bye') { p.on = false; p.seen = 0; this.check(); }
    if (m.t === 'ctl' && m.pid === this.vip()) this.ctl(m);
    if (m.t === 'act' && S.screen === 'game' && !S.paused && m.k === S.ph.id) this.mod.act(this, m.pid, m);
    if (m.t !== 'hb') this.onChange();
  }
  ctl(m) {
    const S = this.S;
    if (m.k && m.k !== S.ph.id && ['skip', 'start'].includes(m.c)) return; // a late "skip" must not skip the next screen
    if (m.c === 'start') this.start(m.game);
    if (m.c === 'skip' && S.screen === 'game') { if (S.paused) this.resume(); this.next(); }
    if (m.c === 'pause' && S.screen === 'game') S.paused ? this.resume() : (S.paused = this.now());
    if (m.c === 'lobby') this.lobby();
    if (m.c === 'mirror') S.mirror = !S.mirror;
    if (m.c === 'kick' && S.players[m.who]) { S.players[m.who].gone = true; S.players[m.who].on = false; this.check(); }
    this.onChange();
  }
  resume() { const d = this.now() - this.S.paused; this.S.paused = 0; this.shift(d); }
  tick() {
    const S = this.S, now = this.now(), gap = now - this.last; this.last = now;
    if (gap > 4000) { if (!S.paused) this.shift(gap); for (const p of Object.values(S.players)) p.seen += gap; } // host was asleep
    let ch = false;
    for (const id of S.order) { const p = S.players[id]; if (p.on && now - p.seen > AWAY) { p.on = false; ch = true; } }
    if (ch) this.check();
    if (S.screen === 'game' && !S.paused) {
      if (this.mod.tick?.(this)) ch = true;
      const ph = this.S.ph;
      if (ph.end && now >= ph.end + (ph.input ? GRACE : 0)) { this.next(); ch = true; }
    }
    if (ch) this.onChange();
  }
  // ---- output ----
  view() {
    const S = this.S, now = S.paused || this.now(), ph = S.ph, pads = {}, acks = {};
    const vip = this.vip();
    for (const id of this.here()) { pads[id] = this.pad(id); acks[id] = S.players[id].acks || []; }
    S.seq = Math.max(S.seq + 1, this.now());
    return {
      seq: S.seq, code: S.code, mirror: S.mirror, screen: S.screen, game: S.game, vip, paused: !!S.paused,
      timer: { id: ph.id, left: ph.end ? Math.max(0, ph.end - now) : null, secs: ph.secs || 0, closing: !!ph.closing },
      players: this.here().map(id => { const p = S.players[id]; return { id, name: p.name, av: p.av, score: p.score, on: p.on, crowns: S.night[id] || 0 }; }),
      stage: this.stage(), pads, acks, full: Object.keys(this.full || {}).filter(id => !S.players[id]),
    };
  }
  stage() {
    const S = this.S, ph = S.ph;
    const wait = ph.need ? { need: ph.need.filter(id => !this.P(id).gone), done: ph.done } : {};
    if (S.screen === 'lobby') return { v: 'lobby', played: S.played };
    if (S.screen === 'podium') return { v: 'podium', champs: S.g.champs, order: this.ranked(), note: this.mod.outro?.(this) || '' };
    if (ph.name === 'howto') return { v: 'howto', game: S.game };
    if (ph.name === 'scores') return { v: 'scores', order: this.ranked(), title: S.g.scoreTitle || 'So far…' };
    return { ...wait, ...this.mod.stage(this) };
  }
  ranked() { return this.here().filter(id => this.S.g.order.includes(id) || this.P(id).score > 0).sort((a, b) => this.P(b).score - this.P(a).score); }
  pad(id) {
    const S = this.S, ph = S.ph;
    if (S.screen === 'lobby') return { k: 'lobby' };
    if (S.screen === 'podium') return { k: 'podium' };
    if (ph.name === 'howto') return { k: 'howto', game: S.game };
    if (ph.name === 'scores') return { k: 'wait', title: 'Scores are in' };
    if (ph.need && ph.done.includes(id)) return { k: 'wait', title: this.S.g.sent || 'Got it!', sub: 'Waiting for the others.', sent: true };
    return this.mod.pad(this, id) || { k: 'wait', title: 'Sit tight' };
  }
}

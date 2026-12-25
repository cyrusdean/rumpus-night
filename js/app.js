import { Engine, clean } from './engine.js';
import { Link, rid } from './net.js';
import { GAMES, isFestive } from './content.js';
import { avatar, avColor, setHats, AV_COUNT } from './avatars.js';
import { renderStage, esc } from './stage.js';
import { mountPad } from './pad.js';
import { sfx, unlock, setSound, music, setMusic, duck, isUnlocked } from './sfx.js';
import { Bots } from './bots.js';
import { REACT, EMOTE, splat, mascot } from './art.js';
import { script, speak, setVoice, unlockVoice, hush, hasVoice } from './voice.js';

const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev', FEST = isFestive(Date.now()); setHats(FEST);

const Q = new URLSearchParams(location.search), $ = (s, e = document) => e.querySelector(s), root = $('#app');
const local = Q.get('net') === 'local';
const store = { get(k, d = null) { try { const v = JSON.parse(localStorage.getItem('rn.' + k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rn.' + k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { localStorage.removeItem('rn.' + k); } catch (e) { } } };
const LET = 'BCDFGHJKLMNPQRSTVWXZ', newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).map(x => LET[x % 20]).join('');
const okCode = c => /^[A-Z]{4}$/.test(c || '');
const base = location.origin + location.pathname.replace(/(tv\/)?(index\.html)?$/, ''), extra = local ? '&net=local' : '';
const go = q => { location.href = base + q; };
let pid = Q.get('pid') || store.get('pid'); if (!pid) { pid = rid(12); store.set('pid', pid); }
const wake = () => { unlock(); unlockVoice(); }; ['pointerdown', 'pointerup', 'keydown', 'click'].forEach(e => document.addEventListener(e, wake, true));

let lock; const awake = () => { try { if (navigator.wakeLock && document.visibilityState === 'visible' && (!lock || lock.released)) navigator.wakeLock.request('screen').then(l => { lock = l; }, () => { }); } catch (e) { } };
document.addEventListener('pointerdown', awake);

// ───── Host: owns the game ─────
class Host {
  constructor(code, saved, mirror, onView) {
    this.onView = onView; this.dirty = true; this.lastSend = 0; this.lastSave = 0; this.need = new Set(); this.bots = new Bots(); this.botAt = 0; this.moves = []; this.world = false; this.watch = 0; this.fxAt = {};
    this.E = new Engine({ code, mirror, saved, used: store.get('used', {}), onChange: () => { this.dirty = true; } });
    this.E.onAsset = id => this.need.add(id);
    this.link = new Link(code, 'host', m => this.up(m), (n, fresh) => { this.dirty = true; this.links = n; });
    // A worker clock keeps the game moving when a laptop tab is in the background.
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},100)']))); w.onmessage = () => this.loop(); } catch (e) { setInterval(() => this.loop(), 100); }
    window.addEventListener('pagehide', () => this.save());
  }
  up(m) { if (!m) return; if (m.t === 'need') { (m.ids || []).slice(0, 60).forEach(i => { if (this.E.S.assets[i]) this.need.add(i); }); return; } if (m.t === 'hello') { if (m.w) this.watch = Date.now(); this.dirty = true; return; }
    if (m.t === 'mv') { if (this.E.S.players[m.pid]) { this.moves.push({ id: m.pid, x: m.x, y: m.y, j: m.j }); this.E.S.players[m.pid].seen = Date.now(); } return; }
    if (m.t === 'fx') { const now = Date.now(), p = this.E.S.players[m.pid]; if (!p || p.gone || now - (this.fxAt[m.pid] || 0) < 250) return; this.fxAt[m.pid] = now; const f = { t: 'fx', id: m.pid, f: Math.abs(m.f | 0) % 12 }; this.onView(f); if (this.watching() || this.E.S.mirror) this.link.send(f); }
    this.E.up(m); }
  watching() { return Date.now() - this.watch < 12000; }
  loop() {
    const now = Date.now(); this.E.tick(); if (now - this.botAt > 150) { this.botAt = now; this.bots.step(this.E, m => this.up(m)); }
    if (this.moves.length && now - (this.mvAt || 0) > 45) { this.mvAt = now; const m = { t: 'mv', l: this.moves }; this.moves = []; this.onView(m); if (this.watching()) this.link.send(m); }
    if (this.need.size) { for (const id of this.need) { const d = this.E.S.assets[id]; if (d) { const m = { t: 'asset', id, d }; this.link.send(m); this.onView(m); } } this.need.clear(); }
    if ((this.dirty && now - this.lastSend > 90) || now - this.lastSend > 2500) {
      if (this.dirty && now - this.lastSave > 900) this.save(); this.dirty = false; this.lastSend = now;
      const m = { t: 'state', s: Object.assign(this.E.view(), { b: BUILD, world: this.world || this.watching() }) }; this.link.send(m); this.onView(m);
    }
  }
  save() { this.lastSave = Date.now(); this.E.S.at = Date.now(); store.set('host', this.E.S); store.set('used', this.E.S.used); }
}
const savedHost = code => { const s = store.get('host'); return s && s.at && Date.now() - s.at < 4 * 3600e3 && (!code || s.code === code) ? s : null; };

// ───── Client: any phone or screen that shows the game ─────
class Client {
  constructor(send, onUpdate) { Object.assign(this, { send, onUpdate, q: [], assets: {}, s: null, last: 0, end: 0, tid: -1, heard: 0 }); setInterval(() => this.pump(), 300); }
  recv(m) {
    if (m.t === 'asset') { this.assets[m.id] = m.d; this.onUpdate('asset'); return; }
    if (m.t === 'fx' || m.t === 'mv') { this.onFx && this.onFx(m); return; }
    if (m.t !== 'state' || m.s.seq <= this.last) return;
    const s = m.s, now = Date.now(); this.last = s.seq; this.heard = now;
    if (s.timer.left === null) this.end = 0; else { const e = now + s.timer.left; if (s.timer.id !== this.tid || s.paused || !this.end || Math.abs(e - this.end) > 800) this.end = e; } this.tid = s.timer.id;
    const ack = s.acks[pid] || []; this.q = this.q.filter(x => !ack.includes(x.m.n) && !(x.m.t === 'act' && x.m.k !== s.timer.id));
    if (s.screen === 'lobby') this.assets = {};
    this.s = s; this.onUpdate('state');
  }
  post(m, ttl = 60000) { m = Object.assign({}, m, { pid, n: rid(8) }); const x = { m, at: Date.now(), till: Date.now() + ttl }; this.q.push(x); this.send(m); }
  act(d) { const f = d.fast; delete d.fast; this.post(Object.assign({ t: 'act' }, d), f ? 3000 : 60000); }
  ctl(d) { this.post(Object.assign({ t: 'ctl' }, d), 8000); }
  mv(d) { this.send(Object.assign({ t: 'mv', pid }, d)); }
  fx(f) { this.send({ t: 'fx', pid, f }); }
  pump() {
    const now = Date.now(); this.q = this.q.filter(x => x.till > now);
    for (const x of this.q) if (now - x.at > 1100) { x.at = now; this.send(x.m); }
    if (this.s && now - (this.askAt || 0) > 1300) {
      const w = [], st = this.s.stage, p = this.s.pads[pid] || {}, a = x => x && x.forEach(i => { if (i && !this.assets[i]) w.push(i); });
      a(st.parts); (st.items || []).forEach(i => a(i.parts)); a(p.art); a([p.seam]); (p.opts || []).forEach(o => a(o.art));
      if (w.length) { this.askAt = now; this.send({ t: 'need', pid, ids: w }); }
    }
  }
  left() { return !this.end ? null : this.s.paused ? this.s.timer.left : Math.max(0, this.end - Date.now()); }
}

// ───── Stage painter with auto-fit ─────
const qrCache = {};
function qr(url) { if (!qrCache[url]) { const q = qrcode(0, 'M'); q.addData(url); q.make(); qrCache[url] = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } return qrCache[url]; }
class Painter {
  constructor(el, big) { this.el = el; this.big = big; this.sig = ''; this.key = ''; if (big) window.addEventListener('resize', () => this.fit()); }
  paint(c, force) {
    const s = c.s, sig = JSON.stringify([s.stage, s.game, s.players, s.vip]); if (sig === this.sig && !force) return; this.sig = sig;
    const key = s.stage.v + s.timer.id, fresh = key !== this.key; this.key = key;
    this.el.className = `stage v-${s.stage.v} ${fresh ? 'enter' : ''} ${this.big ? 'bigstage' : 'ministage'}`;
    this.el.innerHTML = renderStage(s, s.stage, c.assets, this.big);
    const h = $('[data-qr]', this.el); if (h) h.innerHTML = qr(base + '?r=' + s.code + extra);
    if (this.big) this.fit();
  }
  fit() {
    const e = this.el, tv = e.parentNode; tv.style.fontSize = Math.min(innerWidth * .0156, innerHeight * .0278) + 'px'; let k = 1; e.style.fontSize = '1em';
    for (let i = 0; i < 12 && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2); i++) { k *= .95; e.style.fontSize = k + 'em'; } this.k = k;
  }
}
// The row of players along the bottom of the TV. It keeps its elements so scores can count up and hops can finish.
class Strip {
  constructor(el) { this.el = el; this.m = {}; }
  update(s) {
    const st = s.stage, ids = s.players.map(p => p.id); this.el.classList.toggle('many', ids.length > 7); this.el.classList.toggle('xl', ids.length > 10);
    for (const id in this.m) if (!ids.includes(id)) { this.m[id].e.remove(); delete this.m[id]; }
    const top = Math.max(...s.players.map(p => p.score));
    s.players.forEach(p => {
      let o = this.m[p.id]; if (!o || o.key !== p.av + p.name) { if (o) o.e.remove(); const e = document.createElement('div'); e.innerHTML = `<div class="pic"><svg class="crownlet" viewBox="0 0 60 36"><path d="M4 32 2 8l15 11L30 2l13 17L58 8l-2 24Z" fill="#FFD447" stroke="#1C1A17" stroke-width="4" stroke-linejoin="round"/></svg>${avatar(p.av)}</div><b>${esc(p.name)}</b><em></em>`; e.style.setProperty('--c', avColor(p.av)); this.el.appendChild(e); o = this.m[p.id] = { e, key: p.av + p.name, score: p.score, shown: p.score }; }
      const need = st.need && st.need.includes(p.id), done = need && st.done.includes(p.id);
      o.e.className = `pl ${p.on ? '' : 'off'} ${need ? (done ? 'done' : 'todo') : ''} ${st.crown === p.id ? 'crowned' : ''} ${st.who === p.id && typeof st.who === 'string' ? 'turn' : ''} ${top > 0 && p.score === top ? 'lead' : ''}`;
      if (p.score !== o.score) { const d = p.score - o.score; o.score = p.score; if (s.screen === 'game' && d) { const x = document.createElement('i'); x.className = 'plus' + (d < 0 ? ' neg' : ''); x.textContent = (d > 0 ? '+' : '−') + Math.abs(d); o.e.appendChild(x); setTimeout(() => x.remove(), 1900); if (d > 0) this.coin = true; } }
      const em = $('em', o.e); if (em.textContent !== String(o.shown)) em.textContent = o.shown;
    });
    if (this.coin) { this.coin = false; sfx.coins(); } clearInterval(this.iv);
    this.iv = setInterval(() => { let busy = false; for (const id in this.m) { const o = this.m[id]; if (o.shown !== o.score) { busy = true; const d = o.score - o.shown; o.shown += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) / 6)); $('em', o.e).textContent = o.shown; } } if (!busy) clearInterval(this.iv); }, 60);
  }
}
// Speech bubbles over the characters: who is still thinking, who is done, reactions, shouted orders
class Bubbles {
  constructor(el, where) { this.el = el; this.where = where; this.m = {}; this.pop = {}; const f = () => { requestAnimationFrame(f); this.place(); }; requestAnimationFrame(f); }
  say(id, html, ms) { this.pop[id] = { html, till: Date.now() + ms }; this.draw(id); }
  set(want) { this.want = want; for (const id of Object.keys(this.m)) if (!(id in want)) this.draw(id); for (const id in want) this.draw(id); }
  draw(id) { const p = this.pop[id], live = p && p.till > Date.now(), html = live ? p.html : (this.want || {})[id] || ''; let e = this.m[id]; if (!html) { if (e) { e.remove(); delete this.m[id]; } return; } if (!e) { e = this.m[id] = document.createElement('div'); this.el.appendChild(e); } if (e.h !== html) { e.h = html; e.className = 'bub'; e.innerHTML = '<span>' + html + '</span>'; } }
  place() { const now = Date.now(); for (const id in this.pop) if (this.pop[id].till < now) { delete this.pop[id]; this.draw(id); } for (const id in this.m) { const p = this.where(id), e = this.m[id]; if (!p) { e.style.opacity = 0; continue; } e.style.opacity = 1; e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; } }
}
const DOTS = '<i class="dots"><u></u><u></u><u></u></i>', DONE = ['Done!', 'Nailed it', 'Easy', 'Ready!', 'Ha!', 'Next!', 'All yours'], NOTME = ['Not me!', 'Who, me?', 'I’m full!'];
const pickBy = (a, id, n) => a[(id.split('').reduce((x, c) => x + c.charCodeAt(0), 0) + n) % a.length];
// Reactions thrown from phones
function toss(layer, m, name) {
  if (layer.childNodes.length > 26) return; const e = document.createElement('div'), t = m.f === 3; e.className = t ? 'fx tom' : 'fx'; e.style.left = 6 + Math.random() * 86 + '%'; if (t) e.style.top = 18 + Math.random() * 50 + '%';
  e.innerHTML = t ? `<span class="ball">${REACT[3]}</span><span class="spl">${splat()}</span>` : REACT[m.f] + (name ? `<b>${esc(name)}</b>` : ''); layer.appendChild(e); setTimeout(() => e.remove(), t ? 1900 : 3000); if (t) setTimeout(() => sfx.splat(), 380);
}
const theme = s => { const b = document.body, c = 'c-' + (s && s.game && s.screen !== 'lobby' ? GAMES[s.game].color : 'pine'); if (!b.classList.contains(c)) { b.className = b.className.replace(/\bc-\w+/g, '').trim(); b.classList.add(c); } };
const clock = (c, el) => {
  const l = c.s && c.left(); if (l === null || l === undefined || c.s.timer.secs < 5 || c.s.stage.v === 'podium') { el.classList.remove('on'); return null; }
  const n = Math.ceil(l / 1000); el.classList.add('on'); el.classList.toggle('hot', n <= 5); const t = c.s.paused ? 'II' : String(n); if (el.textContent !== t) el.textContent = t; return n;
};

// ───── The TV ─────
const loadWorld = () => new Promise((ok, no) => { if (window.RumpusWorld) return ok(window.RumpusWorld); const e = document.createElement('script'); e.src = base + 'world.js?v=' + BUILD; e.onload = () => (window.RumpusWorld ? ok(window.RumpusWorld) : no()); e.onerror = no; document.head.appendChild(e); });
function tv(watch) {
  root.innerHTML = `<div class="tv"><div class="bg"><i></i></div><canvas class="world"></canvas><div class="bunting"></div><div class="band"><div class="mascot">${mascot()}</div><p class="cap" hidden></p><span class="trialtag" hidden>Trial round</span><div class="pips"></div></div><main class="stage bigstage"></main><div class="strip"></div><div class="bubs"></div><b class="clock"></b><div class="fxl"></div><div class="wipe"><i></i><i></i><i></i></div><div class="veil" hidden><h1>Paused</h1></div><footer><span class="tvcode"></span><span class="net"></span><button data-wake hidden>Press OK or click to turn on sound</button><button data-voice>Voice on</button><button data-music>Music on</button><button data-snd>Sounds on</button><button data-full>Full screen</button>${watch ? '' : '<button data-new>New room</button>'}</footer></div>`;
  const tvEl = $('.tv'), P = new Painter($('.stage'), true), ck = $('.clock'), strip = new Strip($('.strip')), layer = $('.fxl'), cap = $('.cap'), band = $('.band'); let prev = null, lastN = null, host = null, link = null, world = null, capT = 0;
  const FRAMELESS = ['lobby', 'howto', 'coach', 'podium'];
  // While a round is in play the 3D characters hang out on screen; votes and results use the plain player strip.
  const hangout = st => !!world && (['prompt', 'ask', 'intro', 'talk'].includes(st.v) || (st.v === 'either' && st.truth === undefined) || (st.v === 'kitchen' && st.step !== 'shiftend'));
  const bubbles = new Bubbles($('.bubs'), id => { const h = world && world.head(id); if (h) return [h[0] * innerWidth, h[1] * innerHeight]; const o = strip.m[id]; if (!o || !tvEl.classList.contains('framed') || tvEl.classList.contains('hang')) return null; const b = o.e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.width * .02]; });
  const stateOf = (st, id) => (st.v === 'talk' && st.who === id ? (st.live ? 'talk' : 'todo') : st.need && st.need.includes(id) ? (st.done.includes(id) ? 'done' : 'todo') : '');
  const chat = s => {
    const st = s.stage, w = {}, row = tvEl.classList.contains('hang'); if (s.screen !== 'game' || s.paused) return bubbles.set(w);
    if (st.need && row) for (const id of st.need) w[id] = st.done.includes(id) ? pickBy(DONE, id, s.timer.id) : DOTS;
    if (st.v === 'kitchen') { (st.shouts || []).forEach(x => { w[x.p] = `<b>${esc(x.s)}!</b>`; }); if (st.thief) st.thief.sus.forEach(id => { w[id] = pickBy(NOTME, id, st.thief.id); }); if (st.mis) for (const k in w) delete w[k]; }
    if (st.v === 'talk' && st.live && st.speech && st.speech.length) w[st.who] = `<em>${esc(st.speech[st.speech.length - 1])}</em>`;
    if (st.v === 'talk' && !st.live) w[st.who] = DOTS; bubbles.set(w);
  };
  const c = new Client(m => { host ? host.up(m) : link.send(m); }, why => {
    const s = c.s; if (!s) return; theme(s); const st = s.stage, framed = !FRAMELESS.includes(st.v), turn = !prev || s.timer.id !== prev.timer.id;
    tvEl.classList.toggle('framed', framed); band.hidden = st.v === 'howto' || st.v === 'coach'; document.body.classList.toggle('w-lobby', s.screen === 'lobby'); document.body.classList.toggle('w-podium', s.screen === 'podium');
    if (why === 'state') { if (framed) strip.update(s); const r = st.round || (st.of && st.no ? [st.no - 1, st.of] : null); $('.pips').innerHTML = framed && r ? Array.from({ length: r[1] }, (_, i) => `<i class="${i < r[0] ? 'was' : i === r[0] ? 'now' : ''}"></i>`).join('') : ''; $('.trialtag').hidden = !s.trial; }
    if (world && why === 'state') { world.players(s.players); world.mode(s.screen === 'lobby' ? 'lobby' : s.screen === 'podium' ? 'podium' : hangout(st) ? 'row' : '', st.order || []); const m = {}; s.players.forEach(p => { m[p.id] = stateOf(st, p.id); if (s.screen === 'game') world.label(p.id, `${p.name}  ${p.score}`); }); world.states(m); }
    tvEl.classList.toggle('hang', hangout(st)); if (why === 'state') chat(s);
    P.paint(c, why === 'asset'); if (world && s.screen === 'lobby') { const j = $('.join'), r = j && j.getBoundingClientRect(); if (r && r.width) world.sign(r.right / innerWidth, r.bottom / innerHeight); } $('.veil').hidden = !s.paused; $('.tvcode').textContent = s.screen === 'lobby' ? '' : 'Join with ' + s.code; if ($('[data-new]')) $('[data-new]').hidden = s.screen !== 'lobby';
    if (why !== 'state') return;
    if (prev && turn && ['howto', 'intro', 'scores', 'podium', 'coach'].includes(st.v)) { const w = $('.wipe'); w.classList.remove('run'); void w.offsetWidth; w.classList.add('run'); sfx.wipe(); }
    sounds(s, prev); const l = script(s, prev); if (turn && !l.length && prev) { hush(); hideCap(); } if (l.length) say(l);
    const talking = st.v === 'talk' && st.live; music(s.paused || talking ? null : s.screen === 'lobby' ? 'lobby' : s.screen === 'podium' ? 'podium' : s.game, st.v === 'kitchen' ? (st.meter < 30 ? 1.25 : 1 + st.sh * .08) : 1);
    prev = s;
  });
  const hideCap = () => { cap.hidden = true; band.classList.remove('talking'); clearTimeout(capT); };
  const say = l => { duck(true); speak(l, { onLine: t => { clearTimeout(capT); cap.hidden = !t; cap.textContent = t || ''; band.classList.toggle('talking', !!t); }, onEnd: () => { duck(false); band.classList.remove('talking'); clearTimeout(capT); capT = setTimeout(hideCap, 1600); } }); };
  const nm = id => { const p = c.s && c.s.players.find(p => p.id === id); return p ? p.name : ''; };
  const HI = ['Hi!', 'Hello!', 'Hey, you!', 'Yoo-hoo!', 'Over here!'], WHEE = ['Wheee!', 'Ta-da!', 'Hup!', 'Watch this!'], rand = a => a[Math.floor(Math.random() * a.length)];
  const emote = m => { // emotes belong to the waiting room, where the characters act them out
    if (!world || !c.s || c.s.screen !== 'lobby') return; const k = m.f - 6; world.emote(m.id, k);
    bubbles.say(m.id, k === 0 ? rand(HI) : k === 2 ? rand(WHEE) : `<span class="rx">${EMOTE[k]}</span>`, [1800, 2900, 1300, 1900, 1900, 4800][k]); if (k === 2) sfx.boing(); else if (k !== 5) sfx.pop();
  };
  c.onFx = m => { if (m.t === 'fx' && m.f > 5) emote(m); else if (m.t === 'fx') { if (m.f !== 3 && c.s && c.s.screen !== 'podium') bubbles.say(m.id, `<span class="rx">${REACT[m.f]}</span>`, 1900); if (m.f === 3 || !c.s || c.s.screen === 'podium') toss(layer, m, nm(m.id)); if (world) world.input(m.id, { j: 1 }); } else if (world) m.l.forEach(x => world.input(x.id, x)); };
  const sounds = (s, p) => {
    if (!p) return; if (s.players.length > p.players.length) { sfx.join(); if (s.screen === 'lobby') s.players.filter(x => !p.players.some(y => y.id === x.id)).forEach((x, i) => setTimeout(() => bubbles.say(x.id, pickBy(['Hi!', 'I’m here!', 'Hello!', 'Party time!'], x.id, i), 2600), 900)); }
    const a = s.stage, b = p.stage;
    if (s.timer.id !== p.timer.id) { if (a.v === 'podium') sfx.win(); else if (a.v === 'results' && a.crown && a.crown !== b.crown) sfx.crown(); else if (['results', 'gallery', 'pointed', 'confessed', 'scores'].includes(a.v) || a.open || a.answer !== undefined || a.truth !== undefined) sfx.reveal(); else if (a.v !== 'read') sfx.next(); else sfx.pop(); }
    else if (a.done && b.done && a.done.length > b.done.length) sfx.pop();
    if (a.v === 'kitchen') { if (a.log && (!b.log || a.log.id !== b.log.id)) a.log.ok ? sfx.good() : sfx.bad(); if (a.mis && !b.mis) a.mis.kind === 'freeze' ? sfx.freeze() : sfx.alarm(); if (a.thief && !b.thief) sfx.crunch(); }
    if (a.curve && !b.curve) sfx.alarm(); if (a.stars > (b.stars || 0) && a.live) sfx.star();
  };
  if (Q.get('3d') !== '0') {
    let ok = false; try { ok = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { }
    const off = () => { world = null; document.body.classList.remove('has3d'); $('.world').style.display = 'none'; if (host) { host.world = false; host.dirty = true; } if (c.s) P.paint(c, true); };
    if (ok) loadWorld().then(w => { world = w.createWorld($('.world'), { festive: FEST, onFail: off, onEvent: (t, id) => { if (t === 'star') sfx.star(); else if (t === 'bigstar') { sfx.crown(); toss(layer, { f: 2 }, nm(id) + ' +3'); } else if (t === 'jump') sfx.jump(); else if (t === 'boing' || t === 'bonk') sfx.boing(); } }); window.__world = world; document.body.classList.add('has3d'); if (host) { host.world = true; host.dirty = true; } if (c.s) { c.onUpdate('state'); P.paint(c, true); } }).catch(off);
  }
  if (watch) {
    const hello = () => link.send({ t: 'hello', w: world ? 1 : 0 }); link = new Link(watch, 'player', m => c.recv(m), () => link && hello());
    P.el.innerHTML = `<div class="plain"><h1>Finding room ${esc(watch)}…</h1></div>`; P.fit(); let n = 0; setInterval(() => { if (Date.now() - c.heard > 6000 || (world && ++n % 2 === 0)) hello(); }, 2000);
  } else {
    const fresh = Q.get('new'), saved = fresh ? null : savedHost(); const code = saved ? saved.code : newCode(); if (fresh) history.replaceState(null, '', base + 'tv/' + (local ? '?net=local' : ''));
    host = new Host(code, saved, false, m => c.recv(m)); window.__host = host;
    $('[data-new]').onclick = () => { store.del('host'); host.save = () => { }; location.href = base + 'tv/?new=1' + extra; };
    P.el.addEventListener('click', e => { const b = e.target.closest('[data-start]'); if (b) host.E.ctl({ c: 'start', game: b.dataset.start }); });
  }
  const pref = store.get('tv', { v: true, m: true, s: true }), toggle = (sel, k, name, f) => { const b = $(sel), show = () => { b.textContent = `${name} ${pref[k] ? 'on' : 'off'}`; f(pref[k]); }; b.onclick = () => { pref[k] = !pref[k]; store.set('tv', pref); show(); }; show(); };
  toggle('[data-voice]', 'v', 'Voice', setVoice); toggle('[data-music]', 'm', 'Music', setMusic); toggle('[data-snd]', 's', 'Sounds', setSound); if (!hasVoice()) $('[data-voice]').hidden = true;
  $('[data-full]').onclick = () => { const d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const f = e.requestFullscreen || e.webkitRequestFullscreen; if (f) { const r = f.call(e); r && r.catch && r.catch(() => { }); } } };
  setInterval(() => { const n = clock(c, ck); if (n !== lastN && n !== null && n <= 5 && n > 0 && c.s.stage.v !== 'kitchen') sfx.tick(); lastN = n; $('[data-wake]').hidden = isUnlocked(); const up = host ? host.link.up() : link.up(); $('.net').textContent = up ? (watch && c.heard && Date.now() - c.heard > 9000 ? 'Lost the main screen. Waiting…' : '') : 'Connecting to the internet…'; }, 200);
  awake(); setInterval(awake, 20000);
}

// ───── A phone ─────
function phone(code, prof, hosting) {
  store.set('me', prof); history.replaceState(null, '', base + (hosting ? '?host=' : '?r=') + code + extra + (Q.get('pid') ? '&pid=' + pid : ''));
  root.innerHTML = `<div class="phone"><header class="bar"><span class="id"></span><b class="clock"></b><button class="more" aria-label="Menu">Menu</button></header><p class="warn" hidden></p><section class="pad"></section><section class="stage ministage" hidden></section><div class="fxl"></div><div class="sheet" hidden></div></div>`;
  const padEl = $('.pad'), P = new Painter($('.stage'), false), ck = $('.clock'), warn = $('.warn'), sheet = $('.sheet');
  let inst = null, sig = '', flushed = '', joined = false, host = null, link = null, gone = 0, hid = 0; const born = Date.now();
  padEl.innerHTML = `<div class="wait"><div><h2>Joining ${esc(code)}…</h2></div></div>`;
  const send = m => { host ? host.up(m) : link.send(m); };
  const api = { act: d => c.act(d), ctl: d => c.ctl(d), mv: d => c.mv(d), fx: f => c.fx(f), get assets() { return c.assets; } };
  const c = new Client(send, why => {
    const s = c.s; if (!s) return;
    if (why === 'asset') { inst && inst.asset && inst.asset(); if (!P.el.hidden) P.paint(c, true); return; }
    const me = s.players.find(p => p.id === pid), pad = s.pads[pid];
    if (!me || !pad) { if (s.full.includes(pid) && Date.now() - born > 2000) { quit('That room is full. Fifteen players is the most it can take, but you can watch on another screen.'); } else if (joined && s.kicked && !s.kicked.includes(pid)) { joined = false; join(); } // our seat was freed while this phone was asleep, so take one again
      else if (joined) { gone = gone || Date.now(); if (Date.now() - gone > 3000) quit('You’ve left the room.'); } return; }
    joined = true; gone = 0; theme(s);
    if (!hosting && s.b && s.b !== BUILD && sessionStorage.getItem('rn.b') !== s.b) { sessionStorage.setItem('rn.b', s.b); location.reload(); return; } // the TV was updated, so fetch the matching phone version
    $('.id').innerHTML = `${avatar(me.av)}<b>${esc(me.name)}</b>${s.screen === 'lobby' ? '' : `<em>${me.score}</em>`}`; $('.more').hidden = false;
    const vip = s.vip === pid, k = pad.k === 'wait' ? JSON.stringify(pad) + (pad.keep ? '' : s.timer.id) : [s.timer.id, pad.k, pad.sk, ['howto', 'podium'].includes(pad.k) ? vip : '', pad.live, pad.deal].join();
    const idle = pad.k === 'wait' && !s.mirror && !pad.sent;
    if (k !== sig) { sig = k; inst = mountPad(padEl, s, me, pad, api); if (idle) padEl.insertAdjacentHTML('beforeend', '<p class="look">Watch the TV</p>'); window.scrollTo(0, 0); } else inst.update(s, pad);
    const show = s.mirror && ['wait', 'podium', 'howto', 'lobby'].includes(pad.k) && !(s.screen === 'lobby' && !hosting) && pad.k !== 'howto'; P.el.hidden = !show; if (show) P.paint(c);
    if (!sheet.hidden) menu(true);
  });
  c.onFx = m => { if (m.t === 'fx' && c.s && c.s.mirror && m.id !== pid) { const p = c.s.players.find(p => p.id === m.id); toss($('.fxl'), m, p && p.name); } };
  const quit = msg => { store.del('room'); clearInterval(beat); clearInterval(tick); if (link) link.close(); root.innerHTML = ''; landing(code, msg); };
  const menu = keep => {
    const s = c.s; if (!s) return; const vip = s.vip === pid; sheet.hidden = false;
    const h = `<div><h2>Room ${s.code}</h2>${vip ? `${s.screen === 'game' ? `<button data-c="pause">${s.paused ? 'Resume' : 'Pause the game'}</button><button data-c="skip">Skip ahead</button><button data-c="lobby">End this game</button>` : ''}<button data-c="mirror">${s.mirror ? 'Stop showing the action on phones' : 'No TV? Show the action on phones'}</button>${s.players.some(p => p.bot) && s.screen === 'lobby' ? '<button data-c="bots">Remove practice players</button>' : ''}${s.players.filter(p => p.id !== pid && !p.bot).map(p => `<button class="thin" data-kick="${esc(p.id)}">Remove ${esc(p.name)}</button>`).join('')}` : `<p>${esc((s.players.find(p => p.id === s.vip) || { name: 'Someone' }).name)} can pause, skip or end the game.</p>`}${hosting ? `<p>Your phone is running this game, so keep this page open. To add a TV, open <b>${esc(base.replace(/^https?:\/\//, ''))}tv/?watch=${s.code}</b> on it.</p>` : '<button class="thin" data-leave>Leave the room</button>'}<button class="go" data-close>Close</button></div>`;
    if (keep && sheet.dataset.h === h) return; sheet.dataset.h = h; sheet.innerHTML = h;
  };
  $('.more').onclick = () => menu();
  sheet.onclick = e => { const t = e.target, b = t.closest('button'); if (t === sheet) sheet.hidden = true; if (!b) return; if (b.dataset.c) c.ctl({ c: b.dataset.c, k: c.s.timer.id }); if (b.dataset.kick) c.ctl({ c: 'kick', who: b.dataset.kick }); if (b.dataset.leave !== undefined) { send({ t: 'bye', pid }); return quit('You’ve left the room. Join again any time.'); } sheet.hidden = true; };
  const join = () => c.post({ t: 'join', name: prof.name, av: prof.av }, 20000);
  if (hosting) { host = new Host(code, savedHost(code), true, m => c.recv(m)); window.__host = host; join(); }
  else { link = new Link(code, 'player', m => c.recv(m), (n, fresh) => { if (fresh && !c.q.some(x => x.m.t === 'join')) joined ? send({ t: 'hb', pid }) : join(); else if (fresh) c.q.forEach(x => { x.at = 0; }); }); if (local) setTimeout(join, 30); store.set('room', { code, at: Date.now() }); }
  const beat = setInterval(() => { if (joined) send({ t: 'hb', pid }); else if (!c.q.some(x => x.m.t === 'join')) join(); }, 3000);
  const tick = setInterval(() => {
    clock(c, ck); const now = Date.now();
    if (c.s && inst && !c.s.paused && c.left() === 0 && c.end && flushed !== sig) { flushed = sig; inst.flush(); }
    let w = ''; if (!hosting) { const up = link.up(); if (!up && now - born > 5000) w = 'No connection. Check your Wi‑Fi or mobile signal. Trying again…'; else if (!joined && now - born > 9000) w = `Can’t find room ${code} yet. Check the four letters on the TV.`; else if (joined && now - c.heard > 9000) w = 'Lost touch with the TV. Hang on, this usually fixes itself.'; }
    else if (!host.link.up() && now - born > 5000) w = 'No internet, so other phones can’t reach this game. Trying again…';
    if (warn.textContent !== w) { warn.textContent = w; warn.hidden = !w; if (w && !joined) { const b = document.createElement('button'); b.textContent = 'Change the code'; b.onclick = () => quit(''); warn.appendChild(b); w = warn.textContent; } }
  }, 250);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { hid = Date.now(); return; } awake(); if (Date.now() - hid > 4000 && !local) (host ? host.link : link).kick(); else if (joined) send({ t: 'hb', pid }); });
  awake();
}

// ───── Front door ─────
function landing(code, msg) {
  document.body.className = 'c-pine'; const me = store.get('me', null) || { name: '', av: Math.floor(Math.random() * AV_COUNT) }, room = store.get('room'); if (!code && room && Date.now() - room.at < 3 * 3600e3) code = room.code;
  root.innerHTML = `<div class="door"><div class="bunting"></div><h1 class="logo">Rumpus<br>Night</h1><p class="lead">Six silly games for one room full of people. Your phone is the controller.</p>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
  <form><label>Room code<input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(code || '')}"></label><label>Your name<input name="name" maxlength="14" autocomplete="off" placeholder="Name" value="${esc(me.name)}"></label>
  <fieldset><legend>Pick your face</legend>${Array.from({ length: AV_COUNT }, (_, i) => `<button type="button" data-av="${i}" aria-label="Face ${i + 1}">${avatar(i)}</button>`).join('')}</fieldset><button class="go">Join the room</button><p class="err" role="alert"></p></form>
  <div class="alt"><h2>Starting the party?</h2><p>Open <b>${esc(base.replace(/^https?:\/\//, ''))}tv</b> on your TV or laptop. It makes a room by itself.</p><button data-tv>Use this screen as the TV</button><button data-host>No TV? Run it from this phone</button><button data-watch>Show a room on a second screen</button></div></div>`;
  let av = me.av; const f = $('form'), err = $('.err'), pick = () => root.querySelectorAll('[data-av]').forEach(b => b.classList.toggle('sel', +b.dataset.av === av)); pick();
  root.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { av = +b.dataset.av; pick(); });
  f.code.oninput = () => { f.code.value = f.code.value.toUpperCase().replace(/[^A-Z]/g, ''); if (f.code.value.length === 4 && !f.name.value) f.name.focus(); };
  const prof = () => { const n = clean(f.name.value, 14); if (!n) { err.textContent = 'Type your name first.'; f.name.focus(); return null; } return { name: n, av }; };
  f.onsubmit = e => { e.preventDefault(); if (!okCode(f.code.value)) { err.textContent = 'The room code is the four letters on the TV.'; f.code.focus(); return; } const p = prof(); if (p) phone(f.code.value, p, false); };
  $('[data-tv]').onclick = () => go('tv/' + (local ? '?net=local' : ''));
  $('[data-host]').onclick = () => { const p = prof(); if (p) { const s = savedHost(); phone(s && s.mirror && Date.now() - s.at < 36e5 ? s.code : newCode(), p, true); } };
  $('[data-watch]').onclick = () => { if (!okCode(f.code.value)) { err.textContent = 'Type the room code first, then press this again.'; f.code.focus(); return; } go('tv/?watch=' + f.code.value + extra); };
}

// ───── Which one am I? ─────
const r = (Q.get('r') || '').toUpperCase(), h = (Q.get('host') || '').toUpperCase(), w = (Q.get('watch') || '').toUpperCase(), me = store.get('me'), room = store.get('room');
if (Q.get('pid') && Q.get('name') && okCode(r)) phone(r, { name: Q.get('name'), av: +Q.get('av') || 0 }, false);
else if (okCode(w)) tv(w);
else if (/\/tv\/?(index\.html)?$/.test(location.pathname)) tv(null);
else if (okCode(h) && savedHost(h) && me) phone(h, me, true);
else if (okCode(r) && me && room && room.code === r && Date.now() - room.at < 6 * 3600e3) phone(r, me, false);
else landing(okCode(r) ? r : '');

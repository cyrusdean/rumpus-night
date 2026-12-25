import { Engine, clean } from './engine.js';
import { Link, rid } from './net.js';
import { GAMES } from './content.js';
import { avatar, AV_COUNT } from './avatars.js';
import { renderStage, esc } from './stage.js';
import { mountPad } from './pad.js';
import { sfx, unlock, setSound } from './sfx.js';

const Q = new URLSearchParams(location.search), $ = (s, e = document) => e.querySelector(s), root = $('#app');
const local = Q.get('net') === 'local';
const store = { get(k, d = null) { try { const v = JSON.parse(localStorage.getItem('rn.' + k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rn.' + k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { localStorage.removeItem('rn.' + k); } catch (e) { } } };
const LET = 'BCDFGHJKLMNPQRSTVWXZ', newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).map(x => LET[x % 20]).join('');
const okCode = c => /^[A-Z]{4}$/.test(c || '');
const base = location.origin + location.pathname.replace(/(tv\/)?(index\.html)?$/, ''), extra = local ? '&net=local' : '';
const go = q => { location.href = base + q; };
let pid = Q.get('pid') || store.get('pid'); if (!pid) { pid = rid(12); store.set('pid', pid); }
document.addEventListener('pointerdown', unlock, true); document.addEventListener('keydown', unlock, true);

let lock; const awake = () => { try { if (navigator.wakeLock && document.visibilityState === 'visible' && (!lock || lock.released)) navigator.wakeLock.request('screen').then(l => { lock = l; }, () => { }); } catch (e) { } };
document.addEventListener('pointerdown', awake);

// ───── Host: owns the game ─────
class Host {
  constructor(code, saved, mirror, onView) {
    this.onView = onView; this.dirty = true; this.lastSend = 0; this.lastSave = 0; this.need = new Set();
    this.E = new Engine({ code, mirror, saved, used: store.get('used', {}), onChange: () => { this.dirty = true; } });
    this.E.onAsset = id => this.need.add(id);
    this.link = new Link(code, 'host', m => this.up(m), (n, fresh) => { this.dirty = true; this.links = n; });
    // A worker clock keeps the game moving when a laptop tab is in the background.
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},100)']))); w.onmessage = () => this.loop(); } catch (e) { setInterval(() => this.loop(), 100); }
    window.addEventListener('pagehide', () => this.save());
  }
  up(m) { if (!m) return; if (m.t === 'need') { (m.ids || []).slice(0, 40).forEach(i => { if (this.E.S.assets[i]) this.need.add(i); }); return; } if (m.t === 'hello') { this.dirty = true; return; } this.E.up(m); }
  loop() {
    const now = Date.now(); this.E.tick();
    if (this.need.size) { for (const id of this.need) { const d = this.E.S.assets[id]; if (d) { const m = { t: 'asset', id, d }; this.link.send(m); this.onView(m); } } this.need.clear(); }
    if ((this.dirty && now - this.lastSend > 90) || now - this.lastSend > 2500) {
      if (this.dirty && now - this.lastSave > 900) this.save(); this.dirty = false; this.lastSend = now;
      const m = { t: 'state', s: this.E.view() }; this.link.send(m); this.onView(m);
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
    if (m.t !== 'state' || m.s.seq <= this.last) return;
    const s = m.s, now = Date.now(); this.last = s.seq; this.heard = now;
    if (s.timer.left === null) this.end = 0; else { const e = now + s.timer.left; if (s.timer.id !== this.tid || s.paused || !this.end || Math.abs(e - this.end) > 800) this.end = e; } this.tid = s.timer.id;
    const ack = s.acks[pid] || []; this.q = this.q.filter(x => !ack.includes(x.m.n) && !(x.m.t === 'act' && x.m.k !== s.timer.id));
    if (s.screen === 'lobby') this.assets = {};
    this.s = s; this.onUpdate('state');
  }
  post(m, ttl = 60000) { m = Object.assign({ pid, n: rid(8) }, m); const x = { m, at: Date.now(), till: Date.now() + ttl }; this.q.push(x); this.send(m); }
  act(d) { const f = d.fast; delete d.fast; this.post(Object.assign({ t: 'act' }, d), f ? 3000 : 60000); }
  ctl(d) { this.post(Object.assign({ t: 'ctl' }, d), 8000); }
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
    const e = this.el; let f = Math.min(innerWidth * .0156, innerHeight * .0278); e.style.fontSize = f + 'px';
    for (let i = 0; i < 9 && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2); i++) { f *= .94; e.style.fontSize = f + 'px'; }
  }
}
const theme = s => { document.body.className = 'c-' + (s && s.game && s.screen !== 'lobby' ? GAMES[s.game].color : 'pine'); };
const clock = (c, el) => {
  const l = c.s && c.left(); if (l === null || l === undefined || c.s.timer.secs < 5 || c.s.stage.v === 'podium') { el.classList.remove('on'); return null; }
  const n = Math.ceil(l / 1000); el.classList.add('on'); el.classList.toggle('hot', n <= 5); const t = c.s.paused ? 'II' : String(n); if (el.textContent !== t) el.textContent = t; return n;
};

// ───── The TV ─────
function tv(watch) {
  root.innerHTML = `<div class="tv"><div class="bunting"></div><main class="stage bigstage"></main><b class="clock"></b><div class="veil" hidden><h1>Paused</h1></div><footer><span class="tvcode"></span><span class="net"></span><button data-snd>Sound on</button><button data-full>Full screen</button>${watch ? '' : '<button data-new>New room</button>'}</footer></div>`;
  const P = new Painter($('.stage'), true), ck = $('.clock'); let prev = null, lastN = null, host = null, link = null;
  const c = new Client(m => { host ? host.up(m) : link.send(m); }, why => {
    const s = c.s; if (!s) return; theme(s); P.paint(c, why === 'asset'); $('.veil').hidden = !s.paused; $('.tvcode').textContent = s.screen === 'lobby' ? '' : 'Join with ' + s.code; $('[data-new]') && ($('[data-new]').hidden = s.screen !== 'lobby'); if (why === 'state') { sounds(s, prev); prev = s; }
  });
  const sounds = (s, p) => {
    if (!p) return; if (s.players.length > p.players.length) sfx.join();
    const a = s.stage, b = p.stage;
    if (s.timer.id !== p.timer.id) { a.v === 'podium' ? sfx.win() : ['results', 'gallery', 'words', 'scores'].includes(a.v) || a.answer !== undefined ? sfx.reveal() : sfx.next(); }
    else if (a.done && b.done && a.done.length > b.done.length) sfx.pop();
    if (a.v === 'kitchen' && a.log && (!b.log || a.log.id !== b.log.id)) a.log.ok ? sfx.good() : sfx.bad(); if (a.mis && !b.mis) sfx.alarm(); if (a.thief && !b.thief) sfx.crunch(); if (a.curve && !b.curve) sfx.alarm();
  };
  if (watch) {
    link = new Link(watch, 'player', m => c.recv(m), () => link && link.send({ t: 'hello' }));
    P.el.innerHTML = `<div class="plain"><h1>Finding room ${esc(watch)}…</h1></div>`; P.fit(); setInterval(() => { if (Date.now() - c.heard > 6000) link.send({ t: 'hello' }); }, 2000);
  } else {
    const fresh = Q.get('new'), saved = fresh ? null : savedHost(); const code = saved ? saved.code : newCode(); if (fresh) history.replaceState(null, '', base + 'tv/' + (local ? '?net=local' : ''));
    host = new Host(code, saved, false, m => c.recv(m)); window.__host = host;
    $('[data-new]').onclick = () => { store.del('host'); host.save = () => { }; location.href = base + 'tv/?new=1' + extra; };
    P.el.addEventListener('click', e => { const b = e.target.closest('[data-start]'); if (b) host.E.ctl({ c: 'start', game: b.dataset.start }); });
  }
  let snd = true; $('[data-snd]').onclick = e => { snd = !snd; setSound(snd); e.target.textContent = snd ? 'Sound on' : 'Sound off'; };
  $('[data-full]').onclick = () => { const d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const f = e.requestFullscreen || e.webkitRequestFullscreen; if (f) { const r = f.call(e); r && r.catch && r.catch(() => { }); } } };
  setInterval(() => { const n = clock(c, ck); if (n !== lastN && n !== null && n <= 5 && n > 0 && c.s.stage.v !== 'kitchen') sfx.tick(); lastN = n; const up = host ? host.link.up() : link.up(); $('.net').textContent = up ? (watch && c.heard && Date.now() - c.heard > 9000 ? 'Lost the main screen. Waiting…' : '') : 'Connecting to the internet…'; }, 200);
  awake(); setInterval(awake, 20000);
}

// ───── A phone ─────
function phone(code, prof, hosting) {
  store.set('me', prof); history.replaceState(null, '', base + (hosting ? '?host=' : '?r=') + code + extra + (Q.get('pid') ? '&pid=' + pid : ''));
  root.innerHTML = `<div class="phone"><header class="bar"><span class="id"></span><b class="clock"></b><button class="more" aria-label="Menu">Menu</button></header><p class="warn" hidden></p><section class="pad"></section><section class="stage ministage" hidden></section><div class="sheet" hidden></div></div>`;
  const padEl = $('.pad'), P = new Painter($('.stage'), false), ck = $('.clock'), warn = $('.warn'), sheet = $('.sheet');
  let inst = null, sig = '', flushed = '', joined = false, host = null, link = null, gone = 0, hid = 0; const born = Date.now();
  padEl.innerHTML = `<div class="wait"><div><h2>Joining ${esc(code)}…</h2></div></div>`;
  const send = m => { host ? host.up(m) : link.send(m); };
  const api = { act: d => c.act(d), ctl: d => c.ctl(d), get assets() { return c.assets; } };
  const c = new Client(send, why => {
    const s = c.s; if (!s) return;
    if (why === 'asset') { inst && inst.asset && inst.asset(); if (!P.el.hidden) P.paint(c, true); return; }
    const me = s.players.find(p => p.id === pid), pad = s.pads[pid];
    if (!me || !pad) { if (s.full.includes(pid)) { quit('That room is full. Ten players is the most it can take, but you can watch on another screen.'); } else if (joined) { gone = gone || Date.now(); if (Date.now() - gone > 3000) quit('You’ve left the room.'); } return; }
    joined = true; gone = 0; theme(s);
    $('.id').innerHTML = `${avatar(me.av)}<b>${esc(me.name)}</b>${s.screen === 'lobby' ? '' : `<em>${me.score}</em>`}`; $('.more').hidden = false;
    const vip = s.vip === pid, k = pad.k === 'wait' ? JSON.stringify(pad) + s.timer.id : [s.timer.id, pad.k, ['howto', 'podium'].includes(pad.k) ? vip : '', pad.live, pad.deal].join();
    const idle = pad.k === 'wait' && !s.mirror && !pad.sent;
    if (k !== sig) { sig = k; inst = mountPad(padEl, s, me, pad, api); if (idle) padEl.insertAdjacentHTML('beforeend', '<p class="look">Watch the TV</p>'); window.scrollTo(0, 0); } else inst.update(s, pad);
    const show = s.mirror && ['wait', 'podium', 'howto', 'lobby'].includes(pad.k) && !(s.screen === 'lobby' && !hosting) && pad.k !== 'howto'; P.el.hidden = !show; if (show) P.paint(c);
    if (!sheet.hidden) menu(true);
  });
  const quit = msg => { store.del('room'); clearInterval(beat); clearInterval(tick); if (link) link.close(); root.innerHTML = ''; landing(code, msg); };
  const menu = keep => {
    const s = c.s; if (!s) return; const vip = s.vip === pid; sheet.hidden = false;
    const h = `<div><h2>Room ${s.code}</h2>${vip ? `${s.screen === 'game' ? `<button data-c="pause">${s.paused ? 'Resume' : 'Pause the game'}</button><button data-c="skip">Skip ahead</button><button data-c="lobby">End this game</button>` : ''}<button data-c="mirror">${s.mirror ? 'Stop showing the action on phones' : 'No TV? Show the action on phones'}</button>${s.players.filter(p => p.id !== pid).map(p => `<button class="thin" data-kick="${esc(p.id)}">Remove ${esc(p.name)}</button>`).join('')}` : `<p>${esc((s.players.find(p => p.id === s.vip) || { name: 'Someone' }).name)} can pause, skip or end the game.</p>`}${hosting ? `<p>Your phone is running this game, so keep this page open. To add a TV, open <b>${esc(base.replace(/^https?:\/\//, ''))}tv/?watch=${s.code}</b> on it.</p>` : '<button class="thin" data-leave>Leave the room</button>'}<button class="go" data-close>Close</button></div>`;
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
  root.innerHTML = `<div class="door"><div class="bunting"></div><h1 class="logo">Rumpus<br>Night</h1><p class="lead">Five silly games for one room full of people. Your phone is the controller.</p>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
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

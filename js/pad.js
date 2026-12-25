// The phone as a game controller. One mount per screen; typing and drawing are never wiped by a background update.
import { GAMES, THEMED, XMAS, isFestive } from './content.js';
import { THEMES } from './themes.js';
import { avatar } from './avatars.js';
import { esc, creature, strokes, INKS, WIDTHS } from './stage.js';
import * as Art from './art.js';
import { buzz } from './sfx.js';

const mem = { get(k) { try { return JSON.parse(sessionStorage.getItem('d:' + k)); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem('d:' + k, JSON.stringify(v)); } catch (e) { } } };
const keep = { get(k) { try { return localStorage.getItem('rn.' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('rn.' + k, v); } catch (e) { } } };
// Pictures are decoration: a missing one must never break the controls
const art = (name, ...a) => { try { const f = Art[name], v = typeof f === 'function' ? f(...a) : f; return typeof v === 'string' ? v : ''; } catch (e) { return ''; } };
const picture = sc => (!sc ? '' : Art.scene && Art.scene.length > 1 ? art('scene', sc.i, sc.av) : art('scene', sc));
const reactIcon = i => { const r = (Art.REACT || [])[i]; return typeof r === 'string' ? r : (r && r.svg) || ''; };
const REACT_NAMES = ['Laugh', 'Love it', 'Star', 'Tomato', 'Snore', 'Suspicious'], STAR = 2;
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
const place = (s, id) => 1 + s.players.filter(p => p.score > (s.players.find(x => x.id === id) || { score: 0 }).score).length;
const pop = (b, c = 'popit') => { b.classList.remove(c); void b.offsetWidth; b.classList.add(c); };
// Dials on the guessing screen. A dial that hasn't been revealed yet shows a question mark.
const dials = (scales, vals) => scales.map((x, i) => { const v = vals[i], hid = v === null || v === undefined; return `<div class="pdial ${hid ? 'unk' : ''}"><b>${esc(x[0])}</b><b>${esc(x[1])}</b><div>${hid ? '<u>?</u>' : `<i style="left:${v}%"></i>`}</div></div>`; }).join('');

export function mountPad(el, s, me, pad, api) {
  const out = build(el, s, me, pad, api);
  el.classList.toggle('tall', !(s.mirror && ['wait', 'podium', 'lobby'].includes(pad.k)));
  if (s.trial && s.screen === 'game') el.insertAdjacentHTML('afterbegin', '<p class="ptrial">Trial round. Points don’t count yet</p>');
  return out;
}

function build(el, s, me, pad, api) {
  const k = s.timer.id, key = s.code + k + pad.k + me.id; let sent = false;
  const act = d => api.act(Object.assign({ k }, d));
  const out = { key, flush() { }, update() { }, asset() { } };
  const once = (btn, d) => { if (sent) return; sent = true; buzz(25); act(d); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; } el.classList.add('busy'); };
  const q = x => el.querySelector(x), qa = x => Array.from(el.querySelectorAll(x));
  const isVip = s.vip === me.id, nameOf = (st, id) => (st.players.find(p => p.id === id) || { name: 'Someone' }).name;
  el.className = 'pad p-' + pad.k; el.innerHTML = '';

  if (pad.k === 'lobby') return lobby(el, s, me, api, out);

  if (pad.k === 'howto') {
    const G = GAMES[pad.game], th = s.stage && s.stage.theme;
    el.innerHTML = `<div class="title"><span class="gpic">${art('gameArt', pad.game)}</span><h2 class="big">${G.name}</h2>${th ? `<p class="pill">Theme: ${esc(th)}</p>` : ''}</div><ol class="how">${G.how.map(h => `<li>${h}</li>`).join('')}</ol>` +
      (isVip ? '<div class="dock"><button class="go">Start the game</button><button class="alt2" data-trial>Teach us first: trial round</button></div>' : `<p class="soft">${esc(nameOf(s, s.vip))} will start when everyone’s ready.</p>`);
    if (isVip) {
      const go = d => { if (sent) return; sent = true; buzz(25); qa('.dock button').forEach(b => { b.disabled = true; }); api.ctl(d); setTimeout(() => { sent = false; qa('.dock button').forEach(b => { b.disabled = false; }); }, 4000); };
      q('.go').onclick = () => go({ c: 'skip', k }); q('[data-trial]').onclick = () => go({ c: 'trial', k });
    }
    return out;
  }

  if (pad.k === 'coach') {
    el.innerHTML = `<div class="pcoach"><span class="masc">${art('mascot')}</span><p class="pill">Step ${pad.no || 1}</p><h2>${esc(pad.title)}</h2><p class="tip">${esc(pad.text)}</p></div><div class="dock"><button class="go">Got it</button></div>`;
    q('.go').onclick = () => once(q('.go'), {}); return out;
  }

  if (pad.k === 'podium') {
    const st = s.stage, rank = st.order.indexOf(me.id), won = st.champs.includes(me.id), mine = (st.awards || []).filter(a => a && a.id === me.id);
    el.innerHTML = `<div class="me ${won ? 'won' : ''}">${avatar(me.av, 'huge')}<h2 class="big">${won ? 'You won!' : rank < 0 ? 'Good show' : `You came ${ORD[place(s, me.id) - 1] || 'last'}`}</h2><p class="mypts">${me.score} points</p>${mine.map(a => `<p class="prize"><b>${esc(a.t)}</b>${esc(a.d)}</p>`).join('')}</div>${reacts()}` +
      (isVip ? '<div class="dock"><button class="go">Pick the next game</button></div>' : '<p class="soft">The next game is on its way.</p>');
    wireReacts(false); if (isVip) q('.go').onclick = () => { buzz(25); api.ctl({ c: 'lobby' }); };
    return out;
  }

  if (pad.k === 'write') {
    const box = () => (pad.art ? `<div class="frame">${creature(pad.art, api.assets)}</div>` : ''), hasBlank = pad.prompt.includes('____');
    const stars = '<svg class="starrow" viewBox="0 0 120 24" role="img" aria-label="One star out of five">' + [0, 1, 2, 3, 4].map(i => `<path transform="translate(${i * 24} 0)" d="M12 2l3 6.6 7.200.8-5.400 4.800 1.500 7.100L12 17.700 5.700 21.300l1.500-7.100L1.800 9.400 9 8.600Z" fill="${i ? 'none' : '#FFD447'}" stroke="#1C1A17" stroke-width="2" stroke-linejoin="round"/>`).join('') + '</svg>';
    el.innerHTML = `${pad.tag ? `<p class="pill">${esc(pad.tag)}</p>` : ''}<div class="ask ${pad.prompt.length > 70 ? 'long' : ''}">${pad.stars ? stars : ''}<h2>${esc(pad.prompt).replace('____', '<i class="blank"></i>')}</h2></div>${pad.scene ? `<div class="snap">${picture(pad.scene)}</div>` : ''}<div class="artbox">${box()}</div>
    <form><textarea rows="${pad.max > 40 ? 2 : 1}" maxlength="${pad.max}" placeholder="${esc(pad.ph)}" aria-label="${esc(pad.ph)}" autocomplete="off" enterkeyhint="send"></textarea><div class="under">${pad.dbl ? '<button type="button" class="dblb" data-dbl aria-pressed="false"><b>×2</b><span>Play your Double</span></button>' : ''}<small class="count"></small></div><div class="dock"><button class="go">${esc(pad.btn)}</button></div></form>`;
    const t = q('textarea'), c = q('.count'), bl = q('.blank'), db = q('[data-dbl]'); let dbl = !!(db && mem.get(key + 'x2'));
    const count = () => { c.textContent = `${pad.max - t.value.length} left`; if (hasBlank && bl) { bl.textContent = t.value.trim(); bl.classList.toggle('full', !!t.value.trim()); } };
    const showD = () => { if (!db) return; db.classList.toggle('on', dbl); db.setAttribute('aria-pressed', dbl); db.querySelector('span').textContent = dbl ? 'Double is on!' : 'Play your Double'; }; showD();
    if (db) db.onclick = () => { dbl = !dbl; mem.set(key + 'x2', dbl); buzz(dbl ? [20, 30, 40] : 10); showD(); pop(db); };
    t.value = mem.get(key) || ''; count(); t.oninput = () => { if (/\n/.test(t.value)) t.value = t.value.replace(/\n/g, ' '); mem.set(key, t.value); count(); };
    const go = auto => { const v = t.value.trim(); if (!v) { if (!auto) { t.focus(); pop(q('form'), 'shake'); buzz([30, 30, 30]); } return; } t.blur(); once(q('.go'), dbl ? { text: v, dbl: true } : { text: v }); };
    q('form').onsubmit = e => { e.preventDefault(); go(); }; t.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } };
    out.flush = () => go(true); out.asset = () => { if (pad.art) q('.artbox').innerHTML = box(); }; return out;
  }

  if (pad.k === 'vote') {
    const multi = pad.multi || 1, sel = [], pics = !!pad.opts[0].art, arts = () => qa('[data-art]').forEach(b => { b.innerHTML = creature(pad.opts[b.dataset.art].art, api.assets); });
    const kind = pics ? 'arts' : pad.compact || multi > 1 ? 'two' : pad.opts.length === 2 ? 'duo' : 'list';
    el.innerHTML = `<h2 class="${pad.prompt.length > 60 ? 'long' : ''}">${esc(pad.prompt).replace('____', '<i class="blank"></i>')}</h2><p class="hint2" ${pad.ask ? '' : 'hidden'}>${esc(pad.ask)}</p>${pad.scales ? `<div class="pdials">${dials(pad.scales, pad.vals)}</div>` : ''}<div class="opts ${kind}">${pad.opts.map((o, n) => `<button data-i="${o.i}" ${o.mine || o.off ? 'disabled' : ''}>${o.art ? `<span class="frame" data-art="${n}"></span>` : kind === 'list' ? `<em>${'ABCDEFGHIJKLMNO'[n]}</em>` : ''}<b>${esc(o.text)}</b>${o.mine ? '<small>That’s yours</small>' : ''}</button>`).join('')}</div>${multi > 1 ? `<div class="dock"><button class="go" disabled>Pick ${multi}</button></div>` : ''}`;
    arts(); out.asset = arts; const go = q('.go');
    qa('.opts button').forEach(b => b.onclick = () => {
      if (sent) return; const i = +b.dataset.i;
      if (multi === 1) { b.classList.add('sel'); once(null, { v: i }); return; }
      const at = sel.indexOf(i); if (at >= 0) sel.splice(at, 1); else if (sel.length < multi) sel.push(i); else { pop(go, 'shake'); return; }
      b.classList.toggle('sel', at < 0); buzz(12); go.disabled = sel.length !== multi; go.textContent = sel.length === multi ? pad.btn : `Pick ${multi - sel.length} more`;
    });
    if (go) go.onclick = () => once(go, { v: sel });
    out.flush = () => { if (multi > 1 && sel.length) once(go, { v: sel }); };
    let shown = JSON.stringify(pad.vals);
    out.update = (_, p) => { if (p.k !== 'vote') return; const a = q('.hint2'); if (a.textContent !== (p.ask || '')) { a.textContent = p.ask || ''; a.hidden = !p.ask; if (p.scales) pop(a); } const v = JSON.stringify(p.vals); if (p.scales && v !== shown) { shown = v; q('.pdials').innerHTML = dials(p.scales, p.vals); buzz(15); } };
    return out;
  }

  if (pad.k === 'faces') {
    el.innerHTML = `<h2 class="${pad.prompt.length > 60 ? 'long' : ''}">${esc(pad.prompt)}</h2><p class="hint2">Tap who fits best</p><div class="opts fgrid n${pad.list.length}">${pad.list.map(p => `<button data-who="${esc(p.id)}" class="${p.id === me.id ? 'self' : ''}">${avatar(p.av)}<b>${esc(p.name)}</b>${p.id === me.id ? '<small>Own it: 300</small>' : ''}</button>`).join('')}</div>`;
    qa('[data-who]').forEach(b => b.onclick = () => { if (sent) return; b.classList.add('sel'); once(null, { who: b.dataset.who }); }); return out;
  }

  if (pad.k === 'confess') {
    const v = mem.get(key) || { yes: null, n: null };
    el.innerHTML = `<h2 class="${pad.prompt.length > 60 ? 'long' : ''}">${esc(pad.prompt)}</h2><p class="hint2">Nobody will see what you say</p><div class="yesno"><button data-yes="1">Yes</button><button data-yes="0">No</button></div><div class="howmany"><p class="lbl">How many of the ${pad.n} players will say yes? Count yourself.</p><div class="nums">${Array.from({ length: pad.n + 1 }, (_, i) => `<button data-n="${i}">${i}</button>`).join('')}</div></div><div class="dock"><button class="go" disabled>Lock it in</button></div>`;
    const go = q('.go'), show = () => { qa('[data-yes]').forEach(b => b.classList.toggle('sel', v.yes === (b.dataset.yes === '1'))); qa('[data-n]').forEach(b => b.classList.toggle('sel', v.n === +b.dataset.n)); q('.howmany').classList.toggle('rdy', v.yes !== null); go.disabled = v.yes === null || v.n === null; go.textContent = v.yes === null ? 'Yes or no?' : v.n === null ? 'Now guess how many' : 'Lock it in'; mem.set(key, v); };
    qa('[data-yes]').forEach(b => b.onclick = () => { if (sent) return; v.yes = b.dataset.yes === '1'; buzz(15); show(); });
    qa('[data-n]').forEach(b => b.onclick = () => { if (sent) return; v.n = +b.dataset.n; buzz(15); show(); });
    const send = () => { if (v.yes !== null && v.n !== null) once(go, { yes: v.yes, guess: v.n }); }; go.onclick = send; out.flush = send; show(); return out;
  }

  if (pad.k === 'dials') {
    const v = mem.get(key) || [50, 50, 50, 50];
    el.innerHTML = `<div class="secret"><small>Your secret thing</small><h2>${esc(pad.thing)}</h2></div>${pad.scales.map((x, i) => `<label class="dial"><span><b>${esc(x[0])}</b><b>${esc(x[1])}</b></span><input type="range" min="0" max="100" value="${v[i]}" data-i="${i}" aria-label="${esc(x[0])} to ${esc(x[1])}"></label>`).join('')}<div class="dock"><button class="go">Lock in my dials</button></div>`;
    qa('input').forEach(n => n.oninput = () => { const was = v[n.dataset.i]; v[n.dataset.i] = +n.value; if (Math.floor(was / 10) !== Math.floor(n.value / 10)) buzz(5); mem.set(key, v); });
    const send = () => once(q('.go'), { vals: v }); q('.go').onclick = send; out.flush = send; return out;
  }

  if (pad.k === 'speak') {
    const said = new Set(pad.said); let pick = pad.pick || 0;
    el.innerHTML = (pad.live ? `<p class="pill hot">You’re on!</p><h2>${esc(pad.topic)}</h2><p class="curvep" hidden></p>` : `<p class="lbl first">Pick your topic</p><div class="topics">${pad.topics.map((t, i) => `<button data-topic="${i}">${esc(t)}</button>`).join('')}</div>`) +
      `<p class="lbl">${pad.live ? 'Tap each word once you’ve said it' : 'Smuggle in these three words'}</p><div class="cargo ${pad.live ? 'live' : ''}">${pad.real.map(w => (pad.live ? `<button data-w="${esc(w)}" class="${said.has(w) ? 'sel' : ''}">${esc(w)}</button>` : `<span>${esc(w)}</span>`)).join('')}</div><p class="lbl">Red herrings. Say these to throw them off</p><p class="bluff">${pad.bluff.map(w => `<span>${esc(w)}</span>`).join('')}</p><div class="dock"><button class="go">${pad.live ? 'I’m finished' : 'I’m standing up. Start!'}</button></div>`;
    const show = () => qa('[data-topic]').forEach(b => b.classList.toggle('sel', +b.dataset.topic === pick)); show();
    qa('[data-topic]').forEach(b => b.onclick = () => { if (sent) return; pick = +b.dataset.topic; buzz(15); show(); act({ topic: pick }); });
    qa('[data-w]').forEach(b => b.onclick = () => { const w = b.dataset.w, on = !said.has(w); if (on) said.add(w); else said.delete(w); b.classList.toggle('sel', on); buzz(on ? [15, 20, 25] : 10); act({ w, on }); });
    const cv = (_, p) => { const c = q('.curvep'); if (c && p.curve && c.hidden) { c.hidden = false; c.innerHTML = `<b>Curveball!</b>${esc(p.curve)}`; buzz([60, 40, 60]); } }; cv(s, pad); out.update = cv;
    q('.go').onclick = () => once(q('.go'), pad.live ? { go: 1 } : { topic: pick, go: 1 }); return out;
  }

  if (pad.k === 'draw') return drawPad(el, pad, key, once, api, out);
  if (pad.k === 'cook') return cook(el, s, pad, k, api, out);

  // ── Waiting: your character, your standing, and things to throw at the TV
  const playing = s.screen === 'game', talk = s.stage && s.stage.v === 'talk' && s.stage.live && s.stage.who !== me.id;
  el.innerHTML = `<div class="wait ${pad.sent ? 'sent' : ''}"><span class="guy">${avatar(me.av, 'huge')}${pad.sent ? '<i class="tick">✓</i>' : ''}</span><h2>${esc(pad.title)}</h2>${pad.sub ? `<p>${esc(pad.sub)}</p>` : ''}${playing && !s.trial && me.score > 0 ? `<p class="stand"><b>${ORD[place(s, me.id) - 1] || ''}</b><b>${me.score} points</b></p>` : ''}</div>${playing ? reacts() : ''}`;
  if (playing) wireReacts(talk);
  return out;

  function reacts() { return `<div class="reacts"><p>Throw something at the TV</p><div>${REACT_NAMES.map((n, i) => `<button data-fx="${i}" aria-label="${n}">${reactIcon(i) || n}</button>`).join('')}</div></div>`; }
  function wireReacts(stars) {
    let last = 0, left = stars ? mem.get(key + 'st') : 0; if (stars && left === null) left = 5; const cap = q('.reacts p');
    const lab = () => { if (stars) cap.textContent = left > 0 ? `Great speech? ${left} star${left === 1 ? '' : 's'} left, 10 points each` : 'All your stars are thrown'; }; lab();
    if (stars) q(`[data-fx="${STAR}"]`).classList.add('hotfx');
    qa('[data-fx]').forEach(b => b.onclick = () => {
      const i = +b.dataset.fx, now = Date.now(); pop(b); buzz(12); if (now - last < 410) return; last = now; api.fx(i);
      const f = document.createElement('span'); f.className = 'fly'; f.innerHTML = b.innerHTML; f.style.left = b.offsetLeft + b.offsetWidth / 2 - 20 + 'px'; b.parentNode.appendChild(f); setTimeout(() => f.remove(), 750);
      if (stars && i === STAR && left > 0) { left--; mem.set(key + 'st', left); lab(); if (!left) b.classList.remove('hotfx'); }
    });
  }
}

// ───── Lobby: run around, and (for whoever is in charge) pick a game ─────
function lobby(el, s0, me, api, out) {
  let s = s0, sig = '', theming = null;
  el.innerHTML = '<div class="hello"></div><div class="ctrl" hidden></div><div class="zone"></div><div class="tsheet" hidden></div>';
  const q = x => el.querySelector(x), qa = x => Array.from(el.querySelectorAll(x)), hello = q('.hello'), ctrl = q('.ctrl'), zone = q('.zone'), sheet = q('.tsheet');
  const packs = () => { const a = Object.keys(THEMES).map(id => [id, THEMES[id]]), x = ['xmas', XMAS]; return [['mix', { name: 'Mixed Bag', blurb: 'A bit of everything' }], ...(isFestive(Date.now()) ? [x, ...a] : [...a, x])]; };
  const start = (game, theme) => { buzz([20, 30, 40]); api.ctl({ c: 'start', game, theme, k: s.timer.id }); };
  const closeSheet = () => { theming = null; sheet.hidden = true; sheet.innerHTML = ''; };
  const openSheet = g => {
    theming = g; const last = keep.get('theme'), G = GAMES[g];
    sheet.innerHTML = `<div class="tcard c-${G.color}"><div class="thead"><span class="gpic">${art('gameArt', g)}</span><div><h2>${G.name}</h2><p>Pick a theme to start</p></div></div><div class="themes">${packs().map(([id, t]) => `<button data-theme="${id}" class="${id === last ? 'last' : ''}"><b>${esc(t.name)}</b><small>${esc(t.blurb)}</small>${id === last ? '<em>Last time</em>' : ''}</button>`).join('')}</div><button class="back" data-back>Pick a different game</button></div>`;
    sheet.hidden = false; sheet.scrollTop = 0;
    sheet.onclick = e => { if (e.target === sheet) closeSheet(); }; q('[data-back]').onclick = closeSheet;
    qa('[data-theme]').forEach(b => b.onclick = () => { if (!theming) return; keep.set('theme', b.dataset.theme); b.classList.add('sel'); start(theming, b.dataset.theme); theming = null; setTimeout(() => { if (sheet.isConnected) closeSheet(); }, 4000); });
  };
  const draw = next => {
    s = next; const vip = s.vip === me.id, n = s.players.filter(p => p.on).length, bots = s.players.filter(p => p.bot).length, vn = (s.players.find(p => p.id === s.vip) || { name: 'Someone' }).name;
    if (!!s.world === ctrl.hidden) { ctrl.hidden = !s.world; if (s.world && !ctrl.firstChild) controller(ctrl, api); } // built once, so a drag is never interrupted
    el.classList.toggle('vip', vip);
    const now = JSON.stringify([vip, n, bots, vn, s.world, s.stage.played, me.name, me.av]); if (now === sig) return; sig = now;
    hello.innerHTML = `${avatar(me.av, 'huge')}<div><h2>You’re in, ${esc(me.name)}</h2><p>${vip ? (n < 2 ? 'Waiting for more people to join.' : 'You’re in charge. Pick a game when everyone’s here.') : `${esc(vn)} is choosing the game.`}${s.world ? ' That’s you on the TV!' : ''}</p></div>`;
    if (!vip) { closeSheet(); zone.innerHTML = ''; return; }
    const ok = g => n >= GAMES[g].min, any = Object.keys(GAMES).filter(ok);
    const test = `<div class="testers"><p>${bots ? `${bots} practice player${bots === 1 ? ' is' : 's are'} in the room.` : 'Testing on your own?'}</p>${s.players.length < 15 ? `<button data-bots="3">${bots ? 'Add more' : 'Add practice players'}</button>` : ''}${bots ? '<button data-bots="0">Remove them</button>' : ''}</div>`, few = n < 3; // someone on their own needs practice players before anything else
    zone.innerHTML = `${few ? test : ''}<h3>Pick a game</h3><div class="pick">${Object.keys(GAMES).map(g => { const G = GAMES[g]; return `<button class="gcard c-${G.color}" data-g="${g}" ${ok(g) ? '' : 'disabled'}><span class="gpic">${art('gameArt', g)}</span><b>${G.name}</b><span class="tagl">${G.tag}</span><small>${ok(g) ? G.time : `Needs ${G.min} players`}${s.stage.played.includes(g) ? ', played' : ''}</small></button>`; }).join('')}</div><button class="surprise" data-surprise ${any.length ? '' : 'disabled'}>Surprise me</button>${few ? '' : test}`;
    qa('[data-g]').forEach(b => b.onclick = () => { buzz(15); if (THEMED.includes(b.dataset.g)) openSheet(b.dataset.g); else { b.classList.add('chosen'); start(b.dataset.g, 'mix'); } });
    q('[data-surprise]').onclick = e => { const fresh = any.filter(g => !s.stage.played.includes(g)), from = fresh.length ? fresh : any; pop(e.currentTarget); start(from[Math.floor(Math.random() * from.length)], 'mix'); };
    qa('[data-bots]').forEach(b => b.onclick = () => { buzz(15); b.disabled = true; api.ctl({ c: 'bots', count: +b.dataset.bots }); setTimeout(() => { b.disabled = false; }, 2500); });
  };
  draw(s0); out.update = draw; return out;
}

const EMOTES = ['Wave', 'Dance', 'Flip', 'Laugh', 'Love', 'Nap'];
function controller(root, api) {
  root.innerHTML = '<div class="stick" role="application" aria-label="Drag to run"><i class="knob"></i><span>Drag to run</span></div><button class="jump" aria-label="Jump">Jump</button><div class="emos">' + EMOTES.map((n, i) => `<button data-em="${i}">${Art.EMOTE[i]}<small>${n}</small></button>`).join('') + '</div>';
  const st = root.querySelector('.stick'), kn = root.querySelector('.knob'), jb = root.querySelector('.jump');
  let id = null, x = 0, y = 0, sx = 0, sy = 0, last = 0, wait = null;
  const send = j => { clearTimeout(wait); wait = null; last = Date.now(); sx = x; sy = y; api.mv(j ? { x, y, j: 1 } : { x, y }); };
  const queue = () => { if (x === sx && y === sy) return; const gap = Date.now() - last; if (gap >= 110) send(); else if (!wait) wait = setTimeout(() => { wait = null; if (x !== sx || y !== sy) send(); }, 110 - gap); };
  const move = e => {
    const r = st.getBoundingClientRect(), max = r.width * .34; let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; const d = Math.hypot(dx, dy) || 1, m = Math.min(d, max);
    kn.style.transform = `translate(${dx / d * m}px,${dy / d * m}px)`;
    const pow = d < max * .22 ? 0 : d < max * .7 ? .55 : 1, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 8)) * Math.PI / 8; // 16 directions, 2 speeds
    x = +(Math.cos(a) * pow).toFixed(2) + 0; y = +(Math.sin(a) * pow).toFixed(2) + 0; queue();
  };
  const stop = () => { if (id === null) return; id = null; st.classList.remove('on'); kn.style.transform = ''; x = y = 0; send(); setTimeout(() => { if (id === null) send(); }, 160); }; // sent twice in case one gets lost
  st.onpointerdown = e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { st.setPointerCapture(id); } catch (z) { } st.classList.add('on'); buzz(8); move(e); };
  st.onpointermove = e => { if (e.pointerId === id) { e.preventDefault(); move(e); } };
  st.onpointerup = st.onpointercancel = st.onlostpointercapture = e => { if (e.pointerId === id) stop(); };
  jb.onpointerdown = e => { e.preventDefault(); buzz(18); pop(jb, 'boing'); send(1); };
  jb.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) send(1); } };
  let emAt = 0; const ems = Array.from(root.querySelectorAll('[data-em]'));
  ems.forEach(b => b.onclick = () => { pop(b, 'boing'); buzz(12); const now = Date.now(); if (now - emAt < 420) return; emAt = now; api.fx(6 + +b.dataset.em); });
  ems.forEach(b => { b.onpointerdown = e => { if (e.pointerType === 'touch' && id !== null) { e.preventDefault(); b.click(); } }; }); // a second thumb gets no click while the first one is steering
  [st, jb].forEach(b => { b.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); b.oncontextmenu = e => e.preventDefault(); });
  const beat = setInterval(() => { if (!root.isConnected) return clearInterval(beat); if (document.visibilityState === 'hidden') stop(); else if (id !== null && Date.now() - last > 380) send(); }, 200);
}

// ───── Gravy Emergency ─────
function cook(el, s, pad, k, api, out) {
  const q = x => el.querySelector(x), qa = x => Array.from(el.querySelectorAll(x));
  let lastFb = pad.fb ? pad.fb.id : 0, oid = -1, misId = -1, taps = 0, tt, zone = '';
  const HINT = { tap: 'Tap', hold: 'Hold it down', mash: 'Tap 5 times, fast', rub: 'Rub side to side' }, kinds = pad.kinds || [];
  el.innerHTML = `${pad.rule ? `<p class="rulebar"><small>House rule</small>${esc(pad.rule)}</p>` : ''}<div class="order"></div><div class="stations n${pad.st.length}">${pad.st.map((x, i) => `<button data-s="${esc(x)}" class="k-${kinds[i] || 'tap'}"><i class="prog"></i><b>${esc(x)}</b><small>${HINT[kinds[i]] || 'Tap'}</small></button>`).join('')}</div><div class="snack"></div><div class="mishap" hidden></div>`;
  const ord = q('.order'), mis = q('.mishap'), snack = q('.snack');
  // Each job has its own move. Only a finished move is sent, so letting go early costs nothing.
  const gesture = (b, kind, done) => {
    const bar = b.querySelector('.prog'), set = v => { bar.style.width = Math.min(100, v) + '%'; }; let n = 0, last = 0, x = null, t = null, dist = 0, off;
    const fin = () => { set(0); n = dist = 0; x = null; buzz(20); pop(b, 'hit'); done(); };
    b.oncontextmenu = e => e.preventDefault(); b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    b.onpointerdown = e => {
      e.preventDefault(); if (pad.deal || b.disabled) return; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (y) { }
      if (kind === 'hold') { bar.style.transition = 'width .8s linear'; set(100); clearTimeout(t); t = setTimeout(() => { t = null; bar.style.transition = ''; fin(); }, 800); }
      else if (kind === 'mash') { const now = Date.now(); if (now - last > 1500) n = 0; last = now; n++; buzz(8); set(n * 20); clearTimeout(off); off = setTimeout(() => { n = 0; set(0); }, 1500); if (n >= 5) { clearTimeout(off); fin(); } }
      else if (kind === 'rub') { x = e.clientX; dist = 0; } else fin();
    };
    b.onpointermove = e => { if (kind !== 'rub' || x === null) return; dist += Math.abs(e.clientX - x); x = e.clientX; const w = Math.max(230, b.offsetWidth * 1.6); set(dist / w * 100); if (dist >= w) fin(); };
    b.onpointerup = b.onpointercancel = () => { b.classList.remove('down'); if (t) { clearTimeout(t); t = null; bar.style.transition = ''; set(0); } if (kind === 'rub') { x = null; dist = 0; set(0); } };
  };
  qa('[data-s]').forEach((b, i) => gesture(b, kinds[i] || 'tap', () => api.act({ k, s: b.dataset.s, fast: 1 })));
  const snacks = p => {
    const t = p.thief, sig = JSON.stringify([t, p.loot, p.solo, !t && p.bite]); if (sig === zone) return; zone = sig;
    if (p.solo || p.deal) { snack.innerHTML = ''; return; }
    if (!t) { snack.innerHTML = `<button class="bite" ${p.bite ? '' : 'disabled'}><i class="prog"></i><b>Hold to steal a bite</b><small>${p.loot ? `${p.loot} stolen. Don’t let dinner burn!` : '+150 if you get away with it'}</small></button>`; gesture(q('.bite'), 'hold', () => api.act({ k, bite: 1, fast: 1 })); return; }
    if (t.me) { snack.innerHTML = `<p class="shh">You ate the ${esc(t.food)}. Act natural!</p>`; return; }
    snack.innerHTML = `<p class="shh">${t.tried ? 'Accusation made.' : `Who ate the ${esc(t.food)}? <small>Wrong guess: −50</small>`}</p>${t.tried ? '' : `<div class="faces n${t.sus.length}">${t.sus.map(x => `<button data-who="${esc(x.id)}">${avatar(x.av)}<b>${esc(x.name)}</b></button>`).join('')}</div>`}`;
    if (!t.tried) buzz(60); qa('[data-who]').forEach(b => b.onclick = () => { qa('[data-who]').forEach(y => { y.disabled = true; }); b.classList.add('sel'); api.act({ k, who: b.dataset.who, tid: t.id, fast: 1 }); });
  };
  const alarm = m => {
    misId = m.id; taps = m.got; mis.hidden = false; const kind = m.kind || 'tap', born = Date.now(); mis.className = 'mishap m-' + kind; mis.onpointerdown = null;
    if (kind === 'swap') { buzz([40, 40, 40]); mis.innerHTML = `<p>${esc(m.t)}</p><b class="fresh">${pad.st.map(x => `<span>${esc(x)}</span>`).join('')}</b><small>These are your buttons now</small>`; return; }
    if (kind === 'freeze') {
      let seen = m.got > 0; const show = () => { mis.classList.toggle('seen', seen); mis.innerHTML = `<div class="granny">${art('grandma')}</div><p>${seen ? 'She saw you!' : esc(m.t)}</p><small>${seen ? 'Act like nothing happened.' : 'Freeze! Don’t touch your phone.'}</small>`; };
      show(); buzz([120]); mis.onpointerdown = e => { e.preventDefault(); if (seen || Date.now() - born < 1500) return; seen = true; buzz([60, 40, 60, 40, 120]); api.act({ k, mis: m.id, c: 1, fast: 1 }); show(); }; return;
    }
    buzz([80, 50, 80]); const need = m.need, id = m.id; let pend = 0;
    mis.innerHTML = `<p>${esc(m.t)}</p><button>${esc(m.b)}!</button><small></small>`; const sm = mis.querySelector('small'), bt = mis.querySelector('button');
    const lab = () => { sm.textContent = taps >= need ? 'Done! Get the others tapping!' : `Tap ${need - taps} more time${need - taps === 1 ? '' : 's'}`; bt.classList.toggle('ok', taps >= need); }; lab();
    bt.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    bt.onpointerdown = e => { e.preventDefault(); if (taps >= need) return; taps++; pend++; buzz(18); pop(bt, 'boing'); lab(); clearTimeout(tt); const go = () => { api.act({ k, mis: id, c: pend, fast: 1 }); pend = 0; }; if (taps >= need) go(); else tt = setTimeout(go, 250); };
  };
  const upd = (s, p) => {
    if (p.deal) { ord.innerHTML = `<small>${s.trial ? 'Trial' : 'Shift ' + (p.sh + 1)}</small><b>These are your buttons. Read them out!</b>`; return; }
    if (p.order && p.order.id !== oid) { oid = p.order.id; ord.innerHTML = `<small>Shout this!</small><b>${esc(p.order.s)}!</b><i class="fuse"><u style="animation-duration:${p.order.d}ms;animation-delay:-${p.order.d - p.order.left}ms"></u></i>`; pop(ord, 'new'); }
    if (!p.order) { oid = -1; ord.innerHTML = '<small>Nothing to shout</small><b>Listen out…</b>'; }
    ord.classList.toggle('hold', !!p.mis || s.paused); snacks(p);
    if (p.fb && p.fb.id !== lastFb) { lastFb = p.fb.id; const b = qa('[data-s]').find(b => b.dataset.s === p.fb.s); if (b) { const c = p.fb.ok ? 'yes' : 'nope'; b.classList.add(c); setTimeout(() => b.classList.remove(c), 450); buzz(p.fb.ok ? 30 : [40, 40, 40]); } }
    if (p.mis && p.mis.id !== misId) alarm(p.mis);
    if (!p.mis && !mis.hidden) { mis.hidden = true; mis.onpointerdown = null; misId = -1; }
  };
  upd(s, pad); out.update = upd; return out;
}

// ───── Drawing ─────
// Stickers are ordinary strokes, so every screen can already draw them. Each is [name, (x, y) => strokes].
const ring = (c, w, x, y, r, n = 16) => { const o = [c, w]; for (let i = 0; i <= n; i++) o.push(x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)); return o; };
const STICKERS = [
  ['Googly eye', (x, y) => [[11, 3, x, y, x + 1, y], ring(0, 1, x, y, 16), [0, 2, x + 4, y + 4, x + 5, y + 4]]],
  ['Mustache', (x, y) => [-1, 1].map(d => [0, 2, x + 2 * d, y - 3, x + 13 * d, y + 7, x + 27 * d, y + 5, x + 36 * d, y - 8]).concat([-1, 1].map(d => [0, 1, x + 34 * d, y - 6, x + 40 * d, y - 16]))],
  ['Toothy grin', (x, y) => [[0, 3, x - 20, y, x + 20, y], [11, 2, x - 21, y, x + 21, y], ...[-15, -5, 5, 15].map(d => [0, 0, x + d, y - 8, x + d, y + 8]), [0, 0, x - 27, y, x + 27, y]]],
  ['Star', (x, y) => { const tip = r => [0, 1, 2, 3, 4].map(i => { const a = -Math.PI / 2 + i * Math.PI * .4; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }); return [...tip(17).map(p => [0, 3, x, y, ...p]), ...tip(20).map(p => [3, 2, x, y, ...p]), [3, 3, x, y, x + 1, y]]; }],
  ['Heart', (x, y) => [[1, 3, x - 11, y - 8, x - 10, y - 8], [1, 3, x + 11, y - 8, x + 12, y - 8], [1, 2, x - 17, y, x, y + 17], [1, 2, x + 17, y, x, y + 17], [1, 3, x, y + 2, x + 1, y + 3], [1, 1, x, y + 18, x, y + 25]]],
  ['Bow tie', (x, y) => [...[-1, 1].map(d => [5, 2, x, y, x + 30 * d, y - 14]), ...[-1, 1].map(d => [5, 2, x, y, x + 30 * d, y + 14]), ...[-1, 1].map(d => [5, 2, x + 30 * d, y - 14, x + 30 * d, y + 14]), ...[-1, 1].map(d => [5, 2, x, y, x + 24 * d, y]), [3, 2, x, y - 3, x, y + 3]]],
];
const sticker = (i, x, y) => STICKERS[i][1](x, y).map(s => s.map((v, n) => (n < 2 ? v : Math.round(v))));

function drawPad(el, pad, key, once, api, out) {
  let d = mem.get(key) || [], g = mem.get(key + 'g') || d.map(() => 1), cur = null, c = 0, w = 1, stk = -1, drag = null, total = d.reduce((a, s) => a + s.length, 0);
  if (g.reduce((a, b) => a + b, 0) !== d.length) g = d.map(() => 1);
  el.innerHTML = `<p class="clue"><b>${pad.title}:</b> ${esc(pad.clue)}</p><div class="paper"><svg viewBox="0 -24 300 224"><g class="prev" clip-path="url(#sc)"></g><defs><clipPath id="sc"><rect y="-24" width="300" height="24"/></clipPath></defs>${pad.part ? '<path class="seam" d="M0 0H300"/>' : ''}<g class="ink" fill="none" stroke-linecap="round" stroke-linejoin="round"></g><g class="live" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>${pad.part < 2 ? '<path class="mark" d="M110 188v12M190 188v12"/><text x="150" y="197">join here</text>' : ''}</svg></div>
  <div class="inks">${INKS.map((x, i) => `<button data-c="${i}" style="background:${x}" aria-label="${i === 11 ? 'Eraser' : 'Color ' + (i + 1)}">${i === 11 ? 'erase' : ''}</button>`).join('')}</div>
  <div class="tools">${WIDTHS.map((x, i) => `<button data-w="${i}" aria-label="Brush ${i + 1}"><i style="width:${Math.min(26, x + 2)}px;height:${Math.min(26, x + 2)}px"></i></button>`).join('')}<button data-undo>Undo</button><button data-clear>Clear</button></div>
  <div class="stks">${STICKERS.map((x, i) => `<button data-stk="${i}" aria-label="Sticker: ${x[0]}"><svg viewBox="0 0 100 70" fill="none" stroke-linecap="round" stroke-linejoin="round">${strokes(sticker(i, 50, i === 4 ? 30 : 35))}</svg></button>`).join('')}</div><div class="dock"><button class="go">Done drawing</button></div>`;
  const qa = x => Array.from(el.querySelectorAll(x)), svg = el.querySelector('.paper svg'), ink = el.querySelector('.ink'), live = el.querySelector('.live'), prev = el.querySelector('.prev');
  const seam = () => { if (pad.seam) prev.innerHTML = `<g transform="translate(0 -200)" fill="none" stroke-linecap="round" stroke-linejoin="round">${strokes(api.assets[pad.seam])}</g>`; };
  const all = () => { ink.innerHTML = strokes(d); mem.set(key, d); mem.set(key + 'g', g); };
  const pick = () => { qa('[data-c]').forEach(b => b.classList.toggle('sel', stk < 0 && +b.dataset.c === c)); qa('[data-w]').forEach(b => b.classList.toggle('sel', stk < 0 && +b.dataset.w === w)); qa('[data-stk]').forEach(b => b.classList.toggle('sel', +b.dataset.stk === stk)); };
  const pt = e => { const r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 300), Math.round((e.clientY - r.top) / r.height * 224 - 24)]; };
  const add = list => { d.push(...list); g.push(list.length); total += list.reduce((a, s) => a + s.length, 0); live.innerHTML = ''; all(); };
  svg.onpointerdown = e => {
    if (cur || drag || total > 8400) return; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (x) { } const p = pt(e);
    if (stk >= 0) { drag = { id: e.pointerId, s: sticker(stk, p[0], p[1]) }; live.innerHTML = strokes(drag.s); return; }
    cur = [c, w, p[0], p[1]]; cur.id = e.pointerId; live.innerHTML = strokes([cur]);
  };
  svg.onpointermove = e => {
    if (drag && e.pointerId === drag.id) { const p = pt(e); drag.s = sticker(stk, p[0], p[1]); live.innerHTML = strokes(drag.s); return; }
    if (!cur || e.pointerId !== cur.id) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const v of evs.length ? evs : [e]) { const p = pt(v), n = cur.length; if (Math.abs(p[0] - cur[n - 2]) + Math.abs(p[1] - cur[n - 1]) >= 3 && total + n < 8800) cur.push(p[0], p[1]); }
    live.innerHTML = strokes([cur]);
  };
  const end = e => {
    if (drag && (!e || e.pointerId === drag.id)) { const x = drag.s; drag = null; buzz(18); add(x); return; }
    if (!cur || (e && e.pointerId !== cur.id)) return; if (cur.length === 4) cur.push(cur[2] + 1, cur[3]); const s = Array.from(cur); cur = null; add([s]);
  };
  svg.onpointerup = svg.onpointercancel = end;
  svg.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  qa('[data-c]').forEach(b => b.onclick = () => { c = +b.dataset.c; stk = -1; if (c === 11 && w < 2) w = 2; buzz(8); pick(); });
  qa('[data-w]').forEach(b => b.onclick = () => { w = +b.dataset.w; stk = -1; buzz(8); pick(); });
  qa('[data-stk]').forEach(b => b.onclick = () => { stk = +b.dataset.stk === stk ? -1 : +b.dataset.stk; buzz(12); pick(); });
  const sum = () => { total = d.reduce((a, s) => a + s.length, 0); };
  el.querySelector('[data-undo]').onclick = () => { const n = g.pop(); if (n) d.splice(d.length - n, n); sum(); all(); }; // a whole sticker counts as one step
  let bin = null; el.querySelector('[data-clear]').onclick = () => { if (d.length) { bin = [d, g]; d = []; g = []; } else if (bin) { d = bin[0]; g = bin[1]; bin = null; } sum(); all(); };
  const go = el.querySelector('.go');
  go.onclick = () => { if (d.length) once(go, { d }); else { go.textContent = 'Draw something first!'; setTimeout(() => { if (!go.disabled) go.textContent = 'Done drawing'; }, 1500); } };
  out.flush = () => { end(); if (d.length) once(go, { d }); }; out.asset = seam; seam(); all(); pick(); return out;
}

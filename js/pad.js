// The phone controls. One mount per screen; typing and drawing are never wiped by a background update.
import { GAMES } from './content.js';
import { avatar } from './avatars.js';
import { esc, creature, strokes, scale, INKS, WIDTHS } from './stage.js';
import { buzz } from './sfx.js';
const mem = { get(k) { try { return JSON.parse(sessionStorage.getItem('d:' + k)); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem('d:' + k, JSON.stringify(v)); } catch (e) { } } };

export function mountPad(el, s, me, pad, api) {
  const key = s.code + s.timer.id + pad.k + me.id, k = s.timer.id; let sent = false;
  const act = d => api.act(Object.assign({ k }, d));
  const out = { key, flush() { }, update() { } };
  const once = (btn, d) => { if (sent) return; sent = true; buzz(20); act(d); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; } el.classList.add('busy'); };
  const q = x => el.querySelector(x), qa = x => Array.from(el.querySelectorAll(x));
  el.className = 'pad p-' + pad.k; el.innerHTML = '';
  const isVip = s.vip === me.id;

  if (pad.k === 'lobby') {
    const draw = (s) => {
      const n = s.players.filter(p => p.on).length, vip = s.vip === me.id, vn = (s.players.find(p => p.id === s.vip) || {}).name;
      el.innerHTML = `<div class="me">${avatar(me.av, 'huge')}<h2>You’re in, ${esc(me.name)}</h2><p>${vip ? (n < 2 ? 'Waiting for more people to join.' : 'You’re in charge. Pick a game when everyone’s here.') : `${esc(vn || 'Someone')} is choosing the game.`}</p></div>` +
        (vip ? `<div class="pick">${Object.keys(GAMES).map(g => { const G = GAMES[g], ok = n >= G.min; return `<button class="gcard c-${G.color}" data-g="${g}" ${ok ? '' : 'disabled'}><b>${G.name}</b><span>${G.tag}</span><small>${ok ? 'About ' + G.time : `Needs ${G.min} players`}${s.stage.played.includes(g) ? ' · played' : ''}</small></button>`; }).join('')}</div>` : '');
      qa('[data-g]').forEach(b => b.onclick = () => { b.classList.add('chosen'); api.ctl({ c: 'start', game: b.dataset.g, k }); });
    };
    draw(s); out.update = draw; return out;
  }
  if (pad.k === 'howto') {
    const G = GAMES[pad.game];
    el.innerHTML = `<h2 class="big">${G.name}</h2><ol class="how">${G.how.map(h => `<li>${h}</li>`).join('')}</ol>${isVip ? '<button class="go">Everyone’s ready, go!</button>' : ''}`;
    if (isVip) q('.go').onclick = e => { e.target.disabled = true; api.ctl({ c: 'skip', k }); };
    return out;
  }
  if (pad.k === 'podium') {
    const rank = s.stage.order.indexOf(me.id), won = s.stage.champs.includes(me.id);
    el.innerHTML = `<div class="me">${avatar(me.av, 'huge')}<h2>${won ? 'You won!' : rank < 0 ? 'Good show' : `You came ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][rank]}`}</h2><p>${me.score} points</p></div>${isVip ? '<button class="go">Pick the next game</button>' : '<p class="soft">The next game is on its way.</p>'}`;
    if (isVip) q('.go').onclick = () => api.ctl({ c: 'lobby' });
    return out;
  }
  if (pad.k === 'write') {
    const art = () => pad.art ? `<div class="frame">${creature(pad.art, api.assets)}</div>` : '';
    el.innerHTML = `<h2>${esc(pad.prompt)}</h2>${pad.quote ? `<blockquote>${esc(pad.quote)}</blockquote>` : ''}<div class="artbox">${art()}</div><form><textarea rows="${pad.max > 40 ? 3 : 1}" maxlength="${pad.max}" placeholder="${esc(pad.ph)}" aria-label="${esc(pad.ph)}" autocomplete="off" enterkeyhint="send"></textarea><small class="count"></small><button class="go">${esc(pad.btn)}</button></form>`;
    const t = q('textarea'), c = q('.count'), count = () => { c.textContent = `${pad.max - t.value.length} left`; };
    t.value = mem.get(key) || ''; count(); t.oninput = () => { t.value = t.value.replace(/\n/g, ' '); mem.set(key, t.value); count(); };
    const go = auto => { const v = t.value.trim(); if (!v) { if (!auto) { t.focus(); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } return; } t.blur(); once(q('.go'), { text: v }); };
    q('form').onsubmit = e => { e.preventDefault(); go(); }; t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    out.flush = () => go(true); out.asset = () => { if (pad.art) q('.artbox').innerHTML = art(); }; return out;
  }
  if (pad.k === 'vote') {
    const multi = pad.multi || 1, sel = [], arts = () => qa('[data-art]').forEach(b => { b.innerHTML = creature(pad.opts[b.dataset.art].art, api.assets); });
    el.innerHTML = `<h2>${esc(pad.prompt)}</h2>${pad.ask ? `<p>${pad.ask}</p>` : ''}${pad.scales ? `<div class="scales">${pad.scales.map((x, i) => scale(x, pad.vals[i])).join('')}</div>` : ''}<div class="opts ${pad.opts[0].art ? 'arts' : pad.compact || multi > 1 ? 'two' : ''}">${pad.opts.map((o, n) => `<button data-i="${o.i}" ${o.mine || o.off ? 'disabled' : ''}>${o.art ? `<span class="frame" data-art="${n}"></span>` : ''}<b>${esc(o.text)}</b>${o.mine ? '<small>That’s yours</small>' : ''}</button>`).join('')}</div>${multi > 1 ? `<button class="go" disabled>Pick ${multi}</button>` : ''}`;
    arts(); out.asset = arts; const go = q('.go');
    qa('.opts button').forEach(b => b.onclick = () => {
      if (sent) return; const i = +b.dataset.i;
      if (multi === 1) { b.classList.add('sel'); once(null, { v: i }); return; }
      const at = sel.indexOf(i); if (at >= 0) sel.splice(at, 1); else if (sel.length < multi) sel.push(i); else return;
      b.classList.toggle('sel', at < 0); buzz(10); go.disabled = sel.length !== multi; go.textContent = sel.length === multi ? pad.btn : `Pick ${multi - sel.length} more`;
    });
    if (go) go.onclick = () => once(go, { v: sel }); out.flush = () => { if (multi > 1 && sel.length) once(go, { v: sel }); }; return out;
  }
  if (pad.k === 'dials') {
    const v = mem.get(key) || [50, 50, 50, 50];
    el.innerHTML = `<p>Your secret thing</p><h2 class="big">${esc(pad.thing)}</h2>${pad.scales.map((x, i) => `<label class="dial"><span><b>${esc(x[0])}</b><b>${esc(x[1])}</b></span><input type="range" min="0" max="100" value="${v[i]}" data-i="${i}" aria-label="${esc(x[0])} to ${esc(x[1])}"></label>`).join('')}<button class="go">Lock in my dials</button>`;
    qa('input').forEach(n => n.oninput = () => { v[n.dataset.i] = +n.value; mem.set(key, v); }); const send = () => once(q('.go'), { vals: v });
    q('.go').onclick = send; out.flush = send; return out;
  }
  if (pad.k === 'speak') {
    const said = new Set(pad.said);
    el.innerHTML = `<p>${pad.live ? 'You’re on! Talk about' : 'Your topic'}</p><h2>${esc(pad.topic)}</h2><p class="lbl">${pad.live ? 'Tap each word once you’ve said it' : 'Smuggle these in without being noticed'}</p><div class="cargo">${pad.real.map(w => `<button data-w="${esc(w)}" class="${said.has(w) ? 'sel' : ''}" ${pad.live ? '' : 'disabled'}>${esc(w)}</button>`).join('')}</div><p class="lbl">Red herrings. Say these to throw them off</p><p class="bluff">${pad.bluff.map(w => `<span>${esc(w)}</span>`).join('')}</p><button class="go">${pad.live ? 'I’m finished' : 'I’m standing up. Start!'}</button>`;
    qa('[data-w]').forEach(b => b.onclick = () => { const w = b.dataset.w, on = !said.has(w); if (on) said.add(w); else said.delete(w); b.classList.toggle('sel', on); buzz(15); act({ w, on }); });
    q('.go').onclick = () => once(q('.go'), { go: 1 }); return out;
  }
  if (pad.k === 'draw') return drawPad(el, pad, key, once, api, out);
  if (pad.k === 'cook') {
    let lastFb = pad.fb ? pad.fb.id : 0, oid = -1, misId = -1, taps = 0, tt;
    el.innerHTML = `<div class="order"></div><div class="stations">${pad.st.map(x => `<button data-s="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="mishap" hidden></div>`;
    const ord = q('.order'), mis = q('.mishap');
    qa('[data-s]').forEach(b => b.onpointerdown = e => { e.preventDefault(); if (pad.deal) return; buzz(12); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160); api.act({ k, s: b.dataset.s, fast: 1 }); });
    const upd = (s, p) => {
      if (p.deal) { ord.innerHTML = '<small>Shift ' + (p.sh + 1) + '</small><b>These are your buttons. Read them out!</b>'; return; }
      if (p.order && p.order.id !== oid) { oid = p.order.id; ord.innerHTML = `<small>Shout this!</small><b>${esc(p.order.s)}!</b><i class="fuse"><u style="animation-duration:${p.order.d}ms;animation-delay:-${p.order.d - p.order.left}ms"></u></i>`; }
      if (!p.order) { oid = -1; ord.innerHTML = '<b>Listen out…</b>'; }
      ord.classList.toggle('hold', !!p.mis || s.paused);
      if (p.fb && p.fb.id !== lastFb) { lastFb = p.fb.id; const b = qa('[data-s]').find(b => b.dataset.s === p.fb.s); if (b) { const c = p.fb.ok ? 'yes' : 'nope'; b.classList.add(c); setTimeout(() => b.classList.remove(c), 450); buzz(p.fb.ok ? 30 : [40, 40, 40]); } }
      if (p.mis && p.mis.id !== misId) {
        misId = p.mis.id; taps = p.mis.got; mis.hidden = false; buzz([80, 50, 80]);
        mis.innerHTML = `<p>${esc(p.mis.t)}</p><button>${esc(p.mis.b)}!</button><small></small>`; const need = p.mis.need, id = misId, sm = mis.querySelector('small');
        const lab = () => { sm.textContent = taps >= need ? 'Done! Get the others tapping!' : `Tap ${need - taps} more times`; }; lab(); let pend = 0;
        mis.querySelector('button').onpointerdown = e => { e.preventDefault(); if (taps >= need) return; taps++; pend++; buzz(15); lab(); clearTimeout(tt); const send = () => { api.act({ k, mis: id, c: pend, fast: 1 }); pend = 0; }; if (taps >= need) send(); else tt = setTimeout(send, 250); };
      }
      if (!p.mis && !mis.hidden) { mis.hidden = true; misId = -1; }
    };
    upd(s, pad); out.update = upd; return out;
  }
  el.innerHTML = `<div class="wait ${pad.sent ? 'sent' : ''}">${avatar(me.av)}<div><h2>${esc(pad.title)}</h2>${pad.sub ? `<p>${esc(pad.sub)}</p>` : ''}</div></div>`;
  return out;
}

function drawPad(el, pad, key, once, api, out) {
  let d = mem.get(key) || [], cur = null, c = 0, w = 1, total = d.reduce((a, s) => a + s.length, 0);
  el.innerHTML = `<p class="clue"><b>${pad.title}:</b> ${esc(pad.clue)}</p><div class="paper"><svg viewBox="0 -24 300 224"><g class="prev" clip-path="url(#sc)"></g><defs><clipPath id="sc"><rect y="-24" width="300" height="24"/></clipPath></defs>${pad.part ? '<path class="seam" d="M0 0H300"/>' : ''}<g class="ink" fill="none" stroke-linecap="round" stroke-linejoin="round"></g><g class="live" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>${pad.part < 2 ? '<path class="mark" d="M110 188v12M190 188v12"/><text x="150" y="197">join here</text>' : ''}</svg></div>
  <div class="inks">${INKS.map((x, i) => `<button data-c="${i}" style="background:${x}" aria-label="${i === 11 ? 'Eraser' : 'Colour ' + (i + 1)}">${i === 11 ? 'erase' : ''}</button>`).join('')}</div>
  <div class="tools">${WIDTHS.map((x, i) => `<button data-w="${i}" aria-label="Brush ${i + 1}"><i style="width:${x + 2}px;height:${x + 2}px"></i></button>`).join('')}<button data-undo>Undo</button><button data-clear>Clear</button></div><button class="go">Done drawing</button>`;
  const svg = el.querySelector('svg'), ink = el.querySelector('.ink'), live = el.querySelector('.live'), prev = el.querySelector('.prev');
  const seam = () => { if (pad.seam) prev.innerHTML = `<g transform="translate(0 -200)" fill="none" stroke-linecap="round" stroke-linejoin="round">${strokes(api.assets[pad.seam])}</g>`; };
  const all = () => { ink.innerHTML = strokes(d); mem.set(key, d); };
  const pick = () => { el.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('sel', +b.dataset.c === c)); el.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('sel', +b.dataset.w === w)); };
  const pt = e => { const r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 300), Math.round((e.clientY - r.top) / r.height * 224 - 24)]; };
  svg.onpointerdown = e => { if (cur || total > 8400) return; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (x) { } const p = pt(e); cur = [c, w, p[0], p[1]]; cur.id = e.pointerId; live.innerHTML = strokes([cur]); };
  svg.onpointermove = e => {
    if (!cur || e.pointerId !== cur.id) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const v of evs.length ? evs : [e]) { const p = pt(v), n = cur.length; if (Math.abs(p[0] - cur[n - 2]) + Math.abs(p[1] - cur[n - 1]) >= 3 && total + n < 8800) cur.push(p[0], p[1]); }
    live.innerHTML = strokes([cur]);
  };
  const end = e => { if (!cur || (e && e.pointerId !== cur.id)) return; if (cur.length === 4) cur.push(cur[2] + 1, cur[3]); const s = Array.from(cur); cur = null; total += s.length; d.push(s); live.innerHTML = ''; all(); };
  svg.onpointerup = svg.onpointercancel = end;
  svg.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { c = +b.dataset.c; if (c === 11 && w < 2) w = 2; pick(); });
  el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { w = +b.dataset.w; pick(); });
  el.querySelector('[data-undo]').onclick = () => { const s = d.pop(); if (s) total -= s.length; all(); };
  let bin = null; el.querySelector('[data-clear]').onclick = () => { if (d.length) { bin = d; d = []; total = 0; all(); } else if (bin) { d = bin; bin = null; total = d.reduce((a, s) => a + s.length, 0); all(); } };
  const go = el.querySelector('.go');
  go.onclick = () => { if (d.length) once(go, { d }); else { go.textContent = 'Draw something first!'; setTimeout(() => { if (!go.disabled) go.textContent = 'Done drawing'; }, 1500); } };
  out.flush = () => { end(); if (d.length) once(go, { d }); }; out.asset = seam; seam(); all(); pick(); return out;
}

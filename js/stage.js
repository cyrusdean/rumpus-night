// Everything shown on the TV (and on phones when "show the action on phones" is on).
import { GAMES } from './content.js';
import { avatar, avColor } from './avatars.js';
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const INKS = ['#1C1A17', '#E5383B', '#FF8A1F', '#FFCF33', '#2FA866', '#2E86DE', '#7B4FD0', '#F580B5', '#8A5A33', '#F2C6A0', '#9AA3AB', '#FFFDF7'];
export const WIDTHS = [3, 7, 15, 30];
export const strokes = d => (d || []).map(s => {
  let p = 'M' + s[2] + ' ' + s[3];
  if (s.length <= 6) p += 'L' + (s[4] === undefined ? s[2] + .1 : s[4]) + ' ' + (s[5] === undefined ? s[3] : s[5] + .1);
  else { for (let i = 4; i < s.length - 2; i += 2) p += 'Q' + s[i] + ' ' + s[i + 1] + ' ' + (s[i] + s[i + 2]) / 2 + ' ' + (s[i + 1] + s[i + 3]) / 2; p += 'L' + s[s.length - 2] + ' ' + s[s.length - 1]; }
  return `<path d="${p}" stroke="${INKS[s[0]]}" stroke-width="${WIDTHS[s[1]]}"/>`;
}).join('');
let cid = 0;
export const creature = (parts, assets) => {
  const id = 'c' + (++cid);
  return `<svg class="creature" viewBox="0 0 300 600"><defs><clipPath id="${id}"><rect width="300" height="200"/></clipPath></defs>` + parts.map((k, i) => `<g transform="translate(0 ${i * 200})"><g clip-path="url(#${id})" fill="none" stroke-linecap="round" stroke-linejoin="round">${strokes(assets[k])}</g></g>`).join('') +
    [200, 400].map(y => `<path class="seam" d="M14 ${y}H286"/>`).join('') + '</svg>';
};
const pot = m => { // the pot gets more upset, and the flames bigger, as dinner goes wrong
  const f = (100 - m) / 100, c = m < 30 ? '#E5383B' : m < 70 ? '#8FA6FF' : '#3BC48A', sm = m < 30 ? '#3a3632' : '#FFFDF7';
  const fl = [40, 75, 110, 145, 180].map((x, i) => `<g transform="translate(${x} 212) scale(${.7 + f * .7} ${.5 + f * 1.9})"><path class="fl" style="animation-delay:-${i * .13}s" d="M-16 0C-20-22-6-26-4-46 8-36 20-20 14 0Z" fill="#FF6B47"/><path d="M-8 0C-10-12-2-14 0-24 6-16 10-8 7 0Z" fill="#FFF3B0"/></g>`).join('');
  const face = m < 30 ? '<circle cx="85" cy="138" r="11" fill="#fff"/><circle cx="135" cy="138" r="11" fill="#fff"/><circle cx="85" cy="138" r="5"/><circle cx="135" cy="138" r="5"/><ellipse cx="110" cy="168" rx="13" ry="11"/>' : `<circle cx="88" cy="140" r="6"/><circle cx="132" cy="140" r="6"/><path d="M${m < 70 ? '92 162h36' : '88 156q22 22 44 0'}" fill="none" stroke="#1C1A17" stroke-width="6" stroke-linecap="round"/>`;
  return `<svg class="cooker ${m < 30 ? 'panic' : ''}" viewBox="0 0 220 240"><g class="steam" fill="none" stroke="${sm}" stroke-width="9" stroke-linecap="round" opacity=".85"><path d="M75 70q-14-16 0-32t0-30"/><path d="M110 66q-14-16 0-32t0-30"/><path d="M145 70q-14-16 0-32t0-30"/></g>${fl}<g class="body"><path d="M30 118H10M190 118h20" stroke="#1C1A17" stroke-width="12" stroke-linecap="round"/><path d="M32 98h156v72q0 30-30 30H62q-30 0-30-30Z" fill="${c}" stroke="#1C1A17" stroke-width="5"/><rect x="24" y="84" width="172" height="18" rx="9" fill="#FFFDF7" stroke="#1C1A17" stroke-width="5"/>${face}</g><rect x="8" y="212" width="204" height="20" rx="8" fill="#1C1A17"/></svg>`;
};
export function renderStage(s, st, assets, big) {
  const by = {}; s.players.forEach(p => by[p.id] = p);
  const P = id => by[id] || { name: 'Someone', av: 7, score: 0 };
  const chip = (id, extra = '') => `<span class="chip">${avatar(P(id).av)}<b>${esc(P(id).name)}</b>${extra}</span>`;
  const G = GAMES[s.game];
  const waiting = st.need ? `<div class="waiting">${st.need.map(id => `<span class="w ${st.done.includes(id) ? 'in' : ''}">${avatar(P(id).av)}<i>${esc(P(id).name)}</i></span>`).join('')}</div>` : '';
  const head = (k, t, cls = '') => `<header class="shead ${cls}">${k ? `<p class="kick">${esc(k)}</p>` : ''}<h1 class="${t.length > 48 ? 'long' : ''}">${esc(t)}</h1></header>`;
  const V = {
    lobby() {
      const url = location.host + location.pathname.replace(/(tv\/)?(index\.html)?$/, '').replace(/\/$/, '');
      return `<div class="lobby"><section class="join"><p class="kick">Join on your phone</p><div class="qr" data-qr></div><p class="url">${esc(url)}</p><p class="code">${s.code.split('').map(c => `<span>${c}</span>`).join('')}</p></section>
      <section class="who"><h1 class="logo">Rumpus<br>Night</h1>${s.players.length ? `<div class="crowd">${s.players.map(p => `<div class="guest ${p.on ? '' : 'off'}">${avatar(p.av)}<b>${esc(p.name)}</b>${p.crowns ? `<em>${p.crowns} ${p.crowns > 1 ? 'wins' : 'win'}</em>` : ''}</div>`).join('')}</div>` : '<p class="hint">Scan the code with your phone’s camera, or type in the address and the four letters.</p>'}
      <p class="hint">${s.players.length < 2 ? (s.players.length ? 'One in! Get the others to join.' : '') : `${esc(P(s.vip).name)} picks the game on their phone`}</p>
      <div class="menu">${Object.keys(GAMES).map(k => `<button class="mini c-${GAMES[k].color}" data-start="${k}" ${s.players.filter(p => p.on).length < GAMES[k].min ? 'disabled' : ''}>${GAMES[k].name}${st.played.includes(k) ? ' ✓' : ''}</button>`).join('')}</div></section></div>`;
    },
    howto: () => `<div class="howto"><p class="kick">Next up</p><h1 class="mega">${G.name}</h1><ol>${G.how.map(h => `<li>${h}</li>`).join('')}</ol></div>`,
    prompt: () => head(st.kick, st.title, 'center') + (st.quote ? `<div class="quote"><p>${esc(st.quote)}</p>${chip(st.by)}</div>` : '') + `<p class="sub">${esc(st.sub)}</p>${st.part !== undefined ? `<div class="parts">${['Head', 'Body', 'Legs'].map((t, i) => `<div class="${i === st.part ? 'now' : i < st.part ? 'was' : ''}">${i < st.part ? 'Hidden!' : t}</div>`).join('')}</div>` : ''}${waiting}`,
    ballot: () => head(st.kick, st.title) + `<div class="cards n${st.opts.length}">${st.opts.map(o => `<div class="card"><p>${esc(o)}</p></div>`).join('')}</div>${waiting}`,
    results: () => head(st.kick, st.title) + `<div class="rows">${st.rows.map((r, i) => `<div class="row ${r.win ? 'win' : ''}" style="--i:${i}">${avatar(P(r.by).av)}<div><p>${esc(r.text)}</p><small>${esc(P(r.by).name)}</small></div><span class="vs">${r.v.map(v => avatar(P(v).av)).join('')}</span><b class="pts">${r.pts ? '+' + r.pts : '–'}</b></div>`).join('')}</div>`,
    gallery: () => `<div class="gal"><div class="frame">${creature(st.parts, assets)}</div><div class="galtext"><p class="kick">Creature ${st.no} of ${st.of}</p><h1>${esc(st.name)}</h1>${st.line ? `<p class="says">“${esc(st.line)}”</p>` : ''}<p class="namer">Named by ${esc(P(st.namer).name)}</p><ul>${st.a.map((id, i) => `<li>${chip(id)}<span>“${esc(st.clues[i])}”</span></li>`).join('')}</ul></div></div>`,
    duel: () => head(st.kick, st.title) + `<div class="duel">${st.items.map(x => `<figure class="${x.win ? 'win' : ''}"><div class="frame">${creature(x.parts, assets)}</div><figcaption>${esc(x.name)}${x.line ? `<small>“${esc(x.line)}”</small>` : ''}</figcaption>${x.votes ? `<div class="vs">${x.votes.map(v => avatar(P(v).av)).join('') || '<i>No votes</i>'}</div>` : ''}</figure>`).join('')}</div>${waiting}`,
    talk: () => `<div class="talk ${st.live ? 'live' : ''}"><div class="spk">${avatar(P(st.who).av, 'huge')}<h2>${esc(P(st.who).name)}</h2></div><div class="topic"><p class="kick">${st.live ? 'Now speaking about' : 'Please welcome to the stage…'}</p><h1>${esc(st.topic)}</h1><p class="sub">${st.live ? 'Listen closely. Three secret words are being smuggled past you.' : 'Take a moment to prepare, then stand up and start when you’re ready.'}</p>${st.curve ? `<div class="curve"><small>Curveball!</small>${esc(st.curve)}</div>` : ''}</div></div>`,
    words: () => head(st.open ? 'Bags open!' : 'Pick three on your phone', st.title) + `<div class="words">${st.words.map((w, i) => `<div class="word ${st.open ? (w.real ? (w.said ? 'real' : 'unsaid') : 'fake') : ''}" style="--i:${i}"><b>${esc(w.w)}</b>${st.open ? `<small>${w.real ? (w.said ? (w.pts ? `Smuggled! +${w.pts}` : 'Caught by everyone') : 'Never got said') : 'Innocent'}</small><span class="vs">${w.by.map(v => avatar(P(v).av)).join('')}</span>` : ''}</div>`).join('')}</div>${waiting}`,
    board: () => head(st.kick, st.title) + `<div class="grid">${st.grid.map(t => `<div>${esc(t)}</div>`).join('')}</div>${waiting}`,
    profile: () => head('', st.title) + `<div class="prof"><div class="scales">${avatar(P(st.who).av, 'pin')}${st.scales.map((x, i) => scale(x, st.vals[i])).join('')}</div><div class="grid small">${st.grid.map((t, i) => `<div class="${st.taken.includes(i) ? 'gone' : ''} ${st.answer === i ? 'ans' : ''}">${esc(t)}${st.by && st.by[i].length ? `<span class="vs">${st.by[i].map(v => avatar(P(v).av)).join('')}</span>` : ''}</div>`).join('')}</div></div>${waiting}`,
    kitchen() {
      if (st.step === 'deal') return head(`Shift ${st.sh + 1} of 3`, ['Find your buttons!', 'New buttons. Faster now!', 'Last shift. Very fast!'][st.sh], 'center') + (st.rule ? `<div class="rule"><small>House rule this shift</small>${esc(st.rule)}</div>` : '<p class="sub">Read your buttons out loud so everyone knows who does what.</p>') + `<div class="crowd mid">${st.cooks.filter(id => by[id]).map(id => `<div class="guest">${avatar(P(id).av)}<b>${esc(P(id).name)}</b></div>`).join('')}</div>`;
      const m = st.meter, end = st.step === 'shiftend';
      return head(`Shift ${st.sh + 1} of 3${st.rule && !end && !st.mis && !st.thief ? '. House rule:' : ''}`, end ? (m <= 0 ? 'Dinner burned!' : 'Shift survived!') : st.mis ? st.mis.t : st.thief ? `Somebody ate the ${st.thief.food}!` : st.rule || 'Shout your order!', st.mis || st.thief ? 'alarm' : 'center') +
        `<div class="stove">${pot(m)}<div class="heat"><div class="pot ${m < 30 ? 'bad' : ''}"><div class="fill" style="width:${m}%"></div><span>${m <= 0 ? 'Ruined' : m < 30 ? 'It’s burning!' : m < 70 ? 'Simmering nicely' : 'Smells incredible'}</span></div>
        ${end ? lootRows : st.mis ? `<p class="mis">Everyone: ${esc(st.mis.b)}!</p>` : st.thief ? `<div class="sus">${st.thief.sus.map(id => `<div class="guest">${avatar(P(id).av)}<b>${esc(P(id).name)}</b></div>`).join('')}</div>` : `<div class="tally"><div><b>${st.served}</b>jobs done</div><div><b>${st.missed}</b>missed</div></div>`}</div></div>
        <p class="log ${st.log ? (st.log.ok ? 'ok' : 'no') : ''}">${st.thief ? 'Who did it? Accuse them on your phone!' : st.log ? esc(st.log.t) + (st.log.ok && st.log.by ? `. Nice one, ${esc(P(st.log.by).name)}!` : '') : '&nbsp;'}</p>`;
    },
    scores: () => head('', st.title, 'center') + board(st.order),
    podium: () => {
      const c = st.champs; const t = !c.length ? 'Nobody wins!' : c.length > 1 ? 'It’s a tie!' : `${P(c[0]).name} wins!`;
      return `<div class="confetti">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${avColor(i)};animation-delay:${(i * 0.17) % 2.4}s"></i>`).join('')}</div><div class="champs">${c.slice(0, 4).map(id => avatar(P(id).av, 'huge')).join('')}</div>` + head(G ? G.name : '', t, 'center') + (st.note ? `<p class="sub">${esc(st.note)}</p>` : '') + board(st.order);
    },
  };
  const lootRows = st.loot && st.loot.length ? `<div class="loot"><p class="kick">${st.meter <= 0 ? 'Dinner burned, so these thieves lose it all' : 'And now, the snack thieves…'}</p>${st.loot.map(x => chip(x[0], `<em>${x[1]}</em>`)).join('')}</div>` : '';
  const board = ids => { const max = Math.max(1, ...ids.map(id => P(id).score)); return `<div class="board ${ids.length > 5 ? 'two' : ''}">${ids.map((id, i) => `<div class="bar" style="--i:${i}"><em>${1 + ids.filter(x => P(x).score > P(id).score).length}</em>${avatar(P(id).av)}<b>${esc(P(id).name)}</b><span><i style="width:${Math.round(P(id).score / max * 100)}%;background:${avColor(P(id).av)}"></i></span><strong>${P(id).score}</strong></div>`).join('')}</div>`; };
  return V[st.v] ? V[st.v]() : '';
}
export const scale = (x, v) => `<div class="scale"><span>${esc(x[0])}</span><span>${esc(x[1])}</span><div><i style="left:${v}%"></i></div></div>`;

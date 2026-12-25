// The announcer. script() decides what to say when the screen changes; speak() says it, or just shows the captions.
import { GAMES } from './content.js';
import { filled } from './games.js';
const last = {}, pick = (k, a) => { let i = Math.floor(Math.random() * a.length); if (a.length > 1 && i === last[k]) i = (i + 1) % a.length; last[k] = i; return a[i]; };
const join = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const GREET = ['{n} is here. Hide the good snacks.', 'Welcome, {n}. Wipe your feet.', '{n} has arrived. Things may now begin.', 'Oh good, {n} made it.', '{n}! We were just talking about you.', 'Everybody act natural. It’s {n}.', '{n} is in. The odds just changed.'];
const LEAD = ['{n} is in front, and will be unbearable about it.', '{n} leads. Somebody do something.', 'Top of the pile: {n}. Enjoy it while it lasts.', '{n} is winning. Nobody is more surprised than me.', 'It’s {n} out front, looking smug.'];
const LASTP = ['{n}, there’s still time. Probably.', '{n} is saving their best for later.', '{n}, we believe in you. Mostly.', 'As for {n}, let’s call it a slow start.'];
const CROWN = ['The crown goes to {n}.', '{n} takes the crown. Heavy, isn’t it?', 'All hail {n}, for now.', '{n} wins the round.'];
const STEAL = ['{n} has stolen the crown! Call the palace guard.', 'A new ruler! {n} takes the crown.', 'Off with the old crown. It’s {n} now.'];
const KEEP = ['{n} keeps the crown. This is getting serious.', 'Still {n}. Can nobody stop this?', '{n} again. Hands off the crown.'];
const NOVOTE = ['No votes at all. Harsh, but fair.', 'Nobody voted. I’m choosing to forget this.'];
const BURN = ['Dinner has left us. It was very hot, and very sudden.', 'Well, that’s charcoal.', 'Dinner burned. Who wants cereal?'];
const SAVED = ['We survived. Against all evidence.', 'Dinner lives. For now.', 'Nobody cried. I call that a success.'];
const PODIUM = ['Please hold your applause. Or don’t.', 'Speech! Actually, no. No speech.', 'A great day for {n}, and a long evening for everybody else.', 'Frame it, {n}.'];
const fill = (t, n) => t.split('{n}').join(n);

export function script(s, prev) {
  const st = s.stage, was = prev && prev.stage, out = [], byId = {}; s.players.forEach(p => { byId[p.id] = p; });
  const N = id => (byId[id] ? byId[id].name : 'Someone'), say = (t, o) => { if (t) out.push({ t: String(t), ...(o || {}) }); };
  const fresh = !prev || prev.screen !== s.screen || prev.timer.id !== s.timer.id || !was || was.v !== st.v;
  if (s.paused) return out;
  const V = {
    lobby() {
      if (!prev) { say('Welcome to Rumpus Night. Grab your phones and come on in.'); return; }
      if (prev.screen !== 'lobby') { say(pick('back', ['Back in the waiting room. Stretch your legs.', 'Who’s ready for another?', 'Pick something good. I’ll be here.'])); return; }
      const old = prev.players.map(p => p.id), nu = s.players.filter(p => !old.includes(p.id)), bots = nu.filter(p => p.bot), real = nu.filter(p => !p.bot);
      if (real.length === 1) say(fill(pick('greet', GREET), real[0].name)); else if (real.length) say(`Welcome, ${join(real.map(p => p.name))}.`);
      if (bots.length) say('Some practice players have rolled in. They mean well.');
    },
    howto() { if (!fresh) return; const G = GAMES[s.game]; say(`Next up, ${G.name}!`); if (st.theme && st.theme !== 'Mixed Bag') say(`Tonight’s theme: ${st.theme}.`); G.how.forEach(h => say(h)); },
    coach() { if (!fresh) return; if (!st.end && st.no === 1) say('This is a trial round. Nothing counts, so relax.'); say(st.title + (/[.!?]$/.test(st.title) ? '' : '.')); say(st.text); },
    intro() { if (!fresh) return; say(`${st.last ? 'Last round, double points! ' : st.round && st.round[0] === 0 ? 'Round one. ' : ''}${st.title}.`); say(st.sub); },
    prompt() { if (fresh) say(st.stars ? `Leave a one-star review for: ${st.title}.` : st.title); },
    read() { if (fresh) say(filled(st.prompt || st.title || '', st.text)); },
    ballot() { if (fresh) say(st.honor ? st.kick + '.' : pick('vote', ['Vote for your favorite.', 'Phones out. Pick the best one.', 'Choose wisely. Or quickly.'])); },
    results() {
      if (!fresh) return; const w = st.rows.find(r => r.win); if (!st.rows.length) { say('Nobody wrote anything. I had a joke ready and everything.'); return; } if (!w) { say(pick('nov', NOVOTE)); return; }
      const tags = (w.tags || []).join(' '); say(fill(/Kept/.test(tags) ? pick('keep', KEEP) : /Stole/.test(tags) ? pick('steal', STEAL) : pick('crown', CROWN), N(w.by))); if (/sweep/.test(tags)) say('Every single vote. A clean sweep!'); else if (/Double/.test(tags)) say('And they doubled it. Show-off.');
    },
    ask() { if (fresh) say(st.title); },
    pointed() { if (!fresh) return; const top = st.rows.filter(r => r.top); if (!top.length) { say('Nobody could agree. How suspicious.'); return; } say(`${join(top.map(r => N(r.id)))}. ${st.kick}`); if (top.some(r => r.own)) say('And they knew it, too.'); },
    confessed() { if (!fresh) return; say(st.title + '.'); if (st.of) say(st.yes === 0 ? 'Either you’re all angels, or somebody’s lying.' : st.yes === st.of ? 'Every last one of you. Shameful.' : pick('conf', ['Look around the room. Slowly.', 'I’m not naming names. I want to, though.', 'You know who you are.', 'Interesting. Very interesting.'])); },
    either() {
      if (st.truth === undefined) { if (fresh) say(`${st.title} ${st.opts[0]}, or ${st.opts[1]}?`); return; }
      if (fresh) { if (st.truth < 0) say(`${N(st.who)} refused to answer. Noted.`); else { say(`${N(st.who)} would ${st.opts[st.truth]}.`); say(st.by[st.truth].length ? 'Somebody’s been paying attention.' : 'Not one of you knew that.'); } }
    },
    gallery() { if (!fresh) return; say(pick('meet', ['Please meet ', 'Say hello to ', 'Fresh from the lab, it’s ', 'Don’t make eye contact with ']) + st.name + '.'); if (st.line) say(st.line, { pitch: pick('pitch', [.2, 1.9, .5, 1.6]), rate: pick('rate', [.85, 1.15, 1]) }); },
    duel() {
      const res = st.items.some(x => x.votes), had = was && was.v === 'duel' && was.items.some(x => x.votes);
      if (!fresh || (res && had)) return;
      if (!res) { say(st.final ? 'The grand final. Best in show, for double points.' : st.title); return; }
      const w = st.items.filter(x => x.win); say(!w.length ? 'No votes. Everybody goes home sad.' : w.length > 1 ? 'It’s a tie. Awkward for everyone.' : `${w[0].name}! ${pick('duel', ['A worthy winner.', 'Science has gone too far.', 'Beautiful. In its way.', 'Democracy at work.'])}`);
    },
    talk() {
      if (!st.live) { if (fresh) say(`Please welcome to the stage, ${N(st.who)}!`); return; }
      if (st.speech && st.speech.length) { const line = st.speech[st.speech.length - 1], old = was && was.v === 'talk' && was.speech ? was.speech[was.speech.length - 1] : ''; if (line !== old) say(line, { pitch: 1.4, rate: 1.1 }); } // real speakers get silence
    },
    words() { if (!fresh) return; say(st.title + (st.open ? '.' : '')); if (st.open && st.stars) say(`Plus ${st.stars} ${st.stars === 1 ? 'star' : 'stars'} from the crowd.`); },
    board() { if (fresh) say(/Last round/.test(st.kick) ? 'Last round. This time, the people in this room are on the board. Be kind.' : 'Everybody has a secret thing. Rate it on your phone.'); },
    profile() { if (!fresh) return; say(st.title + (/[?!.]$/.test(st.title) ? '' : '.')); if (st.answer !== undefined) say(st.by[st.answer].length ? pick('dialok', ['Good dials. Good guessing.', 'Somebody speaks fluent slider.', 'Well read.']) : pick('dialno', ['Those dials told us nothing.', 'A mystery for the ages.', 'I blame the dials.'])); },
    kitchen() {
      if (fresh || (was && was.step !== st.step)) {
        if (st.step === 'deal') { say(st.sh === 0 ? 'Find your buttons, and read them out loud.' : `Shift ${st.sh + 1}. New buttons.`); if (st.rule) say(`House rule: ${st.rule}.`); return; }
        if (st.step === 'shiftend') { say(pick('dinner', st.meter <= 0 ? BURN : SAVED)); if (st.loot && st.loot.length) say(st.meter <= 0 ? 'The thieves lose everything. Lovely.' : `And ${join(st.loot.slice(0, 3).map(x => N(x[0])))} had their hands in the snacks.`); return; }
        if (st.step === 'cook') { say('Go! Start shouting!'); return; }
      }
      if (!was || was.v !== 'kitchen') return;
      if (st.mis && !was.mis) say(st.mis.kind === 'freeze' ? 'Grandma’s looking! Nobody move!' : st.mis.kind === 'swap' ? 'Grandpa tidied up. You all have new buttons.' : st.mis.t, { rate: 1.2 });
      else if (st.thief && (!was.thief || was.thief.id !== st.thief.id)) say(`Somebody ate the ${st.thief.food}!`, { rate: 1.15 });
      else if (st.log && (!was.log || was.log.id !== st.log.id) && /^(Caught|Grandma s|\d+ in a row)/.test(st.log.t)) say(st.log.t, { rate: 1.15 });
    },
    scores() {
      if (!fresh) return; const o = st.order.filter(id => byId[id]), hi = o.length ? byId[o[0]].score : 0; if (!hi) { say('Nobody has any points. A bold strategy.'); return; }
      const top = o.filter(id => byId[id].score === hi); if (top.length > 1) say(`${join(top.map(N))} are tied at the top. Tense.`); else say(fill(pick('lead', LEAD), N(top[0]))); if (o.length > 2 && top.length < o.length) say(fill(pick('last', LASTP), N(o[o.length - 1])));
    },
    podium() {
      if (!fresh) return; const w = (st.champs || []).map(N); if (!w.length) { say('Nobody wins. Somehow, that feels right.'); return; } say(w.length > 1 ? `It’s a tie! ${join(w)} win together.` : `${w[0]} wins ${GAMES[s.game] ? GAMES[s.game].name : 'it'}!`);
      (st.awards || []).slice(0, 3).forEach(a => say(`${a.t}: ${N(a.id)}.`)); say(w.length > 1 ? 'Shake hands and share it.' : fill(pick('pod', PODIUM), w[0]));
    },
  };
  if (V[st.v]) V[st.v]();
  return out;
}

// ---- Saying it
const syn = typeof window !== 'undefined' && window.speechSynthesis, can = !!(syn && window.SpeechSynthesisUtterance);
let on = true, unlocked = false, run = 0, timer = null, keep = null, best = null, finish = null;
export const hasVoice = () => can;
export const hush = () => { run++; clearTimeout(timer); timer = null; keep = null; if (can) try { syn.cancel(); } catch (e) { } const f = finish; finish = null; if (f) f(); };
export const setVoice = v => { on = v; if (!v && can) try { syn.cancel(); } catch (e) { } };
// Browsers only allow speech after someone has clicked or pressed a key
export const unlockVoice = () => { if (!can || unlocked) return; unlocked = true; try { const u = new window.SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u); } catch (e) { } };
const choose = () => {
  if (best) return best; let v = []; try { v = syn.getVoices() || []; } catch (e) { } const en = v.filter(x => /^en/i.test(x.lang)); if (!en.length) return null;
  for (const n of ['Google UK English Male', 'Daniel', 'Google US English', 'Microsoft Guy', 'Alex', 'Samantha']) { const f = en.find(x => x.name.indexOf(n) === 0); if (f) return (best = f); }
  return (best = en.find(x => /US|GB/i.test(x.lang)) || en[0]);
};
if (can) try { syn.onvoiceschanged = () => { best = null; choose(); }; } catch (e) { }
const readMs = t => Math.max(1300, 650 + t.length * 58); // how long a caption stays up when nobody is talking
const spoken = t => t.replace(/_{2,}/g, ' blank ').replace(/([A-Z])\.(?=[A-Z]\.)/g, '$1 ').replace(/[“”"]/g, '').replace(/…/g, ', ').replace(/\s+/g, ' ');
export function speak(lines, { onLine = () => { }, onEnd = () => { } } = {}) {
  hush(); if (!lines || !lines.length) return; const me = ++run; finish = onEnd; let i = 0;
  const next = () => {
    if (me !== run) return; clearTimeout(timer); const l = lines[i++]; if (!l) { keep = null; const f = finish; finish = null; if (f) f(); return; }
    onLine(l.t); let done = false; const go = gap => { if (done || me !== run) return; done = true; clearTimeout(timer); timer = setTimeout(next, gap); };
    if (!can || !on || !unlocked || l.quiet) { timer = setTimeout(() => go(0), readMs(l.t)); return; }
    try {
      const u = keep = new window.SpeechSynthesisUtterance(spoken(l.t)); // 'keep' stops Chrome throwing the line away before it ends
      const v = choose(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.pitch = l.pitch === undefined ? 1 : l.pitch; u.rate = l.rate || 1.05;
      const t0 = Date.now(); u.onend = () => go(120); u.onerror = () => go(Math.max(0, readMs(l.t) - (Date.now() - t0))); if (syn.paused) syn.resume(); syn.speak(u);
      timer = setTimeout(() => { try { syn.cancel(); } catch (e) { } go(0); }, 3500 + l.t.length * 115); // some TVs never report the end
    } catch (e) { timer = setTimeout(() => go(0), readMs(l.t)); }
  };
  timer = setTimeout(next, 70); // Chrome drops a line spoken straight after a cancel
}

/* MODELCRAFT app: title menu, your desk (the story inbox), daily and endless modes, cutscenes,
   training with Dave, fights, and the spreadsheet editor they all share. */
(function () {
  const MC = window.MC;
  const $ = (s) => document.querySelector(s);
  const HINT_PENALTY = 30000;
  const FILL_PENALTY = 90000;
  const WRONG_PENALTY = 10000;
  const sfx = MC.audio.sfx;

  // ---------- persistence ----------
  const STORE_KEY = 'modelcraft.v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { saved = {}; }
  const STORY_V = 3; // ten rounds and a living inbox
  const newStory = () => ({ v: STORY_V, intro: false, beaten: {}, record: {}, trained: {}, read: {}, champion: false, box: [], stage: -1 });
  saved.best = saved.best || {};
  if (saved.story && saved.story.v === 2) saved.story.v = 3; // same rivals plus Brayden: keep the wins
  if (saved.story && saved.story.v !== STORY_V) { saved.storyV1 = saved.story; saved.story = null; } // old ladder, different rivals
  saved.story = Object.assign(newStory(), saved.story);
  saved.daily = saved.daily || {};
  saved.sound = saved.sound || 'all';
  saved.inf = Object.assign({ solved: 0, bestRun: 0, cells: 0, time: 0, recent: [], kinds: MC.KINDS.slice() }, saved.inf);
  if (!saved.inf.v) { saved.inf.v = 2; for (const k of ['fx', 'fund']) if (!saved.inf.kinds.includes(k)) saved.inf.kinds.push(k); }
  if (saved.inf.v === 2) { saved.inf.v = 3; saved.inf.kinds.push('trust'); }
  saved.inf.kinds = [...new Set(saved.inf.kinds)];
  // Generated puzzles change daily, so their split records only matter for today.
  for (const id of Object.keys(saved.best)) {
    if (!id.endsWith(MC.todayStr())) delete saved.best[id];
  }
  const persist = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* storage unavailable */ } };
  MC.audio.setLevel(saved.sound);

  // ---------- formatting ----------
  function fmtTime(ms, tenths = true) {
    const t = Math.max(0, ms) / 1000;
    const m = Math.floor(t / 60), s = t - m * 60;
    return `${m}:${tenths ? s.toFixed(1).padStart(4, '0') : String(Math.floor(s)).padStart(2, '0')}`;
  }
  function fmtDelta(ms) {
    const sign = ms < 0 ? '−' : '+';
    const t = Math.abs(ms) / 1000;
    return sign + (t >= 60 ? fmtTime(Math.abs(ms), false) : t.toFixed(1));
  }
  function fmtVal(v, fmt) {
    if (v === null || v === undefined) return '';
    if (MC.isErr(v)) return v.err === '#CIRC!' ? '#CIRC!' : v.err;
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (typeof v === 'string') return v;
    const paren = (s, neg) => (neg ? `(${s})` : s);
    const a = Math.abs(v), neg = v < -1e-9;
    switch (fmt) {
      case '%': return paren((a * 100).toFixed(1) + '%', neg);
      case 'x': return a.toFixed(1) + 'x';
      case 'x2': return a.toFixed(2) + 'x';
      case 'px': return paren('$' + a.toFixed(2), neg);
      case 'flag': return String(v);
      case 'r2': return v.toFixed(2);
      case 'r4': return v.toFixed(4);
      case 'n': return paren(a.toLocaleString('en-US', { maximumFractionDigits: Number.isInteger(a) || a >= 1000 ? 0 : 1 }), neg);
      case 'chk': return Math.abs(v) < 0.005 ? '0.0' : paren(a.toFixed(1), neg);
      default: return paren(a.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), neg);
    }
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------- shared bits ----------
  const starImg = (on, cls) => MC.icon('star', on ? '#f2b632' : '#d8cfb2', '#0b0a10', cls);
  const starsHtml = (n, big) => `<span class="stars${big ? ' big' : ''}" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => starImg(i <= n)).join('')}</span>`;
  const ava = MC.ava;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const BOSSES = MC.story.bosses;
  const first = (b) => ({ valuation: 'Dr. Groth', credit: 'Carl' }[b.id] || b.name.split(' ')[0]);
  const nextBoss = () => { const i = BOSSES.findIndex((b) => !saved.story.beaten[b.id]); return i === -1 ? BOSSES.length : i; };
  const unlocked = (i) => i <= nextBoss() || !!saved.story.beaten[BOSSES[i].id];
  const wonCount = () => BOSSES.filter((b) => saved.story.beaten[b.id]).length;
  function streak() {
    let ds = MC.todayStr();
    if (!saved.daily[ds]) ds = MC.addDays(ds, -1);
    let n = 0;
    while (saved.daily[ds]) { n++; ds = MC.addDays(ds, -1); }
    return n;
  }
  $('#desk').style.backgroundImage = MC.pattern('#8a5f35', '#7a5029');
  for (const id of ['daily', 'endless', 'play']) $('#' + id).style.backgroundImage = MC.pattern('#6b97c4', '#5f8ab6');

  // ---------- screens ----------
  const SCREENS = ['title', 'desk', 'daily', 'endless'];
  function showPage(name) {
    if (S) { stopClock(); S = null; }
    document.body.classList.remove('training');
    clearNotifs();
    $('#vs').hidden = true;
    $('#play').hidden = true;
    for (const p of SCREENS) $('#' + p).hidden = p !== name;
    if (name === 'title') renderTitle();
    if (name === 'desk') renderDesk();
    if (name === 'daily') renderDaily();
    if (name === 'endless') renderEndless();
    MC.audio.music(name === 'desk' ? 'desk' : 'title');
    const h = name === 'title' ? '' : '#' + name;
    if (location.hash !== h) history.replaceState(null, '', h || location.pathname);
    window.scrollTo(0, 0);
  }
  const goHome = () => { sfx('back'); showPage('title'); };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-go="title"]')) goHome(); });
  const backBtn = '<button class="btn" type="button" data-go="title">Menu</button>';

  // ---------- title ----------
  let pressed = false;
  const SOUND = { all: 'on', sfx: 'effects only', off: 'off' };
  function renderTitle(focusAct) {
    const nav = $('#titleMenu'), arrow = MC.icon('arrow', '#e9acb7');
    const item = (act, label, note = '') => `<button class="mi" type="button" data-act="${act}">${arrow}<span>${label}</span>${note ? `<small>${note}</small>` : ''}</button>`;
    nav.className = 'menu' + (pressed ? '' : ' press');
    if (!pressed) nav.innerHTML = item('play', 'PLAY');
    else {
      const n = wonCount(), today = saved.daily[MC.todayStr()];
      nav.innerHTML = item('story', 'STORY MODE', !saved.story.intro ? 'start here' : saved.story.champion ? 'champion' : `${n} of ${BOSSES.length} beaten`)
        + item('daily', 'DAILY CHALLENGE', today ? `done in ${fmtTime(today.time, false)}` : 'new today')
        + item('endless', 'ENDLESS', saved.inf.bestRun ? `best run ${saved.inf.bestRun}` : 'practice')
        + item('sound', 'SOUND', SOUND[saved.sound]);
    }
    const el = (focusAct && nav.querySelector(`[data-act="${focusAct}"]`)) || nav.firstElementChild;
    el.focus({ preventScroll: true });
    setOn(el);
  }
  function setOn(el) { document.querySelectorAll('.mi.on').forEach((x) => x.classList.remove('on')); if (el) el.classList.add('on'); }
  $('#titleMenu').addEventListener('mouseover', (e) => { const m = e.target.closest('.mi'); if (m && !m.classList.contains('on')) { m.focus({ preventScroll: true }); } });
  $('#titleMenu').addEventListener('focusin', (e) => { const m = e.target.closest('.mi'); if (m && !m.classList.contains('on')) { setOn(m); sfx('move'); } });
  $('#titleMenu').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    sfx('pick');
    if (act === 'play') { pressed = true; MC.audio.music('title'); renderTitle(); }
    if (act === 'story') startStory();
    if (act === 'daily') showPage('daily');
    if (act === 'endless') showPage('endless');
    if (act === 'sound') {
      saved.sound = { all: 'sfx', sfx: 'off', off: 'all' }[saved.sound];
      persist();
      MC.audio.setLevel(saved.sound);
      renderTitle('sound');
    }
  });
  // Arrow keys walk the buttons on every menu screen; Escape goes back.
  document.addEventListener('keydown', (e) => {
    if (S || document.querySelector('dialog[open]')) return;
    const scr = SCREENS.map((id) => $('#' + id)).find((x) => !x.hidden);
    if (!scr) return;
    if (e.key === 'Escape') {
      if (scr.id !== 'title') goHome();
      else if (pressed) { pressed = false; sfx('back'); renderTitle(); }
      return;
    }
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    const all = [...scr.querySelectorAll('button:not([disabled])')];
    if (!all.length) return;
    e.preventDefault();
    const i = all.indexOf(document.activeElement);
    all[i === -1 ? 0 : (i + d + all.length) % all.length].focus();
    if (scr.id !== 'title') sfx('move');
  });

  // ---------- story: your desk ----------
  let openMail = null; // 'welcome' or a boss index
  async function startStory() {
    if (!saved.story.intro) {
      SCREENS.forEach((p) => { $('#' + p).hidden = true; });
      for (const sc of MC.story.opening) if (await playScene(sc.lines, { place: sc.scene, cta: 'Next' }) === 'skip') break;
      saved.story.intro = true;
      persist();
      startTraining('basics');
      return;
    }
    openMail = null;
    showPage('desk');
  }
  const bossDef = (i) => MC.story.level(i, MC.todayStr());
  const { people: PEOPLE, mails: MAILS, texts: TEXTS } = MC.inbox;
  const QUESTS = MAILS.filter((m) => m.quest);
  const questsDone = () => QUESTS.filter((m) => saved.story.trained[m.quest]).length;
  const TAUNTS = BOSSES.flatMap((b) => b.taunts);
  const mailById = (id) => MAILS.find((m) => m.id === id) || TAUNTS.find((m) => m.id === id);
  const sideMail = (key) => (String(key).startsWith('side:') ? mailById(key.slice(5)) : undefined);
  const face = (who, cls) => (PEOPLE[who].tile ? MC.tile(...PEOPLE[who].tile) : ava(who, cls));
  // Pick who writes next at random; each person's own story still arrives in order.
  // Each round you win lets every contact write one more, and only so many people write per round.
  const mailCap = () => (saved.story.champion ? Infinity : nextBoss() === 0 ? 3 : 5);
  const mailFull = () => saved.story.box.filter((x) => x.at === nextBoss()).length >= mailCap();
  function deliver(count, quest) {
    const st = saved.story, got = new Set(st.box.map((x) => x.id)), out = [];
    for (let k = 0; k < count && !mailFull(); k++) {
      const last = st.box.length ? mailById(st.box[st.box.length - 1].id)?.who : '';
      const heads = Object.keys(PEOPLE).map((who) => MAILS.filter((m) => m.who === who))
        .map((own) => { const i = own.findIndex((m) => !got.has(m.id)); return i <= nextBoss() ? own[i] : null; })
        .filter((m) => m && (m.from || 0) <= wonCount());
      const pool = quest && !k && heads.some((m) => m.quest) ? heads.filter((m) => m.quest) : heads.length > 1 ? heads.filter((m) => m.who !== last) : heads;
      if (!pool.length) break;
      const m = pool[Math.floor(Math.random() * pool.length)];
      got.add(m.id); out.push(m);
      st.box.push({ id: m.id, at: nextBoss() });
    }
    persist();
    return out;
  }
  // The rival you haven't beaten writes too, a little ruder each time. Losing to them earns one special email.
  // Taunts use the same mail cap as everybody else, so after a loss it takes an older taunt's place if the box is full.
  function taunt(lost) {
    const st = saved.story, at = nextBoss(), b = BOSSES[at];
    const m = b && b.taunts.find((x) => !!x.lost === !!lost && !st.box.some((y) => y.id === x.id));
    if (!m) return null;
    if (mailFull()) {
      const old = lost ? st.box.findIndex((x) => x.at === at && mailById(x.id)?.boss) : -1;
      if (old < 0) return null;
      st.box.splice(old, 1);
    }
    st.box.push({ id: m.id, at });
    persist();
    return m;
  }
  // While you sit at your desk, somebody writes every so often: your rival, then somebody else, in turn.
  setInterval(() => {
    const st = saved.story;
    if (S || $('#desk').hidden || document.hidden || document.querySelector('dialog[open]') || !st.trained.basics) return;
    const lastIn = st.box.filter((x) => x.at === nextBoss()).pop();
    const m = (!mailById(lastIn?.id)?.boss && taunt()) || deliver(1)[0] || taunt();
    if (!m) return;
    const had = document.activeElement?.dataset?.mail, list = $('#desk .mails'), top = list.scrollTop;
    list.innerHTML = mailRows();
    list.scrollTop = top;
    if (had) $(`[data-mail="${had}"]`)?.focus({ preventScroll: true });
    const b = m.boss && BOSSES.find((x) => x.id === m.boss);
    notify({ avatar: b ? ava(b.id, '', 'smug') : face(m.who), name: b ? b.name : PEOPLE[m.who].name, app: 'New mail', text: b ? fillText(m.subject, bossDef(nextBoss())) : m.subject, tone: b && 'smug' });
  }, 22000);
  function mailRows() {
    const st = saved.story, next = nextBoss(), rows = [];
    const row = (key, pic, from, subject, tag) => `<li><button type="button" data-mail="${key}" ${String(openMail) === String(key) ? 'aria-current="true"' : ''}>${pic}<div><b><span class="sub">${esc(from)}</span>${tag}</b><span class="sub">${esc(subject)}</span></div></button></li>`;
    const NEW = '<span class="tag new">NEW</span>';
    if (mailFull() && next < BOSSES.length) rows.push(`<li class="mailnote">No more mail for now. Beat ${esc(BOSSES[next].name)} to hear from more people.</li>`);
    for (let i = BOSSES.length; i >= 0; i--) {
      const b = BOSSES[i], won = b && st.beaten[b.id];
      if (b && (won || i <= next)) rows.push(row(i, ava(b.id), b.name, fillText(b.mail.subject, bossDef(i)), won ? '<span class="tag">WON</span>' : `<span class="tag boss">FIGHT</span>`));
      for (const x of st.box.filter((y) => y.at === i).reverse()) {
        const m = mailById(x.id);
        if (m && m.boss) rows.push(row('side:' + m.id, ava(m.boss, '', 'smug'), BOSSES[i].name, fillText(m.subject, bossDef(i)), st.read[m.id] ? '' : NEW));
        else if (m) rows.push(row('side:' + m.id, face(m.who), PEOPLE[m.who].name, m.subject, m.quest ? (st.trained[m.quest] ? '<span class="tag">DONE</span>' : '<span class="tag quest">QUEST</span>') : st.read[m.id] ? '' : NEW));
      }
    }
    rows.push(row('welcome', ava('dave'), 'Dave Dividend', MC.story.welcome.subject, st.trained.basics ? '<span class="tag">DONE</span>' : ''));
    return rows.join('');
  }
  function renderDesk() {
    const st = saved.story, next = nextBoss();
    if (openMail === null) openMail = !st.trained.basics && !st.beaten[BOSSES[0].id] ? 'welcome' : Math.min(next, BOSSES.length - 1);
    if (st.trained.basics && st.stage !== next) { // a new round brings news from outside
      st.stage = next;
      deliver(2, next > 0 && Math.random() < 0.75);
    }
    const rivals = BOSSES.map((b, i) => {
      const won = st.beaten[b.id], known = won || i <= next;
      return `<li class="${won ? 'won' : i === next ? 'now' : 'locked'}">${ava(b.id, known ? '' : 'shade')}${won ? '<span class="stamp">BEATEN</span>' : ''}${known ? esc(b.name) : '???'}</li>`;
    }).join('');
    $('#desk').innerHTML = `
      <header class="bar">${backBtn}<h1>Your desk, Silvergirl & Co.</h1>
        <div class="right"><span>${questsDone()} of ${QUESTS.length} side quests</span><span>${st.champion ? 'World Cup champion' : `${wonCount()} of ${BOSSES.length} beaten`}</span><button class="tbtn" type="button" id="wipeStory">Restart story</button></div></header>
      <div class="monitor">
        <div class="screenbox">
          <ol class="rivals" aria-label="All ten rounds">${rivals}</ol>
          <div class="mailapp"><ol class="mails" aria-label="Inbox">${mailRows()}</ol><article class="mailview" id="mailView"></article></div>
        </div>
        <div class="chin"><span>SILVERGIRL 386</span><i></i></div>
      </div>`;
    renderMail();
  }
  function renderMail() {
    const st = saved.story, el = $('#mailView');
    const body = (ls) => `<div class="m-body">${ls.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`;
    if (openMail === 'welcome') {
      const w = MC.story.welcome;
      el.innerHTML = `<div class="m-head">${ava('dave', 'lg')}<div><h2>${esc(w.subject)}</h2><p>From <strong>Dave Dividend</strong>, your manager</p><p>${w.time}</p></div></div>${body(w.body)}
        <div class="steps"><button class="btn${st.trained.basics ? '' : ' primary'}" type="button" data-act="train" data-id="basics">${st.trained.basics ? 'Repeat lesson' : 'Start lesson'}<small>Your first model</small></button></div>`;
      return;
    }
    const side = sideMail(openMail);
    if (side) {
      const p = PEOPLE[side.who], q = side.quest && MC.training.lessons[side.quest], done = q && st.trained[side.quest];
      if (!st.read[side.id]) { st.read[side.id] = true; persist(); $(`[data-mail="${openMail}"] .tag.new`)?.remove(); }
      if (side.boss) {
        const i = BOSSES.findIndex((b) => b.id === side.boss), b = BOSSES[i], d = bossDef(i), won = st.beaten[b.id], ready = st.trained[b.id];
        el.innerHTML = `<div class="m-head">${ava(b.id, 'lg', won ? 'hurt' : side.lost ? 'smug' : 'angry')}<div><h2>${esc(fillText(side.subject, d))}</h2><p>From <strong>${esc(b.name)}</strong>, ${won ? 'who you beat' : 'still waiting for you'}</p><p>${side.time}</p></div></div>${body(side.body.map((x) => fillText(x, d)))}
          ${won ? '' : `<div class="steps"><button class="btn${ready ? '' : ' primary'}" type="button" data-act="train" data-id="${b.id}">Train first<small>${esc(b.model)} with Dave</small></button>
          <button class="btn${ready ? ' primary' : ''}" type="button" data-act="fight" data-id="${i}">${side.lost ? 'Take the rematch' : 'Accept the fight'}<small>${esc(first(b))} needs ${fmtTime(bossTime(i), false)}</small></button></div>`}`;
        return;
      }
      el.innerHTML = `<div class="m-head">${face(side.who, 'lg')}<div><h2>${esc(side.subject)}</h2><p>From <strong>${esc(p.name)}</strong>, ${esc(p.role)}</p><p>${side.time}</p></div></div>${body(side.body)}
        ${q ? `<div class="steps"><button class="btn${done ? '' : ' primary'}" type="button" data-act="train" data-id="${side.quest}">${done ? 'Ride again' : 'Start side quest'}<small>${esc(q.title)}</small></button></div>` : ''}`;
      return;
    }
    const b = BOSSES[openMail], def = bossDef(openMail), won = st.beaten[b.id], rec = st.record[b.id];
    if (!st.read[b.id]) { st.read[b.id] = true; persist(); sfx('mail'); }
    const T = (x) => fillText(x, def), done = st.trained[b.id];
    const cells = MC.buildLevel(def).targets.length;
    el.innerHTML = `
      <div class="m-head">${ava(b.id, 'lg', won ? 'hurt' : 'idle')}<div><h2>${esc(T(b.mail.subject))}</h2>
        <p>From <strong>${esc(b.name)}</strong>, ${esc(b.facet)}</p><p>${b.mail.time}</p>
        <p>At stake: <strong>${esc(def.company)}</strong></p></div></div>
      ${body(b.mail.body.map(T))}
      <div class="tip">${ava('dave')}<div><p><b>Dave says</b>${esc(b.mail.tip)}</p><p><b>${won ? `Why ${esc(first(b))} is like that` : 'What Dave’s heard'}</b>${esc(won ? b.truth : b.rumour)}</p></div></div>
      <div class="steps">
        <div class="stepbox">1. Read<small>${won ? `Beaten${rec && rec.margin ? `, won by ${fmtTime(rec.margin, false)}` : ''}` : 'Done'}</small></div>
        <button class="btn${done || won ? '' : ' primary'}" type="button" data-act="train" data-id="${b.id}">2. Train<small>${done ? 'Done. Train again?' : `Learn ${esc(b.model.toLowerCase().replace('dcf with wacc', 'the DCF'))} with Dave`}</small></button>
        <button class="btn${done || won ? ' primary' : ''}" type="button" data-act="fight" data-id="${openMail}">3. ${won ? 'Rematch' : 'Fight'}<small>${cells} cells. ${esc(first(b))} needs ${fmtTime(bossTime(openMail), false)}</small></button>
      </div>`;
  }
  $('#desk').addEventListener('click', (e) => {
    const m = e.target.closest('[data-mail]');
    if (m) { const k = m.dataset.mail, top = $('#desk .mails').scrollTop; openMail = /^\d+$/.test(k) ? +k : k; sfx('pick'); renderDesk(); $('#desk .mails').scrollTop = top; $(`[data-mail="${k}"]`).focus({ preventScroll: true }); if (innerWidth <= 1020) $('#mailView').scrollIntoView({ block: 'start' }); return; }
    const a = e.target.closest('[data-act]');
    if (a) { sfx('pick'); if (a.dataset.act === 'train') startTraining(a.dataset.id); else startBoss(+a.dataset.id); return; }
    if (e.target.closest('#wipeStory') && confirm('Restart the story from day one? Your daily and endless records are kept.')) { saved.story = newStory(); openMail = null; persist(); startStory(); }
  });
  function bossTime(i) { return bossDef(i).par * BOSSES[i].pace * 1000; }

  // ---------- daily ----------
  let dailyShown = '';
  function renderDaily() {
    const ds = MC.todayStr();
    if (dailyShown !== ds) { // a new day: get its model first
      dailyShown = ds;
      MC.loadDaily(ds).then(() => { if (!$('#daily').hidden) renderDaily(); });
      return;
    }
    const def = MC.daily(ds), res = saved.daily[ds];
    $('#daily').innerHTML = `
      <header class="bar">${backBtn}<h1>Daily challenge</h1></header>
      <section class="win"><div class="winbar"><span>Puzzle ${MC.dayIndex(ds) + 1}</span><span class="progress">Next in <span id="dailyCountdown"></span></span></div>
        <div class="pad">
          <h2 class="bigname">${esc(MC.KIND_NAMES[def.kind])}</h2>
          <p class="lede">Today’s company is ${esc(def.company)}. Everyone gets the same sheet. Build it as fast as you can.</p>
          <div class="row"><button class="btn primary big" id="dailyGo" type="button">${res ? 'Run it again' : 'Start the run'}</button></div>
          <dl class="stats">
            <div><dt>Cells</dt><dd>${MC.buildLevel(def).targets.length}</dd></div>
            <div><dt>Par</dt><dd>${fmtTime(def.par * 1000, false)}</dd></div>
            <div><dt>Your time</dt><dd>${res ? fmtTime(res.time, false) : '-'}</dd></div>
            <div><dt>Streak</dt><dd>${plural(streak(), 'day')}</dd></div>
          </dl>
          <div class="week" aria-label="Last 7 days">${Array.from({ length: 7 }, (_, i) => {
            const d = MC.addDays(ds, i - 6), r = saved.daily[d];
            const [y, m, dd] = d.split('-').map(Number);
            return `<div class="${r ? 'did' : ''}${d === ds ? ' today' : ''}" title="${esc(MC.KIND_NAMES[MC.dailyKind(d)])}">${new Date(y, m - 1, dd).toLocaleDateString('en-US', { weekday: 'short' })}<br>${r ? starsHtml(r.stars) : ''}</div>`;
          }).join('')}</div>
        </div></section>`;
    $('#dailyGo').addEventListener('click', () => { sfx('pick'); openDaily(); });
    $('#dailyGo').focus({ preventScroll: true });
    tickCountdown();
  }
  function tickCountdown() {
    const el = $('#dailyCountdown');
    if (!el || $('#daily').hidden) return;
    if (MC.todayStr() !== dailyShown) { renderDaily(); return; }
    const now = new Date();
    const s = Math.max(0, Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
    el.textContent = `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}s`;
  }
  setInterval(tickCountdown, 1000);

  // ---------- endless ----------
  let infRun = 0;
  function renderEndless() {
    const I = saved.inf;
    $('#endless').innerHTML = `
      <header class="bar">${backBtn}<h1>Endless</h1></header>
      <section class="win"><div class="winbar"><span>New run</span></div><div class="pad">
        <p class="lede">A new company every time. Each sheet you clear makes the next one harder: fewer rows filled in for you, longer timelines.</p>
        <div class="chips" role="group" aria-label="Models in the mix">${MC.KINDS.map((k) => `<button type="button" class="chip${I.kinds.includes(k) ? ' on' : ''}" data-kind="${k}" aria-pressed="${I.kinds.includes(k)}">${esc(MC.KIND_NAMES[k])}</button>`).join('')}</div>
        <div class="row"><button class="btn primary big" type="button" id="infGo">Start a run</button></div>
        <dl class="stats">
          <div><dt>Solved</dt><dd>${I.solved}</dd></div><div><dt>Longest run</dt><dd>${I.bestRun}</dd></div>
          <div><dt>Cells built</dt><dd>${I.cells.toLocaleString('en-US')}</dd></div><div><dt>Time</dt><dd>${fmtTime(I.time, false)}</dd></div>
        </dl></div></section>
      <section class="win"><div class="winbar"><span>Recent sheets</span></div><div class="pad">
        ${I.recent.length ? `<table class="recent"><tbody>${I.recent.map((x) => `<tr><td>${esc(MC.KIND_NAMES[x.kind])}</td><td>${esc(x.company)}</td><td>${fmtTime(x.time, false)} ${starsHtml(x.stars)}</td></tr>`).join('')}</tbody></table>` : '<p>Nothing yet. Start a run.</p>'}
      </div></section>`;
  }
  $('#endless').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) {
      const k = chip.dataset.kind, ks = saved.inf.kinds;
      if (ks.includes(k)) { if (ks.length > 1) ks.splice(ks.indexOf(k), 1); else toast('Keep at least one model in the mix.'); }
      else ks.push(k);
      persist(); sfx('move'); renderEndless();
      $(`[data-kind="${k}"]`).focus();
      return;
    }
    if (e.target.closest('#infGo')) { sfx('pick'); infRun = 0; nextInfinite(); }
  });
  function nextInfinite() {
    const kinds = saved.inf.kinds;
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const seed = `inf:${Date.now()}:${Math.floor(Math.random() * 1e9)}`;
    const def = MC.generate(kind, seed, { year: new Date().getFullYear(), periods: infRun >= 3 ? 6 : 4, prebuilt: Math.max(0, 0.6 - 0.1 * infRun), peers: infRun >= 4 ? 6 : 5 });
    def.module = `Endless, sheet ${infRun + 1}`;
    openLevel(def, { mode: 'infinite', run: infRun });
  }
  function openDaily() {
    const ds = MC.todayStr();
    openLevel(MC.daily(ds), { mode: 'daily', date: ds });
  }
  async function startBoss(i) {
    if (!unlocked(i)) return showPage('desk');
    const b = BOSSES[i], ds = MC.todayStr(), def = bossDef(i);
    if (S) { stopClock(); S = null; }
    clearNotifs();
    openMail = i;
    history.replaceState(null, '', `#story-${i + 1}`);
    MC.audio.music(null);
    await playScene(b.intro, { boss: b, def, place: b.scene, cta: 'Fight' });
    if (location.hash !== `#story-${i + 1}` || S) return; // navigated away during the scene
    openLevel(def, { mode: 'story', bossIdx: i, boss: b, date: ds });
  }

  // ---------- cutscenes ----------
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fillText(t, def, sheet, values) {
    return t.replace(/\{(\w+)\}/g, (m, k) => {
      if (def && typeof def[k] === 'string') return def[k];
      if (sheet && values && sheet.rowOf[k] !== undefined) {
        const r = sheet.rowOf[k];
        let last = null, fmt;
        for (let c = 1; c < sheet.ncols; c++) {
          const cell = sheet.cells.get(MC.key(r, c));
          const v = cell && values.get(cell.key);
          if (typeof v === 'number') { last = v; fmt = cell.fmt; }
        }
        if (last !== null) return fmtVal(last, fmt);
      }
      return m;
    });
  }
  // Plays [speaker, text, mood] lines over a pixel backdrop. Resolves 'skip' or 'end'.
  function playScene(lines, { boss, def, sheet, values, place, mood = 'idle', cta = 'Next' } = {}) {
    return new Promise((resolve) => {
      const dlg = $('#sceneDlg');
      dlg.innerHTML = `<button class="tbtn sc-skip" type="button" data-act="skip">Skip</button>
        <div class="stage"><canvas width="1024" height="576"></canvas>
        <div class="talk"><div class="who"></div><p class="line" aria-live="polite"></p><div class="more"><button class="btn primary" type="button" data-act="next">Next</button></div></div></div>`;
      const cx = dlg.querySelector('canvas').getContext('2d');
      cx.imageSmoothingEnabled = false;
      const box = dlg.querySelector('.talk'), who = dlg.querySelector('.who'), out = dlg.querySelector('.line'), btn = dlg.querySelector('[data-act="next"]');
      const idOf = (w) => (w === 'y' ? 'you' : w === 'v' ? 'cfo' : w === 'd' ? 'dave' : w === 'b' ? boss.id : w === 'n' ? null : w);
      const nameOf = (id) => (id === 'you' ? 'YOU' : id === 'dave' ? 'DAVE' : first(BOSSES.find((b) => b.id === id)).toUpperCase());
      const hasYou = lines.some((l) => l[0] === 'y');
      let i = -1, full = '', shown = 0, speaking = null, right = null, face = mood, timer = 0, anim = 0, t = 0, how = 'end';
      const tint = document.createElement('canvas'), tc = tint.getContext('2d');
      const FLOOR = 408; // the dialogue box starts just above this line
      // Sheets come in two sizes; whole-number scales keep their pixels square and their heads level.
      const put = (id, m, side, lit, bob) => {
        const sp = MC.sprite(id, m), k = sp.width > 110 ? 3 : 4, w = sp.width * k, h = sp.height * k;
        tint.width = sp.width; tint.height = sp.height;
        if (id === 'you' && m !== 'smug') { tc.translate(sp.width, 0); tc.scale(-1, 1); }
        tc.drawImage(sp, 0, 0);
        if (!lit) { tc.globalCompositeOperation = 'source-atop'; tc.fillStyle = 'rgba(11,10,16,.5)'; tc.fillRect(0, 0, sp.width, sp.height); }
        cx.drawImage(tint, side === 'l' ? 40 : side === 'r' ? 984 - w : (1024 - w) / 2, FLOOR - h + (lit ? 0 : 8) + bob, w, h);
      };
      function draw() {
        t++;
        cx.drawImage(MC.backdrop(place || 'office'), 0, 0, 1024, 576);
        const talking = shown < full.length && !reduceMotion();
        const show = (id, side) => put(id, id === speaking ? face : id === right && id !== 'you' ? mood : 'idle', side, speaking === id, id === speaking && talking && t % 4 < 2 ? 4 : 0);
        if (hasYou) show('you', 'l');
        if (right) show(right, hasYou ? 'r' : 'c');
      }
      function reveal() {
        if (shown >= full.length) { clearInterval(timer); btn.hidden = false; return; }
        shown++;
        out.textContent = full.slice(0, shown);
        if (shown % 3 === 0 && full[shown] !== ' ') sfx(speaking === 'you' || !speaking ? 'blipA' : 'blipB');
      }
      const finishLine = () => { shown = full.length; out.textContent = full; clearInterval(timer); btn.hidden = false; };
      function next() {
        if (shown < full.length) { finishLine(); return; }
        if (++i >= lines.length) { dlg.close(); return; }
        const [w, raw, mo] = lines[i];
        speaking = idOf(w);
        full = fillText(raw, def, sheet, values);
        shown = 0;
        if (speaking && speaking !== 'you') right = speaking;
        face = mo || (speaking === 'you' ? 'idle' : /[A-Z]{5,}/.test(full) && mood !== 'hurt' ? 'angry' : mood);
        box.classList.toggle('narr', !speaking);
        who.textContent = speaking ? nameOf(speaking) : '';
        box.style.setProperty('--wc', speaking === 'you' ? '#35587c' : speaking === 'dave' ? '#2a8a5a' : (BOSSES.find((b) => b.id === speaking) || {}).color || '#35587c');
        out.textContent = '';
        btn.textContent = i === lines.length - 1 ? cta : 'Next';
        clearInterval(timer);
        if (reduceMotion()) finishLine(); else timer = setInterval(reveal, 24);
        draw();
      }
      if (boss) right = boss.id;
      dlg.onclick = (e) => { if (e.target.closest('[data-act="skip"]')) { how = 'skip'; dlg.close(); } else next(); };
      dlg.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('[data-act]')) { e.preventDefault(); next(); } };
      dlg.oncancel = () => { how = 'skip'; };
      dlg.addEventListener('close', () => { clearInterval(timer); clearInterval(anim); resolve(how); }, { once: true });
      dlg.showModal();
      btn.focus();
      anim = setInterval(draw, 70);
      next();
    });
  }

  // ---------- versus and knockout ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function showVs() {
    const snap = S, b = S.ctx.boss, vs = $('#vs');
    vs.className = 'vs';
    vs.style.setProperty('--bc', b.color);
    vs.innerHTML = `<div class="round">${b.id === 'cfo' ? 'FINAL ROUND' : `ROUND ${S.ctx.bossIdx + 1}`}</div>
      <div class="vs-inner"><div class="vs-side you">${ava('you', 'xl')}<b>YOU</b></div><div class="vs-count" id="vsCount">VS</div>
      <div class="vs-side foe">${ava(b.id, 'xl', 'smug')}<b>${esc(b.name.toUpperCase())}</b></div></div>
      <p>First to a correct sheet ${b.id === 'cfo' ? 'runs' : 'keeps'} ${esc(S.def.company)}.</p>`;
    vs.hidden = false;
    await wait(1100);
    for (const c of ['3', '2', '1', 'GO!']) {
      if (S !== snap) break;
      const el = $('#vsCount');
      el.textContent = c;
      el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
      sfx(c === 'GO!' ? 'go' : 'count');
      await wait(c === 'GO!' ? 450 : 600);
    }
    vs.hidden = true;
  }
  async function showKo(word, id, mood) {
    const vs = $('#vs');
    vs.className = 'vs ko';
    vs.innerHTML = `<div class="vs-inner">${ava(id, 'xl hit', mood)}</div><div class="vs-count beat">${word}</div>`;
    vs.hidden = false;
    await wait(1500);
    vs.hidden = true;
  }

  // ---------- phone messages ----------
  function notify({ avatar, name, app, text, tone }) {
    const box = $('#notifs');
    const el = document.createElement('div');
    el.className = 'notif' + (tone ? ' ' + tone : '');
    el.innerHTML = `${avatar}<div class="n-body"><div class="n-app"><span>${esc(app)}</span><span>now</span></div><b>${esc(name)}</b><p>${esc(text)}</p></div>`;
    box.prepend(el);
    sfx('text');
    while (box.children.length > 2) box.lastChild.remove();
    const gone = () => { el.classList.add('out'); setTimeout(() => el.remove(), 120); };
    setTimeout(gone, 6500);
    el.addEventListener('click', gone);
  }
  function clearNotifs() { $('#notifs').innerHTML = ''; }
  const TONE = { angry: 'angry', furious: 'angry', panic: 'angry', trash: 'smug', gloat: 'smug', closing: 'smug' };
  const FACE = { angry: 'angry', furious: 'shout', panic: 'hurt', stumble: 'hurt', trash: 'smug', gloat: 'smug', closing: 'smug', wrong: 'smug', hardcode: 'smug', error: 'smug' };
  function bossSay(kind, force) {
    const b = S && S.ctx.boss;
    const lines = b && b.lines[kind];
    if (!lines) return;
    const now = performance.now();
    const gap = ['wrong', 'hardcode', 'error'].includes(kind) ? 3500 : 6000;
    if (!force && now - S.lastTaunt < gap) return;
    S.lastTaunt = now;
    const i = (S.tidx[kind] = S.tidx[kind] === undefined ? Math.floor(Math.random() * lines.length) : S.tidx[kind] + 1) % lines.length;
    notify({ avatar: ava(b.id, '', FACE[kind] || 'idle'), name: b.name, app: b.app, text: fillText(lines[i], S.def), tone: TONE[kind] });
  }
  function cameo() {
    const c = TEXTS[Math.floor(Math.random() * TEXTS.length)], p = PEOPLE[c.who];
    notify({ avatar: face(c.who), name: p.name, app: p.app, text: c.text });
    S.lastTaunt = performance.now();
  }

  // ---------- play state ----------
  let S = null;
  let td = []; // td[r][c]

  function openLevel(def, ctx) {
    const sheet = MC.buildLevel(def);
    clearNotifs();
    S = {
      def, sheet, ctx,
      race: ctx.boss ? buildRace(def, sheet, ctx.boss) : null,
      mood: 'even', said: new Set(), lastTaunt: 0, tidx: {}, nextPing: 25000 + Math.random() * 15000, you: 0,
      user: new Map(), results: new Map(), values: new Map(),
      cur: { r: 0, c: 1 }, anchor: { r: 0, c: 1 }, far: { r: 0, c: 1 }, tabFrom: null, showF: false,
      edit: null, undo: [], redo: [], clip: null,
      acc: 0, t0: 0, running: false, pen: 0,
      hints: new Set(), filled: new Set(), misses: 0,
      splits: new Map(), done: false, step: -1,
    };
    const f = sheet.cells.get(sheet.order[0]);
    setCur(f.r, f.c);
    SCREENS.forEach((p) => { $('#' + p).hidden = true; });
    $('#play').hidden = false;
    const train = ctx.mode === 'train';
    document.body.classList.toggle('training', train);
    $('#coach').hidden = !train;
    $('#pointer').hidden = true;
    $('#winTitle').textContent = train ? 'Training sheet' : def.company;
    S.hash = ctx.mode === 'story' ? `#story-${ctx.bossIdx + 1}` : train ? '#' + def.id : ctx.mode === 'daily' ? '#daily' : '#endless';
    history.replaceState(null, '', S.hash);
    window.scrollTo(0, 0);
    buildGrid();
    showAnts();
    recalc();
    renderHud();
    renderSelection();
    renderSplits();
    renderProgress();
    updateClock();
    MC.audio.music(train ? 'desk' : 'battle');
    if (train) coachNext();
    else showIntro();
  }

  // ---------- heads-up display ----------
  function renderHud() {
    const hud = $('#hud'), { mode, boss, bossIdx } = S.ctx;
    $('#ghost').hidden = true;
    if (!boss) {
      hud.className = 'hud simple';
      hud.innerHTML = mode === 'train'
        ? `<div class="what"><b>${S.def.loot ? 'SIDE QUEST' : 'TRAINING'}</b>${esc(S.def.title)}</div><div class="pips" id="pips"></div><div class="tail"><button class="tbtn" type="button" data-hud="${saved.story.trained[S.ctx.id] || S.def.loot ? 'leave">Leave' : 'skip">Skip tutorial'}</button></div>`
        : `<div class="what"><b>${esc(S.def.module.split(/[,#]/)[0].trim().toUpperCase())}</b>${esc(S.def.title)}</div><div class="tail"><span class="pen" id="pen"></span><span class="clock" id="clock"></span><button class="tbtn" type="button" data-hud="pause">Pause</button></div>`;
      return;
    }
    hud.className = 'hud fight';
    hud.innerHTML = `
      <div class="corner"><div id="youAva">${ava('you', 'md')}</div><div class="meta"><div class="nm">YOU<span id="youN"></span></div><div class="hp" role="img" aria-label="Your health"><i id="youHp"></i></div></div></div>
      <div class="mid-hud"><div class="clock" id="clock"></div><span class="lead" id="raceLead"></span><button class="tbtn" type="button" data-hud="pause">Pause</button></div>
      <div class="corner foe"><div class="meta"><div class="nm">${esc(first(boss).toUpperCase())}<span id="bossN"></span></div><div class="hp" role="img" aria-label="${esc(boss.name)}’s health"><i id="bossHp"></i></div></div><div id="bossAva">${ava(boss.id, 'md')}</div></div>`;
    $('#ghost').innerHTML = ava(boss.id, 'xs');
    $('#ghost').style.setProperty('--bc', boss.color);
    renderRace();
  }
  $('#hud').addEventListener('click', (e) => {
    const a = e.target.closest('[data-hud]')?.dataset.hud;
    if (!a || !S || S.countdown) return;
    sfx('pick');
    if (a === 'skip') { // counts as trained, so the desk moves you on to the fight
      const { id } = S.ctx;
      saved.story.trained[id] = saved.story.intro = true;
      persist();
      openMail = id === 'basics' ? null : openMail;
      showPage('desk');
    } else if (a === 'leave' || S.done) leave(); else showIntro();
  });
  function setFace(side, id, mood) {
    const img = $(`#${side}Ava img`);
    if (img && img.dataset.m !== mood) { img.src = MC.spriteUrl(id, mood); img.dataset.m = mood; }
  }
  function smack(side, text) { // shake a fighter and float a hit label over them
    const box = $(`#${side}Ava`), a = box && box.firstElementChild;
    if (!a) return;
    a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit');
    const p = document.createElement('span');
    p.className = 'pow' + (side === 'you' ? ' ouch' : '');
    p.textContent = text;
    const r = a.getBoundingClientRect();
    p.style.cssText = `position:fixed;top:${r.bottom + 2}px;${side === 'you' ? `left:${r.left}px` : `right:${innerWidth - r.right}px`}`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }

  // ---------- the fight ----------
  // The boss builds the same targets row by row: a fresh formula takes a while, filling it across is quick.
  // Boss time runs on your clock plus your penalties, so hints hand them free time. They also make a mistake or two.
  function buildRace(def, sheet, boss) {
    const r = MC.rng(`race:${def.id}`);
    const total = def.par * boss.pace * 1000;
    const cells = sheet.order.map((k) => sheet.cells.get(k));
    const w = [];
    let rowJ = 1;
    cells.forEach((c, i) => {
      const fresh = i === 0 || cells[i - 1].r !== c.r;
      if (fresh) rowJ = r.float(0.65, 1.45);
      w.push((fresh ? 1 : 0.22) * rowJ);
    });
    const nSt = cells.length > 20 ? 2 : 1;
    const stumbles = [];
    for (let k = 0; k < nSt; k++) stumbles.push({ i: Math.floor(cells.length * r.float(0.2 + k * 0.4, 0.45 + k * 0.4)), d: total * r.float(0.04, 0.08) });
    const work = total - stumbles.reduce((a, s) => a + s.d, 0);
    const sum = w.reduce((a, b) => a + b, 0);
    const times = [];
    let t = 0;
    cells.forEach((c, i) => {
      for (const s of stumbles) if (s.i === i) { s.at = t + 800; t += s.d; }
      t += (w[i] / sum) * work;
      times.push(t);
    });
    return { total, times, cells, stumbles, done: 0 };
  }
  const youDone = () => S.sheet.targets.filter((k) => S.results.get(k)?.ok).length;
  // Health is the race turned round: each cell you get right hits the boss, each cell they finish hits you.
  function renderRace() {
    if (!S || !S.race) return;
    const R = S.race, n = R.cells.length, you = youDone(), b = S.ctx.boss, lead = you - R.done;
    const bar = (el, left) => { el.style.width = 100 * left + '%'; el.className = left < 0.25 ? 'low' : left < 0.55 ? 'mid' : ''; };
    bar($('#youHp'), 1 - R.done / n);
    bar($('#bossHp'), 1 - you / n);
    $('#youN').textContent = `${you} of ${n} built`;
    $('#bossN').textContent = `${R.done} of ${n} built`;
    const el = $('#raceLead');
    el.textContent = S.pen && S.penShow > performance.now() ? `+${fmtTime(S.penShow2, false)} for ${first(b)}` : lead > 0 ? `You lead by ${plural(lead, 'cell')}` : lead < 0 ? `${first(b)} leads by ${plural(-lead, 'cell')}` : 'Dead even';
    el.className = 'lead ' + (lead > 0 ? 'ahead' : lead < 0 ? 'behind' : '');
    if (you > S.you) {
      const k = you - S.you;
      smack('boss', k > 1 ? `${k} HIT COMBO` : 'HIT');
      sfx(k > 1 ? 'combo' : 'hit');
      setFace('boss', b.id, 'hurt');
      setTimeout(restFaces, 600);
    } else restFaces();
    S.you = you;
    moveGhost();
  }
  function restFaces() {
    if (!S || !S.race || S.done) return;
    const big = Math.max(4, Math.round(S.race.cells.length * 0.15)), lead = youDone() - S.race.done;
    setFace('boss', S.ctx.boss.id, lead >= big ? 'angry' : lead <= -2 ? 'smug' : 'idle');
    setFace('you', 'you', lead >= big ? 'smug' : lead <= -big ? 'hurt' : 'idle');
  }
  function moveGhost() {
    const R = S.race, g = $('#ghost');
    const c = R.cells[R.done];
    if (!c || S.done || !S.running) { g.hidden = true; return; }
    const el = td[c.r][c.c];
    g.hidden = false;
    g.style.top = el.offsetTop + 'px';
    g.style.left = el.offsetLeft + 'px';
    g.style.width = el.offsetWidth + 'px';
    g.style.height = el.offsetHeight + 'px';
    g.title = `${S.ctx.boss.name} is working on ${c.name}`;
  }
  function raceMood() {
    if (!S || !S.race || S.done) return;
    const R = S.race, n = R.cells.length, you = youDone(), lead = you - R.done;
    const small = Math.max(2, Math.round(n * 0.08)), big = Math.max(5, Math.round(n * 0.22));
    const mood = lead >= big ? 'furious' : lead >= small ? 'angry' : -lead >= big ? 'gloat' : -lead >= small ? 'trash' : 'even';
    if (mood !== S.mood) {
      const worse = { furious: 2, angry: 1, even: 0, trash: 1, gloat: 2 };
      if (mood !== 'even' && worse[mood] >= worse[S.mood]) bossSay(mood, mood === 'furious' || mood === 'gloat');
      S.mood = mood;
    }
    if (R.done >= n * 0.85 && !S.said.has('closing')) { S.said.add('closing'); bossSay('closing', true); }
    if (you >= n * 0.85 && lead > 0 && !S.said.has('panic')) { S.said.add('panic'); bossSay('panic', true); }
  }
  function updateRace() {
    if (!S || !S.race || S.done) return;
    const R = S.race;
    if (youDone() === R.cells.length) return; // you already won; finish() is on its way
    const T = elapsed() + S.pen;
    let n = 0;
    while (n < R.times.length && R.times[n] <= T) n++;
    for (const s of R.stumbles) if (!s.said && T >= s.at) { s.said = true; bossSay('stumble', true); }
    if (n !== R.done) { const k = n - R.done; R.done = n; smack('you', `-${k}`); sfx('hurt'); renderRace(); raceMood(); }
    if (S.running && elapsed() >= S.nextPing) {
      S.nextPing = elapsed() + 35000 + Math.random() * 25000;
      if (performance.now() - S.lastTaunt > 12000) { if (Math.random() < 0.3) cameo(); else bossSay('ping', true); }
    }
    if (n >= R.cells.length) bossWins();
  }

  // ---------- clock ----------
  let raf = 0;
  const elapsed = () => (S ? S.acc + (S.running ? performance.now() - S.t0 : 0) : 0);
  function startClock() {
    if (!S || S.running || S.done) return;
    S.t0 = performance.now();
    S.running = true;
    tick();
  }
  function stopClock() {
    if (!S || !S.running) return;
    S.acc = elapsed();
    S.running = false;
    cancelAnimationFrame(raf);
    updateClock();
  }
  function tick() { updateClock(); raf = requestAnimationFrame(tick); }
  function updateClock() {
    const c = $('#clock'), p = $('#pen');
    if (c) { c.textContent = fmtTime(elapsed()); c.classList.toggle('stopped', !S || !S.running); }
    if (p) p.textContent = S && S.pen ? `+${fmtTime(S.pen, false)} penalty` : '';
    updateRace();
  }
  document.addEventListener('visibilitychange', () => {
    if (!S || S.done) return;
    if (document.hidden) { S.pausedByHide = S.running; stopClock(); }
    else if (S.pausedByHide && !$('#introDlg').open) { S.pausedByHide = false; startClock(); }
  });

  // ---------- dialogs ----------
  function showIntro() {
    const d = S.def, dlg = $('#introDlg'), b = S.ctx.boss;
    const stakes = b
      ? `<div class="stakes">${ava(b.id)}<p><b>${esc(b.name)}</b> needs about ${fmtTime(S.race.total, false)}. Every correct cell hits them, every cell they finish hits you. A wrong formula gives them 10 seconds. Hints and answers give them more.</p></div>`
      : `<div class="stakes"><p>${S.ctx.mode === 'daily' ? 'Everyone gets this sheet today. A new one arrives at midnight.' : `Sheet ${S.ctx.run + 1} of this run. Clear it and the next one gets harder.`} Wrong formulas, hints and answers add time.</p></div>`;
    const going = S.acc > 0 || S.raced;
    dlg.innerHTML = `
      <div class="dhead${b ? ' hot' : ''}"><div>${esc(b ? `Round ${S.ctx.bossIdx + 1}` : d.module)}</div><h2>${esc(going ? 'Paused' : d.title)}</h2></div>
      <div class="dbody"><p>${esc(d.brief)}</p>
        <ul class="learn">${d.learn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${stakes}
        <div class="dfoot"><span class="par">${S.sheet.targets.length} cells, par ${fmtTime(d.par * 1000, false)}</span>
          <button class="btn" type="button" data-act="home">${b ? 'Run away' : 'Quit'}</button>
          <button class="btn primary" type="button" data-act="go">${going ? 'Resume' : b ? 'Ready' : 'Start the clock'}</button></div></div>`;
    stopClock();
    dlg.showModal();
    dlg.querySelector('[data-act="go"]').focus();
  }
  function leave() {
    const m = S && S.ctx.mode;
    showPage(m === 'story' || m === 'train' ? 'desk' : m === 'infinite' ? 'endless' : m === 'daily' ? 'daily' : 'title');
  }
  $('#introDlg').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act) sfx(act === 'go' ? 'pick' : 'back');
    if (act === 'go') $('#introDlg').close();
    if (act === 'home') { $('#introDlg').close('home'); leave(); }
  });
  $('#introDlg').addEventListener('close', async () => {
    if (!S || S.done || $('#introDlg').returnValue === 'home') { $('#introDlg').returnValue = ''; return; }
    const snap = S;
    if (S.race && !S.raced) {
      S.raced = true;
      S.countdown = true;
      await showVs();
      if (S !== snap || S.done) return;
      S.countdown = false;
    }
    startClock();
    $('#gridWrap').focus();
    if (S.race && !S.greeted) { S.greeted = true; bossSay('start', true); }
    if (S.race) moveGhost();
  });
  $('#restartBtn').addEventListener('click', () => {
    if (!S || S.countdown || S.demo) return;
    if (S.user.size && !S.done && !confirm('Restart this sheet? Your formulas and time will be cleared.')) return;
    stopClock();
    openLevel(S.def, S.ctx);
  });
  function record(boss, won, margin) {
    const r = (saved.story.record[boss.id] = saved.story.record[boss.id] || { w: 0, l: 0 });
    if (won) { r.w++; if (!r.margin || margin > r.margin) r.margin = margin; } else r.l++;
  }

  async function finish() {
    S.done = true;
    stopClock();
    $('#ghost').hidden = true;
    const snap = S, d = S.def;
    const total = S.acc + S.pen, par = d.par * 1000;
    let stars = total <= par ? 3 : total <= par * 1.75 ? 2 : 1;
    if (S.filled.size) stars = Math.min(stars, 2);
    const prev = saved.best[d.id];
    const pb = !prev || total < prev.time;
    if (S.ctx.mode !== 'infinite') {
      if (pb) saved.best[d.id] = { time: total, stars: Math.max(stars, prev ? prev.stars : 0), splits: Object.fromEntries(S.splits) };
      else if (stars > prev.stars) prev.stars = stars;
    }
    const { mode, boss, bossIdx, date } = S.ctx;
    let head = '', title = '', extra = '', foot = '';
    MC.audio.music(null);
    sfx('win');
    if (mode === 'story') {
      const margin = S.race.total - total, was = saved.story.beaten[boss.id];
      saved.story.beaten[boss.id] = { time: was ? Math.min(was.time, total) : total, stars: Math.max(stars, was ? was.stars : 0), date };
      record(boss, true, margin);
      const last = bossIdx === BOSSES.length - 1, crowned = last && !saved.story.champion;
      if (last) saved.story.champion = true;
      persist();
      clearNotifs();
      await showKo('K.O.', boss.id, 'hurt');
      if (S !== snap) return;
      await playScene(boss.win, { boss, def: d, sheet: snap.sheet, values: snap.values, place: boss.scene, mood: 'hurt', cta: last ? 'Take the Cup' : 'Next' });
      if (S === snap && crowned) { MC.audio.music('title'); await playScene(MC.story.finale, { def: d, place: 'cup', cta: 'The end' }); }
      if (S !== snap) return;
      head = `Round ${bossIdx + 1}`;
      title = last ? 'You are the Modeling World Cup champion' : `${esc(d.company)} stays with Silvergirl`;
      extra = `<div class="margin">${ava('you', '', 'smug')}<p>You beat ${esc(boss.name)} by <b>${fmtTime(margin, false)}</b>. They had ${S.race.done} of ${S.race.cells.length} cells.</p></div><p class="loot"><b>You got:</b> ${esc(boss.loot)}</p>`;
      foot = `<button class="btn primary" type="button" data-act="office">${was || last ? 'Back to your desk' : 'Back to the office'}</button>`;
      S.ctx.firstWin = !was && !last;
    } else if (mode === 'daily') {
      const was = saved.daily[date];
      if (!was || total < was.time) saved.daily[date] = { time: total, stars: Math.max(stars, was ? was.stars : 0), hints: S.hints.size, filled: S.filled.size, misses: S.misses };
      persist();
      head = `Daily challenge ${MC.dayIndex(date) + 1}`;
      title = esc(MC.KIND_NAMES[d.kind]);
      extra = `<p>Streak: ${plural(streak(), 'day')}. Tomorrow brings a new company.</p>`;
      foot = '<button class="btn" type="button" data-act="leave">Back</button><button class="btn primary" type="button" data-act="share">Copy result</button>';
    } else {
      const I = saved.inf;
      I.solved++; I.cells += S.sheet.targets.length; I.time += total;
      I.bestRun = Math.max(I.bestRun, S.ctx.run + 1);
      I.recent.unshift({ kind: d.kind, company: d.company, time: total, stars, n: S.ctx.run + 1 });
      I.recent = I.recent.slice(0, 10);
      persist();
      head = `Endless, sheet ${S.ctx.run + 1}`;
      title = `${esc(MC.KIND_NAMES[d.kind])} cleared`;
      extra = `<p>${plural(S.ctx.run + 1, 'sheet')} in a row. Your longest run is ${I.bestRun}.</p>`;
      foot = '<button class="btn" type="button" data-act="leave">End run</button><button class="btn primary" type="button" data-act="infnext">Next sheet</button>';
    }
    const dlg = $('#doneDlg');
    dlg.innerHTML = `
      <div class="dhead${boss ? ' hot' : ''}"><div>${head}</div><h2>${title}</h2></div>
      <div class="dbody">
        <div class="result-time">${fmtTime(total)}${pb && mode !== 'infinite' ? '<span class="pb">BEST</span>' : ''}${starsHtml(stars, true)}</div>
        ${extra}
        <table class="result-table">
          <tr><td>Build time</td><td>${fmtTime(S.acc)}</td></tr>
          <tr><td>Penalties (${plural(S.hints.size, 'hint')}, ${plural(S.filled.size, 'answer')})</td><td>+${fmtTime(S.pen)}</td></tr>
          <tr><td>Formulas rejected</td><td>${S.misses}</td></tr>
          <tr><td>Par</td><td>${fmtTime(par, false)}</td></tr>
          ${prev && !pb ? `<tr><td>Your best</td><td>${fmtTime(prev.time)}</td></tr>` : ''}
        </table>
        <div class="dfoot"><button class="btn" type="button" data-act="review">Review sheet</button>
          ${mode === 'infinite' ? '' : `<button class="btn" type="button" data-act="retry">${boss ? 'Rematch' : 'Run again'}</button>`}${foot}</div>
      </div>`;
    dlg.dataset.share = mode === 'daily'
      ? `Modelcraft Daily ${MC.dayIndex(date) + 1}: ${MC.KIND_NAMES[d.kind]}\n${fmtTime(total)} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} (par ${fmtTime(par, false)})\n${plural(S.hints.size, 'hint')}, ${plural(S.misses, 'rejected formula')}`
      : '';
    dlg.showModal();
    dlg.querySelector('.btn.primary').focus();
  }

  async function bossWins() {
    S.done = true;
    stopClock();
    $('#ghost').hidden = true;
    if (S.edit) cancelEdit();
    const snap = S, { boss } = S.ctx;
    record(boss, false);
    persist();
    if (boss === BOSSES[nextBoss()]) taunt(true);
    clearNotifs();
    MC.audio.music(null);
    sfx('lose');
    await showKo('YOU LOSE', 'you', 'hurt');
    if (S !== snap) return;
    await playScene(boss.lose, { boss, def: S.def, place: boss.scene, mood: 'smug' });
    if (S !== snap) return;
    const dlg = $('#doneDlg');
    dlg.innerHTML = `
      <div class="dhead lose"><div>Round ${S.ctx.bossIdx + 1}</div><h2>${esc(boss.name)} finished first</h2></div>
      <div class="dbody">
        <div class="margin lost">${ava('dave', '', 'hurt')}<p>You had <b>${youDone()} of ${S.race.cells.length}</b> cells. ${boss.id === 'cfo' ? 'That’s further than I ever got. Go again.' : `${esc(S.def.company)} hasn’t signed with them yet. Shake it off and go again.`}</p></div>
        <p>The numbers are the same until midnight, so use what you learned. Fill right and Fill down land several hits at once. Hints and answers give your rival extra time.</p>
        <div class="dfoot"><button class="btn" type="button" data-act="review">Review sheet</button>
          <button class="btn" type="button" data-act="train">Train again</button>
          <button class="btn" type="button" data-act="leave">Your desk</button>
          <button class="btn primary" type="button" data-act="retry">Rematch</button></div>
      </div>`;
    dlg.dataset.share = '';
    dlg.showModal();
    dlg.querySelector('.btn.primary').focus();
  }

  $('#doneDlg').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    const act = btn?.dataset.act;
    if (!act) return;
    const dlg = $('#doneDlg');
    if (act === 'share') {
      const text = dlg.dataset.share;
      try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
      catch (err) { prompt('Copy your result:', text); }
      return;
    }
    sfx('pick');
    dlg.close();
    if (act === 'retry') openLevel(S.def, S.ctx);
    if (act === 'train') startTraining(S.ctx.boss ? S.ctx.boss.id : S.ctx.id);
    if (act === 'fight') startBoss(BOSSES.findIndex((b) => b.id === S.ctx.id));
    if (act === 'infnext') { infRun = S.ctx.run + 1; nextInfinite(); }
    if (act === 'office') {
      const { boss, firstWin } = S.ctx, def = S.def;
      openMail = null;
      if (firstWin) { MC.audio.music('desk'); await playScene(boss.after, { def, place: BOSSES.indexOf(boss) % 2 ? 'officeNight' : 'office', cta: 'Check your mail' }); }
      showPage('desk');
    }
    if (act === 'firstmail') {
      await playScene(MC.story.trained, { place: 'office', cta: 'Check your mail' });
      openMail = 0;
      showPage('desk');
    }
    if (act === 'leave') leave();
    if (act === 'review') $('#gridWrap').focus();
  });

  // ---------- training ----------
  function startTraining(id) {
    if (S) { stopClock(); S = null; }
    const q = QUESTS.find((m) => m.quest === id);
    openMail = id === 'basics' ? 'welcome' : q ? 'side:' + q.id : BOSSES.findIndex((b) => b.id === id);
    openLevel(MC.training.lesson(id), { mode: 'train', id });
  }
  const stepOf = () => S.def.steps[S.step];
  const isOk = (k) => !!S.results.get(k)?.ok;
  const openCells = () => MC.training.stepCells(S.sheet, stepOf().do).filter((k) => !isOk(k));
  function coachNext() {
    const steps = S.def.steps;
    do S.step++; while (S.step < steps.length && steps[S.step].do && !openCells().length);
    S.stuck = null; S.praised = false;
    $('#pips').innerHTML = steps.map((_, i) => `<i class="${i < S.step ? 'done' : i === S.step ? 'now' : ''}"></i>`).join('');
    if (S.step >= steps.length) { trainDone(); return; }
    const k = openCells()[0];
    if (k) { const c = S.sheet.cells.get(k); setCur(c.r, c.c); renderSelection(); }
    renderCoach(true);
    if (k) $('#gridWrap').focus(); else $('#coach [data-act="next"]').focus();
  }
  const codeText = (t) => esc(MC.training.stepText(S.sheet, t)).replace(/`([^`]+)`/g, '<code>$1</code>');
  function renderCoach(fresh) {
    const st = stepOf(), el = $('#coach'), bad = S.stuck;
    el.innerHTML = `<div class="c-top">${ava(S.def.coach, 'lg', bad ? 'hurt' : S.praised ? 'smug' : 'idle')}<div><b>${S.def.coach === 'scout' ? 'COLT' : 'DAVE'}</b>Step ${S.step + 1} of ${S.def.steps.length}</div></div>
      <p class="c-say">${codeText(st.say)}</p>
      ${bad ? `<div class="c-err"><b>${esc(bad.title)}</b>${esc(bad.issues[0] || 'Try that one again.')}</div>` : ''}
      <div class="c-foot">${st.do ? '<button class="btn" type="button" data-act="show">Show me</button>' : '<button class="btn primary" type="button" data-act="next">Next</button>'}</div>`;
    coachMarks();
    if (!fresh || reduceMotion()) return;
    // Nod along while the line is new.
    const snap = S, at = S.step, img = el.querySelector('.ava img');
    let n = 0;
    const iv = setInterval(() => {
      if (S !== snap || S.step !== at || S.stuck || !img.isConnected || n > Math.min(26, st.say.length / 6)) { clearInterval(iv); if (img.isConnected) img.style.transform = ''; return; }
      img.style.transform = n++ % 2 ? 'translateY(3px)' : '';
      if (n % 2) sfx('blipA');
    }, 90);
  }
  // Point at the next cell to build and outline the cells its formula needs.
  function coachMarks() {
    document.querySelectorAll('.coach-ref').forEach((x) => x.classList.remove('coach-ref'));
    const p = $('#pointer'), k = stepOf() && stepOf().do && openCells()[0];
    p.hidden = !k;
    if (!k) return;
    const c = S.sheet.cells.get(k), el = td[c.r][c.c];
    p.innerHTML = MC.icon('arrow', '#c9352c');
    p.style.top = el.offsetTop + 1 + 'px';
    p.style.left = el.offsetLeft - 28 + 'px';
    for (const rg of MC.scanRefs(c.sol)) for (let r = rg.r1; r <= rg.r2; r++) for (let cc = rg.c1; cc <= rg.c2; cc++) if (td[r] && td[r][cc]) td[r][cc].classList.add('coach-ref');
  }
  function coachCheck(bad) {
    if (S.done || !stepOf()) return;
    if (stepOf().do && !openCells().length) {
      S.stuck = null; S.praised = true;
      renderCoach();
      const snap = S, at = S.step;
      setTimeout(() => { if (S === snap && S.step === at && !S.edit && !openCells().length) coachNext(); else if (S === snap && S.step === at) S.praised = false; }, 600);
      return;
    }
    S.stuck = bad;
    renderCoach();
  }
  async function showMe() {
    const snap = S, keys = openCells();
    if (!keys.length || S.demo) return;
    if (S.edit) cancelEdit();
    const c = S.sheet.cells.get(keys[0]);
    select(c.r, c.c);
    beginEdit('');
    S.demo = true;
    editor.readOnly = true;
    for (let i = 1; i <= c.sol.length && S === snap; i++) { editor.value = fx.value = c.sol.slice(0, i); highlightRefs(editor.value); if (i % 2) sfx('blipA'); await wait(reduceMotion() ? 0 : 55); }
    await wait(450);
    editor.readOnly = false;
    if (S !== snap) return;
    S.demo = false;
    S.edit = null;
    endEdit();
    applyChanges(keys.map((k) => ({ key: k, text: S.sheet.cells.get(k).sol })));
  }
  $('#coach').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!S || !act || S.demo) return;
    if (act === 'next') { sfx('pick'); coachNext(); }
    if (act === 'show') showMe();
  });
  function trainDone() {
    const { id } = S.ctx, b = BOSSES.find((x) => x.id === id);
    const fresh = !saved.story.trained[id];
    S.done = true;
    stopClock();
    $('#pointer').hidden = true;
    $('#coach').hidden = true;
    saved.story.trained[id] = true;
    saved.story.intro = true;
    persist();
    sfx('win');
    const dlg = $('#doneDlg');
    if (S.def.loot) {
      dlg.innerHTML = `<div class="dhead"><div>Side quest</div><h2>${esc(S.def.title)}: done</h2></div>
        <div class="dbody"><div class="stakes">${ava('scout', 'md', 'smug')}<p>Nice ridin’, partner. Keep these in your saddlebag.</p></div>
          <ul class="learn">${S.def.learn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <p class="loot"><b>You got:</b> ${esc(S.def.loot)}</p><p class="fine">The numbers are made up for practice. It’s a lesson, not financial advice.</p>
          <div class="dfoot"><button class="btn" type="button" data-act="train">Ride again</button><button class="btn primary" type="button" data-act="leave">Your desk</button></div></div>`;
      dlg.dataset.share = '';
      dlg.showModal();
      dlg.querySelector('.btn.primary').focus();
      return;
    }
    dlg.innerHTML = `<div class="dhead hot"><div>Training</div><h2>${esc(S.def.title)}: learned</h2></div>
      <div class="dbody"><div class="stakes">${ava('dave', 'md', 'smug')}<p>${b ? `You’re ready for ${esc(b.name)}. Remember these.` : 'Remember these and you’ll be fine.'}</p></div>
        <ul class="learn">${S.def.learn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <div class="dfoot"><button class="btn" type="button" data-act="train">Train again</button>${b ? `<button class="btn" type="button" data-act="leave">Your desk</button><button class="btn primary" type="button" data-act="fight">Fight ${esc(first(b))}</button>` : `<button class="btn primary" type="button" data-act="${fresh ? 'firstmail' : 'leave'}">Continue</button>`}</div></div>`;
    dlg.dataset.share = '';
    dlg.showModal();
    dlg.querySelector('.btn.primary').focus();
  }

  // ---------- grid ----------
  function buildGrid() {
    const { sheet } = S;
    const ncols = sheet.ncols;
    const colW = (c) => (c === 0 ? (!S.def.colKeys ? 310 : ncols > 9 ? 210 : 270) : S.def.colKeys ? 98 : 102);
    let h = '<colgroup><col style="width:38px">';
    for (let c = 0; c < ncols; c++) h += `<col style="width:${colW(c)}px">`;
    h += '</colgroup><thead><tr><th class="rh"></th>';
    for (let c = 0; c < ncols; c++) h += `<th data-ch="${c}">${MC.idxToCol(c)}</th>`;
    h += '</tr></thead><tbody>';
    for (let r = 0; r < sheet.nrows; r++) {
      const m = sheet.meta[r] || { type: 'gap' };
      const cls = m.type === 'cols' ? 'colhdr' : m.type === 'sec' ? 'sec' : m.bold ? 'bold' : '';
      h += `<tr class="${cls}"><th class="rh" data-rh="${r}">${r + 1}</th>`;
      for (let c = 0; c < ncols; c++) {
        let text = '';
        if (c === 0 && m.label) text = esc(m.label);
        if (m.type === 'cols' && c > 0) text = esc(m.cols[c - 1] || '');
        h += `<td data-r="${r}" data-c="${c}"${c === 0 ? ' class="lab"' : ''}>${text}</td>`;
      }
      h += '</tr>';
    }
    h += '</tbody>';
    const grid = $('#grid');
    grid.innerHTML = h;
    td = [];
    grid.querySelectorAll('td').forEach((el) => {
      const r = +el.dataset.r, c = +el.dataset.c;
      (td[r] = td[r] || [])[c] = el;
    });
    const total = 38 + Array.from({ length: ncols }, (_, c) => colW(c)).reduce((a, b) => a + b, 0);
    grid.style.width = total + 'px';
  }

  // A right formula can still read 0 because a cell it links to isn't built yet.
  function waiting(cell) {
    const res = S.results.get(cell.key), v = S.values.get(cell.key);
    return !!(res && res.ok) && !MC.close(v, res.expected);
  }
  function waitingOn(cell, seen = new Set()) {
    for (const rg of MC.scanRefs(sourceText(cell))) for (let r = rg.r1; r <= rg.r2; r++) for (let c = rg.c1; c <= rg.c2; c++) {
      const x = cellAt(r, c);
      if (!x || x.kind === 'input' || x.kind === 'text' || seen.has(x.key)) continue;
      seen.add(x.key);
      if (x.kind === 'target' && !S.results.get(x.key)?.ok) return x;
      const deeper = waitingOn(x, seen);
      if (deeper) return deeper;
    }
    return null;
  }
  function recalc() {
    S.values = MC.evaluateAll(S.sheet, S.user);
    for (const cell of S.sheet.cells.values()) paintCell(cell);
  }
  function paintCell(cell) {
    const el = td[cell.r][cell.c];
    const v = S.values.get(cell.key);
    el.textContent = S.showF && cell.kind !== 'text' ? sourceText(cell) : fmtVal(v, cell.fmt);
    const cls = ['k-' + cell.kind];
    if (cell.c === 0) cls.push('lab');
    if (cell.kind === 'text') cls.push('lab');
    if (MC.isErr(v)) cls.push('errv');
    if (cell.fmt === 'chk' && typeof v === 'number' && Math.abs(v) < 0.005 && S.user.has(cell.key)) cls.push('chk-ok');
    if (cell.kind === 'target') {
      if (S.user.has(cell.key)) cls.push('filled');
      const res = S.results.get(cell.key);
      if (res && res.status !== 'empty') cls.push(res.ok ? 'st-ok' : 'st-bad');
      if (waiting(cell)) cls.push('wait');
      if (S.filled.has(cell.key)) cls.push('revealed');
    }
    el.className = cls.join(' ');
  }

  // ---------- selection ----------
  // Like Excel: cur is the white active cell, and the block runs from anchor to far.
  const setCur = (r, c) => { S.cur = { r, c }; S.anchor = { r, c }; S.far = { r, c }; S.tabFrom = null; };
  const selRect = () => ({
    r1: Math.min(S.far.r, S.anchor.r), r2: Math.max(S.far.r, S.anchor.r),
    c1: Math.min(S.far.c, S.anchor.c), c2: Math.max(S.far.c, S.anchor.c),
  });
  const isMulti = () => S.far.r !== S.anchor.r || S.far.c !== S.anchor.c;
  let lastSel = [];
  function renderSelection() {
    lastSel.forEach((el) => el.classList.remove('in-sel', 'cur'));
    document.querySelectorAll('.cur-h').forEach((el) => el.classList.remove('cur-h'));
    lastSel = [];
    const { r1, r2, c1, c2 } = selRect();
    const multi = r1 !== r2 || c1 !== c2;
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      const el = td[r][c];
      if (multi) el.classList.add('in-sel');
      lastSel.push(el);
    }
    const curEl = td[S.cur.r][S.cur.c];
    curEl.classList.add('cur');
    lastSel.push(curEl);
    $(`#grid th[data-ch="${S.cur.c}"]`)?.classList.add('cur-h');
    $(`#grid th[data-rh="${S.cur.r}"]`)?.classList.add('cur-h');
    $('#nameBox').textContent = multi ? `${MC.addr(r1, c1)}:${MC.addr(r2, c2)}` : MC.addr(S.cur.r, S.cur.c);
    scrollIntoView(isMulti() ? td[S.far.r][S.far.c] : curEl);
    const corner = td[r2][c2], h = $('#fillHandle');
    h.hidden = !!S.edit || S.done;
    h.style.top = corner.offsetTop + corner.offsetHeight - 6 + 'px';
    h.style.left = corner.offsetLeft + corner.offsetWidth - 6 + 'px';
    if (!S.edit) syncFx();
    if (S.ctx.mode !== 'train') renderInspector();
  }
  function scrollIntoView(el) {
    const wrap = $('#gridWrap');
    const top = el.offsetTop, left = el.offsetLeft;
    const headH = 24, gutterW = 38;
    if (top - headH < wrap.scrollTop) wrap.scrollTop = top - headH;
    else if (top + el.offsetHeight > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = top + el.offsetHeight - wrap.clientHeight;
    if (left - gutterW < wrap.scrollLeft) wrap.scrollLeft = left - gutterW;
    else if (left + el.offsetWidth > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = left + el.offsetWidth - wrap.clientWidth;
  }
  function select(r, c, extend) {
    r = Math.max(0, Math.min(S.sheet.nrows - 1, r));
    c = Math.max(0, Math.min(S.sheet.ncols - 1, c));
    if (extend) { S.anchor = { ...S.cur }; S.far = { r, c }; } else setCur(r, c);
    renderSelection();
  }
  function selectRect(r1, c1, r2, c2, cur) {
    S.anchor = { r: r1, c: c1 }; S.far = { r: r2, c: c2 }; S.cur = cur || { r: r1, c: c1 }; S.tabFrom = null;
    renderSelection();
  }
  // Enter and Tab: walk inside a selected block, or step to the next cell.
  function step(dr, dc) {
    if (isMulti()) {
      const { r1, r2, c1, c2 } = selRect(), H = r2 - r1 + 1, W = c2 - c1 + 1, n = H * W;
      const i = S.cur.r - r1, j = S.cur.c - c1;
      const at = ((dr ? j * H + i + dr : i * W + j + dc) + n) % n;
      S.cur = dr ? { r: r1 + (at % H), c: c1 + Math.floor(at / H) } : { r: r1 + Math.floor(at / W), c: c1 + (at % W) };
      renderSelection();
      return;
    }
    const from = S.tabFrom === null ? S.cur.c : S.tabFrom;
    if (dc) { select(S.cur.r, S.cur.c + dc); S.tabFrom = from; } else select(S.cur.r + dr, dr > 0 ? from : S.cur.c);
  }
  const cellAt = (r, c) => S.sheet.cells.get(MC.key(r, c));
  const curCell = () => cellAt(S.cur.r, S.cur.c);
  function sourceText(cell) {
    if (!cell) return '';
    if (cell.kind === 'target') { const u = S.user.get(cell.key); return u ? u.text : ''; }
    if (cell.kind === 'given') return cell.formula;
    if (cell.kind === 'input') return String(cell.value);
    return cell.value;
  }
  function syncFx() {
    const cell = curCell();
    const fx = $('#fx');
    fx.value = cell ? sourceText(cell) : (S.sheet.meta[S.cur.r]?.label && S.cur.c === 0 ? S.sheet.meta[S.cur.r].label : '');
    fx.readOnly = !(cell && cell.kind === 'target') || S.done;
  }

  // ---------- inspector ----------
  function waitText(cell) {
    const on = waitingOn(cell);
    return `The formula is right. It reads ${esc(fmtVal(S.values.get(cell.key), cell.fmt) || '0')} until ${on ? `you build ${esc(on.name)} (${on.addr})` : 'the cells it links to are built'}.`;
  }
  function renderInspector() {
    const ins = $('#inspector');
    const cell = curCell();
    const meta = S.sheet.meta[S.cur.r];
    if (!cell) {
      ins.innerHTML = `<div class="addr">${MC.addr(S.cur.r, S.cur.c)}</div><h3>${esc((meta && meta.label) || 'Empty cell')}</h3>
        <p class="kind">Select a yellow cell to start building. Yellow cells are yours; blue numbers are inputs; black numbers are formulas.</p>`;
      return;
    }
    const v = S.values.get(cell.key);
    const kinds = {
      input: ['var(--input)', 'Input. A hardcoded assumption, shown in blue.'],
      given: ['var(--text)', 'Formula, already built.'],
      target: ['var(--target-edge)', 'Your cell. Fill it with a formula.'],
      text: ['var(--muted)', 'Label.'],
    };
    const [dot, kindText] = kinds[cell.kind];
    let h = `<div class="addr">${cell.addr}</div><h3>${esc(cell.name)}</h3>
      <p class="kind"><span class="dot" style="background:${dot}"></span>${kindText}</p>`;
    const src = sourceText(cell);
    if (cell.kind === 'given' || (cell.kind === 'target' && src)) h += `<code>${esc(src)}</code>`;
    if (cell.kind === 'target') {
      const res = S.results.get(cell.key);
      if (!res || res.status === 'empty') {
        h += `<div class="verdict idle"><strong>Needs a formula</strong>Type = and click the cells that drive this line.</div>`;
      } else if (res.ok) {
        h += `<div class="verdict ok"><strong>${S.filled.has(cell.key) ? 'Filled from the answer key' : 'Correct'}</strong>${waiting(cell) ? waitText(cell) : `Holds up when the assumptions change. Value ${esc(fmtVal(v, cell.fmt))}.`}</div>`;
      } else {
        const showVals = typeof res.expected === 'number';
        h += `<div class="verdict bad"><strong>${esc(res.title)}</strong><ul>${res.issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          ${showVals ? `<div class="vals">Yours: ${esc(fmtVal(res.got, cell.fmt) || 'blank')}${S.race ? '' : `<br>Expected: ${esc(fmtVal(res.expected, cell.fmt))}`}</div>` : ''}</div>`;
      }
      const hint = meta && meta.hint;
      const hintShown = S.hints.has(cell.r);
      if (hint && hintShown) h += `<div class="hint">${esc(hint)}</div>`;
      if (!S.done && !(res && res.ok)) {
        h += '<div class="actions">';
        if (hint && !hintShown) h += `<button class="tbtn" type="button" data-act="hint">Hint <small>+0:30</small></button>`;
        h += `<button class="tbtn" type="button" data-act="fill">Answer <small>+1:30</small></button></div>`;
      }
    } else if (cell.kind !== 'text') {
      h += `<p class="kind">Value ${esc(fmtVal(v, cell.fmt))}</p>`;
    }
    ins.innerHTML = h;
  }
  $('#inspector').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const cell = curCell();
    if (!act || !cell || cell.kind !== 'target' || S.done) return;
    if (act === 'hint' && !S.hints.has(cell.r)) {
      S.hints.add(cell.r);
      penalise(HINT_PENALTY);
      updateClock();
      renderInspector();
      bossSay('hint');
    }
    if (act === 'fill') {
      if (!S.filled.has(cell.key)) { S.filled.add(cell.key); penalise(FILL_PENALTY); updateClock(); bossSay('fill'); S.lastTaunt = performance.now(); }
      applyChanges([{ key: cell.key, text: cell.sol }]);
    }
    $('#gridWrap').focus();
  });

  function penalise(ms) {
    S.pen += ms;
    S.penShow = performance.now() + 2600; S.penShow2 = ms;
    if (S.race) { renderRace(); setTimeout(renderRace, 2700); }
  }

  // ---------- splits ----------
  function renderSplits() {
    const best = saved.best[S.def.id];
    const bs = (best && best.splits) || {};
    const items = [];
    S.sheet.meta.forEach((m, r) => {
      if (!m || m.type !== 'row' || !m.targets.length) return;
      const ok = m.targets.filter((k) => S.results.get(k)?.ok).length;
      const bad = m.targets.some((k) => { const x = S.results.get(k); return x && !x.ok && x.status !== 'empty'; });
      const t = S.splits.get(r);
      let delta = '';
      if (t !== undefined && bs[r] !== undefined) {
        const d = t - bs[r];
        delta = `<span class="d ${d <= 0 ? 'ahead' : 'behind'}">${fmtDelta(d)}</span>`;
      }
      items.push(`<li data-r="${r}" class="${t !== undefined ? 'done' : bad ? 'err' : ''}">
        <span class="mark"></span><span class="nm">${esc(m.label)}</span>
        <span class="cnt">${ok}/${m.targets.length}</span>
        <span class="tmcol">${delta}<span class="tm">${t !== undefined ? fmtTime(t, false) : ''}</span></span></li>`);
    });
    $('#splits').innerHTML = items.join('');
  }
  $('#splits').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-r]');
    if (!li || !S) return;
    const m = S.sheet.meta[+li.dataset.r];
    const k = m.targets.find((x) => !S.results.get(x)?.ok) || m.targets[0];
    const cell = S.sheet.cells.get(k);
    if (S.edit) commitEdit(0, 0);
    select(cell.r, cell.c);
    $('#gridWrap').focus();
  });
  function renderProgress() {
    const total = S.sheet.targets.length;
    const ok = S.sheet.targets.filter((k) => S.results.get(k)?.ok).length;
    $('#progress').textContent = `${ok} of ${total} cells correct`;
  }

  // ---------- changes, undo, grading ----------
  function setEntry(k, text) {
    if (text === null || text.trim() === '') { S.user.delete(k); return; }
    S.user.set(k, MC.readEntry(text)); // may throw FormulaError
  }
  function applyChanges(changes, { record = true } = {}) {
    const undo = [];
    const valid = [];
    for (const ch of changes) {
      const before = S.user.get(ch.key)?.text ?? null;
      try { setEntry(ch.key, ch.text); } catch (e) { if (e instanceof MC.FormulaError) continue; throw e; }
      undo.push({ key: ch.key, before, after: ch.text });
      valid.push(ch.key);
    }
    if (!valid.length) return;
    if (record) { S.undo.push(undo); S.redo = []; }
    afterChange(valid);
  }
  function afterChange(keys, replay) {
    const t = elapsed();
    const flash = [];
    let badStatus = null, bad = null;
    for (const k of keys) {
      const res = MC.gradeCell(S.sheet, k, S.user.get(k));
      const prev = S.results.get(k);
      S.results.set(k, res);
      if (!res.ok && res.status !== 'empty') { S.misses++; badStatus = res.status; bad = res; }
      if (res.ok && !(prev && prev.ok)) { const cell = S.sheet.cells.get(k); flash.push(td[cell.r][cell.c]); }
    }
    if (badStatus && !replay && !S.done && S.ctx.mode !== 'train') penalise(WRONG_PENALTY);
    if (badStatus) sfx('wrong');
    else if (flash.length && !S.race) sfx('good');
    if (S.race && !S.done) {
      if (badStatus) bossSay({ hardcode: 'hardcode', fragile: 'hardcode', error: 'error' }[badStatus] || 'wrong');
      renderRace();
      raceMood();
    }
    // splits
    S.sheet.meta.forEach((m, r) => {
      if (!m || m.type !== 'row' || !m.targets.length) return;
      const all = m.targets.every((k) => S.results.get(k)?.ok);
      if (all && !S.splits.has(r)) S.splits.set(r, t);
      if (!all && S.splits.has(r)) S.splits.delete(r);
    });
    recalc();
    flash.forEach((el) => el.classList.add('flash'));
    renderSelection();
    renderSplits();
    renderProgress();
    if (S.ctx.mode === 'train') coachCheck(bad);
    else if (!S.done && S.sheet.targets.every((k) => S.results.get(k)?.ok)) { const snap = S; setTimeout(() => S === snap && !S.done && finish(), 350); }
  }
  function undoRedo(fromStack, toStack, field) {
    const batch = fromStack.pop();
    if (!batch) return;
    for (const ch of batch) {
      try { setEntry(ch.key, ch[field]); } catch (e) { /* entries in history were valid */ }
    }
    toStack.push(batch);
    afterChange(batch.map((c) => c.key), true);
  }

  // ---------- editing ----------
  const editor = $('#cellEditor');
  const fx = $('#fx');
  function beginEdit(text, src = 'cell', mode = 'edit') { // mode 'enter': arrows pick cells, 'edit': arrows move the caret
    const cell = curCell();
    if (S.done || S.countdown || S.demo) return;
    if (!cell || cell.kind !== 'target') { lockedNotice(cell); return; }
    if (!S.running && !$('#introDlg').open) startClock();
    S.edit = { r: cell.r, c: cell.c, key: cell.key, orig: sourceText(cell), src, mode, point: null };
    renderSelection();
    if (S.clip) S.clip.live = false;
    showAnts();
    const el = td[cell.r][cell.c];
    if (src === 'cell') {
      editor.hidden = false;
      editor.style.top = el.offsetTop + 'px';
      editor.style.left = el.offsetLeft + 'px';
      editor.style.width = Math.max(el.offsetWidth, 240) + 'px';
      editor.value = text;
      editor.focus();
      editor.setSelectionRange(text.length, text.length);
    }
    fx.value = text;
    if (src === 'fx') fx.readOnly = false;
    $('#fxMsg').textContent = '';
    highlightRefs(text);
  }
  const activeInput = () => (S.edit && S.edit.src === 'fx' ? fx : editor);
  function endEdit() {
    S.edit = null;
    editor.hidden = true;
    $('#fxMsg').textContent = '';
    highlightRefs('');
    syncFx();
    $('#gridWrap').focus({ preventScroll: true });
  }
  function commitEdit(dr, dc, everywhere) {
    if (!S.edit) return true;
    const raw = activeInput().value, { key, r, c, orig } = S.edit;
    let text = raw;
    const changed = raw.trim() !== (orig || '').trim();
    if (changed || everywhere) {
      try { const en = raw.trim() ? MC.readEntry(raw) : null; if (en) text = en.text; } catch (e) {
        if (e instanceof MC.FormulaError) { $('#fxMsg').textContent = e.message; activeInput().focus(); return false; }
        throw e;
      }
      S.edit = null;
      let changes = [{ key, text }];
      if (everywhere) { // Ctrl+Enter: the same formula in every selected cell
        const q = selRect();
        changes = [];
        for (let i = q.r1; i <= q.r2; i++) for (let j = q.c1; j <= q.c2; j++) {
          const x = cellAt(i, j);
          if (x && x.kind === 'target') changes.push({ key: x.key, text: shifted(text, i - r, j - c) });
        }
      }
      applyChanges(changes);
    }
    endEdit();
    if (dr || dc) step(dr, dc); else renderSelection();
    return true;
  }
  function cancelEdit() {
    if (!S.edit) return;
    endEdit();
    renderSelection();
  }
  function lockedNotice(cell) {
    if (!cell) toast('Nothing to fill here. Yellow cells are yours.');
    else if (cell.kind === 'input') toast('Inputs are locked. Fill the yellow cells and reference this one.');
    else toast('This cell is locked. Fill the yellow cells.');
  }

  function onEditInput(e) {
    if (!S || !S.edit) return;
    const other = e.target === editor ? fx : editor;
    other.value = e.target.value;
    S.edit.point = null;
    $('#fxMsg').textContent = '';
    highlightRefs(e.target.value);
  }
  editor.addEventListener('input', onEditInput);
  fx.addEventListener('input', onEditInput);
  fx.addEventListener('focus', () => {
    if (S && S.edit && S.edit.src === 'cell') { S.edit.src = 'fx'; S.edit.point = null; editor.hidden = true; return; }
    if (!S || S.edit || S.done) return;
    const cell = curCell();
    if (cell && cell.kind === 'target') beginEdit(sourceText(cell), 'fx');
  });
  fx.addEventListener('blur', () => {
    // Clicking a cell while pointing keeps focus via preventDefault; any other blur commits.
    setTimeout(() => { if (S && S.edit && S.edit.src === 'fx' && document.activeElement !== fx) commitEdit(0, 0); }, 0);
  });
  editor.addEventListener('blur', () => {
    setTimeout(() => { if (S && S.edit && S.edit.src === 'cell' && document.activeElement !== editor && document.activeElement !== fx) commitEdit(0, 0); }, 0);
  });

  const HL_COLORS = ['var(--hl1)', 'var(--hl2)', 'var(--hl3)', 'var(--hl4)'];
  let hlCells = [];
  function highlightRefs(text) {
    hlCells.forEach((el) => { el.classList.remove('hl'); el.style.removeProperty('--hlc'); });
    hlCells = [];
    if (!text || !/^[=+-]/.test(text)) return;
    MC.scanRefs(text).forEach((rg, i) => {
      let n = 0;
      for (let r = rg.r1; r <= rg.r2; r++) for (let c = rg.c1; c <= rg.c2; c++) {
        if (n++ > 300 || !td[r] || !td[r][c]) continue;
        const el = td[r][c];
        el.classList.add('hl');
        el.style.setProperty('--hlc', HL_COLORS[i % HL_COLORS.length]);
        hlCells.push(el);
      }
    });
  }

  // Point-and-click references while typing a formula.
  function canPoint() {
    if (!S.edit) return false;
    const inp = activeInput();
    const text = inp.value;
    if (!/^[=+-]/.test(text)) return false;
    if (S.edit.point) return true;
    const before = text.slice(0, inp.selectionStart).trimEnd();
    return /[=+\-*/^(,:<>&]$/.test(before);
  }
  function pointAt(r, c, extend) {
    const inp = activeInput();
    let text = inp.value;
    let p = S.edit.point;
    if (!p) {
      const at = inp.selectionStart;
      p = S.edit.point = { start: at, end: at, anchor: { r, c } };
    }
    if (!extend) p.anchor = { r, c };
    p.far = { r, c };
    const a = p.anchor;
    const ref = a.r === r && a.c === c ? MC.addr(r, c)
      : `${MC.addr(Math.min(a.r, r), Math.min(a.c, c))}:${MC.addr(Math.max(a.r, r), Math.max(a.c, c))}`;
    text = text.slice(0, p.start) + ref + text.slice(p.end);
    p.end = p.start + ref.length;
    inp.value = text;
    (inp === editor ? fx : editor).value = text;
    inp.focus();
    inp.setSelectionRange(p.end, p.end);
    highlightRefs(text);
  }

  // F4: cycle $ anchoring on the reference under the caret.
  function cycleAnchor() {
    const inp = activeInput();
    const text = inp.value, caret = inp.selectionStart;
    const hit = MC.scanRefs(text).find((m) => caret >= m.start && caret <= m.end);
    if (!hit) return;
    const part = text.slice(hit.start, hit.end);
    const first = /(\$?)[A-Za-z]+(\$?)\d+/.exec(part);
    const state = (first[1] ? 2 : 0) + (first[2] ? 1 : 0); // 0 A1, 3 $A$1, 1 A$1, 2 $A1
    const next = { 0: 3, 3: 1, 1: 2, 2: 0 }[state];
    const rep = part.replace(/\$?([A-Za-z]+)\$?(\d+)/g, (m, col, row) => `${next & 2 ? '$' : ''}${col}${next & 1 ? '$' : ''}${row}`);
    const out = text.slice(0, hit.start) + rep + text.slice(hit.end);
    inp.value = out;
    (inp === editor ? fx : editor).value = out;
    const pos = hit.start + rep.length;
    inp.setSelectionRange(pos, pos);
    if (S.edit.point) S.edit.point.end = pos;
    highlightRefs(out);
  }

  // Arrow keys while a formula wants a reference: walk the sheet from the cell being built.
  function pointKey(dr, dc, mod, extend) {
    const p = S.edit.point, from = (p && p.far) || { r: S.edit.r, c: S.edit.c };
    const to = mod ? jump(from.r, from.c, dr, dc) : { r: from.r + dr, c: from.c + dc };
    const r = Math.max(0, Math.min(S.sheet.nrows - 1, to.r)), c = Math.max(0, Math.min(S.sheet.ncols - 1, to.c));
    pointAt(r, c, extend && !!p);
    scrollIntoView(td[r][c]);
  }
  // Alt+=: SUM the run of numbers above this cell, or to its left.
  function autoSum() {
    if (!S || S.done || S.countdown || S.demo) return;
    if (S.edit) { // already writing: drop SUM( in at the caret
      const inp = activeInput(), at = inp.selectionStart, t = inp.value, add = (t ? '' : '=') + 'SUM(';
      inp.value = t.slice(0, at) + add + t.slice(inp.selectionEnd);
      (inp === editor ? fx : editor).value = inp.value;
      S.edit.point = null;
      inp.focus(); inp.setSelectionRange(at + add.length, at + add.length);
      highlightRefs(inp.value);
      return;
    }
    const { r, c } = S.cur, num = (i, j) => { const x = cellAt(i, j); return !!x && x.kind !== 'text'; };
    let a = r, b = c;
    while (a > 0 && num(a - 1, c)) a--;
    if (a === r) while (b > 1 && num(r, b - 1)) b--;
    const rg = a < r ? [a, c, r - 1, c] : b < c ? [r, b, r, c - 1] : null;
    beginEdit('=SUM(', 'cell', 'enter');
    if (S.edit && rg) { pointAt(rg[0], rg[1]); pointAt(rg[2], rg[3], true); }
  }

  // ---------- mouse ----------
  let dragging = false;
  const grid = $('#grid');
  grid.addEventListener('mousedown', (e) => {
    const el = e.target.closest('td');
    if (!el || !S || S.demo) return;
    const r = +el.dataset.r, c = +el.dataset.c;
    if (S.edit) {
      if (S.edit.r === r && S.edit.c === c) return;
      if (canPoint()) {
        e.preventDefault();
        pointAt(r, c, e.shiftKey && !!S.edit.point);
        dragging = 'point';
        return;
      }
      if (!commitEdit(0, 0)) { e.preventDefault(); return; }
    }
    e.preventDefault();
    $('#gridWrap').focus({ preventScroll: true });
    select(r, c, e.shiftKey);
    dragging = 'select';
  });
  grid.addEventListener('mouseover', (e) => {
    if (!dragging || !S) return;
    const el = e.target.closest('td');
    if (!el) return;
    const r = +el.dataset.r, c = +el.dataset.c;
    if (dragging === 'fill') {
      const q = S.fillFrom, down = Math.max(r - q.r2, q.r1 - r), across = Math.max(c - q.c2, q.c1 - c);
      const to = down <= 0 && across <= 0 ? q : across >= down ? { ...q, c1: Math.min(q.c1, c), c2: Math.max(q.c2, c) } : { ...q, r1: Math.min(q.r1, r), r2: Math.max(q.r2, r) };
      selectRect(to.r1, to.c1, to.r2, to.c2, S.cur);
    } else if (dragging === 'point' && S.edit && S.edit.point) pointAt(r, c, true);
    else if (dragging === 'select') select(r, c, true);
  });
  document.addEventListener('mouseup', () => { const was = dragging; dragging = false; if (was === 'fill' && S) fillTo(S.fillFrom, selRect()); });
  $('#fillHandle').addEventListener('mousedown', (e) => {
    if (!S || S.done || S.demo || S.countdown) return;
    e.preventDefault();
    $('#gridWrap').focus({ preventScroll: true });
    S.fillFrom = selRect();
    dragging = 'fill';
  });
  for (const inp of [editor, fx]) inp.addEventListener('mousedown', () => { if (S && S.edit) { S.edit.mode = 'edit'; S.edit.point = null; } });
  grid.addEventListener('dblclick', (e) => {
    const el = e.target.closest('td');
    if (!el || !S || S.edit) return;
    const cell = curCell();
    if (cell && cell.kind === 'target') beginEdit(sourceText(cell));
    else lockedNotice(cell);
  });

  // ---------- clipboard & fills ----------
  function copySel(cut) {
    const { r1, r2, c1, c2 } = selRect();
    const rows = [];
    for (let r = r1; r <= r2; r++) {
      const row = [];
      for (let c = c1; c <= c2; c++) row.push(sourceText(cellAt(r, c)) || null);
      rows.push(row);
    }
    S.clip = { r: r1, c: c1, r2, c2, rows, cut: !!cut, live: true };
    showAnts();
    const n = (r2 - r1 + 1) * (c2 - c1 + 1);
    toast(cut ? `Cut ${plural(n, 'cell')}. Paste to move ${n === 1 ? 'it' : 'them'}.` : `Copied ${plural(n, 'cell')}. References will shift when you paste.`);
  }
  function showAnts() { // the dashed outline around what you copied
    const el = $('#ants'), q = S && S.clip;
    el.hidden = !(q && q.live);
    if (el.hidden) return;
    const a = td[q.r][q.c], b = td[q.r2][q.c2];
    el.style.cssText = `top:${a.offsetTop}px;left:${a.offsetLeft}px;width:${b.offsetLeft + b.offsetWidth - a.offsetLeft}px;height:${b.offsetTop + b.offsetHeight - a.offsetTop}px`;
  }
  function shifted(text, dr, dc) {
    return text && /^[=+-]/.test(text) ? MC.shiftFormula(text, dr, dc) : text;
  }
  function pasteSel() {
    if (!S.clip) { toast('Nothing copied yet. Select cells and press Ctrl C.'); return; }
    const { r1, r2, c1, c2 } = selRect();
    const cr = S.clip.rows.length, cc = S.clip.rows[0].length;
    const changes = [];
    let locked = 0;
    const H = cr === 1 && cc === 1 ? r2 - r1 + 1 : Math.max(cr, r2 - r1 + 1);
    const W = cr === 1 && cc === 1 ? c2 - c1 + 1 : Math.max(cc, c2 - c1 + 1);
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const sr = i % cr, sc = j % cc;
      const r = r1 + i, c = c1 + j;
      const cell = cellAt(r, c);
      if (!cell || cell.kind !== 'target') { if (cell) locked++; continue; }
      const src = S.clip.rows[sr][sc];
      changes.push({ key: cell.key, text: src ? (S.clip.cut ? src : shifted(src, r - (S.clip.r + sr), c - (S.clip.c + sc))) : null });
    }
    if (S.clip.cut && changes.length) { // moving: empty the old cells
      const landed = new Set(changes.map((x) => x.key));
      for (let r = S.clip.r; r <= S.clip.r2; r++) for (let c = S.clip.c; c <= S.clip.c2; c++) { const x = cellAt(r, c); if (x && x.kind === 'target' && !landed.has(x.key)) changes.push({ key: x.key, text: null }); }
      S.clip = null; showAnts();
    }
    if (changes.length) { if (!S.running) startClock(); applyChanges(changes); }
    if (locked) toast(`Skipped ${locked} locked cell${locked === 1 ? '' : 's'}.`);
  }
  function fill(dir) {
    let { r1, r2, c1, c2 } = selRect();
    if (dir === 'right' && c1 === c2) c1 = Math.max(1, c1 - 1);
    if (dir === 'down' && r1 === r2) r1 = Math.max(0, r1 - 1);
    const changes = [];
    let locked = 0;
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      const sr = dir === 'down' ? r1 : r, sc = dir === 'right' ? c1 : c;
      if (r === sr && c === sc) continue;
      const cell = cellAt(r, c);
      if (!cell || cell.kind !== 'target') { if (cell) locked++; continue; }
      const src = sourceText(cellAt(sr, sc));
      if (!src) continue;
      changes.push({ key: cell.key, text: shifted(src, r - sr, c - sc) });
    }
    if (changes.length) { if (!S.running) startClock(); applyChanges(changes); }
    else toast(dir === 'right' ? 'Select a row of cells starting with the one to copy, then fill right.' : 'Select a column of cells starting with the one to copy, then fill down.');
    if (locked && changes.length) toast(`Filled ${changes.length}, skipped ${locked} locked.`);
  }
  // Drag the corner handle: repeat the block you started from across the bigger block.
  function fillTo(q, to) {
    const H = q.r2 - q.r1 + 1, W = q.c2 - q.c1 + 1, changes = [], wrap = (x, n) => ((x % n) + n) % n;
    for (let r = to.r1; r <= to.r2; r++) for (let c = to.c1; c <= to.c2; c++) {
      if (r >= q.r1 && r <= q.r2 && c >= q.c1 && c <= q.c2) continue;
      const cell = cellAt(r, c), sr = q.r1 + wrap(r - q.r1, H), sc = q.c1 + wrap(c - q.c1, W), src = sourceText(cellAt(sr, sc));
      if (cell && cell.kind === 'target' && src) changes.push({ key: cell.key, text: shifted(src, r - sr, c - sc) });
    }
    if (changes.length) { if (!S.running) startClock(); applyChanges(changes); }
  }
  function clearSel() {
    const { r1, r2, c1, c2 } = selRect();
    const changes = [];
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      const cell = cellAt(r, c);
      if (cell && cell.kind === 'target' && S.user.has(cell.key)) changes.push({ key: cell.key, text: null });
    }
    if (changes.length) applyChanges(changes);
    else if (!(curCell() && curCell().kind === 'target')) lockedNotice(curCell());
  }
  $('#fillR').addEventListener('click', () => { if (S && !S.done) { if (S.edit) commitEdit(0, 0); fill('right'); } });
  $('#fillD').addEventListener('click', () => { if (S && !S.done) { if (S.edit) commitEdit(0, 0); fill('down'); } });
  $('#undoBtn').addEventListener('click', () => S && !S.done && undoRedo(S.undo, S.redo, 'before'));
  $('#redoBtn').addEventListener('click', () => S && !S.done && undoRedo(S.redo, S.undo, 'after'));

  for (const id of ['sumBtn', 'lockBtn']) $('#' + id).addEventListener('mousedown', (e) => e.preventDefault()); // keep the formula open
  $('#sumBtn').addEventListener('click', autoSum);
  $('#lockBtn').addEventListener('click', () => { if (!S || S.done) return; if (S.edit) cycleAnchor(); else toast('While typing a formula, put the caret on a reference and press this (or F4) to lock it with $.'); });

  // ---------- shortcut list ----------
  const KEYS = [
    ['Write', [['= or +', 'Start a formula'], ['Arrow keys', 'Pick a cell while the formula wants one'], ['Shift + arrows', 'Stretch the pick into a range'], ['F4', 'Lock the reference: B4, $B$4, B$4, $B4'], ['Alt + =', 'AutoSum'], ['F2 or Ctrl + U', 'Edit the cell'], ['Esc', 'Cancel']]],
    ['Finish', [['Enter, Shift + Enter', 'Done, then down or up'], ['Tab, Shift + Tab', 'Done, then right or left'], ['Ctrl + Enter', 'Same formula in every selected cell']]],
    ['Copy', [['Ctrl + R', 'Fill right'], ['Ctrl + D', 'Fill down'], ['Ctrl + C, X, V', 'Copy, cut, paste'], ['Ctrl + \'', 'Copy the formula from above'], ['Drag the corner', 'Fill across or down'], ['Ctrl + Z, Y', 'Undo, redo']]],
    ['Move and select', [['Ctrl + arrows', 'Jump to the edge of the numbers'], ['Shift + arrows', 'Select cells'], ['Ctrl + Shift + arrows', 'Select to the edge'], ['Home, Ctrl + Home, Ctrl + End', 'Row start, sheet start, sheet end'], ['Shift + Space, Ctrl + Space', 'Select the row or the column'], ['Ctrl + A', 'Select everything']]],
    ['Check', [['Ctrl + `', 'Show formulas instead of values'], ['Ctrl + [', 'Go to a cell this one uses'], ['Ctrl + ]', 'Go to a cell that uses this one']]],
  ];
  function showKeys() {
    if (!S || S.countdown || S.demo || (S.edit && !commitEdit(0, 0))) return;
    const dlg = $('#keysDlg'), snap = S, ran = S.running;
    stopClock();
    dlg.innerHTML = `<div class="dhead"><h2>Excel shortcuts</h2></div><div class="dbody"><p>These work here and in Excel. On a Mac, Cmd works in place of Ctrl for most of them. The clock is stopped while this is open.</p>
      ${KEYS.map(([h, l]) => `<section class="keys"><h3>${h}</h3><dl>${l.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl></section>`).join('')}
      <div class="dfoot"><button class="btn primary" type="button">Back to the sheet</button></div></div>`;
    dlg.querySelector('button').onclick = () => dlg.close();
    dlg.onclose = () => { if (S !== snap) return; if (ran) startClock(); $('#gridWrap').focus({ preventScroll: true }); };
    dlg.showModal();
    dlg.scrollTop = 0;
  }
  $('#keysBtn').addEventListener('click', showKeys);

  // ---------- keyboard ----------
  const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  function jump(r, c, dr, dc) { // to the edge of the data block, like Excel
    const inb = (r, c) => r >= 0 && r < S.sheet.nrows && c >= 0 && c < S.sheet.ncols;
    const has = (r, c) => !!cellAt(r, c) || (c === 0 && !!S.sheet.meta[r]?.label);
    if (inb(r + dr, c + dc) && has(r, c) && has(r + dr, c + dc)) {
      while (inb(r + dr, c + dc) && has(r + dr, c + dc)) { r += dr; c += dc; }
    } else {
      r += dr; c += dc;
      while (inb(r, c) && !has(r, c) && inb(r + dr, c + dc)) { r += dr; c += dc; }
    }
    return { r, c };
  }
  function trace(forward) {
    const me = S.cur;
    let hit = null;
    if (!forward) { const rg = MC.scanRefs(sourceText(curCell()))[0]; if (rg) hit = { r: rg.r1, c: rg.c1 }; }
    else {
      hit = [...S.sheet.cells.values()].find((x) => x.kind !== 'text' && x.kind !== 'input' && MC.scanRefs(sourceText(x)).some((g) => me.r >= g.r1 && me.r <= g.r2 && me.c >= g.c1 && me.c <= g.c2));
    }
    if (hit) select(hit.r, hit.c); else toast(forward ? 'No formula uses this cell yet.' : 'This cell doesn’t use any others.');
  }
  document.addEventListener('keydown', (e) => {
    if (!S || S.countdown || S.demo || $('#play').hidden || document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;

    if (S.edit) {
      if (e.target !== editor && e.target !== fx) return;
      if (e.altKey && e.code === 'Equal') { e.preventDefault(); autoSum(); }
      else if (k === 'Enter' && mod) { e.preventDefault(); commitEdit(0, 0, true); }
      else if (k === 'Enter') { e.preventDefault(); commitEdit(e.shiftKey ? -1 : 1, 0); }
      else if (k === 'Tab') { e.preventDefault(); commitEdit(0, e.shiftKey ? -1 : 1); }
      else if (k === 'Escape') { e.preventDefault(); cancelEdit(); }
      else if (k === 'F4') { e.preventDefault(); cycleAnchor(); }
      else if (k === 'F2') { e.preventDefault(); S.edit.mode = S.edit.mode === 'edit' ? 'enter' : 'edit'; S.edit.point = null; }
      else if (MOVES[k] && S.edit.mode === 'enter') {
        e.preventDefault();
        if (canPoint()) pointKey(...MOVES[k], mod, e.shiftKey); else commitEdit(...MOVES[k]);
      }
      return;
    }
    if (e.target === fx || (e.target.tagName === 'BUTTON' && (k === 'Enter' || k === ' '))) return;
    if (e.target.closest && (e.target.closest('.side') || e.target.closest('.hud')) && !mod) return;

    if (MOVES[k]) {
      e.preventDefault();
      const [dr, dc] = MOVES[k], from = e.shiftKey ? S.far : S.cur;
      const to = mod ? jump(from.r, from.c, dr, dc) : { r: from.r + dr, c: from.c + dc };
      select(to.r, to.c, e.shiftKey);
      return;
    }
    const maxR = S.sheet.nrows - 1, maxC = S.sheet.ncols - 1, from = e.shiftKey ? S.far : S.cur;
    if (k === 'Home') { e.preventDefault(); select(mod ? 0 : from.r, 0, e.shiftKey); return; }
    if (k === 'End' && mod) { e.preventDefault(); select(maxR, maxC, e.shiftKey); return; }
    if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); select(from.r + (k === 'PageUp' ? -15 : 15), from.c, e.shiftKey); return; }
    if (k === ' ' && e.ctrlKey) { e.preventDefault(); selectRect(0, S.cur.c, maxR, S.cur.c, S.cur); return; }
    if (k === ' ' && e.shiftKey) { e.preventDefault(); selectRect(S.cur.r, 0, S.cur.r, maxC, S.cur); return; }
    if (mod && e.code === 'Backquote') { e.preventDefault(); S.showF = !S.showF; recalc(); renderSelection(); return; }
    if (mod && (e.code === 'BracketLeft' || e.code === 'BracketRight')) { e.preventDefault(); trace(e.code === 'BracketRight'); return; }
    if (mod && e.code === 'Slash') { e.preventDefault(); showKeys(); return; }
    if (mod && k === 'Backspace') { e.preventDefault(); scrollIntoView(td[S.cur.r][S.cur.c]); return; }
    if (S.done && !(mod && (k === 'c' || k === 'C'))) {
      if (k.length === 1 || k === 'Enter' || k === 'F2' || k === 'Delete' || k === 'Backspace') { /* review mode: read only */ }
      if (k === 'Tab') { e.preventDefault(); select(S.cur.r, S.cur.c + (e.shiftKey ? -1 : 1)); }
      if (k === 'Enter') { e.preventDefault(); select(S.cur.r + (e.shiftKey ? -1 : 1), S.cur.c); }
      return;
    }
    if (mod) {
      const lk = k.toLowerCase();
      if (lk === 'c') { e.preventDefault(); copySel(); }
      else if (lk === 'x') { e.preventDefault(); copySel(true); }
      else if (lk === 'a') { e.preventDefault(); selectRect(0, 0, maxR, maxC, S.cur); }
      else if (lk === 'u') { e.preventDefault(); beginEdit(sourceText(curCell())); }
      else if (e.code === 'Quote') {
        e.preventDefault();
        const above = cellAt(S.cur.r - 1, S.cur.c);
        if (above && above.kind !== 'text' && sourceText(above)) beginEdit(sourceText(above));
      }
      else if (lk === 'v') { e.preventDefault(); pasteSel(); }
      else if (lk === 'r') { e.preventDefault(); fill('right'); }
      else if (lk === 'd') { e.preventDefault(); fill('down'); }
      else if (lk === 'z') { e.preventDefault(); e.shiftKey ? undoRedo(S.redo, S.undo, 'after') : undoRedo(S.undo, S.redo, 'before'); }
      else if (lk === 'y') { e.preventDefault(); undoRedo(S.redo, S.undo, 'after'); }
      return;
    }
    if (e.altKey && e.code === 'Equal') { e.preventDefault(); autoSum(); return; }
    if (k === 'Enter' && S.clip && S.clip.live) { e.preventDefault(); pasteSel(); if (S.clip) S.clip.live = false; showAnts(); return; }
    if (k === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1, 0); return; }
    if (k === 'Tab') { e.preventDefault(); step(0, e.shiftKey ? -1 : 1); return; }
    if (k === 'F2') { e.preventDefault(); beginEdit(sourceText(curCell())); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearSel(); return; }
    if (k === 'Escape') { if (S.clip) { S.clip = null; showAnts(); } setCur(S.cur.r, S.cur.c); renderSelection(); return; }
    if (k.length === 1 && !e.altKey) { e.preventDefault(); beginEdit(k, 'cell', 'enter'); }
  });

  function route() {
    const h = location.hash.slice(1);
    const boss = /^story-([1-9]|10)$/.exec(h), train = /^train-(\w+)$/.exec(h);
    if (h) pressed = true;
    if (['daily', 'endless'].includes(h)) showPage(h);
    else if (boss && saved.story.intro && unlocked(+boss[1] - 1)) { showPage('desk'); startBoss(+boss[1] - 1); }
    else if (train && train[1] === 'basics') startTraining('basics');
    else if (train && BOSSES.some((b, i) => b.id === train[1] && unlocked(i))) startTraining(train[1]);
    else if (train && saved.story.intro && QUESTS.some((m) => m.quest === train[1] && saved.story.box.some((x) => x.id === m.id))) startTraining(train[1]);
    else if ((h === 'desk' || boss || train) && saved.story.intro) showPage('desk');
    else showPage('title');
  }
  window.addEventListener('hashchange', () => {
    if (S && S.hash === location.hash) return;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close('home'));
    route();
  });

  // ---------- boot ----------
  const font = (f) => document.fonts.load(f).catch(() => {}); // the grid measures itself, so wait for its fonts
  Promise.all([MC.loadCast(), MC.loadDaily(MC.todayStr()), font('20px VT323'), font("20px 'Press Start 2P'")]).then(route);
})();

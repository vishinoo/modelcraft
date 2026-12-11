/* MODELCRAFT UI: home screen, spreadsheet editor, live checking, timer and splits. */
(function () {
  const MC = window.MC;
  const $ = (s) => document.querySelector(s);
  const HINT_PENALTY = 30000;
  const FILL_PENALTY = 90000;

  // ---------- persistence ----------
  const STORE_KEY = 'modelcraft.v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { saved = {}; }
  saved.best = saved.best || {};
  saved.story = saved.story || { beaten: {} };
  saved.daily = saved.daily || {};
  saved.story.record = saved.story.record || {};
  saved.inf = Object.assign({ solved: 0, bestRun: 0, cells: 0, time: 0, recent: [], kinds: MC.KINDS.slice() }, saved.inf);
  // Generated puzzles change daily, so their split records only matter for today.
  for (const id of Object.keys(saved.best)) {
    if (/^(daily|story)-/.test(id) && !id.endsWith(MC.todayStr())) delete saved.best[id];
  }
  const persist =() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* storage unavailable */ } };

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
      case 'r2': return v.toFixed(2);
      case 'r4': return v.toFixed(4);
      case 'n': return paren(a.toLocaleString('en-US', { maximumFractionDigits: Number.isInteger(a) ? 0 : 1 }), neg);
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
  function starsHtml(n) {
    return `<span class="stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;
  }
  const ava = (id, cls = '') => `<span class="ava ${cls}">${MC.avatar(id)}</span>`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const BOSSES = MC.story.bosses;
  const nextBoss = () => { const i = BOSSES.findIndex((b) => !saved.story.beaten[b.id]); return i === -1 ? BOSSES.length : i; };
  const unlocked = (i) => i <= nextBoss();
  function trophySvg(lit) {
    return `<svg class="trophy${lit ? ' lit' : ''}" viewBox="0 0 64 72" aria-hidden="true">
      <path d="M16 6h32v14c0 11-7 19-16 19S16 31 16 20z" class="cup"/>
      <path d="M16 11H7v5c0 7 5 12 11 12M48 11h9v5c0 7-5 12-11 12" class="arm"/>
      <path d="M28 39h8v9h-8z" class="cup"/><path d="M19 52h26v6H19zM15 60h34v7H15z" class="base"/>
      <path d="M24 14h16M24 20h16M24 26h16M32 10v22" class="cells"/></svg>`;
  }
  function streak() {
    let ds = MC.todayStr();
    if (!saved.daily[ds]) ds = MC.addDays(ds, -1);
    let n = 0;
    while (saved.daily[ds]) { n++; ds = MC.addDays(ds, -1); }
    return n;
  }

  // ---------- pages and sidebar ----------
  function showPage(name) {
    if (S) { stopClock(); S = null; }
    clearNotifs();
    $('#vs').hidden = true;
    $('#play').hidden = true;
    $('#shell').hidden = false;
    $('#run').hidden = true;
    $('#crumb').innerHTML = '';
    for (const p of ['home', 'cup', 'infinite']) $('#' + p).hidden = p !== name;
    document.querySelectorAll('.sidebar .nav').forEach((a) => {
      const on = a.dataset.page === name;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (name === 'home') renderHome();
    if (name === 'cup') renderCup();
    if (name === 'infinite') renderInf();
    renderSideFoot();
    const h = name === 'home' ? '' : '#' + name;
    if (location.hash !== h) history.replaceState(null, '', h || location.pathname);
    window.scrollTo(0, 0);
  }
  const goHome = () => showPage('home');
  document.querySelector('.sidebar').addEventListener('click', (e) => {
    const a = e.target.closest('.nav');
    if (!a) return;
    e.preventDefault();
    showPage(a.dataset.page);
  });
  $('#homeBtn').addEventListener('click', goHome);
  function renderSideFoot() {
    const st = streak();
    const won = BOSSES.filter((b) => saved.story.beaten[b.id]).length;
    $('#sideFoot').innerHTML = `
      <div><span>Daily streak</span><b>${plural(st, 'day')}</b></div>
      <div><span>World Cup</span><b>${won} of 7 beaten</b></div>
      <div><span>Infinite</span><b>${saved.inf.solved} solved</b></div>`;
  }

  // ---------- home: daily + lessons ----------
  function renderHome() {
    const rows = [];
    let n = 1;
    rows.push('<thead><tr><th class="rn"></th><th>A</th><th>B</th><th>C</th><th>D</th><th></th></tr></thead><tbody>');
    rows.push(`<tr><td class="rn">${n++}</td><td><b>Lesson</b></td><td class="num"><b>Cells</b></td><td class="num"><b>Par</b></td><td class="num"><b>Best</b></td><td></td></tr>`);
    for (const mod of MC.modules) {
      rows.push(`<tr class="mod"><td class="rn">${n++}</td><td colspan="5">${esc(mod)}</td></tr>`);
      for (const def of MC.levels.filter((l) => l.module === mod)) {
        const best = saved.best[def.id];
        const count = MC.buildLevel(def).targets.length;
        rows.push(`<tr class="lv" data-id="${def.id}" tabindex="0"><td class="rn">${n++}</td>
          <td class="lvname">${esc(def.title)}</td>
          <td class="num">${count}</td>
          <td class="num">${fmtTime(def.par * 1000, false)}</td>
          <td class="num">${best ? `${fmtTime(best.time)} ${starsHtml(best.stars)}` : '<span style="color:var(--muted)">–</span>'}</td>
          <td class="play-cell"><button class="tbtn" type="button" tabindex="-1">${best ? 'Run again' : 'Play'}</button></td></tr>`);
      }
    }
    rows.push('</tbody>');
    $('#levelTable').innerHTML = rows.join('');
    renderDaily();
  }
  $('#levelTable').addEventListener('click', (e) => {
    const tr = e.target.closest('tr.lv');
    if (tr) openClassic(tr.dataset.id);
  });
  $('#levelTable').addEventListener('keydown', (e) => {
    const tr = e.target.closest('tr.lv');
    if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openClassic(tr.dataset.id); }
  });

  let dailyShown = '';
  function renderDaily() {
    const ds = MC.todayStr();
    dailyShown = ds;
    const def = MC.daily(ds);
    const res = saved.daily[ds];
    const cells = MC.buildLevel(def).targets.length;
    const st = streak();
    $('#dailySec').innerHTML = `
      <div class="d-main">
        <h2 id="dailyTitle">Today’s daily <span class="dno">#${MC.dayIndex(ds) + 1}</span></h2>
        <p class="dsub">One puzzle a day, the same for everyone.</p>
        <div class="dmodel">${esc(MC.KIND_NAMES[def.kind])}</div>
        <div class="dco">${esc(def.company)}</div>
        <div class="d-actions">
          <button class="btn primary big" id="dailyGo" type="button">${res ? 'Run it again' : 'Play today’s run'}</button>
          <span class="dnext">Next puzzle in <span id="dailyCountdown"></span></span>
        </div>
      </div>
      <div class="d-side">
        <dl class="dstats">
          <div><dt>Cells</dt><dd>${cells}</dd></div>
          <div><dt>Par</dt><dd>${fmtTime(def.par * 1000, false)}</dd></div>
          <div><dt>Today</dt><dd>${res ? `${fmtTime(res.time)} ${starsHtml(res.stars)}` : '–'}</dd></div>
          <div><dt>Streak</dt><dd>${plural(st, 'day')}</dd></div>
        </dl>
        <div class="week" aria-label="Last 7 days">${Array.from({ length: 7 }, (_, i) => {
          const d = MC.addDays(ds, i - 6);
          const r = saved.daily[d];
          const [y, m, dd] = d.split('-').map(Number);
          const wd = new Date(y, m - 1, dd).toLocaleDateString('en-US', { weekday: 'short' });
          return `<div class="${r ? 'did' : ''}${d === ds ? ' today' : ''}" title="${esc(MC.KIND_NAMES[MC.dailyKind(d)])}${r ? ': ' + fmtTime(r.time) : ''}">
            <span>${wd}</span><i>${r ? '★'.repeat(r.stars) : ''}</i></div>`;
        }).join('')}</div>
      </div>`;
    $('#dailyGo').addEventListener('click', openDaily);
    tickCountdown();
  }
  function tickCountdown() {
    const el = $('#dailyCountdown');
    if (!el || $('#home').hidden || $('#shell').hidden) return;
    if (MC.todayStr() !== dailyShown) { renderHome(); return; }
    const now = new Date();
    const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((mid - now) / 1000));
    el.textContent = `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}s`;
  }
  setInterval(tickCountdown, 1000);

  // ---------- World Cup: fighter select ----------
  function bossTime(i) { const def = MC.story.level(i, MC.todayStr()); return def.par * BOSSES[i].pace * 1000; }
  function renderCup() {
    const next = nextBoss();
    const champ = saved.story.champion;
    let h = `<header class="cup-head">
        <div><h1>The Modeling World Cup</h1>
        <p>Seven masters of finance. Each one races you 1v1 on the same model, live, and texts you the whole time. Finish your sheet before they finish theirs. New numbers every day.</p></div>
        ${trophySvg(champ)}</header>
      ${champ ? '<p class="champ">World champion. The masters want rematches every day with new numbers.</p>' : ''}
      <ol class="fighters">`;
    BOSSES.forEach((b, i) => {
      const won = saved.story.beaten[b.id];
      const rec = saved.story.record[b.id] || { w: 0, l: 0 };
      const open = unlocked(i);
      const def = MC.story.level(i, MC.todayStr());
      const status = won ? `Beaten${rec.margin ? ` by ${fmtTime(rec.margin, false)}` : ''}` : i === next ? 'Next fight' : 'Locked';
      h += `<li class="fighter ${open ? 'open' : 'locked'}${won ? ' won' : ''}${i === next ? ' next' : ''}" data-boss="${i}" style="--bc:${b.color}"
          ${open ? 'tabindex="0" role="button"' : 'aria-disabled="true"'} aria-label="Round ${i + 1}: ${esc(open ? b.name : 'locked')}">
        <div class="f-por">${ava(b.id, 'lg')}<span class="f-round">${i + 1}</span></div>
        <div class="f-info">
          <h3>${esc(open ? b.name : '? ? ?')}</h3>
          <p class="f-facet">${esc(b.facet)}: ${esc(b.model)}</p>
          ${open ? `<p class="f-quote">${esc(b.quote)}</p>` : '<p class="f-quote">Beat the previous round to reveal.</p>'}
          <div class="f-threat" aria-label="Threat ${i + 1} of 7">${Array.from({ length: 7 }, (_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>
          <dl class="f-stats">
            <div><dt>Today’s race</dt><dd>${open ? `${esc(def.company)}, ~${fmtTime(bossTime(i), false)}` : '–'}</dd></div>
            <div><dt>Record</dt><dd>${rec.w}W ${rec.l}L</dd></div>
          </dl>
        </div>
        <div class="f-status">${status}</div>
      </li>`;
    });
    h += '</ol>';
    $('#cup').innerHTML = h;
  }
  $('#cup').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-boss]');
    if (!li) return;
    if (unlocked(+li.dataset.boss)) startBoss(+li.dataset.boss);
    else toast(`Beat ${BOSSES[nextBoss()].name} first.`);
  });
  $('#cup').addEventListener('keydown', (e) => {
    const li = e.target.closest('li[data-boss]');
    if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (unlocked(+li.dataset.boss)) startBoss(+li.dataset.boss); }
  });

  // ---------- Infinite ----------
  let infRun = 0;
  function renderInf() {
    const I = saved.inf;
    const chips = MC.KINDS.map((k) => `<button type="button" class="chip${I.kinds.includes(k) ? ' on' : ''}" data-kind="${k}" aria-pressed="${I.kinds.includes(k)}">${esc(MC.KIND_NAMES[k])}</button>`).join('');
    $('#infinite').innerHTML = `
      <header class="inf-head"><h1>Infinite</h1>
        <p>Endless generated models, a new company every time. Each puzzle you clear makes the next one harder: fewer rows are pre-built for you and the timelines get longer. Keep the run alive.</p></header>
      <div class="inf-grid">
        <section class="inf-card">
          <h2>Models in the mix</h2>
          <div class="chips" id="infChips">${chips}</div>
          <button class="btn primary big" type="button" id="infGo">Start a run</button>
        </section>
        <section class="inf-card">
          <h2>Your record</h2>
          <dl class="dstats">
            <div><dt>Puzzles solved</dt><dd>${I.solved}</dd></div>
            <div><dt>Longest run</dt><dd>${I.bestRun}</dd></div>
            <div><dt>Cells built</dt><dd>${I.cells.toLocaleString('en-US')}</dd></div>
            <div><dt>Time modelling</dt><dd>${fmtTime(I.time, false)}</dd></div>
          </dl>
        </section>
      </div>
      <h2 class="practice-h">Recent puzzles</h2>
      ${I.recent.length ? `<table class="lvtable inf-recent"><tbody>${I.recent.map((x) => `<tr><td class="lvname">${esc(MC.KIND_NAMES[x.kind])}</td><td>${esc(x.company)}</td><td class="num">Run puzzle ${x.n}</td><td class="num">${fmtTime(x.time)} ${starsHtml(x.stars)}</td></tr>`).join('')}</tbody></table>`
        : '<p class="practice-p">Nothing yet. Start a run.</p>'}`;
  }
  $('#infinite').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) {
      const k = chip.dataset.kind, ks = saved.inf.kinds;
      if (ks.includes(k)) { if (ks.length > 1) ks.splice(ks.indexOf(k), 1); else toast('Keep at least one model in the mix.'); }
      else ks.push(k);
      persist();
      renderInf();
      return;
    }
    if (e.target.closest('#infGo')) { infRun = 0; nextInfinite(); }
  });
  function nextInfinite() {
    const kinds = saved.inf.kinds;
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const seed = `inf:${Date.now()}:${Math.floor(Math.random() * 1e9)}`;
    const def = MC.generate(kind, seed, { year: new Date().getFullYear(), periods: infRun >= 3 ? 6 : 4, prebuilt: Math.max(0, 0.6 - 0.1 * infRun), peers: infRun >= 4 ? 6 : 5 });
    def.module = `Infinite, puzzle ${infRun + 1}`;
    openLevel(def, { mode: 'infinite', run: infRun });
  }

  function openClassic(id) {
    const def = MC.levels.find((l) => l.id === id);
    if (!def) return goHome();
    openLevel(def, { mode: 'classic' });
  }
  function openDaily() {
    const ds = MC.todayStr();
    openLevel(MC.daily(ds), { mode: 'daily', date: ds });
  }
  async function startBoss(i) {
    if (!unlocked(i)) return showPage('cup');
    const b = BOSSES[i];
    const ds = MC.todayStr();
    const def = MC.story.level(i, ds);
    if (S) { stopClock(); S = null; }
    clearNotifs();
    history.replaceState(null, '', `#story-${i + 1}`);
    await playScene(b.intro, { boss: b, def, cta: 'Accept the race' });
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
  function playScene(lines, { boss, def, sheet, values, cta = 'Continue', place, finale } = {}) {
    return new Promise((resolve) => {
      const dlg = $('#sceneDlg');
      dlg.className = 'scene' + (finale ? ' finale' : '');
      dlg.innerHTML = `
        <div class="sc-head"><span class="sc-place">${esc(place || (boss && boss.place) || '')}</span>
          <button class="sc-skip" type="button" data-act="skip">Skip</button></div>
        ${finale ? `<div class="sc-trophy">${trophySvg(true)}</div>` : ''}
        <div class="sc-log" aria-live="polite"></div>
        <div class="sc-foot"><span class="sc-tip">Click anywhere or press Enter</span>
          <button class="btn primary" type="button" data-act="next">Next</button></div>`;
      const log = dlg.querySelector('.sc-log');
      const btn = dlg.querySelector('[data-act="next"]');
      let i = 0, pending = null;
      const speaker = (who) => {
        if (who === 'y') return { side: 'you', name: 'You', id: 'you' };
        const b = who === 'b' ? boss : BOSSES.find((x) => x.id === who);
        return b ? { side: 'boss', name: b.name, id: b.id } : { side: 'narr' };
      };
      function finishPending() {
        if (!pending) return;
        clearTimeout(pending.timer);
        pending.el.classList.remove('typing');
        pending.el.querySelector('.txt').textContent = pending.text;
        pending = null;
      }
      function step() {
        if (pending) { finishPending(); return; }
        if (i >= lines.length) { dlg.close(); return; }
        const [who, raw] = lines[i++];
        const text = fillText(raw, def, sheet, values);
        const sp = speaker(who);
        const el = document.createElement('div');
        el.className = `ln ${sp.side}`;
        if (sp.side === 'narr') el.innerHTML = '<p class="txt"></p>';
        else el.innerHTML = `${ava(sp.id)}<div class="msg"><span class="nm">${esc(sp.name)}</span><span class="txt"></span></div>`;
        log.appendChild(el);
        const delay = sp.side === 'boss' && !reduceMotion() ? Math.min(650, 220 + text.length * 4) : 0;
        if (delay) {
          el.classList.add('typing');
          el.querySelector('.txt').innerHTML = '<span class="dots"><i></i><i></i><i></i></span>';
          pending = { el, text, timer: setTimeout(finishPending, delay) };
        } else el.querySelector('.txt').textContent = text;
        log.scrollTop = log.scrollHeight;
        btn.textContent = i >= lines.length ? cta : 'Next';
      }
      dlg.onclick = (e) => {
        if (e.target.closest('[data-act="skip"]')) { finishPending(); dlg.close(); return; }
        step();
      };
      dlg.addEventListener('close', () => { finishPending(); resolve(); }, { once: true });
      dlg.showModal();
      btn.focus();
      step();
    });
  }

  // ---------- VS screen ----------
  function showVs() {
    return new Promise((resolve) => {
      const b = S.ctx.boss;
      const vs = $('#vs');
      vs.style.setProperty('--bc', b.color);
      vs.innerHTML = `
        <div class="vs-inner">
          <div class="vs-side you">${ava('you', 'xl')}<b>You</b><small>First-year analyst, no weekends</small></div>
          <div class="vs-mid"><span class="vs-word">VS</span><div class="vs-count" id="vsCount">3</div></div>
          <div class="vs-side boss">${ava(b.id, 'xl')}<b>${esc(b.name)}</b><small>Finishes in about ${fmtTime(S.race.total, false)}</small></div>
        </div>
        <p class="vs-model">${esc(S.def.title)}. First to a fully correct sheet wins.</p>`;
      vs.hidden = false;
      const seq = ['3', '2', '1', 'GO'];
      let k = 0;
      const step = () => {
        const el = $('#vsCount');
        if (!el || !S) { vs.hidden = true; resolve(); return; }
        el.textContent = seq[k];
        el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
        if (k++ < seq.length - 1) setTimeout(step, 650);
        else setTimeout(() => { vs.hidden = true; resolve(); }, 450);
      };
      step();
    });
  }

  // ---------- notifications ----------
  function notify({ avatar, name, app, text, tone }) {
    const box = $('#notifs');
    const el = document.createElement('div');
    el.className = 'notif' + (tone ? ' ' + tone : '');
    el.innerHTML = `<span class="ava">${avatar}</span><div class="n-body">
      <div class="n-app"><span>${esc(app)}</span><time>now</time></div><b>${esc(name)}</b><p>${esc(text)}</p></div>`;
    box.prepend(el);
    while (box.children.length > 3) box.lastChild.remove();
    const gone = () => { el.classList.add('out'); setTimeout(() => el.remove(), 220); };
    setTimeout(gone, 6500);
    el.addEventListener('click', gone);
  }
  function clearNotifs() { $('#notifs').innerHTML = ''; }
  const TONE = { angry: 'angry', furious: 'angry', panic: 'angry', trash: 'smug', gloat: 'smug', closing: 'smug' };
  function bossSay(kind, force) {
    const b = S && S.ctx.boss;
    const lines = b && b.lines[kind];
    if (!lines) return;
    const now = performance.now();
    const gap = ['wrong', 'hardcode', 'error'].includes(kind) ? 3500 : 6000;
    if (!force && now - S.lastTaunt < gap) return;
    S.lastTaunt = now;
    const i = (S.tidx[kind] = S.tidx[kind] === undefined ? Math.floor(Math.random() * lines.length) : S.tidx[kind] + 1) % lines.length;
    notify({ avatar: MC.avatar(b.id), name: b.name, app: b.app, text: fillText(lines[i], S.def), tone: TONE[kind] });
  }
  function cameo() {
    const c = MC.story.cameos[Math.floor(Math.random() * MC.story.cameos.length)];
    notify({ avatar: MC.initialTile(c.letter, c.color), name: c.name, app: c.app, text: c.text });
    S.lastTaunt = performance.now();
  }

  // ---------- play state ----------
  let S = null;
  let td = []; // td[r][c]

  function openLevel(def, ctx = { mode: 'classic' }) {
    const sheet = MC.buildLevel(def);
    clearNotifs();
    S = {
      def, sheet, ctx,
      race: ctx.boss ? buildRace(def, sheet, ctx.boss) : null,
      mood: 'even', said: new Set(), lastTaunt: 0, tidx: {}, nextPing: 25000 + Math.random() * 15000,
      user: new Map(), results: new Map(), values: new Map(),
      cur: { r: 0, c: 1 }, anchor: { r: 0, c: 1 },
      edit: null, undo: [], redo: [], clip: null,
      acc: 0, t0: 0, running: false, pen: 0,
      hints: new Set(), filled: new Set(), misses: 0,
      splits: new Map(), done: false,
    };
    const first = sheet.cells.get(sheet.targets[0]);
    S.cur = { r: first.r, c: first.c };
    S.anchor = { ...S.cur };
    $('#shell').hidden = true;
    $('#play').hidden = false;
    $('#run').hidden = false;
    $('#crumb').innerHTML = ctx.boss
      ? `World Cup / ${esc(def.module)} / <b>vs ${esc(ctx.boss.name)}</b>`
      : `${esc(def.module)} / <b>${esc(def.title)}</b>`;
    S.hash = ctx.mode === 'story' ? `#story-${ctx.bossIdx + 1}` : ctx.mode === 'daily' ? '#daily' : ctx.mode === 'infinite' ? '#infinite' : '#' + def.id;
    history.replaceState(null, '', S.hash);
    buildGrid();
    recalc();
    renderRaceShell();
    renderSelection();
    renderSplits();
    renderProgress();
    updateClock();
    showIntro();
  }

  // ---------- 1v1 race ----------
  // The boss builds the same targets row by row: a fresh formula takes a while, filling it across is quick.
  // Boss time runs on your clock plus your penalties, so hints hand them free time. They also make a mistake or two.
  function buildRace(def, sheet, boss) {
    const r = MC.rng(`race:${def.id}`);
    const total = def.par * boss.pace * 1000;
    const cells = sheet.targets.map((k) => sheet.cells.get(k));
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
  function renderRaceShell() {
    const race = $('#race');
    race.hidden = !S.race;
    $('#ghost').hidden = true;
    if (!S.race) return;
    const b = S.ctx.boss;
    race.style.setProperty('--bc', b.color);
    race.innerHTML = `
      <div class="lane you">${ava('you', 'sm')}<span class="ln-name">You</span><div class="track"><i id="youBar"></i></div><b id="youN"></b></div>
      <div class="lane boss">${ava(b.id, 'sm')}<span class="ln-name">${esc(b.name.split(' ')[0])}</span><div class="track"><i id="bossBar"></i></div><b id="bossN"></b></div>
      <div class="lead" id="raceLead"></div>`;
    $('#ghost').innerHTML = `${ava(b.id, 'xs')}<span class="dots"><i></i><i></i><i></i></span>`;
    $('#ghost').style.setProperty('--bc', b.color);
    renderRace();
  }
  function renderRace() {
    if (!S || !S.race) return;
    const R = S.race, n = R.cells.length, you = youDone();
    $('#youBar').style.width = (100 * you) / n + '%';
    $('#bossBar').style.width = (100 * R.done) / n + '%';
    $('#youN').textContent = `${you}/${n}`;
    $('#bossN').textContent = `${R.done}/${n}`;
    const lead = you - R.done, first = S.ctx.boss.name.split(' ')[0];
    const el = $('#raceLead');
    el.textContent = lead > 0 ? `You lead by ${plural(lead, 'cell')}` : lead < 0 ? `${first} leads by ${plural(-lead, 'cell')}` : 'Dead even';
    el.className = 'lead ' + (lead > 0 ? 'ahead' : lead < 0 ? 'behind' : '');
    moveGhost();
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
    if (n !== R.done) { R.done = n; renderRace(); raceMood(); }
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
    $('#clock').classList.remove('stopped');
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
    $('#clock').textContent = fmtTime(elapsed());
    $('#clock').classList.toggle('stopped', !S || !S.running);
    $('#pen').textContent = S && S.pen ? `+${fmtTime(S.pen, false)} penalty` : '';
    updateRace();
  }
  document.addEventListener('visibilitychange', () => {
    if (!S || S.done) return;
    if (document.hidden) { S.pausedByHide = S.running; stopClock(); }
    else if (S.pausedByHide && !$('#introDlg').open) { S.pausedByHide = false; startClock(); }
  });

  // ---------- dialogs ----------
  function showIntro() {
    const d = S.def;
    const dlg = $('#introDlg');
    const b = S.ctx.boss;
    const stakes = b
      ? `<div class="stakes vsline">${ava('you', 'sm')}<span>1v1 race. <b>${esc(b.name)}</b> builds this same model and finishes in about <b>${fmtTime(S.race.total, false)}</b>. Hints and filled answers hand them free time. Their cursor shows on your sheet.</span>${ava(b.id, 'sm')}</div>`
      : S.ctx.mode === 'daily' ? '<p class="stakes">Everyone gets this same puzzle today. A new one arrives at midnight.</p>'
      : S.ctx.mode === 'infinite' ? `<p class="stakes">Run puzzle ${S.ctx.run + 1}. Clear it and the next one gets harder.</p>` : '';
    dlg.innerHTML = `
      <div class="dhead"${b ? ` style="background:${b.color}"` : ''}><div class="mod">${esc(d.module)}</div><h2>${esc(d.title)}</h2></div>
      <div class="dbody">
        <p>${esc(d.brief)}</p>
        <ul class="learn">${d.learn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${stakes}
        <div class="dfoot">
          <span class="par">${S.sheet.targets.length} cells, par ${fmtTime(d.par * 1000, false)}</span>
          <button class="btn" type="button" data-act="home">${b ? 'Forfeit' : 'Home'}</button>
          <button class="btn primary" type="button" data-act="go">${S.acc ? 'Resume' : b ? 'Ready' : 'Start the clock'}</button>
        </div>
      </div>`;
    stopClock();
    dlg.showModal();
    dlg.querySelector('[data-act="go"]').focus();
  }
  function leave() {
    const m = S && S.ctx.mode;
    if (m === 'story') showPage('cup'); else if (m === 'infinite') showPage('infinite'); else goHome();
  }
  $('#introDlg').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'go') { $('#introDlg').close(); }
    if (act === 'home') { $('#introDlg').close(); leave(); }
  });
  $('#introDlg').addEventListener('close', async () => {
    if (!S || S.done) return;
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
    if (S.race && !S.greeted) { S.greeted = true; bossSay('start', true); moveGhost(); }
  });
  $('#briefBtn').addEventListener('click', () => S && !S.done && !S.countdown && showIntro());
  $('#restartBtn').addEventListener('click', () => {
    if (!S || S.countdown) return;
    if (S.user.size && !S.done && !confirm('Restart this level? Your formulas and time will be cleared.')) return;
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
    const d = S.def;
    const total = S.acc + S.pen;
    const par = d.par * 1000;
    let stars = total <= par ? 3 : total <= par * 1.75 ? 2 : 1;
    if (S.filled.size) stars = Math.min(stars, 2);
    const prev = saved.best[d.id];
    const pb = !prev || total < prev.time;
    if (pb) {
      saved.best[d.id] = { time: total, stars: Math.max(stars, prev ? prev.stars : 0), splits: Object.fromEntries(S.splits) };
    } else if (stars > prev.stars) {
      prev.stars = stars;
    }
    const { mode, boss, bossIdx, date } = S.ctx;
    let head = esc(d.module), title = 'Model complete', extra = '', foot = '', headStyle = '';
    if (mode === 'story') {
      const margin = S.race.total - total;
      const was = saved.story.beaten[boss.id];
      saved.story.beaten[boss.id] = { time: was ? Math.min(was.time, total) : total, stars: Math.max(stars, was ? was.stars : 0), date };
      record(boss, true, margin);
      const champion = bossIdx === BOSSES.length - 1 && !saved.story.champion;
      if (bossIdx === BOSSES.length - 1) saved.story.champion = true;
      persist();
      clearNotifs();
      const snap = S;
      await playScene(boss.win, { boss, def: d, sheet: snap.sheet, values: snap.values, cta: 'Collect your loot' });
      if (champion) await playScene(MC.story.finale, { place: 'The final whistle. The Modeling World Cup.', cta: 'Lift the trophy', finale: true });
      if (S !== snap) return;
      head = `World Cup, ${esc(d.module)}`;
      title = `You beat ${esc(boss.name)}`;
      headStyle = ` style="background:${boss.color}"`;
      extra = `<div class="margin">${ava('you', 'sm')}<span>Won by <b>${fmtTime(margin)}</b>. ${esc(boss.name.split(' ')[0])} had ${S.race.done} of ${S.race.cells.length} cells.</span></div>
        <p class="loot"><b>Loot:</b> ${esc(boss.loot)}</p>`;
      const nb = BOSSES[bossIdx + 1];
      foot = nb ? `<button class="btn primary" type="button" data-act="nextboss">Next round: ${esc(nb.name)}</button>`
        : '<button class="btn primary" type="button" data-act="cup">Back to the World Cup</button>';
    } else if (mode === 'daily') {
      const was = saved.daily[date];
      if (!was || total < was.time) saved.daily[date] = { time: total, stars: Math.max(stars, was ? was.stars : 0), hints: S.hints.size, filled: S.filled.size, misses: S.misses };
      persist();
      head = `Daily speedrun #${MC.dayIndex(date) + 1}`;
      title = esc(MC.KIND_NAMES[d.kind]);
      extra = `<p class="loot">Streak: <b>${plural(streak(), 'day')}</b>. Tomorrow brings a new company and new numbers.</p>`;
      foot = '<button class="btn primary" type="button" data-act="share">Copy result</button>';
    } else if (mode === 'infinite') {
      const I = saved.inf;
      if (!S.counted) {
        S.counted = true;
        I.solved++; I.cells += S.sheet.targets.length; I.time += total;
        I.bestRun = Math.max(I.bestRun, S.ctx.run + 1);
        I.recent.unshift({ kind: d.kind, company: d.company, time: total, stars, n: S.ctx.run + 1 });
        I.recent = I.recent.slice(0, 10);
      }
      persist();
      head = `Infinite, run puzzle ${S.ctx.run + 1}`;
      title = `${esc(MC.KIND_NAMES[d.kind])} cleared`;
      extra = `<p class="loot">Run so far: <b>${plural(S.ctx.run + 1, 'puzzle')}</b>. Longest run ever: ${I.bestRun}. The next one has fewer rows pre-built.</p>`;
      foot = '<button class="btn" type="button" data-act="infhome">End run</button><button class="btn primary" type="button" data-act="infnext">Next puzzle</button>';
    } else {
      persist();
      const next = MC.levels[MC.levels.indexOf(d) + 1];
      foot = next ? `<button class="btn primary" type="button" data-act="next" data-next="${next.id}">Next: ${esc(next.title)}</button>`
        : '<button class="btn primary" type="button" data-act="home">All lessons</button>';
    }
    const dlg = $('#doneDlg');
    dlg.innerHTML = `
      <div class="dhead"${headStyle}><div class="mod">${head}</div><h2>${title}</h2></div>
      <div class="dbody">
        <div class="result-time">${fmtTime(total)}${pb ? '<span class="pb">Personal best</span>' : ''}</div>
        <div class="result-stars">${starsHtml(stars)}</div>
        ${extra}
        <table class="result-table">
          <tr><td>Build time</td><td>${fmtTime(S.acc)}</td></tr>
          <tr><td>Penalties (${plural(S.hints.size, 'hint')}, ${plural(S.filled.size, 'filled answer')})</td><td>+${fmtTime(S.pen)}</td></tr>
          <tr><td>Formulas the checker rejected</td><td>${S.misses}</td></tr>
          <tr><td>Par</td><td>${fmtTime(par, false)}</td></tr>
          ${prev && !pb ? `<tr><td>Personal best</td><td>${fmtTime(prev.time)}</td></tr>` : ''}
        </table>
        <div class="dfoot">
          <button class="btn" type="button" data-act="review">Review sheet</button>
          ${mode === 'infinite' ? '' : `<button class="btn" type="button" data-act="retry">${boss ? 'Race again' : 'Run again'}</button>`}
          ${mode === 'classic' || mode === 'infinite' ? '' : '<button class="btn" type="button" data-act="leave">Back</button>'}
          ${foot}
        </div>
      </div>`;
    dlg.dataset.share = mode === 'daily'
      ? `Modelcraft Daily #${MC.dayIndex(date) + 1}: ${MC.KIND_NAMES[d.kind]}\n${fmtTime(total)} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} (par ${fmtTime(par, false)})\n${plural(S.hints.size, 'hint')}, ${plural(S.misses, 'rejected formula')}`
      : '';
    dlg.showModal();
  }

  async function bossWins() {
    S.done = true;
    stopClock();
    $('#ghost').hidden = true;
    if (S.edit) cancelEdit();
    const snap = S;
    const { boss } = S.ctx;
    record(boss, false);
    persist();
    renderRace();
    await new Promise((r) => setTimeout(r, 600));
    if (S !== snap) return;
    clearNotifs();
    await playScene(boss.lose, { boss, def: S.def, cta: 'Continue' });
    if (S !== snap) return;
    const total = S.race.cells.length;
    const ok = youDone();
    const dlg = $('#doneDlg');
    dlg.innerHTML = `
      <div class="dhead lose"><div class="mod">World Cup, ${esc(S.def.module)}</div><h2>${esc(boss.name)} finished first</h2></div>
      <div class="dbody">
        <div class="margin lost">${ava(boss.id, 'sm')}<span>You had <b>${ok} of ${total}</b> cells when ${esc(boss.name.split(' ')[0])} finished at ${fmtTime(S.race.total, false)}.</span></div>
        <p>Hints and filled answers give the boss free time, so a clean run is a fast run. The numbers stay the same until midnight, so a rematch is fair.</p>
        <div class="dfoot">
          <button class="btn" type="button" data-act="review">Review sheet</button>
          <button class="btn" type="button" data-act="cup">Back to the World Cup</button>
          <button class="btn primary" type="button" data-act="retry">Rematch</button>
        </div>
      </div>`;
    dlg.dataset.share = '';
    dlg.showModal();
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
    dlg.close();
    if (act === 'retry') openLevel(S.def, S.ctx);
    if (act === 'next') openClassic(btn.dataset.next);
    if (act === 'nextboss') startBoss(S.ctx.bossIdx + 1);
    if (act === 'infnext') { infRun = S.ctx.run + 1; nextInfinite(); }
    if (act === 'infhome') showPage('infinite');
    if (act === 'cup') showPage('cup');
    if (act === 'leave') leave();
    if (act === 'home') goHome();
    if (act === 'review') $('#gridWrap').focus();
  });

  // ---------- grid ----------
  function buildGrid() {
    const { sheet } = S;
    const ncols = sheet.ncols;
    const colW = (c) => (c === 0 ? (S.def.colKeys ? 170 : 250) : S.def.colKeys ? 96 : 92);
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

  function recalc() {
    S.values = MC.evaluateAll(S.sheet, S.user);
    for (const cell of S.sheet.cells.values()) paintCell(cell);
  }
  function paintCell(cell) {
    const el = td[cell.r][cell.c];
    const v = S.values.get(cell.key);
    el.textContent = fmtVal(v, cell.fmt);
    const cls = ['k-' + cell.kind];
    if (cell.c === 0) cls.push('lab');
    if (cell.kind === 'text') cls.push('lab');
    if (MC.isErr(v)) cls.push('errv');
    if (cell.fmt === 'chk' && typeof v === 'number' && Math.abs(v) < 0.005 && S.user.has(cell.key)) cls.push('chk-ok');
    if (cell.kind === 'target') {
      if (S.user.has(cell.key)) cls.push('filled');
      const res = S.results.get(cell.key);
      if (res && res.status !== 'empty') cls.push(res.ok ? 'st-ok' : 'st-bad');
      if (S.filled.has(cell.key)) cls.push('revealed');
    }
    el.className = cls.join(' ');
  }

  // ---------- selection ----------
  const selRect = () => ({
    r1: Math.min(S.cur.r, S.anchor.r), r2: Math.max(S.cur.r, S.anchor.r),
    c1: Math.min(S.cur.c, S.anchor.c), c2: Math.max(S.cur.c, S.anchor.c),
  });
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
    scrollIntoView(curEl);
    if (!S.edit) syncFx();
    renderInspector();
  }
  function scrollIntoView(el) {
    const wrap = $('#gridWrap');
    const top = el.offsetTop, left = el.offsetLeft;
    const headH = 22, gutterW = 38;
    if (top - headH < wrap.scrollTop) wrap.scrollTop = top - headH;
    else if (top + el.offsetHeight > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = top + el.offsetHeight - wrap.clientHeight;
    if (left - gutterW < wrap.scrollLeft) wrap.scrollLeft = left - gutterW;
    else if (left + el.offsetWidth > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = left + el.offsetWidth - wrap.clientWidth;
  }
  function select(r, c, extend) {
    r = Math.max(0, Math.min(S.sheet.nrows - 1, r));
    c = Math.max(0, Math.min(S.sheet.ncols - 1, c));
    S.cur = { r, c };
    if (!extend) S.anchor = { r, c };
    renderSelection();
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
        h += `<div class="verdict idle"><strong>Waiting for a formula</strong>Type = and click the cells that drive this line.</div>`;
      } else if (res.ok) {
        h += `<div class="verdict ok"><strong>${S.filled.has(cell.key) ? 'Filled from the answer key' : 'Correct'}</strong>Holds up when the assumptions change. Value ${esc(fmtVal(v, cell.fmt))}.</div>`;
      } else {
        const showVals = typeof res.expected === 'number';
        h += `<div class="verdict bad"><strong>${esc(res.title)}</strong><ul>${res.issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          ${showVals ? `<div class="vals">Your cell: ${esc(fmtVal(res.got, cell.fmt) || 'blank')} · Expected: ${esc(fmtVal(res.expected, cell.fmt))}</div>` : ''}</div>`;
      }
      const hint = meta && meta.hint;
      const hintShown = S.hints.has(cell.r);
      if (hint && hintShown) h += `<div class="hint">${esc(hint)}</div>`;
      if (!S.done && !(res && res.ok)) {
        h += '<div class="actions">';
        if (hint && !hintShown) h += `<button class="tbtn" type="button" data-act="hint">Show hint <small>+0:30</small></button>`;
        h += `<button class="tbtn" type="button" data-act="fill">Fill answer <small>+1:30</small></button></div>`;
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
      S.pen += HINT_PENALTY;
      updateClock();
      renderInspector();
      bossSay('hint');
    }
    if (act === 'fill') {
      if (!S.filled.has(cell.key)) { S.filled.add(cell.key); S.pen += FILL_PENALTY; updateClock(); bossSay('fill'); S.lastTaunt = performance.now(); }
      applyChanges([{ key: cell.key, text: cell.sol }]);
    }
    $('#gridWrap').focus();
  });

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
    $('#progress').innerHTML = `<b>${ok}</b> of ${total} cells correct`;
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
  function afterChange(keys) {
    const t = elapsed();
    const flash = [];
    let badStatus = null;
    for (const k of keys) {
      const res = MC.gradeCell(S.sheet, k, S.user.get(k));
      const prev = S.results.get(k);
      S.results.set(k, res);
      if (!res.ok && res.status !== 'empty') { S.misses++; badStatus = res.status; }
      if (res.ok && !(prev && prev.ok)) { const cell = S.sheet.cells.get(k); flash.push(td[cell.r][cell.c]); }
    }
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
    if (!S.done && S.sheet.targets.every((k) => S.results.get(k)?.ok)) setTimeout(finish, 350);
  }
  function undoRedo(fromStack, toStack, field) {
    const batch = fromStack.pop();
    if (!batch) return;
    for (const ch of batch) {
      try { setEntry(ch.key, ch[field]); } catch (e) { /* entries in history were valid */ }
    }
    toStack.push(batch);
    afterChange(batch.map((c) => c.key));
  }

  // ---------- editing ----------
  const editor = $('#cellEditor');
  const fx = $('#fx');
  function beginEdit(text, src = 'cell') {
    const cell = curCell();
    if (S.done || S.countdown) return;
    if (!cell || cell.kind !== 'target') { lockedNotice(cell); return; }
    if (!S.running && !$('#introDlg').open) startClock();
    S.anchor = { ...S.cur };
    renderSelection();
    S.edit = { r: cell.r, c: cell.c, key: cell.key, orig: sourceText(cell), src, point: null };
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
  function commitEdit(dr, dc) {
    if (!S.edit) return true;
    const text = activeInput().value;
    const { key, r, c, orig } = S.edit;
    if (text.trim() !== (orig || '').trim()) {
      try { MC.readEntry(text); } catch (e) {
        if (e instanceof MC.FormulaError) { $('#fxMsg').textContent = e.message; activeInput().focus(); return false; }
        throw e;
      }
      S.edit = null;
      applyChanges([{ key, text }]);
    }
    endEdit();
    select(r + dr, c + dc);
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
    if (!text || !text.startsWith('=')) return;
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
    if (!text.startsWith('=')) return false;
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
    if (S.edit.point) S.edit.point = null;
    highlightRefs(out);
  }

  // ---------- mouse ----------
  let dragging = false;
  const grid = $('#grid');
  grid.addEventListener('mousedown', (e) => {
    const el = e.target.closest('td');
    if (!el || !S) return;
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
    if (dragging === 'point' && S.edit && S.edit.point) pointAt(r, c, true);
    else if (dragging === 'select') select(r, c, true);
  });
  document.addEventListener('mouseup', () => { dragging = false; });
  grid.addEventListener('dblclick', (e) => {
    const el = e.target.closest('td');
    if (!el || !S || S.edit) return;
    const cell = curCell();
    if (cell && cell.kind === 'target') beginEdit(sourceText(cell));
    else lockedNotice(cell);
  });

  // ---------- clipboard & fills ----------
  function copySel() {
    const { r1, r2, c1, c2 } = selRect();
    const rows = [];
    for (let r = r1; r <= r2; r++) {
      const row = [];
      for (let c = c1; c <= c2; c++) row.push(sourceText(cellAt(r, c)) || null);
      rows.push(row);
    }
    S.clip = { r: r1, c: c1, rows };
    const n = (r2 - r1 + 1) * (c2 - c1 + 1);
    toast(`Copied ${n} cell${n === 1 ? '' : 's'}. References will shift when you paste.`);
  }
  function shifted(text, dr, dc) {
    return text && text.startsWith('=') ? MC.shiftFormula(text, dr, dc) : text;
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
      changes.push({ key: cell.key, text: src ? shifted(src, r - (S.clip.r + sr), c - (S.clip.c + sc)) : null });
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

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (!S || S.countdown || $('#play').hidden || document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;

    if (S.edit) {
      if (e.target !== editor && e.target !== fx) return;
      if (k === 'Enter') { e.preventDefault(); commitEdit(e.shiftKey ? -1 : 1, 0); }
      else if (k === 'Tab') { e.preventDefault(); commitEdit(0, e.shiftKey ? -1 : 1); }
      else if (k === 'Escape') { e.preventDefault(); cancelEdit(); }
      else if (k === 'F4') { e.preventDefault(); cycleAnchor(); }
      return;
    }
    if (e.target === fx || (e.target.tagName === 'BUTTON' && (k === 'Enter' || k === ' '))) return;
    if (e.target.closest && e.target.closest('.side') && !mod) return;

    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[k]) {
      e.preventDefault();
      const [dr, dc] = moves[k];
      if (mod) {
        // Jump to the edge of the data block, like Excel.
        let { r, c } = S.cur;
        const inb = (r, c) => r >= 0 && r < S.sheet.nrows && c >= 0 && c < S.sheet.ncols;
        const has = (r, c) => !!cellAt(r, c) || (c === 0 && !!S.sheet.meta[r]?.label);
        if (inb(r + dr, c + dc) && has(r, c) && has(r + dr, c + dc)) {
          while (inb(r + dr, c + dc) && has(r + dr, c + dc)) { r += dr; c += dc; }
        } else {
          r += dr; c += dc;
          while (inb(r, c) && !has(r, c) && inb(r + dr, c + dc)) { r += dr; c += dc; }
        }
        select(r, c, e.shiftKey);
      } else select(S.cur.r + dr, S.cur.c + dc, e.shiftKey);
      return;
    }
    if (S.done && !(mod && (k === 'c' || k === 'C'))) {
      if (k.length === 1 || k === 'Enter' || k === 'F2' || k === 'Delete' || k === 'Backspace') { /* review mode: read only */ }
      if (k === 'Tab') { e.preventDefault(); select(S.cur.r, S.cur.c + (e.shiftKey ? -1 : 1)); }
      if (k === 'Enter') { e.preventDefault(); select(S.cur.r + (e.shiftKey ? -1 : 1), S.cur.c); }
      return;
    }
    if (mod) {
      const lk = k.toLowerCase();
      if (lk === 'c') { e.preventDefault(); copySel(); }
      else if (lk === 'v') { e.preventDefault(); pasteSel(); }
      else if (lk === 'r') { e.preventDefault(); fill('right'); }
      else if (lk === 'd') { e.preventDefault(); fill('down'); }
      else if (lk === 'z') { e.preventDefault(); e.shiftKey ? undoRedo(S.redo, S.undo, 'after') : undoRedo(S.undo, S.redo, 'before'); }
      else if (lk === 'y') { e.preventDefault(); undoRedo(S.redo, S.undo, 'after'); }
      return;
    }
    if (k === 'Enter') { e.preventDefault(); select(S.cur.r + (e.shiftKey ? -1 : 1), S.cur.c); return; }
    if (k === 'Tab') { e.preventDefault(); select(S.cur.r, S.cur.c + (e.shiftKey ? -1 : 1)); return; }
    if (k === 'F2') { e.preventDefault(); beginEdit(sourceText(curCell())); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearSel(); return; }
    if (k === 'Escape') { S.anchor = { ...S.cur }; renderSelection(); return; }
    if (k.length === 1 && !e.altKey) { e.preventDefault(); beginEdit(k); }
  });

  function route() {
    const h = location.hash.slice(1);
    const m = /^story-(\d)$/.exec(h);
    if (h === 'cup' || h === 'infinite') showPage(h);
    else if (h === 'daily') openDaily();
    else if (m && +m[1] >= 1 && +m[1] <= BOSSES.length && unlocked(+m[1] - 1)) { showPage('cup'); startBoss(+m[1] - 1); }
    else if (h && MC.levels.some((l) => l.id === h)) openClassic(h);
    else goHome();
  }
  window.addEventListener('hashchange', () => {
    if (S && S.hash === location.hash) return;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    route();
  });

  // ---------- boot ----------
  route();
})();

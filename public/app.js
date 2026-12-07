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
  const persist = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* storage unavailable */ } };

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

  // ---------- home ----------
  function starsHtml(n) {
    return `<span class="stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;
  }
  function renderHome() {
    const rows = [];
    let n = 1;
    rows.push('<thead><tr><th class="rn"></th><th>A</th><th>B</th><th>C</th><th>D</th><th></th></tr></thead><tbody>');
    rows.push(`<tr><td class="rn">${n++}</td><td><b>Level</b></td><td class="num"><b>Cells</b></td><td class="num"><b>Par</b></td><td class="num"><b>Best</b></td><td></td></tr>`);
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
  }
  $('#levelTable').addEventListener('click', (e) => {
    const tr = e.target.closest('tr.lv');
    if (tr) openLevel(tr.dataset.id);
  });
  $('#levelTable').addEventListener('keydown', (e) => {
    const tr = e.target.closest('tr.lv');
    if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLevel(tr.dataset.id); }
  });
  $('#startFirst').addEventListener('click', () => openLevel(MC.levels[0].id));
  $('#homeBtn').addEventListener('click', goHome);

  function goHome() {
    if (S) { stopClock(); S = null; }
    $('#play').hidden = true;
    $('#home').hidden = false;
    $('#run').hidden = true;
    $('#crumb').innerHTML = '';
    renderHome();
    history.replaceState(null, '', location.pathname);
  }

  // ---------- play state ----------
  let S = null;
  let td = []; // td[r][c]

  function openLevel(id) {
    const def = MC.levels.find((l) => l.id === id);
    if (!def) return goHome();
    const sheet = MC.buildLevel(def);
    S = {
      def, sheet,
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
    $('#home').hidden = true;
    $('#play').hidden = false;
    $('#run').hidden = false;
    $('#crumb').innerHTML = `${esc(def.module)} / <b>${esc(def.title)}</b>`;
    history.replaceState(null, '', '#' + id);
    buildGrid();
    recalc();
    renderSelection();
    renderSplits();
    renderProgress();
    updateClock();
    showIntro();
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
    dlg.innerHTML = `
      <div class="dhead"><div class="mod">${esc(d.module)}</div><h2>${esc(d.title)}</h2></div>
      <div class="dbody">
        <p>${esc(d.brief)}</p>
        <ul class="learn">${d.learn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <div class="dfoot">
          <span class="par">${S.sheet.targets.length} cells · par ${fmtTime(d.par * 1000, false)}</span>
          <button class="btn" type="button" data-act="home">All levels</button>
          <button class="btn primary" type="button" data-act="go">${S.acc ? 'Resume' : 'Start the clock'}</button>
        </div>
      </div>`;
    stopClock();
    dlg.showModal();
    dlg.querySelector('[data-act="go"]').focus();
  }
  $('#introDlg').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'go') { $('#introDlg').close(); }
    if (act === 'home') { $('#introDlg').close(); goHome(); }
  });
  $('#introDlg').addEventListener('close', () => { if (S && !S.done) { startClock(); $('#gridWrap').focus(); } });
  $('#briefBtn').addEventListener('click', () => S && !S.done && showIntro());
  $('#restartBtn').addEventListener('click', () => {
    if (!S) return;
    if (S.user.size && !S.done && !confirm('Restart this level? Your formulas and time will be cleared.')) return;
    stopClock();
    openLevel(S.def.id);
  });

  function finish() {
    S.done = true;
    stopClock();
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
    persist();
    const idx = MC.levels.indexOf(d);
    const next = MC.levels[idx + 1];
    const dlg = $('#doneDlg');
    dlg.innerHTML = `
      <div class="dhead"><div class="mod">${esc(d.module)}</div><h2>Model complete</h2></div>
      <div class="dbody">
        <div class="result-time">${fmtTime(total)}${pb ? '<span class="pb">Personal best</span>' : ''}</div>
        <div class="result-stars">${starsHtml(stars)}</div>
        <table class="result-table">
          <tr><td>Build time</td><td>${fmtTime(S.acc)}</td></tr>
          <tr><td>Penalties (${S.hints.size} hint${S.hints.size === 1 ? '' : 's'}, ${S.filled.size} filled answer${S.filled.size === 1 ? '' : 's'})</td><td>+${fmtTime(S.pen)}</td></tr>
          <tr><td>Formulas the checker rejected</td><td>${S.misses}</td></tr>
          <tr><td>Par</td><td>${fmtTime(par, false)}</td></tr>
          ${prev && !pb ? `<tr><td>Personal best</td><td>${fmtTime(prev.time)}</td></tr>` : ''}
        </table>
        <div class="dfoot">
          <button class="btn" type="button" data-act="review">Review sheet</button>
          <button class="btn" type="button" data-act="retry">Run again</button>
          ${next ? `<button class="btn primary" type="button" data-act="next">Next: ${esc(next.title)}</button>`
                 : '<button class="btn primary" type="button" data-act="home">All levels</button>'}
        </div>
      </div>`;
    dlg.showModal();
    dlg.dataset.next = next ? next.id : '';
  }
  $('#doneDlg').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    const dlg = $('#doneDlg');
    dlg.close();
    if (act === 'retry') openLevel(S.def.id);
    if (act === 'next') openLevel(dlg.dataset.next);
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
    }
    if (act === 'fill') {
      if (!S.filled.has(cell.key)) { S.filled.add(cell.key); S.pen += FILL_PENALTY; updateClock(); }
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
    for (const k of keys) {
      const res = MC.gradeCell(S.sheet, k, S.user.get(k));
      const prev = S.results.get(k);
      S.results.set(k, res);
      if (!res.ok && res.status !== 'empty') S.misses++;
      if (res.ok && !(prev && prev.ok)) { const cell = S.sheet.cells.get(k); flash.push(td[cell.r][cell.c]); }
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
    if (S.done) return;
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
    if (!S || $('#play').hidden || document.querySelector('dialog[open]')) return;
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

  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (S && S.def.id === id) return;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    if (id && MC.levels.some((l) => l.id === id)) openLevel(id);
    else if (S) goHome();
  });

  // ---------- boot ----------
  const startId = location.hash.slice(1);
  if (startId && MC.levels.some((l) => l.id === startId)) openLevel(startId);
  else goHome();
})();

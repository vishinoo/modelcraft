/* MODELCRAFT sheet model: builds levels from definitions, evaluates them,
   and grades a player's formula against the answer key. */
(function (G) {
  const MC = G.MC;
  const { parse, evaluate, isErr, err, key, addr, colToIdx, idxToCol, refsOf, namesOf } = MC;

  // ---------- level building ----------
  // Cell spec: number -> input, '=...' -> given formula, '?...' -> target (answer key after ?),
  // other string -> text, null -> empty.
  function buildLevel(def) {
    const rowOf = {};
    const colKeys = def.colKeys || {};
    const rows = def.rows;

    // pass 1: assign sheet rows
    let r = 0;
    const placed = rows.map((row) => {
      const at = r++;
      if (row.k) {
        if (rowOf[row.k] !== undefined) throw new Error(`${def.id}: duplicate key ${row.k}`);
        rowOf[row.k] = at;
      }
      return at;
    });

    function resolve(tpl, rr, cc) {
      return tpl
        .replace(/\{(\w+)(?:(<|>)|@([A-Z]+))?\}/g, (m, k, dir, col) => {
          if (rowOf[k] === undefined) throw new Error(`${def.id}: unknown row key {${k}}`);
          const c = col ? colToIdx(col) : cc + (dir === '<' ? -1 : dir === '>' ? 1 : 0);
          return addr(rowOf[k], c);
        })
        .replace(/\[(\w+)(?:@(\w+))?\]/g, (m, ck, rk) => {
          if (!colKeys[ck]) throw new Error(`${def.id}: unknown column key [${ck}]`);
          if (rk && rowOf[rk] === undefined) throw new Error(`${def.id}: unknown row key [@${rk}]`);
          return addr(rk ? rowOf[rk] : rr, colToIdx(colKeys[ck]));
        });
    }

    const cells = new Map();
    const meta = [];
    let headers = [];
    let ncols = 2;
    rows.forEach((row, i) => {
      const rr = placed[i];
      if (row.cols) {
        headers = row.cols;
        meta[rr] = { type: 'cols', cols: row.cols, label: row.l || '' };
        ncols = Math.max(ncols, row.cols.length + 1);
        return;
      }
      if (row.sec !== undefined) { meta[rr] = { type: 'sec', label: row.sec }; return; }
      if (row.gap) { meta[rr] = { type: 'gap' }; return; }
      const m = { type: 'row', key: row.k, label: row.l, fmt: row.f, bold: !!row.b, hint: row.hint && resolve(row.hint.replace(/\{\$(\w+)\}/g, (m, k) => '$B$' + (rowOf[k] + 1)), rr, 1), note: row.note, targets: [] };
      meta[rr] = m;
      const vals = row.v || [];
      const multi = vals.filter((v) => v !== null && v !== undefined).length > 1;
      vals.forEach((spec, j) => {
        if (spec === null || spec === undefined) return;
        const cc = j + 1;
        ncols = Math.max(ncols, cc + 1);
        const colLetter = idxToCol(cc);
        const period = headers[j];
        const fmt = row.f || (def.colFmt && def.colFmt[colLetter]) || '$';
        const name = row.l + (multi && period ? ` (${period})` : '');
        const cell = { r: rr, c: cc, key: key(rr, cc), addr: addr(rr, cc), fmt, name, rowKey: row.k, period };
        if (typeof spec === 'number') {
          cell.kind = 'input';
          cell.value = spec;
          cell.fixed = Array.isArray(row.fixed) ? row.fixed.includes(cc) : !!row.fixed; // [1] fixes only column B
        } else if (spec[0] === '=') {
          cell.kind = 'given';
          cell.formula = resolve(spec, rr, cc);
          cell.ast = parse(cell.formula);
        } else if (spec[0] === '?') {
          cell.kind = 'target';
          cell.sol = '=' + resolve(spec.slice(1), rr, cc);
          cell.solAst = parse(cell.sol);
          m.targets.push(cell.key);
        } else {
          cell.kind = 'text';
          cell.value = spec;
        }
        cells.set(cell.key, cell);
      });
    });

    const targets = [...cells.values()].filter((c) => c.kind === 'target').map((c) => c.key);
    const inputs = [...cells.values()].filter((c) => c.kind === 'input').map((c) => c.key);
    return { def, cells, meta, nrows: rows.length, ncols, targets, inputs, rowOf, order: buildOrder(cells, targets) };
  }

  // The order a person would build in: a row comes up once the cells its first formula needs exist.
  function buildOrder(cells, targets) {
    const done = new Set(), rows = [];
    const ready = (k, seen = new Set()) => {
      const c = cells.get(k);
      return refsOf(c.solAst || c.ast).every((p) => {
        const d = key(p.r, p.c), x = cells.get(d);
        if (!x || seen.has(d) || done.has(d)) return true;
        if (x.kind === 'target') return false;
        return x.kind !== 'given' || ready(d, seen.add(d));
      });
    };
    while (done.size < targets.length) {
      const k = targets.find((t) => !done.has(t) && ready(t)) || targets.find((t) => !done.has(t));
      done.add(k);
      if (!rows.includes(cells.get(k).r)) rows.push(cells.get(k).r);
    }
    return rows.flatMap((r) => targets.filter((t) => cells.get(t).r === r));
  }

  // ---------- evaluation ----------
  // mode: 'display' (player formulas), 'ref' (answer key), 'grade' (answer key except testKey).
  // overrides: Map key->number for perturbing inputs.
  function makeGetter(sheet, { mode = 'display', user, testKey, testAst, overrides } = {}) {
    const memo = new Map();
    const VISITING = Symbol('visiting');
    function astFor(cell) {
      if (cell.kind === 'given') return cell.ast;
      if (cell.kind !== 'target') return null;
      if (mode === 'ref') return cell.solAst;
      if (mode === 'grade') return cell.key === testKey ? testAst : cell.solAst;
      const u = user && user.get(cell.key);
      return u ? u.ast : null;
    }
    function get(r, c) {
      const k = key(r, c);
      const cell = sheet.cells.get(k);
      if (!cell) return null;
      if (cell.kind === 'input') return overrides && overrides.has(k) ? overrides.get(k) : cell.value;
      if (cell.kind === 'text') return cell.value;
      if (memo.has(k)) {
        const v = memo.get(k);
        return v === VISITING ? err('#CIRC!') : v;
      }
      let v;
      if (cell.kind === 'target' && mode === 'display') {
        const u = user && user.get(k);
        if (!u) v = null;
        else if (u.ast) { memo.set(k, VISITING); v = evaluate(u.ast, get); }
        else v = u.value; // typed constant or text
      } else if (cell.kind === 'target' && mode === 'grade' && k === testKey && !testAst) {
        v = null;
      } else {
        memo.set(k, VISITING);
        v = evaluate(astFor(cell), get);
      }
      if (v === null && (cell.kind === 'given' || mode !== 'display' || (user && user.has(k)))) v = 0; // a link to a blank cell reads 0
      memo.set(k, v);
      return v;
    }
    return get;
  }

  function evaluateAll(sheet, user) {
    const get = makeGetter(sheet, { mode: 'display', user });
    const out = new Map();
    for (const cell of sheet.cells.values()) out.set(cell.key, get(cell.r, cell.c));
    return out;
  }

  // ---------- player input parsing ----------
  // Returns { text, ast?, value?, kind: 'formula'|'number'|'text' } or throws FormulaError.
  function readEntry(text) {
    const t = text.trim();
    if (t.startsWith('=')) return { text: MC.tidy(t), ast: parse(t), kind: 'formula' };
    const cleaned = t.replace(/[$,\s]/g, '');
    const pct = /%$/.test(cleaned);
    const n = Number(pct ? cleaned.slice(0, -1) : cleaned);
    if (cleaned !== '' && !isNaN(n)) return { text: t, value: pct ? n / 100 : n, kind: 'number' };
    if (/^[+-]./.test(t)) return readEntry('=' + t); // +B4*B5 is a formula in Excel too
    return { text: t, value: t, kind: 'text' };
  }

  // ---------- grading ----------
  function close(a, b) {
    if (isErr(a) || isErr(b)) return isErr(a) && isErr(b) && a.err === b.err;
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
    if (a === null && b === 0) return true;
    return a === b;
  }

  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function trialsFor(sheet) {
    if (sheet._trials) return sheet._trials;
    const rand = rng(20261118);
    const trials = [];
    for (let t = 0; t < 5; t++) {
      const o = new Map();
      for (const k of sheet.inputs) {
        const cell = sheet.cells.get(k);
        if (cell.fixed) continue;
        let f = 0.8 + rand() * 0.45;
        if (Math.abs(f - 1) < 0.04) f += 0.07;
        o.set(k, cell.value === 0 ? rand() * 5 : cell.value * f);
      }
      trials.push(o);
    }
    return (sheet._trials = trials);
  }

  const valueOf = (sheet, k, opts) => {
    const c = sheet.cells.get(k);
    return makeGetter(sheet, opts)(c.r, c.c);
  };

  // Which (non-fixed) inputs move this cell's result?
  function sensitivity(sheet, k, testAst) {
    const opts = testAst === undefined ? { mode: 'ref' } : { mode: 'grade', testKey: k, testAst };
    const base = valueOf(sheet, k, opts);
    const out = new Set();
    if (isErr(base)) return out;
    for (const ik of sheet.inputs) {
      const cell = sheet.cells.get(ik);
      if (cell.fixed) continue;
      const bump = new Map([[ik, cell.value * 1.37 + 0.731]]);
      const v = valueOf(sheet, k, { ...opts, overrides: bump });
      if (!close(v, base)) out.add(ik);
    }
    return out;
  }

  function walkLits(ast, fn, inPct) {
    if (ast.t === 'num') fn(ast.v, !!inPct);
    if (ast.t === 'pct') return walkLits(ast.a, fn, true);
    if (ast.a) walkLits(ast.a, fn);
    if (ast.b) walkLits(ast.b, fn);
    if (ast.args) ast.args.forEach((x) => walkLits(x, fn));
  }
  const TRIVIAL = new Set([0, 1, 2, 4, 12, 100, 365, 360, 1000]);

  function fmtNum(v) {
    if (typeof v !== 'number') return isErr(v) ? v.err : String(v);
    const a = Math.abs(v);
    if (a !== 0 && a < 1) return v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  const ERROR_HELP = {
    '#DIV/0!': 'Division by zero. Something you divide by is empty or zero. Check that you are pointing at the right row and period.',
    '#VALUE!': 'Wrong kind of value. Either a text cell is used in math, or a range like B4:F4 is used outside a function such as SUM.',
    '#REF!': 'The formula points at a cell that does not exist (off the edge of the sheet).',
    '#NUM!': 'The math produced an impossible number, such as a root of a negative or a huge overflow.',
    '#N/A': 'A function is missing a required argument.',
  };

  // Grade one target cell. entry = readEntry(...) result or undefined.
  function gradeCell(sheet, k, entry) {
    const cell = sheet.cells.get(k);
    const r0 = valueOf(sheet, k, { mode: 'ref' });
    const res = { key: k, ok: false, expected: r0, issues: [] };
    if (!entry) return Object.assign(res, { status: 'empty', title: 'Empty' });

    if (entry.kind !== 'formula') {
      res.got = entry.value;
      if (entry.kind === 'text') return Object.assign(res, { status: 'text', title: 'Text in a number cell', issues: ['This cell needs a formula. Start with = and reference the cells that drive it.'] });
      const right = close(entry.value, r0);
      return Object.assign(res, {
        status: 'hardcode',
        title: right ? 'Right number, but hardcoded' : 'Hardcoded number',
        issues: [right
          ? 'Typed numbers break the model: change an assumption and this cell will not move. Replace it with a formula that links to the drivers.'
          : 'This cell needs a formula. Start with = and reference the cells that drive it.'],
      });
    }

    const ast = entry.ast;
    const opts = { mode: 'grade', testKey: k, testAst: ast };
    const u0 = valueOf(sheet, k, opts);
    res.got = u0;

    // Literal constants that duplicate an input cell value (prefer an input in the same column).
    const literalIssues = [];
    const seenLit = new Set();
    walkLits(ast, (lit, isPct) => {
      if (TRIVIAL.has(lit) || seenLit.has(lit)) return;
      const val = isPct ? lit / 100 : lit;
      const matches = sheet.inputs.map((ik) => sheet.cells.get(ik)).filter((ic) => close(ic.value, val));
      if (!matches.length) return;
      seenLit.add(lit);
      const ic = matches.find((x) => x.c === cell.c) || matches[0];
      literalIssues.push(`You typed ${fmtNum(lit)}${isPct ? '%' : ''}. That's ${ic.name}, cell ${ic.addr}. Link to the cell so the model updates when the assumption changes.`);
    });

    const selfRef = refsOf(ast).some((p) => p.r === cell.r && p.c === cell.c);
    if (isErr(u0) && !isErr(r0)) {
      res.status = 'error';
      if (u0.err === '#CIRC!') {
        res.title = 'Circular reference';
        res.issues.push(selfRef ? 'The formula refers to its own cell.' : 'The formula depends on a cell that depends back on this one. Follow the chain and break the loop.');
      } else if (u0.err === '#NAME?') {
        const names = namesOf(ast);
        res.title = 'Unknown name';
        res.issues.push(names.length ? `Not a cell or function I recognise: ${names.join(', ')}.` : 'Something in the formula is not a cell reference or a known function.');
      } else {
        res.title = `${u0.err} error`;
        res.issues.push(ERROR_HELP[u0.err] || 'The formula returns an error.');
      }
      res.issues.push(...literalIssues);
      return res;
    }

    const trials = trialsFor(sheet);
    const baseOk = close(u0, r0);
    let trialsOk = baseOk;
    if (baseOk) {
      for (const o of trials) {
        if (!close(valueOf(sheet, k, { ...opts, overrides: o }), valueOf(sheet, k, { mode: 'ref', overrides: o }))) { trialsOk = false; break; }
      }
    }
    if (baseOk && trialsOk) return Object.assign(res, { ok: true, status: 'ok', title: 'Correct' });

    // Right apart from the rounding the row asks for?
    if (/\bROUND\(/.test(cell.sol) && typeof u0 === 'number') {
      const test = { t: 'fn', name: 'ROUND', args: [ast, { t: 'num', v: 0 }] };
      if ([undefined, ...trials].every((o) => close(valueOf(sheet, k, { ...opts, testAst: test, overrides: o }), valueOf(sheet, k, { mode: 'ref', overrides: o })))) {
        return Object.assign(res, { status: 'wrong', title: 'Needs rounding', issues: ['The maths is right, but this row counts whole things. Wrap your formula in ROUND(…, 0).'] });
      }
    }

    res.status = baseOk ? 'fragile' : 'wrong';
    res.title = baseOk ? 'Right number, wrong wiring' : 'Wrong result';
    if (baseOk) res.issues.push('It matches today, but it stops matching when the inputs change. Part of the formula is not linked to the right driver.');

    if (!baseOk && typeof u0 === 'number' && typeof r0 === 'number') {
      if (close(u0, -r0) && r0 !== 0) res.issues.push('The sign is flipped. Check whether this item should be added or subtracted.');
      else if (close(u0, r0 * 100) || close(u0, r0 / 100)) res.issues.push('Off by a factor of 100. Percentages are stored as decimals (8% is 0.08), so there is no need to multiply or divide by 100.');
      else {
        // One term in an add/subtract chain with the wrong sign?
        const terms = [];
        (function flat(n, sign) {
          if (n.t === 'bin' && (n.op === '+' || n.op === '-')) { flat(n.a, sign); flat(n.b, n.op === '-' ? -sign : sign); }
          else if (n.t === 'neg') flat(n.a, -sign);
          else terms.push({ n, sign });
        })(ast, 1);
        if (terms.length > 1) {
          const get = makeGetter(sheet, opts);
          for (const t of terms) {
            const tv = evaluate(t.n, get);
            if (typeof tv !== 'number' || tv === 0) continue;
            const nm = t.n.t === 'ref' && sheet.cells.get(key(t.n.r, t.n.c)) ? sheet.cells.get(key(t.n.r, t.n.c)).name : 'one term';
            if (close(u0 - 2 * t.sign * tv, r0)) {
              res.issues.push(`Check the sign on ${nm}: it should be ${t.sign > 0 ? 'subtracted' : 'added'}, not ${t.sign > 0 ? 'added' : 'subtracted'}.`);
              break;
            }
            if (close(u0 - t.sign * tv, r0)) {
              res.issues.push(`${nm[0].toUpperCase() + nm.slice(1)} doesn't belong in this formula. Without it the result is right.`);
              break;
            }
          }
        }
      }
    }

    // Driver analysis
    const want = sensitivity(sheet, k);
    const have = sensitivity(sheet, k, ast);
    const missing = [...want].filter((x) => !have.has(x)).map((x) => sheet.cells.get(x));
    const extra = [...have].filter((x) => !want.has(x)).map((x) => sheet.cells.get(x));
    const paired = new Set();
    // Direct references: same row as an answer-key reference, different column -> period mismatch.
    const solRefs = refsOf(cell.solAst), userRefs = refsOf(ast);
    const has = (arr, p) => arr.some((q) => q.r === p.r && q.c === p.c);
    const nameAt = (p) => { const c = sheet.cells.get(key(p.r, p.c)); return c ? c.name : addr(p.r, p.c); };
    const periodAt = (p) => { const c = sheet.cells.get(key(p.r, p.c)); return (c && c.period) || addr(p.r, p.c); };
    const said = new Set();
    for (const u of userRefs) {
      if (has(solRefs, u)) continue;
      const s = solRefs.find((q) => q.r === u.r && !has(userRefs, q));
      if (!s || said.has(u.r)) continue;
      said.add(u.r);
      const sCell = sheet.cells.get(key(s.r, s.c));
      const anchored = '$' + idxToCol(s.c) + '$' + (s.r + 1);
      if (!sheet.cells.get(key(u.r, u.c))) {
        res.issues.push(`${addr(u.r, u.c)} is blank. You probably meant ${addr(s.r, s.c)}${sCell ? ` (${sCell.name})` : ''}. If you filled or pasted this formula, anchor it as ${anchored} (press F4) so it stays put.`);
      } else if (sCell && sCell.period && sCell.name !== sCell.period && sCell.name.endsWith(`(${sCell.period})`)) {
        res.issues.push(`Period mismatch: you're using ${nameAt(u)} where this needs ${periodAt(s)}.`);
      } else {
        res.issues.push(`Wrong cell: you're using ${nameAt(u)} (${addr(u.r, u.c)}) where this needs ${nameAt(s)} (${addr(s.r, s.c)}).`);
      }
    }
    if (said.size) { missing.length = 0; extra.length = 0; }
    for (const m of missing) {
      const e = extra.find((x) => x.r === m.r && !paired.has(x));
      if (e) {
        paired.add(e); paired.add(m);
        res.issues.push(`Period mismatch: you're using ${e.name} where this needs ${m.period || m.name}.`);
      }
    }
    const miss = missing.filter((x) => !paired.has(x));
    const ext = extra.filter((x) => !paired.has(x));
    const list = (arr) => {
      const names = [...new Set(arr.map((x) => x.name))];
      return names.length > 4 ? names.slice(0, 4).join(', ') + ` and ${names.length - 4} more` : names.join(', ');
    };
    if (miss.length) res.issues.push(`Missing a driver: the result should move with ${list(miss)}.`);
    if (ext.length) res.issues.push(`Extra driver: the result shouldn't depend on ${list(ext)}.`);
    res.issues.push(...literalIssues);
    if (!miss.length && !ext.length && !literalIssues.length && !paired.size && !said.size && res.issues.length === (baseOk ? 1 : 0)) {
      res.issues.push('You are using the right inputs, but combining them the wrong way. Check the operators and parentheses.');
    }
    return res;
  }

  Object.assign(MC, { buildLevel, makeGetter, evaluateAll, readEntry, gradeCell, close, fmtNum });
})(typeof globalThis !== 'undefined' ? globalThis : window);

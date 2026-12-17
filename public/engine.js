/* MODELCRAFT formula engine: tokenizer, parser, evaluator, reference utilities.
   Attaches to globalThis.MC so it works in the browser and in Node tests. */
(function (G) {
  const MC = (G.MC = G.MC || {});

  class FormulaError extends Error {}

  const err = (code) => ({ err: code });
  const isErr = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && 'err' in v;

  function colToIdx(s) {
    let n = 0;
    for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function idxToCol(i) {
    let s = '';
    i++;
    while (i > 0) {
      const m = (i - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      i = Math.floor((i - 1) / 26);
    }
    return s;
  }
  const addr = (r, c) => idxToCol(c) + (r + 1);
  const key = (r, c) => r + ',' + c;

  // ---------- tokenizer ----------
  const REF_RE = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/;
  function tokenize(src) {
    const toks = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      const rest = src.slice(i);
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(rest);
        if (!m) throw new FormulaError(`Can't read the number starting at "${rest.slice(0, 6)}"`);
        toks.push({ t: 'num', v: parseFloat(m[0]) });
        i += m[0].length;
        continue;
      }
      if (ch === '"') {
        const j = src.indexOf('"', i + 1);
        if (j < 0) throw new FormulaError('Text is missing its closing quote');
        toks.push({ t: 'str', v: src.slice(i + 1, j) });
        i = j + 1;
        continue;
      }
      if (rest.toUpperCase().startsWith('#REF!')) { toks.push({ t: 'referr' }); i += 5; continue; }
      const rm = REF_RE.exec(rest);
      if (rm) {
        toks.push({ t: 'ref', c: colToIdx(rm[2]), r: +rm[4] - 1, text: rm[0] });
        i += rm[0].length;
        continue;
      }
      const im = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
      if (im) { toks.push({ t: 'id', v: im[0].toUpperCase() }); i += im[0].length; continue; }
      const two = src.substr(i, 2);
      if (two === '<=' || two === '>=' || two === '<>') { toks.push({ t: 'op', v: two }); i += 2; continue; }
      if ('+-*/^&=<>(),:%'.includes(ch)) { toks.push({ t: 'op', v: ch }); i++; continue; }
      throw new FormulaError(`"${ch}" isn't allowed in a formula`);
    }
    return toks;
  }

  // ---------- parser (Excel precedence) ----------
  function parse(src) {
    if (src.startsWith('=')) src = src.slice(1);
    if (!src.trim()) throw new FormulaError('The formula is empty after "="');
    const toks = tokenize(src);
    let p = 0;
    const isOp = (v) => toks[p] && toks[p].t === 'op' && toks[p].v === v;
    const desc = (tk) => (tk.t === 'op' || tk.t === 'id' ? tk.v : tk.t === 'ref' ? tk.text : tk.t === 'num' ? String(tk.v) : tk.t);
    function expect(v) {
      if (v === ')' && !toks[p] && p && !(toks[p - 1].t === 'op' && toks[p - 1].v !== ')' && toks[p - 1].v !== '%')) return;
      if (!isOp(v)) throw new FormulaError(toks[p] ? `Expected "${v}" but found "${desc(toks[p])}"` : `Missing "${v}" at the end`);
      p++;
    }
    const CMP = ['=', '<>', '<', '>', '<=', '>='];
    function cmp() {
      let a = concat();
      while (toks[p] && toks[p].t === 'op' && CMP.includes(toks[p].v)) { const op = toks[p++].v; a = { t: 'bin', op, a, b: concat() }; }
      return a;
    }
    function concat() { let a = add(); while (isOp('&')) { p++; a = { t: 'bin', op: '&', a, b: add() }; } return a; }
    function add() { let a = mul(); while (isOp('+') || isOp('-')) { const op = toks[p++].v; a = { t: 'bin', op, a, b: mul() }; } return a; }
    function mul() { let a = pow(); while (isOp('*') || isOp('/')) { const op = toks[p++].v; a = { t: 'bin', op, a, b: pow() }; } return a; }
    function pow() { let a = unary(); while (isOp('^')) { p++; a = { t: 'bin', op: '^', a, b: unary() }; } return a; }
    function unary() {
      if (isOp('-')) { p++; return { t: 'neg', a: unary() }; }
      if (isOp('+')) { p++; return unary(); }
      return postfix();
    }
    function postfix() { let a = primary(); while (isOp('%')) { p++; a = { t: 'pct', a }; } return a; }
    function primary() {
      const tk = toks[p];
      if (!tk) throw new FormulaError('The formula ends too early. Is something missing after the last operator?');
      if (tk.t === 'num') { p++; return { t: 'num', v: tk.v }; }
      if (tk.t === 'str') { p++; return { t: 'str', v: tk.v }; }
      if (tk.t === 'referr') { p++; return { t: 'referr' }; }
      if (tk.t === 'ref') {
        p++;
        if (isOp(':')) {
          p++;
          const t2 = toks[p];
          if (!t2 || t2.t !== 'ref') throw new FormulaError('A range needs a cell on both sides of ":", like B4:F4');
          p++;
          return { t: 'range', r1: Math.min(tk.r, t2.r), c1: Math.min(tk.c, t2.c), r2: Math.max(tk.r, t2.r), c2: Math.max(tk.c, t2.c) };
        }
        return { t: 'ref', r: tk.r, c: tk.c };
      }
      if (tk.t === 'id') {
        p++;
        if (isOp('(')) {
          p++;
          const args = [];
          if (!isOp(')')) {
            args.push(cmp());
            while (isOp(',')) { p++; args.push(cmp()); }
          }
          expect(')');
          return { t: 'fn', name: tk.v, args };
        }
        if (tk.v === 'TRUE') return { t: 'bool', v: true };
        if (tk.v === 'FALSE') return { t: 'bool', v: false };
        return { t: 'name', v: tk.v };
      }
      if (isOp('(')) { p++; const e = cmp(); expect(')'); return e; }
      throw new FormulaError(`Unexpected "${desc(tk)}"`);
    }
    const ast = cmp();
    if (p < toks.length) throw new FormulaError(`Unexpected "${desc(toks[p])}". Check for a missing operator or parenthesis.`);
    return ast;
  }

  // ---------- evaluator ----------
  function toNum(v) {
    if (isErr(v)) return v;
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return v;
    const n = Number(v);
    return isNaN(n) ? err('#VALUE!') : n;
  }
  const fin = (x) => (Number.isFinite(x) ? x : err('#NUM!'));

  function rangeVals(node, get) {
    const out = [];
    for (let r = node.r1; r <= node.r2; r++) for (let c = node.c1; c <= node.c2; c++) out.push(get(r, c));
    return out;
  }
  // Collect numbers for aggregate functions. Range cells: only numbers count. Direct args: coerced.
  function nums(args, get) {
    const out = [];
    for (const a of args) {
      if (a.t !== 'range' && spans(a)) { // array maths, such as SUM(B3:E3*B4:E4)
        for (const v of grid(a, get).v) { if (isErr(v)) return v; if (typeof v === 'number') out.push(v); }
        continue;
      }
      if (a.t === 'range') {
        for (const v of rangeVals(a, get)) {
          if (isErr(v)) return v;
          if (typeof v === 'number') out.push(v);
        }
      } else {
        const v = evaluate(a, get);
        if (isErr(v)) return v;
        if (v === null) continue;
        const n = toNum(v);
        if (isErr(n)) return n;
        out.push(n);
      }
    }
    return out;
  }
  // ---------- arrays ----------
  const ONE = new Set(['ABS', 'SQRT', 'LN', 'EXP', 'INT', 'SIGN', 'IF', 'ROUND']);
  const spans = (a) => a.t === 'range' || (['neg', 'pct', 'bin'].includes(a.t) ? spans(a.a) || (!!a.b && spans(a.b)) : a.t === 'fn' && ONE.has(a.name) && a.args.some(spans));
  // Any expression as { h, w, v }: a range gives its cells, operators work cell by cell.
  function grid(a, get) {
    if (a.t === 'range') return { h: a.r2 - a.r1 + 1, w: a.c2 - a.c1 + 1, v: rangeVals(a, get) };
    if (!spans(a)) return { h: 1, w: 1, v: [evaluate(a, get)] };
    const parts = (a.t === 'fn' ? a.args : a.t === 'bin' ? [a.a, a.b] : [a.a]).map((x) => grid(x, get));
    const h = Math.max(...parts.map((p) => p.h)), w = Math.max(...parts.map((p) => p.w));
    const v = [];
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
      const one = parts.map((p) => {
        if ((p.h !== 1 && i >= p.h) || (p.w !== 1 && j >= p.w)) return { t: 'lit', v: err('#N/A') };
        return { t: 'lit', v: p.v[(p.h === 1 ? 0 : i) * p.w + (p.w === 1 ? 0 : j)] };
      });
      v.push(evaluate(a.t === 'fn' ? { t: 'fn', name: a.name, args: one } : { t: a.t, op: a.op, a: one[0], b: one[1] }, get));
    }
    return { h, w, v };
  }
  // ">50", "<>0", "Cash" or 5, the way SUMIF and friends read a condition.
  function matcher(c) {
    if (isErr(c)) return () => false;
    const m = typeof c === 'string' ? /^(<=|>=|<>|=|<|>)?(.*)$/.exec(c) : [0, '=', c];
    const op = m[1] || '=', raw = m[2], n = raw === '' || raw === null ? NaN : Number(raw);
    if (!isNaN(n)) return (v) => (typeof v === 'number' ? { '=': v === n, '<>': v !== n, '<': v < n, '>': v > n, '<=': v <= n, '>=': v >= n }[op] : op === '<>');
    const re = new RegExp('^' + String(raw ?? '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
    return (v) => re.test(v === null ? '' : String(v)) === (op !== '<>');
  }
  const same = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toUpperCase() === b.toUpperCase() : a === b);
  // Position (from 0) of x: exact, or the last value that is still <= x (mode 1), or >= x (mode -1).
  function find(x, list, mode) {
    const i = list.findIndex((v) => same(v, x));
    if (!mode || i >= 0) return i;
    let best = -1;
    list.forEach((v, j) => { if (typeof v === typeof x && (mode > 0 ? v <= x : v >= x) && (best < 0 || (mode > 0 ? v > list[best] : v < list[best]))) best = j; });
    return best;
  }
  function arg(a, get) {
    if (!a) return err('#N/A');
    if (a.t === 'range') return err('#VALUE!');
    return evaluate(a, get);
  }
  function numArg(a, get, dflt) {
    if (!a) return dflt === undefined ? err('#N/A') : dflt;
    return toNum(arg(a, get));
  }
  function truthy(v) {
    if (typeof v === 'string') return err('#VALUE!');
    return !!toNum(v);
  }
  function npv(rate, vals) {
    let s = 0;
    vals.forEach((v, i) => { s += v / Math.pow(1 + rate, i + 1); });
    return s;
  }
  function irr(vals, guess) {
    if (!vals.some((v) => v > 0) || !vals.some((v) => v < 0)) return err('#NUM!');
    const f = (r) => vals.reduce((s, v, i) => s + v / Math.pow(1 + r, i), 0);
    let r = guess;
    for (let k = 0; k < 60; k++) {
      const y = f(r);
      const d = (f(r + 1e-7) - y) / 1e-7;
      if (!d) break;
      const nr = r - y / d;
      if (!Number.isFinite(nr) || nr <= -1) break;
      if (Math.abs(nr - r) < 1e-12) return nr;
      r = nr;
    }
    let lo = -0.9999, hi = 10, flo = f(lo);
    if (flo * f(hi) > 0) return err('#NUM!');
    for (let k = 0; k < 300; k++) {
      const mid = (lo + hi) / 2, fm = f(mid);
      if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; }
    }
    return (lo + hi) / 2;
  }
  function round(x, n, mode) {
    const f = Math.pow(10, n);
    const ax = Math.abs(x) * f;
    const r = mode === 'up' ? Math.ceil(ax - 1e-9) : mode === 'down' ? Math.floor(ax + 1e-9) : Math.round(ax + 1e-9);
    return (Math.sign(x) * r) / f;
  }

  const AGG = {
    SUM: (v) => v.reduce((a, b) => a + b, 0),
    PRODUCT: (v) => v.reduce((a, b) => a * b, 1),
    AVERAGE: (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : err('#DIV/0!')),
    MIN: (v) => (v.length ? Math.min(...v) : 0),
    MAX: (v) => (v.length ? Math.max(...v) : 0),
    COUNT: (v) => v.length,
    SUMSQ: (v) => v.reduce((a, b) => a + b * b, 0),
    GEOMEAN: (v) => (v.length && v.every((x) => x > 0) ? Math.exp(v.reduce((a, b) => a + Math.log(b), 0) / v.length) : err('#NUM!')),
    VAR: (v) => { if (v.length < 2) return err('#DIV/0!'); const m = v.reduce((a, b) => a + b, 0) / v.length; return v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1); },
    'VAR.P': (v) => { if (!v.length) return err('#DIV/0!'); const m = v.reduce((a, b) => a + b, 0) / v.length; return v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length; },
    STDEV: (v) => { const x = AGG.VAR(v); return isErr(x) ? x : Math.sqrt(x); },
    'STDEV.P': (v) => { const x = AGG['VAR.P'](v); return isErr(x) ? x : Math.sqrt(x); },
    MEDIAN: (v) => {
      if (!v.length) return err('#NUM!');
      const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    },
  };
  Object.assign(AGG, { 'VAR.S': AGG.VAR, 'STDEV.S': AGG.STDEV, STDEVP: AGG['STDEV.P'], VARP: AGG['VAR.P'] });
  const MATH1 = { ABS: Math.abs, SQRT: Math.sqrt, LN: Math.log, EXP: Math.exp, INT: Math.floor, SIGN: Math.sign, LOG10: Math.log10 };
  // Excel's loan equation: pv(1+r)^n + pmt(1+r*type)((1+r)^n - 1)/r + fv = 0
  const tvm = {
    PV: (r, n, pmt, fv, ty) => (r === 0 ? -(fv + pmt * n) : -(fv + (pmt * (1 + r * ty) * ((1 + r) ** n - 1)) / r) / (1 + r) ** n),
    FV: (r, n, pmt, pv, ty) => (r === 0 ? -(pv + pmt * n) : -(pv * (1 + r) ** n + (pmt * (1 + r * ty) * ((1 + r) ** n - 1)) / r)),
    PMT: (r, n, pv, fv, ty) => (r === 0 ? -(pv + fv) / n : -(r * (pv * (1 + r) ** n + fv)) / ((1 + r * ty) * ((1 + r) ** n - 1))),
    NPER: (r, pmt, pv, fv, ty) => (r === 0 ? -(pv + fv) / pmt : Math.log((pmt * (1 + r * ty) - fv * r) / (pv * r + pmt * (1 + r * ty))) / Math.log(1 + r)),
    RATE: (n, pmt, pv, fv, ty, guess = 0.1) => {
      const f = (r) => (Math.abs(r) < 1e-12 ? pv + pmt * n + fv : pv * (1 + r) ** n + (pmt * (1 + r * ty) * ((1 + r) ** n - 1)) / r + fv);
      let r = guess;
      for (let i = 0; i < 100; i++) { const y = f(r), d = (f(r + 1e-7) - y) / 1e-7, nr = r - y / d; if (!Number.isFinite(nr)) return NaN; if (Math.abs(nr - r) < 1e-12) return nr; r = nr; }
      return NaN;
    },
  };
  function quantile(v, p) {
    if (!v.length || p < 0 || p > 1) return err('#NUM!');
    const s = [...v].sort((a, b) => a - b), x = p * (s.length - 1), i = Math.floor(x);
    return i + 1 < s.length ? s[i] + (x - i) * (s[i + 1] - s[i]) : s[i];
  }
  const FUNCTIONS = [...Object.keys(AGG), ...Object.keys(MATH1), ...Object.keys(tvm),
    'SUMIF', 'SUMIFS', 'COUNTIF', 'COUNTIFS', 'AVERAGEIF', 'AVERAGEIFS', 'MAXIFS', 'MINIFS', 'COUNTA', 'COUNTBLANK', 'SUBTOTAL',
    'LARGE', 'SMALL', 'QUARTILE', 'QUARTILE.INC', 'PERCENTILE', 'PERCENTILE.INC', 'RANK', 'RANK.EQ',
    'INDEX', 'MATCH', 'XLOOKUP', 'VLOOKUP', 'HLOOKUP', 'CHOOSE', 'SWITCH', 'IFS', 'IFNA', 'ISERROR', 'ISNUMBER', 'ISBLANK', 'XOR',
    'TRUNC', 'CEILING', 'FLOOR', 'MROUND', 'PI', 'IPMT', 'PPMT', 'RRI', 'EFFECT', 'NOMINAL', 'SLN', 'ROWS', 'COLUMNS', 'TRUE', 'FALSE', 'NA', 'N',
    'IF', 'IFERROR', 'AND', 'OR', 'NOT', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'POWER', 'MOD', 'LOG', 'NPV', 'IRR', 'SUMPRODUCT'];

  function callFn(name, args, get) {
    if (AGG[name]) {
      const v = nums(args, get);
      return isErr(v) ? v : AGG[name](v);
    }
    if (MATH1[name]) {
      if (args.length !== 1) return err('#N/A');
      const x = numArg(args[0], get);
      return isErr(x) ? x : fin(MATH1[name](x));
    }
    switch (name) {
      case 'IF': {
        const c = arg(args[0], get);
        if (isErr(c)) return c;
        const t = truthy(c);
        if (isErr(t)) return t;
        if (t) return args[1] ? evaluate(args[1], get) : true;
        return args[2] ? evaluate(args[2], get) : false;
      }
      case 'IFERROR': {
        const v = arg(args[0], get);
        return isErr(v) ? arg(args[1], get) : v;
      }
      case 'AND': case 'OR': {
        const vals = [];
        for (const a of args) {
          const vs = a.t === 'range' ? rangeVals(a, get).filter((x) => x !== null) : [evaluate(a, get)];
          for (const v of vs) { if (isErr(v)) return v; const t = truthy(v); if (isErr(t)) return t; vals.push(t); }
        }
        return name === 'AND' ? vals.every(Boolean) : vals.some(Boolean);
      }
      case 'NOT': { const t = truthy(arg(args[0], get)); return isErr(t) ? t : !t; }
      case 'ROUND': case 'ROUNDUP': case 'ROUNDDOWN': {
        const x = numArg(args[0], get), n = numArg(args[1], get, 0);
        if (isErr(x)) return x; if (isErr(n)) return n;
        return round(x, Math.trunc(n), name === 'ROUNDUP' ? 'up' : name === 'ROUNDDOWN' ? 'down' : 'half');
      }
      case 'POWER': {
        const a = numArg(args[0], get), b = numArg(args[1], get);
        if (isErr(a)) return a; if (isErr(b)) return b;
        return fin(Math.pow(a, b));
      }
      case 'MOD': {
        const a = numArg(args[0], get), b = numArg(args[1], get);
        if (isErr(a)) return a; if (isErr(b)) return b;
        if (b === 0) return err('#DIV/0!');
        return a - b * Math.floor(a / b);
      }
      case 'LOG': {
        const a = numArg(args[0], get), b = numArg(args[1], get, 10);
        if (isErr(a)) return a; if (isErr(b)) return b;
        return fin(Math.log(a) / Math.log(b));
      }
      case 'NPV': {
        const rate = numArg(args[0], get);
        if (isErr(rate)) return rate;
        const v = nums(args.slice(1), get);
        return isErr(v) ? v : fin(npv(rate, v));
      }
      case 'IRR': {
        const v = nums(args.slice(0, 1), get);
        if (isErr(v)) return v;
        const g = numArg(args[1], get, 0.1);
        return isErr(g) ? g : irr(v, g);
      }
      case 'PMT': case 'PV': case 'FV': case 'NPER': case 'RATE': {
        const x = [numArg(args[0], get), numArg(args[1], get), numArg(args[2], get), numArg(args[3], get, 0), numArg(args[4], get, 0)];
        if (name === 'RATE') x.push(numArg(args[5], get, 0.1));
        return x.find(isErr) || fin(tvm[name](...x));
      }
      case 'IPMT': case 'PPMT': {
        const [r, k, n, pv, fv, ty] = [0, 1, 2, 3, 4, 5].map((i) => numArg(args[i], get, i > 3 ? 0 : undefined));
        const bad = [r, k, n, pv, fv, ty].find(isErr);
        if (bad) return bad;
        if (k < 1 || k > n) return err('#NUM!');
        const pmt = tvm.PMT(r, n, pv, fv, ty);
        let ip = ty && k === 1 ? 0 : tvm.FV(r, k - 1, pmt, pv, ty) * r;
        if (ty && k > 1) ip /= 1 + r;
        return fin(name === 'IPMT' ? ip : pmt - ip);
      }
      case 'RRI': case 'EFFECT': case 'NOMINAL': case 'SLN': {
        const x = args.map((a) => numArg(a, get)), bad = x.find(isErr), [a, b, c] = x;
        if (bad) return bad;
        if (args.length !== (name === 'RRI' || name === 'SLN' ? 3 : 2)) return err('#N/A');
        return fin(name === 'RRI' ? (c / b) ** (1 / a) - 1 : name === 'SLN' ? (a - b) / c : name === 'EFFECT' ? (1 + a / b) ** b - 1 : b * ((1 + a) ** (1 / b) - 1));
      }
      case 'SUMIF': case 'COUNTIF': case 'AVERAGEIF': case 'SUMIFS': case 'COUNTIFS': case 'AVERAGEIFS': case 'MAXIFS': case 'MINIFS': {
        const many = name.endsWith('IFS'), count = name.startsWith('COUNT');
        const tests = many ? args.slice(count ? 0 : 1) : args.slice(0, 2);
        const from = count ? tests[0] : many ? args[0] : args[2] || args[0];
        if (!from || tests.length < 2 || tests.length % 2) return err('#N/A');
        const vals = grid(from, get).v, keep = vals.map(() => true);
        for (let i = 0; i < tests.length; i += 2) {
          const over = grid(tests[i], get).v, hit = matcher(arg(tests[i + 1], get));
          if (over.length !== vals.length) return err('#VALUE!');
          over.forEach((v, j) => { if (!hit(v)) keep[j] = false; });
        }
        const got = vals.filter((v, j) => keep[j]);
        if (count) return got.length;
        const e = got.find(isErr);
        if (e) return e;
        return AGG[name.replace(/IFS?$/, '')](got.filter((v) => typeof v === 'number'));
      }
      case 'COUNTA': case 'COUNTBLANK': {
        const v = args.flatMap((a) => grid(a, get).v), n = v.filter((x) => x !== null && x !== '').length;
        return name === 'COUNTA' ? n : v.length - n;
      }
      case 'SUBTOTAL': {
        const n = numArg(args[0], get), f = { 1: 'AVERAGE', 2: 'COUNT', 4: 'MAX', 5: 'MIN', 6: 'PRODUCT', 7: 'STDEV', 9: 'SUM', 10: 'VAR' }[n % 100];
        return f ? callFn(f, args.slice(1), get) : err('#VALUE!');
      }
      case 'LARGE': case 'SMALL': case 'QUARTILE': case 'QUARTILE.INC': case 'PERCENTILE': case 'PERCENTILE.INC': {
        const v = nums(args.slice(0, 1), get), k = numArg(args[1], get);
        if (isErr(v)) return v; if (isErr(k)) return k;
        if (name[0] === 'Q') return quantile(v, Math.trunc(k) / 4);
        if (name[0] === 'P') return quantile(v, k);
        if (k < 1 || k > v.length) return err('#NUM!');
        return v.sort((a, b) => (name === 'LARGE' ? b - a : a - b))[Math.ceil(k) - 1];
      }
      case 'RANK': case 'RANK.EQ': {
        const x = numArg(args[0], get), v = nums(args.slice(1, 2), get), up = numArg(args[2], get, 0);
        if (isErr(x)) return x; if (isErr(v)) return v;
        return v.includes(x) ? 1 + v.filter((y) => (up ? y < x : y > x)).length : err('#N/A');
      }
      case 'INDEX': {
        if (!args[0]) return err('#N/A');
        const g = grid(args[0], get);
        let i = numArg(args[1], get, 1), j = numArg(args[2], get, 0);
        if (isErr(i)) return i; if (isErr(j)) return j;
        if (!args[2] && g.h === 1) { j = i; i = 1; }
        i = i || 1; j = j || 1;
        return i < 1 || j < 1 || i > g.h || j > g.w ? err('#REF!') : g.v[(Math.trunc(i) - 1) * g.w + Math.trunc(j) - 1];
      }
      case 'MATCH': {
        const x = arg(args[0], get), mode = numArg(args[2], get, 1);
        if (isErr(x)) return x; if (!args[1]) return err('#N/A');
        const i = find(x, grid(args[1], get).v, mode);
        return i < 0 ? err('#N/A') : i + 1;
      }
      case 'XLOOKUP': {
        const x = arg(args[0], get), mode = numArg(args[4], get, 0);
        if (isErr(x)) return x; if (!args[2]) return err('#N/A');
        const i = find(x, grid(args[1], get).v, -mode), from = grid(args[2], get).v;
        return i < 0 ? (args[3] ? arg(args[3], get) : err('#N/A')) : i < from.length ? from[i] : err('#VALUE!');
      }
      case 'VLOOKUP': case 'HLOOKUP': {
        const x = arg(args[0], get), n = numArg(args[2], get), near = args[3] ? truthy(arg(args[3], get)) : true;
        if (isErr(x)) return x; if (isErr(n)) return n; if (isErr(near)) return near;
        const g = grid(args[1], get), V = name[0] === 'V';
        if (n < 1) return err('#VALUE!');
        if (n > (V ? g.w : g.h)) return err('#REF!');
        const i = find(x, Array.from({ length: V ? g.h : g.w }, (_, k) => g.v[V ? k * g.w : k]), near ? 1 : 0);
        return i < 0 ? err('#N/A') : g.v[V ? i * g.w + Math.trunc(n) - 1 : (Math.trunc(n) - 1) * g.w + i];
      }
      case 'CHOOSE': { const n = numArg(args[0], get); return isErr(n) ? n : n >= 1 && args[Math.trunc(n)] ? arg(args[Math.trunc(n)], get) : err('#VALUE!'); }
      case 'SWITCH': {
        const x = arg(args[0], get);
        if (isErr(x)) return x;
        let i = 1;
        for (; i + 1 < args.length; i += 2) { const y = arg(args[i], get); if (isErr(y)) return y; if (same(x, y)) return arg(args[i + 1], get); }
        return args[i] ? arg(args[i], get) : err('#N/A');
      }
      case 'IFS': {
        for (let i = 0; i + 1 < args.length; i += 2) { const c = arg(args[i], get); if (isErr(c)) return c; const t = truthy(c); if (isErr(t)) return t; if (t) return arg(args[i + 1], get); }
        return err('#N/A');
      }
      case 'IFNA': { const v = arg(args[0], get); return isErr(v) && v.err === '#N/A' ? arg(args[1], get) : v; }
      case 'ISERROR': return isErr(arg(args[0], get));
      case 'ISNUMBER': return typeof arg(args[0], get) === 'number';
      case 'ISBLANK': return arg(args[0], get) === null;
      case 'XOR': { let n = 0; for (const a of args) for (const v of grid(a, get).v) { if (isErr(v)) return v; if (v !== null && truthy(v) === true) n++; } return n % 2 === 1; }
      case 'TRUNC': { const x = numArg(args[0], get), n = numArg(args[1], get, 0); return isErr(x) ? x : isErr(n) ? n : round(x, Math.trunc(n), 'down'); }
      case 'CEILING': case 'FLOOR': case 'MROUND': {
        const x = numArg(args[0], get), s = numArg(args[1], get, 1);
        if (isErr(x)) return x; if (isErr(s)) return s;
        if (s === 0) return name === 'FLOOR' ? err('#DIV/0!') : 0;
        if ((x > 0 && s < 0) || (name === 'MROUND' && x < 0 && s > 0)) return err('#NUM!');
        const q = x / s;
        return +((name === 'CEILING' ? Math.ceil(q - 1e-10) : name === 'FLOOR' ? Math.floor(q + 1e-10) : Math.round(q + 1e-10)) * s).toPrecision(15);
      }
      case 'PI': return Math.PI;
      case 'TRUE': return true;
      case 'FALSE': return false;
      case 'NA': return err('#N/A');
      case 'N': { const v = arg(args[0], get); return isErr(v) ? v : typeof v === 'string' ? 0 : toNum(v); }
      case 'ROWS': return args[0] ? grid(args[0], get).h : err('#N/A');
      case 'COLUMNS': return args[0] ? grid(args[0], get).w : err('#N/A');
      case 'SUMPRODUCT': {
        const arrs = args.map((a) => grid(a, get).v);
        const len = arrs[0] ? arrs[0].length : 0;
        if (arrs.some((a) => a.length !== len)) return err('#VALUE!');
        let s = 0;
        for (let i = 0; i < len; i++) {
          let prod = 1;
          for (const a of arrs) { const v = a[i]; if (isErr(v)) return v; prod *= typeof v === 'number' ? v : 0; }
          s += prod;
        }
        return s;
      }
    }
    return err('#NAME?');
  }

  function evaluate(ast, get) {
    switch (ast.t) {
      case 'num': case 'str': case 'bool': case 'lit': return ast.v;
      case 'name': return err('#NAME?');
      case 'referr': return err('#REF!');
      case 'ref': return ast.r < 0 || ast.c < 0 ? err('#REF!') : get(ast.r, ast.c);
      case 'range': return err('#VALUE!');
      case 'neg': { const v = toNum(evaluate(ast.a, get)); return isErr(v) ? v : -v; }
      case 'pct': { const v = toNum(evaluate(ast.a, get)); return isErr(v) ? v : v / 100; }
      case 'fn': return callFn(ast.name, ast.args, get);
      case 'bin': {
        const A = ast.a.t === 'range' ? err('#VALUE!') : evaluate(ast.a, get);
        const B = ast.b.t === 'range' ? err('#VALUE!') : evaluate(ast.b, get);
        if (isErr(A)) return A;
        if (isErr(B)) return B;
        if (ast.op === '&') return String(A ?? '') + String(B ?? '');
        if (['=', '<>', '<', '>', '<=', '>='].includes(ast.op)) {
          const a = typeof A === 'string' ? A.toUpperCase() : toNum(A), b = typeof B === 'string' ? B.toUpperCase() : toNum(B);
          switch (ast.op) {
            case '=': return a === b;
            case '<>': return a !== b;
            case '<': return a < b;
            case '>': return a > b;
            case '<=': return a <= b;
            case '>=': return a >= b;
          }
        }
        const a = toNum(A), b = toNum(B);
        if (isErr(a)) return a;
        if (isErr(b)) return b;
        switch (ast.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return fin(a * b);
          case '/': return b === 0 ? err('#DIV/0!') : fin(a / b);
          case '^': return fin(Math.pow(a, b));
        }
      }
    }
    return err('#VALUE!');
  }

  // ---------- AST utilities ----------
  function walk(ast, fn) {
    fn(ast);
    if (ast.a) walk(ast.a, fn);
    if (ast.b) walk(ast.b, fn);
    if (ast.args) ast.args.forEach((x) => walk(x, fn));
  }
  function refsOf(ast) {
    const out = [];
    walk(ast, (n) => {
      if (n.t === 'ref') out.push({ r: n.r, c: n.c });
      if (n.t === 'range') for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) out.push({ r, c });
    });
    return out;
  }
  function literalsOf(ast) {
    const out = [];
    walk(ast, (n) => { if (n.t === 'num') out.push(n.v); });
    return out;
  }
  function namesOf(ast) {
    const out = [];
    walk(ast, (n) => {
      if (n.t === 'name') out.push(n.v);
      if (n.t === 'fn' && !FUNCTIONS.includes(n.name)) out.push(n.name + '()');
    });
    return out;
  }

  // Shift relative references (copy/paste, fill). Respects $ anchors, skips text in quotes.
  function shiftFormula(text, dr, dc) {
    return text.replace(/("[^"]*")|(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g, (m, str, d1, col, d2, row, offset, full) => {
      if (str) return str;
      const prev = full[offset - 1];
      if (prev && /[A-Za-z0-9_.]/.test(prev)) return m;
      let c = colToIdx(col), r = +row - 1;
      if (!d1) c += dc;
      if (!d2) r += dr;
      if (c < 0 || r < 0) return '#REF!';
      return d1 + idxToCol(c) + d2 + (r + 1);
    });
  }

  // Tidy a typed formula the way Excel does: capitals, and any closing brackets you left off.
  function tidy(text) {
    let open = 0;
    const out = text.split(/("[^"]*")/).map((s, i) => { if (i % 2) return s; for (const ch of s) open += ch === '(' ? 1 : ch === ')' ? -1 : 0; return s.toUpperCase(); }).join('');
    return out + ')'.repeat(Math.max(0, open));
  }

  // Tolerant reference scan for highlighting while the user is still typing.
  function scanRefs(text) {
    const out = [];
    const re = /("[^"]*")|(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?:\s*:\s*(\$?)([A-Za-z]{1,3})(\$?)(\d+))?(?![A-Za-z0-9_(])/g;
    let m;
    while ((m = re.exec(text))) {
      if (m[1]) continue;
      const prev = text[m.index - 1];
      if (prev && /[A-Za-z0-9_.]/.test(prev)) continue;
      const r1 = +m[5] - 1, c1 = colToIdx(m[3]);
      const r2 = m[9] ? +m[9] - 1 : r1, c2 = m[7] ? colToIdx(m[7]) : c1;
      out.push({ r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2), start: m.index, end: m.index + m[0].length });
    }
    return out;
  }

  Object.assign(MC, {
    FormulaError, err, isErr, colToIdx, idxToCol, addr, key, tokenize, parse, evaluate,
    refsOf, literalsOf, namesOf, shiftFormula, scanRefs, tidy, toNum, FUNCTIONS,
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);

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
    MEDIAN: (v) => {
      if (!v.length) return err('#NUM!');
      const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    },
  };
  const MATH1 = { ABS: Math.abs, SQRT: Math.sqrt, LN: Math.log, EXP: Math.exp, INT: Math.floor };
  const FUNCTIONS = ['SUM', 'PRODUCT', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'MEDIAN', 'ABS', 'SQRT', 'LN', 'EXP', 'INT',
    'IF', 'IFERROR', 'AND', 'OR', 'NOT', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'POWER', 'MOD', 'LOG', 'NPV', 'IRR', 'PMT', 'SUMPRODUCT'];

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
      case 'PMT': {
        const r = numArg(args[0], get), n = numArg(args[1], get), pv = numArg(args[2], get);
        const fv = numArg(args[3], get, 0), type = numArg(args[4], get, 0);
        for (const x of [r, n, pv, fv, type]) if (isErr(x)) return x;
        if (r === 0) return -(pv + fv) / n;
        const q = Math.pow(1 + r, n);
        return fin(-(r * (pv * q + fv)) / ((1 + r * type) * (q - 1)));
      }
      case 'SUMPRODUCT': {
        const arrs = args.map((a) => (a.t === 'range' ? rangeVals(a, get) : [evaluate(a, get)]));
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
      case 'num': case 'str': case 'bool': return ast.v;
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
          const a = typeof A === 'string' ? A : toNum(A), b = typeof B === 'string' ? B : toNum(B);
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
    refsOf, literalsOf, namesOf, shiftFormula, scanRefs, toNum, FUNCTIONS,
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);

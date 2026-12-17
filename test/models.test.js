// Works out every yellow row of every model a second time in plain JavaScript, straight from the inputs,
// and compares it with the answer key. If a formula in gen.js is wired to the wrong cell, this fails.
for (const f of ['engine', 'model', 'gen']) require(`../public/${f}.js`);
const MC = globalThis.MC;
const sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => sum(a) / a.length;
const med = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const last = (a) => a[a.length - 1];

// Each takes I(key) = that row's inputs and returns { rowKey: value or [values] } for calculated rows.
const CHECK = {
  startup(I, n) {
    const o = { bop: [], lost: [], eop: [], rev: [], cogs: [], gp: [], pay: [], opex: [], op: [], cs: [], ce: [] };
    let people = I('bop')[0], cash = I('cs')[0];
    for (let t = 0; t < n; t++) {
      o.bop.push(people); o.cs.push(cash);
      const gone = Math.round(people * I('churn')[t] + 1e-9); people = people + I('newc')[t] - gone;
      const rev = people * I('arpu')[t], gp = rev * I('gm')[t], pay = I('hc')[t] * I('cph')[t], costs = pay + I('mkt')[t];
      cash += gp - costs;
      o.lost.push(gone); o.eop.push(people); o.rev.push(rev); o.cogs.push(rev - gp); o.gp.push(gp); o.pay.push(pay); o.opex.push(costs); o.op.push(gp - costs); o.ce.push(cash);
    }
    o.burn = -avg(o.op.slice(-3)); o.runway = cash / o.burn; o.cac = sum(I('mkt')) / sum(I('newc'));
    o.ltv = last(I('arpu')) * last(I('gm')) / last(I('churn')); o.ratio = o.ltv / o.cac;
    if (o.eop.some((x) => !Number.isInteger(x))) throw new Error('fractional customers');
    return o;
  },
  trust(I) {
    const o = { o: [], gain: [], fee: [], sp: [], c: [], gidx: [], idx: [], real: [] };
    let bal = I('o')[0], spend = I('sp')[0], g = 1, p = 1;
    for (let t = 0; t < 5; t++) {
      const i = I('inf')[t]; if (t) spend += spend * i;
      const gain = bal * I('ret')[t], fee = bal * I('feep')[t]; o.o.push(bal); bal += gain - fee - spend; g += g * I('ret')[t]; p += p * i;
      o.gain.push(gain); o.fee.push(fee); o.sp.push(spend); o.c.push(bal); o.gidx.push(g); o.idx.push(p); o.real.push(bal / p);
    }
    return { ...o, avg: Math.exp(Math.log(g) / 5) - 1, fees: sum(o.fee), chg: (last(o.real) - o.o[0]) / o.o[0], left: bal / spend };
  },
  comps(I, n, sheet) {
    const o = {}, X = [], P = [];
    for (let k = 1; sheet.rowOf['p' + k] !== undefined; k++) {
      const [px, sh, debt, cash, e, ni] = I('p' + k), cap = px * sh, ev = cap + (debt - cash);
      X.push(ev / e); P.push(cap / ni); o['p' + k] = { D: cap, G: ev, J: ev / e, K: cap / ni };
    }
    o.med = { J: med(X), K: med(P) }; o.avg = { J: avg(X), K: avg(P) };
    const i = (k) => I(k)[0], bought = i('opt') * i('strike') / i('cur');
    o.dil = i('tsh') + Math.max(0, i('opt') - bought);
    o.iev = med(X) * i('te'); o.ieq = o.iev - (i('tdebt') - i('tcash')); o.px1 = o.ieq / o.dil; o.px2 = med(P) * i('tni') / o.dil;
    o.mid = (o.px1 + o.px2) / 2; o.up = (o.mid - i('cur')) / i('cur');
    return o;
  },
  credit(I) {
    const i = (k) => I(k)[0], loan = i('e0') * i('lev'), o = { tdebt: loan };
    for (const k of ['bd', 'int', 'tx', 'fcf', 'mand', 'avail', 'sweep', 'ed', 'levr', 'icr', 'pass', 'cush']) o[k] = [];
    let debt = loan;
    for (let t = 0; t < 5; t++) {
      const E = I('ebitda')[t], int = debt * i('rate'), tx = (E - I('da')[t] - int) * i('tax'), fcf = E - int - tx - I('capex')[t] - I('dnwc')[t];
      const mand = Math.min(debt, loan * i('amort')), spare = Math.max(0, fcf - mand), sweep = Math.min(debt - mand, spare * i('swp')), close = debt - mand - sweep, most = I('maxlev')[t];
      [['bd', debt], ['int', int], ['tx', tx], ['fcf', fcf], ['mand', mand], ['avail', spare], ['sweep', sweep], ['ed', close], ['levr', close / E], ['icr', E / int], ['pass', close <= most * E ? 1 : 0], ['cush', (E - close / most) / E]].forEach(([k, v]) => o[k].push(v));
      debt = close;
    }
    return { ...o, repaid: loan - debt, pctrep: 1 - debt / loan };
  },
  dcf(I) {
    const i = (k) => I(k)[0], de = i('wd') / (1 - i('wd')), beta = i('bu') + i('bu') * (1 - i('tax')) * de;
    const ke = i('rf') + beta * i('erp'), kdat = i('kd') - i('kd') * i('tax'), w = ke + i('wd') * (kdat - ke);
    const o = { beta, ke, kdat, wacc: w, nopat: [], ufcf: [], ebitda: [], df: [], pv: [] };
    let d = 1;
    for (let t = 0; t < 5; t++) {
      const nop = I('ebit')[t] * (1 - i('tax')), f = nop + I('da')[t] - I('capex')[t] - I('dnwc')[t]; d /= 1 + w;
      o.nopat.push(nop); o.ufcf.push(f); o.ebitda.push(I('ebit')[t] + I('da')[t]); o.df.push(d); o.pv.push(f * d);
    }
    const F = last(o.ufcf), E = last(o.ebitda), gordon = I('tg').length > 0;
    // Gordon terminal value the long way: 3,000 more years of growing cash flows, discounted to year 5.
    let tv = 0;
    if (gordon) { let c = F, k = 1; for (let y = 0; y < 3000; y++) { c *= 1 + i('tg'); k /= 1 + w; tv += c * k; } } else tv = E * i('exitx');
    Object.assign(o, { spv: sum(o.pv), tv, pvtv: tv * d }); o.ev = o.spv + o.pvtv; o.eqv = o.ev - i('nd'); o.pxs = o.eqv / i('sh'); o.tvp = o.pvtv / o.ev;
    if (gordon) o.imp = tv / E;
    else { let lo = -0.9, hi = w - 1e-9; for (let k = 0; k < 200; k++) { const g = (lo + hi) / 2; if (F * (1 + g) / (w - g) < tv) lo = g; else hi = g; } o.imp = lo; }
    return o;
  },
  mna(I) {
    const i = (k) => I(k)[0], keep = 1 - i('tax'), o = { offer: i('tpx') + i('tpx') * i('prem') };
    o.peq = o.offer * i('tsh'); o.pepaid = o.peq / i('tni'); o.stock = o.peq * i('pstock'); o.newsh = o.stock / i('apx'); o.debt = o.peq * (1 - i('pstock'));
    o.intat = o.debt * i('kd') * keep; o.synat = i('syn') * keep; o.pfni = i('ani') + i('tni') + o.synat - o.intat; o.pfsh = i('ash') + o.newsh; o.own = 1 - i('ash') / o.pfsh;
    o.aeps = i('ani') / i('ash'); o.pfeps = o.pfni / o.pfsh; o.acc = (o.pfeps - o.aeps) / o.aeps;
    const eps = (s) => (i('ani') + i('tni') + s * keep - o.intat) / o.pfsh; // break-even by search
    let lo = -1e6, hi = 1e6; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (eps(m) < o.aeps) lo = m; else hi = m; } o.be = lo;
    return o;
  },
  lbo(I) {
    const i = (k) => I(k)[0], E0 = i('e0'), o = { pev: E0 * i('entx'), sdebt: E0 * i('levS'), notes: E0 * i('levN') };
    o.fees = o.pev * i('feep'); o.uses = o.pev + o.fees; o.speq = o.uses - o.sdebt - o.notes;
    for (const k of ['bd', 'ints', 'intn', 'tx', 'fcf', 'pay', 'ed']) o[k] = [];
    let d = o.sdebt;
    for (let t = 0; t < 5; t++) {
      const E = I('ebitda')[t], a = d * i('rateS'), b = o.notes * i('rateN'), tx = (E - I('da')[t] - a - b) * i('tax'), f = E - a - b - tx - I('capex')[t] - I('dnwc')[t], pay = Math.min(d, f);
      o.bd.push(d); o.ints.push(a); o.intn.push(b); o.tx.push(tx); o.fcf.push(f); o.pay.push(pay); d -= pay; o.ed.push(d);
    }
    const E5 = last(I('ebitda')); o.xev = E5 * i('exitx'); o.xnd = d + o.notes; o.xeq = o.xev - o.xnd; o.moic = o.xeq / o.speq;
    let lo = -0.9, hi = 5; for (let k = 0; k < 200; k++) { const r = (lo + hi) / 2; if (o.speq * (1 + r) ** 5 < o.xeq) lo = r; else hi = r; } o.irr = lo;
    o.vg = (E5 - E0) * i('entx'); o.vm = E5 * i('exitx') - E5 * i('entx'); o.vd = o.sdebt + o.notes - o.xnd; o.vc = 0;
    return o;
  },
  three(I, n, sheet, value) {
    const base = (k) => value(k, 1), o = {}, put = (k, v) => (o[k] = o[k] || []).push(v), A = (k, t) => I(k)[t];
    let p = Object.fromEntries(['rev', 'cash', 'ar', 'inv', 'ppe', 'ap', 'debt', 'eq'].map((k) => [k, base(k)]));
    const side = (x) => { const ta = x.cash + x.ar + x.inv + x.ppe, tle = x.ap + x.debt + x.eq; put('ta', ta); put('tle', tle); put('chk', 0); if (Math.abs(ta - tle) > 1e-6) throw new Error('does not balance'); };
    side(p);
    for (let t = 0; t < 3; t++) {
      const q = {}, rev = p.rev * (1 + A('g', t)), cogs = rev * A('cogsp', t), sga = rev * A('sgap', t), da = rev * A('dap', t), ebit = rev - cogs - sga - da, int = p.debt * A('rate', t), taxes = (ebit - int) * A('tax', t), ni = ebit - int - taxes;
      const capex = rev * A('capp', t), div = I('payout').length ? ni * A('payout', t) : 0;
      Object.assign(q, { rev, ar: rev * A('arp', t), inv: cogs * A('invp', t), ap: cogs * A('app', t), ppe: p.ppe + capex - da, debt: p.debt - A('repay', t), eq: p.eq + ni - div });
      const cfo = ni + da - (q.ar - p.ar) - (q.inv - p.inv) + (q.ap - p.ap), cff = -A('repay', t) - div, net = cfo - capex + cff; q.cash = p.cash + net;
      for (const [k, v] of Object.entries({ rev, cogs, sga, da, ebit, int, taxes, ni, cash: q.cash, ar: q.ar, inv: q.inv, ppe: q.ppe, ap: q.ap, debt: q.debt, eq: q.eq, cni: ni, cda: da, car: p.ar - q.ar, cinv: p.inv - q.inv, cap: q.ap - p.ap, cfo, ccapex: -capex, cdebt: -A('repay', t), cdiv: -div, cff, netcf: net })) put(k, v);
      side(q); p = q;
    }
    return o;
  },
  fx(I) {
    const o = {}, per = I('per'), usd = (amt, q, j) => (per[j] ? amt / q : amt * q), all = [0, 1, 2, 3];
    o.u0 = all.map((j) => usd(1, I('q0')[j], j)); o.u1 = all.map((j) => usd(1, I('q1')[j], j));
    o.d0 = all.map((j) => usd(I('r0')[j], I('q0')[j], j)); o.d1 = all.map((j) => usd(I('r1')[j], I('q1')[j], j)); o.dc = all.map((j) => usd(I('c1')[j], I('q1')[j], j));
    o.dp = all.map((j) => o.d1[j] - o.dc[j]); o.cc = all.map((j) => usd(I('r1')[j], I('q0')[j], j)); o.fx = all.map((j) => o.d1[j] - o.cc[j]);
    o.t0 = sum(o.d0); o.t1 = sum(o.d1); o.tp = o.t1 - sum(o.dc); o.gr = (o.t1 - o.t0) / o.t0; o.ccg = (sum(o.cc) - o.t0) / o.t0; o.fxe = sum(o.fx) / o.t0;
    o.raw = o.tp * I('shock')[0]; o.net = o.raw - o.raw * I('hedge')[0];
    return o;
  },
  fund(I) {
    const o = {}, i = (k) => I(k)[0]; let S = 0, N = 0, P = 0;
    for (let k = 1; k <= 5; k++) { const [side, sh, a, b] = I('p' + k), size = sh * b, pl = side > 0 ? size - sh * a : sh * a - size; o['p' + k] = { F: size, G: side > 0 ? size : -size, H: pl }; S += size; N += side > 0 ? size : -size; P += pl; }
    o.tot = { F: S, G: N, H: P }; o.gx = S / i('nav'); o.nx = N / i('nav'); o.mfee = i('nav') * i('mf'); o.pre = i('nav') + P - o.mfee; o.pfee = o.pre > i('hwm') ? (o.pre - i('hwm')) * i('pf') : 0;
    o.end = o.pre - o.pfee; o.gret = P / i('nav'); o.nret = (o.end - i('nav')) / i('nav'); o.drag = o.gret - o.nret;
    return o;
  },
};

let fails = 0, cells = 0;
for (const kind of MC.KINDS) {
  for (let s = 0; s < 60; s++) {
    const def = MC.generate(kind, 'check' + s, { prebuilt: 0, ...(s % 2 && kind === 'startup' ? { periods: 6 } : {}) }), sheet = MC.buildLevel(def), get = MC.makeGetter(sheet, { mode: 'ref' });
    const I = (k) => sheet.inputs.map((x) => sheet.cells.get(x)).filter((c) => c.rowKey === k).map((c) => c.value);
    const n = sheet.meta[0].cols.length;
    const want = CHECK[kind](I, n, sheet, (k, c) => get(sheet.rowOf[k], c));
    for (const k of sheet.targets) {
      const c = sheet.cells.get(k), w = want[c.rowKey], row = sheet.meta[c.r].targets;
      const letter = MC.idxToCol(c.c);
      let exp = typeof w === 'number' ? w : Array.isArray(w) ? (w.length === row.length ? w[row.indexOf(k)] : w[c.c - 1]) : w && w[letter];
      const got = get(c.r, c.c); cells++;
      if (typeof exp !== 'number' || Math.abs(got - exp) > 1e-6 * Math.max(1, Math.abs(exp))) { fails++; if (fails < 15) console.log(`  FAIL ${def.id} ${c.addr} ${c.name}: sheet ${got}, worked out ${exp}`); }
    }
  }
}
console.log(`${cells} cells in ${MC.KINDS.length * 60} models worked out a second way`);

// Formulas and Excel habits. Values on the right are what Excel returns.
const G = [[10, 20, 30], [1, 2, 3], ['a', 'B', 'a'], [0.5, null, -4]], at = (r, c) => (G[r] && G[r][c] !== undefined ? G[r][c] : null);
const is = (f, want) => { let v; try { v = MC.evaluate(MC.readEntry(f).ast, at); } catch (e) { v = e.message; } if (MC.isErr(v)) v = v.err; if (!(v === want || (typeof v === 'number' && typeof want === 'number' && Math.abs(v - want) < 1e-6))) { fails++; console.log(`  FAIL ${f} = ${v}, Excel gives ${want}`); } };
[['=SUMPRODUCT(A1:C1,A2:C2)', 140], ['=SUMPRODUCT(A1:C1*A2:C2)', 140], ['=SUM(A1:C1*A2:C2)', 140], ['=SUMPRODUCT((A1:C1>10)*A2:C2)', 5], ['=SUMPRODUCT(--(A1:C1>10))', 2], ['=SUM(A1:C2)', 66], ['=SUM(A1:C1', 60], ['+A1+B1', 30], ['-A1', -10], ['=sum(a1:c1)/Count(a1:c1)', 20],
  ['=SUMIF(A1:C1,">10")', 50], ['=SUMIF(A3:C3,"A",A1:C1)', 40], ['=SUMIFS(A1:C1,A3:C3,"a",A2:C2,">1")', 30], ['=COUNTIF(A1:C1,">="&B1)', 2], ['=AVERAGEIF(A1:C1,"<>20")', 20], ['=MAXIFS(A1:C1,A3:C3,"a")', 30], ['=COUNTA(A4:C4)', 2], ['=COUNTBLANK(A4:C4)', 1],
  ['=INDEX(A1:C2,2,3)', 3], ['=INDEX(A1:C1,2)', 20], ['=MATCH(20,A1:C1,0)', 2], ['=MATCH(25,A1:C1)', 2], ['=MATCH(99,A1:C1,0)', '#N/A'], ['=XLOOKUP("b",A3:C3,A1:C1)', 20], ['=XLOOKUP(5,A2:C2,A1:C1,-1)', -1], ['=HLOOKUP(20,A1:C2,2,FALSE)', 2], ['=VLOOKUP(10,A1:C2,3,0)', 30],
  ['=LARGE(A1:C1,2)', 20], ['=SMALL(A1:C1,1)', 10], ['=QUARTILE(A1:C1,1)', 15], ['=PERCENTILE(A1:C1,0.9)', 28], ['=RANK(20,A1:C1)', 2], ['=STDEV(A1:C1)', 10], ['=STDEV.P(A2:C2)', 0.816496580927726], ['=GEOMEAN(A2:C2)', 1.81712059283214],
  ['=IFS(A1>50,1,A1>5,2)', 2], ['=CHOOSE(2,7,8,9)', 8], ['=SWITCH(A2,1,"x",2,"y")', 'x'], ['=IFNA(NA(),4)', 4], ['=IFERROR(1/0,0)', 0], ['=AND(A1>5,B1>5)', true], ['=XOR(TRUE,FALSE)', true], ['="a"="A"', true], ['=A4+B4', 0.5],
  ['=PMT(0.05/12,360,-300000)', 1610.46486903642], ['=PV(0.05,10,-100)', 772.173492918482], ['=FV(0.07,40,-3000)', 598905.335966014], ['=NPER(0.01,-150,5000)', 40.748907156094], ['=RATE(5,0,-100,200)', 0.148698354997035], ['=RRI(5,100,200)', 0.148698354997035], ['=IPMT(0.1,1,3,-1000)', 100], ['=PPMT(0.1,1,3,-1000)', 302.114803625378], ['=EFFECT(0.12,12)', 0.126825030131970],
  ['=NPV(0.1,A1:C1)', 48.1592787377911], ['=ROUND(-2.5,0)', -3], ['=ROUNDUP(2.1,0)', 3], ['=ROUNDDOWN(-2.9,0)', -2], ['=TRUNC(-2.9)', -2], ['=INT(-2.1)', -3], ['=MOD(-3,2)', 1], ['=CEILING(7,5)', 10], ['=FLOOR(7,5)', 5], ['=MROUND(7,5)', 5], ['=-2^2', 4], ['=2^3^2', 64], ['=10%*50', 5], ['=SUBTOTAL(9,A1:C1)', 60], ['=POWER(2,10)', 1024], ['=LOG10(1000)', 3]].forEach(([f, w]) => is(f, w));
for (const [f, want] of [['=sum(b4:e4', '=SUM(B4:E4)'], ['+b3*b4', '=+B3*B4'], ['=if(a1>1,"low",2', '=IF(A1>1,"low",2)']]) if (MC.readEntry(f).text !== want) { fails++; console.log(`  FAIL ${f} tidied to ${MC.readEntry(f).text}`); }

// A roll-forward link to a month that isn't built yet is right, and reads 0 like Excel until it is.
{
  const sheet = MC.buildLevel(MC.generate('startup', 'link', { prebuilt: 0 })), k = MC.key(sheet.rowOf.bop, 2), user = new Map([[k, MC.readEntry(`=B${sheet.rowOf.eop + 1}`)]]);
  if (!MC.gradeCell(sheet, k, user.get(k)).ok || MC.evaluateAll(sheet, user).get(k) !== 0) { fails++; console.log('  FAIL roll-forward link'); }
  const l = MC.key(sheet.rowOf.lost, 1), raw = MC.gradeCell(sheet, l, MC.readEntry(`=B${sheet.rowOf.bop + 1}*B${sheet.rowOf.churn + 1}`));
  if (raw.ok) { fails++; console.log('  FAIL unrounded customers accepted'); }
  if (sheet.cells.get(sheet.order[0]).rowKey === 'bop') { fails++; console.log('  FAIL the first cell to build cannot be built yet'); }
}
console.log(fails ? `${fails} FAILURES` : 'ALL PASS');
process.exit(fails ? 1 : 0);

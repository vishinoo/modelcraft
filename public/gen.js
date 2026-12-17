/* MODELCRAFT puzzle generators. Every puzzle comes from a seed (usually a date), so each day
   brings a new company, new numbers and a different mix of pre-built rows, but everyone who
   plays on the same day gets the same puzzle. */
(function (G) {
  const MC = G.MC;
  const rep = (n, x) => Array(n).fill(x);
  const col = (i) => MC.idxToCol(i); // 1 -> B

  // ---------- seeded randomness ----------
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const dp = (st) => (String(st).split('.')[1] || '').length;
  const rnd = (v, st) => +(Math.round(v / st) * st).toFixed(dp(st));
  function rng(seed) {
    let a = typeof seed === 'string' ? hashStr(seed) : seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const R = {
      next,
      float: (lo, hi) => lo + (hi - lo) * next(),
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      step: (lo, hi, st) => rnd(lo + st * Math.floor(next() * (Math.round((hi - lo) / st) + 1)), st),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      chance: (p) => next() < p,
      shuffle: (arr) => {
        const out = arr.slice();
        for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
        return out;
      },
    };
    return R;
  }

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  function todayStr(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  const EPOCH = Date.UTC(2026, 10, 18); // Daily #1
  function dayIndex(ds) { const [y, m, d] = ds.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 864e5); }
  function addDays(ds, n) {
    const [y, m, d] = ds.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  }

  // ---------- names ----------
  const PLACES = ['Harbor', 'Pinecrest', 'Meridian', 'Calder', 'Ironwood', 'Saltmarsh', 'Copperline', 'Bluefin', 'Larkspur',
    'Fenwick', 'Tidewater', 'Juniper', 'Halcyon', 'Ashgrove', 'Redfern', 'Silverleaf', 'Kestrel', 'Marlow', 'Cobalt',
    'Wexford', 'Thistle', 'Brightwater', 'Old Mill', 'Foxglove', 'Stonebridge', 'Quillfeather', 'Driftwood', 'Amberly'];
  const SECTORS = [
    { name: 'packaged food', sfx: ['Foods', 'Kitchen', 'Provisions', 'Pantry', 'Snacks'] },
    { name: 'software', sfx: ['Software', 'Cloud', 'Systems', 'Labs', 'Data'] },
    { name: 'logistics', sfx: ['Freight', 'Logistics', 'Shipping', 'Haulage', 'Couriers'] },
    { name: 'healthcare services', sfx: ['Health', 'Clinics', 'Care', 'Medical', 'Diagnostics'] },
    { name: 'outdoor retail', sfx: ['Outfitters', 'Gear', 'Supply', 'Goods', 'Trading'] },
    { name: 'industrials', sfx: ['Industries', 'Machining', 'Fabrication', 'Tooling', 'Works'] },
  ];
  const STARTUPS = ['Vibecheck AI', 'Synergr', 'Pivotly', 'Blitzly', 'Hustlr', 'Disruptr', 'Unicornly', 'Moonshot Labs',
    'Burnr', 'Hypergrowth.io', 'Snackchain', 'Kombuchr', 'Grindset', 'Runwayless'];
  function company(r, sector, taken) {
    for (let i = 0; i < 200; i++) {
      const n = `${r.pick(PLACES)} ${r.pick(sector.sfx)}`;
      if (!taken || !taken.has(n)) { if (taken) taken.add(n); return n; }
    }
    return 'Generic Holdings';
  }
  function money(x) { // x in $ millions
    if (x >= 1000) return `$${(x / 1000).toFixed(1)}bn`;
    return `$${Math.round(x)}m`;
  }

  // ---------- generators ----------
  // Each returns { def, ok(v) }. v(rowKey) gives that row's answer-key values left to right.
  const GEN = {};

  GEN.startup = (r, o) => {
    const n = o.periods || 4;
    const L = col(n);
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const m0 = r.int(0, 11);
    const cols = Array.from({ length: n }, (_, i) => MONTHS[(m0 + i) % 12]);
    const name = r.pick(STARTUPS);
    const newc = []; let nc = r.step(30, 90, 5);
    for (let i = 0; i < n; i++) { newc.push(nc); nc += r.step(0, 15, 5); }
    const churn = r.step(0.02, 0.06, 0.005);
    const arpu = r.step(60, 240, 5), bump = r.chance(0.4) ? r.int(1, n - 1) : n, up = r.step(5, 20, 5);
    const gm = r.step(0.6, 0.82, 0.01);
    const hc = []; let h = r.int(8, 22);
    for (let i = 0; i < n; i++) { hc.push(h); h += r.int(0, 2); }
    const cph = r.step(8000, 13000, 500);
    const mkt = []; let mk = r.step(20000, 60000, 2500);
    for (let i = 0; i < n; i++) { mkt.push(mk); mk += r.step(0, 5000, 2500); }
    const cash0 = r.step(1200000, 4000000, 50000);
    const c0 = r.step(150, 600, 10);
    const last3 = `{op@${col(n - 2)}}:{op@${L}}`;
    return {
      def: {
        company: name,
        module: 'Venture and startups',
        title: `${name}: burn and runway`,
        brief: `${name} has $${(cash0 / 1e6).toFixed(2)}m in the bank and unlimited confidence. Model ${n} months of customers, revenue and costs, ` +
          'roll the cash balance forward, and work out how many months of runway are left.',
        learn: [
          'Customers roll forward: start + new − lost. Next month starts where this one ended. People come in whole numbers, so ROUND the ones you lose.',
          'Burn is the monthly operating loss. Cash at month end = cash at start + operating profit (a loss lowers it).',
          'Runway = cash left ÷ average monthly burn. CAC = total marketing spend ÷ total new customers. Lifetime value = monthly gross profit per customer ÷ churn.',
        ],
        rows: [
          { cols },
          { sec: 'Drivers' },
          { k: 'newc', l: 'New customers', f: 'n', v: newc },
          { k: 'churn', l: 'Monthly churn', f: '%', v: rep(n, churn) },
          { k: 'arpu', l: 'Revenue per customer', f: 'n', v: cols.map((_, i) => (i >= bump ? arpu + up : arpu)) },
          { k: 'gm', l: 'Gross margin', f: '%', v: rep(n, gm) },
          { k: 'hc', l: 'Headcount', f: 'n', v: hc },
          { k: 'cph', l: 'Monthly cost per employee', f: 'n', v: rep(n, cph) },
          { k: 'mkt', l: 'Marketing spend', f: 'n', v: mkt },
          { sec: 'Customers' },
          { k: 'bop', l: 'Customers at start of month', f: 'n', v: [c0, ...rep(n - 1, '?{eop<}')],
            hint: 'Last month’s ending customers.' },
          { k: 'lost', l: 'Customers lost (whole people)', f: 'n', v: rep(n, '?ROUND({bop}*{churn},0)'), hint: 'ROUND(customers at start × churn, 0). Nobody can lose 0.8 of a customer.' },
          { k: 'eop', l: 'Customers at end of month', f: 'n', b: true, v: rep(n, '?{bop}+{newc}-{lost}'), hint: 'Start + new − lost.' },
          { sec: 'Monthly P&L' },
          { k: 'rev', l: 'Revenue', f: 'n', b: true, v: rep(n, '?{eop}*{arpu}'), hint: 'Customers at end of month × revenue per customer.' },
          { k: 'cogs', l: 'Cost of revenue', f: 'n', opt: true, v: rep(n, '?{rev}*(1-{gm})'), hint: 'Revenue × (1 − gross margin).' },
          { k: 'gp', l: 'Gross profit', f: 'n', v: rep(n, '?{rev}-{cogs}'), hint: 'Revenue − cost of revenue.' },
          { k: 'pay', l: 'Payroll', f: 'n', opt: true, v: rep(n, '?{hc}*{cph}'), hint: 'Headcount × cost per employee.' },
          { k: 'opex', l: 'Total operating costs', f: 'n', v: rep(n, '?{pay}+{mkt}'), hint: 'Payroll + marketing.' },
          { k: 'op', l: 'Operating profit / (burn)', f: 'n', b: true, v: rep(n, '?{gp}-{opex}'), hint: 'Gross profit − total operating costs. Expect a negative number.' },
          { sec: 'Cash' },
          { k: 'cs', l: 'Cash at start of month', f: 'n', opt: true, v: [cash0, ...rep(n - 1, '?{ce<}')], hint: 'Last month’s ending cash.' },
          { k: 'ce', l: 'Cash at end of month', f: 'n', b: true, v: rep(n, '?{cs}+{op}'), hint: 'Cash at start + operating profit (the burn is negative, so this lowers cash).' },
          { cols: ['Value'] },
          { sec: 'Runway' },
          { k: 'burn', l: 'Average monthly burn, last 3 months', f: 'n', v: [`?-AVERAGE(${last3})`],
            hint: `Minus the AVERAGE of the last three months of operating profit, so burn comes out positive.` },
          { k: 'runway', l: 'Runway (months)', f: 'r2', b: true, v: [`?{ce@${L}}/{burn}`], hint: 'Cash at the end of the last month ÷ average monthly burn.' },
          { k: 'cac', l: 'Customer acquisition cost', f: 'n', v: [`?SUM({mkt@B}:{mkt@${L}})/SUM({newc@B}:{newc@${L}})`],
            hint: 'Total marketing spend ÷ total new customers. Two SUMs.' },
          { k: 'ltv', l: 'Customer lifetime value', f: 'n', v: [`?{arpu@${L}}*{gm@${L}}/{churn@${L}}`], hint: 'Last month: revenue per customer × gross margin ÷ churn.' },
          { k: 'ratio', l: 'Lifetime value / acquisition cost', f: 'x', b: true, v: ['?{ltv}/{cac}'], hint: 'Lifetime value ÷ customer acquisition cost. Investors like to see 3x or more.' },
        ],
      },
      ok: (v) => v('op').every((x) => x < -5000) && v('runway')[0] > 5 && v('runway')[0] < 40,
    };
  };

  GEN.trust = (r, o) => {
    const Y = o.year || 2026, n = 5, name = 'The Van Dorn Trust';
    const ret = Array.from({ length: n }, () => r.step(0.02, 0.11, 0.005)); ret[r.int(1, 3)] = -r.step(0.04, 0.16, 0.005);
    const infl = Array.from({ length: n }, () => r.step(0.02, 0.045, 0.0025));
    const open = r.step(40, 90, 2), fee = r.step(0.008, 0.016, 0.001), spend = r.step(Math.round(open * 0.045 * 10) / 10, Math.round(open * 0.075 * 10) / 10, 0.1);
    return {
      def: {
        company: name,
        module: 'Family money',
        title: 'The family trust',
        brief: 'The trust earns a return, pays its managers and keeps a nervous family in lunch. Roll it forward five years in $ millions, take inflation out, ' +
          'and work out how long the money lasts.',
        learn: [
          'Closing balance = opening + gain − fee − spending. Next year opens where this one closed.',
          'Spending rises with inflation every year.',
          'Real value = closing balance ÷ price level. It tells you what the money can still buy.',
          'An average return compounds: growth of $1 ^ (1 ÷ years) − 1. A plain AVERAGE gives the wrong answer.',
        ],
        rows: [
          { cols: Array.from({ length: n }, (_, i) => `${Y + i}`) },
          { sec: 'Assumptions' },
          { k: 'ret', l: 'Investment return', f: '%', v: ret },
          { k: 'feep', l: 'Managers’ fee', f: '%', v: rep(n, fee) },
          { k: 'inf', l: 'Inflation', f: '%', v: infl },
          { sec: 'The trust ($ millions)' },
          { k: 'o', l: 'Opening balance', v: [open, ...rep(n - 1, '?{c<}')], hint: 'Last year’s closing balance.' },
          { k: 'gain', l: 'Investment gain / (loss)', v: rep(n, '?{o}*{ret}'), hint: 'Opening balance × return.' },
          { k: 'fee', l: 'Fee paid', opt: true, v: rep(n, '?{o}*{feep}'), hint: 'Opening balance × managers’ fee.' },
          { k: 'sp', l: 'Family spending', v: [spend, ...rep(n - 1, '?{sp<}*(1+{inf})')], hint: 'Last year’s spending × (1 + this year’s inflation).' },
          { k: 'c', l: 'Closing balance', b: true, v: rep(n, '?{o}+{gain}-{fee}-{sp}'), hint: 'Opening + gain − fee − spending.' },
          { k: 'gidx', l: 'Growth of $1 invested', f: 'r4', v: ['?1+{ret}', ...rep(n - 1, '?{gidx<}*(1+{ret})')], hint: 'First year: 1 + return. After that: last year’s figure × (1 + return).' },
          { sec: 'After inflation' },
          { k: 'idx', l: 'Price level (start = 1)', f: 'r4', opt: true, v: ['?1+{inf}', ...rep(n - 1, '?{idx<}*(1+{inf})')], hint: 'First year: 1 + inflation. After that: last year’s level × (1 + inflation).' },
          { k: 'real', l: 'What it can still buy', b: true, v: rep(n, '?{c}/{idx}'), hint: 'Closing balance ÷ price level.' },
          { cols: ['Value'] },
          { sec: 'Is it all gone?' },
          { k: 'yrs', l: 'Years', f: 'n', fixed: true, v: [n] },
          { k: 'avg', l: 'Average return per year, compounded', f: '%', v: ['?{gidx@F}^(1/{yrs})-1'], hint: 'Final growth of $1 ^ (1 ÷ years) − 1. AVERAGE overstates it because losses compound too.' },
          { k: 'fees', l: 'Total fees paid', v: ['?SUM({fee@B}:{fee@F})'], hint: 'SUM of the fee row.' },
          { k: 'chg', l: 'Real change over five years', f: '%', v: ['?{real@F}/{o@B}-1'], hint: 'Last year’s real value ÷ first opening balance − 1.' },
          { k: 'left', l: 'Years of spending left', f: 'r2', b: true, v: ['?{c@F}/{sp@F}'], hint: 'Last closing balance ÷ last year’s spending.' },
        ],
      },
      ok: (v) => v('c').every((x) => x > 5) && v('left')[0] > 5,
    };
  };

  GEN.comps = (r, o) => {
    const sector = r.pick(SECTORS);
    const taken = new Set();
    const n = o.peers || r.pick([5, 6]);
    const tgt = company(r, sector, taken);
    const peers = [];
    const evx = [], pe = [];
    for (let i = 1; i <= n; i++) {
      const ebitda = r.step(80, 1200, 10);
      const ev = ebitda * r.float(6, 14);
      const debt = rnd(ev * r.float(0.1, 0.35), 10);
      const cash = rnd(ev * r.float(0.02, 0.12), 5);
      const sh = r.step(40, 400, 5);
      const px = Math.max(5, rnd((ev - debt + cash) / sh, 0.5));
      const ni = rnd((px * sh) / r.float(11, 28), 5);
      peers.push([`p${i}`, company(r, sector, taken), px, sh, debt, cash, ebitda, ni]);
      evx.push((px * sh + debt - cash) / ebitda); pe.push((px * sh) / ni);
    }
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    const te = r.step(100, 600, 5), tni = rnd(te * r.float(0.35, 0.5), 5);
    const tdebt = rnd(te * r.float(0.8, 3), 10), tcash = rnd(te * r.float(0.1, 0.5), 5), tsh = r.step(40, 250, 5);
    const mid = ((te * med(evx) - tdebt + tcash) / tsh + (tni * med(pe)) / tsh) / 2;
    const cur = Math.max(2, rnd(mid * r.float(0.72, 1.3), 0.25));
    const opt = Math.max(1, rnd(tsh * r.float(0.03, 0.1), 0.5)), strike = Math.max(1, rnd(cur * r.float(0.45, 0.85), 0.25));
    const pN = `p${n}`;
    return {
      def: {
        company: tgt, sector: sector.name,
        module: 'Equity research',
        title: `${tgt}: trading comps`,
        brief: `Value ${tgt}, a ${sector.name} company, against ${n} listed peers. Calculate each peer’s enterprise value and multiples, ` +
          'take the median, apply it to the company’s numbers, and compare the result with today’s share price.',
        learn: [
          'Market cap = share price × shares. Enterprise value = market cap + debt − cash.',
          'EV multiples (EV / EBITDA) pair with EBITDA; equity multiples (P / E) pair with net income.',
          'From implied EV, subtract debt and add cash to reach equity value.',
          'Diluted shares (treasury stock method) = shares + options × (1 − strike ÷ share price), and never less than 0 extra.',
          'Upside = implied price ÷ current price − 1.',
        ],
        colKeys: { price: 'B', sh: 'C', mcap: 'D', debt: 'E', cash: 'F', ev: 'G', ebitda: 'H', ni: 'I', evx: 'J', pe: 'K' },
        colFmt: { B: 'px', C: 'n', J: 'x', K: 'x' },
        rows: [
          { cols: ['Share price', 'Shares (m)', 'Market cap', 'Debt', 'Cash', 'Enterprise value', 'EBITDA', 'Net income', 'EV / EBITDA', 'P / E'] },
          { sec: 'Peer group' },
          ...peers.map(([k, l, px, sh, debt, cash, ebitda, ni]) => ({
            k, l,
            v: [px, sh, '?[price]*[sh]', debt, cash, '?[mcap]+[debt]-[cash]', ebitda, ni, '?[ev]/[ebitda]', '?[mcap]/[ni]'],
            hint: 'Market cap = price × shares. EV = market cap + debt − cash. EV / EBITDA = EV ÷ EBITDA. P / E = market cap ÷ net income.',
          })),
          { k: 'med', l: 'Median', b: true, v: [...rep(8, null), `?MEDIAN([evx@p1]:[evx@${pN}])`, `?MEDIAN([pe@p1]:[pe@${pN}])`],
            hint: 'MEDIAN over all the peers in this column.' },
          { k: 'avg', l: 'Mean', opt: true, v: [...rep(8, null), `?AVERAGE([evx@p1]:[evx@${pN}])`, `?AVERAGE([pe@p1]:[pe@${pN}])`],
            hint: 'AVERAGE over all the peers in this column.' },
          { cols: ['Value'] },
          { sec: tgt },
          { k: 'te', l: 'EBITDA', f: '$', v: [te] },
          { k: 'tni', l: 'Net income', f: '$', v: [tni] },
          { k: 'tdebt', l: 'Debt', f: '$', v: [tdebt] },
          { k: 'tcash', l: 'Cash', f: '$', v: [tcash] },
          { k: 'tsh', l: 'Shares (m)', f: 'n', v: [tsh] },
          { k: 'cur', l: 'Current share price', f: 'px', v: [cur] },
          { k: 'opt', l: 'Staff options (m)', f: 'r2', v: [opt] },
          { k: 'strike', l: 'Option strike price', f: 'px', v: [strike] },
          { sec: 'Implied valuation' },
          { k: 'dil', l: 'Diluted shares (m)', f: 'r2', v: ['?{tsh}+MAX({opt}*(1-{strike}/{cur}),0)'], hint: 'Shares + MAX(options × (1 − strike ÷ current share price), 0). The cash from the strike price buys some of the shares back.' },
          { k: 'iev', l: 'Implied EV', f: '$', v: ['?{te}*[evx@med]'], hint: 'EBITDA × median EV / EBITDA.' },
          { k: 'ieq', l: 'Implied equity value', f: '$', v: ['?{iev}-{tdebt}+{tcash}'], hint: 'Implied EV − debt + cash.' },
          { k: 'px1', l: 'Price from EV / EBITDA', f: 'px', v: ['?{ieq}/{dil}'], hint: 'Implied equity value ÷ diluted shares.' },
          { k: 'px2', l: 'Price from P / E', f: 'px', v: ['?{tni}*[pe@med]/{dil}'], hint: 'Net income × median P / E gives equity value. Divide by diluted shares.' },
          { k: 'mid', l: 'Midpoint price', f: 'px', b: true, v: ['?AVERAGE({px1},{px2})'], hint: 'Average of the two implied prices.' },
          { k: 'up', l: 'Upside / (downside)', f: '%', b: true, v: ['?{mid}/{cur}-1'], hint: 'Midpoint ÷ current price − 1.' },
        ],
      },
      ok: (v) => v('px1')[0] > 1 && v('px2')[0] > 1,
    };
  };

  GEN.credit = (r, o) => {
    const sector = r.pick(SECTORS);
    const name = company(r, sector);
    const e0 = r.step(80, 300, 5), lev = r.step(3.5, 6, 0.25);
    const rate = r.step(0.065, 0.11, 0.0025), amort = r.pick([0.01, 0.025, 0.05]), swp = r.pick([0.5, 0.75, 1]);
    const tax = r.step(0.21, 0.28, 0.01);
    const ebitda = []; let e = e0;
    for (let i = 0; i < 5; i++) { e *= 1 + r.step(0.02, 0.09, 0.005); ebitda.push(Math.round(e)); }
    const pct = (lo, hi) => ebitda.map((x) => Math.round(x * r.float(lo, hi)));
    const da = pct(0.1, 0.18), capex = pct(0.12, 0.22), dnwc = pct(0.01, 0.05);
    const maxlev = []; let ml = lev + r.pick([0.25, 0.5, 0.75]); const stepDown = r.pick([0.25, 0.5]);
    for (let i = 0; i < 5; i++) { maxlev.push(Math.max(2.5, ml)); ml -= stepDown; }
    return {
      def: {
        company: name,
        module: 'Credit',
        title: `${name}: debt schedule and covenants`,
        brief: `${name} is borrowing ${lev.toFixed(2)}x EBITDA on a term loan. Size the loan, run five years of mandatory amortisation and cash sweep, ` +
          'then test leverage against the covenant every year and work out how much of the loan gets repaid.',
        learn: [
          'Interest is charged on opening debt, which keeps the model free of circular references.',
          'Mandatory amortisation is a fixed % of the original loan, but never more than what is left (MIN).',
          'The cash sweep uses a share of the cash left after mandatory payments (never below zero, so MAX), capped at the remaining debt.',
          'Leverage = debt ÷ EBITDA. Coverage = EBITDA ÷ interest. IF(test, 1, 0) turns a covenant test into a flag.',
          'Cushion = 1 − closing debt ÷ (maximum leverage × EBITDA): how far EBITDA can fall before the covenant breaks.',
        ],
        rows: [
          { cols: ['Value'] },
          { sec: 'Loan terms' },
          { k: 'e0', l: 'LTM EBITDA', v: [e0] },
          { k: 'lev', l: 'Opening leverage (debt / EBITDA)', f: 'x2', v: [lev] },
          { k: 'tdebt', l: 'Term loan at close', b: true, v: ['?{e0}*{lev}'], hint: 'LTM EBITDA × opening leverage.' },
          { k: 'rate', l: 'Interest rate', f: '%', v: [rate] },
          { k: 'amort', l: 'Yearly amortisation (% of first loan)', f: '%', v: [amort] },
          { k: 'swp', l: 'Excess cash flow sweep', f: '%', v: [swp] },
          { k: 'tax', l: 'Tax rate', f: '%', v: [tax] },
          { cols: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5'] },
          { sec: 'Operations' },
          { k: 'ebitda', l: 'EBITDA', v: ebitda },
          { k: 'da', l: 'D&A', v: da },
          { k: 'capex', l: 'Capex', v: capex },
          { k: 'dnwc', l: 'Increase in NWC', v: dnwc },
          { k: 'maxlev', l: 'Covenant: maximum leverage', f: 'x2', v: maxlev },
          { sec: 'Debt schedule' },
          { k: 'bd', l: 'Opening debt', v: ['?{tdebt@B}', ...rep(4, '?{ed<}')], hint: 'Year 1 opens with the term loan. Later years open with last year’s closing debt.' },
          { k: 'int', l: 'Interest expense', v: rep(5, '?{bd}*{rate@B}'), hint: 'Opening debt × interest rate ({$rate}).' },
          { k: 'tx', l: 'Cash taxes', v: rep(5, '?({ebitda}-{da}-{int})*{tax@B}'), hint: '(EBITDA − D&A − interest) × tax rate.' },
          { k: 'fcf', l: 'Free cash flow', b: true, v: rep(5, '?{ebitda}-{int}-{tx}-{capex}-{dnwc}'), hint: 'EBITDA − interest − taxes − capex − increase in NWC.' },
          { k: 'mand', l: 'Mandatory amortisation', v: rep(5, '?MIN({tdebt@B}*{amort@B},{bd})'), hint: 'MIN(original loan × amortisation %, opening debt).' },
          { k: 'avail', l: 'Cash left after mandatory payments', opt: true, v: rep(5, '?MAX({fcf}-{mand},0)'), hint: 'MAX(free cash flow − mandatory amortisation, 0).' },
          { k: 'sweep', l: 'Cash sweep', v: rep(5, '?MIN({avail}*{swp@B},{bd}-{mand})'), hint: 'MIN(cash left × sweep %, opening debt − mandatory amortisation).' },
          { k: 'ed', l: 'Closing debt', b: true, v: rep(5, '?{bd}-{mand}-{sweep}'), hint: 'Opening debt − mandatory amortisation − sweep.' },
          { sec: 'Credit statistics' },
          { k: 'levr', l: 'Leverage (closing debt / EBITDA)', f: 'x2', v: rep(5, '?{ed}/{ebitda}'), hint: 'Closing debt ÷ EBITDA.' },
          { k: 'icr', l: 'Interest coverage (EBITDA / interest)', f: 'x', opt: true, v: rep(5, '?{ebitda}/{int}'), hint: 'EBITDA ÷ interest expense.' },
          { k: 'pass', l: 'Covenant met? (1 = yes, 0 = breach)', f: 'n', v: rep(5, '?IF({levr}<={maxlev},1,0)'), hint: 'IF(leverage <= covenant maximum, 1, 0).' },
          { k: 'cush', l: 'EBITDA cushion before a breach', f: '%', v: rep(5, '?1-{ed}/({maxlev}*{ebitda})'), hint: 'How far EBITDA can fall before leverage hits the limit: 1 − closing debt ÷ (maximum leverage × EBITDA). Negative means it already has.' },
          { cols: ['Value'] },
          { sec: 'Summary' },
          { k: 'repaid', l: 'Debt repaid over five years', v: ['?{tdebt}-{ed@F}'], hint: 'Term loan at close − Year 5 closing debt.' },
          { k: 'pctrep', l: 'Share of the term loan repaid', f: '%', b: true, v: ['?{repaid}/{tdebt}'], hint: 'Debt repaid ÷ term loan at close.' },
        ],
      },
      ok: (v) => v('fcf').every((x) => x > 1) && v('ed').every((x) => x > 0) && v('tx').every((x) => x > 0),
    };
  };

  GEN.dcf = (r, o) => {
    const sector = r.pick(SECTORS);
    const name = company(r, sector);
    const Y = o.year || 2026;
    const gordon = r.chance(0.5);
    const rf = r.step(0.03, 0.05, 0.0025), bu = r.step(0.7, 1.15, 0.05), erp = r.step(0.045, 0.065, 0.0025);
    const kd = r.step(0.05, 0.08, 0.0025), tax = r.step(0.21, 0.27, 0.01), wd = r.step(0.15, 0.4, 0.05);
    const tg = r.step(0.015, 0.03, 0.0025), exitx = r.step(7, 12, 0.5);
    let rev = r.step(400, 2000, 10); const rev0 = rev;
    let m = r.step(0.1, 0.22, 0.005);
    const revs = [], ebit = [], da = [], capex = [], dnwc = [];
    for (let i = 0; i < 5; i++) {
      const prev = rev;
      rev = Math.round(rev * (1 + r.step(0.03, 0.12, 0.005)));
      m += r.step(0, 0.01, 0.005);
      revs.push(rev); ebit.push(Math.round(rev * m));
      da.push(Math.round(rev * r.float(0.03, 0.05))); capex.push(Math.round(rev * r.float(0.035, 0.06)));
      dnwc.push(Math.max(1, Math.round((rev - prev) * r.float(0.08, 0.15))));
    }
    const nd = rnd(rev0 * r.float(0.1, 0.6), 10), sh = r.step(50, 300, 5);
    const yrs = [1, 2, 3, 4, 5].map((i) => `${Y + i - 1}E`);
    return {
      def: {
        company: name,
        module: 'Valuation',
        title: `${name}: DCF`,
        brief: `Value ${name} from the ground up. Build the discount rate (CAPM, after-tax debt, weights), turn five years of forecasts into free cash flow, ` +
          `discount it, add a terminal value using ${gordon ? 'the Gordon growth method' : 'an exit multiple'}, and walk from enterprise value to a share price.`,
        learn: [
          'Debt makes shares riskier: levered beta = asset beta × (1 + (1 − tax) × D/E), where D/E = debt weight ÷ (1 − debt weight).',
          'Cost of equity = risk-free rate + levered beta × equity risk premium. After-tax cost of debt = cost of debt × (1 − tax).',
          'WACC = (1 − debt weight) × cost of equity + debt weight × after-tax cost of debt.',
          'Unlevered FCF = EBIT × (1 − tax) + D&A − capex − increase in NWC. Discount factor = 1 ÷ (1 + WACC) ^ year.',
          gordon ? 'Gordon growth terminal value = final FCF × (1 + g) ÷ (WACC − g).' : 'Exit multiple terminal value = final-year EBITDA × exit multiple.',
        ],
        rows: [
          { cols: ['Value'] },
          { sec: 'Discount rate' },
          { k: 'rf', l: 'Risk-free rate', f: '%', v: [rf] },
          { k: 'erp', l: 'Equity risk premium', f: '%', v: [erp] },
          { k: 'bu', l: 'Asset beta (as if no debt)', f: 'r2', v: [bu] },
          { k: 'kd', l: 'Pre-tax cost of debt', f: '%', v: [kd] },
          { k: 'tax', l: 'Tax rate', f: '%', v: [tax] },
          { k: 'wd', l: 'Debt / total capital', f: '%', v: [wd] },
          { k: 'beta', l: 'Levered beta', f: 'r2', v: ['?{bu}*(1+(1-{tax})*{wd}/(1-{wd}))'], hint: 'Asset beta × (1 + (1 − tax) × debt weight ÷ (1 − debt weight)).' },
          { k: 'ke', l: 'Cost of equity', f: '%', b: true, v: ['?{rf}+{beta}*{erp}'], hint: 'Risk-free rate + levered beta × equity risk premium.' },
          { k: 'kdat', l: 'After-tax cost of debt', f: '%', v: ['?{kd}*(1-{tax})'], hint: 'Cost of debt × (1 − tax rate).' },
          { k: 'wacc', l: 'WACC', f: '%', b: true, v: ['?(1-{wd})*{ke}+{wd}*{kdat}'], hint: '(1 − debt weight) × cost of equity + debt weight × after-tax cost of debt.' },
          gordon ? { k: 'tg', l: 'Terminal growth rate', f: '%', v: [tg] } : { k: 'exitx', l: 'Exit multiple (EV / EBITDA)', f: 'x', v: [exitx] },
          { k: 'nd', l: 'Net debt', v: [nd] },
          { k: 'sh', l: 'Shares outstanding (m)', f: 'n', v: [sh] },
          { cols: yrs },
          { sec: 'Free cash flow' },
          { k: 'yr', l: 'Discount period (years)', f: 'n', fixed: true, v: [1, 2, 3, 4, 5] },
          { k: 'rev', l: 'Revenue', v: revs },
          { k: 'ebit', l: 'EBIT', v: ebit },
          { k: 'nopat', l: 'NOPAT: EBIT × (1 − tax)', v: rep(5, '?{ebit}*(1-{tax@B})'), hint: 'EBIT × (1 − tax rate). Lock the tax rate with {$tax} before filling right.' },
          { k: 'da', l: 'Plus: D&A', v: da },
          { k: 'capex', l: 'Less: capex', v: capex },
          { k: 'dnwc', l: 'Less: increase in NWC', v: dnwc },
          { k: 'ufcf', l: 'Unlevered free cash flow', b: true, v: rep(5, '?{nopat}+{da}-{capex}-{dnwc}'), hint: 'NOPAT + D&A − capex − increase in NWC.' },
          ...(gordon ? [] : [{ k: 'ebitda', l: 'EBITDA', opt: true, v: rep(5, '?{ebit}+{da}'), hint: 'EBIT + D&A.' }]),
          { k: 'df', l: 'Discount factor', f: 'r4', v: rep(5, '?1/(1+{wacc@B})^{yr}'), hint: '1 ÷ (1 + WACC) ^ discount period. Anchor WACC with {$wacc}.' },
          { k: 'pv', l: 'Present value of FCF', v: rep(5, '?{ufcf}*{df}'), hint: 'Free cash flow × discount factor.' },
          { cols: ['Value'] },
          { sec: 'Valuation' },
          { k: 'spv', l: 'Sum of PV of FCF', v: ['?SUM({pv@B}:{pv@F})'], hint: 'SUM across the five present values.' },
          gordon
            ? { k: 'tv', l: `Terminal value at ${yrs[4]}`, v: ['?{ufcf@F}*(1+{tg@B})/({wacc@B}-{tg@B})'], hint: 'Final-year FCF × (1 + g) ÷ (WACC − g).' }
            : { k: 'tv', l: `Terminal value at ${yrs[4]}`, v: ['?{ebitda@F}*{exitx@B}'], hint: 'Final-year EBITDA × exit multiple.' },
          { k: 'pvtv', l: 'PV of terminal value', v: ['?{tv}*{df@F}'], hint: 'Terminal value × the final-year discount factor.' },
          { k: 'ev', l: 'Enterprise value', b: true, v: ['?{spv}+{pvtv}'], hint: 'Sum of PV of FCF + PV of terminal value.' },
          { k: 'eqv', l: 'Equity value', v: ['?{ev}-{nd}'], hint: 'Enterprise value − net debt.' },
          { k: 'pxs', l: 'Implied share price', f: 'px', b: true, v: ['?{eqv}/{sh}'], hint: 'Equity value ÷ shares.' },
          { k: 'tvp', l: 'Terminal value as % of EV', f: '%', v: ['?{pvtv}/{ev}'], hint: 'PV of terminal value ÷ enterprise value.' },
          gordon
            ? { k: 'imp', l: 'Cross-check: implied exit multiple', f: 'x', v: ['?{tv}/({ebit@F}+{da@F})'], hint: 'Terminal value ÷ final-year EBITDA. EBITDA = EBIT + D&A.' }
            : { k: 'imp', l: 'Cross-check: implied growth rate', f: '%', v: ['?({tv}*{wacc}-{ufcf@F})/({tv}+{ufcf@F})'], hint: 'Solve the Gordon formula for g: (TV × WACC − final FCF) ÷ (TV + final FCF).' },
        ],
      },
      ok: (v) => v('pxs')[0] > 1 && v('tvp')[0] > 0.45 && v('tvp')[0] < 0.9 && v('ufcf').every((x) => x > 0) && v('wacc')[0] < 0.14 && (gordon ? v('wacc')[0] - tg > 0.04 && v('imp')[0] > 4 && v('imp')[0] < 18 : v('imp')[0] > -0.02 && v('imp')[0] < 0.07),
    };
  };

  GEN.mna = (r, o) => {
    const sector = r.pick(SECTORS);
    const taken = new Set();
    const acq = company(r, sector, taken), tgt = company(r, sector, taken);
    const apx = r.step(30, 120, 0.5), ash = r.step(150, 800, 10);
    const ani = rnd((apx / r.float(12, 22)) * ash, 5);
    const tpx = r.step(10, 60, 0.5), tsh = r.step(40, 200, 5);
    const tni = rnd((tpx * tsh) / r.float(10, 30), 1);
    const prem = r.step(0.15, 0.4, 0.05), pstock = r.pick([0.25, 0.4, 0.5, 0.6, 0.75]);
    const kd = r.step(0.05, 0.085, 0.0025), tax = r.step(0.21, 0.27, 0.01);
    const syn = Math.max(5, rnd(tni * r.float(0.1, 0.4), 1));
    return {
      def: {
        company: tgt, acquirer: acq,
        module: 'Investment banking',
        title: `${acq} buys ${tgt}: accretion / dilution`,
        brief: `${acq} wants to buy ${tgt} at a ${Math.round(prem * 100)}% premium, paying ${Math.round(pstock * 100)}% in its own shares and the rest with new debt. ` +
          'Work out the pro forma earnings per share, whether the deal is accretive, and the synergies needed to break even.',
        learn: [
          'Offer price = target share price × (1 + premium). Purchase equity value = offer price × target shares.',
          'Stock consideration ÷ acquirer share price = new shares issued. The rest is funded with debt.',
          'Pro forma net income = acquirer NI + target NI + after-tax synergies − after-tax interest on new debt.',
          'Accretion = pro forma EPS ÷ standalone EPS − 1.',
        ],
        rows: [
          { cols: ['Value'] },
          { sec: acq },
          { k: 'apx', l: 'Share price', f: 'px', v: [apx] },
          { k: 'ash', l: 'Shares outstanding (m)', f: 'n', v: [ash] },
          { k: 'ani', l: 'Net income', v: [ani] },
          { sec: tgt },
          { k: 'tpx', l: 'Share price', f: 'px', v: [tpx] },
          { k: 'tsh', l: 'Shares outstanding (m)', f: 'n', v: [tsh] },
          { k: 'tni', l: 'Net income', v: [tni] },
          { sec: 'Deal terms' },
          { k: 'prem', l: 'Offer premium', f: '%', v: [prem] },
          { k: 'pstock', l: 'Paid in stock', f: '%', v: [pstock] },
          { k: 'kd', l: 'Interest rate on new debt', f: '%', v: [kd] },
          { k: 'tax', l: 'Tax rate', f: '%', v: [tax] },
          { k: 'syn', l: 'Pre-tax synergies', v: [syn] },
          { sec: 'Purchase price and funding' },
          { k: 'offer', l: 'Offer price per share', f: 'px', v: ['?{tpx}*(1+{prem})'], hint: 'Target share price × (1 + premium).' },
          { k: 'peq', l: 'Purchase equity value', b: true, v: ['?{offer}*{tsh}'], hint: 'Offer price × target shares.' },
          { k: 'pepaid', l: 'P / E paid', f: 'x', v: ['?{peq}/{tni}'], hint: 'Purchase equity value ÷ target net income.' },
          { k: 'stock', l: 'Paid in acquirer stock', v: ['?{peq}*{pstock}'], hint: 'Purchase equity value × % paid in stock.' },
          { k: 'newsh', l: 'New acquirer shares issued (m)', f: 'n', v: ['?{stock}/{apx}'], hint: 'Stock consideration ÷ acquirer share price.' },
          { k: 'debt', l: 'Funded with new debt', v: ['?{peq}-{stock}'], hint: 'Purchase equity value − stock consideration.' },
          { sec: 'Pro forma earnings' },
          { k: 'intat', l: 'After-tax interest on new debt', v: ['?{debt}*{kd}*(1-{tax})'], hint: 'New debt × interest rate × (1 − tax).' },
          { k: 'synat', l: 'After-tax synergies', opt: true, v: ['?{syn}*(1-{tax})'], hint: 'Synergies × (1 − tax).' },
          { k: 'pfni', l: 'Pro forma net income', b: true, v: ['?{ani}+{tni}+{synat}-{intat}'], hint: 'Acquirer NI + target NI + after-tax synergies − after-tax interest.' },
          { k: 'pfsh', l: 'Pro forma shares (m)', f: 'n', v: ['?{ash}+{newsh}'], hint: 'Acquirer shares + new shares issued.' },
          { k: 'own', l: 'Share owned by target holders', f: '%', v: ['?{newsh}/{pfsh}'], hint: 'New shares issued ÷ pro forma shares.' },
          { k: 'aeps', l: 'Acquirer standalone EPS', f: 'px', opt: true, v: ['?{ani}/{ash}'], hint: 'Acquirer net income ÷ acquirer shares.' },
          { k: 'pfeps', l: 'Pro forma EPS', f: 'px', b: true, v: ['?{pfni}/{pfsh}'], hint: 'Pro forma net income ÷ pro forma shares.' },
          { k: 'acc', l: 'Accretion / (dilution)', f: '%', b: true, v: ['?{pfeps}/{aeps}-1'], hint: 'Pro forma EPS ÷ standalone EPS − 1.' },
          { k: 'be', l: 'Pre-tax synergies to break even', v: ['?({aeps}*{pfsh}-{ani}-{tni}+{intat})/(1-{tax})'],
            hint: 'Find the synergies that make pro forma EPS equal standalone EPS: (standalone EPS × pro forma shares − acquirer NI − target NI + after-tax interest) ÷ (1 − tax).' },
        ],
      },
      ok: (v) => v('pfeps')[0] > 0 && Math.abs(v('acc')[0]) < 0.3,
    };
  };

  GEN.lbo = (r, o) => {
    const sector = r.pick(SECTORS);
    const name = company(r, sector);
    const e0 = r.step(60, 250, 5), entx = r.step(7, 11.5, 0.5), levS = r.step(3, 4.5, 0.25), levN = r.step(1, 2, 0.25);
    const feep = r.step(0.015, 0.03, 0.0025), rateS = r.step(0.065, 0.095, 0.0025), rateN = r.step(0.09, 0.125, 0.0025);
    const tax = r.step(0.21, 0.28, 0.01), exitx = entx + r.pick([-1, -0.5, 0, 0.5, 1]);
    const ebitda = []; let e = e0;
    for (let i = 0; i < 5; i++) { e *= 1 + r.step(0.03, 0.1, 0.005); ebitda.push(Math.round(e)); }
    const pct = (lo, hi) => ebitda.map((x) => Math.round(x * r.float(lo, hi)));
    const da = pct(0.12, 0.18), capex = pct(0.13, 0.2), dnwc = pct(0.02, 0.05);
    return {
      def: {
        company: name,
        module: 'Private equity',
        title: `${name}: leveraged buyout`,
        brief: `A sponsor is buying ${name} at ${entx.toFixed(1)}x EBITDA with two layers of debt: senior debt that sweeps all spare cash, and notes that sit there collecting interest. ` +
          'Size the deal, run the debt schedule, and work out the sponsor’s return at exit.',
        learn: [
          'Uses = purchase price + fees. Sponsor equity is the plug: uses − senior debt − notes.',
          'Interest on each layer is charged on what is owed at the start of the year. The notes never amortise.',
          'Only the senior debt is swept: paydown = MIN(free cash flow, opening senior debt).',
          'Exit equity = exit EV − senior debt − notes. IRR = MOIC ^ (1 ÷ years) − 1.',
          'The gain splits into EBITDA growth, a change in multiple and debt paid down, less the fees.',
        ],
        rows: [
          { cols: ['Value'] },
          { sec: 'Transaction assumptions' },
          { k: 'e0', l: 'LTM EBITDA', v: [e0] },
          { k: 'entx', l: 'Entry multiple (EV / EBITDA)', f: 'x', v: [entx] },
          { k: 'feep', l: 'Fees (% of purchase EV)', f: '%', v: [feep] },
          { k: 'levS', l: 'Senior debt (x EBITDA)', f: 'x2', v: [levS] },
          { k: 'levN', l: 'Notes (x EBITDA)', f: 'x2', v: [levN] },
          { k: 'rateS', l: 'Senior interest rate', f: '%', v: [rateS] },
          { k: 'rateN', l: 'Notes coupon', f: '%', v: [rateN] },
          { k: 'tax', l: 'Tax rate', f: '%', v: [tax] },
          { k: 'exitx', l: 'Exit multiple (EV / EBITDA)', f: 'x', v: [exitx] },
          { k: 'hold', l: 'Holding period (years)', f: 'n', fixed: true, v: [5] },
          { sec: 'Sources and uses' },
          { k: 'pev', l: 'Purchase enterprise value', v: ['?{e0}*{entx}'], hint: 'LTM EBITDA × entry multiple.' },
          { k: 'fees', l: 'Fees', opt: true, v: ['?{pev}*{feep}'], hint: 'Purchase EV × fee %.' },
          { k: 'uses', l: 'Total uses', b: true, v: ['?{pev}+{fees}'], hint: 'Purchase EV + fees.' },
          { k: 'sdebt', l: 'Senior debt raised', v: ['?{e0}*{levS}'], hint: 'LTM EBITDA × senior multiple.' },
          { k: 'notes', l: 'Notes raised', v: ['?{e0}*{levN}'], hint: 'LTM EBITDA × notes multiple.' },
          { k: 'speq', l: 'Sponsor equity', b: true, v: ['?{uses}-{sdebt}-{notes}'], hint: 'Total uses − senior debt − notes.' },
          { cols: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5'] },
          { sec: 'Operations' },
          { k: 'ebitda', l: 'EBITDA', v: ebitda },
          { k: 'da', l: 'D&A', v: da },
          { k: 'capex', l: 'Capex', v: capex },
          { k: 'dnwc', l: 'Increase in NWC', v: dnwc },
          { sec: 'Debt schedule' },
          { k: 'bd', l: 'Opening senior debt', v: ['?{sdebt@B}', ...rep(4, '?{ed<}')], hint: 'Year 1 opens with the senior debt raised. Later years open with last year’s closing balance.' },
          { k: 'ints', l: 'Senior interest', v: rep(5, '?{bd}*{rateS@B}'), hint: 'Opening senior debt × senior rate ({$rateS}).' },
          { k: 'intn', l: 'Notes interest', opt: true, v: rep(5, '?{notes@B}*{rateN@B}'), hint: 'Notes × coupon. Both live in column B, so anchor both.' },
          { k: 'tx', l: 'Cash taxes', v: rep(5, '?({ebitda}-{da}-{ints}-{intn})*{tax@B}'), hint: '(EBITDA − D&A − senior interest − notes interest) × tax rate.' },
          { k: 'fcf', l: 'Free cash flow for paydown', b: true, v: rep(5, '?{ebitda}-{ints}-{intn}-{tx}-{capex}-{dnwc}'),
            hint: 'EBITDA − both interest lines − taxes − capex − increase in NWC.' },
          { k: 'pay', l: 'Senior paydown', v: rep(5, '?MIN({fcf},{bd})'), hint: 'MIN(free cash flow, opening senior debt).' },
          { k: 'ed', l: 'Closing senior debt', b: true, v: rep(5, '?{bd}-{pay}'), hint: 'Opening − paydown.' },
          { cols: ['Value'] },
          { sec: 'Returns' },
          { k: 'xev', l: 'Exit enterprise value', v: ['?{ebitda@F}*{exitx}'], hint: 'Year 5 EBITDA × exit multiple.' },
          { k: 'xnd', l: 'Debt at exit (senior + notes)', v: ['?{ed@F}+{notes}'], hint: 'Year 5 closing senior debt + notes.' },
          { k: 'xeq', l: 'Exit equity value', v: ['?{xev}-{xnd}'], hint: 'Exit EV − debt at exit.' },
          { k: 'moic', l: 'MOIC', f: 'x2', b: true, v: ['?{xeq}/{speq}'], hint: 'Exit equity ÷ sponsor equity.' },
          { k: 'irr', l: 'IRR', f: '%', b: true, v: ['?{moic}^(1/{hold})-1'], hint: 'MOIC ^ (1 ÷ holding period) − 1.' },
          { sec: 'Where the money came from' },
          { k: 'vg', l: 'From EBITDA growth', v: ['?({ebitda@F}-{e0})*{entx}'], hint: '(Year 5 EBITDA − LTM EBITDA) × entry multiple.' },
          { k: 'vm', l: 'From a change in multiple', v: ['?({exitx}-{entx})*{ebitda@F}'], hint: '(Exit multiple − entry multiple) × Year 5 EBITDA. Zero if the multiple didn’t move.' },
          { k: 'vd', l: 'From paying down debt', v: ['?{sdebt}+{notes}-{xnd}'], hint: 'Senior debt raised + notes raised − debt at exit.' },
          { k: 'vc', l: 'Check: adds up to the gain (0)', f: 'chk', v: ['?{vg}+{vm}+{vd}-{fees}-({xeq}-{speq})'], hint: 'Growth + multiple + debt paydown − fees − (exit equity − sponsor equity). It must be zero.' },
        ],
      },
      ok: (v) => v('speq')[0] > 10 && v('ed').every((x) => x > 0) && v('tx').every((x) => x > 0) && v('fcf').every((x) => x > 1) && v('irr')[0] > 0.05 && v('irr')[0] < 0.45,
    };
  };

  GEN.three = (r, o) => {
    const sector = r.pick(SECTORS);
    const name = o.company || company(r, sector);
    const Y = o.year || 2026;
    const divs = r.chance(0.6);
    const g = [r.step(0.04, 0.1, 0.005), r.step(0.03, 0.09, 0.005), r.step(0.03, 0.08, 0.005)];
    const cogsp = r.step(0.52, 0.64, 0.01), sgap = r.step(0.12, 0.2, 0.005), dap = r.step(0.035, 0.055, 0.005);
    const rate = r.step(0.05, 0.08, 0.0025), tax = r.step(0.21, 0.27, 0.01);
    const arp = r.step(0.09, 0.15, 0.005), invp = r.step(0.1, 0.16, 0.005), app = r.step(0.08, 0.13, 0.005), capp = r.step(0.04, 0.065, 0.005);
    const rev0 = r.step(800, 2500, 10);
    const cogs0 = Math.round(rev0 * cogsp), sga0 = Math.round(rev0 * sgap), da0 = Math.round(rev0 * dap);
    const cash0 = rnd(rev0 * r.float(0.06, 0.14), 5), ar0 = Math.round(rev0 * arp), inv0 = Math.round(cogs0 * invp);
    const ppe0 = rnd(rev0 * r.float(0.3, 0.5), 5), ap0 = Math.round(cogs0 * app), debt0 = rnd(rev0 * r.float(0.2, 0.45), 10);
    const eq0 = cash0 + ar0 + inv0 + ppe0 - ap0 - debt0;
    const int0 = Math.round(debt0 * rate), tax0 = Math.round((rev0 - cogs0 - sga0 - da0 - int0) * tax);
    const repay = rnd(debt0 * r.float(0.04, 0.12), 5), payout = r.step(0.2, 0.5, 0.05);
    const yrs = [`${Y - 1}A`, `${Y}E`, `${Y + 1}E`, `${Y + 2}E`];
    const f3 = (s) => [null, ...rep(3, s)];
    return {
      def: {
        company: name,
        module: 'The full model',
        title: `${name}: three-statement model`,
        brief: `The full ${name} model, linked: forecast the income statement, roll the balance sheet forward, build the cash flow statement` +
          `${divs ? ' (with dividends)' : ''}, and finish with a balance check of zero in every year.`,
        learn: [
          'Interest is charged on last year’s debt, so nothing goes circular.',
          'Working capital: more receivables or inventory uses cash; more payables provides it.',
          'PP&E rolls forward: prior PP&E + capex − D&A. Cash rolls forward: prior cash + net change in cash.',
          divs ? 'Equity rolls forward: prior equity + net income − dividends.' : 'Equity rolls forward: prior equity + net income.',
        ],
        rows: [
          { cols: yrs },
          { sec: 'Assumptions' },
          { k: 'g', l: 'Revenue growth', f: '%', v: [null, ...g] },
          { k: 'cogsp', l: 'COGS % of revenue', f: '%', v: [null, ...rep(3, cogsp)] },
          { k: 'sgap', l: 'SG&A % of revenue', f: '%', v: [null, ...rep(3, sgap)] },
          { k: 'dap', l: 'D&A % of revenue', f: '%', v: [null, ...rep(3, dap)] },
          { k: 'rate', l: 'Interest rate on opening debt', f: '%', v: [null, ...rep(3, rate)] },
          { k: 'tax', l: 'Tax rate', f: '%', v: [null, ...rep(3, tax)] },
          { k: 'arp', l: 'Receivables % of revenue', f: '%', v: [null, ...rep(3, arp)] },
          { k: 'invp', l: 'Inventory % of COGS', f: '%', v: [null, ...rep(3, invp)] },
          { k: 'app', l: 'Payables % of COGS', f: '%', v: [null, ...rep(3, app)] },
          { k: 'capp', l: 'Capex % of revenue', f: '%', v: [null, ...rep(3, capp)] },
          { k: 'repay', l: 'Debt repayment', v: [null, ...rep(3, repay)] },
          ...(divs ? [{ k: 'payout', l: 'Dividend payout ratio', f: '%', v: [null, ...rep(3, payout)] }] : []),
          { sec: 'Income statement' },
          { k: 'rev', l: 'Revenue', b: true, v: [rev0, ...rep(3, '?{rev<}*(1+{g})')], hint: 'Prior-year revenue × (1 + growth).' },
          { k: 'cogs', l: 'Cost of goods sold', v: [cogs0, ...rep(3, '?{rev}*{cogsp}')], hint: 'Revenue × COGS %.' },
          { k: 'sga', l: 'SG&A', opt: true, v: [sga0, ...rep(3, '?{rev}*{sgap}')], hint: 'Revenue × SG&A %.' },
          { k: 'da', l: 'Depreciation & amortisation', opt: true, v: [da0, ...rep(3, '?{rev}*{dap}')], hint: 'Revenue × D&A %.' },
          { k: 'ebit', l: 'EBIT', b: true, v: ['={rev}-{cogs}-{sga}-{da}', ...rep(3, '?{rev}-{cogs}-{sga}-{da}')], hint: 'Revenue − COGS − SG&A − D&A.' },
          { k: 'int', l: 'Interest expense', v: [int0, ...rep(3, '?{debt<}*{rate}')], hint: 'Last year’s debt (on the balance sheet) × interest rate.' },
          { k: 'taxes', l: 'Income taxes', v: [tax0, ...rep(3, '?({ebit}-{int})*{tax}')], hint: '(EBIT − interest) × tax rate.' },
          { k: 'ni', l: 'Net income', b: true, v: ['={ebit}-{int}-{taxes}', ...rep(3, '?{ebit}-{int}-{taxes}')], hint: 'EBIT − interest − taxes.' },
          { sec: 'Balance sheet' },
          { k: 'cash', l: 'Cash', v: [cash0, ...rep(3, '?{cash<}+{netcf}')], hint: 'Prior cash + net change in cash (bottom of the cash flow statement).' },
          { k: 'ar', l: 'Accounts receivable', v: [ar0, ...rep(3, '?{rev}*{arp}')], hint: 'Revenue × receivables %.' },
          { k: 'inv', l: 'Inventory', v: [inv0, ...rep(3, '?{cogs}*{invp}')], hint: 'COGS × inventory %.' },
          { k: 'ppe', l: 'PP&E, net', v: [ppe0, ...rep(3, '?{ppe<}-{ccapex}-{da}')], hint: 'Prior PP&E + capex − D&A. Capex is negative on the cash flow statement, so subtract it.' },
          { k: 'ta', l: 'Total assets', b: true, v: rep(4, '?SUM({cash}:{ppe})'), hint: 'SUM of cash through PP&E.' },
          { k: 'ap', l: 'Accounts payable', v: [ap0, ...rep(3, '?{cogs}*{app}')], hint: 'COGS × payables %.' },
          { k: 'debt', l: 'Debt', v: [debt0, ...rep(3, '?{debt<}+{cdebt}')], hint: 'Prior debt + the debt line on the cash flow statement (negative when repaid).' },
          { k: 'eq', l: 'Shareholders’ equity', v: [eq0, ...rep(3, divs ? '?{eq<}+{ni}+{cdiv}' : '?{eq<}+{ni}')],
            hint: divs ? 'Prior equity + net income + dividends paid (a negative number on the cash flow statement).' : 'Prior equity + net income.' },
          { k: 'tle', l: 'Total liabilities & equity', b: true, v: rep(4, '?SUM({ap}:{eq})'), hint: 'SUM of payables through equity.' },
          { k: 'chk', l: 'Balance check (should be 0)', f: 'chk', v: rep(4, '?{ta}-{tle}'), hint: 'Total assets − total liabilities & equity.' },
          { sec: 'Cash flow statement' },
          { k: 'cni', l: 'Net income', opt: true, v: f3('?{ni}'), hint: 'Link to net income.' },
          { k: 'cda', l: 'Plus: D&A', opt: true, v: f3('?{da}'), hint: 'Link to D&A. It is non-cash, so it is added back.' },
          { k: 'car', l: '(Increase) / decrease in receivables', v: f3('?{ar<}-{ar}'), hint: 'Prior receivables − current receivables.' },
          { k: 'cinv', l: '(Increase) / decrease in inventory', v: f3('?{inv<}-{inv}'), hint: 'Prior inventory − current inventory.' },
          { k: 'cap', l: 'Increase / (decrease) in payables', v: f3('?{ap}-{ap<}'), hint: 'Current payables − prior payables.' },
          { k: 'cfo', l: 'Cash from operations', b: true, v: f3('?SUM({cni}:{cap})'), hint: 'SUM of the five lines above.' },
          { k: 'ccapex', l: 'Capital expenditures', v: f3('?-{rev}*{capp}'), hint: 'Revenue × capex %, as a negative number.' },
          { k: 'cdebt', l: 'Debt repayment', v: f3('?-{repay}'), hint: 'The repayment assumption, as a negative number.' },
          ...(divs ? [{ k: 'cdiv', l: 'Dividends paid', v: f3('?-{ni}*{payout}'), hint: 'Net income × payout ratio, as a negative number.' }] : []),
          { k: 'cff', l: 'Cash from financing', b: true, opt: true, v: f3(divs ? '?{cdebt}+{cdiv}' : '?{cdebt}'), hint: divs ? 'Debt repayment + dividends.' : 'Just the debt repayment.' },
          { k: 'netcf', l: 'Net change in cash', b: true, v: f3('?{cfo}+{ccapex}+{cff}'), hint: 'Operations + capex + financing.' },
        ],
      },
      ok: (v) => eq0 > 50 && v('cash').every((x) => x > 5) && v('ni').every((x) => x > 0),
    };
  };

  GEN.fx = (r) => {
    const sector = r.pick(SECTORS);
    const name = company(r, sector);
    // [label, quoted as foreign currency per dollar?, low, high, rounding]
    const OTHERS = [['Japan (JPY)', 1, 135, 158, 0.1], ['Singapore (SGD)', 1, 1.29, 1.38, 0.01], ['UK (GBP)', 0, 1.21, 1.35, 0.01],
      ['Eurozone (EUR)', 0, 1.03, 1.17, 0.01], ['Australia (AUD)', 0, 0.62, 0.72, 0.01]];
    const units = [['Hong Kong (HKD)', 1, 7.75, 7.85, 0.01], ...r.shuffle(OTHERS).slice(0, 3)];
    const q0 = [], q1 = [], r0 = [], r1 = [], c1 = [];
    for (const [, per, lo, hi, st] of units) {
      const a = r.step(lo, hi, st), b = r.step(lo, hi, st), local = (usd) => { const x = per ? usd * a : usd / a; return rnd(x, x > 2000 ? 10 : 1); };
      const size = r.float(40, 220), grow = r.float(0.97, 1.14), rev = local(size * grow);
      q0.push(a); q1.push(b); r0.push(local(size)); r1.push(rev); c1.push(rnd(rev * r.float(0.7, 0.88), rev > 2000 ? 10 : 1));
    }
    const f4 = (s) => rep(4, s);
    const flip = 'If the flag is 1, the quote is foreign currency per dollar, so use 1 ÷ rate. If it is 0, the rate is already in dollars: use it as it is. IF does both.';
    return {
      def: {
        company: name, sector: sector.name,
        module: 'International finance',
        title: `${name}: currency consolidation`,
        brief: `${name} sells in four currencies and reports in US dollars. Turn every exchange rate the same way round, translate the results, ` +
          'and split the growth into what the business did and what the currencies did.',
        learn: [
          'Some rates are quoted as foreign currency per dollar (HKD, JPY, SGD): divide by them. Others are dollars per unit (GBP, EUR, AUD): multiply.',
          'Constant-currency revenue uses this year’s sales at last year’s rates.',
          'Currency effect = reported growth − constant-currency growth.',
          'A hedge covers part of the exposure. You keep the loss on the rest.',
        ],
        rows: [
          { cols: units.map((u) => u[0]) },
          { sec: 'Exchange rates, as quoted' },
          { k: 'q0', l: 'Last year’s rate', f: 'r2', v: q0 },
          { k: 'q1', l: 'This year’s rate', f: 'r2', v: q1 },
          { k: 'per', l: 'Foreign per dollar? (1 yes, 0 no)', f: 'n', fixed: true, v: units.map((u) => u[1]) },
          { sec: 'Local results (millions)' },
          { k: 'r0', l: 'Local revenue, last year', f: 'n', v: r0 },
          { k: 'r1', l: 'Local revenue, this year', f: 'n', v: r1 },
          { k: 'c1', l: 'Local costs, this year', f: 'n', v: c1 },
          { sec: 'Every rate in dollars per unit' },
          { k: 'u0', l: 'Dollars per unit, last year', f: 'r4', v: f4('?IF({per}=1,1/{q0},{q0})'), hint: flip },
          { k: 'u1', l: 'Dollars per unit, this year', f: 'r4', v: f4('?IF({per}=1,1/{q1},{q1})'), hint: flip },
          { sec: 'In US dollars ($ millions)' },
          { k: 'd0', l: 'Revenue last year', opt: true, v: f4('?{r0}*{u0}'), hint: 'Last year’s local revenue × last year’s dollars per unit.' },
          { k: 'd1', l: 'Revenue this year', b: true, v: f4('?{r1}*{u1}'), hint: 'This year’s local revenue × this year’s dollars per unit.' },
          { k: 'dc', l: 'Costs this year', opt: true, v: f4('?{c1}*{u1}'), hint: 'This year’s local costs × this year’s dollars per unit.' },
          { k: 'dp', l: 'Operating profit', b: true, v: f4('?{d1}-{dc}'), hint: 'Revenue this year − costs this year, both in dollars.' },
          { sec: 'What the currencies did' },
          { k: 'cc', l: 'Revenue at last year’s rates', v: f4('?{r1}*{u0}'), hint: 'This year’s local revenue × last year’s dollars per unit.' },
          { k: 'fx', l: 'Currency gain / (loss)', v: f4('?{d1}-{cc}'), hint: 'Revenue this year − revenue at last year’s rates.' },
          { cols: ['Value'] },
          { sec: 'Group' },
          { k: 't0', l: 'Group revenue, last year', v: ['?SUM({d0@B}:{d0@E})'], hint: 'SUM of last year’s dollar revenue.' },
          { k: 't1', l: 'Group revenue, this year', v: ['?SUM({d1@B}:{d1@E})'], hint: 'SUM of this year’s dollar revenue.' },
          { k: 'tp', l: 'Group operating profit', b: true, v: ['?SUM({dp@B}:{dp@E})'], hint: 'SUM of operating profit in dollars.' },
          { k: 'gr', l: 'Reported growth', f: '%', v: ['?{t1}/{t0}-1'], hint: 'This year ÷ last year − 1.' },
          { k: 'ccg', l: 'Constant-currency growth', f: '%', b: true, v: ['?SUM({cc@B}:{cc@E})/{t0}-1'], hint: 'SUM of revenue at last year’s rates ÷ last year’s group revenue − 1.' },
          { k: 'fxe', l: 'Growth from currencies', f: '%', v: ['?{gr}-{ccg}'], hint: 'Reported growth − constant-currency growth.' },
          { sec: 'If every currency falls' },
          { k: 'shock', l: 'Fall against the dollar', f: '%', v: [r.step(0.05, 0.2, 0.01)] },
          { k: 'hedge', l: 'Share of profit hedged', f: '%', v: [r.step(0.3, 0.8, 0.05)] },
          { k: 'raw', l: 'Profit lost with no hedge', v: ['?{tp}*{shock}'], hint: 'Group operating profit × the fall.' },
          { k: 'net', l: 'Profit lost after the hedge', b: true, v: ['?{raw}*(1-{hedge})'], hint: 'The loss with no hedge × the share that is not hedged.' },
        ],
      },
      ok: (v) => v('tp')[0] > 10 && Math.abs(v('fxe')[0]) > 0.003 && v('ccg')[0] > 0,
    };
  };

  GEN.fund = (r) => {
    const name = `${r.pick(PLACES)} Capital`;
    const taken = new Set(), n = 5;
    const sides = [1, ...r.shuffle([1, 1, -1, -1])];
    const pos = sides.map((side, i) => {
      const p0 = r.step(12, 160, 0.5), good = r.chance(0.72), move = r.float(0.03, 0.28) * (good ? side : -side);
      return [`p${i + 1}`, company(r, r.pick(SECTORS), taken), side, r.step(0.5, 6, 0.1), p0, Math.max(2, rnd(p0 * (1 + move), 0.25))];
    });
    const gross = pos.reduce((a, p) => a + p[3] * p[5], 0);
    const nav = Math.max(50, rnd(gross / r.float(1.1, 1.9), 10)), hwm = rnd(nav * r.float(1, 1.04), 1);
    const pnl = pos.reduce((a, p) => a + p[2] * p[3] * (p[5] - p[4]), 0);
    return {
      def: {
        company: name,
        module: 'Hedge fund',
        title: `${name}: positions and fees`,
        brief: `${name} owns some shares (long) and has bet against others (short). Work out each position’s size and profit, the fund’s total exposure, ` +
          'and what investors have left after the manager’s two fees.',
        learn: [
          'A long makes money when the price rises. A short makes money when it falls. The +1 / −1 flag handles both.',
          'Gross exposure adds every position. Net exposure takes shorts away from longs.',
          'The performance fee is only charged above the high-water mark, the most the fund has ever been worth.',
        ],
        colKeys: { side: 'B', sh: 'C', p0: 'D', p1: 'E', size: 'F', net: 'G', pnl: 'H' },
        colFmt: { B: 'flag', C: 'r2', D: 'px', E: 'px' },
        rows: [
          { cols: ['Long 1, short −1', 'Shares (m)', 'Entry price', 'Price now', 'Size ($m)', 'Net exposure', 'Profit / (loss)'] },
          { sec: 'Positions' },
          ...pos.map(([k, l, side, sh, p0, p1]) => ({
            k, l, fixed: [1], v: [side, sh, p0, p1, '?[sh]*[p1]', '?[side]*[size]', '?[side]*[sh]*([p1]-[p0])'],
            hint: 'Size = shares × price now. Net exposure = flag × size. Profit = flag × shares × (price now − entry price).',
          })),
          { k: 'tot', l: 'Total', b: true, v: [null, null, null, null, ...['size', 'net', 'pnl'].map((c) => `?SUM([${c}@p1]:[${c}@p${n}])`)], hint: 'SUM of the column above.' },
          { cols: ['Value'] },
          { sec: 'The fund ($ millions)' },
          { k: 'nav', l: 'Fund value at start', v: [nav] },
          { k: 'hwm', l: 'High-water mark', v: [hwm] },
          { k: 'mf', l: 'Management fee', f: '%', v: [r.pick([0.015, 0.02, 0.02])] },
          { k: 'pf', l: 'Performance fee', f: '%', v: [r.pick([0.15, 0.2, 0.2])] },
          { sec: 'Risk' },
          { k: 'gx', l: 'Gross exposure / fund value', f: '%', v: ['?[size@tot]/{nav}'], hint: 'Total size ÷ fund value at start.' },
          { k: 'nx', l: 'Net exposure / fund value', f: '%', v: ['?[net@tot]/{nav}'], hint: 'Total net exposure ÷ fund value at start.' },
          { sec: 'What the manager takes' },
          { k: 'mfee', l: 'Management fee charged', v: ['?{nav}*{mf}'], hint: 'Fund value at start × management fee.' },
          { k: 'pre', l: 'Value before performance fee', v: ['?{nav}+[pnl@tot]-{mfee}'], hint: 'Fund value at start + total profit − management fee charged.' },
          { k: 'pfee', l: 'Performance fee charged', v: ['?MAX({pre}-{hwm},0)*{pf}'], hint: 'Only the part above the high-water mark, never less than 0: MAX(value − mark, 0) × performance fee.' },
          { k: 'end', l: 'Fund value at end', b: true, v: ['?{pre}-{pfee}'], hint: 'Value before performance fee − performance fee charged.' },
          { sec: 'Returns' },
          { k: 'gret', l: 'Return before fees', f: '%', v: ['?[pnl@tot]/{nav}'], hint: 'Total profit ÷ fund value at start.' },
          { k: 'nret', l: 'Return investors keep', f: '%', b: true, v: ['?{end}/{nav}-1'], hint: 'Fund value at end ÷ fund value at start − 1.' },
          { k: 'drag', l: 'Return lost to fees', f: '%', v: ['?{gret}-{nret}'], hint: 'Return before fees − return investors keep.' },
        ],
      },
      ok: (v) => pnl / nav > 0.06 && pnl / nav < 0.4 && v('pfee')[0] > 0.5 && v('nx')[0] > 0.05,
    };
  };

  // ---------- building a puzzle ----------
  // Turn some optional rows into pre-built formulas so each day's puzzle has a different shape.
  function prebuild(rows, r, p) {
    for (const row of rows) {
      if (!row.opt) continue;
      if (r.chance(p)) row.v = row.v.map((s) => (typeof s === 'string' && s[0] === '?' ? '=' + s.slice(1) : s));
    }
  }
  function parFor(sheet) {
    const rows = sheet.meta.filter((m) => m && m.type === 'row' && m.targets.length).length;
    return Math.round((30 + 18 * rows + 2.5 * sheet.targets.length) / 10) * 10;
  }
  function generate(kind, seed, o = {}) {
    const r = rng(`${kind}:${seed}`);
    for (let attempt = 0; attempt < 80; attempt++) {
      const { def, ok } = GEN[kind](r, o);
      const sheet = MC.buildLevel({ id: kind, ...def });
      const get = MC.makeGetter(sheet, { mode: 'ref' });
      const v = (k) => {
        const rr = sheet.rowOf[k], out = [];
        for (let cc = 1; cc < sheet.ncols; cc++) { const x = get(rr, cc); if (typeof x === 'number') out.push(x); }
        return out;
      };
      const numeric = sheet.targets.every((k) => { const c = sheet.cells.get(k); const x = get(c.r, c.c); return typeof x === 'number' && isFinite(x); });
      if (!numeric || !ok(v)) continue;
      prebuild(def.rows, r, o.prebuilt === undefined ? 0.4 : o.prebuilt);
      def.id = `${kind}-${seed}`;
      def.kind = kind;
      def.seed = seed;
      def.par = parFor(MC.buildLevel(def));
      return def;
    }
    throw new Error(`Could not generate a ${kind} puzzle for ${seed}`);
  }

  // ---------- daily speedrun ----------
  const KINDS = ['startup', 'comps', 'credit', 'dcf', 'mna', 'lbo', 'three', 'fx', 'fund', 'trust'];
  const KIND_NAMES = {
    startup: 'Burn and runway', comps: 'Trading comps', credit: 'Debt schedule', dcf: 'DCF', mna: 'Accretion / dilution',
    lbo: 'LBO', three: 'Three-statement model', fx: 'Currency consolidation', fund: 'Hedge fund fees', trust: 'Family trust',
  };
  // Seven different models each week. FX, hedge funds and the trust joined in week 5; earlier weeks keep the puzzles people played.
  function dailyKind(ds) {
    const i = dayIndex(ds);
    const week = Math.floor(i / 7);
    return rng(`week:${week}`).shuffle(week < 5 ? KINDS.slice(0, 7) : KINDS)[((i % 7) + 7) % 7];
  }
  // scripts/daily.js publishes one checked file per day; attempt > 0 gives it another model if the first is unsound.
  function makeDaily(ds, attempt = 0) {
    const kind = dailyKind(ds);
    const year = +ds.slice(0, 4);
    const def = generate(kind, `daily:${ds}${attempt ? ':' + attempt : ''}`, { year, periods: 6, prebuilt: 0.3 });
    def.id = `daily-${ds}`;
    def.module = `Daily #${dayIndex(ds) + 1}`;
    return def;
  }
  const dailyCache = new Map();
  function daily(ds) {
    if (!dailyCache.has(ds)) dailyCache.set(ds, makeDaily(ds));
    return dailyCache.get(ds);
  }
  // Fetch the published model for a day. Offline, missing or slow: the browser builds its own.
  const fetched = new Map();
  function loadDaily(ds) {
    if (!fetched.has(ds)) fetched.set(ds, (async () => {
      try {
        const res = await fetch(`daily/${ds}.json`, { signal: AbortSignal.timeout(2500) });
        const def = res.ok && await res.json();
        if (def && def.id === `daily-${ds}` && MC.buildLevel(def).targets.length) dailyCache.set(ds, def);
      } catch (e) { /* use the built-in one */ }
    })());
    return fetched.get(ds);
  }

  Object.assign(MC, { rng, hashStr, todayStr, dayIndex, addDays, generate, daily, makeDaily, loadDaily, dailyKind, KINDS, KIND_NAMES, GEN });
})(typeof globalThis !== 'undefined' ? globalThis : window);

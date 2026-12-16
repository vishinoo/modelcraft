/* MODELCRAFT training: small guided models taught by Victor Ledger, your boss at Silvergirl.
   The last lesson, for the fight against Victor himself, is your own notebook.
   Same row format as gen.js. Each step is one of
     { say }                a talking point, press Next
     { say, do: 'rev@B' }   build one cell
     { say, do: 'rev' }     finish every yellow cell in the row (several rows: 'rev cogs')
   In say: {rev@B} becomes that cell's address, `code` is shown as a formula. */
(function (G) {
  const MC = G.MC;
  const rep = (n, x) => Array(n).fill(x);
  const M3 = ['Jan', 'Feb', 'Mar'], Y3 = ['Year 1', 'Year 2', 'Year 3'];

  const lessons = {
    basics: {
      title: 'Your first model', learned: ['Start with =, then click cells', 'Fill right copies a formula', 'Never type a number into a yellow cell'],
      rows: [
        { cols: M3 },
        { sec: 'Lobby coffee cart' },
        { k: 'cups', l: 'Cups sold', f: 'n', v: [400, 450, 520] },
        { k: 'price', l: 'Price per cup', f: 'px', v: [4, 4, 4.5] },
        { k: 'cost', l: 'Cost per cup', f: 'px', v: [1.5, 1.5, 1.6] },
        { sec: 'Profit' },
        { k: 'rev', l: 'Revenue', b: true, v: rep(3, '?{cups}*{price}') },
        { k: 'cogs', l: 'Cost of coffee', v: rep(3, '?{cups}*{cost}') },
        { k: 'gp', l: 'Gross profit', b: true, v: rep(3, '?{rev}-{cogs}') },
        { k: 'gm', l: 'Gross margin', f: '%', v: rep(3, '?{gp}/{rev}') },
        { cols: ['Total'] },
        { k: 'tot', l: 'Profit for the quarter', b: true, v: ['?SUM({gp@B}:{gp@D})'] },
      ],
      steps: [
        { say: 'This is a model. Blue numbers are facts we were given. Leave them alone. Yellow cells are your job: each one needs a formula.' },
        { do: 'rev@B', say: 'Revenue is cups sold times price. {rev@B} is already selected. Type `=`, click {cups@B}, type `*`, click {price@B}, then press Enter.' },
        { do: 'rev', say: 'February and March work the same way, so don’t retype it. Click {rev@B}, drag across to {rev@D}, then press Fill right. The references slide along for you.' },
        { say: 'Why not just type 1,600? Because numbers change. When the price moves, a formula moves with it and a typed number is wrong. Type a number in a yellow cell and I’ll know. I always know.' },
        { do: 'cogs', say: 'Now the cost of the coffee: cups times cost per cup. Build January in {cogs@B}, then fill right.' },
        { do: 'gp', say: 'Gross profit is what’s left: revenue minus cost. `={rev@B}-{cogs@B}`, then fill right.' },
        { do: 'gm', say: 'Margin is profit as a share of revenue. Divide gross profit by revenue. For division, use `/`.' },
        { do: 'tot', say: 'Last one. Add up the three months with SUM. Type `=SUM(`, drag from {gp@B} to {gp@D}, type `)` and press Enter.' },
        { say: 'That’s a model. Every fight works exactly like this, with more rows and somebody shouting at you. You’re used to the shouting by now.' },
      ],
    },

    oldmoney: {
      title: 'Burn and runway', learned: ['Closing cash = opening cash + profit', 'Next month opens where this one closed', 'Runway = cash ÷ monthly burn'],
      rows: [
        { cols: M3 },
        { sec: 'Given' },
        { k: 'rev', l: 'Revenue', f: 'n', v: [20000, 24000, 30000] },
        { k: 'cost', l: 'Total costs', f: 'n', v: [110000, 115000, 121000] },
        { sec: 'Cash' },
        { k: 'op', l: 'Operating profit / (burn)', f: 'n', b: true, v: rep(3, '?{rev}-{cost}') },
        { k: 'cs', l: 'Cash at start of month', f: 'n', v: [900000, '?{ce<}', '?{ce<}'] },
        { k: 'ce', l: 'Cash at end of month', f: 'n', b: true, v: rep(3, '?{cs}+{op}') },
        { cols: ['Value'] },
        { sec: 'Runway' },
        { k: 'burn', l: 'Average monthly burn', f: 'n', v: ['?-AVERAGE({op@B}:{op@D})'] },
        { k: 'run', l: 'Runway (months)', f: 'r2', b: true, v: ['?{ce@D}/{burn}'] },
      ],
      steps: [
        { say: 'Startups lose money on purpose. Winston never asked how long until the cash is gone. That’s called runway, and you’re going to tell him.' },
        { do: 'op', say: 'First, the burn: revenue minus total costs. It comes out negative, which shows up in brackets. That’s correct.' },
        { do: 'ce@B', say: 'Cash at the end of January is cash at the start plus operating profit. The profit is negative, so adding it lowers the cash.' },
        { do: 'cs', say: 'Now the trick behind every roll-forward: February opens where January closed. In {cs@C}, point at {ce@B}. Then fill right to March.' },
        { do: 'ce', say: 'Fill the closing cash across and watch the whole chain link up.' },
        { do: 'burn', say: 'Average the three months of burn. Put a minus sign in front so it reads as a positive number: `=-AVERAGE({op@B}:{op@D})`.' },
        { do: 'run', say: 'Runway is the cash left in {ce@D} divided by the average burn.' },
        { say: 'In the real fight, customers roll forward the same way: start, plus new, minus lost. Same trick, different row.' },
      ],
    },

    research: {
      title: 'Trading comps', learned: ['EV = market cap + debt − cash', 'Multiple = EV ÷ EBITDA', 'Median multiple × our EBITDA = our value'],
      colKeys: { px: 'B', sh: 'C', mc: 'D', debt: 'E', cash: 'F', ev: 'G', e: 'H', x: 'I' }, colFmt: { B: 'px', C: 'n', I: 'x' },
      rows: [
        { cols: ['Share price', 'Shares (m)', 'Market cap', 'Debt', 'Cash', 'EV', 'EBITDA', 'EV / EBITDA'] },
        { sec: 'Peers' },
        ...[['p1', 'Acorn Foods', 20, 100, 500, 100, 300], ['p2', 'Birch Snacks', 35, 60, 400, 50, 245], ['p3', 'Cedar Drinks', 12, 250, 900, 150, 375]]
          .map(([k, l, p, s, d, c, e]) => ({ k, l, v: [p, s, '?[px]*[sh]', d, c, '?[mc]+[debt]-[cash]', e, '?[ev]/[e]'] })),
        { k: 'med', l: 'Median', b: true, v: [...rep(7, null), '?MEDIAN([x@p1]:[x@p3])'] },
        { cols: ['Value'] },
        { sec: 'Our company' },
        { k: 'te', l: 'EBITDA', v: [150] },
        { k: 'nd', l: 'Debt minus cash', v: [200] },
        { k: 'tsh', l: 'Shares (m)', f: 'n', v: [50] },
        { k: 'iev', l: 'Implied EV', v: ['?{te}*[x@med]'] },
        { k: 'ieq', l: 'Implied equity value', v: ['?{iev}-{nd}'] },
        { k: 'ipx', l: 'Implied share price', f: 'px', b: true, v: ['?{ieq}/{tsh}'] },
      ],
      steps: [
        { say: 'What’s a house worth? You look at what the neighbours sold for. Comps are the same idea, with companies.' },
        { do: 'p1@D p2@D p3@D', say: 'Market cap is the price tag on the shares: share price times number of shares. Build {p1@D}, then select {p1@D} to {p3@D} and press Fill down.' },
        { do: 'p1@G p2@G p3@G', say: 'Buy the company and you also take on its debt, but you get its cash. So enterprise value (EV) is market cap plus debt minus cash.' },
        { do: 'p1@I p2@I p3@I', say: 'Divide EV by EBITDA. That’s the multiple: how many years of earnings buyers are paying for.' },
        { do: 'med', say: 'Take the MEDIAN of the three. It ignores the one weird peer. There’s always one weird peer. In this office it’s you.' },
        { do: 'iev', say: 'Now use it on us: our EBITDA times the median multiple gives our implied EV.' },
        { do: 'ieq ipx', say: 'Walk back down: take off debt minus cash to get equity value, then divide by the number of shares.' },
        { say: 'Margo will also use P/E: market cap divided by net income. P/E gives you equity value directly, so skip the debt step there.' },
      ],
    },

    credit: {
      title: 'Debt schedule', learned: ['Interest uses opening debt', 'F4 locks a cell with $ signs', 'MIN stops you repaying more than you owe'],
      rows: [
        { cols: ['Value'] },
        { sec: 'Loan' },
        { k: 'loan', l: 'Loan amount', v: [100] },
        { k: 'rate', l: 'Interest rate', f: '%', v: [0.1] },
        { cols: Y3 },
        { sec: 'Given' },
        { k: 'ebitda', l: 'EBITDA', v: [40, 44, 50] },
        { k: 'cf', l: 'Cash flow before interest', v: [45, 50, 60] },
        { k: 'max', l: 'Maximum leverage allowed', f: 'x2', v: [2, 1.5, 1] },
        { sec: 'Schedule' },
        { k: 'bd', l: 'Opening debt', v: ['?{loan@B}', '?{ed<}', '?{ed<}'] },
        { k: 'int', l: 'Interest', v: rep(3, '?{bd}*{rate@B}') },
        { k: 'pay', l: 'Repayment', v: rep(3, '?MIN({cf}-{int},{bd})') },
        { k: 'ed', l: 'Closing debt', b: true, v: rep(3, '?{bd}-{pay}') },
        { sec: 'Covenant' },
        { k: 'lev', l: 'Leverage (debt / EBITDA)', f: 'x2', v: rep(3, '?{ed}/{ebitda}') },
        { k: 'ok', l: 'Passed? (1 = yes, 0 = no)', f: 'n', b: true, v: rep(3, '?IF({lev}<={max},1,0)') },
      ],
      steps: [
        { say: 'A debt schedule answers one question every year: how much do we still owe? Open, pay interest, repay some, close.' },
        { do: 'bd@B', say: 'Year 1 opens with the whole loan. Point {bd@B} at {loan@B}.' },
        { do: 'int', say: 'Interest is opening debt times the rate. The rate lives in one cell, so lock it: after clicking {rate@B}, press F4 to get `$B$4`. Now you can fill right and it stays put.' },
        { do: 'pay', say: 'Repay with whatever cash is left after interest, but never more than you owe. That’s what MIN is for: `=MIN({cf@B}-{int@B},{bd@B})`.' },
        { do: 'ed', say: 'Closing debt is opening debt minus the repayment.' },
        { do: 'bd', say: 'Year 2 opens where Year 1 closed. Link {bd@C} to {ed@B} and fill right. Watch the loan melt.' },
        { do: 'lev', say: 'Lenders watch leverage: closing debt divided by EBITDA.' },
        { do: 'ok', say: 'A covenant is a promise to stay under a limit. `=IF({lev@B}<={max@B},1,0)` gives 1 if you kept it and 0 if you broke it.' },
        { say: 'Carl adds two things: a fixed repayment each year, and a “sweep” that takes a share of the spare cash. MAX(…, 0) keeps the spare cash from going negative.' },
      ],
    },

    valuation: {
      title: 'Discounted cash flow', learned: ['Discount factor = 1 ÷ (1 + WACC) ^ year', 'Terminal value = everything after the forecast', 'EV − net debt = equity value'],
      rows: [
        { cols: ['Value'] },
        { sec: 'Discount rate' },
        { k: 'rf', l: 'Risk-free rate', f: '%', v: [0.04] },
        { k: 'beta', l: 'Beta', f: 'r2', v: [1.2] },
        { k: 'erp', l: 'Equity risk premium', f: '%', v: [0.05] },
        { k: 'ke', l: 'Cost of equity', f: '%', v: ['?{rf}+{beta}*{erp}'] },
        { k: 'kd', l: 'After-tax cost of debt', f: '%', v: [0.05] },
        { k: 'wd', l: 'Share funded by debt', f: '%', v: [0.2] },
        { k: 'wacc', l: 'WACC', f: '%', b: true, v: ['?(1-{wd})*{ke}+{wd}*{kd}'] },
        { k: 'g', l: 'Long-term growth', f: '%', v: [0.02] },
        { cols: Y3 },
        { sec: 'Cash flows' },
        { k: 'yr', l: 'Year number', f: 'n', fixed: true, v: [1, 2, 3] },
        { k: 'fcf', l: 'Free cash flow', v: [100, 110, 120] },
        { k: 'df', l: 'Discount factor', f: 'r4', v: rep(3, '?1/(1+{wacc@B})^{yr}') },
        { k: 'pv', l: 'Present value', v: rep(3, '?{fcf}*{df}') },
        { cols: ['Value'] },
        { sec: 'Valuation' },
        { k: 'spv', l: 'Sum of present values', v: ['?SUM({pv@B}:{pv@D})'] },
        { k: 'tv', l: 'Terminal value', v: ['?{fcf@D}*(1+{g})/({wacc}-{g})'] },
        { k: 'pvtv', l: 'Present value of terminal value', v: ['?{tv}*{df@D}'] },
        { k: 'ev', l: 'Enterprise value', b: true, v: ['?{spv}+{pvtv}'] },
      ],
      steps: [
        { say: 'A dollar next year is worth less than a dollar today. A DCF shrinks every future dollar back to today, then adds them up.' },
        { do: 'ke', say: 'How much return do shareholders want? The risk-free rate, plus beta times the equity risk premium.' },
        { do: 'wacc', say: 'WACC blends shareholders and lenders by their share: `=(1-{wd@B})*{ke@B}+{wd@B}*{kd@B}`. That’s our discount rate.' },
        { do: 'df', say: 'The discount factor is what $1 is worth today: 1 ÷ (1 + WACC) ^ year. Lock WACC with F4 before you fill right, and use `^` for the power.' },
        { do: 'pv', say: 'Present value is the cash flow times its discount factor.' },
        { do: 'spv', say: 'SUM the three present values.' },
        { do: 'tv', say: 'The company doesn’t stop after Year 3. Terminal value covers forever: last cash flow × (1 + growth) ÷ (WACC − growth). Mind the brackets.' },
        { do: 'pvtv', say: 'That terminal value sits in Year 3, so shrink it with the Year 3 discount factor.' },
        { do: 'ev', say: 'Add the two pieces. That’s what the business is worth.' },
        { say: 'Dr. Groth starts one step earlier: free cash flow = EBIT × (1 − tax) + D&A − capex − increase in working capital. And he finishes with a share price: take off net debt, divide by shares.' },
      ],
    },

    banker: {
      title: 'Accretion / dilution', learned: ['Offer = share price × (1 + premium)', 'New shares = price paid ÷ our share price', 'Accretive means EPS goes up'],
      rows: [
        { cols: ['Value'] },
        { sec: 'Buyer' },
        { k: 'apx', l: 'Share price', f: 'px', v: [50] },
        { k: 'ash', l: 'Shares (m)', f: 'n', v: [200] },
        { k: 'ani', l: 'Net income', v: [500] },
        { sec: 'Target' },
        { k: 'tpx', l: 'Share price', f: 'px', v: [20] },
        { k: 'tsh', l: 'Shares (m)', f: 'n', v: [100] },
        { k: 'tni', l: 'Net income', v: [160] },
        { k: 'prem', l: 'Offer premium', f: '%', v: [0.25] },
        { sec: 'The deal' },
        { k: 'offer', l: 'Offer price per share', f: 'px', v: ['?{tpx}*(1+{prem})'] },
        { k: 'peq', l: 'Total price paid', v: ['?{offer}*{tsh}'] },
        { k: 'newsh', l: 'New shares issued (m)', f: 'n', v: ['?{peq}/{apx}'] },
        { sec: 'Earnings per share' },
        { k: 'eps0', l: 'Buyer EPS before', f: 'px', v: ['?{ani}/{ash}'] },
        { k: 'ni', l: 'Combined net income', v: ['?{ani}+{tni}'] },
        { k: 'sh', l: 'Combined shares (m)', f: 'n', v: ['?{ash}+{newsh}'] },
        { k: 'eps1', l: 'EPS after', f: 'px', b: true, v: ['?{ni}/{sh}'] },
        { k: 'acc', l: 'Accretion / (dilution)', f: '%', b: true, v: ['?{eps1}/{eps0}-1'] },
      ],
      steps: [
        { say: 'One company buys another. Shareholders ask one thing: does my slice of the profit get bigger? Bigger is accretive. Smaller is dilutive.' },
        { do: 'offer', say: 'Nobody sells at today’s price. Offer price is the target’s share price times (1 + premium).' },
        { do: 'peq', say: 'Total price: offer price times all of the target’s shares.' },
        { do: 'newsh', say: 'The buyer pays with its own shares. How many? The total price divided by the buyer’s share price.' },
        { do: 'eps0', say: 'EPS is earnings per share: net income divided by shares. Do the buyer on its own first.' },
        { do: 'ni sh', say: 'Combine both: add the net incomes, and add the new shares to the buyer’s shares.' },
        { do: 'eps1 acc', say: 'EPS after the deal, then the change: after ÷ before − 1. Positive means accretive.' },
        { say: 'Sterling pays part of the price with debt. Debt costs interest, so subtract debt × rate × (1 − tax) from earnings. Savings called synergies get added, also after tax.' },
      ],
    },

    pe: {
      title: 'Leveraged buyout', learned: ['Equity = price − debt', 'Exit equity = exit value − debt left', 'IRR = MOIC ^ (1 ÷ years) − 1'],
      rows: [
        { cols: ['Value'] },
        { sec: 'Buying' },
        { k: 'e0', l: 'EBITDA today', v: [100] },
        { k: 'entx', l: 'Purchase multiple', f: 'x', v: [8] },
        { k: 'levx', l: 'Debt (x EBITDA)', f: 'x', v: [5] },
        { k: 'pev', l: 'Purchase price', v: ['?{e0}*{entx}'] },
        { k: 'debt', l: 'Debt borrowed', v: ['?{e0}*{levx}'] },
        { k: 'eq', l: 'Our own money (equity)', b: true, v: ['?{pev}-{debt}'] },
        { sec: 'Selling' },
        { k: 'e5', l: 'EBITDA at exit', v: [140] },
        { k: 'exitx', l: 'Exit multiple', f: 'x', v: [8] },
        { k: 'paid', l: 'Debt repaid along the way', v: [260] },
        { k: 'hold', l: 'Years held', f: 'n', fixed: true, v: [5] },
        { k: 'xev', l: 'Sale price', v: ['?{e5}*{exitx}'] },
        { k: 'xd', l: 'Debt left', v: ['?{debt}-{paid}'] },
        { k: 'xeq', l: 'What we keep', b: true, v: ['?{xev}-{xd}'] },
        { sec: 'Returns' },
        { k: 'moic', l: 'MOIC (times our money)', f: 'x2', b: true, v: ['?{xeq}/{eq}'] },
        { k: 'irr', l: 'IRR (return per year)', f: '%', b: true, v: ['?{moic}^(1/{hold})-1'] },
      ],
      steps: [
        { say: 'An LBO is buying a house with a big mortgage, letting the tenants pay it off, then selling. The house is a company.' },
        { do: 'pev debt', say: 'Purchase price is EBITDA times the purchase multiple. Debt is EBITDA times the debt multiple.' },
        { do: 'eq', say: 'We only put in the gap: purchase price minus debt. A small number on purpose.' },
        { do: 'xev', say: 'Five years later we sell: exit EBITDA times the exit multiple.' },
        { do: 'xd xeq', say: 'Work out the debt that’s left, then take it off the sale price. The rest is ours.' },
        { do: 'moic', say: 'MOIC: how many times did we multiply our money? What we keep divided by what we put in.' },
        { do: 'irr', say: 'IRR turns that into a yearly rate: `={moic@B}^(1/{hold@B})-1`.' },
        { say: 'Preston makes you build the debt year by year, like Carl’s schedule: free cash flow pays down the senior debt. The notes just sit there charging interest. Include them when you sell.' },
      ],
    },

    fx: {
      title: 'Currencies', learned: ['Foreign currency per dollar: divide. Dollars per unit: multiply', 'Last year’s rates on this year’s sales = constant currency', 'Currency gain = reported − constant currency'],
      rows: [
        { cols: ['Hong Kong (HKD)', 'UK (GBP)'] },
        { sec: 'Exchange rates, as quoted' },
        { k: 'q0', l: 'Last year’s rate', f: 'r2', v: [7.8, 1.25] },
        { k: 'q1', l: 'This year’s rate', f: 'r2', v: [7.75, 1.3] },
        { k: 'per', l: 'Foreign per dollar? (1 yes, 0 no)', f: 'n', fixed: true, v: [1, 0] },
        { sec: 'Local revenue (millions)' },
        { k: 'r0', l: 'Local revenue, last year', f: 'n', v: [780, 100] },
        { k: 'r1', l: 'Local revenue, this year', f: 'n', v: [850, 106] },
        { sec: 'In dollars' },
        { k: 'u0', l: 'Dollars per unit, last year', f: 'r4', v: rep(2, '?IF({per}=1,1/{q0},{q0})') },
        { k: 'u1', l: 'Dollars per unit, this year', f: 'r4', v: rep(2, '?IF({per}=1,1/{q1},{q1})') },
        { k: 'd0', l: 'Revenue last year', v: rep(2, '?{r0}*{u0}') },
        { k: 'd1', l: 'Revenue this year', b: true, v: rep(2, '?{r1}*{u1}') },
        { k: 'cc', l: 'Revenue at last year’s rates', v: rep(2, '?{r1}*{u0}') },
        { k: 'fx', l: 'Currency gain / (loss)', v: rep(2, '?{d1}-{cc}') },
        { cols: ['Value'] },
        { sec: 'Growth' },
        { k: 'gr', l: 'Reported growth', f: '%', v: ['?SUM({d1@B}:{d1@C})/SUM({d0@B}:{d0@C})-1'] },
        { k: 'ccg', l: 'Constant-currency growth', f: '%', b: true, v: ['?SUM({cc@B}:{cc@C})/SUM({d0@B}:{d0@C})-1'] },
      ],
      steps: [
        { say: 'Two rates. 7.80 means it takes 7.80 Hong Kong dollars to buy one US dollar. 1.25 means one pound buys 1.25 US dollars. Opposite ways round. That’s how Rex gets people.' },
        { do: 'u0', say: 'So turn them the same way first. The flag in {per@B} is 1 when you must divide. `=IF({per@B}=1,1/{q0@B},{q0@B})`. One formula, works for both. Fill right.' },
        { do: 'u1', say: 'Same again with this year’s rates.' },
        { do: 'd0 d1', say: 'Now every rate is dollars per unit, so you just multiply. Last year’s revenue uses last year’s rate. This year’s uses this year’s. Don’t mix them.' },
        { do: 'cc', say: 'Now mix them, on purpose. This year’s local revenue at last year’s rate. That’s constant currency: what we’d have earned if the rates had stood still.' },
        { do: 'fx', say: 'The gap between real dollars and constant currency is what the rates did for you. It isn’t talent.' },
        { do: 'gr', say: 'Reported growth: both markets this year, divided by both markets last year, minus 1. Use two SUMs.' },
        { do: 'ccg', say: 'Same sum with the constant-currency row on top. That’s the growth the business actually earned.' },
        { say: 'Rex does four markets and adds costs. Then a hedge: if half the profit is hedged, a fall only hurts the other half. Loss × (1 − share hedged). Now go and shut him up.' },
      ],
    },

    fund: {
      title: 'Longs, shorts and fees', learned: ['A short makes money when the price falls', 'Gross adds everything, net takes shorts away', 'Performance fee only above the high-water mark'],
      colKeys: { side: 'B', sh: 'C', p0: 'D', p1: 'E', size: 'F', net: 'G', pnl: 'H' }, colFmt: { B: 'flag', C: 'n', D: 'px', E: 'px' },
      rows: [
        { cols: ['Long 1, short −1', 'Shares (m)', 'Entry price', 'Price now', 'Size ($m)', 'Net exposure', 'Profit / (loss)'] },
        { sec: 'Positions' },
        ...[['p1', 'Acorn Foods', 1, 2, 50, 60], ['p2', 'Birch Snacks', -1, 1, 40, 30], ['p3', 'Cedar Drinks', 1, 1, 30, 28]]
          .map(([k, l, s, n, a, b]) => ({ k, l, fixed: [1], v: [s, n, a, b, '?[sh]*[p1]', '?[side]*[size]', '?[side]*[sh]*([p1]-[p0])'] })),
        { k: 'tot', l: 'Total', b: true, v: [null, null, null, null, ...['size', 'net', 'pnl'].map((c) => `?SUM([${c}@p1]:[${c}@p3])`)] },
        { cols: ['Value'] },
        { sec: 'The fund ($ millions)' },
        { k: 'nav', l: 'Fund value at start', v: [100] },
        { k: 'hwm', l: 'High-water mark', v: [106] },
        { k: 'mf', l: 'Management fee', f: '%', v: [0.02] },
        { k: 'pf', l: 'Performance fee', f: '%', v: [0.2] },
        { k: 'gx', l: 'Gross exposure / fund value', f: '%', v: ['?[size@tot]/{nav}'] },
        { k: 'pre', l: 'Value before performance fee', v: ['?{nav}+[pnl@tot]-{nav}*{mf}'] },
        { k: 'pfee', l: 'Performance fee charged', v: ['?MAX({pre}-{hwm},0)*{pf}'] },
        { k: 'nret', l: 'Return investors keep', f: '%', b: true, v: ['?({pre}-{pfee})/{nav}-1'] },
      ],
      steps: [
        { say: 'Long means you own it and want the price up. Short means you borrowed it, sold it, and want the price down. A 1 or a −1 in the first column says which.' },
        { do: 'p1@F p2@F p3@F', say: 'Size is shares times the price now. Build {p1@F}, then select down to {p3@F} and press Fill down.' },
        { do: 'p1@G p2@G p3@G', say: 'Net exposure is the flag times the size. Shorts come out negative. They should.' },
        { do: 'p1@H p2@H p3@H', say: 'Profit: flag × shares × (price now − entry price). On a short, a falling price is a negative times a negative. That’s money. Mind the brackets.' },
        { do: 'tot', say: 'SUM each column. Start in {tot@F} and fill right.' },
        { do: 'gx', say: 'Gross exposure is total size over the fund’s value. Over 100% means they’re betting with borrowed money. They all are.' },
        { do: 'pre', say: 'Start value, plus total profit, minus the management fee. He charges that for showing up: `={nav@B}+{tot@H}-{nav@B}*{mf@B}`.' },
        { do: 'pfee', say: 'Then he takes a cut of the profit, but only above the high-water mark, the most the fund has ever been worth. `=MAX({pre@B}-{hwm@B},0)*{pf@B}`. MAX stops a bad year paying him a negative fee.' },
        { do: 'nret', say: 'What’s left, over what they started with, minus 1. That’s what the investors actually got. Nobody likes this row.' },
        { say: 'Max has five positions and more rows. Same idea. He’ll be tired. Don’t feel sorry for him.' },
      ],
    },

    cfo: {
      title: 'Three statements', learned: ['Income → cash flow → balance sheet', 'An increase in receivables uses cash', 'The balance check must be zero'],
      rows: [
        { cols: ['Last year', 'Year 1', 'Year 2'] },
        { sec: 'Assumptions' },
        { k: 'g', l: 'Revenue growth', f: '%', v: [null, 0.1, 0.08] },
        { k: 'nm', l: 'Net margin', f: '%', v: [null, 0.1, 0.1] },
        { k: 'arp', l: 'Receivables % of revenue', f: '%', v: [null, 0.12, 0.12] },
        { k: 'da', l: 'Depreciation', v: [null, 40, 42] },
        { k: 'capex', l: 'Capex', v: [null, 60, 60] },
        { k: 'repay', l: 'Debt repayment', v: [null, 20, 20] },
        { sec: 'Income' },
        { k: 'rev', l: 'Revenue', b: true, v: [1000, ...rep(2, '?{rev<}*(1+{g})')] },
        { k: 'ni', l: 'Net income', b: true, v: [100, ...rep(2, '?{rev}*{nm}')] },
        { sec: 'Cash flow' },
        { k: 'dar', l: '(Increase) / decrease in receivables', v: [null, ...rep(2, '?{ar<}-{ar}')] },
        { k: 'net', l: 'Net change in cash', b: true, v: [null, ...rep(2, '?{ni}+{da}+{dar}-{capex}-{repay}')] },
        { sec: 'Balance sheet' },
        { k: 'cash', l: 'Cash', v: [100, ...rep(2, '?{cash<}+{net}')] },
        { k: 'ar', l: 'Receivables', v: [120, ...rep(2, '?{rev}*{arp}')] },
        { k: 'ppe', l: 'Equipment (PP&E)', v: [400, ...rep(2, '?{ppe<}+{capex}-{da}')] },
        { k: 'debt', l: 'Debt', v: [220, ...rep(2, '?{debt<}-{repay}')] },
        { k: 'eq', l: 'Equity', v: [400, ...rep(2, '?{eq<}+{ni}')] },
        { k: 'chk', l: 'Balance check (must be 0)', f: 'chk', b: true, v: rep(3, '?SUM({cash}:{ppe})-{debt}-{eq}') },
      ],
      steps: [
        { say: 'Okay. He won’t teach me this one, so it’s just me and my notes. Three statements, one machine: profit feeds cash, cash feeds the balance sheet, and the balance sheet has to balance.' },
        { do: 'rev ni', say: 'Start with income. Revenue is last year’s × (1 + growth). Net income is revenue × net margin. Build Year 1, then fill right.' },
        { do: 'ar', say: 'Receivables are sales nobody has paid us for yet: revenue × receivables %.' },
        { do: 'dar', say: 'If receivables go up, that’s cash Silvergirl doesn’t have yet. So it’s last year’s minus this year’s: `={ar@B}-{ar@C}`.' },
        { do: 'net', say: 'Net change in cash: net income, plus depreciation (it’s not real cash leaving), plus the receivables line, minus capex, minus debt repayment.' },
        { do: 'cash', say: 'Cash is last year’s cash plus the net change.' },
        { do: 'ppe', say: 'Equipment grows with capex and wears out with depreciation: last year + capex − depreciation.' },
        { do: 'debt eq', say: 'Debt falls by the repayment. Equity grows by net income.' },
        { do: 'chk', say: 'The moment of truth. Assets minus debt minus equity: `=SUM({cash@B}:{ppe@B})-{debt@B}-{eq@B}`. If it isn’t zero, something is broken.' },
        { say: 'Zero. Every year. Victor’s books add more rows (inventory, payables, taxes, maybe dividends) but it’s the same machine. Watch the signs: his cash flow statement shows capex as a negative number. I can do this.' },
      ],
    },
  };

  function lesson(id) {
    const L = lessons[id];
    return { id: 'train-' + id, module: 'Training', title: L.title, par: 0, brief: '', learn: L.learned, rows: L.rows, colKeys: L.colKeys, colFmt: L.colFmt, steps: L.steps };
  }
  // 'rev@B cogs' -> the matching target cell keys, in order.
  function stepCells(sheet, spec) {
    if (!spec) return [];
    return spec.split(' ').flatMap((s) => {
      const [k, col] = s.split('@');
      const r = sheet.rowOf[k];
      if (r === undefined) throw new Error(`Training step: no row ${k}`);
      return col ? [MC.key(r, MC.colToIdx(col))] : sheet.meta[r].targets.slice();
    });
  }
  const stepText = (sheet, s) => s.replace(/\{(\w+)@([A-Z])\}/g, (m, k, c) => { if (sheet.rowOf[k] === undefined) throw new Error(`Training text: no row ${k}`); return c + (sheet.rowOf[k] + 1); });

  MC.training = { lessons, lesson, stepCells, stepText };
})(typeof globalThis !== 'undefined' ? globalThis : window);

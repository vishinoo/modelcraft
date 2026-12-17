// Verifies the checker on a set of fixed models, then every training lesson and generated puzzle: answer keys evaluate without errors, grade as correct,
// and the checker catches common mistakes.
require('../public/engine.js');
require('../public/model.js');
require('./levels.fixture.js');
const MC = globalThis.MC;
let fails = 0;
const fail = (m) => { fails++; console.log('  FAIL', m); };

for (const def of MC.levels) {
  const sheet = MC.buildLevel(def);
  const get = MC.makeGetter(sheet, { mode: 'ref' });
  console.log(`\n${def.id}: ${sheet.targets.length} targets, ${sheet.inputs.length} inputs`);
  for (const k of sheet.targets) {
    const c = sheet.cells.get(k);
    const v = get(c.r, c.c);
    if (MC.isErr(v) || typeof v !== 'number') fail(`${c.addr} ${c.name} = ${JSON.stringify(v)}`);
    const g = MC.gradeCell(sheet, k, MC.readEntry(c.sol));
    if (!g.ok) fail(`answer key not accepted at ${c.addr}: ${g.title} ${g.issues.join(' | ')}`);
    // hardcoded correct value must be rejected
    const h = MC.gradeCell(sheet, k, MC.readEntry(String(v)));
    if (h.ok || h.status !== 'hardcode') fail(`hardcode accepted at ${c.addr}`);
  }
  for (const c of sheet.cells.values()) if (c.kind === 'given') { const v = get(c.r, c.c); if (MC.isErr(v)) fail(`given ${c.addr} = ${v.err}`); }
  // key outputs
  const show = (k) => { const r = sheet.rowOf[k]; if (r === undefined) return; const vals = []; for (let cc = 1; cc < sheet.ncols; cc++) { const v = get(r, cc); if (v !== null) vals.push(typeof v === 'number' ? +v.toFixed(4) : v); } console.log(`  ${k}: ${vals.join(', ')}`); };
  ({ warmup: ['op', 'gm'], is: ['rev', 'ni', 'nm'], bscf: ['cash', 'chk', 'netcf'], wacc: ['ke', 'wacc'], dcf: ['ufcf', 'ev', 'pxs', 'tvp'], lbo: ['speq', 'ed', 'moic', 'irr'], comps: ['med', 'px1', 'px2', 'mid'] }[def.id] || []).forEach(show);
}

// Mistake detection on the IS level
const is = MC.buildLevel(MC.levels.find((l) => l.id === 'is'));
const at = (a) => { const { r, c } = { r: +a.slice(1) - 1, c: a.charCodeAt(0) - 65 }; return MC.key(r, c); };
const rr = (k) => is.rowOf[k] + 1;
function expect(cellAddr, formula, status, needle) {
  const g = MC.gradeCell(is, at(cellAddr), MC.readEntry(formula));
  const text = g.title + ' | ' + g.issues.join(' | ');
  const good = g.status === status && (!needle || text.includes(needle));
  console.log(`${good ? 'ok  ' : 'FAIL'} ${cellAddr} ${formula} -> ${text}`);
  if (!good) fails++;
}
console.log('\nmistake detection:');
expect(`D${rr('rev')}`, `=C${rr('rev')}*(1+0.08)`, 'fragile', 'You typed 0.08');
expect(`D${rr('rev')}`, `=C${rr('rev')}*(1+C${rr('g')})`, 'wrong', 'Period mismatch');
expect(`D${rr('rev')}`, `=D${rr('rev')}*(1+D${rr('g')})`, 'error', 'Circular');
expect(`D${rr('gp')}`, `=D${rr('cogs')}-D${rr('rev')}`, 'wrong', 'sign is flipped');
expect(`D${rr('ebm')}`, `=D${rr('ebitda')}/D${rr('rev')}*100`, 'wrong', 'factor of 100');
expect(`D${rr('ebitda')}`, `=D${rr('gp')}-D${rr('da')}`, 'wrong', 'Missing a driver');
expect(`D${rr('taxes')}`, `=D${rr('ebt')}*25%`, 'fragile', 'Tax rate');
expect(`D${rr('ni')}`, `=SUMM(D1)`, 'error', 'SUMM');
expect(`D${rr('ebm')}`, `=D${rr('ebitda')}/D1`, 'error', 'DIV/0');
expect(`D${rr('gp')}`, `=D${rr('rev')}-D${rr('cogs')}`, 'ok');
expect(`D${rr('gp')}`, `=SUM(D${rr('rev')})-D${rr('cogs')}`, 'ok');

// Alternative valid answers and more diagnostics on other levels
function check(levelId, rowKey, col, formula, status, needle) {
  const sh = MC.buildLevel(MC.levels.find((l) => l.id === levelId));
  const k = MC.key(sh.rowOf[rowKey], col);
  const g = MC.gradeCell(sh, k, MC.readEntry(formula));
  const text = g.title + ' | ' + g.issues.join(' | ');
  const good = g.status === status && (!needle || text.includes(needle));
  console.log(`${good ? 'ok  ' : 'FAIL'} ${levelId}.${rowKey} ${formula} -> ${text}`);
  if (!good) fails++;
}
console.log('\nalternatives & diagnostics:');
const D = MC.buildLevel(MC.levels.find((l) => l.id === 'dcf')).rowOf;
check('dcf', 'spv', 1, `=NPV(B3,B${D.ufcf + 1}:F${D.ufcf + 1})`, 'ok');
check('dcf', 'pvtv', 1, `=B${D.tv + 1}/(1+B3)^5`, 'ok');
check('dcf', 'df', 2, '=1/(1+C3)^C10', 'wrong', 'anchor it as $B$3');
check('dcf', 'nopat', 2, `=B${D.ebit + 1}*(1-$B$5)`, 'wrong', 'Period mismatch');
const W = MC.buildLevel(MC.levels.find((l) => l.id === 'wacc')).rowOf;
check('wacc', 'wd', 1, `=1-B${W.we + 1}`, 'ok');
check('comps', 'p1', 6, '=D3+E3+F3', 'wrong', 'Check the sign on Northwind Foods (Cash)');
const L = MC.buildLevel(MC.levels.find((l) => l.id === 'lbo')).rowOf;
check('lbo', 'fcf', 1, `=B${L.ebitda + 1}-B${L.int + 1}-B${L.tx + 1}-B${L.capex + 1}-B${L.dnwc + 1}-B${L.da + 1}`, 'wrong', "D&A (Year 1) doesn't belong");
check('lbo', 'irr', 1, `=B${L.moic + 1}^(1/5)-1`, 'ok');
const B = MC.buildLevel(MC.levels.find((l) => l.id === 'bscf')).rowOf;
check('bscf', 'car', 2, `=C${B.ar + 1}-B${B.ar + 1}`, 'wrong', 'sign is flipped');

// Generated puzzles: story bosses and dailies over a month of dates
require('../public/gen.js');
require('../public/story.js');
console.log('\ngenerated puzzles:');
let genCount = 0;
for (let i = 0; i < 30; i++) {
  const ds = MC.addDays('2026-12-01', i);
  const defs = [MC.daily(ds), ...MC.story.bosses.map((b, j) => MC.story.level(j, ds))];
  for (const def of defs) {
    const sh = MC.buildLevel(def);
    const get = MC.makeGetter(sh, { mode: 'ref' });
    genCount++;
    if (!sh.targets.length) fail(`${def.id} has no targets`);
    for (const k of sh.targets) {
      const c = sh.cells.get(k);
      const v = get(c.r, c.c);
      if (typeof v !== 'number' || !isFinite(v)) { fail(`${def.id} ${c.addr} = ${JSON.stringify(v)}`); continue; }
      if (!MC.gradeCell(sh, k, MC.readEntry(c.sol)).ok) fail(`${def.id} answer key rejected at ${c.addr}`);
      if (MC.gradeCell(sh, k, MC.readEntry(String(v))).ok) fail(`${def.id} hardcode accepted at ${c.addr}`);
    }
    if (def.kind === 'three') for (let cc = 1; cc < sh.ncols; cc++) { const x = get(sh.rowOf.chk, cc); if (Math.abs(x) > 1e-6) fail(`${def.id} balance check ${x}`); }
  }
}
// Training lessons: the steps must teach every yellow cell, and every reference in the text must resolve
require('../public/training.js');
const T = MC.training;
require('../public/inbox.js');
require('../public/lore.js');
for (const b of MC.story.bosses) if (!T.lessons[b.id]) fail(`no training for ${b.id}`);
for (const m of MC.inbox.mails) if (!MC.inbox.people[m.who] || !m.subject || !m.body.length || (m.quest && !T.lessons[m.quest])) fail(`broken mail ${m.id}`);
for (const id of Object.keys(T.lessons)) {
  if (!T.lessons[id]) { fail(`no training for ${id}`); continue; }
  const def = T.lesson(id), sh = MC.buildLevel(def), get = MC.makeGetter(sh, { mode: 'ref' });
  const taught = new Set(def.steps.flatMap((st) => { T.stepText(sh, st.say); return T.stepCells(sh, st.do); }));
  for (const k of sh.targets) {
    const c = sh.cells.get(k), v = get(c.r, c.c);
    if (!taught.has(k)) fail(`training ${id}: ${c.addr} is never taught`);
    if (typeof v !== 'number' || !isFinite(v)) fail(`training ${id}: ${c.addr} = ${JSON.stringify(v)}`);
    if (!MC.gradeCell(sh, k, MC.readEntry(c.sol)).ok) fail(`training ${id}: answer rejected at ${c.addr}`);
  }
  for (const k of taught) if (!sh.targets.includes(k)) fail(`training ${id}: a step points at a locked cell`);
}
console.log(`  ${Object.keys(T.lessons).length} training lessons checked`);
for (const b of MC.story.bosses) {
  if ([b.name, b.scene, b.mail, b.lose, b.lines.ping, b.rumour, b.truth].some((x) => !x)) fail(`${b.id} is missing part of its story`);
  const text = JSON.stringify([b.mail, b.intro, b.win, b.lose, b.after, b.lines, b.rumour, b.truth, b.taunts]);
  if (b.taunts.filter((m) => !m.lost).length < 3 || b.taunts.filter((m) => m.lost).length !== 1) fail(`${b.id} needs three taunts and a rematch`);
  for (const m of b.taunts) if (!m.subject || !m.time || !m.body.length) fail(`broken taunt ${m.id}`);
  const def = MC.story.level(MC.story.bosses.indexOf(b), '2026-12-16'), sh = MC.buildLevel(def);
  for (const [, k] of text.matchAll(/\{(\w+)\}/g)) if (typeof def[k] !== 'string' && sh.rowOf[k] === undefined) fail(`${b.id} text uses unknown {${k}}`);
}
// Currency quotes: dividing by a rate that is already in dollars (or the reverse) must be rejected
{
  const def = MC.generate('fx', 'trap', {}), sh = MC.buildLevel(def), per = def.rows.find((x) => x.k === 'per').v;
  per.forEach((p, i) => {
    const q = MC.idxToCol(i + 1) + (sh.rowOf.q0 + 1), k = MC.key(sh.rowOf.u0, i + 1);
    if (MC.gradeCell(sh, k, MC.readEntry(p ? `=${q}` : `=1/${q}`)).ok) fail(`fx accepts an upside-down rate in column ${i + 1}`);
  });
}
// Days before the two newest models joined keep the model they had
if (MC.dailyKind('2026-12-22') !== MC.rng('week:4').shuffle(MC.KINDS.slice(0, 7))[6]) fail('an old daily changed its model');
for (const kind of MC.KINDS) if (!MC.KIND_NAMES[kind] || !MC.GEN[kind]) fail(`${kind} has no name or generator`);
const sameA = JSON.stringify(MC.generate('lbo', 'x', {}).rows), sameB = JSON.stringify(MC.generate('lbo', 'x', {}).rows);
if (sameA !== sameB) fail('generator is not deterministic');
if (JSON.stringify(MC.daily('2026-12-01').rows) === JSON.stringify(MC.daily('2026-12-02').rows)) fail('two days produced the same daily');
console.log(`  ${genCount} puzzles checked`);

// engine spot checks
const ev = (f) => MC.evaluate(MC.parse(f), () => null);
const eq = (f, want) => { const v = ev(f); const good = JSON.stringify(v) === JSON.stringify(want) || (typeof v === 'number' && Math.abs(v - want) < 1e-9); console.log(`${good ? 'ok  ' : 'FAIL'} ${f} = ${JSON.stringify(v)}`); if (!good) fails++; };
console.log('\nengine:');
eq('=-2^2', 4); eq('=2^-1', 0.5); eq('=1+2*3', 7); eq('=(1+2)*3', 9); eq('=5%', 0.05); eq('=IF(1>2,"a","b")', 'b');
eq('=ROUND(2.345,2)', 2.35); eq('=NPV(0.1,100,100)', 100 / 1.1 + 100 / 1.21); eq('=1/0', { err: '#DIV/0!' });
eq('=MAX(3,9,2)', 9); eq('=MEDIAN(1,5,3,4)', 3.5);
console.log(MC.shiftFormula('=C5*(1+$B$3)+D$2+SUM(B1:C1)+LOG10(2)', 1, 1));
console.log(MC.shiftFormula('=B1', 0, -1));
console.log(fails ? `\n${fails} FAILURES` : '\nALL PASS');
process.exit(fails ? 1 : 0);

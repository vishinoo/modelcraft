#!/usr/bin/env node
/* Publishes the daily models: one checked JSON file per day in public/daily.
   Run by .github/workflows/daily.yml every day, or by hand with `npm run daily`.
   It covers yesterday (still today west of UTC) to three days ahead, so every time zone has its file before midnight and a missed run does no harm.
   A file that exists is never rewritten: once a day's model is out, it stays the same for everybody. */
const fs = require('fs');
const path = require('path');
for (const f of ['engine', 'model', 'gen']) require(`../public/${f}.js`);
const MC = globalThis.MC;
const DIR = path.join(__dirname, '../public/daily');
const DAYS = 5, TRIES = 20;
const todayUTC = () => new Date().toISOString().slice(0, 10);

// Every answer must work out to a number and be accepted, and typing that number in must be refused.
function problems(def, ds) {
  const out = [];
  if (def.id !== `daily-${ds}`) out.push(`id is ${def.id}`);
  const sh = MC.buildLevel(def), get = MC.makeGetter(sh, { mode: 'ref' });
  if (!sh.targets.length) out.push('nothing to solve');
  for (const k of sh.targets) {
    const c = sh.cells.get(k), v = get(c.r, c.c);
    if (typeof v !== 'number' || !isFinite(v)) { out.push(`${c.addr} = ${JSON.stringify(v)}`); continue; }
    if (!MC.gradeCell(sh, k, MC.readEntry(c.sol)).ok) out.push(`${c.addr}: answer rejected`);
    if (MC.gradeCell(sh, k, MC.readEntry(String(v))).ok) out.push(`${c.addr}: typed number accepted`);
  }
  return out;
}

function publish(from = MC.addDays(todayUTC(), -1), dir = DIR) {
  fs.mkdirSync(dir, { recursive: true });
  const made = [];
  for (let i = 0; i < DAYS; i++) {
    const ds = MC.addDays(from, i), file = path.join(dir, `${ds}.json`);
    if (fs.existsSync(file)) continue;
    let def, bad;
    for (let t = 0; t < TRIES; t++) {
      def = JSON.parse(JSON.stringify(MC.makeDaily(ds, t)));
      bad = problems(def, ds);
      if (!bad.length) break;
      console.warn(`${ds} try ${t + 1}: ${bad[0]}`);
    }
    if (bad.length) throw new Error(`No sound model for ${ds} after ${TRIES} tries: ${bad.join('; ')}`);
    fs.writeFileSync(file, JSON.stringify(def) + '\n');
    made.push(ds);
    console.log(`${ds}: ${MC.KIND_NAMES[def.kind]}, ${def.company}`);
  }
  if (!made.length) console.log('Already up to date.');
  return made;
}

module.exports = { publish, problems, todayUTC, DIR };
if (require.main === module) publish();

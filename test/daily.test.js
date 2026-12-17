// The daily publisher: files it makes, files already published, and what happens when a model is unsound.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { publish, problems, todayUTC, DIR } = require('../scripts/daily.js');
const MC = globalThis.MC;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-'));
const read = (ds, d = dir) => JSON.parse(fs.readFileSync(path.join(d, `${ds}.json`), 'utf8'));

assert.deepEqual(publish('2026-12-30', dir), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
assert.deepEqual(read('2027-01-01'), JSON.parse(JSON.stringify(MC.daily('2027-01-01'))), 'published and built-in models agree');
assert.deepEqual(publish('2026-12-30', dir), [], 'a second run changes nothing');
assert.deepEqual(publish('2026-12-31', dir), ['2027-01-04'], 'the next day adds one model');

const real = MC.makeDaily;
MC.makeDaily = (ds, t) => { const d = real(ds, t); return t ? d : { ...d, id: 'broken' }; };
assert.deepEqual(publish('2027-01-01', dir), ['2027-01-05']);
assert.equal(problems(read('2027-01-05'), '2027-01-05').length, 0, 'an unsound model is swapped for another');
MC.makeDaily = (ds, t) => ({ ...real(ds, t), id: 'broken' });
assert.throws(() => publish('2027-01-02', dir), /No sound model/);
assert(!fs.existsSync(path.join(dir, '2027-01-06.json')), 'nothing unsound is written');
MC.makeDaily = real;
fs.rmSync(dir, { recursive: true });

for (let i = 0; i < 400; i++) { const ds = MC.addDays('2026-12-16', i); assert.deepEqual(problems(MC.makeDaily(ds), ds), [], ds); }
const live = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f >= todayUTC()) : [];
for (const f of live) { const ds = f.slice(0, 10); assert.deepEqual(problems(read(ds, DIR), ds), [], f); }
console.log(`400 daily models and ${live.length} published files checked\nALL PASS`);

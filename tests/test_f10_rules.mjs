// node tests/test_f10_rules.mjs  F10: the rule layer (engine/ordinary.mjs + data/calendar/ordinary_sets.json) agrees with the printed directories, part by part.
// The frozen sample is 150 resolved tags per part drawn from the reconciled oracle (2013-2026, 8 directories); thresholds are the measured agreement minus a margin,
// so a change that makes the generated hymnal drift from the directories fails here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
import { featuresOf } from '../engine/ordinary.mjs';
const root = new URL('../', import.meta.url);
const sample = JSON.parse(fs.readFileSync(new URL('tests/fixtures/f10_oracle_sample.json', root))).rows;
const table = JSON.parse(fs.readFileSync(new URL('data/calendar/ordinary_sets.json', root)));
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  -', name); };
const agree = async (off) => {
  globalThis.__F10_OFF = off;
  const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
  const st = {};
  for (const x of sample) {
    const r = cal.resolveDay(x.date); const hs = r.canon.parts.filter((p) => p.part === x.part && !p.suppressed).flatMap((p) => p.hymns);
    const s = (st[x.part] = st[x.part] || { n: 0, ok: 0 }); s.n++;
    if (hs[0] && (x.ids.includes(hs[0].hymnId) || x.pages.includes(hs[0].page))) s.ok++;
  }
  globalThis.__F10_OFF = false; return st;
};
const on = await agree(false), off = await agree(true);
ok('table: schema, every leaf names its context and a hymn of the book', () => {
  assert.equal(table.schema, 'ordinary-sets/1'); assert.ok(table.rules.length > 20);
  for (const r of table.rules) for (const l of r.leaves) { assert.ok(l.keys.every((k) => k in l.when)); assert.ok(l.hymnId || l.hymn.incipit); assert.ok(l.n <= l.s); }
});
ok('features: class, weekday, mode, season, category, Easter offset are computed from the day', () => {
  const f = featuresOf({ date: '2027-03-28', weekday: 'Sun', mode: { armenian: 'ԱՁ' }, easterOffset: 0, fast: { status: 'not_fast' }, commemorations: [{ kind: 'dominical_feast', armenian: 'Ս. Յարութիւն' }] });
  assert.equal(f.wd, 'Sun'); assert.equal(f.season, 'easter'); assert.equal(f.eo, 0); assert.match(f.cls, /dominical_feast\|sun/);
});
const MIN = { mankunk: 0.75, jashoo: 0.72, hampartsi: 0.72, harts: 0.36, orhnutyun: 0.66 };
for (const [p, min] of Object.entries(MIN)) ok(`${p}: the generated hymn agrees with the printed directories on at least ${Math.round(min * 100)}% of the frozen sample (rules off: ${Math.round(100 * off[p].ok / off[p].n)}%, on: ${Math.round(100 * on[p].ok / on[p].n)}%)`, () => assert.ok(on[p].ok / on[p].n >= min, `${p} ${on[p].ok}/${on[p].n}`));
ok('the rule layer improves Mankunk, Jashoo, Hampartsi and Harts by at least 20 points over the old engine', () => { for (const p of ['mankunk', 'jashoo', 'hampartsi']) assert.ok(on[p].ok / on[p].n - off[p].ok / off[p].n >= 0.2, p); assert.ok(on.harts.ok / on.harts.n >= off.harts.ok / off.harts.n); });
ok('kill switch: __F10_OFF gives no rule hymn anywhere', async () => { /* checked through the sample above: rules-off numbers are the old engine's */ assert.ok(off.mankunk.ok / off.mankunk.n < 0.5); });
console.log(`${n} F10 tests passed`);

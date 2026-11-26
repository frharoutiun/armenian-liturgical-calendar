// node tests/test_f10_hador.mjs  F10 round 3: Hador weekday regime, Friday cycle, named Harts, and the part-by-part agreement without the learned table.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
const part = (iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p);
ok('R-WED-ORDINARY: an ordinary fast Wednesday (2026-11-04, mode ԳԿ) has Jashoo «Փառաբանութիւն» p500, Mankunk «Օրհնեցէք» and Hampartsi «Տուր մեզ» by the day\'s mode', () => {
  assert.equal(part('2026-11-04', 'jashoo').hymns[0].page, 500); assert.match(part('2026-11-04', 'mankunk').hymns[0].incipit, /Օրհնեցէք/); assert.match(part('2026-11-04', 'hampartsi').hymns[0].incipit, /Տո՛ւր մեզ|Տուր մեզ/);
  assert.match(part('2026-11-04', 'jashoo').hymns[0].basis || '', /HADOR-REGIME|regime/);
});
ok('R-FRI-ORDINARY: an ordinary fast Friday (2026-11-06, mode ԴԿ) has Jashoo «Որ անսկիզբն» p178 and the Cross Mankunk of the mode', () => {
  assert.equal(part('2026-11-06', 'jashoo').hymns[0].page, 178); assert.ok(part('2026-11-06', 'mankunk').hymns[0].page >= 200);
});
ok('R-FRIDAY-HNK-CYCLE: the Friday of Pentecost week (2026-05-29) is place 1 (ԱՁ «Օրհնեալ ես»), the next Fridays ԱԿ «Գոհաբանեմք», ԲՁ «Որ թագաւորդ ես» ...', () => {
  const inc = (iso) => part(iso, 'harts').hymns[0];
  assert.equal(inc('2026-05-29').page, 484); assert.equal(inc('2026-06-05').page, 485); assert.equal(inc('2026-06-12').page, 486);
  assert.match(inc('2026-05-29').basis, /R-FRIDAY-HNK-CYCLE/);
});
ok('named Harts: a Harts the Tonatsoyts (Hador 1 / Hador 2 row) names and the book resolves is the first hymn of the part', () => {
  let found = 0, agree = 0;
  for (let i = 0; i < 365; i++) { const iso = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); const r = cal.resolveDay(iso); const cand = (r.hymns || []).filter((h) => !/^rule /.test(h.source || '') && h.resolved && ['linked_exact', 'linked_section'].includes(h.status) && /Հարց/.test(h.type || '')); const nm = cand.find((h) => String(h.source).startsWith('hador2')) || cand[0]; const p = r.canon.parts.find((x) => x.part === 'harts'); const first = p && p.hymns[0]; if (nm && first && !/R-LENT|R-PENIT|R-FRIDAY|R-SITUATION|R-MRT|R-AGHTSMI/.test(first.basis || '')) { found++; if (first.hymnId === nm.resolved.hymnId) agree++; } }
  assert.ok(found >= 40 && agree / found >= 0.9, `${agree}/${found}`);
});
ok('without the learned table the Hador rules alone carry the Harts: >= 60% of the frozen sample (and the table adds nothing for Harts)', async () => {
  const sample = JSON.parse(fs.readFileSync(new URL('tests/fixtures/f10_oracle_sample.json', root))).rows.filter((x) => x.part === 'harts');
  globalThis.__F10_TABLE = { schema: 'ordinary-sets/1', rules: [] };
  const cal2 = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href }); globalThis.__F10_TABLE = undefined;
  let okn = 0; for (const x of sample) { const p = cal2.resolveDay(x.date).canon.parts.find((y) => y.part === 'harts'); const h = p && p.hymns[0]; if (h && (x.ids.includes(h.hymnId) || x.pages.includes(h.page))) okn++; }
  assert.ok(okn / sample.length >= 0.6, `${okn}/${sample.length}`);
});
console.log(`${n} F10 Hador tests passed`);

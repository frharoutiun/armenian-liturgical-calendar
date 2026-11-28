// node tests/test_f10_pointer.mjs  F10 round 2: the Great Lent Harts table and the running pointer of the penitence Harts (engine/pointer.mjs, data/calendar/harts_pointers.json).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const root = new URL('../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('data/calendar/harts_pointers.json', root)));
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  -', name); };
const harts = (iso) => cal.resolveDay(iso).canon.parts.find((p) => p.part === 'harts');
ok('data: the list of places, the two excluded hymns of Hador 1 ord.171 (both of mode ԴԿ), one start place', () => {
  assert.equal(data.schema, 'harts-pointers/1'); assert.ok(data.penitential.N >= 30); assert.equal(data.penitential.excluded.length, 2);
  assert.ok(data.penitential.excluded.every((e) => e.mode === 'ԴԿ')); assert.ok(data.penitential.fit.same_phase >= 0.9);
});
ok('Great Lent day 1 (Mon): «Որ հայիս քաղցրութեամբ» p96; day 2 «Որ համագոյից» p96 (Hador 1 ordinal 51 p.14 names the first)', () => {
  const a = harts('2026-02-16'), b = harts('2026-02-17');
  assert.equal(a.hymns[0].page, 96); assert.match(a.hymns[0].incipit.replace(/[՛՜]/g, ''), /Որ հայիս/); assert.equal(b.hymns[0].page, 96); assert.match(b.hymns[0].incipit.replace(/[՛՜]/g, ''), /համագոյ/);
  assert.match(a.hymns[0].basis, /R-LENT-HARTS-LIST/);
});
ok('Great Lent pages rise monotonically from p96 to the end of the list (one place per weekday)', () => {
  let last = 0, seen = 0;
  for (let i = 0; i < 40; i++) { const iso = new Date(Date.UTC(2026, 1, 16 + i)).toISOString().slice(0, 10); const d = cal.resolveDay(iso); if (d.easterOffset > -9 || ['Sat', 'Sun'].includes(d.weekday)) continue; const h = harts(iso); if (!/R-LENT/.test(h.hymns[0].basis || '')) continue; assert.ok(h.hymns[0].page >= last, iso + ' ' + h.hymns[0].page + ' < ' + last); last = h.hymns[0].page; seen++; }
  assert.ok(seen >= 15 && last >= 150, `${seen} days, last page ${last}`);
});
ok('running pointer: the running pointer names a hymn of the list on 25+ days and moves on from day to day (a few places have no hymn id yet and fall back)', () => {
  const eligible = []; for (let i = 0; i < 366; i++) { const iso = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); const h = harts(iso); if (h && h.hymns[0] && /R-PENIT-POINTER/.test(h.hymns[0].basis || '')) eligible.push([iso, h.hymns[0].hymnId]); }
  assert.ok(eligible.length >= 25, String(eligible.length));
  const ids = (data.penitential.st_places41 || data.penitential.st_places38 || data.penitential.st_places || data.penitential.places).map((p) => p.hymnId);
  assert.ok(eligible.every(([, id]) => ids.includes(id)));   // every pointer hymn is a place of the list
  const first = eligible.filter(([iso]) => iso >= '2026-06-01'); assert.ok(first.length >= 20 && new Set(first.map((x) => x[1])).size >= 15, 'the pointer moves on from day to day (not one hymn repeated)');
});
await (async () => { globalThis.__F10_PTR_OFF = true; const cal2 = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href }); const h = cal2.resolveDay('2026-02-16').canon.parts.find((p) => p.part === 'harts'); globalThis.__F10_PTR_OFF = false; assert.ok(!/R-LENT/.test((h.hymns[0] && h.hymns[0].basis) || '')); n++; console.log('ok  - kill switch: __F10_PTR_OFF leaves the old Harts'); })();
console.log(`${n} F10 pointer tests passed`);

// round 9 (learned from sacredtradition.am): Wednesdays 2026-06-17/24, 07-01 are series Գ, Դ, Ե of ԱՁ; the Դ place exists.
{ const cal2 = await (await import('../engine/calendar.mjs')).createCalendar();
  const inc = (d) => cal2.resolveDay(d).canon.parts.find((x) => x.part === 'harts').hymns[0].incipit;
  assert.match(inc('2026-06-17'), /յամենայնի/); assert.match(inc('2026-06-24'), /Երգէին/); assert.match(inc('2026-07-01'), /Բարեբանեալ/);
  console.log('ok  - sacredtradition.am Wednesdays 2026-06-17/24/07-01'); }
// round 11: R-AGHTSMI (Mon..Thu of the Arajavorats week) and its kill switch
{ const cal3 = await (await import('../engine/calendar.mjs')).createCalendar();
  const inc3 = (d) => cal3.resolveDay(d).canon.parts.find((x) => x.part === 'harts').hymns[0].incipit;
  assert.match(inc3('2026-01-26'), /Երգէին/); assert.match(inc3('2026-01-27'), /Փառաւորեա/); assert.match(inc3('2026-01-28'), /ապրեցուցեր|ապրեցուցե/); assert.match(inc3('2026-01-29'), /ահաւոր/);
  globalThis.__F10_AGH_OFF = true; globalThis.__F10_SITSET_OFF = true; assert.doesNotMatch(inc3('2026-01-26'), /Երգէին/); globalThis.__F10_AGH_OFF = false; globalThis.__F10_SITSET_OFF = false;   // round 16: the situation table (2019 left out) now also names it
  console.log('ok  - R-AGHTSMI 2026-01-26..29 and kill switch'); }
// round 24: P41 (41 places) + R1 narrow (numbered fast days with the cue are pointer days): R1 changes 2026-01-21 (kill switch read at resolve time)
{ const c0 = await createCalendar(); const h = (d) => { const r = c0.resolveDay(d); const p = (r.canon && r.canon.parts || r.parts || []).find((x) => x.part === 'harts'); return p && p.hymns[0] && p.hymns[0].hymnId; };
  const on = h('2026-01-21'); globalThis.__F10_R1_OFF = true; const c1 = await createCalendar(); const r1 = c1.resolveDay('2026-01-21'); const p1 = (r1.canon && r1.canon.parts || r1.parts || []).find((x) => x.part === 'harts'); const off = p1.hymns[0].hymnId; globalThis.__F10_R1_OFF = false;
  assert.notEqual(on, off, 'R1 changes 2026-01-21'); }
// round 24 R-AGHTSMI-NEXT-L: 2017-02-07 (Arajavorats Tuesday) follows the chain after the last Wednesday place; kill switch restores the fixed table
{ const g = async (off) => { if (off) globalThis.__F10_AGHNEXT_OFF = true; const c = await createCalendar(); const r = c.resolveDay('2017-02-07'); const p = (r.canon && r.canon.parts || r.parts || []).find((x) => x.part === 'harts'); globalThis.__F10_AGHNEXT_OFF = false; return p.hymns[0].hymnId + '|' + p.hymns[0].basis; };
  const on = await g(false), off = await g(true); assert.ok(/R-AGHTSMI-NEXT-L/.test(on) && !/R-AGHTSMI-NEXT-L/.test(off)); }

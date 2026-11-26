// node tests/test_f10_octave.mjs  F10 round 6: the n-th day of an octave takes the book's section of that ordinal (engine/octave.mjs, data/calendar/octave_families.json).
import assert from 'node:assert/strict';
import { createCalendar } from '../engine/calendar.mjs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
const orh = (iso) => cal.resolveDay(iso).canon.parts.find((p) => p.part === 'orhnutyun').hymns[0];
ok('Nativity / Theophany octave: days 3 to 7 take the sections of pp.29, 32, 35, 38, 41 (printed by the 2013 and 2026 directories)', () => {
  const pages = ['2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11', '2026-01-12'].map((d) => orh(d).page);
  assert.deepEqual(pages, [29, 32, 35, 38, 41]);
});
ok('the same days in another year (2013-01-08..12) give the same sections', () => assert.deepEqual(['2013-01-08', '2013-01-09', '2013-01-10', '2013-01-11', '2013-01-12'].map((d) => orh(d).page), [29, 32, 35, 38, 41]));
ok('Assumption octave (2nd and 3rd day) keep pp.333 and 337', () => { assert.equal(orh('2026-08-17').page, 333); assert.equal(orh('2026-08-18').page, 337); });
ok('kill switch __F10_OCT_OFF restores the old choice', async () => { globalThis.__F10_OCT_OFF = true; globalThis.__F10_SITSET_OFF = true; const c2 = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href }); const p = c2.resolveDay('2026-01-10').canon.parts.find((x) => x.part === 'orhnutyun').hymns[0].page; globalThis.__F10_OCT_OFF = false; globalThis.__F10_SITSET_OFF = false; assert.notEqual(p, 35); n++; console.log('ok  - kill switch'); });
console.log(`${n} F10 octave tests passed`);

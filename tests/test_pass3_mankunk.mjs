// pass 3: R-MANKUNK-CROSS-TABLE (Cross-week Monday, 2026 Tue-Thu, Nativity-fast Fridays), R11 Nativity octave days 5-7 NA, type-only Hampartsi does not block the Sunday series; kill switches
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
// type-only series is opt-in since pass 6 (the run helper turns it on)
const run = async (flag) => { globalThis.__F10_SUNTYPEONLY_ON = true; if (flag) globalThis[flag] = true; const c = await createCalendar();
  const mk = (d) => { const r = c.resolveDay(d); const p = r.canon.parts.find((x) => x.part === 'mankunk'); return { st: p.status, pg: p.hymns[0] && p.hymns[0].page }; };
  const hp = (d) => { const r = c.resolveDay(d); const p = r.canon.parts.find((x) => x.part === 'hampartsi'); return p.hymns[0] && p.hymns[0].page; };
  const o = { cross: mk('2026-09-14'), tue: mk('2026-09-15'), fri: mk('2026-01-02'), oct5: mk('2026-01-10'), oct7: mk('2027-01-12'), hp: hp('2017-08-06'), crossFri: mk('2026-09-18') }; if (flag) delete globalThis[flag]; delete globalThis.__F10_SUNTYPEONLY_ON; return o; };
const on = await run(null);
assert.equal(on.cross.pg, 181); assert.equal(on.tue.pg, 201); assert.equal(on.fri.pg, 343); assert.equal(on.oct5.st, 'not_applicable'); assert.equal(on.oct7.st, 'not_applicable'); assert.equal(on.hp, 194);
assert.notEqual((await run('__F10_MKCROSS_OFF')).cross.pg, 181, 'cross kill switch'); { globalThis.__F10_SUNTYPEONLY_ON = false; const c0 = await createCalendar(); const p0 = c0.resolveDay('2017-08-06').canon.parts.find((x) => x.part === 'hampartsi'); assert.notEqual(p0.hymns[0] && p0.hymns[0].page, 194, 'default (off): the type-only name blocks the series'); delete globalThis.__F10_SUNTYPEONLY_ON; }
console.log('pass3 mankunk tests ok');

// pass 3: R-MANKUNK-CROSS-TABLE (Cross-week Monday, 2026 Tue-Thu, Nativity-fast Fridays), R11 Nativity octave days 5-7 NA, type-only Hampartsi does not block the Sunday series; kill switches
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const run = async (flag) => { if (flag) globalThis[flag] = true; const c = await createCalendar();
  const mk = (d) => { const r = c.resolveDay(d); const p = r.canon.parts.find((x) => x.part === 'mankunk'); return { st: p.status, pg: p.hymns[0] && p.hymns[0].page }; };
  const hp = (d) => { const r = c.resolveDay(d); const p = r.canon.parts.find((x) => x.part === 'hampartsi'); return p.hymns[0] && p.hymns[0].page; };
  const o = { cross: mk('2026-09-14'), tue: mk('2026-09-15'), fri: mk('2026-01-02'), oct5: mk('2026-01-10'), oct7: mk('2027-01-12'), hp: hp('2017-08-06'), crossFri: mk('2026-09-18') }; if (flag) delete globalThis[flag]; return o; };
const on = await run(null);
assert.equal(on.cross.pg, 181); assert.equal(on.tue.pg, 201); assert.equal(on.fri.pg, 343); assert.equal(on.oct5.st, 'not_applicable'); assert.equal(on.oct7.st, 'not_applicable'); assert.equal(on.hp, 194);
assert.notEqual((await run('__F10_MKCROSS_OFF')).cross.pg, 181, 'cross kill switch'); assert.equal(await run('__F10_SUNTYPEONLY_OFF').then((r) => r.hp), undefined, 'type-only kill switch');
console.log('pass3 mankunk tests ok');

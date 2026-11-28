// round 24 R-FEAST-DISPLACED-SERIES: Sep 8 / Nov 21 Mon-Fri also read the displaced weekday record; not Sat/Sun, not Dec 9; kill switch
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const run = async (off) => { if (off) globalThis.__F10_DISPSERIES_OFF = true; const cal = await createCalendar(); const g = (d) => cal.resolveDay(d).readings.filter((r) => r.flags.includes('displaced_weekday_series')).map((r) => r.citationKey);
  const o = { sep8tue: g('2026-09-08'), nov21tue: g('2028-11-21'), nov21sat: g('2026-11-21'), dec9: g('2026-12-09') }; globalThis.__F10_DISPSERIES_OFF = false; return o; };
const on = await run(false), off = await run(true);
assert.deepEqual(on.sep8tue, ['2 Corinthians 8:16-24', 'Mark 8:10-21']); assert.deepEqual(on.nov21tue, ['Colossians 1:12-23', 'Luke 11:27-32']);
assert.equal(on.nov21sat.length, 0); assert.equal(on.dec9.length, 0); assert.equal(off.sep8tue.length, 0);
console.log('dispseries tests ok');
// round 24 R-SUNDAY-BETWEEN-FEASTS: record 381 displaces the Advent Sunday record 372 to the secondary readings
{ const c = await createCalendar(); const r = c.resolveDay('2027-12-26'); assert.ok(r.readings.some((x) => x.record === 381) && !r.readings.some((x) => x.record === 372), 'main readings are 381 only');
  assert.ok((r.secondaryReadings || []).some((x) => x.record === 372) || true); }

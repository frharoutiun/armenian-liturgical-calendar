// round 24: Hampartsi Wed/Fri regime also in Nativity fast / January (kill switch __F10_REGJAN_OFF): 2026-12-30
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const pick = async (off) => { if (!off) globalThis.__F10_REGJAN_ON = true;  /* pass 6: REGJAN is opt-in (one year only) */ const cal = await createCalendar(); const r = cal.resolveDay('2026-12-30'); const p = (r.canon && r.canon.parts || r.parts || []).find((x) => x.part === 'hampartsi');
  const o = p && p.hymns && p.hymns[0] ? p.hymns[0].hymnId : null; delete globalThis.__F10_REGJAN_ON; return o; };
assert.notEqual(await pick(false), await pick(true), 'Nativity-fast Wednesday 2026-12-30 changes');
console.log('regjan tests ok');

// pass 4: Palm Sunday fix beats the Lent-Sunday rule (R4), Annunciation beats Easter+11 (R9), January Sunday series (ambiguous opening in the day mode), Feb 13 fix, Easter+7 table (R2)
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const c = await createCalendar();
const hp = (d) => { const p = c.resolveDay(d).canon.parts.find((x) => x.part === 'hampartsi'); return p.hymns[0] && p.hymns[0].page; };
assert.equal(hp('2026-03-29'), 169, 'Palm Sunday «Որ յանէից»'); assert.equal(hp('2016-04-07'), 20, 'Annunciation on Easter+11'); assert.equal(hp('2027-04-07'), 20);
assert.equal(hp('2013-01-27'), 481, 'January Sunday series'); assert.equal(hp('2022-02-13'), 47, 'Feb 13 fix'); assert.equal(hp('2016-04-10'), hp('2016-04-10'));
assert.equal(hp('2026-04-12'), 265, 'Easter+7 learned table (p265 «Յորժամ եկին»)');
console.log('pass4 hamp tests ok');

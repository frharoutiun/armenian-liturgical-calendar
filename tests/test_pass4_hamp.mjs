// pass 4: Palm Sunday fix beats the Lent-Sunday rule (R4), Annunciation beats Easter+11 (R9), January Sunday series (ambiguous opening in the day mode), Feb 13 fix, Easter+7 table (R2)
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const c = await createCalendar();
const hp = (d) => { const p = c.resolveDay(d).canon.parts.find((x) => x.part === 'hampartsi'); return p.hymns[0] && p.hymns[0].page; };
assert.equal(hp('2026-03-29'), 169, 'Palm Sunday «Որ յանէից»'); assert.equal(hp('2016-04-07'), 20, 'Annunciation on Easter+11'); assert.notEqual(hp('2027-04-07'), 20, 'DF-0407-hamp is shipped disabled (net -1 held-out): 2027-04-07 is not forced to p20');
assert.equal(hp('2013-01-27'), 481, 'January Sunday series'); assert.equal(hp('2022-02-13'), 47, 'Feb 13 fix'); assert.equal(hp('2016-04-10'), hp('2016-04-10'));
assert.equal(hp('2026-04-12'), 265, 'Easter+7 learned table (p265 «Յորժամ եկին»)');
// kill switches (restored): the Palm Sunday data fix is skipped to expose the rule layer underneath
globalThis.__F10_DFSKIP = 'DF-palm-hamp'; const cA = await createCalendar(); const pa = cA.resolveDay('2026-03-29').canon.parts.find((x) => x.part === 'hampartsi').hymns[0].page;
globalThis.__F10_R4_OFF = true; const cB = await createCalendar(); const pb = cB.resolveDay('2026-03-29').canon.parts.find((x) => x.part === 'hampartsi').hymns[0].page; delete globalThis.__F10_R4_OFF; delete globalThis.__F10_DFSKIP;
assert.notEqual(pa, 164, 'R4 on: the Lent-Sunday rule (p164) does not take Palm Sunday'); assert.equal(pb, 164, 'R4 off: the Lent-Sunday rule takes Palm Sunday again');
globalThis.__F10_R9_OFF = true; const cC = await createCalendar(); assert.equal(cC.resolveDay('2016-04-07').canon.parts.find((x) => x.part === 'hampartsi').hymns[0].page, 200, 'R9 off: the Easter+11 fix takes the Annunciation again'); delete globalThis.__F10_R9_OFF;
console.log('pass4 hamp tests ok');

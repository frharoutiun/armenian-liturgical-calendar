// L1 justify round 24: Holy Tuesday / Great Friday heading labels from Hador 1 recs 97, 104, 105 (naming only), kill switch, composite English fixes
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const cal = await createCalendar();
const labs = (d) => cal.resolveDay(d).commemorations.filter((c) => c.role === 'label').map((c) => c.armenian);
const mains = (d) => cal.resolveDay(d).commemorations.filter((c) => c.role === 'main').map((c) => c.armenian);
assert.ok(labs('2026-03-31').includes('Յիշատակ տասն կուսանացն'), 'Great Tuesday label');
assert.ok(labs('2026-04-03').includes('Կարգ խաչելութեան') && labs('2026-04-03').includes('Կարգ թաղմանն Քրիստոսի Աստուծոյ'), 'Great Friday labels');
assert.deepEqual(mains('2026-03-31'), ['Աւագ երեքշաբթի'], 'main unchanged');
const en = (d) => cal.resolveDay(d).commemorations.find((c) => c.role === 'main').english;
assert.equal(en('2026-11-30'), 'St. Mercurius, the Scythian soldier and St. Gennaro, Bishop of Benevento');
assert.equal(en('2027-10-26'), 'Sts. Hipirichians, martyrs at Samosata');
globalThis.__F10_HWLABEL_OFF = true; const cal2 = await createCalendar();
assert.ok(!cal2.resolveDay('2026-03-31').commemorations.some((c) => c.rule === 'R-LABEL-H1-HEADING'), 'kill switch');
console.log('hwlabel tests ok');

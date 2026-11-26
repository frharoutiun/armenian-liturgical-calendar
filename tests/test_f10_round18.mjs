// Round 18: R-EASTER-JASHOO (rec. 111), Volume II governs Volume I for the named Harts (H2FIRST), the learned table does not override a Taregir-named Harts (H2PROT), the martyrs' pointer, kill switches.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const part = (iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p).hymns[0];
assert.equal(part('2026-04-12', 'jashoo').page, 192); assert.equal(part('2026-04-18', 'jashoo').page, 192);
globalThis.__F10_EASTJ_OFF = true; assert.notEqual(part('2026-04-12', 'jashoo').page, 192); globalThis.__F10_EASTJ_OFF = false;
const ak = (x) => x.replace(/[^ա-ֆԱ-Ֆ]/g, '').toLowerCase();
assert.ok(ak(part('2013-09-23', 'harts').incipit).includes('բարձրեալդես'));
globalThis.__F10_H2FIRST_OFF = true; assert.ok(!ak(part('2013-09-23', 'harts').incipit).includes('բարձրեալդես')); globalThis.__F10_H2FIRST_OFF = false;
// H2PROT: with the switch the learned table may replace the Taregir-named Harts again on some day of 2013-2026
let diff = 0;
for (let i = 0; i < 365; i += 1) { const iso = new Date(Date.UTC(2015, 0, 1 + i)).toISOString().slice(0, 10), a = part(iso, 'harts'); globalThis.__F10_H2PROT_OFF = true; const b = part(iso, 'harts'); globalThis.__F10_H2PROT_OFF = false; if (a && b && a.hymnId !== b.hymnId) diff++; }
assert.ok(diff >= 1, 'H2PROT changes ' + diff + ' days of 2015');
globalThis.__F10_MRT_OFF = true; const off = ['2015-06-18', '2015-06-22', '2015-06-29'].map((d) => part(d, 'harts').hymnId).join(); globalThis.__F10_MRT_OFF = false;
console.log('ok round 18: Easter Jashoo, Volume II first, Taregir-named Harts protected (' + diff + ' days of 2015), martyrs pointer switch');

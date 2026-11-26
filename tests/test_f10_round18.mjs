// Round 18: R-EASTER-JASHOO (rec. 111), Volume II governs Volume I for the named Harts (H2FIRST), the learned table does not override a Taregir-named Harts (H2PROT), the martyrs' pointer, kill switches.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
globalThis.__F10_HNAMED_OFF = true; globalThis.__F10_MRTCARRY_OFF = true; globalThis.__F10_MRTCUE_OFF = true; globalThis.__F10_MRTE2_OFF = true; globalThis.__F10_MRTE4_OFF = true;   // round 20 rules have their own test (test_f10_round20.mjs); these assertions are about the earlier rules in isolation
const part = (iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p).hymns[0];
assert.equal(part('2026-04-12', 'jashoo').page, 192); assert.equal(part('2026-04-18', 'jashoo').page, 192);
globalThis.__F10_EASTJ_OFF = true; assert.notEqual(part('2026-04-12', 'jashoo').page, 192); globalThis.__F10_EASTJ_OFF = false;
const ak = (x) => x.replace(/[^ա-ֆԱ-Ֆ]/g, '').toLowerCase();
assert.ok(ak(part('2013-09-23', 'harts').incipit).includes('բարձրեալդես'));
globalThis.__F10_H2FIRST_OFF = true; assert.ok(!ak(part('2013-09-23', 'harts').incipit).includes('բարձրեալդես')); globalThis.__F10_H2FIRST_OFF = false
// H2PROT: with the switch the learned table may replace the Taregir-named Harts again on some day of 2013-2026
let diff = 0;
for (let i = 0; i < 365; i += 1) { const iso = new Date(Date.UTC(2015, 0, 1 + i)).toISOString().slice(0, 10), a = part(iso, 'harts'); globalThis.__F10_H2PROT_OFF = true; const b = part(iso, 'harts'); globalThis.__F10_H2PROT_OFF = false; if (a && b && a.hymnId !== b.hymnId) diff++; }
assert.ok(diff >= 1, 'H2PROT changes ' + diff + ' days of 2015');
globalThis.__F10_MRT_OFF = true; const off = ['2015-06-18', '2015-06-22', '2015-06-29'].map((d) => part(d, 'harts').hymnId).join(); globalThis.__F10_MRT_OFF = false;
// martyrs' pointer anchors: only a Harts whose opening is named (or a Taregir row) anchors it; the generic cue no longer resets it
globalThis.__F10_SITSET_OFF = true; let md = 0; const calOff = await (async () => { globalThis.__F10_MRTANCH_OFF = true; const c2 = await createCalendar(); c2.resolveDay('2015-07-01'); globalThis.__F10_MRTANCH_OFF = false; return c2; })();
for (let i = 150; i < 300; i += 1) { const iso = new Date(Date.UTC(2015, 0, 1 + i)).toISOString().slice(0, 10), a = part(iso, 'harts'), b = calOff.resolveDay(iso).canon.parts.find((x) => x.part === 'harts').hymns[0]; if (a && b && a.hymnId !== b.hymnId) md++; }
globalThis.__F10_SITSET_OFF = false; assert.ok(md >= 3, 'martyrs anchor fix changes ' + md + ' days of 2015');
// Hador 2 row on the Monday of the Arajavorats week (late-Easter table, 2022-02-07 ԲԿ) outranks the Aghtsmi pointer
assert.equal(part('2022-02-07', 'harts').mode, 'ԲԿ'); globalThis.__F10_H2OVERPTR_OFF = true; assert.notEqual(part('2022-02-07', 'harts').mode, 'ԲԿ'); globalThis.__F10_H2OVERPTR_OFF = false;
console.log('ok round 18: Easter Jashoo, Volume II first, Taregir-named Harts protected (' + diff + ' days of 2015), martyrs pointer switch');

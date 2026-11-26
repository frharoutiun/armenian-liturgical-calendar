// Round 16: January pointer carry-over (R-PENIT-JAN), the rule Harts built from its own canon place (HPFIX), the 2026 edition override (y2026) and their kill switches.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
globalThis.__F10_HNAMED_OFF = true; globalThis.__F10_MRTCARRY_OFF = true; globalThis.__F10_MRTCUE_OFF = true; globalThis.__F10_MRTE2_OFF = true; globalThis.__F10_MRTE4_OFF = true; globalThis.__F10_FRIE5_OFF = true;   // round 20 rules have their own test (test_f10_round20.mjs); these assertions are about the earlier rules in isolation
const harts = (iso) => cal.resolveDay(iso).canon.parts.find((x) => x.part === 'harts').hymns[0];
// January Wednesdays: the pointer goes on after the new year (the site prints ԴԿ Ե on 2026-01-14 and ԴԿ Զ on 2026-01-21)
globalThis.__F10_SITSET_OFF = true;
assert.equal(harts('2026-01-14').mode, 'ԴԿ'); assert.equal(harts('2026-01-21').mode, 'ԴԿ');
globalThis.__F10_JAN_OFF = true; assert.notEqual(harts('2026-01-14').mode, 'ԴԿ'); globalThis.__F10_JAN_OFF = false;
// Friday cycle place 5 (ԳՁ) used to show the ԱԿ hymn under the cycle's basis
assert.equal(harts('2026-10-16').mode, 'ԳՁ'); assert.match(harts('2026-10-16').incipit, /Օ՛րհնեմք/);
globalThis.__F10_HPFIX_OFF = true; assert.equal(harts('2026-10-16').mode, 'ԱԿ'); globalThis.__F10_HPFIX_OFF = false;
globalThis.__F10_SITSET_OFF = false;
// 2026 edition: the Friday of 2026-06-19 prints ԲԿ (book order), the older years printed ԴԿ
assert.equal(harts('2026-06-19').mode, 'ԲԿ');
globalThis.__F10_ED2026_OFF = true; assert.equal(harts('2026-06-19').mode, 'ԴԿ'); globalThis.__F10_ED2026_OFF = false
assert.equal(harts('2022-07-01').mode, 'ԴԿ', 'past years keep the older editions\' print');
console.log('ok round 16: January carry-over, rule Harts from its canon place, 2026 edition override, kill switches');

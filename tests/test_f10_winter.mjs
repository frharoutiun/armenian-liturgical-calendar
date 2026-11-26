// Round 13: R-WINTER-SUNDAY-MODE (winter run of the Sunday series anchored at Oct 30 and Dec 22-28) and its kill switch.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const harts = (iso) => cal.resolveDay(iso).canon.parts.find((x) => x.part === 'harts').hymns[0];
// the Sundays whose engine pick had the right opening in the wrong mode are fixed (SITSET off isolates the rule)
globalThis.__F10_SITSET_OFF = true;
for (const [iso, mode] of [['2016-11-13', 'ԱՁ'], ['2017-11-19', 'ԱՁ'], ['2019-11-17', 'ԱՁ'], ['2026-11-15', 'ԱՁ']]) assert.equal(harts(iso).mode, mode, iso);
globalThis.__F10_WINTERSUN_OFF = true;
assert.notEqual(harts('2016-11-13').mode, 'ԱՁ'); globalThis.__F10_WINTERSUN_OFF = false;
globalThis.__F10_SITSET_OFF = false;
// every winter Sunday of 2026-2030 whose Harts the rule touched names the mode of its place in the run
let touched = 0;
for (let y = 2026; y <= 2030; y++) for (let d = 0; d < 60; d++) { const dt = new Date(Date.UTC(y, 9, 30 + d)); if (dt.getUTCDay() !== 0) continue; const h = harts(dt.toISOString().slice(0, 10)); if (h && /R-WINTER-SUNDAY-MODE/.test(h.basis || '')) { touched++; assert.ok(/mode (ԱՁ|ԱԿ|ԲՁ|ԲԿ|ԳՁ|ԳԿ|ԴԿ)/.test(h.basis)); } }
console.log('ok R-WINTER-SUNDAY-MODE: 4 wrong-mode Sundays fixed, kill switch, rule touched', touched, 'winter Sundays 2026-2030');

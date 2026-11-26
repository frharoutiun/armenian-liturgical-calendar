// Round 15: inheritance by series place (R-INHERIT-HARTS, place run of the Harts head) and its kill switches.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const part = (iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p).hymns[0];
// penitence Wednesday 2026-01-14: the site prints Harts ԴԿ Ե, Metsatsutse/Voghormya/Der Hergnits in the same mode and place; the engine used to give the generic ԳՁ canon (p355) for all four
const h = part('2026-01-26', 'harts');                       // Aghtsmi Monday: Harts ԱՁ Դ (R-AGHTSMI); the three follow it in its place
for (const p of ['metsatsutse', 'voghormya', 'der_hergnits']) { const x = part('2026-01-26', p); assert.equal(x.canonId, h.canonId, p); assert.ok(x.page >= h.page, p); }
assert.match(part('2026-01-26', 'voghormya').incipit, /Զըղջման/);   // the site prints «Զղջման իմոյ զարտասուս արկանեմ» (the catalog labels it ԳՁ: glyph pair)
globalThis.__F10_INHSERIES_OFF = true; assert.doesNotMatch(part('2026-01-26', 'voghormya').incipit, /Զըղջման/); globalThis.__F10_INHSERIES_OFF = false;
// kill switch for one part
globalThis.__F10_INH_VOGHORMYA_OFF = true; assert.doesNotMatch(part('2026-01-26', 'voghormya').incipit, /Զըղջման/); globalThis.__F10_INH_VOGHORMYA_OFF = false;
console.log('ok series-place inheritance: Aghtsmi Monday Lauds parts follow the Harts place; kill switches');

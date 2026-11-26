// Round 22: the year scrub (printed-directory overlay). A confident printed pick replaces the engine pick; a stated Hador opening wins and the conflict is flagged; the pointers are re-phased from the printed picks; kill switch.
import assert from 'node:assert';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const hp = JSON.parse(fs.readFileSync(new URL('../data/calendar/harts_pointers.json', import.meta.url), 'utf8'));
const part = (cal, iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p);
globalThis.__F10_SITSET_OFF = true;   // the learned situation table would hide the pointer (it names the same hymn from the directories); the scrub is tested against the rules alone
const base = await createCalendar();
const ptrDays = []; for (let tt = Date.UTC(2026, 3, 1); tt < Date.UTC(2026, 11, 1); tt += 864e5) { const iso = new Date(tt).toISOString().slice(0, 10); const h = part(base, iso, 'harts'); if (h && h.hymns[0] && /R-PENIT-POINTER/.test(h.hymns[0].basis || '')) ptrDays.push([iso, h.hymns[0].hymnId]); }
const other = hp.martyrs.cycle[0].hymnId, ov = {}; for (const [iso] of ptrDays) ov[iso] = { harts: { hymnId: other, incipit: 'x', tag: 'Հրց. test', confidence: 'high' } };
globalThis.__F10_OVERLAYS = { 2026: { days: ov } };
const withOv = await createCalendar();
const replaced = ptrDays.filter(([iso]) => part(withOv, iso, 'harts').hymns[0].hymnId === other);
assert.ok(replaced.length >= 5, 'the printed pick replaces the engine pick on the days no Hador opening names (' + replaced.length + ' of ' + ptrDays.length + ')');
const day = replaced[0][0], before = replaced[0][1]; assert.equal(part(withOv, day, 'harts').source, 'printed_overlay');
globalThis.__F10_SCRUB_OFF = true; assert.equal(part(await createCalendar(), day, 'harts').hymns[0].hymnId, before, 'kill switch'); globalThis.__F10_SCRUB_OFF = false;
// a stated Hador opening wins and the conflict is flagged: 2026-06-14 (Sunday) is named by Hador 1 record 182 / the Taregir row
const sun = '2026-06-14', hb = part(base, sun, 'harts').hymns[0].hymnId, hother = hp.martyrs.cycle.find((e) => e.hymnId !== hb).hymnId;
globalThis.__F10_OVERLAYS = { 2026: { days: { [sun]: { harts: { hymnId: hother, incipit: 'x', tag: 'Հրց. test', confidence: 'high' } } } } };
const c2 = await createCalendar(); const r = c2.resolveDay(sun);
assert.equal(r.canon.parts.find((x) => x.part === 'harts').hymns[0].hymnId, hb, 'the stated Hador opening wins');
assert.ok((r.canon.scrubConflicts || []).length >= 1, 'the conflict is flagged');
// re-phasing: a deliberately mis-phased penitence pointer is restored by the printed picks of the year
globalThis.__F10_OVERLAYS = undefined;
const t = JSON.parse(JSON.stringify(hp)); t.penitential.st_start = (t.penitential.st_start || 0) + 3; globalThis.__F10_PTR = t;
const cm = await createCalendar(); const wd = day;   // a day the penitence pointer decides and no Hador opening names
const good = part(base, wd, 'harts').hymns[0].hymnId, bad = part(cm, wd, 'harts').hymns[0].hymnId; assert.notEqual(good, bad, 'the mis-phased pointer is wrong');
const days = {}; for (let tt = Date.UTC(2026, 0, 1); tt < Date.UTC(2027, 0, 1); tt += 864e5) { const iso = new Date(tt).toISOString().slice(0, 10); const h = part(base, iso, 'harts'); if (h && h.hymns[0] && h.hymns[0].basis && /R-PENIT-POINTER/.test(h.hymns[0].basis) && iso !== wd) days[iso] = { harts: { hymnId: h.hymns[0].hymnId, incipit: 'x', tag: 'printed', confidence: 'high' } }; }
globalThis.__F10_OVERLAYS = { 2026: { days } };
const cr = await createCalendar(); assert.equal(part(cr, wd, 'harts').hymns[0].hymnId, good, 'the printed picks re-phase the pointer');
console.log('ok round 22: printed overlay, Hador wins + conflict flag, kill switch, pointer re-phasing');

// owner-decisions/2: every op kind consumed by the engine changes exactly the intended dates (mode, switch, fast, name, label_role, series_member, hymn with comm_text, collision switch)
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const D = (id, kind, scope, choice, extra = {}) => ({ id, kind, scope, choice, source: 'owner', timestamp: '2026-11-29T10:00:00Z', ...extra });
const doc = (...d) => ({ schema: 'owner-decisions/2', decisions: d });
const FLAGS = ['__F10_NAMES_PROV_ON', '__F10_COLL_SECOND_ON', '__F10_COMPOSED_OFF', '__F10_DISPSERIES_OFF'];
const cal = async (dec) => { for (const f of FLAGS) delete globalThis[f]; if (dec) globalThis.__F10_OWNERDEC = dec; else delete globalThis.__F10_OWNERDEC; return createCalendar(); };
const day = (c, d) => c.resolveDay(d);
const part = (c, d, p) => day(c, d).canon.parts.find((x) => x.part === p);
const base = await cal(null);
const dates = (s, n) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(...s.split('-').map((v, k) => k === 1 ? +v - 1 : +v)) + i * 864e5).toISOString().slice(0, 10));
const changed = (a, b, ds, f) => ds.filter((d) => JSON.stringify(f(a, d)) !== JSON.stringify(f(b, d)));
// fast: Easter+45 Wednesday 2026 (2026-05-20) only
let c = await cal(doc(D('t-fast', 'fast', { eo: 45, weekday: 'Wed' }, { status: 'not_fast' })));
assert.equal(day(base, '2026-05-20').fasting.status, 'fast'); assert.equal(day(c, '2026-05-20').fasting.status, 'not_fast'); assert.match(day(c, '2026-05-20').fasting.basis, /owner decision t-fast/);
assert.deepEqual(changed(base, c, dates('2026-05-15', 14), (x, d) => day(x, d).fasting.status), ['2026-05-20'], 'only the Easter+45 Wednesday changes in that fortnight');
// switch: provisional names on -> 2026-01-01 gains «New Year»
c = await cal(doc(D('t-sw', 'switch', { area: 'engine' }, { flag: '__F10_NAMES_PROV_ON', value: true })));
const en = (x, d) => day(x, d).commemorations.map((y) => y.english || '').join('|');
assert.ok(!en(base, '2026-01-01').includes('New Year') && en(c, '2026-01-01').includes('New Year'));
// name: Armenian only for the New Year label (switch on, name off)
c = await cal(doc(D('t-sw', 'switch', { area: 'engine' }, { flag: '__F10_NAMES_PROV_ON', value: true }), D('t-name', 'name', { armenian: 'Կաղանդ, Տարեմուտ' }, { english: null })));
assert.ok(!en(c, '2026-01-01').includes('New Year'), 'name decision removes the English'); assert.ok(en(c, '2026-05-31').includes('Beginning of the Sundays'), 'other provisional names untouched');
// label_role: Barekendan of the Cross, two mains on 2026-09-06
c = await cal(doc(D('t-lab', 'label_role', { kind: 'barekendan_cross' }, { role: 'label' })));
const roles = (x, d) => day(x, d).commemorations.filter((y) => /Բարեկենդան\s+Ս\.?\s*Խաչի/.test(y.armenian)).map((y) => y.role);
assert.ok(roles(base, '2026-09-06').includes('main')); assert.ok(!roles(c, '2026-09-06').includes('main'));
// mode: change the mode of one catalog hymn; only days that show it change
const hid = part(base, '2026-12-08', 'jashoo').hymns[0].hymnId;
c = await cal(doc(D('t-mode', 'mode', { hymnId: hid }, { mode: 'ԴԿ' })));
const hm = (x, d) => part(x, d, 'jashoo').hymns.map((h) => h.mode);
assert.deepEqual(hm(c, '2026-12-08'), part(base, '2026-12-08', 'jashoo').hymns.map(() => 'ԴԿ'));
assert.deepEqual(changed(base, c, ['2026-12-09', '2026-12-10', '2026-12-11'], hm), [], 'days without that hymn keep their modes');
// series_member: ԲԿ martyrs day Jashoo (ER-J1) uses the owner's member
let bk = null; for (const d of dates('2027-01-01', 366)) { const p = part(base, d, 'jashoo'); if (p.hymns[0] && /ER-J1/.test(p.hymns[0].basis || '') && day(base, d).mode.armenian === 'ԲԿ') { bk = d; break; } }
assert.ok(bk, 'a ԲԿ ER-J1 day exists'); c = await cal(doc(D('t-ser', 'series_member', { part: 'jashoo', mode: 'ԲԿ' }, { hymnId: 'SH808bbaf980' })));
assert.equal(part(c, bk, 'jashoo').hymns[0].hymnId, 'SH808bbaf980');
// hymn with comm_text (v2 scope): Sahak and Hovsep
const sd = dates('2027-06-01', 40).find((d) => (day(base, d).commemorations || []).some((y) => /Սահակայ/.test(y.armenian || '')));
if (sd) { c = await cal(doc(D('t-h', 'hymn', { part: 'jashoo', comm_text: 'Սահակայ եւ Յովսեփայ' }, { hymnId: 'SH3aafac72a7' }))); assert.equal(part(c, sd, 'jashoo').hymns[0].hymnId, 'SH3aafac72a7'); }
// collision switch: 2026-10-27 the second record's readings become main (J2: 2026-12-05 is now decided by the printed lists, data/calendar/collision_governing.json, so the switch is tested on a day the first-commemoration rule still governs)
const keys = (x, d) => day(x, d).readings.map((r) => r.citationKey);
const kBase = keys(base, '2026-10-27');   // switch flags are process-global (read at resolve time): read the baseline first
c = await cal(doc(D('t-sw2', 'switch', { area: 'engine' }, { flag: '__F10_COLL_SECOND_ON', value: true })));
assert.ok(!kBase.includes('Isaiah 66:18-21') && keys(c, '2026-10-27').includes('Isaiah 66:18-21'));
// invalid kinds / flags are ignored
c = await cal(doc(D('t-bad', 'switch', { area: 'engine' }, { flag: '__F10_NOT_ALLOWED', value: true }))); assert.equal(globalThis.__F10_NOT_ALLOWED, undefined);
for (const f of FLAGS) delete globalThis[f]; delete globalThis.__F10_OWNERDEC;
console.log('owner decisions v2 tests ok');

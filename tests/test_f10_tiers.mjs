// Round 14b: secondary situation keys (ex: Easter offset outside the window, wk: weekday + label) and the kill switch __F10_SITTIER_OFF.
import assert from 'node:assert';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const tab = JSON.parse(fs.readFileSync(new URL('../data/calendar/situation_sets.json', import.meta.url), 'utf8'));
for (const p of ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']) { const ks = Object.keys(tab.rules[p]); assert.ok(ks.some((k) => k.startsWith('ex:')) && ks.some((k) => k.startsWith('wk:')), p + ' has tier rules'); }
for (const p of ['jashoo', 'hampartsi']) assert.ok(Object.keys(tab.rules[p]).some((k) => k.startsWith('fn:')), p + ' has fn: rules (weekday + label of the Sunday that ends the week)');
const cal = await createCalendar();
// Friday 2013-08-16 (week of the Dormition Sunday) takes the Jashoo the directories print for that Friday in every year
const fri = cal.resolveDay('2013-08-16').canon.parts.find((x) => x.part === 'jashoo').hymns[0]; assert.ok(/R-SITUATION/.test(fri.basis || ''), 'Dormition-week Friday Jashoo by the fn: key');
const snapshot = () => { const o = {}; for (let i = 0; i < 365; i += 3) { const iso = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), r = cal.resolveDay(iso); o[iso] = r.canon.parts.map((p) => p.part + ':' + (p.hymns[0] ? p.hymns[0].hymnId : '-')).join('|'); } return o; };
const on = snapshot(); globalThis.__F10_SITTIER_OFF = true; const off = snapshot(); globalThis.__F10_SITTIER_OFF = false;
const changed = Object.keys(on).filter((k) => on[k] !== off[k]).length;
assert.ok(changed >= 20, 'the tier rules change the pick on ' + changed + ' of 122 sampled days');
assert.deepEqual(snapshot(), on, 'switching back restores the picks');
console.log('ok situation tiers: ex/wk rules for every part, changed', changed, 'sampled days of 2027, kill switch');

// every review item's RECOMMENDED option must map to no change of the engine output (the page recommends what the engine already does) unless it is explicitly listed as a known change
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs'; import assert from 'node:assert/strict';
const ITEMS = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/REVIEW/items.json';
if (!fs.existsSync(ITEMS)) { console.log('review items.json not present: skipped'); process.exit(0); }
const items = JSON.parse(fs.readFileSync(ITEMS, 'utf8')); const list = Array.isArray(items) ? items : items.items;
const MAP = JSON.parse(fs.readFileSync(new URL('../data/calendar/owner_item_ops.json', import.meta.url), 'utf8')).items;
const FLAGS = ['__F10_NAMES_PROV_ON', '__F10_COLL_SECOND_ON', '__F10_COMPOSED_OFF', '__F10_DISPSERIES_OFF', '__F10_PYFRI_OFF', '__F10_AGHNEXT_OFF', '__F10_MARTSET_OFF', '__F10_NAMEDOWN_ON', '__F10_EVELIST_OFF'];
const clear = () => { for (const f of FLAGS) delete globalThis[f]; delete globalThis.__F10_OWNERDEC; };
const dates = []; for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 864e5) dates.push(new Date(t).toISOString().slice(0, 10));
const sig = (c) => dates.map((d) => { const r = c.resolveDay(d); return JSON.stringify([r.fasting && r.fasting.status, r.commemorations.map((x) => [x.role, x.english]), r.readings.map((x) => x.citationKey), r.canon.parts.map((p) => [p.part, p.status, p.hymns.map((h) => h.hymnId)])]); }).join('\n');
clear(); const base = sig(await createCalendar());
const KNOWN_CHANGES = new Set([]);   // item ids whose recommended option intentionally changes output (none expected)
const bad = [];
for (const it of list) {
  const rec = it.recommended; if (!rec) continue; const ops = MAP[it.id] ? MAP[it.id][rec] : null;
  if (!ops || !Array.isArray(ops) || !ops.length) continue;   // no-op or advisory
  clear(); globalThis.__F10_OWNERDEC = { schema: 'owner-decisions/2', decisions: ops.map((o, k) => ({ id: 't' + k, source: 'owner', timestamp: '2026-11-29T00:00:00Z', ...o })) };
  const s = sig(await createCalendar()); if (s !== base && !KNOWN_CHANGES.has(it.id)) bad.push(it.id + ' [' + rec + ']');
  clear();
}
clear(); assert.deepEqual(bad, [], 'recommended options that would change the engine output: ' + bad.join(', '));
console.log('recommended options are no-ops: ok (' + list.length + ' items)');

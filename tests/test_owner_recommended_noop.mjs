// Every review item's RECOMMENDED option must leave the engine output unchanged (hymn ids AND modes, names, readings, fasting) over 2026-2028.
// FAILS (never skips) if the review items.json is missing. REVIEW_ITEMS env overrides the path.
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs'; import assert from 'node:assert/strict';
const ITEMS = process.env.REVIEW_ITEMS || '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/REVIEW/items.json';
if (!fs.existsSync(ITEMS)) { console.error('FAIL: review items.json not found at ' + ITEMS + ' (set REVIEW_ITEMS)'); process.exit(1); }
const items = JSON.parse(fs.readFileSync(ITEMS, 'utf8')); const list = Array.isArray(items) ? items : items.items;
assert.ok(list.length >= 82, 'expected the 82-item review page, found ' + list.length);
const MAP = JSON.parse(fs.readFileSync(new URL('../data/calendar/owner_item_ops.json', import.meta.url), 'utf8')).items;
const FLAGS = ['__F10_NAMES_PROV_ON', '__F10_COLL_SECOND_ON', '__F10_COMPOSED_OFF', '__F10_DISPSERIES_OFF', '__F10_PYFRI_OFF', '__F10_AGHNEXT_OFF', '__F10_MARTSET_OFF', '__F10_NAMEDOWN_ON', '__F10_EVELIST_OFF', '__F10_ANNUNSUN_ON', '__F10_ERJ5_ON', '__F10_REGJAN_ON', '__F10_SUNJASH_ON', '__F10_SUNTYPEONLY_ON', '__F10_DF_ENABLE_DISABLED'];
const clear = () => { for (const f of FLAGS) delete globalThis[f]; delete globalThis.__F10_OWNERDEC; };
const dates = []; for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 864e5) dates.push(new Date(t).toISOString().slice(0, 10));
const sig = (c) => dates.map((d) => { const r = c.resolveDay(d); return JSON.stringify([r.fasting && r.fasting.status, r.commemorations.map((x) => [x.role, x.english, x.englishStatus]), r.readings.map((x) => [x.citationKey, x.service && x.service.class]), r.canon.parts.map((p) => [p.part, p.status, p.hymns.map((h) => [h.hymnId, h.mode, h.page])])]); });
const diffs = (a, b) => a.map((x, i) => (x === b[i] ? null : dates[i])).filter(Boolean);
const opsOf = (it) => { const rec = it.recommended; if (!rec) return null; const o = MAP[it.id] ? MAP[it.id][rec] : undefined; return Array.isArray(o) ? o : null; };
const modeOps = (it) => {   // MOD-* items without an explicit mapping: the converter derives a mode op from the option text
  if (MAP[it.id] || !it.id.startsWith('MOD-')) return null; const rec = it.recommended; const txt = rec === 'ours' ? it.ours.text : (it.alternatives.find((o) => o.id === rec) || {}).text || '';
  const m = /^(?:Mode\s+)?([ԱԲԳԴ][ՁԿ])/.exec(txt), h = /(SH[0-9a-f]{10})/.exec(it.id); return m && h ? [{ kind: 'mode', scope: { hymnId: h[1] }, choice: { mode: m[1] } }] : null; };
clear(); const base = sig(await createCalendar());
const bad = []; let tested = 0, noops = 0;
for (const it of list) {
  const ops = opsOf(it) || modeOps(it); if (!ops || !ops.length) { noops++; continue; }
  clear(); globalThis.__F10_OWNERDEC = { schema: 'owner-decisions/2', decisions: ops.map((o, k) => ({ id: 't' + k, source: 'owner', timestamp: '2026-11-29T00:00:00Z', ...o })) };
  const s = sig(await createCalendar()); tested++; const d = diffs(base, s); if (d.length) bad.push(`${it.id} [${it.recommended}]: ${d.length} day(s), e.g. ${d.slice(0, 3).join(' ')}`); clear();
}
clear();
const KNOWN = JSON.parse(fs.readFileSync(new URL('./known_page_defects.json', import.meta.url), 'utf8')).defects || {};
const unexpected = bad.filter((b) => !Object.keys(KNOWN).some((k) => b.startsWith(k + ' ')));
const stale = Object.keys(KNOWN).filter((k) => !bad.some((b) => b.startsWith(k + ' ')));
for (const b of bad) if (!unexpected.includes(b)) console.error('KNOWN PAGE DEFECT (tests/known_page_defects.json): ' + b);
assert.deepEqual(unexpected, [], 'recommended options that would change the engine output:\n  ' + unexpected.join('\n  '));
assert.deepEqual(stale, [], 'known_page_defects.json lists defects that no longer reproduce (delete them): ' + stale.join(', '));
console.log(`recommended options are no-ops: ok (${list.length} items: ${noops} mapped to nothing/advisory, ${tested} applied and compared over ${dates.length} days)`);

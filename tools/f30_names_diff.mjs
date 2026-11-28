// Round 23: every day (2026-2028) whose displayed commemoration name changes when the staged names table is switched on (display-level review). node tools/f30_names_diff.mjs OUT.json [prov]  (off = __F10_NAMES_OFF; on = sourced names; 'prov' adds the provisional ones)
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
globalThis.__F10_NAMES_OFF = true; const off = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
globalThis.__F10_NAMES_OFF = false; if (process.argv[3] === 'prov') globalThis.__F10_NAMES_PROV_ON = true; const on = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const rows = []; const nm = (r) => (r.commemorations || []).map((c) => ({ ar: c.armenian, en: c.english, st: c.englishStatus }));
for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); const a = nm(off.resolveDay(iso)); const b = nm(on.resolveDay(iso)); if (JSON.stringify(a) !== JSON.stringify(b)) rows.push({ date: iso, before: a.map((x) => x.en || '(none)'), after: b.map((x) => x.en || '(none)'), status_after: b.map((x) => x.st) }); }
fs.writeFileSync(process.argv[2], JSON.stringify(rows, null, 1)); console.log(rows.length, 'days change');

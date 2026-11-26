// Round 22: engine parts for every day of one year, optionally with an overlay (env OVERLAY, OVERLAY_YEAR) and the leave-one-year-out tables (env SIT_FILE): node --import /tmp/pre3.mjs tools/f29_scrub_dump.mjs OUT.json YEAR
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const y = +process.argv[3], out = {};
for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) {
  const iso = new Date(t).toISOString().slice(0, 10); let r; try { r = cal.resolveDay(iso); } catch (e) { continue; }
  const parts = {}; for (const p of r.canon.parts) { if (p.suppressed || !p.hymns.length) continue; const h = p.hymns[0]; parts[p.part] = { id: h.hymnId, page: h.page, inc: h.incipit, mode: h.mode, src: p.source, basis: (h.basis || '').slice(0, 120) }; }
  out[iso] = { parts, conflicts: r.canon.scrubConflicts || null };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out).length, 'days');

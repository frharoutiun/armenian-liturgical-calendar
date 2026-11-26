// Round 17 (measurement): the engine's output for every oracle date and every day of 2026-2030: weekday, Easter offset, kind, fast status, first hymn of each part, all Orhnutyun hymns.  node tools/f26_dump.mjs OUT.json
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/';
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const dates = new Set(Object.keys(JSON.parse(fs.readFileSync(D6 + 'directories_v4/oracle.json', 'utf8')).days));
for (let y = 2026; y <= 2030; y++) for (let i = 0; i < 366; i++) { const dt = new Date(Date.UTC(y, 0, 1 + i)); if (dt.getUTCFullYear() === y) dates.add(dt.toISOString().slice(0, 10)); }
const out = {};
for (const iso of [...dates].sort()) {
  let r; try { r = cal.resolveDay(iso); } catch (e) { continue; }
  const c0 = (r.commemorations || [])[0] || {}, parts = {};
  for (const p of r.canon.parts) { if (p.suppressed || !p.hymns.length) continue; const h = p.hymns[0]; parts[p.part] = { id: h.hymnId, page: h.page, inc: h.incipit, mode: h.mode, src: p.source, ids: p.hymns.map((x) => x.hymnId), incs: p.hymns.map((x) => x.incipit) }; }
  out[iso] = { wd: r.weekday, eo: r.easterOffset, ck: c0.kind, name: c0.armenian || '', fast: r.fasting && r.fasting.status, mode: r.mode && r.mode.armenian, parts };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out).length, 'days');

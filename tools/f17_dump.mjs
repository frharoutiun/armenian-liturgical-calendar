// F17 read-only: engine picks (all hymns of every part) for every oracle date. Usage: node tools/f17_dump.mjs OUT.json
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/';
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const dates = Object.keys(JSON.parse(fs.readFileSync(D6 + 'directories_v4/oracle.json', 'utf8')).days);
const out = {};
for (const iso of dates) {
  let r; try { r = cal.resolveDay(iso); } catch (e) { out[iso] = { error: String(e).slice(0, 150) }; continue; }
  const parts = [];
  for (const p of r.canon.parts) parts.push({ part: p.part, suppressed: !!p.suppressed, source: p.source, status: p.status, hymns: (p.hymns || []).map((h) => ({ id: h.hymnId, page: h.page, inc: h.incipit, mode: h.mode, basis: (h.basis || '').slice(0, 80) })) });
  const prim = (r.canon.canons || []).find((c) => c.role === 'primary');
  out[iso] = { wd: r.weekday, mode: r.mode && r.mode.armenian, fast: r.fasting && r.fasting.status, ck: (r.commemorations || []).map((c) => c.kind + ':' + c.role).slice(0, 3), canon: prim && { id: prim.canonId, kind: prim.kind }, parts };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(Object.keys(out).length);

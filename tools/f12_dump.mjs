// Round 10: the shipped engine's first hymn per part for every oracle date and every sacredtradition.am date. No network.
//   node tools/f12_dump.mjs OUT.json [--off]
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/';
if (process.argv.includes('--off')) globalThis.__F10_OFF = true;
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const dates = new Set(Object.keys(JSON.parse(fs.readFileSync(D6 + 'directories_v4/oracle.json', 'utf8')).days));
for (const d of Object.keys(JSON.parse(fs.readFileSync(D6 + 'reference/sacredtradition_cache/parsed_round9.json', 'utf8')))) dates.add(d);
const out = {};
for (const iso of dates) {
  let r; try { r = cal.resolveDay(iso); } catch (e) { continue; }
  const c0 = (r.commemorations || [])[0] || {};
  const parts = {};
  for (const p of r.canon.parts) { if (p.suppressed || !p.hymns.length) continue; const h = p.hymns[0]; parts[p.part] = { id: h.hymnId, page: h.page, inc: h.incipit, mode: h.mode, src: p.source, basis: (h.basis || '').slice(0, 90), n: p.hymns.length }; }
  out[iso] = { wd: r.weekday, mode: r.mode && r.mode.armenian, ck: c0.kind, name: c0.bookHeadingArmenian || c0.armenian || '', ord: c0.recordOrdinal || null, parts };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(Object.keys(out).length, 'days');

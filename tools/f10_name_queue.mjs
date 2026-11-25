// F10 round 7: the commemoration -> own-canon name matches of every day of the eight oracle years and 2026-2030, with method / confidence / evidence;
// ambiguous and weak matches go to the review queue (never applied). node tools/f10_name_queue.mjs  -> output/site_build/F10_NAME_MATCH_REVIEW_QUEUE.json (path in the Donatsooyts repo)
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const OUT = process.env.F10_QUEUE_OUT || '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/F10_NAME_MATCH_REVIEW_QUEUE.json';
const oracle = Object.keys(JSON.parse(fs.readFileSync('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/directories_v4/oracle.json', 'utf8')).days);
const days = new Set(oracle); for (let y = 2026; y <= 2030; y++) for (let i = 0; i < 366; i++) { const d = new Date(Date.UTC(y, 0, 1 + i)); if (d.getUTCFullYear() === y) days.add(d.toISOString().slice(0, 10)); }
const HI = JSON.parse(fs.readFileSync(new URL('data/calendar/canon_parts.json', root), 'utf8')).canons;
const st = { found: 0, ambiguous: 0, weak: 0, none: 0 }, queue = [];
for (const iso of [...days].sort()) {
  const r = cal.resolveDay(iso); const nm = r.canon && r.canon.nameMatch; const c = (r.commemorations || [])[0] || {};
  if (!nm) { st.none++; continue; }
  const k = nm.status.startsWith('found') || nm.status === 'applied' ? 'found' : nm.status; st[k]++;
  if (k === 'ambiguous' || k === 'weak') queue.push({ date: iso, commemoration: c.armenian, candidates: (nm.sections || []).map((s) => (HI[s] ? HI[s].title.replace(/\s+/g, ' ').trim() : s)), method: nm.method, confidence: nm.confidence, state: 'review: not applied' });
}
fs.writeFileSync(OUT + '.tmp', JSON.stringify({ generated: new Date().toISOString(), days: days.size, counts: st, queue_size: queue.length, queue }, null, 1)); fs.renameSync(OUT + '.tmp', OUT);
console.log(JSON.stringify(st), 'queue', queue.length);

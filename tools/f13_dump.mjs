// F13: the shipped engine's hymns for every part, for the dates of F13_site_days.json (same createCalendar.resolveDay that tools/day.mjs uses). No network.
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const D = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/F13_site_days.json';
const dates = Object.keys(JSON.parse(fs.readFileSync(D, 'utf8')).days);
const out = {};
for (const iso of dates) {
  const r = cal.resolveDay(iso);
  out[iso] = { wd: r.weekday, mode: r.mode.armenian, ck: (r.commemorations[0] || {}).kind, name: (r.commemorations[0] || {}).armenian, fasting: r.fasting && r.fasting.status,
    parts: Object.fromEntries(r.canon.parts.map((p) => [p.part, { status: p.status, source: p.source, hymns: p.hymns.map((h) => ({ id: h.hymnId, canon: h.canonId, inc: h.incipit, mode: h.mode, page: h.page, basis: h.basis, conf: h.confidence })) }])) };
}
console.log(JSON.stringify(out));

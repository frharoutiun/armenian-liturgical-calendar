// Round 9: the engine's first hymn per part for the dates of the sacredtradition.am sample (parsed_round9.json). No network.   node tools/f11_dump.mjs > /tmp/f11_engine.json
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
if (process.argv.includes('--off')) globalThis.__F10_OFF = true;
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const dates = Object.keys(JSON.parse(fs.readFileSync('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/reference/sacredtradition_cache/parsed_round9.json', 'utf8')));
const out = {};
for (const iso of dates) { const r = cal.resolveDay(iso); out[iso] = { wd: r.weekday, mode: r.mode.armenian, ck: (r.commemorations[0] || {}).kind, name: (r.commemorations[0] || {}).armenian, parts: Object.fromEntries(r.canon.parts.map((p) => [p.part, p.hymns[0] ? { inc: p.hymns[0].incipit, mode: p.hymns[0].mode, page: p.hymns[0].page, source: p.source } : null])) }; }
console.log(JSON.stringify(out));

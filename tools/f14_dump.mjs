// F14 read-only: dump engine Mankunk assignment for every directory date. Usage: node tools/f14_dump.mjs dates.json out.json
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'fs';
const dates = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const out = {};
for (const iso of dates) {
  try {
    const r = cal.resolveDay(iso);
    const parts = (r.canon && r.canon.parts) || [];
    const mk = parts.filter((p) => /mankunk/.test(p.part));
    const main = (r.commemorations || []).find((c) => c.role === 'main') || (r.commemorations || [])[0] || {};
    out[iso] = {
      status: r.status, easterOffset: r.easterOffset, weekday: r.weekday,
      mk: mk.map((p) => ({ status: p.status, source: p.source, n: (p.hymns || []).length, note: (p.note || '').slice(0, 120) })),
      partNames: parts.map((p) => p.part + ':' + p.status),
      kinds: (r.commemorations || []).map((c) => c.kind + '/' + c.role),
      main: main.armenian || null, mainEn: main.english || null,
      fast: r.fasting && r.fasting.status,
      canons: ((r.canon && r.canon.canons) || []).map((c) => c.canonId + ':' + c.kind + ':' + c.role),
    };
  } catch (e) { out[iso] = { error: String(e).slice(0, 200) }; }
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log(Object.keys(out).length);

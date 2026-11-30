// J2: census of tone-series gaps and basic sweep numbers.  node tools/j2_gap_census.mjs OUT.json 2026 2027 ...
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const [out, ...ys] = process.argv.slice(2);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const res = { years: {}, gaps: [] };
for (const year of ys.map(Number)) {
  const st = { days: 0, onePage: 0, allLocated: 0, gapParts: 0, gapDays: 0, amb: 0, unl: 0, missing: 0 };
  const n = ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
  for (let i = 0; i < n; i++) {
    const iso = new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
    const r = await cal.resolveDay(iso); st.days++;
    if (r.canon.summary.allPartsLocated) st.allLocated++;
    let g = 0;
    for (const p of r.canon.parts) {
      if (p.status === 'missing') st.missing++;
      if (p.toneSeriesGap) { g++; st.gapParts++; res.gaps.push({ date: iso, part: p.part, dayTone: p.toneSeriesGap.dayTone, canon: p.toneSeriesGap.canonId, title: String(p.toneSeriesGap.title || '').replace(/\s+/g, ' ').trim().slice(0, 60), tonesPrinted: p.toneSeriesGap.tonesPrinted, status: p.status, nHymns: (p.hymns || []).length, src: p.source, shownModes: [...new Set((p.hymns || []).map((h) => h.mode))], from: (p.from || []).map((f) => String(f.title || '').replace(/\s+/g, ' ').trim().slice(0, 40)), pages: [...new Set((p.hymns || []).map((h) => h.page))].slice(0, 4) }); }
    }
    if (g) st.gapDays++;
  }
  res.years[year] = st;
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res.years));

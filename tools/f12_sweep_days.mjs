// Round 10 follow-up: per-day sweep metrics (same definitions as sweep_hymns.mjs), with the round-10 rules on or off, to find days that got worse.
//   node tools/f12_sweep_days.mjs OUT.json [--r10off]
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
if (process.argv.includes('--r10off')) { globalThis.__F10_INH_OFF = true; globalThis.__F10_METSFEAST_OFF = true; }
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const out = {};
const yi = process.argv.indexOf('--years'); const [Y0, Y1] = yi > 0 ? process.argv[yi + 1].split('-').map(Number) : [2026, 2030];   // pass 5: --years 2027-2031
for (let y = Y0; y <= Y1; y++) for (let i = 0; i < ((y % 4 === 0) ? 366 : 365); i++) {
  const iso = new Date(Date.UTC(y, 0, 1 + i)).toISOString().slice(0, 10), r = cal.resolveDay(iso), hs = r.hymns || [];
  let ok = true; for (const h of hs) { if (!h.resolved && h.kind === 'direction') continue; if (!h.resolved) ok = false; }
  out[iso] = { oneP: !!(hs.length && ok), whole: !!r.canon.summary.allPartsLocated, acc: !!r.canon.summary.allPartsAccounted, parts: Object.fromEntries(r.canon.parts.filter((p) => p.hymns.length).map((p) => [p.part, p.hymns[0].hymnId])) };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));

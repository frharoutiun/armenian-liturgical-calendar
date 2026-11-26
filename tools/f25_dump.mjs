// Round 20: per-day engine dump for the Hador audit: table id, Hador 2 rows applied, every hymn entry with its source/status/resolution, the engine's first hymn per part, the day's mode and fast.
//   node tools/f25_dump.mjs OUT.json [years...]
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const years = process.argv.slice(3).map(Number); const out = {};
for (const y of years) for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) {
  const iso = new Date(t).toISOString().slice(0, 10); let r; try { r = cal.resolveDay(iso); } catch (e) { out[iso] = { error: String(e).slice(0, 80) }; continue; }
  const parts = {};
  for (const p of r.canon.parts) { if (p.suppressed || !p.hymns.length) continue; const h = p.hymns[0]; parts[p.part] = { id: h.hymnId, page: h.page, inc: h.incipit, mode: h.mode, src: p.source, basis: (h.basis || '').slice(0, 140) }; }
  const hymns = (r.hymns || []).map((h) => ({ source: (h.sources || [h.source]).join(' + '), type: h.type, inc: h.incipit, mode: h.mode, status: h.status, ruleLayer: !!h.ruleLayer, res: h.resolved ? { id: h.resolved.hymnId, page: h.resolved.page, mode: h.resolved.mode, inc: h.resolved.incipit } : null }));
  out[iso] = { y, wd: r.weekday, table: r.table && r.table.id, mode: r.mode && r.mode.armenian, fast: r.fasting && (r.fasting.kind || r.fasting.status || r.fasting.fast) , rows: (r.provenance.hador2Rows || []), recs: r.records, eo: r.easterOffset, parts, hymns, ann: (r.annotations || []).map((a) => ({ rule: a.rule, row: a.source && a.source.row, status: a.status })), claims: (r.provenance.claims || []).map((c) => c.rule), oc: r.commemorations && r.commemorations[0] && r.commemorations[0].armenian };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out).length, 'days');

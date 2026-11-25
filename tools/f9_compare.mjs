// F9: compare the engine's sharagan picks with the printed directories' tags (oracle: output/audit/f9_oracle_tags.json in the Donatsooyts repo).
//   node tools/f9_compare.mjs [--out report.json] [--years 2013,2016,...] [--list part]
import { createCalendar } from '../engine/calendar.mjs';
import { armKey, normMode, lev } from '../engine/hymns.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const args = process.argv.slice(2); const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ORACLE = process.env.F9_ORACLE || '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/audit/f9_oracle_tags.json';
const oracle = JSON.parse(fs.readFileSync(ORACLE, 'utf8')).days;
const years = (arg('--years', '') || '').split(',').filter(Boolean);
if (arg('--table', null)) globalThis.__F10_TABLE = JSON.parse(fs.readFileSync(arg('--table'), 'utf8'));
if (args.includes('--off')) globalThis.__F10_OFF = true;
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const PARTS = { orhnutyun: ['orhnutyun'], harts: ['harts'], metsatsutse: ['metsatsutse'], mankunk: ['mankunk'], jashoo: ['jashoo'], hampartsi: ['hampartsi'], mankunk_hampartsi: ['mankunk', 'hampartsi'] };
const key = (s) => armKey(s).slice(0, 12);
const same = (a, b) => { const x = key(a), y = key(b); if (!x || !y) return false; const n = Math.min(x.length, y.length, 10); return n >= 4 && lev(x.slice(0, n), y.slice(0, n), 2) <= 2; };
const stat = {}; const rows = [];
const bump = (p, k) => { (stat[p] = stat[p] || { total: 0, incipit_first: 0, incipit_any: 0, mode_only: 0, wrong: 0, empty: 0 }); stat[p][k]++; };
for (const [iso, o] of Object.entries(oracle)) {
  if (years.length && !years.includes(String(o.year))) continue;
  let r; try { r = cal.resolveDay(iso); } catch (e) { continue; }
  for (const t of o.tags) {
    const eps = PARTS[t.part]; if (!eps) continue;
    const parts = r.canon.parts.filter((p) => eps.includes(p.part) && !p.suppressed);
    const hs = parts.flatMap((p) => p.hymns.map((h) => ({ ...h, partName: p.part, source: p.source })));
    const pname = t.part + (t.kind ? ':' + t.kind.replace(/\./g, '') : '');
    bump(t.part, 'total');
    let res;
    if (!hs.length) { res = 'empty'; }
    else if (t.incipit && same(t.incipit, hs[0].incipit)) res = 'incipit_first';
    else if (t.incipit && hs.some((h) => same(t.incipit, h.incipit))) res = 'incipit_any';
    else if (t.mode && hs.some((h) => normMode(h.mode) === normMode(t.mode)) && !t.incipit) res = 'mode_only';
    else res = 'wrong';
    bump(t.part, res);
    const prim = (r.canon.canons || []).find((c) => c.role === 'primary'); rows.push({ date: iso, year: o.year, wd: r.weekday, dayMode: r.mode && r.mode.armenian, fast: r.fasting && r.fasting.status, ckinds: (r.commemorations || []).map((c) => c.kind + ':' + c.role).slice(0, 3), canonKind: prim && prim.kind, canonTitle: prim && String(prim.title).replace(/\s+/g, ' ').slice(0, 40), part: t.part, kind: t.kind, oracle: { mode: t.mode, incipit: t.incipit, series: t.series }, result: res, source: parts.map((p) => p.source).join('+'), engine: hs.slice(0, 3).map((h) => ({ mode: h.mode, incipit: String(h.incipit || '').replace(/\s+/g, ' ').slice(0, 40), page: h.page })) });
  }
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-');
const table = Object.entries(stat).map(([p, s]) => ({ part: p, total: s.total, 'first hymn = printed': pct(s.incipit_first, s.total), 'printed hymn among picks': pct(s.incipit_first + s.incipit_any, s.total), 'wrong': pct(s.wrong, s.total), 'no pick': pct(s.empty, s.total) }));
console.table(table);
const bySrc = {}; for (const x of rows.filter((x) => x.part === 'orhnutyun')) { const k = x.source || 'none'; (bySrc[k] = bySrc[k] || { n: 0, ok: 0 }); bySrc[k].n++; if (x.result.startsWith('incipit')) bySrc[k].ok++; }
console.log('orhnutyun by source:', JSON.stringify(bySrc));
const outp = arg('--out', null); if (outp) fs.writeFileSync(outp, JSON.stringify({ generated: new Date().toISOString(), table, bySrc, rows }, null, 0));
const lp = arg('--list', null); if (lp) for (const x of rows.filter((x) => x.part === lp && x.result === 'wrong').slice(0, 25)) console.log(x.date, JSON.stringify(x.oracle), '->', x.source, JSON.stringify(x.engine[0]));

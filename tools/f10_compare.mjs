// F10: compare the engine's sharagan picks with the reconciled oracle of the printed directories (Donatsooyts repo output/directories_v4/oracle.json),
// by HYMN ID (and page), not by incipit text.
//   node tools/f10_compare.mjs [--years 2013,2015,...] [--out rows.json] [--table table.json] [--off] [--list part]
// a listed tag counts when the oracle resolved it to one hymn (resolved / page_only) or narrowed it to a candidate list (ambiguous: the engine's pick must be one of the candidates).
import { createCalendar } from '../engine/calendar.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const args = process.argv.slice(2); const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ORACLE = process.env.F10_ORACLE || '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/directories_v4/oracle.json';
const oracle = JSON.parse(fs.readFileSync(ORACLE, 'utf8')).days;
const years = (arg('--years', '') || '').split(',').filter(Boolean);
if (arg('--table', null)) globalThis.__F10_TABLE = JSON.parse(fs.readFileSync(arg('--table'), 'utf8'));
if (arg('--ptr', null)) globalThis.__F10_PTR = JSON.parse(fs.readFileSync(arg('--ptr'), 'utf8'));
if (arg('--regime', null)) globalThis.__F10_REGIME = JSON.parse(fs.readFileSync(arg('--regime'), 'utf8'));
if (args.includes('--noregime')) globalThis.__F10_REGIME_OFF = true;
if (args.includes('--nonamed')) globalThis.__F10_NAMED_OFF = true;
if (args.includes('--ownon')) globalThis.__F10_OWN_ON = true;
if (args.includes('--noptr')) globalThis.__F10_PTR_OFF = true;
if (args.includes('--off')) globalThis.__F10_OFF = true;
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi'];
import { armKey } from '../engine/hymns.mjs';
const okey = (x) => armKey(x).slice(0, 7);   // R-SAME-HYMN-DUPLICATES (Hador rule 7): one opening printed at several places of the book is ONE hymn
const stat = {}; const rows = [];
for (const [iso, o] of Object.entries(oracle)) {
  if (years.length && !years.includes(String(o.year))) continue;
  let r; try { r = cal.resolveDay(iso); } catch (e) { continue; }
  const prim = (r.commemorations || [])[0];
  for (const part of PARTS) {
    const t = o.parts[part]; if (!t) continue;
    const rs = t.resolution || {}; const cands = (rs.candidates || []).map((c) => c.hymn_id);
    let okIds = null, okPages = null;
    if ((rs.status === 'resolved' || rs.status === 'page_only') && rs.hymn_id) { okIds = [rs.hymn_id]; okPages = rs.pages || [rs.page]; }
    else if (rs.status === 'resolved' && rs.page) { okPages = rs.pages || [rs.page]; okIds = []; }
    else if (rs.status === 'ambiguous' && cands.length) { okIds = cands; okPages = (rs.candidates || []).map((c) => c.page); }
    if (!okIds) continue;
    const ep = r.canon.parts.filter((p) => p.part === part && !p.suppressed);
    const hs = ep.flatMap((p) => p.hymns.map((h) => ({ ...h, source: p.source })));
    const s = (stat[part] = stat[part] || { n: 0, id_first: 0, page_first: 0, id_any: 0, none: 0, open_first: 0 });
    s.n++;
    let res = 'wrong';
    if (!hs.length) { res = 'none'; s.none++; }
    else if (okIds.includes(hs[0].hymnId)) { res = 'id_first'; s.id_first++; s.page_first++; s.id_any++; }
    else if (okPages.includes(hs[0].page)) { res = 'page_first'; s.page_first++; if (hs.some((h) => okIds.includes(h.hymnId))) s.id_any++; }
    else if (t.incipit_text && okey(t.incipit_text).length >= 5 && okey(hs[0].incipit) === okey(t.incipit_text)) { res = 'open_first'; s.open_first++; s.id_any++; }
    else if (hs.some((h) => okIds.includes(h.hymnId) || okPages.includes(h.page))) { res = 'any'; s.id_any++; }
    rows.push({ date: iso, year: o.year, wd: r.weekday, dayMode: r.mode && r.mode.armenian, fast: r.fasting && r.fasting.status, ck: prim ? prim.kind : 'none', part, kind: t.kind, oMode: t.mode, series: t.series_no, oIncipit: t.incipit_text, oIds: okIds.slice(0, 3), oPages: okPages.slice(0, 3), result: res, source: ep[0] && ep[0].source, pick: hs[0] ? { inc: hs[0].incipit, page: hs[0].page, mode: hs[0].mode, id: hs[0].hymnId } : null });
  }
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-');
const table = Object.entries(stat).map(([p, s]) => ({ part: p, tags: s.n, 'same hymn (first)': pct(s.id_first, s.n), 'same page (first)': pct(s.page_first, s.n), 'same opening (first)': pct(s.id_first + (s.page_first - s.id_first) + s.open_first, s.n), 'right one among picks': pct(s.id_any, s.n), 'no pick': pct(s.none, s.n) }));
console.table(table);
const outp = arg('--out', null); if (outp) fs.writeFileSync(outp, JSON.stringify({ generated: new Date().toISOString(), table, rows }));
const lp = arg('--list', null); if (lp) for (const x of rows.filter((x) => x.part === lp && x.result === 'wrong').slice(0, 25)) console.log(x.date, x.oIncipit, x.oPages, '->', x.source, JSON.stringify(x.pick));

// engine/hador_pure.mjs - a PURE-HADOR layered engine (round 20). Not wired into the main engine; no learned tables, no directory-derived data.
// Inputs: Hador 2 rows (calgen/rulebook/hador2.json), Hador 1 records (calgen/rulebook/src_hador1_records.json), the Sharagnots structure (data/calendar/canon_parts.json: book order, printed part labels).
// The day structure (which Hador 1 record(s) and which Hador 2 row(s) govern a civil date, Easter offset, weekday) comes from the calgen day resolver, which is itself built from the Hadors only.
// Precedence, most specific first:  L1 Hador 2 row for the date (P-H2-ROW)  >  L2 Hador 1 special-period / record-named rules (P-H1-EASTER-JASHOO, P-H1-LENT-SUNDAY, P-H1-NAMED)  >  L3 Hador 1 general rules (P-H1-INHERIT)  >  'UNSPECIFIED BY HADORS'.
// Every decision carries the rule id and the source (record ordinal / row id). Nothing is guessed: an opening that matches several hymns is returned as a SLOT with all candidates.
import fs from 'node:fs';
const ROOT = decodeURIComponent(new URL('../', import.meta.url).pathname);
const armKey = (s) => String(s || '').toLowerCase().replace(/[^ա-և]/g, '').replace(/ը/g, '').replace(/ու/g, 'ւ').replace(/և/g, 'եւ');
const TYPE_PART = [['օրհնութ', ['orhnutyun']], ['մանկունքեւհամբարձի', ['mankunk', 'hampartsi']], ['հարց', ['harts']], ['գործք', ['harts']], ['մեծացուսցէ', ['metsatsutse']], ['ողորմեա', ['voghormya']], ['տէրյերկնից', ['der_hergnits']], ['տէրերկնից', ['der_hergnits']], ['մանկունք', ['mankunk']], ['ճաշու', ['jashoo']], ['համբարձի', ['hampartsi']], ['առաւօտեան', ['mankunk']], ['առաւօտու', ['mankunk']]].map(([a, b]) => [armKey(a), b]);
const partsOfType = (t) => { const k = armKey(t); for (const [a, b] of TYPE_PART) if (k.includes(a)) return b; return []; };
const normMode = (m) => { const s = String(m || '').toUpperCase().replace(/\s+/g, ''); return s.length === 2 ? s : ''; };
export const PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi'];
export const RULES = {
  'P-H2-ROW': { source: 'Hador 2 rows (rec 392 item 1: Volume II governs Volume I)', algorithm: 'a hymn named in the Taregir row of the date, by opening + part + mode' },
  'P-H1-EASTER-JASHOO': { source: 'Hador 1 recs 111, 115, 117', algorithm: 'Saturday and Sunday from Easter+1 to Easter+39: Jashoo «Յարեաւ Քրիստոս ՚ի մեռելոց»' },
  'P-H1-LENT-SUNDAY': { source: 'Hador 1 rec 50', algorithm: 'Lenten Sundays: the Jashoo sharagan is the first, the evening Hampartsi the last hymn of that Sunday\'s Orhnutyun (in the canon the record\'s Orhnutyun belongs to)' },
  'P-H1-NAMED': { source: 'Hador 1 records of the day', algorithm: 'a hymn the record names for a part, by opening + part + mode; records in the engine\'s order of precedence (primary record first)' },
  'P-H1-INHERIT': { source: 'Hador 1 / owner model rule 2 (general order of a canon)', algorithm: 'a Metsatsutse / Voghormya / Der Hergnits that nothing names is the first of its type after the Harts in the Harts\' canon' },
};
export async function createPure({ cal }) {
  const rb1 = new Map(JSON.parse(fs.readFileSync(ROOT + 'engine/calgen/rulebook/src_hador1_records.json', 'utf8')).feasts.map((f) => [Number(f.ordinal), f]));
  const rows = new Map(); for (const t of JSON.parse(fs.readFileSync(ROOT + 'engine/calgen/rulebook/hador2.json', 'utf8')).tables) for (const r of t.rows) rows.set(r.id, r);
  const canons = JSON.parse(fs.readFileSync(ROOT + 'data/calendar/canon_parts.json', 'utf8')).canons;
  const HY = new Map(), POS = new Map(); const byPart = { };
  for (const [cid, c] of Object.entries(canons)) c.hymns.forEach((h, i) => { if (!HY.has(h.id)) { HY.set(h.id, { ...h, canon: cid }); POS.set(h.id, [cid, i]); } (byPart[h.part] ||= []).push({ ...h, canon: cid, key: armKey(h.incipit) }); });
  const cands = (incipit, mode, part) => {
    const k = armKey(incipit); if (k.length < 4) return [];
    const n = Math.min(k.length, 12), pool = (byPart[part] || []).filter((h) => h.key.slice(0, n) === k.slice(0, n)), m = normMode(mode), mm = m ? pool.filter((h) => normMode(h.mode) === m) : pool;
    const seen = new Set(), out = []; for (const h of (mm.length ? mm : pool)) if (!seen.has(h.id)) { seen.add(h.id); out.push(h.id); } return out;
  };
  const dec = (rule, source, ids, extra = {}) => ({ decided: true, rule, source, hymnIds: ids, single: ids.length === 1, ...extra });
  const UNSPEC = { decided: false, rule: 'UNSPECIFIED BY HADORS' };
  function resolveDay(iso) {
    const r = cal.resolveDay(iso), out = {}, eo = r.easterOffset, sat = r.weekday === 'Sat', sun = r.weekday === 'Sun';
    const rowIds = (r.provenance && r.provenance.hador2Rows) || [], recs = (r.records || []).concat(r.overlays || []);
    // L1: Hador 2 rows
    for (const id of rowIds) { const row = rows.get(id); for (const h of (row && row.hymns) || []) { const hh = typeof h === 'string' ? { type: '', incipit: h, mode: '' } : h; for (const p of partsOfType(hh.type)) { if (out[p]) continue; const c = cands(hh.incipit, hh.mode, p); if (c.length) out[p] = dec('P-H2-ROW', `Hador 2 row ${id}`, c); } } }
    // L2: special periods
    if ((sun || sat) && eo != null && eo >= 1 && eo <= 39 && !out.jashoo) { const c = cands('Յարեաւ Քրիստոս ՚ի մեռելոց', '', 'jashoo'); if (c.length) out.jashoo = dec('P-H1-EASTER-JASHOO', 'Hador 1 recs 111/115/117', c); }
    // L2: records name hymns
    for (const o of recs) { const f = rb1.get(Number(o)); for (const h of (f && f.hymns) || []) for (const p of partsOfType(h.canon_type)) { if (out[p]) continue; const c = cands(h.incipit, h.mode_verbatim, p); if (c.length) out[p] = dec('P-H1-NAMED', `Hador 1 record ${o}`, c); } }
    if (sun && eo != null && eo >= -49 && eo <= -7) {   // Lenten Sunday: Jashoo = first, Hampartsi = last hymn of the Sunday's Orhnutyun
      const oh = out.orhnutyun; if (oh && oh.single && POS.has(oh.hymnIds[0])) { const [cid] = POS.get(oh.hymnIds[0]); const lst = canons[cid].hymns.filter((x) => x.part === 'orhnutyun'); if (lst.length) { if (!out.jashoo) out.jashoo = dec('P-H1-LENT-SUNDAY', 'Hador 1 rec 50', [lst[0].id]); if (!out.hampartsi) out.hampartsi = dec('P-H1-LENT-SUNDAY', 'Hador 1 rec 50', [lst[lst.length - 1].id]); } }
    }
    // L3: inheritance after the Harts
    const hx = out.harts;
    if (hx && hx.single && POS.has(hx.hymnIds[0])) { const [cid, i] = POS.get(hx.hymnIds[0]); const lst = canons[cid].hymns; for (const p of ['metsatsutse', 'voghormya', 'der_hergnits']) { if (out[p]) continue; const nx = lst.slice(i + 1).find((x) => x.part === p); if (nx) out[p] = dec('P-H1-INHERIT', 'general order of the Harts\' canon', [nx.id]); } }
    for (const p of PARTS) if (!out[p]) out[p] = UNSPEC;
    return { date: iso, weekday: r.weekday, eo, table: r.table && r.table.id, parts: out };
  }
  return { resolveDay, HY };
}

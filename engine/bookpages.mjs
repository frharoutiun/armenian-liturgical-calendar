// Gospel pages of the two Jashoo Avedaran books (ja = Western Armenian, kg = Classical 1868) for the Jashoo (Divine Liturgy) Gospel of a day.
// Same idea as `jashots` on a reading (the page in the Jashots Girk): the engine returns the page, so every consumer (this site, the Altar Server game
// through its sync of engine/ + data/calendar/) updates when the tool does. No date is stored: the table is keyed by what the engine itself computes,
// the Hador 1 record ordinal + citationKey of the reading, with a selector for the few readings the books print more than once.
// Table: data/calendar/gospel_pages.json (built by scripts/gospel_pages in the data project; machine-derived, not checked by a person).
// Kill switch: globalThis.__GOSPEL_PAGES_OFF = true.   Pure functions, browser-safe.
//
// reading.bookPages = {
//   ja: { page, confidence, basis, alt?, anchor? } | null,   // anchor = { column, start:{x0,y0,x1,y1}, end?, heading_text, confidence, basis, page_w, page_h } normalized 0..1 of the 200 dpi PDF page render    // page of the Western book (PDF page = printed page); null = the book does not print this reading
//   kg: { page, confidence, basis, alt? } | null,    // sequence page of the Classical book (photo n gives pages 2(n-1)-1 and 2(n-1))
//   contested?: n,                                   // on n of the days this pair occurs, the pipeline judged that the day's section prints a different reading
//   dayOwn?: { record, citationKey, ja, kg, note },  // Nov 21 / Dec 9 only: the day's own Gospel (the record the feast displaces); the feast's Luke 1:39-56 is then the permitted alternative
//   source: 'data/calendar/gospel_pages.json' }
export const MARIAN_NOTE = 'Tonatsoyts: for the Jashoo of this feast the Gospel is «ըստ աւուր պատշաճին» (the day\'s own); the Jashoo Avedaran (pp.331-332) says the same and allows Luke 1:39-56 as the alternative.';

const keyOf = (rec, ck) => (rec == null ? 'null' : rec) + '|' + ck;

function pickVariant(item, heads, eo) {
  const vs = (item && item.variants) || [];
  for (const v of vs) {
    const s = v.sel; if (!s) continue;
    if (s.heading && heads.some((h) => s.heading.includes(h))) return v;
    if (s.easterOffset && eo != null && eo >= s.easterOffset[0] && eo <= s.easterOffset[1]) return v;
  }
  return vs.find((v) => !v.sel) || null;
}
const view = (e) => (e ? { page: e.page, confidence: e.confidence, basis: e.basis, ...(e.alt ? { alt: e.alt } : {}), ...(e.anchor ? { anchor: e.anchor } : {}) } : null);

// readings: the day's reading views (mutated); ctx: { easterOffset, headings: [main commemoration headings], ownRecord: () => number|null }
export function attachBookPages(table, readings, ctx) {
  if (!table || !table.pairs || (typeof globalThis !== 'undefined' && globalThis.__GOSPEL_PAGES_OFF)) return;
  const marian = new Set(table.marianFeastRecords || []);
  for (const v of readings) {
    if (v.kind !== 'gospel' || !(v.service && v.service.class === 'jashoo')) continue;
    const item = table.pairs[keyOf(v.recordOrdinal, v.citationKey)];
    if (!item) { v.bookPages = null; continue; }
    const pv = pickVariant(item, ctx.headings || [], ctx.easterOffset);
    if (!pv) { v.bookPages = null; continue; }
    const bp = { ja: view(pv.ja), kg: view(pv.kg), source: 'data/calendar/gospel_pages.json' };
    if (!pv.ja && pv.note) bp.note = pv.note;
    if (pv.contested) bp.contested = pv.contested;
    if (marian.has(v.recordOrdinal) && ctx.ownRecord) {
      const rec = ctx.ownRecord();
      const o = rec != null && table.ownByRecord && table.ownByRecord[String(rec)];
      if (o) {
        bp.role = 'permitted alternative (Luke 1:39-56)'; bp.dayOwn = { record: rec, citationKey: o.citationKey, ja: view(o.ja), kg: view(o.kg), note: MARIAN_NOTE };
        for (const k of ['ja', 'kg']) if (bp.dayOwn[k]) bp.dayOwn[k].role = 'primary (the day\'s own reading)';
      }
    }
    // role and contested are also carried inside each book entry, so a consumer that only reads bookPages.ja / .kg (the game's shape.mjs) sees them
    for (const k of ['ja', 'kg']) if (bp[k]) { if (bp.role) bp[k].role = bp.role; if (bp.contested) bp[k].contested = bp.contested; }
    v.bookPages = bp;
  }
}

// The Hador 1 record a fixed feast displaced: the weekday record between the previous and the next ordinary day (Fri 341, [feast], Sun 343 -> 342).
export function displacedRecord(resolveAt, feastRecords) {
  const feast = new Set(feastRecords || []);
  const rec = (d) => { const r = resolveAt(d); const x = r && (r.records || []).find((q) => !feast.has(q)); return x == null ? null : x; };
  let prev = null, next = null;
  for (let d = -1; d >= -3 && prev == null; d--) prev = rec(d);
  for (let d = 1; d <= 3 && next == null; d++) next = rec(d);
  return prev != null && next != null && next - prev === 2 ? prev + 1 : null;
}

// Hymn anchors (position of the hymn's first line on its Sharagnots page), data/calendar/hymn_anchors.json keyed by hymnId. Added to every hymn of the day's canon.
// Kill switch: globalThis.__HYMN_ANCHORS_OFF = true.
export function attachHymnAnchors(table, canonObj) {
  if (!table || !table.hymns || !canonObj || (typeof globalThis !== 'undefined' && globalThis.__HYMN_ANCHORS_OFF)) return;
  for (const part of canonObj.parts || []) for (const h of part.hymns || []) { const a = table.hymns[h.hymnId]; if (a) h.anchor = a; }
}

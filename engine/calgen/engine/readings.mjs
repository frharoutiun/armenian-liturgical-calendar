// engine/readings.mjs -- deterministic parser for the Scripture-reading strings printed in Hador 1.
// Works ONLY from the Armenian verbatim text (never from the stored `citations`). See docs/notes/readings.md.
// Plain ES module, no dependencies.

// ---------- Armenian alphabetic numerals ----------
const NUMVAL = {
  Ա: 1, Բ: 2, Գ: 3, Դ: 4, Ե: 5, Զ: 6, Է: 7, Ը: 8, Թ: 9,
  Ժ: 10, Ի: 20, Լ: 30, Խ: 40, Ծ: 50, Կ: 60, Հ: 70, Ձ: 80, Ղ: 90,
  Ճ: 100, Մ: 200, Յ: 300, Ն: 400, Շ: 500, Ո: 600, Չ: 700, Պ: 800, Ջ: 900,
};
/** Armenian numeral -> integer, or null when the letters are not a well-formed numeral (place values must not increase). */
export function armNum(s) {
  if (!s) return null;
  const u = s.toUpperCase();
  let total = 0, prevPlace = Infinity;
  for (const ch of u) {
    const v = NUMVAL[ch]; if (!v) return null;
    const place = v >= 100 ? 3 : v >= 10 ? 2 : 1; // 3 hundreds, 2 tens, 1 units
    if (place >= prevPlace) return null; // place values must strictly decrease
    prevPlace = place; total += v;
  }
  return total;
}

// ---------- the book table (every form attested in Hador 1; see docs/notes/readings.md) ----------
// cat: gospel | acts | epistle (Pauline) | catholic epistle | prophet | old testament
// numbers: allowed book-number prefixes (Armenian ա./բ./գ./դ.). maxCh: chapters in the book (range check only).
const B = (id, en, hy, cat, maxCh, aliases, extra = {}) => ({ id, en, hy, cat, maxCh, aliases, ...extra });
export const BOOKS = [
  B('MAT', 'Matthew', 'Մատթէոս', 'gospel', 28, ['մատթ', 'մատթէոս', 'մատթէոսի']),
  B('MRK', 'Mark', 'Մարկոս', 'gospel', 16, ['մարկ', 'մարկոս', 'մարկոսի']),
  B('LUK', 'Luke', 'Ղուկաս', 'gospel', 24, ['ղուկ', 'ղուկաս', 'ղուկասու']),
  B('JHN', 'John', 'Յովհաննէս', 'gospel', 21, ['յովհ', 'յովհաննէս', 'յովհաննու']),
  B('ACT', 'Acts', 'Գործք Առաքելոց', 'acts', 28, ['գործք', 'գործք առաքելոց']),
  B('ROM', 'Romans', 'Հռովմայեցիս', 'epistle', 16, ['հռոմ', 'հռով']),
  B('1CO', '1 Corinthians', 'Ա. Կորնթացիս', 'epistle', 16, ['կորն', 'կորնթացիս'], { num: 1 }),
  B('2CO', '2 Corinthians', 'Բ. Կորնթացիս', 'epistle', 13, ['կորն', 'կորնթացիս'], { num: 2 }),
  B('GAL', 'Galatians', 'Գաղատացիս', 'epistle', 6, ['գաղ', 'գաղա', 'գաղատ', 'գաղատացիս']),
  B('EPH', 'Ephesians', 'Եփեսացիս', 'epistle', 6, ['եփես', 'եփեսացիս']),
  B('PHP', 'Philippians', 'Փիլիպպեցիս', 'epistle', 4, ['փիլիպ', 'փիլիպպեցիս']),
  B('COL', 'Colossians', 'Կողոսացիս', 'epistle', 4, ['կողոս', 'կողոսացիս']),
  B('1TH', '1 Thessalonians', 'Ա. Թեսաղոնիկեցիս', 'epistle', 5, ['թես', 'թեսաղոնիկեցիս'], { num: 1 }),
  B('2TH', '2 Thessalonians', 'Բ. Թեսաղոնիկեցիս', 'epistle', 3, ['թես', 'թեսաղոնիկեցիս'], { num: 2 }),
  B('1TI', '1 Timothy', 'Ա. Տիմոթէոս', 'epistle', 6, ['տիմ', 'տիմոթէոս'], { num: 1 }),
  B('2TI', '2 Timothy', 'Բ. Տիմոթէոս', 'epistle', 4, ['տիմ', 'տիմոթէոս'], { num: 2 }),
  B('TIT', 'Titus', 'Տիտոս', 'epistle', 3, ['տիտ', 'տիտոս']),
  B('HEB', 'Hebrews', 'Եբրայեցիս', 'epistle', 13, ['եբր', 'եբրա', 'եբրայ', 'եբրս', 'եբրայեցիս']),
  B('JAS', 'James', 'Կաթուղիկե Յակոբոսի', 'catholic epistle', 5, ['յակոբ', 'յակոբու'], { catholic: true }),
  B('1PE', '1 Peter', 'Ա. Պետրոս', 'catholic epistle', 5, ['պետ', 'պետր', 'պետրոս', 'պետրոսի'], { num: 1 }),
  B('2PE', '2 Peter', 'Բ. Պետրոս', 'catholic epistle', 3, ['պետ', 'պետր', 'պետրոս', 'պետրոսի'], { num: 2 }),
  B('1JN', '1 John', 'Ա. Յովհաննու', 'catholic epistle', 5, ['յովհ', 'յովհաննու', 'յովհաննէս'], { num: 1 }),
  B('2JN', '2 John', 'Բ. Յովհաննու', 'catholic epistle', 1, ['յովհ', 'յովհաննու', 'յովհաննէս'], { num: 2 }),
  B('3JN', '3 John', 'Գ. Յովհաննու', 'catholic epistle', 1, ['յովհ', 'յովհաննու', 'յովհաննէս'], { num: 3 }),
  B('JUD', 'Jude', 'Յուդա', 'catholic epistle', 1, ['յուդա', 'յուդայ']),
  B('GEN', 'Genesis', 'Ծննդոց', 'old testament', 50, ['ծննդոց']),
  B('EXO', 'Exodus', 'Ելից', 'old testament', 40, ['ելից']),
  B('LEV', 'Leviticus', 'Ղեւտացւոց', 'old testament', 27, ['ղեւտացւոց']),
  B('NUM', 'Numbers', 'Թուոց', 'old testament', 36, ['թուոց']),
  B('DEU', 'Deuteronomy', 'Երկրորդ Օրինաց', 'old testament', 34, ['երկրորդ օրինաց', 'օրի', 'օրինաց'], { nameNumber: 2 }),
  B('JOS', 'Joshua', 'Յեսու', 'old testament', 24, ['յեսու', 'յեսուայ']),
  B('1SA', '1 Samuel (Armenian: 1 Kingdoms, Ա. Թագաւորաց)', 'Ա. Թագաւորաց', 'old testament', 31, ['թագ', 'թագաւորաց'], { num: 1 }),
  B('2SA', '2 Samuel (Armenian: 2 Kingdoms, Բ. Թագաւորաց)', 'Բ. Թագաւորաց', 'old testament', 24, ['թագ', 'թագաւորաց'], { num: 2 }),
  B('1KI', '1 Kings (Armenian: 3 Kingdoms, Գ. Թագաւորաց)', 'Գ. Թագաւորաց', 'old testament', 22, ['թագ', 'թագաւորաց'], { num: 3 }),
  B('2KI', '2 Kings (Armenian: 4 Kingdoms, Դ. Թագաւորաց)', 'Դ. Թագաւորաց', 'old testament', 25, ['թագ', 'թագաւորաց'], { num: 4 }),
  B('2CH', '2 Chronicles (Armenian: Բ. Մնացորդաց)', 'Բ. Մնացորդաց', 'old testament', 36, ['մնացորդաց'], { num: 2 }),
  B('2MA', '2 Maccabees', 'Բ. Մակաբայեցւոց', 'old testament', 15, ['մակաբ'], { num: 2 }),
  B('EST', 'Esther', 'Եսթեր', 'old testament', 10, ['եսթերայ']),
  B('JDT', 'Judith', 'Յուդիթ', 'old testament', 16, ['յուդիթայ']),
  B('JOB', 'Job', 'Յոբ', 'old testament', 42, ['յոբայ', 'յովբայ']),
  B('PRO', 'Proverbs', 'Առակք', 'old testament', 31, ['առակ', 'առակաց']),
  B('WIS', 'Wisdom of Solomon', 'Իմաստութիւն Սողոմոնի', 'old testament', 19, ['առակ իմաս', 'առակ իմաստ', 'առակ իմաստութ', 'առակ իմաստութեան', 'առակաց իմաստութեան', 'իմաս', 'իմաստ', 'իմաստութիւն']),
  B('ECC', 'Ecclesiastes', 'Ժողովող', 'old testament', 12, ['ժողովողի']),
  B('SNG', 'Song of Songs', 'Երգ երգոց', 'old testament', 8, ['երգ երգոց']),
  B('ISA', 'Isaiah', 'Եսայի', 'prophet', 66, ['եսայ', 'եսայի', 'եսայեայ']),
  B('JER', 'Jeremiah', 'Երեմիա', 'prophet', 52, ['երեմ', 'երեմիա', 'երեմիայ']),
  B('BAR', 'Baruch', 'Բարուք', 'prophet', 6, ['բարուք', 'երեմ բարուք', 'երեմիայ բարուք']),
  B('LAM', 'Lamentations', 'Ողբք Երեմիայի', 'prophet', 5, ['երեմ ողբոց']),
  B('EZK', 'Ezekiel', 'Եզեկիէլ', 'prophet', 48, ['եզեկ', 'եզեկիէլ', 'եզեկիէլի']),
  B('DAN', 'Daniel', 'Դանիէլ', 'prophet', 14, ['դանիէլ', 'դանիէլի']),
  B('HOS', 'Hosea', 'Ովսէ', 'prophet', 14, ['ովսէ']),
  B('JOL', 'Joel', 'Յովէլ', 'prophet', 3, ['յովել', 'յովէլ', 'յովելեայ']),
  B('AMO', 'Amos', 'Ամովս', 'prophet', 9, ['ամովս']),
  B('OBA', 'Obadiah', 'Աբդիու', 'prophet', 1, ['աբդիու']),
  B('JON', 'Jonah', 'Յովնան', 'prophet', 4, ['յովնան']),
  B('MIC', 'Micah', 'Միքիա', 'prophet', 7, ['միքիա', 'միքիայ']),
  B('NAM', 'Nahum', 'Նաւում', 'prophet', 3, ['նաւում', 'նաւումայ']),
  B('ZEP', 'Zephaniah', 'Սոփոնիա', 'prophet', 3, ['սոփոնիա']),
  B('ZEC', 'Zechariah', 'Զաքարիա', 'prophet', 14, ['զաք', 'զաքար', 'զաքարիա', 'զաքարիայ']),
  B('MAL', 'Malachi', 'Մաղաքիա', 'prophet', 4, ['մաղաք', 'մաղաքիա']),
  B('HAB', 'Habakkuk', 'Ամբակում', 'prophet', 3, ['ամբակում', 'ամբակումայ']),   // round 24: printed in Hador 1 rec 226 over the page break
  B('HAG', 'Haggai', 'Անգէ', 'prophet', 2, ['անգէ', 'անգէայ']),
];

// ---------- the words of the printed heads that are NOT book names ----------
// service words: map ONLY words the book uses.
export const SERVICE_WORDS = {
  'առաւօտու': 'Morning', 'առաւօտեան': 'Morning',          // "of the morning"
  'ճաշու': 'Jashoo',                                        // "of the Jashoo" (the Jashoo/Liturgy-hour readings)
  'յերեկոյին': 'Evening', 'յերեկոյի': 'Evening', 'երեկոյեան': 'Evening', // "of the evening"
  'արձակման': 'Dismissal',                                  // "of the dismissal"
  'գիշերային': 'Night',                                     // "of the night"
};
export const KIND_WORDS = { 'աւետարան': 'gospel', 'աւետ': 'gospel', 'առաքեալն': 'apostle', 'առաքեալ': 'apostle', 'մարգարէ': 'prophet', 'մարգարէի': 'prophet', 'ընթերցուածք': 'reading', 'ընթերցուած': 'reading' };
const FILLER = new Set(['ըստ', 'գիրք', 'դարձեալ']);              // "according to", "Book (of)", "again/also"
const QUALIFIER_WORDS = new Set(['թափորի', 'թափօրի', 'սեղանի', 'վրայ', 'հանգստեան', 'անդաստանի', 'արեւելեան', 'արեւմտեան', 'հիւսիսային', 'հարաւային', 'իւղաբերից', 'խաչելութեան', 'մահ', 'դաւթի', 'առաջին']);
const SEQ_WORDS = { 'առաջին': 1 };                               // "first" (e.g. "Յերեկոյին առաջին աւետարան")
const CATH_WORDS = new Set(['կաթ', 'կաթուղիկեայց']);

const NUM_TOKEN = /^[Ա-Թա-թ]$/;
const bookKey = (s) => s.toLowerCase();

function norm(s) {
  return s.replace(/․|‧/g, '.').replace(/[–—−]/g, '-').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// ---------- reference tail:  CH. V [- [CH.] V] [, V [- V]] ----------
const CHV = '(?:([Ա-Ֆ]{1,4})\\.?\\s*)?';
const SEG = new RegExp('^\\s*' + CHV + '(\\d+)([ա-ֆ])?\\s*(?:-\\s*' + CHV + '(\\d+)([ա-ֆ])?)?\\s*(?:,|$)');
const INC = new RegExp('^\\s*([Ա-Ֆ]{1,4})\\.?\\s*(\\d+)\\.\\s*(.*?)[.,]?\\s*վ\\.?\\s*(?:([Ա-Ֆ]{1,4})\\.?\\s*)?(\\d+)\\.?\\s*(.*?)\\s*[:։]?\\s*$');
// incipit and end words joined by a dash instead of the end marker վ: "ԿԱ. 10. Ցնծասցէ անձն իմ - ԿԲ. 3. Աստուծոյ քո" (Isaiah 61:10-62:3, Romans 15:30-16:2)
const INC2 = new RegExp('^\\s*([Ա-Ֆ]{1,4})\\.?\\s*(\\d+)\\.\\s+([^\\d\\-]{3,}?)\\s+-\\s*([Ա-Ֆ]{1,4})\\.?\\s*(\\d+)\\.\\s*([^\\d]+?)\\s*[:։]?\\s*$');
const INC1 = new RegExp('^\\s*([Ա-Ֆ]{1,4})\\.?\\s*(\\d+)\\.\\s+([^\\d]+?)\\s*[:։]?\\s*$');
function parseTail(tail, flags) {
  let im = INC.exec(tail);
  if (im) {
    const c1 = armNum(im[1]); const c2 = im[4] ? armNum(im[4]) : c1; if (c1 == null || c2 == null) return { error: 'bad chapter numeral in incipit form' };
    flags.push('incipit_and_end_words_printed');
    return { segs: [{ ch1: c1, v1: +im[2], ch2: c2, v2: +im[5], v1_suffix: null, v2_suffix: null, start_words: im[3].trim(), end_words: im[6].trim() }] };
  }
  im = INC2.exec(tail);
  if (im && armNum(im[1]) != null && armNum(im[4]) != null) {
    flags.push('incipit_and_end_words_printed');
    return { segs: [{ ch1: armNum(im[1]), v1: +im[2], ch2: armNum(im[4]), v2: +im[5], v1_suffix: null, v2_suffix: null, start_words: im[3].trim(), end_words: im[6].trim() }] };
  }
  im = INC1.exec(tail);
  if (im && armNum(im[1]) != null) { flags.push('incipit_words_printed_no_end'); return { segs: [{ ch1: armNum(im[1]), v1: +im[2], ch2: null, v2: null, v1_suffix: null, v2_suffix: null, start_words: im[3].trim() }] }; }
  tail = tail.trim();
  if (/(\.{2,}|…)\s*$/.test(tail)) { flags.push('ellipsis_after_start'); tail = tail.replace(/\s*-?\s*(\.{2,}|…)\s*$/, ''); }
  tail = tail.replace(/[.\s]+$/, '');
  let rest = tail.replace(/[։:;]\s*$/, '').replace(/\s*վ\.?$/, () => { flags.push('end_marker_v'); return ''; }).trim();
  const segs = []; let prevCh = null;
  while (rest.length) {
    const m = SEG.exec(rest); if (!m) return { error: 'cannot parse reference tail near: ' + rest };
    const [all, c1s, v1s, v1x, c2s, v2s, v2x] = m;
    let c1 = c1s ? armNum(c1s) : prevCh; if (c1s && c1 == null) return { error: 'bad chapter numeral ' + c1s };
    if (c1 == null) return { error: 'verse without chapter' };
    let c2 = c1, v2 = null;
    if (v2s != null) { v2 = +v2s; if (c2s) { c2 = armNum(c2s); if (c2 == null) return { error: 'bad chapter numeral ' + c2s }; } }
    segs.push({ ch1: c1, v1: +v1s, ch2: v2s != null ? c2 : null, v2, v1_suffix: v1x || null, v2_suffix: v2x || null });
    prevCh = v2s != null ? c2 : c1;
    rest = rest.slice(all.length).trim();
    if (all.trim().endsWith(',') && !rest.length) { flags.push('trailing_comma'); }
  }
  return { segs };
}

// ---------- the head ----------
function lookupBook(nameKey, num, catholic) {
  const cands = BOOKS.filter((b) => b.aliases.includes(nameKey));
  if (!cands.length) return { error: 'unknown book name: ' + nameKey };
  let pick = cands;
  if (cands.some((b) => b.num != null) || cands.length > 1) {
    pick = cands.filter((b) => (b.num ?? null) === (num ?? null));
    // catholic marker without number: James / Jude
    if (!pick.length) pick = cands.filter((b) => b.num == null);
  }
  if (cands.length === 1 && cands[0].nameNumber != null) pick = cands;
  if (!pick.length) return { error: `book "${nameKey}" with number ${num} not in table` };
  if (pick.length > 1) return { error: 'ambiguous book ' + nameKey };
  return { book: pick[0] };
}

// A string may hold several readings joined by commas (Good Friday: "... Եսայ. Գ. 9 - 15, Փիլիպ. Բ. 5 - 11"). Split only where a book head follows the comma.
const FIRSTWORDS = new Set(BOOKS.flatMap((b) => b.aliases.map((a) => a.split(' ')[0])).concat(Object.keys(KIND_WORDS), Object.keys(SERVICE_WORDS), [...CATH_WORDS]));
export function splitCompound(verbatim) {
  const s = norm(verbatim); const cuts = []; const re = /,\s*/g; let m;
  while ((m = re.exec(s))) {
    const after = s.slice(m.index + m[0].length).split(/\s+/).map((w) => bookKey(w.replace(/[.՝:,]+$/, '')));
    const w0 = after[0]; const ok = FIRSTWORDS.has(w0) || (NUM_TOKEN.test(w0.toUpperCase()) && w0.length === 1 && FIRSTWORDS.has(after[1] || ''));
    if (ok && /\d/.test(s.slice(cuts.length ? cuts[cuts.length - 1][1] : 0, m.index))) cuts.push([m.index, m.index + m[0].length]);
  }
  if (!cuts.length) return [verbatim];
  const parts = []; let prev = 0; for (const [a, b] of cuts) { parts.push(s.slice(prev, a)); prev = b; } parts.push(s.slice(prev));
  const pm = /^.*?ընթերցուած\.?\s+/.exec(parts[0]); // shared prefix like "Խաչելութեան Ե. ընթերցուած."
  return parts.map((x, i) => (i > 0 && pm ? pm[0] + x : x));
}
/** Like parseReading but returns an ARRAY (one element per reading inside a compound string). */
export function parseReadings(verbatim) {
  const parts = splitCompound(verbatim);
  const out = parts.map((x, i) => { const p = parseReading(x); if (parts.length > 1) { p.compound = { index: i, of: parts.length, whole_verbatim: verbatim }; p.flags.push('compound_string_split'); } return p; });
  return out.flatMap(splitGapSegments);
}
/** One printed string with SEVERAL separated segments of the same book ("Երգ երգոց Դ. 9–15, Ը. 14" = Song 4:9-15 and 8:14) is NOT the span 4:9-8:14
 *  (the old first-start..last-end collapse produced 4:9-8:14 on the Assumption).  Split it into one reading per segment (the Jashots index prints them as
 *  separate readings, 4:9-15 and 8:14).  Segments that touch or overlap (e.g. "3:9-15, 16-20", "4:1-6, 7") stay one reading. */
function splitGapSegments(p) {
  const sg = p.segments;
  if (!p.flags.includes('multi_segment') || !sg || sg.length < 2 || sg.some((x) => x.start_words || x.end_words)) return [p];
  const end = (x) => (x.v2 != null ? { ch: x.ch2, v: x.v2 } : { ch: x.ch1, v: x.v1 });
  const groups = [[sg[0]]];
  for (let i = 1; i < sg.length; i++) {
    const e = end(sg[i - 1]); const cur = sg[i];
    const adjacent = cur.ch1 === e.ch && cur.v1 <= e.v + 1;
    if (adjacent) groups[groups.length - 1].push(cur); else groups.push([cur]);
  }
  if (groups.length === 1) return [p];
  return groups.map((g, gi) => {
    const f = g[0], l = g[g.length - 1], le = end(l);
    const q = { ...p, flags: [...p.flags.filter((x) => x !== 'multi_segment'), 'split_gap_segments'], segments: g, ch1: f.ch1, v1: f.v1, ch2: le.ch, v2: le.v, qualifiers: [...p.qualifiers] };
    if (g.length > 1) q.flags.push('multi_segment');
    q.gap_split = { index: gi, of: groups.length, whole_verbatim: p.verbatim };
    q.end = { ch: q.ch2, v: q.v2 }; q.end_source = 'printed'; q.status = 'complete';
    return q;
  });
}
/** Parse one printed reading string. Never throws; returns {status:'unparsed', reason} when it cannot. */
export function parseReading(verbatim, opts = {}) {
  const out = { verbatim, status: 'unparsed', service: null, service_source: null, kind: null, kind_printed: null, book: null, book_hy: null, book_id: null, ch1: null, v1: null, ch2: null, v2: null, end: null, end_source: null, segments: [], qualifiers: [], flags: [], reason: null };
  const flags = out.flags;
  if (typeof verbatim !== 'string' || !verbatim.trim()) { out.reason = 'empty string'; return out; }
  let s = norm(verbatim);
  // brackets = alternative / editorial reading
  let bracketText = null;
  s = s.replace(/\[([^\]]*)\]/g, (_, t) => { bracketText = t; return ' '; }).replace(/\s+/g, ' ').trim();
  // parentheses: trailing service marker or qualifier
  const paren = [];
  s = s.replace(/\(([^)]*)\)/g, (_, t) => { paren.push(t.trim()); return ' '; }).replace(/\s+/g, ' ').trim();
  let service = null, serviceSrc = null;
  for (const p of paren) { if (p.includes('...')) { const [a, ...b] = p.split('...'); out.start_words = a.trim(); out.end_words = b.join('...').trim(); flags.push('incipit_and_end_words_in_parentheses'); continue; } const sv = SERVICE_WORDS[bookKey(p)]; if (sv) { service = sv; serviceSrc = 'parenthesis'; } else out.qualifiers.push('(' + p + ')'); }
  // hour: "Ժամու 10-ին"
  const hm = /Ժամու\s+(\d+)\s*-\s*ին/.exec(s); if (hm) { out.hour = +hm[1]; s = s.replace(hm[0], ' ').replace(/\s+/g, ' ').trim(); out.qualifiers.push(hm[0]); flags.push('hour_qualifier_not_interpreted'); }
  // split head / tail at the first "numeral[.] digit"
  const cm = /(?<![Ա-Ֆա-ֆ])([Ա-Ֆ]{1,4})\.?\s*(\d+)/.exec(s);
  let head, tail;
  if (cm) { head = s.slice(0, cm.index); tail = s.slice(cm.index); }
  else {
    const only = /(?<![Ա-Ֆա-ֆ])([Ա-Ֆ]{1,4})\.?\s*[։:]?$/.exec(s);
    if (only && armNum(only[1]) != null && s.slice(0, only.index).trim().length > 2) { head = s.slice(0, only.index); tail = null; out.ch1 = armNum(only[1]); flags.push('chapter_only'); }
    else { out.reason = 'no chapter/verse found'; return out; }
  }
  // head tokens
  const toks = head.replace(/[՝,;։:]/g, ' ').replace(/\./g, ' ').split(/\s+/).filter(Boolean);
  let hasGospelWord = false, number = null, ordinal = null; const name = []; let catholic = false, kindPrinted = null, sequence = null;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], k = bookKey(t);
    if (SERVICE_WORDS[k]) { if (!service) { service = SERVICE_WORDS[k]; serviceSrc = 'printed word ' + t; } else if (service !== SERVICE_WORDS[k]) flags.push('two_service_words'); continue; }
    if (KIND_WORDS[k]) { const kk = KIND_WORDS[k]; if (kk === 'gospel') hasGospelWord = true; kindPrinted = kindPrinted && kindPrinted !== t ? kindPrinted : t; if (!out._kk) out._kk = kk; continue; }
    if (SEQ_WORDS[k]) { sequence = SEQ_WORDS[k]; continue; }
    if (FILLER.has(k)) { if (k === 'դարձեալ') flags.push('darjeal_again'); continue; }
    if (QUALIFIER_WORDS.has(k)) { out.qualifiers.push(t); continue; }
    if (CATH_WORDS.has(k)) { catholic = true; continue; }
    if (NUM_TOKEN.test(t)) {
      const nxt = toks[i + 1] && bookKey(toks[i + 1]);
      if (nxt && (KIND_WORDS[nxt] === 'reading')) { ordinal = armNum(t); continue; }
      if (number != null) { out.reason = 'two number tokens in head'; return out; }
      number = armNum(t); continue;
    }
    name.push(k);
  }
  delete out._kk;
  if (!name.length && bracketText == null) { out.reason = 'no book name in head'; return out; }
  const resolve = (nameTokens, num) => lookupBook(nameTokens.join(' '), num, catholic);
  // a printed Gospel word + number => the number numbers the reading (e.g. night gospels), not a book
  let useNum = number;
  let r = resolve(name, useNum);
  if (hasGospelWord && number != null) { const r2 = resolve(name, null); if (r2.book && r2.book.cat === 'gospel') { r = r2; useNum = null; ordinal = number; flags.push('number_is_reading_ordinal'); } }
  if (r.error && number != null) { const r2 = resolve(name, null); if (r2.book && r2.book.nameNumber == null) { /* leave error */ } }
  if (r.error) { out.reason = r.error; return out; }
  const bk = r.book;
  if (bk.nameNumber != null) { if (number != null && number !== bk.nameNumber) { out.reason = 'number does not fit book name'; return out; } if (number != null) flags.push('number_is_part_of_book_name'); }
  // numbered book printed without its number
  if (bk.num == null && number != null && !hasGospelWord && bk.nameNumber == null) flags.push('number_on_unnumbered_book');
  const numberedFamily = BOOKS.filter((b) => b.aliases.some((a) => bk.aliases.includes(a)) && b.num != null);
  out.book_id = bk.id; out.book = bk.en; out.book_hy = bk.hy; out.category = bk.cat;
  out.book_printed = [...(number != null ? [`${number}`] : []), ...name].join(' ');
  if (bk.num != null) out.book_number = bk.num;
  out.kind_printed = kindPrinted; out.kind = bk.cat;
  if (kindPrinted) {
    const kk = KIND_WORDS[bookKey(kindPrinted)];
    const okMap = { gospel: ['gospel'], apostle: ['epistle', 'acts', 'catholic epistle'], prophet: ['prophet'], reading: null };
    // printed "Առաքեալն" before Proverbs etc. is not seen in the book; flag any mismatch
    if (okMap[kk] && !okMap[kk].includes(bk.cat)) flags.push('printed_kind_vs_book_mismatch:' + kk + '/' + bk.cat);
  }
  if (bk.id === 'WIS') flags.push('wisdom_printed_with_Առակ_head'); else if (bk.id === 'PRO' && !/իմաս/.test(name.join(' '))) flags.push('proverbs_by_bare_Առակ');
  if (name.join(' ') === 'առակաց իմաստութեան') flags.push('doubtful_book_name');
  if (bk.id === 'PHP') flags.push('Փիլիպ_taken_as_Philippians');
  if (number == null && bk.num == null && numberedFamily.length && (catholic || out.kind_printed === 'Առաքեալն') && bk.cat === 'gospel') { out.reason = 'numbered epistle printed without its number'; out.status = 'unparsed'; return out; }
  if (ordinal != null) out.ordinal = ordinal;
  if (sequence != null) out.sequence = sequence;
  if (catholic) out.catholic_marker = true;
  if (bracketText != null) { out.bracket = bracketText; const bn = bracketText.replace(/[՝,;։:.]/g, ' ').split(/\s+/).filter(Boolean).map(bookKey); const br = lookupBook(bn.join(' '), null, false); out.alternatives = [{ source: 'bracket', verbatim: bracketText, book: br.book ? br.book.en : null }]; flags.push('bracketed_alternative'); }
  // service
  out.service = service; out.service_source = service ? serviceSrc : 'not printed in the string';
  // tail
  if (tail != null) {
    const pt = parseTail(tail, flags); if (pt.error) { out.reason = pt.error; out.status = 'unparsed'; return out; }
    out.segments = pt.segs; const f = pt.segs[0], l = pt.segs[pt.segs.length - 1];
    out.ch1 = f.ch1; out.v1 = f.v1;
    if (l.v2 != null) { out.ch2 = l.ch2; out.v2 = l.v2; } else if (pt.segs.length > 1) { out.ch2 = l.ch1; out.v2 = l.v1; flags.push('multi_segment'); }
    if (pt.segs.some((x) => x.v1_suffix || x.v2_suffix)) flags.push('verse_letter_suffix');
  }
  // end handling
  if (out.v2 == null) {
    out.end = null; out.end_source = 'not printed in Hador 1';
    out.status = tail == null ? 'chapter_only' : 'start_only';
    if (tail != null) flags.push('single_verse_or_start_only');
  } else {
    out.end = { ch: out.ch2, v: out.v2 }; out.end_source = 'printed'; out.status = 'complete';
    if (out.ch2 < out.ch1 || (out.ch2 === out.ch1 && out.v2 < out.v1)) flags.push('end_before_start');
  }
  for (const c of [out.ch1, out.ch2]) if (c != null && c > bk.maxCh) { flags.push('chapter_beyond_book:' + c + '>' + bk.maxCh); break; }
  if (out.ch1 === 0 || out.v1 === 0) flags.push('zero_in_reference');
  return out;
}

// ---------- psalms / mesedi / alleluia strings (lighter parse; text kept verbatim) ----------
const SVC_RE = /(?<![Ա-Ֆա-ֆ])(Առաւօտու|Առաւօտեան|Ճաշու|Յերեկոյին|Յերեկոյի|Երեկոյեան|Արձակման|Ջրօրհնեաց)(?![Ա-Ֆա-ֆ])/gi;
const quoteStrip = (x) => (x || '').replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim().replace(/^[,.:՝\s]+|[,.։:\s]+$/g, '');
const PWORD = /^(?:Մեսեդիք|Մեսեդի|Մեսեդ|Մեսե|Սաղմոս|Սաղ)\.?\s*[,՝:]?\s*/i;

/** kind: 'psalm' | 'mesedi' | 'alleluia'. Returns items [{service, occasion?, psalm_number, incipit, kc_incipit, pokh_incipit, verbatim, flags}].
 *  Service words are taken wherever they occur in the string (the book prints several services in one string). */
export function parseChant(verbatim, kind) {
  if (typeof verbatim !== 'string' || !verbatim.trim()) return [];
  const s = norm(verbatim);
  const cuts = []; let m; SVC_RE.lastIndex = 0;
  while ((m = SVC_RE.exec(s))) cuts.push({ i: m.index, w: m[1] });
  const segs = []; let prev = 0, prevW = null;
  for (const c of cuts) { if (c.i > prev) segs.push({ w: prevW, t: s.slice(prev, c.i) }); else if (c.i === prev && prevW) { /* two markers back to back: keep first only */ } prev = c.i; prevW = c.w; }
  segs.push({ w: prevW, t: s.slice(prev) });
  const items = [];
  for (const sg of segs) {
    let t = sg.t.trim(); if (!t) continue;
    const it = { kind, service: null, psalm_number: null, incipit: null, kc_incipit: null, pokh_incipit: null, verbatim: t.replace(/[\s։]+$/, ''), flags: [] };
    if (sg.w) {
      const k = bookKey(sg.w); t = t.slice(sg.w.length).trim();
      if (SERVICE_WORDS[k]) { it.service = SERVICE_WORDS[k]; it.service_printed = sg.w; } else { it.occasion = sg.w; }
      const ord = /^առաջին\s*/i.exec(t); if (ord) { it.sequence = 1; t = t.slice(ord[0].length); }
    }
    t = t.replace(/^[,.:՝։\s]+/, '');
    t = t.replace(/^Ալէ(?:լուք|լուիա)?\.?\s*/, '');
    let had = false;
    for (let g = 0; g < 2; g++) { const pm = PWORD.exec(t); if (pm) { had = true; t = t.slice(pm[0].length); } }
    const nm = /^([Ա-Ֆ]{1,4})[.,]\s*/.exec(t);
    if (nm) { const n = armNum(nm[1]); if (n != null && n >= 1 && n <= 151) { it.psalm_number = n; t = t.slice(nm[0].length); } else it.flags.push('psalm_numeral_unreadable'); }
    else if (/^[Ա-Ֆ]{1,4}\s*\(/.test(t)) it.flags.push('numeral_in_unusual_form');
    const kc = /(?:^|\s)կց\.\s*(.*?)(?=(?:\s*[,.։]?\s*փոխ[.՝])|$)/.exec(t);
    const pk = /փոխ[.՝]\s*(.*)$/.exec(t);
    if (kc) it.kc_incipit = quoteStrip(kc[1]);
    if (pk) it.pokh_incipit = quoteStrip(pk[1]);
    if (!kc && !pk) it.incipit = quoteStrip(t) || null;
    else { const lead = quoteStrip(t.replace(/(?:^|\s)կց\..*$/, '').replace(/փոխ[.՝].*$/, '')); if (lead) it.incipit = lead; }
    if (kind !== 'alleluia' && !had && it.psalm_number == null) it.flags.push('no_psalm_word_or_number');
    if (kind === 'psalm' && it.psalm_number == null && had) it.flags.push('psalm_number_not_printed');
    if (kind === 'mesedi' && /(^|\s)[աբգ]\.\s*[«"]/.test(t)) it.flags.push('numbered_list_of_mesedi_not_split');
    items.push(it);
  }
  return items;
}

// ---------- record-level helpers ----------
// round 24 (L1 sweep readings + readings2): citation slips of the Tonatsoyts transcription decided from the scan pages (high likelihood, scan viewed). The printed/transcribed citation is KEPT in `printed_citation`;
// the normalised one is the effective one (flag citation_normalised_L1_sweep). [record, from book/ch1/v1/ch2/v2, to book/ch1/v1/ch2/v2]. Kill switch __F10_READCORR_OFF. needs-scan-check items are not in this table.
const READ_CORR = [[60, 'MIC', 3, 1, 3, 7, 'MIC', 4, 1, 4, 7], [71, 'JER', 4, 21, 4, 24, 'BAR', 4, 21, 4, 24], [77, 'ISA', 44, 22, 45, 8, 'ISA', 43, 22, 44, 8], [78, 'ISA', 44, 1, 44, 3, 'ISA', 43, 1, 43, 3], [127, '1PE', 4, 1, 4, 9, '1PE', 3, 1, 3, 9],
  [143, 'LUK', 14, 22, 14, 35, 'LUK', 13, 22, 13, 35], [188, 'JHN', 11, 11, 11, 16, 'JHN', 10, 11, 10, 16], [190, 'WIS', 4, 1, 4, 8, 'WIS', 3, 1, 3, 8], [212, '2KI', 19, 11, 19, 16, '1KI', 19, 11, 19, 16], [215, 'MAT', 12, 2, 12, 9, 'MAT', 18, 2, 18, 9],
  [285, 'PRO', 14, 1, 14, 7, 'PRO', 13, 1, 13, 7], [304, 'EPH', 3, 7, 3, 13, 'EPH', 4, 7, 4, 13], [320, 'EPH', 4, 1, 4, 10, 'EPH', 3, 1, 3, 10], [366, '1CO', 3, 9, 3, 16, '1CO', 4, 9, 4, 16], [24, '1PE', 2, 9, 2, 15, '2PE', 2, 9, 2, 15],
  // round 24, L1 readings4 (scan-verified, high): rec 91 Job 21:1-34 (printed Job 41:1-24), 137 2 Peter 3:10-18, 261 Isaiah 13:2-11, 270 Wisdom 14:1-8 (printed Առակ. ԺԳ.), 351 2 Corinthians 3:18-4:6
  [91, 'JOB', 41, 1, 41, 24, 'JOB', 21, 1, 21, 34], [137, '2PE', 4, 10, 4, 18, '2PE', 3, 10, 3, 18], [261, 'ISA', 14, 1, 14, 11, 'ISA', 13, 2, 13, 11], [270, 'PRO', 13, 1, 13, 8, 'WIS', 14, 1, 14, 8], [351, '2CO', 4, 18, 4, 6, '2CO', 3, 18, 4, 6],
  // round 24, L1 readings5 (Tonatsoyts scan, high unless noted): end verses lost at a page break, numeral slips, the bracketed alternative book of rec 101
  [102, 'JHN', 13, 12, null, null, 'JHN', 13, 12, 13, 15], [277, 'MRK', 10, 1, null, null, 'MRK', 10, 1, 10, 12], [350, 'ISA', 36, 22, null, null, 'ISA', 36, 22, 37, 11], [378, 'JER', 16, 16, null, null, 'JER', 16, 16, 16, 21],
  [36, 'ISA', 19, 7, null, null, 'ISA', 18, 7, 19, 7], [232, '1CO', 13, 18, 13, 25, '1CO', 14, 18, 14, 25], [138, 'MAT', 14, 53, 14, 58, 'MAT', 13, 53, 13, 58], [226, 'JON', 4, 2, null, null, 'JON', 4, 2, 4, 2],
  [101, 'MRK', 26, 17, 26, 30, 'MAT', 26, 17, 26, 30], [292, 'PRO', 27, 1, null, null, 'PRO', 27, 1, 27, 6],
  // J2 readings audit (2026-11-29). (1) INCIPIT/END-WORDS PROOF: the page prints the verse's first / last words and the Arak29 1895 text places them at another verse than the printed numeral: rec 256 John 16:1-5 (end words «ընդ ձեզ էի» close 16:4),
  // rec 158 Jude 1:16-19 (the printed words «Սոքա են տրտնջողք ... վասն օգտի» are verse 16 alone), rec 156 Mark 12:17-31 (incipit «Գան առ նա սադուկեցիքն» opens 12:18), rec 265 Mark 8:23-26 (incipit «Գան ՚ի բեթսայիդա» opens 8:22; Jashots lection Mark 8:22-26).
  // (2) PRINTED-DIRECTORY UNANIMITY: the printed Ճշ. lists of >=2 directory days print the other boundary on every observed day and Andy (27/27 years) and Vemkar (all days) agree: rec 172 Proverbs 15:21-25 -> 15:21-26 and Isaiah 22:20-25 -> 22:20-24, rec 247 2 Corinthians 1:1-12 -> 1:1-11,
  // rec 123 1 Peter 1:13-23 -> 1:13-25 (readings_accuracy_audit.json; rec 326 Luke 8:48-57 NOT changed: its printed end 57 is Armenian numbering = English 56, so only the start is in question). The printed citation stays in printed_citation; flag citation_normalised_L1_sweep. Kill switch __F10_READCORR_OFF.
  [256, 'JHN', 16, 1, 16, 5, 'JHN', 16, 1, 16, 4], [158, 'JUD', 1, 16, 1, 19, 'JUD', 1, 16, 1, 16], [156, 'MRK', 12, 17, 12, 31, 'MRK', 12, 18, 12, 31], [265, 'MRK', 8, 23, 8, 26, 'MRK', 8, 22, 8, 26],
  [172, 'PRO', 15, 21, 15, 25, 'PRO', 15, 21, 15, 26], [172, 'ISA', 22, 20, 22, 25, 'ISA', 22, 20, 22, 24], [247, '2CO', 1, 1, 1, 12, '2CO', 1, 1, 1, 11], [123, '1PE', 1, 13, 1, 23, '1PE', 1, 13, 1, 25],
  // (3) JASHOTS START HEADING + SIBLING RECORDS + ORACLES (numerals-only Hador citation, no printed directory day observed; medium). NOT applied to rec 297 1 Corinthians 12:5-11 -> 12:4-11: the printed lists print 12:5-11 exactly on 5 of 7 directory days.
  // rec 288 Romans 8:10-26 -> 8:18-26 (records 179/256 print 8:18-27 «Ինձ այսպէս թուի», the Jashots lection starts at 8:18, Andy 27/27, Vemkar 8/8; Ժ/ԺԸ numeral slip).
  [288, 'ROM', 8, 10, 8, 26, 'ROM', 8, 18, 8, 26]];
// round 24, L1 readings4 R4-226: the printed list of the Twelve Prophets (record 226) runs over the page break onto p.515 (Tonatsoyts image 67); the transcription stopped after Jonah. Printed ranges, added as new items (flag), Jashots p.181 excerpts stay secondary.
const READ_ADD = { 226: [['NAM', 1, 7, 1, 9], ['HAB', 1, 1, 1, 3], ['ZEP', 1, 7, 1, 8], ['HAG', 2, 7, 2, 10], ['ZEC', 7, 9, 7, 13], ['MAL', 1, 4, 1, 6], ['ROM', 11, 2, 11, 5], ['LUK', 13, 31, 13, 35]],
  // L1 readings5: lists cut off at a page break; slot labels (6th item) come from the printed service words and need a display check
  19: [['JHN', 10, 11, 10, 16, 'Gospel']], 110: [['ACT', 2, 22, 2, 41, 'Jashoo apostle'], ['LUK', 24, 1, 24, 12, 'Jashoo gospel'], ['MRK', 16, 2, 16, 8, 'Evening-first gospel'], ['LUK', 24, 1, 24, 12, 'Dismissal gospel']],
  131: [['LUK', 23, 32, 23, 46, 'Cross-procession gospel'], ['MRK', 4, 26, 4, 34, 'Dismissal gospel']], 153: [['MRK', 10, 46, 11, 11, 'Dismissal gospel']],
  163: [['ROM', 1, 18, 1, 25, 'Jashoo apostle'], ['MAT', 8, 5, 8, 13, 'Jashoo gospel'], ['MAT', 3, 16, 4, 2, 'Evening-first gospel'], ['JHN', 1, 29, 1, 34, 'Dismissal gospel']],
  292: [['ISA', 43, 16, 43, 21, 'Reading'], ['2CO', 11, 21, 11, 29, 'Apostle'], ['MRK', 6, 45, 6, 56, 'Gospel']],
  307: [['LAM', 3, 22, 3, 56, 'Reading'], ['1TI', 5, 17, 5, 21, 'Apostle'], ['MAT', 10, 26, 10, 33, 'Gospel']],
  350: [['1TH', 4, 1, 4, 11, 'Apostle'], ['LUK', 13, 1, 13, 9, 'Gospel']],   // pass 6: the printed chapter glyph Գ (3) is a Գ/Դ misread: the printed words «Այսուհետեւ եղբարք ... իցէք» are Arak29 1 Thessalonians 4:1-11 (the supplement and Andy read 4:1-11)
  378: [['ACT', 12, 1, 12, 11, 'Reading'], ['JAS', 1, 1, 1, 10, 'Catholic epistle'], ['1JN', 1, 1, 1, 7, 'Catholic epistle'], ['JHN', 21, 20, 21, 25, 'Gospel']] };
function applyReadCorr(o, p) {
  if (globalThis.__F10_READCORR_OFF) return p;
  const c = READ_CORR.find((r) => r[0] === o && r[1] === p.book_id && r[2] === p.ch1 && r[3] === p.v1 && r[4] === p.ch2 && r[5] === p.v2); if (!c) return p;
  const bk = BOOKS.find((b) => b.id === c[6]);
  return { ...p, printed_citation: { book_id: p.book_id, book: p.book, ch1: p.ch1, v1: p.v1, ch2: p.ch2, v2: p.v2 }, book_id: c[6], book: bk.en, book_hy: bk.hy, ch1: c[7], v1: c[8], ch2: c[9], v2: c[10], status: p.status === 'start_only' && c[10] != null ? 'complete' : p.status, flags: [...(p.flags || []).filter((f) => !/^chapter_beyond_book|^end_before_start$/.test(f) && !(p.status === 'start_only' && c[10] != null && /^(single_verse_or_start_only|ellipsis_after_start)$/.test(f))), 'citation_normalised_L1_sweep'] };
}
// J2 readings audit: Hador 1 record 221 (Holy Patriarchs, Aug 2) prints one RUN «Գիրք Ծննդոց Դ. 1 - Ծ. 26» (Genesis 4:1-50:26: the book from the first Abel passage to the end of Joseph), which is not a lection. The lectionary tables (Andy 27/27 years, Vemkar 7 of 7 days,
// FINAL tables 14 observations) read exactly nine pericopes inside the run, plus Genesis 4:1-8 (Jashots p.168 «Գլ. Դ. 1»). The run is replaced by those pericopes (printed run kept in printed_citation; flag expanded_from_printed_run). Kill switch __F10_READCORR_OFF.
const READ_EXPAND = { 221: { match: ['GEN', 4, 1, 50, 26], into: [['GEN', 4, 1, 4, 8], ['GEN', 5, 3, 5, 11], ['GEN', 5, 23, 5, 24], ['GEN', 5, 32, 5, 32], ['GEN', 9, 28, 9, 29], ['GEN', 14, 14, 14, 20], ['GEN', 25, 7, 25, 11], ['GEN', 35, 27, 35, 29], ['GEN', 49, 32, 50, 13], ['GEN', 50, 24, 50, 26]] } };
function expandRun(o, p) {
  if (globalThis.__F10_READCORR_OFF) return null;
  const e = READ_EXPAND[o]; if (!e || p.book_id !== e.match[0] || p.ch1 !== e.match[1] || p.v1 !== e.match[2] || p.ch2 !== e.match[3] || p.v2 !== e.match[4]) return null;
  return e.into.map((c) => { const bk = BOOKS.find((b) => b.id === c[0]); return { book_id: c[0], book: bk.en, book_hy: bk.hy, kind: bk.cat, category: bk.cat, ch1: c[1], v1: c[2], ch2: c[3], v2: c[4] }; });
}
/** All parsed readings of the given Hador 1 record ordinals. Each item carries `ordinal` (record) and `index` (position in the record). */
export function readingsForRecords(ctx, ordinals) {
  const out = [];
  for (const o of ordinals || []) {
    const rec = ctx.H1.get(o); if (!rec) continue;
    (rec.readings || []).forEach((rd, i) => parseReadings(rd.reading_verbatim).forEach((p) => {
      const ex = expandRun(o, p);
      if (ex) ex.forEach((q, k) => out.push({ ordinal: o, index: i, name_armenian: rec.name_armenian, ...p, ...q, printed_citation: { book_id: p.book_id, book: p.book, ch1: p.ch1, v1: p.v1, ch2: p.ch2, v2: p.v2 }, status: 'complete', segments: [],
        flags: [...new Set([...(p.flags || []).filter((f) => !/^chapter_beyond_book|^end_before_start$/.test(f)), 'expanded_from_printed_run', 'needs_display_check'])] }));
      else out.push(applyReadCorr(o, { ordinal: o, index: i, name_armenian: rec.name_armenian, ...p }));
    }));
    // Scripture the digitisation left in `readings_unparsed` (e.g. «Մարգարէ Զաք. Գ. 7 - Դ. 9» on the feast of the prophet Zechariah): the same parser
    // reads it; anything that is not a scripture reference (psalm titles, «Մահ Զաքարիայ» rubrics, «տե՛ս ի Ճաշոցն» pointers) is left out, as before.
    if (!globalThis.__F10_READCORR_OFF) (READ_ADD[o] || []).forEach((c, k) => { const bk = BOOKS.find((b) => b.id === c[0]); if (!bk) return;
      const same = out.find((x) => x.ordinal === o && x.book_id === bk.id && x.ch1 === c[1] && x.v1 === c[2] && (x.ch2 ?? c[3]) === c[3] && (x.v2 ?? c[4]) === c[4]);   // pass 6: a page-break addition identical to a stored reading of the record is a further SLOT of that reading, not a second reading
      if (same) { same.flags = [...(same.flags || []), 'also_read_at:' + (c[5] || 'another service'), 'needs_display_check']; return; }
      out.push({ ordinal: o, index: 100 + k, name_armenian: rec.name_armenian, verbatim: '', book: bk.en, book_hy: bk.hy, book_id: bk.id, kind: bk.cat, category: bk.cat, ch1: c[1], v1: c[2], ch2: c[3], v2: c[4], segments: [], status: 'complete', qualifiers: [], flags: [o === 226 ? 'added_after_page_break_L1_readings4' : 'added_after_page_break_L1_readings5', ...(c[5] ? ['needs_display_check', 'slot:' + c[5]] : [])] }); });
    (rec.readings_unparsed || []).forEach((txt, j) => {
      for (const p of parseReadings(txt)) {
        if (!p.book_id || p.ch1 == null || p.v1 == null || !['complete', 'start_only'].includes(p.status)) continue;
        out.push({ ordinal: o, index: (rec.readings || []).length + j, name_armenian: rec.name_armenian, from_unparsed: true, ...p, flags: [...(p.flags || []), 'from_readings_unparsed'] });
      }
    });
  }
  return out;
}
/** psalm / mesedi / alleluia strings of the given records, parsed lightly. */
export function chantsForRecords(ctx, ordinals) {
  const out = [];
  for (const o of ordinals || []) {
    const rec = ctx.H1.get(o); if (!rec) continue;
    for (const [field, kind] of [['psalm_verbatim', 'psalm'], ['mesedi_verbatim', 'mesedi'], ['alleluia_verbatim', 'alleluia']]) {
      if (rec[field]) for (const it of parseChant(rec[field], kind)) out.push({ ordinal: o, field, ...it });
    }
  }
  return out;
}
/** View helper: given a resolved day (engine/day.mjs output: .records, .overlays arrays of ordinals), return {records:{ordinal: readings}, ...} grouped per record. */
export function parsedReadings(ctx, day) {
  const ords = [...new Set([...(day.records || []), ...(day.overlays || [])])];
  const res = { date: day.date ?? null, items: [] };
  for (const o of ords) res.items.push({ ordinal: o, role: (day.records || []).includes(o) ? 'day' : 'overlay', readings: readingsForRecords(ctx, [o]), chants: chantsForRecords(ctx, [o]) });
  return res;
}

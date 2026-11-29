// Where the book-rule chants (Psalm / Meseti / Alleluia) attach among a day's readings. Pure functions (no DOM) so tests can run them.
// Owner ruling 2026-11-29: a chant is never its own reading card; it belongs to the reading it precedes and shows at the top of that reading's body.
export const GOSPEL_BOOKS = /^(Matthew|Mark|Luke|John)\b/;
export const APOSTLE_BOOKS = /^(Acts|Romans|[123]? ?Corinthians|Galatians|Ephesians|Philippians|Colossians|[12]? ?Thessalonians|[12]? ?Timothy|Titus|Philemon|Hebrews|James|[12]? ?Peter|[123]? ?John|Jude|Revelation)\b/;
// Positions are indexes INTO `list` (the ordered reading indexes of the main service). Psalm before the first reading; Meseti before the first
// non-Acts apostolic reading, else after Acts, else before the second reading; Alleluia before the first Gospel that follows an apostolic reading, else the last Gospel.
export function posFor(readings, list) {
  const bookOf = (j) => String(readings[j].book || readings[j].citationEn || "");
  const isG = (j) => GOSPEL_BOOKS.test(bookOf(j)), isAp = (j) => !isG(j) && APOSTLE_BOOKS.test(bookOf(j)), isActs = (j) => /^Acts\b/.test(bookOf(j));
  let mes = list.findIndex((j) => isAp(j) && !isActs(j));
  if (mes < 0) { const ac = list.findIndex((j) => isActs(j)); mes = ac >= 0 && ac + 1 < list.length ? ac + 1 : -1; }
  if (mes < 0 && list.length > 1) mes = 1;
  const firstAp = list.findIndex((j) => isAp(j));
  let al = list.findIndex((j, n) => isG(j) && firstAp >= 0 && n > firstAp);
  if (al < 0) { for (let n = list.length - 1; n >= 0; n--) if (isG(list[n])) { al = n; break; } }
  return { psalm: 0, mesedi: mes, alleluia: al };
}
// -> { byReading: Map(readingIndex -> [rule items in order psalm, mesedi, alleluia]), loose: [items with no reading to attach to] }
export function attachRuleItems(readings, list, ruleItems) {
  const byReading = new Map(), loose = [], used = new Set();
  const pos = list.length ? posFor(readings, list) : { psalm: -1, mesedi: -1, alleluia: -1 };
  for (const slot of ["psalm", "mesedi", "alleluia"]) {
    for (const it of ruleItems.filter((x) => x.slot === slot)) {
      if (used.has(slot) || pos[slot] < 0 || pos[slot] >= list.length) { loose.push(it); continue; }
      used.add(slot);
      const ri = list[pos[slot]];
      if (!byReading.has(ri)) byReading.set(ri, []);
      byReading.get(ri).push(it);
    }
  }
  for (const it of ruleItems) if (!["psalm", "mesedi", "alleluia"].includes(it.slot)) loose.push(it);
  return { byReading, loose };
}

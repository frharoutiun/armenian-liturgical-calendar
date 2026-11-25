// F10 round 2: the RUNNING POINTER of the penitence Harts (Hador 1 ord.171 p.55; ord.178; p.11 «ուր թողեալ ես»; HADOR_RULINGS.md R-LENT-HARTS-LIST, R-PENIT-WEDSAT-SEQ).
//  * Great Lent Mon-Fri (Easter offset -48..-9): the hymn is the place of the Penitence-Harts list for that day (table 'lent', a function of the Easter offset).
//  * after the week of Pentecost: each ordinary fast weekday that is not a Friday takes the NEXT place of the list (one pointer, parameters: start place, two excluded hymns).
// Data: data/calendar/harts_pointers.json (tools/f10_build_pointers.py). globalThis.__F10_OFF or __F10_PTR_OFF bypasses it.
export const eligible = (d) => !!d && d.fast && d.fast.status === 'fast' && d.weekday !== 'Fri' && ['fast_weekday', 'ferial'].includes((d.commemorations || [])[0] && d.commemorations[0].kind) && d.easterOffset != null && d.easterOffset >= 56;

// day: the engine's resolved day; yearDays: ISO dates of the eligible days of its year, in order; -> {hymnId, why} or null
export function pointerHarts(day, table, yearDays) {
  if (globalThis.__F10_OFF || globalThis.__F10_PTR_OFF || !table || !table.penitential) return null;
  const eo = day.easterOffset;
  if (eo != null && eo >= -48 && eo <= -9 && day.weekday !== 'Sat' && day.weekday !== 'Sun') {
    const e = table.lent[String(eo)]; if (!e || !e.hymnId) return null;
    return { hymnId: e.hymnId, id: 'R-LENT-HARTS-LIST', why: `Great Lent, day ${eo + 49} (Easter offset ${eo}): the ${e.series}. Harts of the first-side/second-side list in the mode ${e.mode} (Hador 1, ordinals 51-69: «Հարց Ապաշխարութեան ասա կարգաւ»)`, support: `${e.n} of ${e.of} directories` };
  }
  const pen = table.penitential;
  if (eligible(day)) {
    const k = yearDays.indexOf(day.date); if (k < 0) return null;
    const pl = pen.places[(pen.start + k) % pen.N]; if (!pl || !pl.hymnId) return null;
    return { hymnId: pl.hymnId, id: 'R-PENIT-POINTER', why: `running pointer: the ${k + 1}th ordinary fast weekday since the week of Pentecost takes place ${((pen.start + k) % pen.N) + 1} of ${pen.N} of the Penitence-Harts list (${pl.mode} ${pl.series}); Hador 1 ord.171 «ասա կարգաւ զամենայն ապաշխարութեան Հարցսն բաց ՚ի յերկուց»`, support: `${pen.fit.same_phase * 100}% of ${pen.fit.points} printed days agree` };
  }
  return null;
}

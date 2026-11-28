// F10 round 2: the RUNNING POINTER of the penitence Harts (Hador 1 ord.171 p.55; ord.178; p.11 «ուր թողեալ ես»; HADOR_RULINGS.md R-LENT-HARTS-LIST, R-PENIT-WEDSAT-SEQ).
//  * Great Lent Mon-Fri (Easter offset -48..-9): the hymn is the place of the Penitence-Harts list for that day (table 'lent', a function of the Easter offset).
//  * after the week of Pentecost: each ordinary fast weekday that is not a Friday takes the NEXT place of the list (one pointer, parameters: start place, two excluded hymns).
// Data: data/calendar/harts_pointers.json (tools/f10_build_pointers.py). globalThis.__F10_OFF or __F10_PTR_OFF bypasses it.
// round 24, R1 narrow (L1 p2_harts, Hador rec 171 «ի յամենայն չորեքշաբթս ... ասա կարգաւ» and the cue «Հարց ապաշխարութեան» of recs 382-385): the NUMBERED fast days (Nativity-fast days 1-4, Յիսնակաց Mon-Thu) whose record carries the cue are pointer days. Kill switch __F10_R1_OFF.
const r1Day = (d) => !globalThis.__F10_R1_OFF && !!d && d.penitCue === true && d.fast && d.fast.status === 'fast' && d.weekday !== 'Fri' && d.weekday !== 'Sat' && d.weekday !== 'Sun' && ((d.commemorations || [])[0] || {}).kind === 'numbered_day' && d.easterOffset != null;
export const eligible = (d) => (r1Day(d) && d.easterOffset >= 50) || ((d && d.penitCue !== undefined && globalThis.__F10_PENCUE_ON) ? !!(d.penitCue && d.weekday !== 'Fri' && d.easterOffset != null && d.easterOffset >= 56) : !!d && d.fast && d.fast.status === 'fast' && d.weekday !== 'Fri' && ['fast_weekday', 'ferial'].includes((d.commemorations || [])[0] && d.commemorations[0].kind) && d.easterOffset != null && d.easterOffset >= 56);

// day: the engine's resolved day; yearDays: ISO dates of the eligible days of its year, in order; -> {hymnId, why} or null
export const eligibleJan = (d) => (r1Day(d) && d.easterOffset < -70 && d.easterOffset > -140) || ((d && d.penitCue !== undefined && globalThis.__F10_PENCUE_ON) ? !!(d.penitCue && d.weekday !== 'Fri' && d.easterOffset != null && d.easterOffset < -70 && d.easterOffset > -140) : !!d && d.fast && d.fast.status === 'fast' && d.weekday !== 'Fri' && ['fast_weekday', 'ferial'].includes((d.commemorations || [])[0] && d.commemorations[0].kind) && d.easterOffset != null && d.easterOffset < -70 && d.easterOffset > -140);
// round 24, P41 (L1 p2_harts): the penitence list has 41 places (ԴՁ Է, ԴԿ Ա, ԴԿ Բ inserted); kill switches __F10_PEN41_OFF (back to 38), __F10_PEN38_OFF (back to 36)
const stList = (pen) => (!globalThis.__F10_PEN41_OFF && pen.st_places41) ? pen.st_places41 : (!globalThis.__F10_PEN38_OFF && pen.st_places38 ? pen.st_places38 : pen.st_places);
export function pointerHarts(day, table, yearDays, carry) {
  if (globalThis.__F10_OFF || globalThis.__F10_PTR_OFF || !table || !table.penitential) return null;
  const eo = day.easterOffset;
  if (eo != null && eo >= -48 && eo <= -9 && day.weekday !== 'Sat' && day.weekday !== 'Sun') {
    const e = table.lent[String(eo)]; if (!e || !e.hymnId || (globalThis.__F10_GZ_OFF && /R-GZ-HEADS/.test(e.learned_from || ''))) return null;   // R-GZ-HEADS (round 11): the three same-opening ԳՁ heads of pp.130-132 assigned by book order + margin; kill switch __F10_GZ_OFF
    return { hymnId: e.hymnId, id: 'R-LENT-HARTS-LIST', why: `Great Lent, day ${eo + 49} (Easter offset ${eo}): the ${e.series}. Harts of the first-side/second-side list in the mode ${e.mode} (Hador 1, ordinals 51-69: «Հարց Ապաշխարութեան ասա կարգաւ»)`, support: `${e.n} of ${e.of} directories` };
  }
  // F10 round 11, R-AGHTSMI: Mon..Thu of the Arajavorats week (Easter offset -69..-66) take ԱՁ Դ, ԱԿ Ե, ԲՁ Բ, ԲՁ Գ (Taregir «Հարց աղց.»; directories 2013, 2015, 2020, 2026 and sacredtradition.am 2026-01-26..29; other years run the same chain from another start: unmodelled). Kill switch __F10_AGH_OFF.
  // round 24, R-AGHTSMI-NEXT-L (L1 p2_harts): the Arajavorats week Mon-Thu takes the next four elements of the chain L (the places carrying the margin mark «աղց մի») AFTER the place the Wednesday pointer used last, in list order (cyclic).
  // Explains 2013, 2015, 2016, 2017, 2020, 2026 (6 of 8 directories) against 4 for the fixed table. Kill switch __F10_AGHNEXT_OFF.
  if (!globalThis.__F10_AGHNEXT_OFF && !globalThis.__F10_AGH_OFF && carry && carry.janDays && eo != null && eo >= -69 && eo <= -66) {
    const pen1 = table.penitential, pl1 = stList(pen1), N1 = pl1.length, LK = ['ԴԿ Զ', 'ԱՁ Դ', 'ԱԿ Ե', 'ԲՁ Բ', 'ԲՁ Գ', 'ԲԿ Ա', 'ԲԿ Դ', 'ԲԿ Ե', 'ԳՁ Գ', 'ԳԿ Ա'];
    const Lidx = LK.map((k) => pl1.findIndex((x) => x.mode + ' ' + x.series === k)).filter((i) => i >= 0).sort((x, y) => x - y);
    if (Lidx.length === LK.length && carry.janDays.length) {
      const last = ((globalThis.__F10_STPEN_START ?? pen1.st_start ?? 0) + carry.prevCount + carry.janDays.length - 1) % N1;
      let j = Lidx.findIndex((i) => i > last); if (j < 0) j = 0;
      const e1 = pl1[Lidx[(j + (eo + 69)) % Lidx.length]];
      if (e1 && e1.hymnId) return { hymnId: e1.hymnId, id: 'R-AGHTSMI-NEXT-L', why: `Arajavorats week day ${eo + 70}: the ${eo + 70}th element of the chain L after the Wednesday pointer's last place (${pl1[last].mode} ${pl1[last].series}): ${e1.mode} ${e1.series}`, support: 'directories 2013, 2015, 2016, 2017, 2020, 2026 (6 of 8); 2019/2022 off by one element' };
    }
  }
  if (!globalThis.__F10_AGH_OFF && table.aghtsmi && eo != null && eo >= -69 && eo <= -66 && table.aghtsmi.days[String(eo)]) return { hymnId: table.aghtsmi.days[String(eo)], id: 'R-AGHTSMI', why: table.aghtsmi.rule + ' (' + table.aghtsmi.evidence + ')', support: 'learned from directories + sacredtradition.am, confidence ' + table.aghtsmi.confidence };
  // F10 round 16, R-PENIT-JAN (backlog: the January pointer carry-over): the running pointer of the ordinary fast weekdays goes on after the new year until the Arajavorats week: the k-th eligible day of the year before plus the eligible days of January. Kill switch __F10_JAN_OFF.
  if (!globalThis.__F10_JAN_OFF && carry && eligibleJan(day)) {
    const pen0 = table.penitential, pl0 = stList(pen0) || pen0.places, k0 = carry.prevCount + carry.janDays.indexOf(day.date);
    const e0 = carry.janDays.indexOf(day.date) >= 0 && pl0[((globalThis.__F10_STPEN_START ?? (globalThis.__F10_PENCUE_ON ? pen0.jan_start : undefined) ?? pen0.st_start ?? 0) + k0) % pl0.length];
    if (e0 && e0.hymnId) return { hymnId: e0.hymnId, id: 'R-PENIT-JAN', why: `running pointer carried over the new year: eligible day ${k0 + 1} since the Pentecost of the year before (place ${((pen0.st_start ?? 0) + k0) % pl0.length + 1} of ${pl0.length})`, support: 'learned from the pointer of the year before; confidence 0.6' };
  }
  const pen = table.penitential;
  if (eligible(day)) {
    const k = yearDays.indexOf(day.date); if (k < 0) return null;
    // round 9: sacredtradition.am prints the place ԱՁ Դ («Երգէին մանկունքն», SH154b8e208d) that the directories' list lacked; st_places has it (kill switch __F10_STPEN_OFF)
    const useSt = !globalThis.__F10_STPEN_OFF && pen.st_places, places = useSt ? stList(pen) : pen.places, N = places.length, start = useSt ? (globalThis.__F10_STPEN_START ?? pen.st_start ?? 0) : pen.start;
    const pl = places[(start + k) % N]; if (!pl || !pl.hymnId || (globalThis.__F10_GZ_OFF && /R-GZ-HEADS/.test(pl.learned_from || ''))) return null;
    return { hymnId: pl.hymnId, id: 'R-PENIT-POINTER', why: `running pointer: the ${k + 1}th ordinary fast weekday since the week of Pentecost takes place ${((start + k) % N) + 1} of ${N} of the Penitence-Harts list (${pl.mode} ${pl.series}); Hador 1 ord.171 «ասա կարգաւ զամենայն ապաշխարութեան Հարցսն բաց ՚ի յերկուց»`, support: `${pen.fit.same_phase * 100}% of ${pen.fit.points} printed days agree` };
  }
  return null;
}

// R-FRIDAY-HNK-CYCLE (Hador 1 ord.178): fast Fridays outside Lent and the Easter season take LIST[k mod 8], k = whole weeks from the Friday of Pentecost week;
// the cycle carries over the new year (the weeks are counted from the previous Pentecost) until the Arajavorats fast. Every Friday consumes a step.
export function fridayHarts(day, table, easterIso, prevEasterIso) {
  if (globalThis.__F10_OFF || globalThis.__F10_PTR_OFF || globalThis.__F10_FRI_OFF || !table || !table.friday) return null;
  const f = table.friday, eo = day.easterOffset;
  if (day.weekday !== 'Fri' || !day.fast || day.fast.status !== 'fast' || !(globalThis.__F10_FRIE5_OFF ? ['fast_weekday', 'ferial'] : ['fast_weekday', 'ferial', 'numbered_day']).includes((day.commemorations || [])[0] && day.commemorations[0].kind)) return null;   // round 23, E5 (L1 sweep harts2): the numbered fast Fridays (Nativity-, Cross-, Assumption-, Vardavar-fast days) take the cycle too; kill switch __F10_FRIE5_OFF
  const after = eo != null && eo >= f.eoMinAfterPentecost, before = eo != null && eo < f.eoMaxBefore;
  if (!after && !before) return null;
  const base = Date.parse((after ? easterIso : prevEasterIso) + 'T00:00:00Z') + (49 + 5) * 864e5;
  const k = Math.floor((Date.parse(day.date + 'T00:00:00Z') - base) / (7 * 864e5)); if (k < 0) return null;
  let i = (((k + (f.phase || 0)) % 8) + 8) % 8; if ((f.swap_BK_DK || (!globalThis.__F10_PYFRI_OFF && Number(day.date.slice(0, 4)) < 2026)) && (i === 3 || i === 7)) i = i === 3 ? 7 : 3;
  const e = f.list[i]; if (!e || !e.hymnId) return null;
  return { hymnId: e.hymnId, id: 'R-FRIDAY-HNK-CYCLE', why: `fast Friday, ${k} weeks after the Friday of Pentecost week: place ${i + 1} of the 8-mode cycle (${e.mode}); Hador 1 ord.178 «ի վերջանալն վերստին սկսիր»`, support: 'directories 2015, 2016, 2017, 2019, 2020, 2022, 2026: swap of ԲԿ and ԴԿ in six of them (owner question)' };
}

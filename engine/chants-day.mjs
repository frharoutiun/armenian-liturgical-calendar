// chants-day.mjs - the Psalm / Meseti / Alleluia a day takes BY BOOK RULE (Zhamagirk tables and rubrics), independent of which Jashots record a day is linked to.
// Input : day facts (easterOffset, weekday, mode, fasting, commemorations) + data/calendar/chants_rules.json + chant_texts.json (built by pipeline/s170_export_chants_rules.py)
// Output: { schema, items: [ {slot, rule, status, basis, verses:[{role, text:{armenian,english,english_label,ref_arm,ref_en,audio_id}}], prefix?, after?} ], notes }
// Owner rulings (2026-11-28): everything is READ; no 'Alleluia, alleluia.' before a Psalm or Meseti unless the books call for it (the Hinants verse alleluias are called for);
//   ALWAYS 'Alleluia, alleluia.' before the Alleluia verse; Psalm > 1st reading > Meseti > 2nd reading > Alleluia > Gospel; on days with no first reading the Meseti takes the psalm place.
// Sources: Zhamagirk typed pp.228-253, Echmiadzin pp.324-355 (see output/site_build/j2/RULES_FROM_BOOKS.md in the data repo).
const AL_OPEN = { armenian: 'Ալէլուիա, ալէլուիա։', english: 'Alleluia, alleluia.' };
const AL_AFTER = { armenian: 'Ալէլուիա, ալէլուիա, ալէլուիա։', english: 'Alleluia, alleluia, alleluia.' };
const MON_TUE_THU = new Set(['Mon', 'Tue', 'Thu']);

// Armenian (LXX) psalm number first, the RSV number in brackets: 'Psalm 64:2 [65:1]'
export function refDisplay(refArm, refEn) {
  const plainRef = (r) => String(r || '').trim().split(/\s*(?:;\s*«|\(|\s+or\s+)/)[0].trim();   // round 3: a reference only, never a working note
  const en = plainRef(refEn).replace(/^Ps\.?\s+/, 'Psalm '), am = plainRef(refArm);
  if (!en) return am || null;
  if (en.startsWith('Psalm') && /^Ps\b/.test(am)) { const a = am.replace(/^Ps\.?\s*/, ''), e = en.slice(5).trim(); return a === e ? 'Psalm ' + a : 'Psalm ' + a + ' [' + e + ']'; }
  return en;
}
export function createChantsDay(rules, textStore) {
  const T = (textStore && textStore.texts) || {};
  const flags = (rules && rules.flags) || {};
  const tx = (u) => {
    const t = T[u.text] || {};
    return { role: u.role || 'kc', key: u.text, armenian: t.armenian || null, english: t.english || null, english_label: t.english_label || null, ref_arm: u.ref_arm || t.ref_arm || null, ref_en: u.ref_en || t.ref_en || null, rsv_ref: t.rsv_ref || null, audio_id: t.audio_id || null, ref_display: refDisplay(u.ref_arm || t.ref_arm, u.ref_en || t.ref_en), footnote: t.footnote || null };
  };
  // owner 2026-11-29: a Meseti with a Response (kc) AND a Verse (pokh) is followed by the whole psalm. Only the reference is carried here (rules.psalm_map: Armenian number -> NRSV chapter);
  // the NRSVCE text is not stored in the public repo, so `verses` stays empty on the site and the data repo's feed fills it.
  const psalmNo = (v) => { const m = /^Ps\.?\s*(\d+)/.exec(String(v.ref_arm || '')); return m ? m[1] : null; };
  // Owner 2026-11-29: the Meseti is the Response (kc) once, then 'Verses' = the psalm read from the verse the pokh names through the END of the psalm. The pokh is only the starting point.
  const firstVerse = (ref) => { const m = /^Psalm\s+(\d+):(\d+)/.exec(String(ref || '')); return m ? { ch: Number(m[1]), v: Number(m[2]) } : null; };
  const armStart = (v) => { const m = /^Ps\.?\s*\d+:(\d+)/.exec(String(v.ref_arm || '')); return m ? Number(m[1]) : null; };
  const fullPsalm = (vs) => {
    const kc = vs.find((v) => v.role === 'kc'), pk = vs.find((v) => v.role === 'pokh'); if (!kc || !pk) return null;
    const n = psalmNo(kc), pm = n && psalmNo(pk) === n && rules.psalm_map && rules.psalm_map[n]; if (!pm) return null;
    const fv = firstVerse(pk.ref_en), from = fv && fv.ch === pm.nrsv_chapter ? fv.v : (pm.from || 1), to = pm.to || pm.nrsv_last || null;
    const a1 = armStart(pk), aLast = pm.arm_last || null, rng = (c, a, b) => (b == null || a === b ? c + ':' + a : c + ':' + a + '-' + b);
    // Armenian verse range only when it has the same length as the NRSV range (the numberings differ by superscriptions); otherwise the Armenian psalm number alone
    const sameLen = to != null && a1 != null && aLast != null && (aLast - a1) === (to - from);
    const nr = to != null ? rng(pm.nrsv_chapter, from, to) : pm.nrsv_chapter + ':' + from + '-';
    const ref_display = sameLen ? 'Psalm ' + rng(n, a1, aLast) + (String(n) === String(pm.nrsv_chapter) && a1 === from ? '' : ' [' + nr + ']') : 'Psalm ' + n + ' [' + nr + ']';
    return { label: 'Verses', psalm_arm: Number(n), nrsv_chapter: pm.nrsv_chapter, from, to, ref_display, start_armenian: tx0(pk).armenian || null, verses: [] };
  };
  const tx0 = (v) => v;
  const item = (slot, rule, status, basis, verses, extra = {}) => { let vs = verses.map(tx); const both = slot === 'mesedi' && vs.some((v) => v.role === 'kc') && vs.some((v) => v.role === 'pokh'); const fp = both ? fullPsalm(vs) : null; if (both) { vs.forEach((v) => { v.label = v.role === 'kc' ? 'Response' : 'Verse'; }); if (fp) vs = vs.filter((v) => v.role !== 'pokh'); } return { slot, rule, status, basis, source: 'zhamagirk_rule', verses: vs, ...(fp ? { full_psalm: fp } : {}), ...extra }; };   // owner: Response = gtsort (kc); the Verse (pokh) only marks where the whole psalm starts
  const alleluiaItem = (rule, status, basis, verses, alt) => item('alleluia', rule, status, basis, verses.slice(0, 1), { prefix: AL_OPEN, alternates: verses.slice(1).map(tx) });

  function forDay(d) { const r = forDay0(d); const rd = (d && d.readings) || [], GOS = /^(Matthew|Mark|Luke|John)\b/; if (rd.length || true) { r.items = r.items.filter((x) => !(x.slot === 'alleluia' && !rd.some((y) => GOS.test(String(y.book || '')))) && !(x.slot === 'mesedi' && !rd.length)); } return r; }
  function forDay0(d) {
    const items = [], notes = [];
    if (!rules || !rules.hinants_psalm || d == null || typeof d.easterOffset !== 'number') return { schema: 'chants-day/1.0', items, notes: ['no rules loaded'] };
    const eo = d.easterOffset, wd = d.weekday, mode = d.mode && d.mode.armenian, fast = !!(d.fasting && d.fasting.status === 'fast');
    const mains = (d.commemorations || []).filter((c) => c.role === 'main').map((c) => c.kind), sundayPlain = mains.length > 0 && mains.every((k) => k === 'sunday' || k === 'ferial');   // review RB: a feast Sunday keeps its own chants (older path)
    const saintFast = mains.some((k) => ['saints_group', 'saint', 'feast_weekday', 'dominical_feast', 'other'].includes(k));   // a saint's or feast's own chants win over the generic fast-day tables (older path)
    const rd = d.readings || [], GOS = /^(Matthew|Mark|Luke|John)\b/, hasGospel = rd.some((r) => GOS.test(String(r.book || '')));
    const holyWeek = eo >= -8 && eo <= -1;   // Lazarus Saturday .. Holy Saturday: Holy Week has its own order (Avak Shapat); not by these tables
    const A = rules.alleluia, M = rules.mesedi;
    const rowsOf = (tbl, key) => ((M[tbl] || {}).rows || {})[key] || [];
    const pair = (tbl, key) => rowsOf(tbl, key).filter((u) => ['kc', 'pokh', 'kc_second', 'verse_1', 'verse_2'].includes(u.role));
    // ---- Eastertide (Hinants): Easter Sunday = day 1 .. Pentecost = day 50
    if (eo >= 0 && eo <= 49) {
      const n = eo + 1, h = rules.hinants_psalm[String(n)];
      if (h) items.push(item('psalm', 'HIN-PS-01', h.status === 'verified' ? 'verified' : 'inferred', 'Zhamagirk: three փոխ (verses) a day through Hinants so that the 150 psalms are completed by Pentecost; day ' + n + ' = psalms ' + h.psalms.map((p) => p.psalm_arm).join(', '), h.psalms, { after: flags.hinants_verse_alleluias ? AL_AFTER : null, psalms: h.psalms.map((p) => p.psalm_arm), day_number: n }));
      const al = eo === 0 && A.easter_day ? A.easter_day.concat(A.hinants_weekday[wd] || []) : eo <= 38 ? A.hinants_weekday[wd] : eo <= 48 ? A.ascension_pentecost : A.pentecost_sun;   // Easter Sunday: «Զատկին» verse first, the Sunday verse as the alternate (Zhamagirk typed p.251)
      if (al) items.push(alleluiaItem(eo <= 38 ? 'HIN-AL-01' : eo <= 48 ? 'HIN-AL-02' : 'HIN-AL-03', eo <= 49 && eo !== 49 ? 'verified' : 'inferred', 'Zhamagirk alleluia table for Easter to Pentecost', al));
      if (flags.hinants_mesedi && eo >= 1 && eo <= 48) {
        const rows = wd === 'Sun' ? (A.by_mode_resurrection ? pair('resurrection_by_mode', mode) : []) : pair('hinants_weekdays', wd);
        if (rows.length) items.push(item('mesedi', wd === 'Sun' ? 'MES-RES-MODE' : 'MES-HIN-WD', 'per_zhamagirk_table', wd === 'Sun' ? 'Zhamagirk Meseti of the Resurrection, by the day\'s mode' : 'Zhamagirk Meseti of the Jashoo in Hinants, after the Acts, by weekday (applicability not stated in the rubric)', rows));
      }
      return { schema: 'chants-day/1.0', items, notes };
    }
    // ---- week after Pentecost
    if (eo >= 50 && eo <= 55 && A.pentecost_week[wd]) items.push(alleluiaItem('HIN-AL-03', 'inferred', 'Zhamagirk alleluia table of the Holy Spirit, week after Pentecost', A.pentecost_week[wd]));
    if (holyWeek) {
      // Round 3 (owner ruling: in Holy Week the BOOK, Awag Shabat' Nor Jugha 1895, wins over the Zhamagirk tables; where it is silent the Zhamagirk-derived chants the Tonatsoyts names stand).
      // rules.holy_week[easterOffset] = { items: [book-printed chants], suppress: [slots the book does not print: the Tonatsoyts-named chant of that slot is dropped] }
      const hw = (rules.holy_week || {})[String(eo)];
      if (hw) {
        for (const it of hw.items || []) {
          const vs = it.verses.map(tx);
          if (it.slot === 'mesedi' && vs.some((v) => v.role === 'kc') && vs.some((v) => v.role === 'pokh')) vs.forEach((v) => { v.label = v.role === 'kc' ? 'Response' : 'Verse'; });   // the book prints Response + Verse only: no full psalm
          if (it.label_rv && vs.some((v) => v.role === 'kc') && vs.some((v) => v.role === 'pokh')) vs.forEach((v) => { v.label = v.role === 'kc' ? 'Response' : 'Verse'; });   // round 4: psalm items with Response + Verse
          const { verses, full_psalm_arm, full_from, ...meta } = it;
          let fp = null; const pm = full_psalm_arm && rules.psalm_map && rules.psalm_map[String(full_psalm_arm)];   // round 4: the book prints the whole psalm (Mon, Tue before the Gospel; Holy Saturday psalm 117); reference only, the feed fills the verses
          if (pm) { const from = full_from || pm.from || 1, to = pm.to || pm.nrsv_last || null; fp = { label: 'Verses', psalm_arm: Number(full_psalm_arm), nrsv_chapter: pm.nrsv_chapter, from, to, ref_display: 'Psalm ' + full_psalm_arm + ' [' + pm.nrsv_chapter + ':' + from + '-' + to + ']', verses: [] }; }
          items.push({ ...meta, source: 'awag_shabat_1895', verses: vs, ...(fp ? { full_psalm: fp } : {}), ...(it.slot === 'alleluia' ? { prefix: AL_OPEN } : {}) });
        }
        notes.push('Holy Week: chants as printed in Awag Shabat (Nor Jugha 1895); the book wins over the Zhamagirk rules');
        return { schema: 'chants-day/1.0', items, notes, ...((hw.suppress || []).length ? { suppress: hw.suppress } : {}) };
      }
      notes.push('Holy Week: the book is silent about the chants of this day; the Tonatsoyts-named chants stand');
      return { schema: 'chants-day/1.0', items, notes };
    }
    // ---- Great Lent (Aghtsk): Monday of week 1 = Easter-48 .. Friday before Lazarus Saturday
    const lent = eo >= -48 && eo <= -9;
    if (eo >= -49 && eo <= -9 && wd === 'Sun' && (sundayPlain || eo === -49)) {   // Sundays of the Fast, and Poon Paregentan (the Tonatsoyts prints the Lent-Sunday set there)
      const rows = pair('lent_sundays', 'Sun');
      if (rows.length) items.push(item('mesedi', 'MES-LENT-SUN', 'per_zhamagirk_table', 'Zhamagirk Meseti of the Sundays of the Fast', rows));
      if (A.sunday_psalm) items.push(item('psalm', 'ALL-PS-01', 'verified', 'Zhamagirk: the Jashoo psalm of a Sunday is Psalm 64 (65)', A.sunday_psalm.map((u) => ({ ...u, role: 'kc' })), {}));
      if (A.lent_sunday) items.push(alleluiaItem('ALL-AL-04', 'verified', 'Zhamagirk alleluia of the Sundays of the Fast', A.lent_sunday));
      return { schema: 'chants-day/1.0', items, notes };
    }
    if (fast && !saintFast && ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(wd)) {
      const tbl = lent ? 'lent_weekdays' : 'fast_weekdays';
      const rows = pair(tbl, wd);
      if (rows.length) items.push(item('mesedi', lent ? 'MES-LENT-WD' : 'MES-FAST-WD', 'verified', 'Zhamagirk Meseti of the fast-day Jashoo (before the Epistle; fast days have no first reading), by weekday', rows, { in_place_of_psalm: true }));
      const weekdayVerse = MON_TUE_THU.has(wd) && (mode === 'ԱՁ' || mode === 'ԴԿ') ? A.shabatapahots[wd] : null;
      const verses = weekdayVerse || (A.by_mode_fast || {})[mode];
      if (verses && !items.some((x) => x.slot === 'alleluia')) items.push(alleluiaItem(weekdayVerse ? 'ALL-AL-03' : 'ALL-AL-02', (weekdayVerse || ['Mon', 'Tue', 'Thu'].includes(wd)) ? 'verified' : 'inferred', weekdayVerse ? 'Zhamagirk «Ալէլուիայք շաբաթապահոց»: Mon/Tue/Thu fast in mode ԱՁ or ԴԿ' : 'Zhamagirk alleluia of the fast days, by the day\'s mode', verses));
      return { schema: 'chants-day/1.0', items, notes };
    }
    // ---- ordinary Sundays (outside Hinants and Lent)
    if (wd === 'Sun' && sundayPlain) {
      if ( A.sunday_psalm) items.push(item('psalm', 'ALL-PS-01', 'verified', 'Zhamagirk: the Jashoo psalm of an ordinary Sunday is Psalm 64 (65)', A.sunday_psalm.map((u) => ({ ...u, role: 'kc' })), {}));
      const rows = pair('resurrection_by_mode', mode);
      if (rows.length) items.push(item('mesedi', 'MES-RES-MODE', 'per_zhamagirk_table', 'Zhamagirk Meseti of the Resurrection, by the day\'s mode', rows));
      const v = (A.by_mode_resurrection || {})[mode];
      if (v) items.push(alleluiaItem('ALL-AL-01', 'inferred', 'Zhamagirk alleluia of the Resurrection, by the day\'s mode', v));
    }
    return { schema: 'chants-day/1.0', items, notes };
  }
  return { forDay };
}

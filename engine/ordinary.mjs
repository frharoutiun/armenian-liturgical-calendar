// F10: hymns the Tonatsoyts does not name for a day are not "the first hymn of whatever canon is nearest": the printed directories give them by RULE.
// A rule is a context (class of day, weekday, mode, season) and the hymn printed in that context. The table (data/calendar/ordinary_sets.json) is built by
// tools/f10_learn_rules.py from the printed directories (never per day) and checked on years it was not built from (output/site_build/F10_REPORT.md).
// Order of authority: a hymn the Tonatsoyts names for the part  >  this table  >  the day's canon.  globalThis.__F10_OFF = true bypasses it.
import { partsOfType } from './canon.mjs';
import { categoryOf } from './category.mjs';
import { armKey } from './hymns.mjs';

export const TYPE_FOR_PART = { harts: 'Հարց', metsatsutse: 'Մեծացուսցէ', mankunk: 'Մանկունք', jashoo: 'Ճաշու շարական', hampartsi: 'Համբարձի', orhnutyun: 'Օրհնութիւն' };

export function seasonOf(day) {
  const eo = day.easterOffset, md = String(day.date).slice(5);
  if (eo != null && eo >= -48 && eo <= -1) return 'lent';
  if (eo != null && eo >= 0 && eo <= 49) return 'easter';
  if (md >= '11-16' && md <= '12-24') return 'advent';
  return 'ord';
}
export function classOf(day) {
  const c = (day.commemorations || [])[0];
  const kind = c ? c.kind : 'none';
  return kind + (day.weekday === 'Sun' ? '|sun' : '') + '|' + ((day.fast && day.fast.status) || '');
}
// the days a Hador rule governs (same classes as tools/f10_learn_rules.py regime_class)
export function regimeClass(ft, part) {
  if (['mankunk', 'jashoo', 'hampartsi'].includes(part)) {
    const wds = part === 'jashoo' ? ['Wed', 'Fri'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    if (['fast_weekday|fast', 'ferial|fast'].includes(ft.cls) && wds.includes(ft.wd) && !(ft.eo != null && ft.eo >= -48 && ft.eo <= 49)) return 'ordinary_fast';
    // round 24 (L1 hampartsi HMP-2013-01-02 / 2015-01-23): Wed/Fri of the Nativity fast and of January before Lent take the same Hador weekday regime (variant A: any non-Sunday fast class; B: numbered Nativity-fast days and ferial only). Kill switches __F10_REGJAN_OFF; B via __F10_REGJAN_B.
    // pass 4 R8 (L1 p2_hamp_mank): the numbered Nativity-fast days take the weekday regime on every weekday (Mon-Thu too). Kill switch __F10_R8_OFF.
    if (part === 'hampartsi' && !globalThis.__F10_R8_OFF && ft.cls === 'numbered_day|fast' && ['Mon', 'Tue', 'Thu'].includes(ft.wd) && !(ft.eo != null && ft.eo >= -48 && ft.eo <= 49)) return 'ordinary_fast';
    if (part === 'hampartsi' && !globalThis.__F10_REGJAN_OFF && ['Wed', 'Fri'].includes(ft.wd) && !(ft.eo != null && ft.eo >= -48 && ft.eo <= 49) && /\|fast$/.test(ft.cls) && !/\|sun\|/.test(ft.cls)) {
      if (!globalThis.__F10_REGJAN_B || /^(numbered_day|ferial|fast_weekday)\|/.test(ft.cls)) return 'ordinary_fast';
    }
  }
  if (part === 'metsatsutse' && ft.cls === 'sunday|sun|not_fast') return 'sunday_metsatsutse';
  if (part === 'orhnutyun') {
    if (ft.cls === 'ferial|not_fast' || ft.cls === 'sunday|sun|not_fast') return 'tone_set_day';
    if (ft.cls === 'saints_group|not_fast' && ft.cat === 'martyr' && ft.wd !== 'Sun') return 'martyrs_day';
  }
  return null;
}
export function featuresOf(day, hymnsRaw) {
  return { cls: classOf(day), wd: day.weekday, mode: day.mode && day.mode.armenian, season: seasonOf(day), fri: day.weekday === 'Fri' ? 'Fri' : 'notFri', eo: day.easterOffset != null && day.easterOffset >= -70 && day.easterOffset <= 56 ? day.easterOffset : null, cat: categoryOf((day.commemorations || []).map((c) => c.armenian), hymnsRaw).primary };
}
// -> raw named-hymn entries (same shape as the Tonatsoyts ones) for the parts the Tonatsoyts leaves open
export function ordinaryHymns(day, hymnsRaw, table, regime) {
  if (globalThis.__F10_OFF || !table || !table.rules) return { add: [], first: [] };
  const ft = featuresOf(day, hymnsRaw), have = new Set();
  const xref = new Set();   // a part the Tonatsoyts hands over to another canon («զՀռիփսիմեանցն ասա»): never replaced by a rule
  for (const h of hymnsRaw) for (const p of partsOfType(h.type)) { have.add(p); if (/(^|\s)ասա\s*[.:]?\s*$/.test(String(h.incipit || '').trim()) || /ասա/.test(armKey(h.incipit || '').slice(-4))) xref.add(p); }
  const add = [], first = [], done = new Set();
  // the Hador weekday regime first (Hador 1: ordinary fast Wednesday / Friday: R-WED-ORDINARY, R-FRI-ORDINARY), the learned table is the fallback for everything else
  for (const r of (!globalThis.__F10_REGIME_OFF && regime && regime.rules) || []) {
    if (r.part === 'orhnutyun' || r.cls !== regimeClass(ft, r.part) || done.has(r.part)) continue;
    const leaf = r.leaves.find((l) => l.keys.every((k) => l.when[k] === ft[k]));
    if (!leaf) continue;
    (have.has(r.part) ? first : add).push({ hymnId: leaf.hymnId, alts: leaf.alts || [], source: `rule ${r.id}`, type: TYPE_FOR_PART[r.part], incipit: leaf.hymn.incipit, mode: leaf.hymn.mode || '', rule: { id: r.id, keys: leaf.keys, support: leaf.n, of: leaf.s, basis: 'Hador 1 weekday regime, confirmed by the printed directories' } });
    have.add(r.part); done.add(r.part);
  }
  for (const r of table.rules) {
    if (done.has(r.part)) continue;
    if (r.cls !== ft.cls) continue;
    const leaf = r.leaves.find((l) => l.keys.every((k) => l.when[k] === ft[k]));
    if (!leaf || (have.has(r.part) && (!leaf.override || r.part === 'orhnutyun' || xref.has(r.part)))) continue;   // an Orhnutyun the Tonatsoyts names is never replaced by the table
    (have.has(r.part) ? first : add).push({ hymnId: leaf.hymnId, alts: leaf.alts || [], source: `rule ${r.id}`, type: TYPE_FOR_PART[r.part], incipit: leaf.hymn.incipit, mode: leaf.hymn.mode || '', rule: { id: r.id, keys: leaf.keys, support: leaf.n, of: leaf.s, basis: 'printed directories' } });
    have.add(r.part);
  }
  return { add, first };
}

// F10 round 8: the Sunday Resurrection series of the Hampartsi, from Hador 2 only (tools/f10_build_sunday.py; data/calendar/sunday_series.json).
// A plain Sunday N weeks after Easter (N >= 8) is in mode N mod 8 and takes that mode's list[N // 8]; if the same mode's previous turn (8 weeks earlier) was displaced by a feast, that hymn is said with it.
export function sundayHampartsi(day, hymnsRaw, series, prevTurnPlain) {
  if (globalThis.__F10_OFF || globalThis.__F10_SUN_OFF || !series || !series.hampartsi) return null;
  const eo = day.easterOffset;
  if (day.weekday !== 'Sun' || eo == null || eo % 7 !== 0) return null;
  // round 23 (L1 sweep hampartsi): before this year's Easter the Sunday is counted from the PREVIOUS Easter (N = whole weeks since it, day.prevN), up to the Sundays of Barekendan; turn = N // 8, turn 5 from the Hador 2 Jan-Feb rows. Kill switch __F10_SUNPREV_OFF.
  let N = eo / 7; if (eo < 0 && !globalThis.__F10_SUNPREV_OFF && day.prevN != null && day.prevN >= 33 && day.prevN <= 47) N = day.prevN; if (N < 1 || N > (eo < 0 && !globalThis.__F10_SUNPREV_OFF ? 47 : 44)) return null;
  if (classOf(day) !== 'sunday|sun|not_fast') return null;
  // round 24, R1 (L1 p2_hamp_mank): a Hador-named Hampartsi that is only the TYPE («Յարութեան», «Քրիստոս յարեաւ ցվերջն») does not block the Sunday series. Kill switch __F10_SUNTYPEONLY_OFF.
  const typeOnly = (h) => !globalThis.__F10_SUNTYPEONLY_OFF && ['', 'յարութեան', 'յարութիւն', 'յարւթեան', 'յարւթիւն', 'քրիստոսյարեաւցվերջն', 'քրիստոսյարեաւցվերջին'].includes(armKey(h.incipit || ''));
  for (const h of hymnsRaw) if (partsOfType(h.type).includes('hampartsi') && !typeOnly(h)) return null;   // a hymn the Tonatsoyts names is the hymn
  const mode = day.mode && day.mode.armenian, list = series.hampartsi[mode]; if (!list) return null;
  const own = list[String(Math.floor(N / 8))]; if (!own) return null;
  const out = [];
  if (prevTurnPlain && !globalThis.__F10_SUNCHAIN_OFF) {   // round 23 (L1 sweep hampartsi, Hador 1 ord. 168): walk back over EVERY earlier same-mode turn whose Sunday was not plain and say them together, the earliest first. Kill switch __F10_SUNCHAIN_OFF.
    const chainEntries = []; for (let k = 1; k <= 5; k++) { const t = Math.floor(N / 8) - k, prev = list[String(t)]; if (!prev) break; if (prevTurnPlain(day, 8 * k)) break; chainEntries.unshift({ source: 'rule R-SUNDAY-HAMPARTSI (displaced turn)', type: 'Համբարձի', incipit: prev.incipit, mode, rule: { id: 'R-SUNDAY-HAMPARTSI', basis: `the turn of mode ${mode} ${8 * k} weeks earlier was displaced by a feast: said with this one (Hador R-RESURRECTION-HAMPARTSI, the chain to the end)`, support: prev.votes, of: prev.of } }); }
    out.push(...chainEntries);
  } else if (prevTurnPlain && !prevTurnPlain(day)) { const prev = list[String(Math.floor(N / 8) - 1)]; if (prev) out.push({ source: 'rule R-SUNDAY-HAMPARTSI (displaced turn)', type: 'Համբարձի', incipit: prev.incipit, mode, rule: { id: 'R-SUNDAY-HAMPARTSI', basis: `the turn of mode ${mode} eight weeks earlier was displaced by a feast: said with this one (Hador R-RESURRECTION-HAMPARTSI)`, support: prev.votes, of: prev.of, keys: ['N mod 8', 'N // 8'] } }); }
  out.push({ source: 'rule R-SUNDAY-HAMPARTSI', type: 'Համբարձի', incipit: own.incipit, mode, rule: { id: 'R-SUNDAY-HAMPARTSI', basis: `Hador 2: the Sunday ${N} weeks after Easter is the ${Math.floor(N / 8)}th turn of mode ${mode}`, support: own.votes, of: own.of, keys: ['N mod 8', 'N // 8'] } });
  return out;
}

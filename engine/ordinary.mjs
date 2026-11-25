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

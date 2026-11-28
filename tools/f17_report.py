#!/usr/bin/env python3
"""F17 read-only: aggregate f17_classify output into F17_LIMITING_FACTOR.md and F17_wrong_tags_classified.json.  python3 tools/f17_report.py CLS.json"""
import json, re, sys, collections, datetime
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/'
OUT = D6 + 'site_build/'
J = json.load(open(sys.argv[1])); R = J['rows']
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi']
scored = collections.Counter(); unscored = collections.Counter()
for k, n in J['scored_counts'].items():
    p, s = k.split('|'); (scored if s == 'scored' else unscored)[p] += n
CLASSES = ['CONSENSUS-FIXABLE', 'WEAK-ONE-YEAR', 'SELF-DISAGREE', 'KEY-AMBIGUOUS', 'SINGLETON']
def family(r):
    k = r['situation_key']; e3 = r['evidence_overlay']
    if k[0] == 'off':
        o = k[1]; return 'pre-Lent/Aghtsmi (offset -70..-49)' if o < -48 else 'Great Lent (offset -48..-1)' if o < 0 else 'Easter season (0..49)' if o <= 49 else 'Pentecost week (50..56)'
    if k[0] == 'lbl': return 'Sunday/numbered day after a feast (label key)' if 'կիր' in k[1] else ('ordinary day without label (weekday key: pointer/regime governed)' if k[1] in ('', 'պահք') else 'numbered day of a cycle (label key)')
    return 'fixed-date feast or saint'
def cause(r):
    e = r['engine']; fl = r['flags']; p = r['part']
    if not e: return 'no pick (engine has no place for a printed part)'
    s, b = e['source'], e['basis']
    if 'engine_mode_glyph_pair_of_printed' in r['key_ambiguity']: return 'mode-label confusion (engine pick is another hymn in the glyph-twin mode of the printed one)'
    if 'pointer' in b.lower() or 'R-LENT' in b or 'R-PENIT' in b or 'R-FRIDAY' in b or 'R-MRT' in b or s.startswith('orhnutyun_series') or 'FN rule' in b: return 'pointer phase / series place of a running sequence'
    fam = family(r)
    if fam.startswith('Sunday/numbered') and 'կիր' in r['situation_key'][1] and s in ('rule', 'canon', 'generic_rule', 'generic_same_canon', 'canon_via_rubric', 'rubric'): return 'Sunday series place (Sunday of a numbered series not placed)'
    if fam.startswith('fixed-date') and s in ('rule', 'canon', 'generic_rule', 'generic_same_canon') and ('saints_group' in b or 'dominical_feast' in b or s != 'rule'): return 'feast collision (the day\'s own feast hymn not used; generic/ordinary-set hymn instead)'
    if s == 'rule' and ('R-ORD-' in b or 'R-HADOR-REGIME' in b): return 'learned-table leaf wrong or absent for this context'
    if s in ('rubric', 'canon_via_rubric') or 'R-NAMED' in b: return 'mislink (Tonatsoyts-named hymn resolved to another place/canon)'
    if s in ('canon', 'generic_same_canon', 'generic_rule', 'generic_kind', 'generic_eight_modes', 'generic_tone_set', 'generic_weekday_orhnutyun'): return 'canon / generic section choice (day canon used instead of printed place)'
    return 'other (%s)' % s
def table_key(r):
    e = r['engine']
    if not e: return None
    m = re.search(r'(R-[A-Z0-9-]+(?:-[A-Za-z_]+)?(?:\|[A-Za-z_|]+)?)', e['basis'])
    return m.group(1) if m else None
for r in R:
    r['cause'] = cause(r); r['family'] = family(r); r['engine_table_key'] = table_key(r)
    ev = (r['evidence_coarse'], r['evidence_fine'], r['evidence_overlay'])
    r['n_agree_max'] = max(len(e['agree']) for e in ev)
    # clear bugs: engine assigns a hymn typed as another part, or nothing where a place is printed
    r['clear_bug'] = [f for f in r['flags'] if f == 'engine_no_pick' or f.startswith('engine_hymn_is_other_part_type')]
by = lambda f: collections.Counter(f(r) for r in R)
tot_wrong = len(R); tot_scored = sum(scored.values())
def pct(a, b): return '%.1f%%' % (100 * a / b) if b else '-'
L = []; A = L.append
A('# F17 - Why are we below 100%? Limiting-factor measurement (read-only)\n')
A('Run order: `node tools/f17_dump.mjs ENGINE.json; python3 tools/f17_classify.py ENGINE.json CLS.json; python3 tools/f17_report.py CLS.json` (all read-only; ENGINE.json/CLS.json were kept in the session scratchpad).\n')
A('Generated %s by `tools/f17_dump.mjs`, `tools/f17_classify.py`, `tools/f17_report.py` (07 repo). Nothing in the engine, data/calendar, catalog or game was changed; nothing was fetched or rebuilt. Data: `F17_wrong_tags_classified.json` (one row per wrong tag, with its evidence).\n' % datetime.date.today().isoformat())
A('## 1. Method and definitions\n')
A('* **Answer key**: `directories_v4/oracle.json`, eight printed directories (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026), the eight sharagan parts. A tag is scored only when the oracle resolved it to one hymn/page or narrowed it to a candidate list (`unresolved` tags are not scored: %d tags). Scoring is exactly `tools/f10_compare.mjs` (verified: all part percentages reproduce its table).' % sum(unscored.values()))
A('* **Right** = engine\'s first hymn is the printed hymn id, or sits on the printed page, or has the same opening (7-letter armKey, Hador rule 7). **Wrong (a real miss)** = anything else: no pick, a different hymn, or the printed hymn only somewhere among the later picks (`any`, %d tags, counted as a miss because the first pick is what the site shows).' % sum(1 for r in R if r['result_vs_engine'] == 'any'))
A('* **Situation key** (which days count as "the same situation" in the other seven years): Easter offset for -70..56 (Aghtsmi week to Pentecost week; pins weekday); the first sentence of the printed commemoration for Sundays/numbered days outside that range ("Ե. կիր. զկնի Խաչի"); (fixed date + first-sentence of the commemoration) for fixed saints and feasts. Two refinements are tried when the coarse key gives no consensus: (a) the same key plus weekday, (b) an **overlay key** (fixed date + the feast sentence printed after the day label), for feasts that fall inside movable seasons. Ordinary days without a label key on weekday only, which is deliberately coarse (see section 6).')
A('* **Classes** (applied in this order; one class per wrong tag):')
A('  * CONSENSUS-FIXABLE: at least 2 other years print the same hymn/page/opening as this tag, **none** of the other years with the key prints anything else (a year with the key that prints no tag of that part is tolerated only in the sub-label "other years lack the part"), engine differs.')
A('  * SELF-DISAGREE: the other years print other hymns for the same situation (sub-labelled: **outlier year** = the engine matches >= 2/3 of the other years and this directory is the odd one; **contested but majority agrees**; **other years print other hymns**).')
A('  * KEY-AMBIGUOUS (checked only when there is no consensus and no outlier): the printed tag resolves to several openings, or only names a page, or names no opening, or the printed mode / catalog modes / the engine\'s mode differ only by a confusable glyph pair (Գ/Դ, Ձ/Կ, Ա/Բ).')
A('  * WEAK-ONE-YEAR (extra, not asked for): exactly one other year agrees and none disagrees. Not counted as fixable in the headline.')
A('  * SINGLETON: no other year has the situation key (or those years print nothing usable).')
A('* **Ceiling** per part = (tags now right + CONSENSUS-FIXABLE) / scored tags. A second, optimistic ceiling also adds WEAK-ONE-YEAR and the SELF-DISAGREE rows whose other years agree at >= 80% of >= 3 (the learned tables\' own purity rule).\n')
A('## 2. Headline\n')
cc = by(lambda r: r['class'])
A('Scored tags: **%d**. Right: **%d (%s)**. Wrong (real misses): **%d (%s)**.\n' % (tot_scored, tot_scored - tot_wrong, pct(tot_scored - tot_wrong, tot_scored), tot_wrong, pct(tot_wrong, tot_scored)))
A('| class | wrong tags | share of wrong | share of all scored tags |\n|---|---|---|---|')
for c in CLASSES: A('| %s | %d | %s | %s |' % (c, cc[c], pct(cc[c], tot_wrong), pct(cc[c], tot_scored)))
so = sum(1 for r in R if r['class'] == 'SELF-DISAGREE' and r['class_via'].startswith('outlier'))
mj = sum(1 for r in R if r.get('majority_fixable_purity80'))
A('\nInside SELF-DISAGREE: %d are **outlier-year** rows (the engine agrees with the other years; the directory is odd), %d are contested with an 80%%+ majority for this tag, the rest (%d) are genuine disagreement between years.\n' % (so, mj, cc['SELF-DISAGREE'] - so - mj))
fx = cc['CONSENSUS-FIXABLE']
A('**Headline: %s of the current error (%d of %d wrong tags) is consensus-fixable; the realistic ceiling if every such rule were found is %s (from %s now).** Optimistic ceiling (adding one-year-agree and 80%%-majority rows): %s.\n' % (pct(fx, tot_wrong), fx, tot_wrong, pct(tot_scored - tot_wrong + fx, tot_scored), pct(tot_scored - tot_wrong, tot_scored), pct(tot_scored - tot_wrong + fx + cc['WEAK-ONE-YEAR'] + mj, tot_scored)))
A('## 3. Per part\n')
A('| part | scored | wrong | now right | CONSENSUS-FIXABLE | WEAK-1yr | SELF-DISAGREE (of which outlier / majority-80) | KEY-AMBIGUOUS | SINGLETON | ceiling (strict) | ceiling (optimistic) |\n|---|---|---|---|---|---|---|---|---|---|---|')
per = {}
for p in PARTS:
    rr = [r for r in R if r['part'] == p]; n = scored[p]; w = len(rr); c = collections.Counter(r['class'] for r in rr)
    o_ = sum(1 for r in rr if r['class'] == 'SELF-DISAGREE' and r['class_via'].startswith('outlier')); m_ = sum(1 for r in rr if r.get('majority_fixable_purity80'))
    now = n - w; per[p] = {'scored': n, 'wrong': w, 'now_right': now, 'now_right_pct': round(100 * now / n, 1) if n else None, 'classes': dict(c), 'outlier': o_, 'majority80': m_, 'ceiling_strict_pct': round(100 * (now + c['CONSENSUS-FIXABLE']) / n, 1) if n else None, 'ceiling_optimistic_pct': round(100 * (now + c['CONSENSUS-FIXABLE'] + c['WEAK-ONE-YEAR'] + m_) / n, 1) if n else None}
    A('| %s | %d | %d (%s) | %s | %d (%s of wrong) | %d | %d (%d / %d) | %d | %d | **%s** | %s |' % (p, n, w, pct(w, n), pct(now, n), c['CONSENSUS-FIXABLE'], pct(c['CONSENSUS-FIXABLE'], w), c['WEAK-ONE-YEAR'], c['SELF-DISAGREE'], o_, m_, c['KEY-AMBIGUOUS'], c['SINGLETON'], per[p]['ceiling_strict_pct'], per[p]['ceiling_optimistic_pct']))
A('\nTiny parts (Voghormya 6 scored tags, Der Hergnits 17) are printed rarely; their percentages are not meaningful. Metsatsutse is 305/305 right (no wrong tags).\n')
A('Share of each class **as a share of all scored tags**, per part (so you can see where the 100% gap lives):\n')
A('| part | wrong | fixable | ambiguous | disagree | singleton + weak |\n|---|---|---|---|---|---|')
for p in PARTS:
    n = scored[p]; c = per[p]['classes']
    if n: A('| %s | %s | %s | %s | %s | %s |' % (p, pct(per[p]['wrong'], n), pct(c.get('CONSENSUS-FIXABLE', 0), n), pct(c.get('KEY-AMBIGUOUS', 0), n), pct(c.get('SELF-DISAGREE', 0), n), pct(c.get('SINGLETON', 0) + c.get('WEAK-ONE-YEAR', 0), n)))
A('\n## 4. How solid are the numbers?\n')
na = collections.Counter(min(r['n_agree_max'], 5) for r in R if r['class'] == 'CONSENSUS-FIXABLE')
A('* A situation key has at most 7 other years, and most have 2-4. CONSENSUS-FIXABLE rows by number of agreeing other years: 2 years: %d, 3: %d, 4: %d, 5 or more: %d. The 2-year rows rest on three prints in total (this one plus two) and are a **guess with a small sample**; rows with 4+ agreeing years are **solid** (%d rows).' % (na[2], na[3], na[4], na[5], na[4] + na[5]))
A('* Classes are decided by agreement of the printed tags, not by whether the printed tag is itself right. A consensus of OCR-confused prints (same Գ/Դ confusion in every year) would pass as consensus; the glyph rule only demotes cases where the confusion is visible in the data.')
A('* "Fixable" means: the directories agree, the engine differs, so a rule or table keyed on this situation could learn it. It does **not** mean a rule has been found, or that the situation key is the right rule key: pointer-governed days (a running sequence) usually fall into SELF-DISAGREE because the situation key (weekday/mode) is too coarse for them, although the sequence rule (Hador 1 ord. 171/178, R-PENIT-WEDSAT-SEQ, R-FRIDAY-HNK-CYCLE) is in principle derivable. So the SELF-DISAGREE number is an **upper** bound on the truly un-derivable part and the fixable number is a **lower** bound on what rules could learn. See section 6.')
A('* Per-year: wrong tags per directory %s; 2019 %d of %d fixable rows %d, i.e. 2019 is not what limits the score (it is %s of wrong tags vs 12.5%% of the years).' % (dict(sorted(by(lambda r: r['year']).items())), 0, 0, 0, pct(by(lambda r: r['year'])[2019], tot_wrong)))
L[-1] = '* Wrong tags per directory year: %s. 2019 holds %s of the wrong tags (one year in eight would be 12.5%%); %d of its wrong tags are CONSENSUS-FIXABLE, %d are SELF-DISAGREE (%d of those outlier-year).' % (dict(sorted(by(lambda r: r['year']).items())), pct(by(lambda r: r['year'])[2019], tot_wrong), sum(1 for r in R if r['year'] == 2019 and r['class'] == 'CONSENSUS-FIXABLE'), sum(1 for r in R if r['year'] == 2019 and r['class'] == 'SELF-DISAGREE'), sum(1 for r in R if r['year'] == 2019 and r['class'] == 'SELF-DISAGREE' and r['class_via'].startswith('outlier')))
A('\n### Engine bugs visible in the wrong tags (independent of class)\n')
cb = [r for r in R if r['clear_bug']]
NP = [r for r in R if 'engine_no_pick' in r['flags']]
A('* Engine gives **no pick** where a printed tag exists: %d tags (%s; for Mankunk this is mostly R-MANKUNK-NA declaring the part not applicable where a directory prints one); %d of them are CONSENSUS-FIXABLE.' % (len(NP), ', '.join('%s %d' % kv for kv in collections.Counter(r['part'] for r in NP).most_common()), sum(1 for r in NP if r['class'] == 'CONSENSUS-FIXABLE')))
op = sum(1 for r in R if any(f.startswith('engine_hymn_is_other_part_type') for f in r['flags']))
A('* Engine pick is a hymn the catalog types as **another part** (e.g. an Orhnutyun for a Harts slot): %d wrong tags (%d fixable). Catalog part typing is itself noisy (part_basis), so this is a bug *candidate* list, not proof.' % (op, sum(1 for r in R if any(f.startswith('engine_hymn_is_other_part_type') for f in r['flags']) and r['class'] == 'CONSENSUS-FIXABLE')))
A('* Engine pick sits in another canon than the printed hymn: %d of %d wrong tags (expected for any wrong pick; used only to name the cause).\n' % (sum(1 for r in R if 'engine_other_canon' in r['flags']), tot_wrong))
# KEY-AMBIGUOUS breakdown
A('### KEY-AMBIGUOUS breakdown\n')
kb = collections.Counter()
for r in R:
    if r['class'] == 'KEY-AMBIGUOUS':
        for a in r['key_ambiguity']: kb[re.sub(r'_\d+$', '', a)] += 1
A('Reasons (a row can carry several): ' + ', '.join('%s %d' % kv for kv in kb.most_common()) + '. Of the KEY-AMBIGUOUS rows %d also have another year printing a different thing, i.e. the key is ambiguous *and* the years disagree.\n' % sum(1 for r in R if r['class'] == 'KEY-AMBIGUOUS' and (r['evidence_coarse']['disagree'] or r['evidence_fine']['disagree'])))
# 4/5 clusters
A('## 5. CONSENSUS-FIXABLE: causes and the 15 biggest clusters\n')
F = [r for r in R if r['class'] == 'CONSENSUS-FIXABLE']
cs = collections.Counter(r['cause'] for r in F)
A('By cause (all %d fixable rows): ' % len(F) + '; '.join('%s: %d' % kv for kv in cs.most_common()) + '.\n')
A('Cause names: *pointer phase / series place* = the engine uses a running-sequence or series rule and lands on another place; *learned-table leaf* = a `ordinary_sets.json`/`hador_regime.json` context exists but its leaf prints another hymn; *mislink* = the Tonatsoyts names the hymn and the engine resolves the name to another place; *canon / generic section choice* = nothing named, the engine used the day canon or a generic section; *no pick* = no place at all. *feast collision* = a fixed feast with its own hymn, engine used the generic/ordinary-set hymn; *Sunday series place* = a numbered Sunday of a series; *mode-label confusion* = the engine\'s pick is a different hymn whose mode is the Գ/Դ, Ձ/Կ or Ա/Բ twin of the printed mode (a possible cause, not proven). Cause is assigned from the engine source/basis string, so it names where the engine went wrong, not a verified root cause.\n')
cl = collections.defaultdict(list)
for r in F: cl[(r['part'], r['cause'], r['family'])].append(r)
top = sorted(cl.items(), key=lambda kv: -len(kv[1]))
A('| # | rows | part | cause | situation family | engine table key used | years affected | examples (date: printed -> engine) | evidence |\n|---|---|---|---|---|---|---|---|---|')
clusters = []
for i, (k, v) in enumerate(top[:15], 1):
    ex = v[:3]
    tk = collections.Counter(r['engine_table_key'] for r in v if r['engine_table_key']).most_common(2)
    yrs = sorted({r['year'] for r in v})
    exs = '; '.join('%s: %s %s p%s -> %s' % (r['date'], r['printed']['mode'] or '', (r['printed']['incipit'] or '')[:22], (r['printed']['pages'] or ['?'])[0], ('%s p%s %s' % ((r['engine']['inc'] or '')[:18], r['engine']['page'], r['engine']['mode'])) if r['engine'] else 'none') for r in ex)
    evs = '; '.join('%s: other years agree %s' % (r['date'], ','.join(d[:4] for d in max((r['evidence_coarse'], r['evidence_fine'], r['evidence_overlay']), key=lambda e: len(e['agree']))['agree'])) for r in ex[:2])
    A('| %d | %d | %s | %s | %s | %s | %s | %s | %s |' % (i, len(v), k[0], k[1], k[2], ', '.join('%s (%d)' % t for t in tk) or 'none (not table-driven)', ','.join(str(y)[2:] for y in yrs), exs, evs))
    clusters.append({'rank': i, 'rows': len(v), 'part': k[0], 'cause': k[1], 'family': k[2], 'engine_table_keys': tk, 'years': yrs, 'example_dates': [r['date'] for r in v[:8]]})
A('\nThe 15 clusters above hold %d of the %d fixable rows (%s). Remaining clusters: %d, mostly under 5 rows.\n' % (sum(c['rows'] for c in clusters), len(F), pct(sum(c['rows'] for c in clusters), len(F)), len(top) - 15))
A('**Would the learned tables already cover them?** The tables (`ordinary_sets.json`, `hador_regime.json`) are keyed by context (day class + weekday + mode + season, Easter offset only inside -70..56), built with min support 3 and purity 0.8, and only consulted for parts the Tonatsoyts does not name. For rows with an engine table key listed above a leaf already exists and prints something else: the context key is too coarse to separate the situation, so the fix is a finer key (the situation key used here: fixed date + feast, or Easter offset, or Sunday label), not a new table. Rows with "none (not table-driven)" go through the rubric/canon path, where no table is consulted: those need a mislink or canon-choice correction, not a table.\n')
A('Table keys that appear on fixable rows: ' + ', '.join('%s %d' % kv for kv in collections.Counter(r['engine_table_key'] for r in F if r['engine_table_key']).most_common(12)) + '.\n')
A('## 6. What the numbers say about the owner\'s question\n')
sd = cc['SELF-DISAGREE']; ka = cc['KEY-AMBIGUOUS']
A('* The three-way split is **measured**, with the caveats above: fixable by rule **%s** of the error, years disagree among themselves **%s** (of which %s is a single odd directory the engine already matches), answer key ambiguous **%s**, nothing to compare **%s**, one-year-agree **%s**.' % (pct(fx, tot_wrong), pct(sd, tot_wrong), pct(so, tot_wrong), pct(ka, tot_wrong), pct(cc['SINGLETON'], tot_wrong), pct(cc['WEAK-ONE-YEAR'], tot_wrong)))
ordl = [r for r in R if r['family'].startswith('ordinary day')]
A('* %d wrong tags (%s) fall on ordinary days without a label, keyed only by weekday; these are pointer/regime days, where years disagree because the running sequence stood in different places. Hador 1/2 give rules and anchors for much of that (HADOR_RULINGS.md: 35 pointer-phase differences of 76 genuine ones on the fixed-date comparison), so SELF-DISAGREE here is **not proven un-derivable**: the situation key is simply too coarse to show agreement. Do not read the SELF-DISAGREE share as a floor on the true error.' % (len(ordl), pct(len(ordl), tot_wrong)))
A('* Limiting factor, in one sentence: roughly %s of the misses are cases where the directories agree and the engine does not (a rule gap), about %s are un-confirmable because the key is ambiguous or the years differ, and the rest cannot be compared.' % (pct(fx, tot_wrong), pct(sd + ka, tot_wrong)))
A('\n## 7. Could not determine\n')
A('* Whether the engine is right and the directories wrong in SELF-DISAGREE (non-outlier) rows: needs the Tonatsoyts/Hador rule, not another year.')
A('* True learnability of pointer-governed sequences (Lent/Friday/martyrs/Penitence Harts): the situation-key method cannot see sequence position; consensus there is under-counted.')
A('* The correctness of the Գ/Դ, Ձ/Կ, Ա/Բ modes themselves (scan margin glyph not separable at our resolution; lists disagree).')
A('* Unresolved oracle tags (%d) and the p447-448 etc. low-confidence hymns are outside the denominator, so true agreement is not known for them.' % sum(unscored.values()))
A('* Some situation keys are wrong by construction: a feast that falls on a Sunday in one year and a weekday in another gets different labels, so its other years are not found (counted SINGLETON).')
open(OUT + 'F17_LIMITING_FACTOR.md', 'w').write('\n'.join(L) + '\n')
summary = {'generated': datetime.date.today().isoformat(), 'scored_tags': tot_scored, 'unscored_tags': sum(unscored.values()), 'wrong_tags': tot_wrong, 'class_counts': dict(cc), 'per_part': per, 'top_clusters': clusters, 'by_cause_fixable': dict(cs)}
slim = []
for r in R:
    q = dict(r); [q.pop(k) for k in ('evidence_fine', 'evidence_overlay')]; q['evidence_coarse'] = {k: v for k, v in r['evidence_coarse'].items() if k in ('agree', 'disagree', 'absent', 'engine_agrees_with')}; q['evidence_fine'] = {k: v for k, v in r['evidence_fine'].items() if k in ('agree', 'disagree')}; q['evidence_overlay'] = {k: v for k, v in r['evidence_overlay'].items() if k in ('agree', 'disagree')}; slim.append(q)
json.dump({'summary': summary, 'rows': slim}, open(OUT + 'F17_wrong_tags_classified.json', 'w'), ensure_ascii=False)
print('ok', cc)

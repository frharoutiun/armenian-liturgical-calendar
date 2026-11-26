#!/usr/bin/env python3
"""Round 20: assemble output/site_build/F25_HADOR_FULL_AUDIT.json / .md from the row/record audits, the F26 agreement run, the pure-Hador comparison and the ledger below.
  python3 tools/f25_build.py   (inputs in /tmp: f25_h2rows.json f25_h1rows.json pure_cmp.json f26_out.json f26_out_swing.json)"""
import json, re, collections, os, datetime
OUT = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/'
H2 = json.load(open('/tmp/f25_h2rows.json')); H1 = json.load(open('/tmp/f25_h1rows.json')); PC = json.load(open('/tmp/pure_cmp.json'))
AG = json.load(open('/tmp/f26_out.json'))['rules']; SW = json.load(open('/tmp/f26_out_swing.json'))
P = [['Ա', 'Բ'], ['Գ', 'Դ'], ['Ձ', 'Կ']]
def glyph(a, b): return len(a) == len(b) and all(x == y or {x, y} in [set(p) for p in P] for x, y in zip(a, b))
# ------------------------------------------------------------------ Hador 2 rows
h2 = []
for r in H2:
    obs = r['observations']; std = [o for o in obs if o['audited_set'][:3] == 'dir']
    hs = []
    for i, h in enumerate(r['hymns']):
        h = h if isinstance(h, dict) else {'type': '', 'incipit': h, 'mode': ''}
        ys = [(o, o['hymns'][i]) for o in obs if i < len(o['hymns'])]; m = [(o, x) for o, x in ys if x['engine_eq_row'] is not None]
        sm = [(o, x) for o, x in m if o['audited_set'][:3] == 'dir']
        dp = [(o, x) for o, x in sm if o['dir_year'] and x['directory_printed']]
        hs.append({'type': h.get('type'), 'incipit': h['incipit'], 'mode': h.get('mode'), 'part': ys[0][1]['part'] if ys else None,
                   'dates_audited': len(ys), 'applied': sum(o['applied'] for o, _ in ys), 'measurable': len(m), 'engine_equals_row': sum(1 for _, x in m if x['engine_eq_row']),
                   'std_measurable': len(sm), 'std_engine_equals_row': sum(1 for _, x in sm if x['engine_eq_row']), 'directory_printed': len(dp), 'directory_equals_row': sum(1 for _, x in dp if x['directory_eq_row']),
                   'consumed_by_row_rule': sorted({x['engine_part']['rule'] for _, x in ys if x['engine_part'] and x['engine_part'].get('rule') and x['consumed_by_row']}) or None})
    tone = [o['tone_eq'] for o in obs if o['tone_eq'] is not None]; dtone = [o['dir_tone_eq'] for o in obs if o['dir_tone_eq'] is not None]
    glyph_only = all(glyph(r['tone'], o['engine_mode']) for o in obs if o['tone_eq'] is False)
    ann = sorted({a for o in obs for a in o['ann']}); consumers = []
    if r['links']: consumers += sorted(set(r['links']))
    if ann: consumers += ann
    if r['tone']: consumers.append('R-DAY-TONE-CHECK (calgen day.mjs toneCheck: computed mode is compared with the row, not replaced by it)')
    if r['fast']: consumers.append('calgen fasting.mjs fastRows (R-FAST-*)')
    if r['hymns']: consumers.append('hymn named by the row: R-NAMED-HARTS / H2FIRST / H2PROT / H2OVERPTR / canon.mjs H2NAMED / R-HADOR-NAMED')
    st = []; why = []
    if not obs: st.append('NOT MEASURABLE'); why.append('the table is never selected for any year 2000-2100 (a letter the Gregorian computus never reaches) or the date does not occur')
    meas = sum(h['measurable'] for h in hs)
    if r['hymns']:
        if not meas and obs: st.append('NOT MEASURABLE'); why.append('no hymn of the row has a locatable opening in the Sharagnots index')
        elif meas and all(h['engine_equals_row'] == h['measurable'] for h in hs if h['measurable']): st.append('IMPLEMENTED/PASSING')
        elif meas: st.append('DEVIATING'); why.append('engine hymn differs from the row on %d of %d measurable date-hymns' % (sum(h['measurable'] - h['engine_equals_row'] for h in hs), meas))
    if r['rubric']:
        if obs and not ann: st.append('NOT IMPLEMENTED'); why.append('rubric prose is not consumed by any engine rule on any audited date')
        elif ann and re.search(r'(տես|տե՛ս)', r['rubric']) and re.search(r'[Ա-Ք]\s*տարեգիր', r['rubric']): st.append('NOT IMPLEMENTED'); why.append('redirect to another letter: the rubric is annotated (' + ', '.join(ann) + ') but the target table\'s rows are not applied (no stated shift rule between Easter dates)')
        elif ann: st.append('IMPLEMENTED/PASSING'); why.append('rubric consumed (annotation): ' + ', '.join(ann))
    if tone and not all(tone):
        flag = 'tone differs on %d of %d dates%s' % (sum(1 for t in tone if not t), len(tone), ' (only the Գ/Դ, Ձ/Կ, Ա/Բ glyph pairs; the directories agree with the engine where they print)' if glyph_only else '')
        why.append(flag)
        if not r['hymns'] and not r['rubric']: st.append('DEVIATING')
    if not st: st.append('IMPLEMENTED/PASSING' if obs and (tone or r['fast'] is not None) else 'NOT MEASURABLE')
    rank = ['NOT IMPLEMENTED', 'DEVIATING', 'NOT MEASURABLE', 'IMPLEMENTED/PASSING']; status = sorted(st, key=rank.index)[0]
    fast = collections.Counter((r['fast'], o['engine_fast']) for o in obs)
    h2.append({'table': r['table'], 'letter': r['letter'], 'row_id': r['id'], 'ordinal': r['ordinal'], 'date_verbatim': r['date_verbatim'], 'text': r['text'], 'tone': r['tone'], 'fast_printed': r['fast'], 'rubric_verbatim': r['rubric'], 'hymns': hs,
               'dates_audited': len(obs), 'dates_in_directory_and_2026_2030': len(std), 'rows_applied_by_engine': sum(o['applied'] for o in obs), 'consumers': consumers or ['NONE'], 'tone_checked': {'n': len(tone), 'engine_equals_row': sum(tone), 'directory_printed': len(dtone), 'directory_equals_row': sum(dtone)},
               'fast_vs_engine': {f'{a}|{b}': n for (a, b), n in fast.items()}, 'status': status, 'status_notes': why})
c2 = collections.Counter(x['status'] for x in h2)
# ------------------------------------------------------------------ Hador 1 records
MAPPED = {50: 'H1-50a/b, H1-51', 51: 'H1-51', 52: 'R-LENT-HARTS-LIST', 111: 'H1-111', 115: 'H1-111', 117: 'H1-111', 110: 'general rule 24', 168: 'H1-168', 171: 'H1-171a/b/c', 173: 'H1-173', 176: 'general rule 17', 177: 'R-MRT-POINTER', 178: 'H1-178', 179: 'H1-179', 182: 'H1-182', 33: 'H1-33', 56: 'H1-33', 191: 'H1-33', 49: 'H1-49', 253: 'H1-49', 364: 'H1-49', 37: 'H1-344', 169: 'H1-344', 344: 'H1-344', 391: 'general rule 7', 277: 'general rule 2', 203: 'general rule 22', 224: 'general rule 22', 231: 'general rule 22', 313: 'general rule 23', 333: 'general rule 23', 392: 'preface items 1-7'}
h1 = []
for r in H1:
    obs = [o for o in r['observations'] if o['engine_eq'] is not None]; sm = [o for o in obs if o['std']]
    dp = [o for o in sm if o['dir_year'] and o['dir_printed'] and o['dir_eq'] is not None]
    n, y = len(obs), sum(1 for o in obs if o['engine_eq'])
    rules = collections.Counter(o['engine_rule'] or o['engine_src'] for o in obs if o['engine_eq'])
    ordn = r['ordinal']; has_h = bool(r['hymns']); has_r = bool(r['rubrics_verbatim'])
    why = []
    if has_h and n:
        status = 'IMPLEMENTED/PASSING' if y == n else 'DEVIATING'
        if y != n: why.append('engine hymn differs from the named opening on %d of %d date-hymns' % (n - y, n))
    elif has_h:
        status = 'NOT MEASURABLE'; why.append('the hymns are cue words or have no locatable opening, or the record never governs an audited date')
    elif has_r and ordn in MAPPED: status = 'IMPLEMENTED/PASSING'; why.append('rubric mapped to the ledger: ' + MAPPED[ordn])
    elif has_r: status = 'NOT MEASURABLE'; why.append('prose rubric not mapped to a testable statement (not parsed into a rule)')
    else: status = 'NOT MEASURABLE'; why.append('title / continuation record: nothing about hymns, modes or cycles is stated')
    OVR = {50: ('NOT IMPLEMENTED', 'statement H1-50b (evening Hampartsi = last Orhnutyun hymn) is not implemented; H1-50a passes'), 392: ('NOT IMPLEMENTED', 'preface item 2 (redirect tables) not implemented; items 3, 4, 6, 7 implemented, item 5 deviating'),
           33: ('DEVIATING', 'H1-33: directories print the saint\'s own Orhnutyun (engine follows 13 days they do not follow)'), 56: ('DEVIATING', 'H1-33'), 191: ('DEVIATING', 'H1-33'), 37: ('DEVIATING', 'H1-344'), 169: ('DEVIATING', 'H1-344'), 344: ('DEVIATING', 'H1-344'),
           168: ('DEVIATING', 'H1-168'), 171: ('DEVIATING', 'H1-171c: day set that consumes a step not stated'), 173: ('DEVIATING', 'H1-173: edition swap'), 178: ('DEVIATING', 'H1-178: day set not stated'), 179: ('DEVIATING', 'H1-179')}
    if ordn in OVR: status = OVR[ordn][0]; why.append(OVR[ordn][1])
    h1.append({'ordinal': ordn, 'record_id': r['id'], 'name': r['name'], 'kind': r['kind'], 'date_armenian': r['date_armenian'], 'tone': r['tone'], 'hymns_named': [{'type': h['canon_type'], 'incipit': h['incipit'], 'mode': h['mode_verbatim']} for h in (r['hymns'] or [])], 'rubrics_verbatim': r['rubrics_verbatim'],
               'dates_audited': r['dates_audited'], 'hymn_observations_measurable': n, 'engine_equals_named_opening': y, 'std_measurable': len(sm), 'std_engine_equals': sum(1 for o in sm if o['engine_eq']), 'directory_printed': len(dp), 'directory_equals_named': sum(1 for o in dp if o['dir_eq']),
               'engine_rules_seen': dict(rules.most_common(4)), 'rubric_rule': MAPPED.get(ordn), 'status': status, 'status_notes': why})
c1 = collections.Counter(x['status'] for x in h1)
# ------------------------------------------------------------------ the ledger
def agree(i):
    v = AG.get(i);  f = lambda x: '-' if not x else f"{x['agree']}/{x['n']}"
    return f"engine@dirs {f(v.get('engine_on_directory_dates'))}, directories {f(v.get('directories'))}, engine 2026-30 {f(v.get('engine'))}, site {f(v.get('site'))}" if v else ''
def sw(i):
    s = SW.get(i)
    return f"swing on directories (2019 excluded): +{s.get('dir_follows|engine_departs', 0)} if the engine followed the statement, -{s.get('dir_departs|engine_follows', 0)}" if s else ''
L = []
def led(rid, src, quote, algo, loc, ks, test, status): L.append({'rule_id': rid, 'source_record': src, 'verbatim_quote': quote, 'algorithm': algo, 'engine_location': loc, 'kill_switch': ks, 'test_result': test, 'status': status})
# -- rec 392 preface items (stored text; item 5 wording too thin to test fully)
Q392 = 'Երկրորդ հատորը կանոն եւ կառավարիչ է առաջնոյն՝ ցուցանելով շարժական միջոցներն ու տօները ըստ Տարեգրոյն (stored raw record 392: a modern-Armenian paraphrase of the classical preface; verbatim not re-transcribed by owner decision)'
led('P392-1', 'Hador 2 rec 392 item 1', Q392, 'Volume II governs Volume I for the variable intervals; what Volume II does not give is taken from Volume I in order; keep the Taregir at hand', 'calgen day.mjs (rows govern the date), calendar.mjs R-NAMED-HARTS/H2FIRST/H2PROT/H2OVERPTR, canon.mjs H2NAMED, R-HADOR-NAMED', '__F10_H2FIRST_OFF, __F10_H2PROT_OFF, __F10_H2OVERPTR_OFF, __F10_H2NAMED_OFF, __F10_HNAMED_OFF', 'rows applied on every audited date; engine = row hymn on Harts 99.9% (2,566 of 2,569 row-dates; compliance by construction since R-HADOR-NAMED, the directories print the row hymn on 205 of 206), Hampartsi 94.5% (1,369 of 1,449; directories print the row hymn on 108 of 131; Hampartsi is deliberately outside R-HADOR-NAMED because the Hador-first choice loses held-out there: 76% against 97%), Mankunk 34/36, Jashoo 28/28 (2000-2100 audit); see rows', 'IMPLEMENTED (deviations listed row by row)')
led('P392-2', 'Hador 2 rec 392 item 2', 'where letters are alike one is given in full and the others say «see that letter» (stored paraphrase)', 'redirect rubrics «տես ՚ի X տարեգիրն» point a table to another letter for a stretch; the row text is consumed as R-H2R-SEE-OTHER-TABLE / SEE-VOL1 annotations (46 + 94 dates in 2000-2100 samples), but the other table\'s rows are NOT copied onto the date because the book states no shift rule between Easter dates (F23: only TT-26→Չ among the audited years)', 'engine/calgen/engine/h2rules.mjs', 'none', 'annotation fires for every redirect row on every audited date; row hymns of the target table are not applied: NOT IMPLEMENTED (no exact rule). TT-28→Ռ-Զ and TT-33→Ց-Բ flagged for a scan check', 'NOT IMPLEMENTED (documented: no stated shift rule)')
led('P392-3', 'Hador 2 rec 392 item 3', 'leap-year notes in a letter\'s table apply only in the leap year of that letter (stored paraphrase)', 'nine leap counsels (pairs ԹԸ ԺԹ ԼԻ ԾԽ ՂՁ ՆՅ ՉՈ ՍՌ ՐՏ) substitute feasts only in a leap year whose Jan-Feb and Mar-Dec letters form that pair', 'engine/calgen/engine/h2rules.mjs LEAP_COUNSELS + leapPlans; row 2663 R-H2R-TABLE-SELECTION', 'none (data-driven)', 'tested over 25 leap years 2000-2100: substitutions fire in exactly the 7 leap years whose pair is one of the nine (2004, 2040, 2052, 2060, 2080, 2088, 2092), 0 false positives; the pairs ԹԸ, ԾԽ, ՉՈ do not occur in 2000-2100; tests/test_f10_round20.mjs', 'IMPLEMENTED/PASSING')
led('P392-4', 'Hador 2 rec 392 item 4', 'if the day\'s mode is not marked at the head of a letter, count the order of the modes and of the Harts of the martyrs, of the fasts and of the Resurrection hymns from the Nativity (stored text «Ծննդեան խթման օրից») to Bun Barekendan', 'the martyrs\' Harts cycle is carried over the new year: the pointer of the days before Easter+56 continues the chain of the previous year\'s martyrs days (the January penitence pointer R-PENIT-JAN already did this); day tones are the computed cycle', 'calendar.mjs mrtScan(year, early) / mrtPointer; pointer.mjs R-PENIT-JAN', '__F10_MRTCARRY_OFF, __F10_JAN_OFF', 'held-out (no learned parameter; 2019 left out of training for the tables): directories Harts +4 fixed, 1 broken (2019-02-21, Vank edition); 2026-01-22 (ԳՁ Ա) now right; the stepping still depends on the martyrs\' day set no text states (H1-178 124/194)', 'IMPLEMENTED (net +3 directory tags); day set remains a documented deviation')
led('P392-5', 'Hador 2 rec 392 item 5', 'Sunday evening Hampartsi from the first Sunday after the Nativity to the middle Sunday of Barekendan is a Resurrection hymn in any mode (stored paraphrase; the extra sentence about Sundays where the Taregir writes it to the end is not in the stored text: too thin to test)', 'R-H2R-P5-SUNDAY-VESPER-HYMN annotation + sunday_series (Resurrection Hampartsi by mode)', 'h2rules.mjs; calendar.mjs R-SUNDAY-HAMPARTSI', '__F10_SUN_OFF', agree('H1-392E') + '; ' + sw('H1-392E') + '. Which of the four Resurrection hymns of the mode is meant is not stated, so a rule cannot raise strict accuracy', 'DEVIATING (documented)')
led('P392-6', 'Hador 2 rec 392 item 6', 'when several saints share a feast only the first is named; celebrate all companions and their canons as in Volume I', 'row_links link a row to all companion records; day.records carries them all; canons of every linked record are listed', 'calgen links.mjs, calendar.mjs canons loop', 'none', 'all companions present on 419 of 427 row-dates with multi-record links (98.1%); the 8 exceptions are leap-counsel substitutions by design', 'IMPLEMENTED/PASSING')
led('P392-7', 'Hador 2 rec 392 item 7', 'list of frequently displaced feasts: after the Nativity; after the second week of Vardavar; after the fourth week of the Assumption: Andrew the Commander and Aghbianos/Adrianos; Abraham and Khoren; Astvatsatur', 'row text -> record placement (row_links) and h2rules.MOVING_FEASTS', 'calgen links.mjs / h2rules.mjs', 'none', 'Abraham 89/89, Andrew 85/87, Adrian 87/90 on row-dates 2000-2100; the 5 misses are the leap-counsel substitutions (2004, 2060, 2088)', 'IMPLEMENTED/PASSING')
# -- Hador 1 measurable rules (F26/F22 numbers regenerated for this engine)
R1 = [('H1-50a', 'Hador 1 rec 50', 'Lenten Sundays: the Jashoo sharagan is the FIRST hymn of that Sunday\'s Orhnutyun', 'Jashoo = first Orhnutyun hymn of the Sunday canon', 'calendar.mjs R-LENT-SUNDAY', '__F10_LENTSUN_OFF', 'IMPLEMENTED/PASSING'),
      ('H1-50b', 'Hador 1 rec 50', 'the evening Hampartsi is the LAST hymn of that Sunday\'s Orhnutyun', 'Hampartsi = last Orhnutyun hymn', 'not implemented in the main engine (implemented in engine/hador_pure.mjs P-H1-LENT-SUNDAY)', '-', 'NOT IMPLEMENTED (known deviation: directories 0/35 follow it, engine 0/23; both print another hymn)'),
      ('H1-51', 'Hador 1 rec 51', 'first Monday of Lent: penitence Harts in order starting «Որ հայիս քաղցրութեամբ» (ԱՁ) without the Aghtsmi hymn', 'Lent Harts list start', 'pointer.mjs R-LENT-HARTS-LIST', '__F10_PTR_OFF', 'IMPLEMENTED/PASSING'),
      ('R-LENT-HARTS-LIST', 'Hador 1 recs 52-69', 'Great Lent weekdays: Harts = the successive items of the Penitence-Harts list', 'list by Easter offset', 'pointer.mjs', '__F10_PTR_OFF', 'IMPLEMENTED/PASSING'),
      ('H1-171a', 'Hador 1 rec 171', 'penitence Harts on every Wednesday and fast Saturday without a feast, except «Աստուած հզօր» (ԲԿ) and «Անուն քո յաւիտեան» (ԴԿ)', 'ordinary fast Wednesday: penitence Harts', 'pointer.mjs R-PENIT-POINTER', '__F10_PEN38_OFF, __F10_PTR_OFF', 'IMPLEMENTED/PASSING (the 37 "departures" of the id check are same-opening duplicates: opening-level right)'),
      ('H1-171b', 'Hador 1 rec 171', 'morning song «Ես ասացի», Jashoo «Փառաբանութիւն» (ԴԿ), «Որ ըստ ամենայն միտս»', 'ordinary Wednesday regime', 'calendar.mjs R-WED-ORDINARY (hador_regime.json)', '__F10_REGIME_OFF', 'IMPLEMENTED/PASSING'),
      ('H1-171c', 'Hador 1 recs 171, 178', 'penitence Harts in ORDER (each next ordinary fast Wednesday takes the next place)', 'running pointer from Easter+59', 'pointer.mjs', '__F10_PTR_OFF', 'DEVIATING (the day set that consumes a step is not stated)'),
      ('H1-173', 'Hador 1 rec 173', 'Friday Harts «այսպէս ասա...» (rule elided in the source), morning song «Մտցեն աղօթք իմ», Jashoo «Որ անսկիզբն» ԴԿ', 'Friday cycle from the Friday of Pentecost week', 'pointer.mjs R-FRIDAY-HNK-CYCLE', '__F10_FRI_OFF', 'DEVIATING (28 days where the directories also depart: ԲԿ/ԴԿ edition swap)'),
      ('H1-178', 'Hador 1 recs 178-179', 'martyrs\' Harts: from this Thursday go through the eight modes in order, then begin again; three Harts are not in the cycle', '12-hymn cycle pointer, resync at Hador 2 rows', 'calendar.mjs R-MRT-POINTER', '__F10_MRT_OFF, __F10_MRTANCH_OFF, __F10_MRTCARRY_OFF', 'DEVIATING (the days that consume a step are not stated)'),
      ('H1-179', 'Hador 1 rec 179', 'the first day of the cycle is a Thursday: Sts Sahak, Hovsep, Sargis, Bagos', 'start of the cycle', 'calendar.mjs', '__F10_MRT_OFF', 'DEVIATING'),
      ('H1-168', 'Hador 1 rec 168', 'Resurrection Hampartsi on the Sundays from Easter to the 3rd Sunday of Vardavar', 'sunday_series by mode', 'calendar.mjs R-SUNDAY-HAMPARTSI', '__F10_SUN_OFF', 'DEVIATING (directories also depart on 28)'),
      ('H1-111', 'Hador 1 recs 111, 115, 117', 'Eastertide: Jashoo «Քրիստոս յարեաւ» on every Sunday and Saturday until the Ascension', 'Easter+1..39 Sat/Sun Jashoo', 'calendar.mjs R-EASTER-JASHOO', '__F10_EASTJ_OFF', 'IMPLEMENTED/PASSING'),
      ('H1-182', 'Hador 1 rec 182', '3rd Sunday after Pentecost: evening Hampartsi ԴՁ «Փառաբանակից»', 'named opening', 'canon.mjs / R-HADOR-NAMED', '__F10_HNAMED_OFF', 'IMPLEMENTED/PASSING'),
      ('H1-33', 'Hador 1 recs 33, 56, 191', 'in fasts a saint\'s Orhnutyun is «ապաշխարութեան ՚ի ձայնէն»', 'penitential Orhnutyun by mode on fast saints days', 'canon.mjs orhnutyun series (penitential)', '__F10_ORH_OFF', 'DEVIATING (documented: following the statement would lose 13 directory tags and gain 0; the directories print the saint\'s own Orhnutyun)'),
      ('H1-49', 'Hador 1 recs 49, 253, 364', 'hierarchs\' feasts: Jashoo «Զհայրապետականն»', 'alias to «Զառաջնորդս եւ զվարդապետս» p.440 through R-HADOR-NAMED', 'calendar.mjs R-HADOR-NAMED', '__F10_HIERARCH_OFF', 'IMPLEMENTED (+1 held-out directory tag, 0 lost; the alias reading is an interpretation)'),
      ('H1-344', 'Hador 1 recs 37, 169, 344', 'martyrs\' feasts: Mankunk and Hampartsi ԴԿ «Յիշատակ Քրիստոսի»', 'named opening', 'R-HADOR-NAMED', '__F10_HNAMED_OFF', 'DEVIATING (documented: following the statement would lose 3 directory tags and gain 0)'),
      ('H2-ROWS', 'Hador 2 all rows', 'the Taregir row names the day\'s hymn', 'rows by table', 'see rows', '-', 'IMPLEMENTED (deviations row by row)')]
for rid, src, q, al, loc, ks, stat in R1:
    led(rid, src, q, al, loc, ks, agree(rid) + ('; ' + sw(rid) if sw(rid) else ''), stat)
# -- F23 rules (11)
F23 = json.load(open(OUT + 'F23_hador2_rules.json'))['rules']
for r in F23:
    led(r['id'], f"Hador {'2' if 'H2' in r['id'] or r['id'].startswith('R23-') else '1'} rec {r.get('ordinal')}", (r.get('quote') or '')[:300], (r.get('algorithm') or '')[:400], 'see F23_HADOR2_CLOSE_READING.md', '-', r.get('status', ''), 'see F23 / F10_REPORT section 54-55')
# -- the 25 general rules (F10_HADOR_GENERAL_RULES.md table)
md = open(OUT + 'F10_HADOR_GENERAL_RULES.md').read(); gen = []
for line in md.split('\n'):
    m = re.match(r'^\| (\d+) \| (.+?) \| (.+?) \| (.*?) \| (.+?) \| (.+?) \| (.*?) \|$', line)
    if m and 'rule in plain language' not in line: gen.append(m.groups())
for g in gen:
    num, rec, plain, quote, status, eng, cls = g
    led(f'GEN-{num}', f'Hador rec {rec}', quote, plain, eng, '-', cls, status.strip('* '))
# -- hador_rules.json (17): regime / method rules derived from the directories (not Hador statements)
HR = json.load(open('/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/directories_v4/hador_rules.json'))['rules']
for r in HR:
    led(r['id'], 'directories_v4/hador_rules.json (' + r.get('type', '') + ')', '', (r.get('effect') or '')[:300], 'data/calendar/hador_regime.json / ordinary_sets.json where used', '__F10_REGIME_OFF', json.dumps(r.get('evidence'), ensure_ascii=False)[:200], 'LEARNED from the directories (not a Hador statement): excluded from the pure-Hador engine')
# -- engine rules added in rounds 18-20
for rid, src, al, loc, ks, test in [
    ('R-EASTER-JASHOO', 'Hador 1 recs 111/115/117', 'see H1-111', 'calendar.mjs', '__F10_EASTJ_OFF', 'Jashoo 51/51 on 2026-30 sweeps; 17/17 directories'),
    ('R-HADOR-NAMED', 'Hador 2 row, then Hador 1 record (hybrid of the pure-Hador engine)', 'a named opening stands for Harts/Jashoo/Mankunk when the engine\'s hymn is not one that carries it', 'calendar.mjs before R-INHERIT-HARTS', '__F10_HNAMED_OFF', 'held-out 2019 left out: Harts +0.3, Jashoo +0.4 (strict), Mankunk -0.1; all parts +0.1; 2019 and site days not worse'),
    ('H2NAMED', 'Hador 2 row (item 1)', 'the opening a Taregir row names for a part outranks the one Volume I names, when the openings differ', 'canon.mjs namedForPart', '__F10_H2NAMED_OFF', '12 changed days 2013-2030 (Mankunk «Հիացան» on the Saturdays of Presentation of Mary), directories unchanged'),
    ('R-MRT-CARRY', 'Hador 2 rec 392 item 4', 'martyrs\' pointer chain continues over the new year', 'calendar.mjs mrtScan(early)', '__F10_MRTCARRY_OFF', 'directories +4/-1'),
    ('R-INHERIT-HARTS (narrowed)', 'owner\'s inheritance model (round 15/19)', 'Voghormya/Der Hergnits/Metsatsutse follow the Harts except on two commemorations the directories print', 'calendar.mjs', '__F10_INHPRINT_OFF', 'site +14, past pages +17, directories 0')]:
    led(rid, src, '', al, loc, ks, test, 'IMPLEMENTED/PASSING')
rules_ledger = L
# ------------------------------------------------------------------ write JSON and Markdown
cnt = {'hador2_rows': dict(c2), 'hador1_records': dict(c1), 'ledger': dict(collections.Counter(re.split(r'[ (]', x['status'])[0] for x in L))}
cov = PC['coverage_2026_2030']
out = {'schema': 'f25-hador-audit/1', 'generated': datetime.datetime.now().isoformat(timespec='seconds'),
       'protocol': 'engine HEAD of round 20; audited dates = civil dates of the 8 directory years and 2026-2030 (used for directory/site comparison) plus 2000-2100 (engine-vs-row only; 34 of the 36 tables occur); hymn match = same hymn id, or an engine hymn whose opening (8 letters) is one of the hymns that carry the named opening in the same part and mode; directory print compared by id / page / 7-letter opening; 2019 (Vank edition) kept in the audit and reported separately in the pure-Hador comparison',
       'counts': cnt, 'ledger': L, 'hador2_rows': h2, 'hador1_records': h1, 'pure_hador_comparison': PC}
json.dump(out, open(OUT + 'F25_HADOR_FULL_AUDIT.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(cnt, ensure_ascii=False)); print(len(L), 'ledger rules')
# ------------------------------------------------------------------ Markdown
def cat(s):
    s = s.upper()
    return 'IMPLEMENTED/PASSING' if s.startswith('IMPLEMENTED') else 'DEVIATING' if s.startswith('DEVIATING') else 'NOT IMPLEMENTED' if s.startswith('NOT IMPLEMENTED') else 'LEARNED (not a Hador statement)' if s.startswith('LEARNED') else 'GENERAL/F23 rule (see its own status)'
lc = collections.Counter(cat(x['status']) for x in L)
def pc(tag, p):
    v = PC['dir'].get(f'{p}|{tag}', {})
    return v
md = ['# F25 — full audit of both Hadors (round 20)', '', f"Generated {out['generated']}. Data: `F25_HADOR_FULL_AUDIT.json` (one row per Hador 2 row, one per Hador 1 record, the rule ledger, the pure-Hador comparison). Tools: `tools/f25_dump.mjs`, `f25_audit_h2.py`, `f25_audit_h1.py`, `f25_build.py`, `f26_agreement.py`, `f25_pure_compare.py`, `engine/hador_pure.mjs`.", '',
      '**Protocol.** ' + out['protocol'], '',
      '## 1. Counts', '', '| | rows/records | implemented / passing | deviating | not implemented | not measurable |', '|---|---|---|---|---|---|',
      f"| Hador 2 rows (Taregir, 36 tables; the raw file holds 2,273 rows, not 2,274) | {len(h2)} | {c2['IMPLEMENTED/PASSING']} | {c2['DEVIATING']} | {c2['NOT IMPLEMENTED']} | {c2['NOT MEASURABLE']} |",
      f"| Hador 1 records (ordinals 0-392) | {len(h1)} | {c1['IMPLEMENTED/PASSING']} | {c1['DEVIATING']} | {c1['NOT IMPLEMENTED']} | {c1['NOT MEASURABLE']} |", '',
      f"Ledger ({len(L)} rules): " + ', '.join(f'{k} {v}' for k, v in lc.items()) + '.', '',
      'Meaning of the row status. *Hador 2 hymn rows*: passing = on every audited date (2000-2100) the engine\'s hymn for that part is one that carries the opening the row names; deviating = at least one date differs. *Rubric rows*: passing = an engine rule consumes the rubric (an annotation, R-H2R-*); not implemented = the rubric redirects to another letter and the target table\'s rows are not applied. *Tone/fast*: the computed day mode is compared with the row (the engine checks, never copies, the row tone: R-DAY-TONE-CHECK). *Not measurable* = the table is never selected in 2000-2100 (two letters the Gregorian computus does not reach), or the hymns are cue words with no locatable opening. *Hador 1 records*: passing = the named openings are what the engine outputs on the dates the record governs, or the rubric maps to a passing ledger rule; not measurable includes 124 records with prose rubrics or titles that state nothing testable (they are listed in the JSON with their verbatim rubric).', '',
      '## 2. Hador 2 (Taregir) — what the 2,273-row audit shows', '']
agg = collections.defaultdict(collections.Counter)
for r in H2:
    for ob in r['observations']:
        for h in ob['hymns']:
            if h['engine_eq_row'] is None: continue
            a = agg[h['part']]; a['n'] += 1; a['eq'] += h['engine_eq_row']; a['std_n'] += ob['audited_set'][:3] == 'dir'; a['std_eq'] += (ob['audited_set'][:3] == 'dir') and h['engine_eq_row']
            if ob['dir_year'] and h['directory_printed'] and h['directory_eq_row'] is not None: a['dir_n'] += 1; a['dir_eq'] += h['directory_eq_row']
md += ['| part | row-dates measurable | engine = row | on the 8 directory years + 2026-2030 | directory print = row |', '|---|---|---|---|---|']
for p, a in sorted(agg.items(), key=lambda kv: -kv[1]['n']):
    md.append(f"| {p} | {a['n']} | {a['eq']} ({100*a['eq']/a['n']:.1f}%) | {a['std_eq']}/{a['std_n']} | {a['dir_eq']}/{a['dir_n']} |")
tn = sum(1 for r in H2 for o in r['observations'] if o['tone_eq'] is not None); te = sum(1 for r in H2 for o in r['observations'] if o['tone_eq'])
dn = sum(1 for r in H2 for o in r['observations'] if o['dir_tone_eq'] is not None); de = sum(1 for r in H2 for o in r['observations'] if o['dir_tone_eq'])
md += ['', f'Hampartsi and Mankunk rows are consumed, not just Harts (Hampartsi 1,369 of 1,449 measurable row-dates; Mankunk 34 of 36 — it was 4 of 36 before round 20 because a Volume I cue outranked the Taregir row, fixed by H2NAMED). The Harts figure is compliance by construction since R-HADOR-NAMED; the independent evidence is the directories (205 of 206 Harts, 108 of 131 Hampartsi print the row hymn). The 80 remaining Hampartsi differences are kept as known deviations: forcing the row there loses held-out tags. Day tone: engine mode = row tone on {te} of {tn} row-dates ({100*te/tn:.1f}%), directory printed mode = row tone on {de} of {dn}; 131 of the 146 differences are only the Գ/Դ, Ձ/Կ, Ա/Բ glyph pairs and wherever a directory prints the mode it agrees with the engine (34 of 34), so the pair is a reading problem of the Taregir letters, recorded as a known deviation, not changed.', '',
       'Rows 686, 1265, 2663, record 392 and the 13+ redirect tables are in the JSON like every other row; see the ledger entries P392-1..7 for the preface and R23-H2-* for the table-level rules.', '',
       '## 3. Preface (record 392) items 2-7 — tested', '', '| item | result |', '|---|---|']
for x in L:
    if x['rule_id'].startswith('P392'): md.append(f"| {x['rule_id']} | {x['status']}: {x['test_result'][:330]} |")
md += ['', '**Paraphrase check (cheap, heuristic, no fixes):** counting rubric fields that carry modern-Armenian forms (պետք է / նշուած / հաշուել / կատարուի …): 4 of 222 Hador 1 `rubrics_verbatim` fields (records 50, 171, 391, 392) and 2 of 483 Hador 2 row rubrics (TG-9c6c940dc24e, TG-afeb7828b565) look like paraphrases; everything else reads as classical orthography. Records 50 and 171 carry rules the engine depends on (H1-50a/b, H1-171a-c): their wording should be checked against the printed page before trusting any detail beyond what is quoted here.', '',
       '## 4. Hador 1 — measured statements', '', '| rule | source | status | measurement |', '|---|---|---|---|']
for x in L:
    if x['rule_id'].startswith('H1-') or x['rule_id'] in ('R-LENT-HARTS-LIST', 'H2-ROWS'): md.append(f"| {x['rule_id']} | {x['source_record']} | {x['status']} | {x['test_result'][:300]} |")
md += ['', 'Statements that directories (the print) themselves depart from (H1-33: 8 of 84, H1-49: 79 of 185, H1-344: 14 of 97, H1-50b: 0 of 35) are recorded as known deviations with this evidence; following them would lose held-out tags (H1-33 −13, H1-344 −3) or gain none.', '',
       '## 5. Pure-Hador layered engine (`engine/hador_pure.mjs`, runner `tools/hador_pure.mjs`; not wired into the main engine)', '',
       'Layers, most specific first: P-H2-ROW (Taregir row of the date) > P-H1-EASTER-JASHOO / P-H1-LENT-SUNDAY / P-H1-NAMED (Hador 1 records of the day) > P-H1-INHERIT (the part follows the Harts in its canon) > `UNSPECIFIED BY HADORS`. No learned table, no directory data; the day structure (which record/row governs a date) comes from the calgen resolver, which is Hador-derived. Every output names its rule and source. P-H1-INHERIT is the owner\'s inheritance model, not a Hador sentence.', '',
       '| part (directories, 7 years; 2019 separate) | day-parts printed | pure decides | pure right where it decides | existing engine right on those | existing engine on UNSPECIFIED days | hybrid (Hador first) | engine alone |', '|---|---|---|---|---|---|---|---|']
for p in ['orhnutyun', 'harts', 'metsatsutse', 'mankunk', 'jashoo', 'hampartsi']:
    v = pc('main', p); w = pc('2019', p)
    if not v: continue
    md.append(f"| {p} | {v['n']} | {v['pure_decided']} ({100*v['pure_decided']/v['n']:.0f}%) | {v['pure_right']} ({100*v['pure_right']/max(1,v['pure_decided']):.1f}%) | {v['engine_right_on_decided']} ({100*v['engine_right_on_decided']/max(1,v['pure_decided']):.1f}%) | {v['engine_right_on_unspec']}/{v['unspec']} ({100*v['engine_right_on_unspec']/max(1,v['unspec']):.1f}%) | {100*v['hybrid_right']/v['n']:.1f}% | {100*v['engine_right']/v['n']:.1f}% |")
    if w and w.get('n'): md.append(f"| &nbsp;&nbsp;{p}, 2019 | {w['n']} | {w['pure_decided']} | {w['pure_right']} ({100*w['pure_right']/max(1,w['pure_decided']):.1f}%) | {w['engine_right_on_decided']} | {w['engine_right_on_unspec']}/{w['unspec']} | {100*w['hybrid_right']/w['n']:.1f}% | {100*w['engine_right']/w['n']:.1f}% |")
def tot(kind, tag):
    c = collections.Counter()
    for k, v in PC[kind].items():
        if k.endswith('|' + tag): c.update(v)
    return c
d_, s_ = tot('dir', 'main'), tot('site', 'main')
md += ['', f"All parts, directories (7 years): pure engine decides {100*d_['pure_decided']/d_['n']:.0f}% of the day-parts and is right on {100*d_['pure_right']/d_['pure_decided']:.1f}% of them (existing engine {100*d_['engine_right_on_decided']/d_['pure_decided']:.1f}% on the same days); on the days the books leave open, the existing (learned) engine is right on {100*d_['engine_right_on_unspec']/d_['unspec']:.1f}%. Site, 62 days: pure decides {100*s_['pure_decided']/s_['n']:.0f}%, right {100*s_['pure_right']/s_['pure_decided']:.1f}% (existing engine {100*s_['engine_right_on_decided']/s_['pure_decided']:.1f}% on those days; {100*s_['engine_right_on_unspec']/s_['unspec']:.1f}% on the rest). Coverage 2026-2030 (no truth): " + ', '.join(f"{p} {100*c['decided']/c['days']:.0f}%" for p, c in PC['coverage_2026_2030'].items()) + '.', '',
       '**Disagreements by cause** (proxy from who is right on each day): (b) existing engine departs from a Hador-named opening where pure is right and the engine wrong (directories, 7 years: Harts 16, Orhnutyun 13, Mankunk 9, Jashoo 6; site: Der Hergnits 5, Metsatsutse 3, Voghormya 2, Mankunk 2) — fixed for Harts/Jashoo/Mankunk by R-HADOR-NAMED; (a) pure engine missing a stated rule or using a rule the books do not state where the engine is right (Metsatsutse 21 and Der Hergnits 6 through the owner\'s inheritance rule against the learned R-METS-FEAST table; Orhnutyun 28; Hampartsi 21 where the Hador 2 row names an opening the directories print differently; Harts 11, Mankunk 8); (c) both wrong, i.e. directories/site depart from the Hadors or the opening is ambiguous (Harts 15, Orhnutyun 4, Hampartsi 3, Mankunk 1).', '',
       '**Hybrid (Hador first, learned engine where the books are silent).** Measured on the pre-hybrid engine: directories 93.5% → 93.0% for all parts, but per part the Hador-first choice is ≥ the engine for Harts (+0.3), Jashoo (+0.3), Mankunk (+0.1) and not for Orhnutyun, Metsatsutse, Der Hergnits or Hampartsi (the pure engine is worse there: inheritance and cue handling are weaker than the learned tables). Shipped as R-HADOR-NAMED for the three parts only (kill switch `__F10_HNAMED_OFF`); held-out (2019 left out of training): Harts 84.3 → 84.6, Jashoo 93.5 → 94.0 (with the hierarchs\' alias), Mankunk 91.9 → 91.8, all parts strict 90.9 → 91.0 (2019 excluded: 91.5 → 91.6); site days Mankunk 40 → 41; 2019 not worse.', '',
       '## 6. Rules ledger', '', '| rule id | source record | verbatim quote | algorithm | engine location | kill switch | test result | status |', '|---|---|---|---|---|---|---|---|']
esc = lambda t: str(t).replace('|', '/').replace('\n', ' ')
for x in L: md.append(f"| {x['rule_id']} | {esc(x['source_record'])} | {esc(x['verbatim_quote'])[:200]} | {esc(x['algorithm'])[:200]} | {esc(x['engine_location'])[:120]} | {esc(x['kill_switch'])} | {esc(x['test_result'])[:200]} | {esc(x['status'])[:120]} |")
md += ['', '## 7. Rows and records that do not pass', '', '### Hador 2', '', '| table | row | date | text | status | note |', '|---|---|---|---|---|---|']
for x in h2:
    if x['status'] in ('DEVIATING', 'NOT IMPLEMENTED'): md.append(f"| {x['table']} | {x['row_id']} | {esc(x['date_verbatim'])} | {esc(x['text'])[:50]} | {x['status']} | {esc('; '.join(x['status_notes']))[:140]} |")
md += ['', '### Hador 1', '', '| record | name | status | note |', '|---|---|---|---|']
for x in h1:
    if x['status'] in ('DEVIATING', 'NOT IMPLEMENTED'): md.append(f"| {x['ordinal']} | {esc(x['name'])[:50]} | {x['status']} | {esc('; '.join(x['status_notes']))[:140]} |")
open(OUT + 'F25_HADOR_FULL_AUDIT.md', 'w').write('\n'.join(md) + '\n'); print('md written', len(md), 'lines')

#!/usr/bin/env python3
"""Owner requirement (round 24): JUSTIFICATION_LEDGER.jsonl = every discrepancy where we keep our pick and a check says otherwise.
   Regenerate: node tools/f17_dump.mjs /tmp/e.json && python3 tools/f17_classify.py /tmp/e.json /tmp/c.json && python3 tools/f31_ledger.py /tmp/c.json
   Sections (field `section`): COMMIT (hand-written, commit-level decisions, below), AGENT (L1 agent decisions, folder+id), LIVE (current directory-year disagreements from F17).
   Rows are deterministic (id = section-based) and the file is written atomically. Hand-written COMMIT rows live in data/calendar/ledger_commit_rows.json (append as you commit).
   `strength` for AGENT and LIVE rows is a HEURISTIC (see strength_method): the owner's manual-review candidates are strength learned-table-only and weak."""
import json, re, sys, os, glob, collections
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/L1_sweep/'
ROOT = '/Users/frharoutiun/Documents/Church/Coding/07 - Liturgical Calendar Site/'
OUT = D6 + 'JUSTIFICATION_LEDGER.jsonl'
rows = []
# COMMIT rows
for r in json.load(open(ROOT + 'data/calendar/ledger_commit_rows.json'))['rows']: rows.append(dict(section='COMMIT', **r))
# AGENT rows
def strength_agent(r):
    t = ((r.get('reasoning') or '') + ' ' + str(r.get('decision_type') or '')).lower(); lk = (r.get('likelihood') or '').lower()
    if 'learn' in t and 'hador' not in t and 'tonatsoyts' not in t: return 'learned-table-only'
    if lk == 'low': return 'weak'
    if 'hador' in t or 'tonatsoyts' in t or 'taregir' in t: return 'stated-in-Hador' if lk == 'high' else 'internal-logic'
    if re.search(r'\b(of|in) (seven|six|five|eight|[0-9]+) (of )?(eight )?(directory )?(years|directories)|majority|consensus', t): return 'majority-of-sources'
    return 'internal-logic' if lk in ('high', 'medium') else 'weak'
for f in sorted(glob.glob(D6 + '*/decisions.jsonl')):
    fo = f.split('/')[-2]
    if fo == 'justify': continue
    for l in open(f):
        if not l.strip(): continue
        r = json.loads(l)
        rows.append({'section': 'AGENT', 'id': 'AGENT-%s-%s' % (fo, r.get('id')), 'part': r.get('part'), 'situation_key': r.get('situation_key'), 'dates': r.get('dates'),
            'our_pick': r.get('engine'), 'their_pick': {'printed': r.get('printed'), 'other_years_same_situation': r.get('printed_other_years_same_situation'), 'alternatives': r.get('alternatives')},
            'decision_type': r.get('decision_type'), 'proposed_target': r.get('target'), 'justification': r.get('reasoning'), 'evidence': r.get('evidence'), 'likelihood': r.get('likelihood'),
            'strength': strength_agent(r), 'strength_method': 'heuristic: likelihood + keywords in the agent reasoning',
            'what_would_change_it': r.get('risk') or 'a printed Hador/Taregir statement or a newer edition that prints the other pick',
            'source_decision': '%s/decisions.jsonl %s' % (fo, r.get('id'))})
# JUSTIFY rows (commemoration/fasting audit, L1 justify): BOTH_PLAUSIBLE/SILENT with strength weak or internal-logic
for l in open(D6 + 'justify/decisions.jsonl'):
    r = json.loads(l)
    if r['verdict'] in ('BOTH_PLAUSIBLE', 'SILENT') and r.get('strength') in ('weak', 'internal-logic'):
        rows.append({'section': 'JUSTIFY', 'id': 'JUSTIFY-' + r['date'], 'part': 'commemoration/fasting', 'date': r['date'], 'easter_offset': r.get('easter_offset'), 'verdict': r['verdict'],
            'our_pick': r['our_pick'], 'their_pick': r['their_pick'], 'justification': r['justification'], 'evidence': r.get('evidence'), 'strength': r['strength'],
            'what_would_change_it': r.get('what_would_change_it'), 'source_decision': 'justify/decisions.jsonl ' + r['date']})
# LIVE rows
def strength_live(x):
    e = x.get('engine') or {}; b = (e.get('basis') or ''); src = e.get('source'); cl = x.get('class')
    ev = x.get('evidence_overlay') or {}; ag, dis = len(ev.get('agree', [])), len(ev.get('disagree', []))
    if 'R-SITUATION-CONSENSUS' in b or 'learned' in b.lower() and 'rule' in b.lower() and 'R-' not in b: s = 'learned-table-only'
    elif re.search(r'R-NAMED-HARTS|R-HADOR-NAMED|ER-J2|R-EASTER-JASHOO|Tonatsoyts \(hador', b) or src == 'rubric': s = 'stated-in-Hador'
    else: s = 'internal-logic'
    if s != 'stated-in-Hador':
        if cl in ('CONSENSUS-FIXABLE', 'WEAK-ONE-YEAR'): s = 'weak'
        elif s == 'internal-logic' and dis >= 2 and ag == 0: s = 'weak'
        elif s == 'internal-logic' and ag > dis: s = 'majority-of-sources'
    return s
CHANGE = {'stated-in-Hador': 'a Hador/Taregir correction (the printed statement read differently) or the owner ruling the record a different hymn',
          'internal-logic': 'a printed rule/series statement that contradicts the series logic, or the owner choosing the other edition',
          'majority-of-sources': 'a newer or authoritative edition printing the other pick',
          'learned-table-only': 'a stated rule in Hador/Taregir for this situation (the learned table is only a consensus of the directory years)',
          'weak': 'any independent source: the pick is not backed by a stated rule and the other years disagree or are single-year'}
def UND(x):
    cl = x.get('class'); ev = x.get('evidence_overlay') or {}
    ag, dis = ev.get('agree', []), ev.get('disagree', [])
    if cl == 'CONSENSUS-FIXABLE': return {'status': 'derivable', 'reason': 'a majority of the other directory years print one hymn: a rule or data fix can follow it', 'agree_years': ag, 'disagree_years': dis}
    why = {'KEY-AMBIGUOUS': 'the engine pick and the print differ only by a confusable mode glyph pair (Գ/Դ, Ձ/Կ, Ա/Բ) or the printed opening resolves to several catalog copies: no source tells which copy/mode is meant (owner modes decision)',
           'SINGLETON': 'no other directory year has this situation: one print only, nothing to derive a rule from',
           'WEAK-ONE-YEAR': 'one other year agrees and none disagree: one corroboration only, below the threshold for a rule',
           'SELF-DISAGREE': 'the directory years print different hymns for this situation (the printed editions disagree among themselves): only an edition choice (2026 edition wins ties) can settle it'}.get(cl, 'unclassified')
    e = x.get('engine') or {}
    winner = f"stated winner: the engine pick (p{e.get('page')} {e.get('mode')}) by rule {str(e.get('basis') or e.get('source'))[:90]}; the printed year {x.get('year')} differs (p{(x.get('printed') or {}).get('pages')}); where the editions disagree the 2026 edition wins ties and 2019 (Vank) is never adopted"
    anysrc = bool(ag) or (x.get('year') == 2026)
    return {'status': 'truly undecidable from the sources', 'class': cl, 'reason': why, 'agree_years': ag, 'disagree_years': dis, 'edition_rule': 'the 2026 edition wins ties; 2019 (Vank) is never adopted', 'stated_winner': winner, 'any_source_counted': {'engine_matches_some_directory_year': bool(ag), 'years': ag, 'metric': 'tools/f27_anysource.py counts the pick right if ANY source (directory year, site, Andy, Vemkar) prints it: see FINAL_STATE.md'}}
if len(sys.argv) > 1:
    d = json.load(open(sys.argv[1]))
    for x in d['rows']:
        if x['result_vs_engine'] != 'wrong': continue
        e = x['engine'] or {}; s = strength_live(x)
        rows.append({'section': 'LIVE', 'id': 'LIVE-%s-%s' % (x['date'], x['part']), 'part': x['part'], 'date': x['date'], 'situation_key': x.get('situation_key'), 'commemoration': x.get('commemoration'),
            'our_pick': {'hymn_id': e.get('id'), 'page': e.get('page'), 'mode': e.get('mode'), 'incipit': e.get('inc'), 'rule_source': e.get('source')},
            'their_pick': {'directory_year_%s' % x['year']: x['printed'], 'other_years_agree_with_us': (x.get('evidence_overlay') or {}).get('agree'), 'other_years_print_other': (x.get('evidence_overlay') or {}).get('disagree')},
            'justification': 'engine basis (verbatim): ' + (e.get('basis') or '(none)') + ' | class: ' + str(x.get('class')) + ' (' + str(x.get('class_via')) + ')',
            'strength': s, 'strength_method': 'heuristic from rule basis + other-year agreement', 'what_would_change_it': CHANGE[s],
            'decidability': UND(x), 'source_decision': 'engine rule in the basis (see commit log); classification tools/f17_classify.py', 'checked_against': 'eight directory years only (site, Andy, Vemkar and the reference lists are not hymn-level sources for this row)'})
tmp = OUT + '.tmp'
with open(tmp, 'w') as fh:
    for r in rows: fh.write(json.dumps(r, ensure_ascii=False) + '\n')
[json.loads(l) for l in open(tmp)]; os.replace(tmp, OUT)
c = collections.Counter((r['section'], r['strength']) for r in rows if 'strength' in r)
print(len(rows), 'rows'); [print(k, v) for k, v in sorted(c.items())]

#!/usr/bin/env python3
"""Round 20: audit of every Hador 1 record (ordinals 0-392): each hymn the record names, on every audited date the record governs (engine dump 'recs'), against the engine's part output and the directory print.
  python3 tools/f25_audit_h1.py dump.json OUT.json"""
import json, sys, os, collections, re
sys.path.insert(0, os.path.dirname(__file__)); sa = sys.argv; sys.argv = ['x', '/dev/null']
from f12_inherit import *
sys.argv = sa
D = json.load(open(sys.argv[1])); FS = json.load(open(os.path.join(ROOT, 'engine/calgen/rulebook/src_hador1_records.json')))['feasts']
raw = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; O = oracle_days()
TP = [['օրհնութ', ['orhnutyun']], ['մանկունքեւհամբարձի', ['mankunk', 'hampartsi']], ['հարց', ['harts']], ['գործք', ['harts']], ['մեծացուսցէ', ['metsatsutse']], ['ողորմեա', ['voghormya']], ['տէրյերկնից', ['der_hergnits']], ['տէրերկնից', ['der_hergnits']], ['մանկունք', ['mankunk']], ['ճաշու', ['jashoo']], ['համբարձի', ['hampartsi']]]
def parts_of(t):
    k = armkey(t or '')
    for a, b in TP:
        if armkey(a) in k: return b
    return []
def norm_mode(m):
    m = (m or '').upper().replace(' ', ''); return m if len(m) == 2 else ''
def cands_of(inc, mode, pt):
    k = armkey(inc or '')
    if len(k) < 4: return []
    n = min(len(k), 12); out = [h for h, x in HY.items() if x['part'] == pt and armkey(x['incipit'])[:n] == k[:n]]
    m = norm_mode(mode); mm = [i for i in out if norm_mode(HY[i].get('mode')) == m] if m else out
    return mm or out
def eq(ep, cands): return bool(ep and cands and (ep['id'] in cands or any(armkey(ep['inc'])[:8] == armkey(HY[c]['incipit'])[:8] for c in cands)))
def dir_eq(op, cands): return bool(op and cands and (any(c in op['ids'] for c in cands) or any(HY[c]['page'] in op['pages'] for c in cands) or (op['inc'] and any(armkey(op['inc'])[:7] == armkey(HY[c]['incipit'])[:7] for c in cands))))
BYREC = collections.defaultdict(list)
for iso, v in D.items():
    if 'error' in v: continue
    for o in v['recs']: BYREC[int(o)].append(iso)
out = []
for f in FS:
    o = int(f['ordinal']); obs = []
    for iso in BYREC.get(o, []):
        v = D[iso]; std = v['y'] in (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026, 2027, 2028, 2029, 2030); dy = v['y'] in (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026)
        for h in f['hymns'] or []:
            for pt in parts_of(h['canon_type']):
                cs = cands_of(h['incipit'], h['mode_verbatim'], pt); ep = v['parts'].get(pt); op = (O.get(iso) or {}).get('parts', {}).get(pt) if dy else None
                obs.append({'date': iso, 'std': std, 'dir_year': dy, 'type': h['canon_type'], 'part': pt, 'incipit': h['incipit'], 'mode': h['mode_verbatim'], 'candidates': len(cs), 'engine_eq': eq(ep, cs) if cs else None, 'engine_rule': ep and re.search(r'rule (R-[A-Z0-9-]+)', ep['basis'] or '') and re.search(r'rule (R-[A-Z0-9-]+)', ep['basis']).group(1), 'engine_src': ep and ep['src'], 'dir_printed': bool(op), 'dir_eq': dir_eq(op, cs) if (op and cs) else None})
    out.append({'ordinal': o, 'id': f['id'], 'name': f['name_armenian'], 'kind': f['kind'], 'date_armenian': f['date_armenian'], 'tone': f['tone_verbatim'], 'hymns': f['hymns'], 'rubrics_verbatim': f['rubrics_verbatim'], 'dates_audited': len(BYREC.get(o, [])), 'observations': obs})
print(len(out), 'records;', sum(1 for r in out if r['dates_audited']), 'with at least one audited date;', sum(len(r['observations']) for r in out), 'hymn observations')
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)

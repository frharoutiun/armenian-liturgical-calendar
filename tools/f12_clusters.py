#!/usr/bin/env python3
"""Round 10: cluster the inheritance model's failures by cause.  python3 tools/f12_clusters.py DIR"""
import json, sys, collections
sys.path.insert(0, __import__('os').path.dirname(__file__))
from f12_inherit import *
out = sys.argv[1]
rows = json.load(open(f'{out}/inherit_rows.json')); O = oracle_days(); S = st_days()
GL = {('Գ', 'Դ'), ('Դ', 'Գ'), ('Ձ', 'Կ'), ('Կ', 'Ձ'), ('Ա', 'Բ'), ('Բ', 'Ա')}
def glyph_only(a, b):
    if not a or not b or len(a) != 2 or len(b) != 2: return False
    d = [(x, y) for x, y in zip(a, b) if x != y]; return len(d) == 1 and d[0] in GL
clu = collections.defaultdict(list)
for d, lab, sc, p, via, pid, why, j in rows:
    if sc not in ('printed', 'S1', 'S2', 'S3'): continue
    if j in ('strict', 'loose'): clu['ok'].append((d, lab, sc, p)); continue
    T = (O if lab == 'oracle' else S)[d]['parts'][p]
    if why != 'ok':
        c = {'canon_has_no_hymn_of_that_type': 'A. anchor canon has no hymn of that part type', 'anchor_not_in_a_canon': 'B. anchor hymn sits in no canon (generic/other section)', 'none_after_anchor': 'C. canon has the type but none after the anchor'}[why]
        clu[c].append((d, lab, sc, p)); continue
    tcanons = {CANON_OF[i] for i in T['ids'] if i in CANON_OF}
    acanon = CANON_OF[pid]
    if acanon in tcanons: c = 'D. same canon, a different hymn of that type (several of the type; cycle position)'
    elif not tcanons: c = 'E. the printed hymn is in no canon (cannot compare)'
    else:
        pm = HY[pid].get('mode'); tm = T.get('mode')
        c = 'F. mode differs only by a confusable glyph (Գ/Դ, Ձ/Կ, Ա/Բ): sources disagree' if glyph_only(pm, tm) else ('G. other canon, mode agrees: another feast/canon competes' if pm == tm else 'H. other canon, other mode: the directory chose another canon')
    clu[c].append((d, lab, sc, p))
tot = sum(len(v) for v in clu.values())
print(f'scored {tot} (day, part, scenario) rows')
for k in sorted(clu): print(f'{len(clu[k]):6}  {k}')
json.dump({k: v for k, v in clu.items() if k != 'ok'}, open(f'{out}/failure_clusters.json', 'w'), ensure_ascii=False)
# per scenario / part
print('\nfailure clusters for omitted parts on the sacredtradition.am days (S1,S2,S3):')
for k in sorted(clu):
    n = [x for x in clu[k] if x[2] in ('S1', 'S2', 'S3')]
    if n: print(f'{len(n):4}  {k}', [(x[0], x[3]) for x in n][:6] if k != 'ok' else '')

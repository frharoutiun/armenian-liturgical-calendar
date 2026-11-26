#!/usr/bin/env python3
"""Round 10: simulator vs shipped engine, part by part and day by day.  python3 tools/f12_compare_engine.py DIR engine_json [tag]"""
import json, sys, collections
sys.path.insert(0, __import__('os').path.dirname(__file__))
from f12_inherit import *
out, ej = sys.argv[1], sys.argv[2]; tag = sys.argv[3] if len(sys.argv) > 3 else 'before'
rows = json.load(open(f'{out}/inherit_rows.json')); E = json.load(open(ej)); O = oracle_days(); S = st_days()
def ejudge(e, T):
    if not e: return 'none'
    if e['id'] in T['ids'] or e['page'] in T['pages']: return 'strict'
    if T['inc'] and len(okey(T['inc'])) >= 5 and okey(e['inc']) == okey(T['inc']): return 'loose'
    return 'wrong'
good = lambda j: j in ('strict', 'loose')
stat = collections.defaultdict(collections.Counter); diffs = []
for d, lab, sc, p, via, pid, why, j in rows:
    if sc != 'printed' and sc not in ('S1', 'S2'): continue
    if sc == 'printed' and p not in ('metsatsutse', 'voghormya', 'der_hergnits', 'harts'): continue   # the model's own domain: the Harts..Der Hergnits chain
    e = (E.get(d) or {}).get('parts', {}).get(p); T = (O if lab == 'oracle' else S)[d]['parts'][p]
    ej_ = ejudge(e, T)
    same = bool(e and pid and (e['id'] == pid or e['page'] == HY[pid]['page']))
    key = (lab, sc, p)
    cat = ('both right' if good(j) and good(ej_) else 'model right, engine wrong' if good(j) else 'engine right, model wrong' if good(ej_) else 'both wrong')
    stat[key][cat] += 1; stat[key]['same pick' if same else 'differ'] += 1
    if not same and (good(j) or good(ej_)): diffs.append({'date': d, 'src': lab, 'scenario': sc, 'part': p, 'verdict': cat, 'model': pid and {'id': pid, 'page': HY[pid]['page'], 'inc': HY[pid]['incipit'][:30], 'mode': HY[pid].get('mode')}, 'engine': e and {'id': e['id'], 'page': e['page'], 'inc': e['inc'][:30], 'src': e['src'], 'basis': e['basis'][:60]}, 'truth': {'pages': T['pages'], 'inc': T['inc'][:30]}})
print('src    scen    part         n   both right  model>engine  engine>model  both wrong   same pick')
for k in sorted(stat):
    c = stat[k]; n = c['both right'] + c['model right, engine wrong'] + c['engine right, model wrong'] + c['both wrong']
    print(f'{k[0]:6} {k[1]:7} {k[2]:12}{n:5} {c["both right"]:8} {c["model right, engine wrong"]:12} {c["engine right, model wrong"]:12} {c["both wrong"]:11} {c["same pick"]:9}')
json.dump(diffs, open(f'{out}/departures_{tag}.json', 'w'), ensure_ascii=False)
print(len(diffs), 'departures with a right side ->', f'{out}/departures_{tag}.json')
# rule 2 in the engine: which printed part's canon does the engine's voghormya / der_hergnits sit in?
c2 = collections.Counter()
for d, v in E.items():
    P = v['parts']
    for p in ('voghormya', 'der_hergnits'):
        if p in P and 'harts' in P and 'metsatsutse' in P:
            ca = CANON_OF.get(P[p]['id']); ch = CANON_OF.get(P['harts']['id']); cm = CANON_OF.get(P['metsatsutse']['id'])
            c2[(p, 'canon = harts canon' if ca == ch else '', 'canon = metsatsutse canon' if ca == cm else '')] += 1
print('engine: canon of voghormya / der_hergnits vs canon of its harts / metsatsutse:'); [print(' ', k, v) for k, v in sorted(c2.items())]

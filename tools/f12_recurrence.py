#!/usr/bin/env python3
"""Round 10 step 5: patterns in the printed data across years. Leave-one-year-out: predict a day's printed hymn of a part from the OTHER years' prints of the same
(fixed date + same commemoration text); report coverage and accuracy, and the engine on the same rows.  python3 tools/f12_recurrence.py engine.json"""
import json, sys, collections
sys.path.insert(0, __import__('os').path.dirname(__file__))
from f12_inherit import *
E = json.load(open(sys.argv[1])); raw = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; O = oracle_days()
def norm(s): return armkey(s)[:40]
grp = collections.defaultdict(lambda: collections.defaultdict(list))   # (fixed_key, comm) -> part -> [(year, date, entry)]
for d, v in O.items():
    k = (raw[d].get('fixed_key'), norm(raw[d].get('commemoration')))
    for p, t in v['parts'].items(): grp[k][p].append((v['year'], d, t))
res = collections.Counter(); rows = []
for k, parts in grp.items():
    for p, lst in parts.items():
        for y, d, t in lst:
            others = [x for x in lst if x[0] != y]
            if not others: res[(p, 'no other year')] += 1; continue
            votes = collections.Counter(i for x in others for i in x[2]['ids'][:1])
            top, n = votes.most_common(1)[0]
            ok = top in t['ids'] or HY.get(top, {}).get('page') in t['pages']
            e = (E.get(d) or {}).get('parts', {}).get(p); eok = bool(e and (e['id'] in t['ids'] or e['page'] in t['pages']))
            agree = n == len(others)
            res[(p, 'predicted')] += 1; res[(p, 'rec right')] += ok; res[(p, 'engine right')] += eok
            res[(p, 'rec right & engine wrong')] += ok and not eok; res[(p, 'engine right & rec wrong')] += eok and not ok
            if agree and len(others) >= 2: res[(p, 'unanimous>=2 n')] += 1; res[(p, 'unanimous>=2 right')] += ok; res[(p, 'unanimous>=2 right & engine wrong')] += ok and not eok
            rows.append((d, p, ok, eok, agree, len(others)))
print('part          no other yr  predicted  recurrence right  engine right  rec>engine  engine>rec | unanimous(>=2 other yrs): n  right  right&engine wrong')
for p in CHAIN:
    g = lambda s: res[(p, s)]
    if g('predicted') + g('no other year') == 0: continue
    print(f'{p:13}{g("no other year"):9}{g("predicted"):11}{g("rec right"):13}{g("engine right"):15}{g("rec right & engine wrong"):11}{g("engine right & rec wrong"):12} |{g("unanimous>=2 n"):14}{g("unanimous>=2 right"):7}{g("unanimous>=2 right & engine wrong"):8}')
json.dump(rows, open(__import__('os').path.dirname(sys.argv[1]) + '/recurrence_rows.json', 'w'))

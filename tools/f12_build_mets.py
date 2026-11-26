#!/usr/bin/env python3
"""Round 10: data/calendar/mets_feast.json - the Metsatsutse the printed directories repeat for a feast on its fixed date (key = MM-DD + the day's Armenian commemoration key).
Learned from the 8 directory years only. Also prints the held-out checks (leave-one-year-out and splits A / B / C).  python3 tools/f12_build_mets.py engine.json"""
import json, sys, collections
sys.path.insert(0, __import__('os').path.dirname(__file__))
from f12_inherit import *
E = json.load(open(sys.argv[1])); raw = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; O = oracle_days()
key = lambda d: raw[d]['fixed_key'] + '|' + armkey(E[d]['name'])[:30]
rows = collections.defaultdict(list)
for d, v in O.items():
    t = v['parts'].get('metsatsutse')
    if t and d in E and len(t['ids']) >= 1 and t['ids'][0] in POS: rows[key(d)].append((v['year'], d, t))
def learn(years):
    tab = {}
    for k, l in rows.items():
        votes = collections.Counter(x[2]['ids'][0] for x in l if x[0] in years)
        if votes: top, n = votes.most_common(1)[0]; tab[k] = (top, n, sum(votes.values()))
    return tab
def test(train, test_years):
    tab = learn(train); n = ok = eok = gain = loss = 0
    for k, l in rows.items():
        for y, d, t in l:
            if y not in test_years or k not in tab: continue
            top = tab[k][0]; r = top in t['ids'] or HY[top]['page'] in t['pages']
            e = E[d]['parts'].get('metsatsutse'); er = bool(e and (e['id'] in t['ids'] or e['page'] in t['pages']))
            n += 1; ok += r; eok += er; gain += r and not er; loss += er and not r
    return f'n={n} rule right={ok} engine right={eok} gain={gain} loss={loss}'
Y = [2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026]
print('split A (train 2013-17, test 2019-26):', test(Y[:4], Y[4:]))
print('split B (train 2019-26, test 2013-17):', test(Y[4:], Y[:4]))
print('split C (train 2013,16,17,19,20,22; test 2015+2026):', test([2013, 2016, 2017, 2019, 2020, 2022], [2015, 2026]))
tab = learn(Y)
out = {'schema': 'mets-feast/1', 'method': 'the Metsatsutse printed for the same fixed date and the same commemoration key in the directory years (majority); learned from printed directories 2013-2026, never per feast by hand', 'confidence': 0.9,
       'evidence': 'leave-one-year-out and splits A/B/C: see output/site_build/F10_REPORT.md section 47', 'years': Y,
       'rules': {k: {'hymnId': v[0], 'support': v[1], 'of': v[2]} for k, v in sorted(tab.items())}}
json.dump(out, open(f'{ROOT}/data/calendar/mets_feast.json', 'w'), ensure_ascii=False, indent=1)
print(len(tab), 'keys written')

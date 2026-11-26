#!/usr/bin/env python3
"""Round 20: pure-Hador engine vs directories (8 years, 2019 separate) and the 62 site days, against the existing engine; coverage, accuracy where it decides, and the hybrid (Hador first, learned engine where the books are silent).
  python3 tools/f25_pure_compare.py pure.json engine_dump.json OUT.json   (directory LOYO rows: /tmp/b_r20dOFF_<year>.json; falls back to the shipped-table dump)"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__)); sa = sys.argv; sys.argv = ['x', '/dev/null']
from f12_inherit import *
sys.argv = sa
P = json.load(open(sys.argv[1])); ED = json.load(open(sys.argv[2])); O = oracle_days(); V = json.load(open(D6 + 'site_build/F13_site_days_v2.json'))['v1_days']
YEARS = (2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026)
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi']
def hit_dir(op, hid): return bool(op and (hid in op['ids'] or HY[hid]['page'] in op['pages'] or (op['inc'] and armkey(op['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])))
def hit_site(t, hid): return hid in t['ids'] or HY[hid]['page'] in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
def site_truth(d):
    out = {}
    for x in V[d]['parts']:
        if x['part'] in PARTS and x.get('resolved') and x['part'] not in out:
            out[x['part']] = {'ids': {r['id'] for r in x['resolved']}, 'pages': {r['page'] for r in x['resolved']}, 'inc': x.get('opening', '')}
    return out
def loyo_pick(y, d, p):
    return LOYO[y].get((d, p))
LOYO = {}
for y in YEARS:
    f = f'/tmp/b_r20dOFF_{y}.json'; LOYO[y] = {}
    if os.path.exists(f):
        for r in json.load(open(f))['rows']:
            LOYO[y][(r['date'], r['part'])] = r['pick']
def evaluate(kind):
    st = collections.defaultdict(collections.Counter)
    items = []
    if kind == 'dir':
        for d, v in O.items():
            if v['year'] in YEARS and d in P:
                for p, t in v['parts'].items():
                    if p in PARTS and t['ids']: items.append((d, p, t, v['year']))
    else:
        for d in V:
            if d in P:
                for p, t in site_truth(d).items(): items.append((d, p, t, 2026))
    for d, p, t, y in items:
        hit = (lambda hid: hit_dir(t, hid)) if kind == 'dir' else (lambda hid: hit_site(t, hid))
        pr = P[d]['parts'][p]; pick = loyo_pick(y, d, p) if kind == 'dir' else (ED.get(d) or {}).get('parts', {}).get(p)
        eid = pick and pick.get('id'); eok = bool(eid and hit(eid))
        tag = f'{y}' if (kind == 'dir' and y == 2019) else 'main'
        S = st[(p, tag)]; S['n'] += 1; S['engine_right'] += eok
        if pr['decided']:
            ids = pr['hymnIds']; pok = any(hit(i) for i in ids); S['pure_decided'] += 1; S['pure_right'] += pok; S['pure_single'] += pr['single']; S['pure_single_right'] += pr['single'] and pok
            S['engine_right_on_decided'] += eok; S['both_wrong'] += (not pok and not eok); S['pure_right_engine_wrong'] += (pok and not eok); S['pure_wrong_engine_right'] += (not pok and eok)
            hy = eid if eid in ids else ids[0]; S['hybrid_right'] += hit(hy)
            S['rule_' + pr['rule']] += 1; S['rule_ok_' + pr['rule']] += pok
        else:
            S['unspec'] += 1; S['engine_right_on_unspec'] += eok; S['hybrid_right'] += eok
    return st
res = {}
for kind in ('dir', 'site'):
    st = evaluate(kind); res[kind] = {f'{p}|{t}': dict(v) for (p, t), v in st.items()}
def tot(kind, tag):
    c = collections.Counter()
    for k, v in res[kind].items():
        if k.endswith('|' + tag): c.update(v)
    return c
print('part | n | pure decides | pure right | engine right on those | engine right on UNSPEC | engine overall | hybrid')
for kind in ('dir', 'site'):
    for tag in (['main', '2019'] if kind == 'dir' else ['main']):
        print('==', kind, tag, '(2019 reported separately; main = other 7 directory years)' if kind == 'dir' else '(62 site days)')
        for p in PARTS + ['ALL']:
            v = tot(kind, tag) if p == 'ALL' else collections.Counter(res[kind].get(f'{p}|{tag}', {}))
            if not v['n']: continue
            print(f"{p:13} n={v['n']:5} decides={v['pure_decided']:5} ({100*v['pure_decided']/v['n']:.0f}%) pure_right={v['pure_right']:5} ({100*v['pure_right']/max(1,v['pure_decided']):.1f}%) engine_on_decided={v['engine_right_on_decided']:5} ({100*v['engine_right_on_decided']/max(1,v['pure_decided']):.1f}%) engine_on_unspec={v['engine_right_on_unspec']}/{v['unspec']} ({100*v['engine_right_on_unspec']/max(1,v['unspec']):.1f}%) engine_all={100*v['engine_right']/v['n']:.1f}% hybrid={100*v['hybrid_right']/v['n']:.1f}%")
# coverage on 2026-2030 (no truth)
cov = collections.defaultdict(collections.Counter)
for d, v in P.items():
    if 'parts' not in v or d[:4] not in ('2026', '2027', '2028', '2029', '2030'): continue
    for p in PARTS: cov[p]['days'] += 1; cov[p]['decided'] += v['parts'][p]['decided']
res['coverage_2026_2030'] = {p: dict(c) for p, c in cov.items()}
print('coverage 2026-2030:', {p: f"{100*c['decided']/c['days']:.0f}%" for p, c in cov.items()})
json.dump(res, open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)

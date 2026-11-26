#!/usr/bin/env python3
"""Round 16: shipped engine against the same-year 2026 site days (F13_site_days_v2.json v1_days: 72 days) and the past-year pages (v2_pages: 103 pages, 2013-2026 dates).
   python3 tools/f23_site.py engine.json"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
V2 = json.load(open(D6 + 'site_build/F13_site_days_v2.json')); E = json.load(open(sys.argv[1]))
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'hampartsi']
def resolved(x):
    ids = {r['id'] for r in (x.get('resolved') or [])}; pages = {r['page'] for r in (x.get('resolved') or [])}
    return {'ids': ids, 'pages': pages, 'inc': x.get('opening', ''), 'mode': x.get('mode')}
def same(t, hid): return hid in t['ids'] or HY.get(hid, {}).get('page') in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
def days1():
    out = {}
    for d, v in V2['v1_days'].items():
        P = {}
        for x in v['parts']:
            if x['part'] in PARTS and x.get('resolved') and x['part'] not in P: P[x['part']] = resolved(x)
        out[d] = P
    return out
def cause(part, t, e):
    if not e: return 'omission (engine has no hymn)'
    if same(t, e['id']): return 'right'
    if any(same(t, i) for i in [e['id']]): return 'right'
    em = e.get('mode'); sm = t['mode']
    if em == sm: return 'same mode, other hymn / canon'
    if em and sm and len(em) == 2 and len(sm) == 2 and sum(a != b for a, b in zip(em, sm)) == 1 and {x for x, y in zip(em, sm) if x != y} | {y for x, y in zip(em, sm) if x != y} in ({'Գ', 'Դ'}, {'Ձ', 'Կ'}, {'Ա', 'Բ'}): return 'mode glyph confusion'
    return 'different mode'
if __name__ == '__main__':
    D1 = days1(); res = collections.defaultdict(collections.Counter); cz = collections.Counter(); rows = []
    for d, P in sorted(D1.items()):
        for p, t in P.items():
            e = (E.get(d) or {}).get('parts', {}).get(p); c = cause(p, t, e)
            res[p]['n'] += 1; res[p]['right'] += c == 'right'
            if c != 'right': cz[(p, c)] += 1; rows.append((d, p, c))
    print(len(D1), 'same-year 2026 site days')
    for p in PARTS: print(f"  {p:13} {res[p]['right']}/{res[p]['n']}")
    for k, v in sorted(cz.items()): print('  ', k, v)
    json.dump(rows, open(D6 + 'site_build/F12/r16_site_misses.json', 'w'), ensure_ascii=False)

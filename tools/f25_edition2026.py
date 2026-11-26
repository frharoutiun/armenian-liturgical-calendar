#!/usr/bin/env python3
"""Round 16: edition split. Where the 2026 directory (newest Etchmiadzin edition, series labels, same as the book order and the site) prints a hymn that the older years' consensus does not, store it as 'y2026'
in the situation table; the engine uses it for years >= 2026.  python3 tools/f25_edition2026.py engine.json [--build]"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
import f18_situation as S, f21_tiers as T
from f12_inherit import *
p_ = os.path.join(S.ROOT, 'data/calendar/situation_sets.json'); d_ = json.load(open(p_)); R = d_['rules']
def keys(d, p):
    ks = [S.key_of(d), T.key2(d, 'ex'), T.key2(d, 'wk')]
    if p in ('jashoo', 'hampartsi'): ks.append(T.key2(d, 'fn'))
    return [k for k in ks if k]
n = collections.Counter(); added = collections.Counter()
for d, v in S.O.items():
    if v['year'] != 2026: continue
    for part, t in v['parts'].items():
        if part not in R or not t or len(t['ids']) != 1: continue
        for k in keys(d, part):
            r = R[part].get(k) or R[part].get('mj:' + k)
            if not r: continue
            n[part] += 1
            if not S.same(t, r['hymnId']):
                if '--build' in sys.argv: r['y2026'] = t['ids'][0]
                added[part] += 1
            break
print('2026 prints under a rule:', dict(n), '| differing from the rule (stored as y2026):', dict(added))
if '--build' in sys.argv: json.dump(d_, open(p_, 'w'), ensure_ascii=False, indent=1)

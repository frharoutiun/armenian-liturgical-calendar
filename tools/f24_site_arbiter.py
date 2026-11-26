#!/usr/bin/env python3
"""Round 16 task 1: the site as arbiter of disputed situations. For every past-year page part (and same-year 2026 day) the site's hymn is resolved from its opening; the situation key of that date
(primary, ex, wk, as in the situation table) is looked up in the OTHER directory years: out-of-year test = does the site's hymn match what those years print, and does it beat the engine on them.
  python3 tools/f24_site_arbiter.py engine.json"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
import f18_situation as S, f21_tiers as T
from f12_inherit import *
V = json.load(open(D6 + 'site_build/F13_site_days_v2.json')); E = S.E; O = S.O
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'hampartsi']
def resolve(part, x):
    k = armkey(x.get('opening', ''))[:10]
    ids = [h for h in BYKEY.get(k, []) if HY[h]['part'] == part]
    m = [h for h in ids if HY[h].get('mode') == x.get('mode')]
    return m or ids
def keys(d, p):
    ks = [('primary', S.key_of(d)), ('ex', T.key2(d, 'ex')), ('wk', T.key2(d, 'wk'))]
    if p in ('jashoo', 'hampartsi'): ks.append(('fn', T.key2(d, 'fn')))
    return [(t, k) for t, k in ks if k]
items = []   # (date, part, hymn ids)
for pg in V['v2_pages']:
    for part, x in pg['site'].items():
        if part in PARTS:
            ids = resolve(part, x)
            if ids: items.append((pg['date'], part, ids, 'past'))
for d, v in V['v1_days'].items():
    for x in v['parts']:
        if x['part'] in PARTS and x.get('resolved'): items.append((d, x['part'], [r['id'] for r in x['resolved']], 'same')); break
import re
tab = json.load(open(os.path.join(S.ROOT, 'data/calendar/situation_sets.json')))['rules']
tot = collections.defaultdict(collections.Counter); verdicts = collections.Counter(); rows = []
for d, part, ids, kind in items:
    y = int(d[:4]); ks = keys(d, part)
    covered = any(k in tab.get(part, {}) for _, k in ks)
    # other years' prints for the same situation
    other = []
    for dd, v in O.items():
        if v['year'] == y or v['year'] == 2019: continue
        t = v['parts'].get(part)
        if not t or not t['ids']: continue
        for kt, k in keys(dd, part):
            if k in {kk for _, kk in ks}: other.append((dd, t)); break
    if not other: verdicts[(part, 'no other-year print for this situation')] += 1; continue
    site_ok = sum(1 for dd, t in other if any(S.same(t, h) for h in ids))
    eng_ok = sum(1 for dd, t in other if (E.get(dd) or {}).get('parts', {}).get(part) and S.same(t, E[dd]['parts'][part]['id']))
    e_this = (E.get(d) or {}).get('parts', {}).get(part)
    this_ok = bool(e_this and any(e_this['id'] == h or HY[h]['page'] == e_this['page'] for h in ids))
    tot[part]['situations'] += 1; tot[part]['site-hymn right on other years'] += site_ok; tot[part]['engine right on other years'] += eng_ok; tot[part]['other-year tags'] += len(other)
    tot[part]['engine already agrees with site this day'] += this_ok; tot[part]['covered by a table rule'] += covered
    v = 'engine agrees with the site' if this_ok else ('site hymn beats the engine out of year' if site_ok > eng_ok else ('engine at least as good out of year' ))
    verdicts[(part, v)] += 1; rows.append({'date': d, 'part': part, 'verdict': v, 'site_ok': site_ok, 'engine_ok': eng_ok, 'n_other': len(other), 'covered': covered})
print('items', len(items)); [print(' ', p, dict(v)) for p, v in tot.items()]
print(dict(sorted(verdicts.items())))
json.dump(rows, open(D6 + 'site_build/F12/r16_arbiter.json', 'w'), ensure_ascii=False)

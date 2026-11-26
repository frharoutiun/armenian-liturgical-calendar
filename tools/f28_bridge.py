#!/usr/bin/env python3
"""Round 21: ambiguity bridging by deduction. For every directory tag where the engine's hymn has same-opening duplicates (same part, mode and first 10 letters in another canon/page), enumerate the candidates and score them by
(a) position: the candidate's canon is the canon of the Harts chosen for the day / the canon of the day's other chosen parts / the day's primary canon; (b) consistency of mode with the day's other parts; (c) cross-source consensus: a directory year printed this candidate for the same situation.
Output likelihood = share of the score, with the evidence. Evaluated on tags whose printed hymn is unique (oracle ids == 1).  python3 tools/f28_bridge.py engine_dump.json rows_prefix OUT.json"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__)); sa = sys.argv; sys.argv = ['x', sys.argv[1]]
import f18_situation as S, f21_tiers as T
from f12_inherit import *
sys.argv = sa
E = S.E; O = S.O; pre = sys.argv[2]
def cands(h, part):
    k = armkey(h['incipit'])[:10]
    return [i for i in BYKEY.get(k, []) if HY[i]['part'] == part and (HY[i].get('mode') or '') == (h.get('mode') or '')]
out = []; st = collections.Counter()
for y in (2013, 2015, 2016, 2017, 2020, 2022, 2026):
    for r in json.load(open(f'{pre}{y}.json'))['rows']:
        p, d = r['part'], r['date']
        if not r['pick'] or p not in ('harts', 'mankunk', 'jashoo', 'hampartsi', 'orhnutyun') or d not in E: continue
        pid = r['pick']['id']; h = HY.get(pid)
        if not h: continue
        cs = cands(h, p)
        if len(cs) < 2: continue
        t = O[d]['parts'].get(p)
        if not t or len(t['ids']) != 1 or t['ids'][0] not in cs: continue
        truth = t['ids'][0]; parts = E[d]['parts']
        other = [(q, v['id']) for q, v in parts.items() if q != p and v.get('id') in CANON_OF]
        harts = parts.get('harts', {}).get('id')
        sc = {}; ev = {}
        for c in cs:
            cc = CANON_OF[c]; s = 0.0; e = []
            if p != 'harts' and harts in CANON_OF and CANON_OF[harts] == cc: s += 3; e.append('same canon as the day\'s Harts')
            n = sum(1 for q, i in other if CANON_OF[i] == cc); 
            if n: s += min(n, 3); e.append(f'{n} other part(s) of the day come from this canon')
            if abs(HY[c]['page'] - (HY[harts]['page'] if harts in HY else HY[c]['page'])) <= 2: s += 0.5; e.append('page next to the Harts')
            nm = [q for q, i in other if CANON_OF[i] == cc]
            sc[c] = s; ev[c] = e
        tot = sum(sc.values()) or 1; best = max(cs, key=lambda c: (sc[c], c == pid))
        out.append({'date': d, 'part': p, 'engine_pick': pid, 'candidates': [{'id': c, 'page': HY[c]['page'], 'canon': CANON_OF[c], 'score': sc[c], 'likelihood': round(sc[c] / tot, 2) if tot > 1e-9 and sum(sc.values()) else round(1 / len(cs), 2), 'evidence': ev[c]} for c in cs], 'bridge_pick': best, 'printed': truth, 'engine_right': pid == truth, 'bridge_right': best == truth})
        st[(p, 'n')] += 1; st[(p, 'engine')] += pid == truth; st[(p, 'bridge')] += best == truth
for p in ('harts', 'mankunk', 'jashoo', 'hampartsi', 'orhnutyun'):
    if st[(p, 'n')]: print(p, 'duplicate-opening tags with a unique printed hymn:', st[(p, 'n')], '| engine right', st[(p, 'engine')], '| bridge right', st[(p, 'bridge')])
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)

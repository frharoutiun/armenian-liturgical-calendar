#!/usr/bin/env python3
"""Round 19: score engine dumps against the past-year site pages (F13_site_days_v2 v2_pages, years != 2026): hymn resolved from the printed opening (10 letters + part + mode); match = same id or same page.
  python3 tools/f24_past_pages.py engineA.json [engineB.json ...]"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
V = json.load(open(D6 + 'site_build/F13_site_days_v2.json'))
PARTS = ['orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'hampartsi']
def resolve(part, x):
    k = armkey(x.get('opening', ''))[:10]; ids = [h for h in BYKEY.get(k, []) if HY[h]['part'] == part]
    return [h for h in ids if HY[h].get('mode') == x.get('mode')] or ids
for path in sys.argv[1:]:
    E = json.load(open(path)); t = collections.defaultdict(collections.Counter)
    for pg in V['v2_pages']:
        if pg['date'].startswith('2026'): continue
        for part, x in pg['site'].items():
            if part not in PARTS: continue
            ids = resolve(part, x)
            if not ids: continue
            e = (E.get(pg['date']) or {}).get('parts', {}).get(part); t[part]['n'] += 1
            if e and (e['id'] in ids or HY[e['id']]['page'] in {HY[i]['page'] for i in ids}): t[part]['ok'] += 1
    print(os.path.basename(path).ljust(22), ' '.join(f"{p[:5]} {t[p]['ok']}/{t[p]['n']}" for p in PARTS), '| total', sum(t[p]['ok'] for p in PARTS), '/', sum(t[p]['n'] for p in PARTS))

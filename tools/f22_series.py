#!/usr/bin/env python3
"""Round 15: inheritance by series place on the matched site days (F13_site_days.json: sacredtradition.am Matins+Lauds+Vespers, resolved to hymn ids).
The place of a Harts head = the run of hymns after it in its canon up to the next Harts head. Metsatsutse / Voghormya / Der Hergnits not named by the Hadors = the first of the type in the run;
fallbacks when the run has none: (a) the same type of the nearest earlier place of the canon.  python3 tools/f22_series.py engine.json"""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
SD = json.load(open(D6 + 'site_build/F13_site_days.json'))['days']
E = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
LP = ['harts', 'metsatsutse', 'voghormya', 'der_hergnits']
def is_head(h): return (h.get('cat_printed') or '').replace(' ', '').startswith('հրց')
def site_prints(day):
    out = {}
    for x in day['parts']:
        p = x['part']
        if p in LP and x.get('resolved'):
            out.setdefault(p, {'ids': {r['id'] for r in x['resolved']}, 'pages': {r['page'] for r in x['resolved']}, 'inc': x.get('opening', ''), 'mode': x['mode']})
    return out
def same(t, hid):
    return hid in t['ids'] or HY.get(hid, {}).get('page') in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
def run_of(hid):
    cid, i = POS[hid]; lst = canons[cid]['hymns']
    md = lst[i].get('mode'); j = i
    while j > 0 and not is_head(lst[j]) and lst[j - 1].get('mode') == md and lst[j]['part'] == 'harts': j -= 1   # head of the place (a Gordzk walks back to its head; never across a mode)
    k = i + 1
    while k < len(lst) and not is_head(lst[k]) and not (lst[k]['part'] == 'harts' and lst[k].get('mode') != md): k += 1
    return cid, j, k, lst
def follow(hid, part, fallback=True):
    if hid not in POS: return None
    cid, j, k, lst = run_of(hid)
    for h in lst[j + 1:k]:
        if h['part'] == part: return h['id']
    if fallback:
        # nearest earlier place with this type
        jj = j
        while jj > 0:
            jj -= 1
            if is_head(lst[jj]):
                hs = [h for h in lst[jj + 1:j] if h['part'] == part and not is_head(h)]
                # the places between jj and j
                pass
        for h in reversed(lst[:j]):
            if h['part'] == part: return h['id']
    return None
def anchor_id(t):
    ids = [i for i in t['ids'] if i in POS and HY[i]['part'] == 'harts']
    return ids[0] if ids else None
if __name__ == '__main__':
    days = sorted(d for d, v in SD.items() if set(v['pages']) >= {'matins', 'lauds', 'vespers'})
    print(len(days), 'matched days')
    res = collections.defaultdict(collections.Counter)
    for fb in (False, True):
        for d in days:
            P = site_prints(SD[d]); h = P.get('harts')
            a = anchor_id(h) if h else None
            for part in ('metsatsutse', 'voghormya', 'der_hergnits'):
                t = P.get(part)
                if not t or not a: continue
                f = follow(a, part, fb); eng = (E.get(d) or {}).get('parts', {}).get(part)
                res[(fb, part)]['n'] += 1; res[(fb, part)]['series rule (site Harts as anchor)'] += bool(f and same(t, f)); res[(fb, part)]['engine'] += bool(eng and same(t, eng['id'])); res[(fb, part)]['no follower'] += f is None
    for k, v in sorted(res.items()): print(k, dict(v))

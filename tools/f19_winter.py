#!/usr/bin/env python3
"""Round 13: the winter run of the Sunday series is anchored at both ends. Start Sunday = first Sunday on/after Oct 30 (= Ը կիր զկնի Խաչի, ԴԿ Ա); end Sunday = the Sunday in Dec 22..28 (ԳԿ);
the Sundays between take ԴԿ Ա, ԴԿ Բ, ԱՁ, ԱԿ, ԲՁ, ԲԿ, ԳՁ, ԳԿ (8 Sundays) or the same with ԱՁ twice (9 Sundays). Key 'wn:<Sundays from the end>:<run length>'; held-out leave-one-year-out for every part.
  python3 tools/f19_winter.py engine.json"""
import json, sys, collections, datetime, os
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
E = json.load(open(sys.argv[1])); O = oracle_days(); YEARS = [2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026]
def window(y):
    d = datetime.date(y, 10, 30)
    while d.weekday() != 6: d += datetime.timedelta(days=1)
    s = d; e = datetime.date(y, 12, 22)
    while e.weekday() != 6: e += datetime.timedelta(days=1)
    return s, e
def key_of(date):
    y = int(date[:4]); s, e = window(y); d = datetime.date.fromisoformat(date)
    if d.weekday() != 6 or d < s or d > e: return None
    n = (e - s).days // 7 + 1
    return f'wn:{(e - d).days // 7}:{n}'
PARTS = ['harts', 'metsatsutse', 'jashoo', 'hampartsi', 'orhnutyun']
def learn(years, minsup):
    pr = collections.defaultdict(list)
    for d, v in O.items():
        if v['year'] not in years: continue
        k = key_of(d)
        if not k: continue
        for p in PARTS:
            t = v['parts'].get(p)
            if t and len(t['ids']) == 1: pr[(k, p)].append((v['year'], t))
    tab = {}
    for (k, p), lst in pr.items():
        if len({y for y, _ in lst}) < minsup: continue
        best = collections.Counter(t['ids'][0] for _, t in lst).most_common(1)[0][0]
        sm = [(y, t) for y, t in lst if (best in t['ids'] or HY.get(best, {}).get('page') in t['pages'] or (t['inc'] and armkey(t['inc'])[:7] == armkey(HY[best]['incipit'])[:7]))]
        if len(sm) == len(lst) and len({y for y, _ in sm}) >= minsup: tab[(k, p)] = best
    return tab
def same(t, hid): return hid in t['ids'] or HY.get(hid, {}).get('page') in t['pages'] or bool(t['inc'] and armkey(t['inc'])[:7] == armkey(HY[hid]['incipit'])[:7])
if __name__ == '__main__':
    print('modes of the winter run (Harts) by Sundays from the end and run length, all years:')
    modes = collections.defaultdict(collections.Counter)
    for d, v in O.items():
        k = key_of(d)
        if k and v['parts'].get('harts'): modes[k][v['parts']['harts']['mode']] += 1
    for k in sorted(modes, key=lambda x: (int(x.split(':')[2]), -int(x.split(':')[1]))): print(' ', k, dict(modes[k]))
    for minsup in (2, 3):
        tot = collections.defaultdict(collections.Counter)
        for y in YEARS:
            tab = learn([z for z in YEARS if z != y], minsup)
            for d, v in O.items():
                if v['year'] != y: continue
                k = key_of(d)
                if not k: continue
                for p in PARTS:
                    t = v['parts'].get(p); h = tab.get((k, p))
                    if not t or not h: continue
                    e = (E.get(d) or {}).get('parts', {}).get(p); er = bool(e and same(t, e['id'])); rr = same(t, h)
                    tot[p]['n'] += 1; tot[p]['rule'] += rr; tot[p]['engine'] += er; tot[p]['gain'] += rr and not er; tot[p]['loss'] += er and not rr
        print(f'leave-one-year-out, minsup={minsup}:', {p: dict(v) for p, v in tot.items()})

if __name__ == '__main__' and '--build' in sys.argv:
    tab = learn([y for y in YEARS if y != 2019], 2); p_ = os.path.join(ROOT, 'data/calendar/situation_sets.json'); d_ = json.load(open(p_))
    for k_ in [k for k in d_['rules']['harts'] if k.startswith('wn:')]: del d_['rules']['harts'][k_]
    n_ = 0
    for (k, p), h in sorted(tab.items()):
        if p != 'harts': continue
        sup = sum(1 for d, v in O.items() if key_of(d) == k and v['parts'].get('harts') and same(v['parts']['harts'], h)); of = sum(1 for d, v in O.items() if key_of(d) == k and v['parts'].get('harts'))
        d_['rules']['harts'][k] = {'hymnId': h, 'support': sup, 'of': of}; n_ += 1
    d_['key'] += '; wn:<Sundays before the Sunday of Dec 22-28>:<Sundays in the run Oct 30..Dec 28> for the Harts of the winter Sunday run (round 13)'
    json.dump(d_, open(p_, 'w'), ensure_ascii=False, indent=1); print(n_, 'winter-run Harts rules added')

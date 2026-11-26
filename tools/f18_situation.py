#!/usr/bin/env python3
"""Round 12: situation-consensus table. Key = what the engine can compute for a day: Easter offset inside -70..56 (Aghtsmi week to Pentecost week), else the commemoration's label for Sundays and
numbered days, else fixed date + label. A (key, part) rule exists when >= MINSUP training years print the SAME hymn (id, page or opening) and no training year prints another.
  python3 tools/f18_situation.py engine.json [--build]      held-out report (leave-one-year-out, splits A/B/C); --build writes data/calendar/situation_sets.json from all years"""
import json, sys, collections, os
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import *
E = json.load(open(sys.argv[1])); raw = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; O = oracle_days()
PARTS = ['orhnutyun', 'jashoo', 'hampartsi', 'harts', 'mankunk']
YEARS = [2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026]
TRAIN = [y for y in YEARS if y != 2019]   # round 16: the 2019 directory is not an Etchmiadzin edition (Vank) and agrees with the site on 51 % of tags (2022: 89 %): not used to learn rules
def key_of(d):
    e = E.get(d); eo = raw[d].get('easter_offset')
    if not e or eo is None: return None
    name = armkey(e['name'])[:34]; md = d[5:]
    if -70 <= eo <= 56: return f'eo:{eo}'
    if e['ck'] in ('sunday', 'numbered_day'): return f'lb:{name}'
    return f'fx:{md}|{name}'
def okey7(s): return armkey(s)[:7]
def same(printed, hid):          # printed = oracle entry; hid = hymn id
    return hid in printed['ids'] or HY.get(hid, {}).get('page') in printed['pages'] or (printed['inc'] and len(okey7(printed['inc'])) >= 5 and okey7(HY[hid]['incipit']) == okey7(printed['inc']))
def learn(years, minsup, parts=PARTS, minpur=1.0, ambiguous=True):
    pr = collections.defaultdict(list)
    for d, v in O.items():
        if v['year'] not in years: continue
        k = key_of(d)
        if not k: continue
        for p in parts:
            t = v['parts'].get(p)
            if t and (len(t['ids']) == 1 or (ambiguous and t['ids'])): pr[(k, p)].append((v['year'], t))
    tab = {}
    for (k, p), lst in pr.items():
        if len({y for y, _ in lst}) < minsup: continue
        # candidate hymns: every id any print names; the rule hymn is the one that every training print accepts (same id, page or opening)
        cand = collections.Counter(i for _, t in lst for i in t['ids'])
        best = None
        for h, n in cand.most_common():
            sm = [(y, t) for y, t in lst if same(t, h)]
            if len(sm) / len(lst) >= minpur and len({y for y, _ in sm}) >= minsup:
                # prefer a hymn named explicitly (single-id print) over one only inside candidate lists
                best = (h, len(sm), len(lst)); break
        if best: tab[(k, p)] = best
    return tab
def evaluate(train, test, minsup, parts=PARTS):
    tab = learn(train, minsup, parts); R = collections.defaultdict(collections.Counter)
    for d, v in O.items():
        if v['year'] not in test: continue
        k = key_of(d)
        if not k: continue
        for p in parts:
            t = v['parts'].get(p); r = tab.get((k, p))
            if not t or not r: continue
            e = (E.get(d) or {}).get('parts', {}).get(p); er = bool(e and same(t, e['id']))
            rr = same(t, r[0]); kt = k.split(':')[0]
            for lab in (p, (p, kt)):
                R[lab]['n'] += 1; R[lab]['rule'] += rr; R[lab]['engine'] += er; R[lab]['gain'] += rr and not er; R[lab]['loss'] += er and not rr
    return R
if __name__ == '__main__':
    minsup = 3
    for a in sys.argv:
        if a.startswith('--minsup='): minsup = int(a.split('=')[1])
    splits = {'A': (YEARS[:4], YEARS[4:]), 'B': (YEARS[4:], YEARS[:4]), 'C': ([2013, 2016, 2017, 2019, 2020, 2022], [2015, 2026])}
    for y in YEARS: splits['LOYO' + str(y)] = ([z for z in YEARS if z != y], [y])
    tot = collections.defaultdict(collections.Counter)
    for name, (tr, te) in splits.items():
        R = evaluate(tr, te, minsup)
        if name in ('A', 'B', 'C'):
            print('split', name, {str(k): dict(v) for k, v in R.items() if isinstance(k, str)})
        if name.startswith('LOYO'):
            for k, v in R.items():
                for kk, vv in v.items(): tot[k][kk] += vv
    print('\nLEAVE-ONE-YEAR-OUT totals (minsup=%d): part / key type: n  rule right  engine right  gain  loss' % minsup)
    for k in sorted(tot, key=str):
        v = tot[k]; print(f'{str(k):32} {v["n"]:5} {v["rule"]:5} {v["engine"]:5} {v["gain"]:5} {v["loss"]:5}  net {v["gain"]-v["loss"]:+d}')

if __name__ == '__main__' and '--build' in sys.argv:
    tab = {}
    tab.update(learn(TRAIN, 3, ['orhnutyun'], ambiguous=False))             # Orhnutyun: unique prints only (ambiguous prints lowered it held-out)
    tab.update(learn(TRAIN, 4, ['harts', 'jashoo', 'hampartsi'], ambiguous=True)); tab.update(learn(TRAIN, 3, ['mankunk'], ambiguous=True))   # round 14: ambiguous prints accepted when one hymn fits every year's print; >= 4 years
    rules = collections.defaultdict(dict)
    for (k, p), (h, n, of) in sorted(tab.items()): rules[p][k] = {'hymnId': h, 'support': n, 'of': of}
    out = {'schema': 'situation-sets/1', 'method': 'consensus of the printed directories 2013-2026: one hymn that every print accepts (id, page or opening) for the same situation, in at least 3 years (Orhnutyun) or 4 years (other parts); ambiguous prints count when one hymn fits all of them',
           'key': 'eo:<Easter offset> for -70..56; lb:<commemoration label> for Sundays and numbered days outside it; fx:<MM-DD>|<label> otherwise',
           'confidence': 0.9, 'evidence': 'leave-one-year-out and splits A/B/C: output/site_build/F10_REPORT.md section 50', 'years': YEARS, 'rules': rules}
    json.dump(out, open(os.path.join(ROOT, 'data/calendar/situation_sets.json'), 'w'), ensure_ascii=False, indent=1)
    print({p: len(v) for p, v in rules.items()}, 'rules written')

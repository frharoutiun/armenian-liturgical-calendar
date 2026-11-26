#!/usr/bin/env python3
"""Round 13: is there an anchor that fixes the Sunday Harts series (mode and place letter)?  Read-only analysis of the eight directories and Hador 2 rows.
   python3 tools/f19_sunday_harts.py engine.json"""
import json, sys, collections, datetime, os
sys.path.insert(0, os.path.dirname(__file__))
from f12_inherit import D6
O = json.load(open(D6 + 'directories_v4/oracle.json'))['days']; H2 = json.load(open(D6 + 'directories_v4/hador2_hymn_rows.json'))['rows']
E = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
ORDER = ['ԱՁ', 'ԱԿ', 'ԲՁ', 'ԲԿ', 'ԳՁ', 'ԳԿ', 'ԴՁ', 'ԴԿ']; YEARS = [2013, 2015, 2016, 2017, 2019, 2020, 2022, 2026]
def sundays(y, lo=56):
    out = []
    for d, v in sorted(O.items()):
        if v['year'] == y and v['weekday'] == 'Կիր' and (v.get('easter_offset') if v.get('easter_offset') is not None else -999) >= lo:
            h = (v.get('parts') or {}).get('harts'); out.append((d, v['easter_offset'], h if h and h.get('mode') in ORDER else None, (E.get(d) or {}).get('ck')))
    return out
print('1. Sunday Harts mode after Pentecost, per year (- = no Harts tag):')
for y in YEARS: print(' ', y, ' '.join(('-' if x[2] is None else x[2]['mode'] + (x[2].get('series_no') or '')) for x in sundays(y)))
delta = collections.Counter()
for y in YEARS:
    s = sundays(y)
    for a, b in zip(s, s[1:]):
        if a[2] and b[2] and b[1] - a[1] == 7: delta[(ORDER.index(b[2]['mode']) - ORDER.index(a[2]['mode'])) % 8] += 1
print('2. mode delta (book order) between consecutive printed Sundays:', dict(sorted(delta.items())))
def get(y): return {eo: (h['mode'] if h else None) for d, eo, h, ck in sundays(y)}
a, b = get(2015), get(2026); both = [eo for eo in sorted(set(a) & set(b)) if a[eo] and b[eo]]
print('3. 2015 and 2026 have the SAME calendar (Easter Apr 5): the series-Sunday Harts mode agrees on', sum(a[e] == b[e] for e in both), 'of', len(both), '; differs at offsets', [e for e in both if a[e] != b[e]])
grpA = [2013, 2015, 2019, 2022]; grpB = [2016, 2017, 2020, 2026]
for eo in (70, 77, 91, 105):
    print('   offset', eo, 'group A (2013, 2015, 2019, 2022):', [get(y).get(eo) for y in grpA], ' group B (2016, 2017, 2020, 2026):', [get(y).get(eo) for y in grpB])
wk = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
def easter(y):
    a_ = y % 19; b_ = y // 100; c_ = y % 100; d_ = b_ // 4; e_ = b_ % 4; f_ = (b_ + 8) // 25; g_ = (b_ - f_ + 1) // 3; h_ = (19 * a_ + b_ - d_ - g_ + 15) % 30; i_ = c_ // 4; k_ = c_ % 4; l_ = (32 + 2 * e_ + 2 * i_ - h_ - k_) % 7; m_ = (a_ + 11 * h_ + 22 * l_) // 451
    return [(h_ + l_ - 7 * m_ + 114) // 31, (h_ + l_ - 7 * m_ + 114) % 31 + 1]
cnt = collections.Counter(); between = collections.Counter()
for y in YEARS:
    em, j6 = easter(y), wk[datetime.date(y, 1, 6).weekday()]
    A = {(r['month'], r['day']): r for r in H2 if r['easter_md'] == em and r['jan6_weekday'] == j6 and r['weekday'] == 'Sun' and r['canon_type'] == 'Հարց' and r['mode'] in ORDER}
    cnt[y] = len(A)
    s = sundays(y); idx = {d: i for i, x in enumerate(s) for d in [x[0]]}
    anc = [(f'{y}-{m:02d}-{d:02d}', r['mode']) for (m, d), r in sorted(A.items()) if f'{y}-{m:02d}-{d:02d}' in idx]
    for (d1, m1), (d2, m2) in zip(anc, anc[1:]): between[(min(idx[d2] - idx[d1] - 1, 4), (ORDER.index(m2) - ORDER.index(m1)) % 8)] += 1
print('4. Hador 2 Sunday-Harts rows per year-table (Easter + weekday of Jan 6):', dict(cnt), '(0 = no table for that year type)')
print('   Sundays between two consecutive Hador 2 anchors (capped at 4), mode delta:', dict(sorted(between.items())))

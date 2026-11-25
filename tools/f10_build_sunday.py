#!/usr/bin/env python3
"""F10 round 8: the Sunday Resurrection series of the Hampartsi, from Hador 2 ONLY (output/directories_v4/hador2_hymn_rows.json: every dated hymn row of the 36 Taregir tables).
Principle (Hador R-RESURRECTION-HAMPARTSI + the owner's «continue from the last listed»): from the first Sunday after Pentecost (n = 0) the Sundays run through the eight modes in turn;
the Sunday N weeks after Easter is in mode N mod 8 and is the (n // 8)-th time that mode comes round, and takes the k-th Resurrection Hampartsi of the mode (k = n // 8). Hador 2 names the hymn on the Sundays where it
stands in a table; the list of each mode is the consensus of those rows over the 36 tables. No directory is read here; the directories are only the test (tools/f10_compare.mjs).
   python3 tools/f10_build_sunday.py [--out data/calendar/sunday_series.json]
"""
import json, os, re, sys, datetime, collections, argparse
ap = argparse.ArgumentParser(); ap.add_argument('--out', default='data/calendar/sunday_series.json'); a = ap.parse_args()
D = os.environ.get('F10_DONATSOOYTS', '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization')
rows = json.load(open(D + '/output/directories_v4/hador2_hymn_rows.json'))['rows']
def easter(y):
    a_=y%19;b=y//100;c=y%100;d=b//4;e=b%4;f=(b+8)//25;g=(b-f+1)//3;h=(19*a_+b-d-g+15)%30;i=c//4;k=c%4;l=(32+2*e+2*i-h-k)%7;m=(a_+11*h+22*l)//451
    mo=(h+l-7*m+114)//31; da=((h+l-7*m+114)%31)+1; return datetime.date(y,mo,da)
WD={'Mon':0,'Tue':1,'Wed':2,'Thu':3,'Fri':4,'Sat':5,'Sun':6}
def year_of(table):
    for y in range(1583, 2600):
        e = easter(y)
        if [e.month, e.day] == table['easter_md']: return y   # after February the weekdays follow from the Easter date alone (the Jan 6 weekday only matters for January-February)
    return None
def ak(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))
votes = collections.defaultdict(collections.Counter)   # (mode, k) -> the slot's own hymn (the LAST hymn of the row: an earlier one is a displaced turn said together with it)
tabs = {}
for r in rows:
    if r['canon_type'] != 'Համբարձի' or r['weekday'] != 'Sun' or not r['day_tone'] or r['month'] < 3: continue
    y = tabs.setdefault(r['table'], year_of(r))
    if not y: continue
    d = datetime.date(y, r['month'], r['day']); N = (d - easter(y)).days // 7      # weeks since Easter: the Sunday's mode is N mod 8 in every table
    if N < 1 or N > 44: continue
    parts = [x.strip() for x in re.split(r'\.\s*(?:և|եւ)\s+', re.sub(r'\s+', ' ', r['incipit'] or '')) if x.strip()]
    if not parts: continue
    votes[(r['day_tone'], N // 8)][parts[-1].rstrip('.')] += 1
    if len(parts) > 1 and N // 8 >= 1: votes[(r['day_tone'], N // 8 - 1)][parts[0].rstrip('.')] += 1   # the first hymn of a two-hymn row is the displaced previous turn of the same mode
lists = collections.defaultdict(dict)
for (mode, k), c in sorted(votes.items()):
    inc, n = c.most_common(1)[0]
    lists[mode][str(k)] = {'incipit': inc, 'votes': n, 'of': sum(c.values()), 'alternatives': [x for x, _ in c.most_common(3)[1:]]}
out = {'schema': 'sunday-series/1', 'source': 'Hador 2 (Taregir) dated hymn rows, 36 tables; Hador R-RESURRECTION-HAMPARTSI', 'rule': 'the Sunday N weeks after Easter (N >= 8) is in mode N mod 8 and takes the Resurrection Hampartsi list[mode][N // 8]; a displaced turn (a feast on that Sunday) is said together with the next turn of the same mode', 'hampartsi': lists}
open(a.out + '.tmp', 'w').write(json.dumps(out, ensure_ascii=False, indent=1)); os.replace(a.out + '.tmp', a.out)
print({m: {k: (v['votes'], v['of']) for k, v in d.items()} for m, d in lists.items()})

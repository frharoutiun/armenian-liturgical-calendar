#!/usr/bin/env python3
"""F10: fixed/broken counts between two f9_compare --out files (a row is matched by date + part + printed incipit)."""
import json, sys, collections
a = {(r['date'], r['part'], (r['oracle'] or {}).get('incipit')): r['result'].startswith('incipit') for r in json.load(open(sys.argv[1]))['rows']}
b = {(r['date'], r['part'], (r['oracle'] or {}).get('incipit')): r['result'].startswith('incipit') for r in json.load(open(sys.argv[2]))['rows']}
fix = collections.Counter(); brk = collections.Counter(); tot = collections.Counter(); okb = collections.Counter()
for k, v in b.items():
    tot[k[1]] += 1; okb[k[1]] += v
    if k in a:
        if v and not a[k]: fix[k[1]] += 1
        if a[k] and not v: brk[k[1]] += 1
for p in sorted(tot): print('%-18s fixed %4d  broken %3d  now %5.1f%% of %d' % (p, fix[p], brk[p], 100 * okb[p] / tot[p], tot[p]))
print('TOTAL fixed', sum(fix.values()), 'broken', sum(brk.values()))

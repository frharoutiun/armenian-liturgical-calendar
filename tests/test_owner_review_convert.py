#!/usr/bin/env python3
"""owner_review_to_decisions.py: a sample review export becomes valid owner-decisions/2 with the expected ops; advisory/deferred choices produce none."""
import json, subprocess, sys, os, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ITEMS = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/REVIEW/items.json'
def it(i, alt, ch='alternative'): return {'id': i, 'choice': ch, 'alternative_id': alt, 'source': 'owner', 'timestamp': '2026-11-29T10:00:00Z'}
exp = {'schema': 'owner-decisions/1', 'decisions': [], 'review': {'schema': 'owner-review/1', 'items': [
    it('FAST-EASTER-45-47', 'A1'), it('HYM-DEC15-17', 'A1'), it('FAST-PALM-VIGIL', 'A2'), it('MOD-R8-SH7f214c86c0', 'A1'), it('NAME-PROVISIONAL-ON', 'A1'),
    it('HYM-BK-JASHOO-MEMBER', 'A2'), it('RD-COLL', None, 'defer'), it('FAST-BAREKENDAN-CROSS', 'A1'), it('HYM-FRIDAY-SWAP', 'ours', 'accept')]}}
f = tempfile.mktemp(suffix='.json'); json.dump(exp, open(f, 'w'))
out = tempfile.mktemp(suffix='.json')
r = subprocess.run([sys.executable, ROOT + '/tools/owner_review_to_decisions.py', f, '--out', out, '--write'], capture_output=True, text=True)
assert r.returncode == 0, r.stdout + r.stderr
d = json.load(open(out)); assert d['schema'] == 'owner-decisions/2'
kinds = [x['kind'] for x in d['decisions']]
assert kinds.count('fast') == 2 and kinds.count('hymn') == 3 and kinds.count('mode') == 1 and kinds.count('label_role') == 1 and kinds.count('switch') == 1, kinds   # Dec15, Dec17, Palm NA | PROV_ON (Friday swap 'ours' is now a no-op)
assert 'advisory' in r.stdout and 'HYM-BK-JASHOO-MEMBER' in r.stdout
v = subprocess.run([sys.executable, ROOT + '/tools/validate_owner_decisions.py', out], capture_output=True, text=True); assert v.returncode == 0, v.stdout
# an invalid file is rejected
bad = {'schema': 'owner-decisions/2', 'decisions': [{'id': 'x', 'kind': 'switch', 'scope': {}, 'choice': {'flag': '__NOT_ALLOWED'}, 'source': 'owner', 'timestamp': '2026-11-29T10:00:00Z'}]}
json.dump(bad, open(f, 'w')); assert subprocess.run([sys.executable, ROOT + '/tools/validate_owner_decisions.py', f], capture_output=True).returncode == 1
print('OK')

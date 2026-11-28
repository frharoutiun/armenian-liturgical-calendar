#!/usr/bin/env python3
"""EVERY option of EVERY review item converts to owner-decisions/2 and validates (a bad mapping fails here, not at install time).
   Fails (never skips) if the review items.json is missing (REVIEW_ITEMS env overrides the path)."""
import json, subprocess, sys, os, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ITEMS = os.environ.get('REVIEW_ITEMS') or '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/REVIEW/items.json'
if not os.path.exists(ITEMS): print('FAIL: review items.json not found at', ITEMS); sys.exit(1)
it = json.load(open(ITEMS)); it = it['items'] if isinstance(it, dict) else it
assert len(it) >= 75, len(it)
bad = []
for x in it:
    opts = ['ours'] + [a['id'] for a in x['alternatives']]
    exp = {'schema': 'owner-decisions/1', 'decisions': [], 'review': {'schema': 'owner-review/1', 'items': [{'id': x['id'], 'choice': 'alternative', 'alternative_id': o, 'source': 'owner', 'timestamp': '2026-11-29T10:00:00Z'} for o in opts]}}
    f = tempfile.mktemp(suffix='.json'); out = tempfile.mktemp(suffix='.json'); json.dump(exp, open(f, 'w'))
    r = subprocess.run([sys.executable, ROOT + '/tools/owner_review_to_decisions.py', f, '--items', ITEMS, '--out', out, '--write'], capture_output=True, text=True)
    if r.returncode != 0: bad.append((x['id'], r.stdout[-300:]))
assert not bad, bad
# the skip-invalid path: one bad op is reported, never silently dropped; without the flag nothing is written; with it the other answers are installed
ops = json.load(open(ROOT + '/data/calendar/owner_item_ops.json')); ops['items']['TEST-BAD'] = {'A1': [{'kind': 'switch', 'scope': {}, 'choice': {'flag': '__NOT_ALLOWED'}}]}
tmpops = tempfile.mktemp(suffix='.json'); json.dump(ops, open(tmpops, 'w'), ensure_ascii=False)
exp = {'schema': 'owner-decisions/1', 'decisions': [], 'review': {'schema': 'owner-review/1', 'items': [
    {'id': 'FAST-EASTER-45-47', 'choice': 'alternative', 'alternative_id': 'A1', 'source': 'owner', 'timestamp': '2026-11-29T10:00:00Z'},
    {'id': 'TEST-BAD', 'choice': 'alternative', 'alternative_id': 'A1', 'source': 'owner', 'timestamp': '2026-11-29T10:00:00Z'}]}}
f = tempfile.mktemp(suffix='.json'); out = tempfile.mktemp(suffix='.json'); json.dump(exp, open(f, 'w'))
r = subprocess.run([sys.executable, ROOT + '/tools/owner_review_to_decisions.py', f, '--ops', tmpops, '--items', ITEMS, '--out', out, '--write'], capture_output=True, text=True)
assert r.returncode == 1 and 'TEST-BAD' in r.stdout and not os.path.exists(out), (r.returncode, r.stdout)
r = subprocess.run([sys.executable, ROOT + '/tools/owner_review_to_decisions.py', f, '--ops', tmpops, '--items', ITEMS, '--out', out, '--write', '--skip-invalid'], capture_output=True, text=True)
assert r.returncode == 0 and 'NOT installed' in r.stdout and os.path.exists(out), (r.returncode, r.stdout)
d = json.load(open(out)); assert [x['kind'] for x in d['decisions']] == ['fast', 'fast'], d
print('OK: all options of', len(it), 'items convert and validate; skip-invalid reports and installs the rest')

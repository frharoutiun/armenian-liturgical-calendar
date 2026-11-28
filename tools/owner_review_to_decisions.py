#!/usr/bin/env python3
"""Convert the review page export (owner-decisions/1 + review block) into engine decisions owner-decisions/2.
   python3 tools/owner_review_to_decisions.py EXPORT.json [--items REVIEW/items.json] [--out data/calendar/owner_decisions.json] [--write]
   Uses data/calendar/owner_item_ops.json (item id + option id -> ops); MOD-* items are generated from the option text (first mode letters).
   Without --write it prints the result and the advisory (not applicable) choices. Never installs by itself. Read-only otherwise."""
import json, re, sys, os, argparse, datetime, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/site_build/REVIEW/'
ap = argparse.ArgumentParser(); ap.add_argument('export'); ap.add_argument('--items', default=D6 + 'items.json'); ap.add_argument('--ops', default=ROOT + '/data/calendar/owner_item_ops.json'); ap.add_argument('--out', default=ROOT + '/data/calendar/owner_decisions.json'); ap.add_argument('--write', action='store_true'); ap.add_argument('--skip-invalid', action='store_true', help='install the valid decisions and report (never silently) the invalid ones; without this flag any invalid decision aborts with exit 1 and nothing is written')
a = ap.parse_args()
exp = json.load(open(a.export)); MAP = json.load(open(a.ops))['items']
items = json.load(open(a.items)); items = items['items'] if isinstance(items, dict) else items; IT = {x['id']: x for x in items}
MODE = re.compile(r'^(?:Mode\s+)?([ԱԲԳԴ][ՁԿ])')
now = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'); out = []; adv = []; n = 0
for r in (exp.get('review') or {}).get('items') or []:
    iid, alt, ch = r.get('id'), r.get('alternative_id'), r.get('choice')
    if ch == 'defer' or alt is None: continue
    ts = r.get('timestamp') or now
    ops = None
    if iid in MAP: ops = MAP[iid].get(alt)
    elif iid.startswith('MOD-') and iid in IT:
        it = IT[iid]; txt = it['ours']['text'] if alt == 'ours' else next((o['text'] for o in it['alternatives'] if o['id'] == alt), '')
        m = MODE.match(txt); hid = re.search(r'(SH[0-9a-f]{10})', iid)
        if m and hid: ops = [{'kind': 'mode', 'scope': {'hymnId': hid.group(1)}, 'choice': {'mode': m.group(1)}}]
        elif alt == 'ours': ops = []   # 'keep the catalogue value / old index value': nothing to change
        elif not m: ops = {'advisory': 'no mode letters in the option text'}
    if ops is None: adv.append((iid, alt, 'no mapping')); continue
    if isinstance(ops, dict) and 'advisory' in ops: adv.append((iid, alt, ops['advisory'])); continue
    for k, op in enumerate(ops):
        n += 1; out.append({'id': f'OD2-{iid}-{alt}-{k}', 'ledger_id': (IT.get(iid) or {}).get('ledger_ids', [None])[0] if IT.get(iid) and IT[iid].get('ledger_ids') else None, 'source': 'owner', 'timestamp': ts, 'note': f'review item {iid} option {alt}', **op})
# per-decision validation (the validator's rules, one decision at a time)
import subprocess
def valid(o):
    t = tempfile.mktemp(suffix='.json'); json.dump({'schema': 'owner-decisions/2', 'decisions': [o]}, open(t, 'w'), ensure_ascii=False)
    r = subprocess.run([sys.executable, ROOT + '/tools/validate_owner_decisions.py', t], capture_output=True, text=True); os.remove(t)
    return r.returncode == 0, r.stdout.strip().splitlines()[1:] if r.returncode else []
bad = []; good = []
for o in out:
    ok, why = valid(o)
    (good if ok else bad).append(o if ok else (o, why))
if bad:
    print(f'INVALID decisions: {len(bad)}')
    for o, why in bad: print('  -', o['id'], '; '.join(why))
    if not a.skip_invalid: print('aborting (exit 1): nothing is written; fix the mapping or re-run with --skip-invalid to install the other answers'); sys.exit(1)
    print('--skip-invalid: the invalid decisions above are NOT installed; the other', len(good), 'are')
out = good
doc = {'schema': 'owner-decisions/2', 'exported': now, 'decisions': out}
for o in out:
    if o.get('ledger_id') is None: o.pop('ledger_id', None)
print(f'{len(out)} decision(s); {len(adv)} advisory/unmapped choice(s)')
for x in adv: print('  advisory:', x)
tmp = a.out + '.tmp'
if a.write:
    json.dump(doc, open(tmp, 'w'), ensure_ascii=False, indent=1)
    import subprocess; r = subprocess.run([sys.executable, ROOT + '/tools/validate_owner_decisions.py', tmp]); 
    if r.returncode: os.remove(tmp); sys.exit(1)
    os.replace(tmp, a.out); print('written', a.out)
else:
    print(json.dumps(doc, ensure_ascii=False, indent=1)[:3000])

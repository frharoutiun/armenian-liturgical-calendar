#!/usr/bin/env python3
"""Validate data/calendar/owner_decisions.json against the schema owner-decisions/1 (output/site_build/L1_sweep/OWNER_DECISIONS_SCHEMA.md).
   python3 tools/validate_owner_decisions.py [file]   exit 0 = valid, 1 = problems printed. Read-only."""
import json, sys, re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = sys.argv[1] if len(sys.argv) > 1 else ROOT + '/data/calendar/owner_decisions.json'
PARTS = {'orhnutyun', 'harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi'}
WD = {'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'}
errs = []
try: d = json.load(open(path))
except Exception as e: print('cannot read', path, e); sys.exit(1)
if d.get('schema') != 'owner-decisions/1': errs.append("schema must be 'owner-decisions/1'")
CP = json.load(open(ROOT + '/data/calendar/canon_parts.json'))['canons']
HY = {h['id']: h for c in CP.values() for h in c['hymns']}
seen = set()
for i, x in enumerate(d.get('decisions') or []):
    w = f'decision[{i}] {x.get("id")}'
    if not x.get('id') or x['id'] in seen: errs.append(w + ': id missing or duplicated')
    seen.add(x.get('id'))
    if x.get('source') != 'owner': errs.append(w + ": source must be 'owner'")
    if not re.match(r'^\d{4}-\d\d-\d\dT', str(x.get('timestamp') or '')): errs.append(w + ': timestamp must be ISO 8601')
    sc = x.get('scope') or {}
    if sc.get('part') not in PARTS: errs.append(w + ': scope.part invalid')
    if not (sc.get('date') or sc.get('md') or sc.get('eo') is not None or sc.get('comm_key')): errs.append(w + ': scope needs date, md, eo or comm_key')
    if sc.get('date') and not re.match(r'^\d{4}-\d\d-\d\d$', sc['date']): errs.append(w + ': scope.date format')
    if sc.get('md') and not re.match(r'^\d\d-\d\d$', sc['md']): errs.append(w + ': scope.md format')
    if sc.get('weekday') and sc['weekday'] not in WD: errs.append(w + ': scope.weekday')
    ch = x.get('choice') or {}
    if ch.get('not_applicable') is True: pass
    elif ch.get('hymnId'):
        h = HY.get(ch['hymnId'])
        if not h: errs.append(w + ': unknown hymnId ' + ch['hymnId'])
        elif sc.get('part') in PARTS and h.get('part') != sc['part'] and not (sc['part'] in ('metsatsutse', 'voghormya', 'der_hergnits', 'harts', 'mankunk', 'jashoo', 'hampartsi', 'orhnutyun') and h.get('part') in ('orhnutyun', sc['part'])):
            errs.append(w + f": hymn {ch['hymnId']} is a {h.get('part')} hymn, not {sc['part']}")
    else: errs.append(w + ': choice needs hymnId or not_applicable')
print(('INVALID: ' + str(len(errs)) + ' problem(s)') if errs else f'valid: {len(d.get("decisions") or [])} decision(s)')
for e in errs: print(' -', e)
sys.exit(1 if errs else 0)

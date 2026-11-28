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
SCHEMA = d.get('schema')
if SCHEMA not in ('owner-decisions/1', 'owner-decisions/2'): errs.append("schema must be 'owner-decisions/1' or 'owner-decisions/2'")
SWITCHES = {'__F10_MARTSET_OFF', '__F10_NAMEDOWN_ON', '__F10_PYFRI_OFF', '__F10_AGHNEXT_OFF', '__F10_NAMES_PROV_ON', '__F10_NAMES_OFF', '__F10_DISPSERIES_OFF', '__F10_EVELIST_OFF', '__F10_COLL_SECOND_ON', '__F10_COMPOSED_OFF', '__F10_ERJ6_ON', '__F10_PENCUE_ON', '__F10_ERJ1_EXC_ON', '__F10_MKCROSS_OFF', '__F10_SUNBETWEEN_OFF', '__F10_FRIE5C_OFF', '__F10_ED2026_OFF', '__F10_JNAMED_OFF', '__F10_READCORR_OFF', '__F10_ANNUNSUN_ON', '__F10_ERJ5_ON', '__F10_REGJAN_ON', '__F10_SUNJASH_ON', '__F10_SUNTYPEONLY_ON', '__F10_DF_ENABLE_DISABLED'}
KINDS = {'hymn', 'mode', 'switch', 'fast', 'name', 'label_role', 'series_member'}
MODES = {a + b for a in 'ԱԲԳԴ' for b in 'ՁԿ'}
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
    kind = x.get('kind') or 'hymn'
    if kind not in KINDS: errs.append(w + ': unknown kind ' + str(kind)); continue
    if kind != 'hymn' and SCHEMA != 'owner-decisions/2': errs.append(w + ': kind ' + kind + ' needs schema owner-decisions/2'); continue
    ch0 = x.get('choice') or {}
    if kind == 'switch':
        if ch0.get('flag') not in SWITCHES: errs.append(w + ': switch flag not in the whitelist: ' + str(ch0.get('flag')))
        continue
    if kind == 'mode':
        if sc.get('hymnId') not in HY: errs.append(w + ': unknown hymnId in scope')
        if ch0.get('mode') not in MODES: errs.append(w + ': invalid mode ' + str(ch0.get('mode')))
        continue
    if kind == 'fast':
        if not (sc.get('date') or sc.get('eo') is not None): errs.append(w + ': fast scope needs date or eo')
        if ch0.get('status') not in ('fast', 'not_fast', 'feast'): errs.append(w + ': fast status invalid')
        continue
    if kind == 'name':
        if not sc.get('armenian'): errs.append(w + ': name scope.armenian required')
        if 'english' not in ch0: errs.append(w + ': name choice.english required (null = Armenian only)')
        continue
    if kind == 'label_role':
        if sc.get('kind') != 'barekendan_cross' or ch0.get('role') not in ('label', 'main'): errs.append(w + ': label_role needs scope.kind barekendan_cross and choice.role label|main')
        continue
    if kind == 'series_member':
        if sc.get('mode') not in MODES or ch0.get('hymnId') not in HY: errs.append(w + ': series_member needs scope.mode and a known choice.hymnId')
        continue
    if sc.get('part') not in PARTS: errs.append(w + ': scope.part invalid')
    if not (sc.get('date') or sc.get('md') or sc.get('eo') is not None or sc.get('comm_key') or sc.get('comm_text')): errs.append(w + ': scope needs date, md, eo, comm_key or comm_text')
    if sc.get('date') and not re.match(r'^\d{4}-\d\d-\d\d$', sc['date']): errs.append(w + ': scope.date format')
    if sc.get('md') and not re.match(r'^\d\d-\d\d$', sc['md']): errs.append(w + ': scope.md format')
    if sc.get('weekday') and sc['weekday'] not in WD: errs.append(w + ': scope.weekday')
    ch = x.get('choice') or {}
    if ch.get('not_applicable') is True: pass
    elif ch.get('hymnId'):
        h = HY.get(ch['hymnId'])
        if not h: errs.append(w + ': unknown hymnId ' + ch['hymnId'])
        elif sc.get('part') in PARTS and h.get('part') != sc['part'] and sc['part'] not in (h.get('also') or []) and not ch.get('cross_part'):
            errs.append(w + f": hymn {ch['hymnId']} is catalogued as a {h.get('part')} hymn, not {sc['part']}: add choice.cross_part=true (with a note) only if the directories print it under the {sc['part']} tag")
    else: errs.append(w + ': choice needs hymnId or not_applicable')
print(('INVALID: ' + str(len(errs)) + ' problem(s)') if errs else f'valid: {len(d.get("decisions") or [])} decision(s)')
for e in errs: print(' -', e)
sys.exit(1 if errs else 0)

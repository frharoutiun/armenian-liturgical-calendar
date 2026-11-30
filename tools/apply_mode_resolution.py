#!/usr/bin/env python3
"""J2: apply (or --revert) data/calendar/mode_resolution.json to hymn_index.json and canon_parts.json.
Each changed hymn keeps its previous value (`mode_before_j2`), the index's own reading (`mode_index`), every witness (`mode_refs`, `mode_resolution`) and a review state.
Applied after mode_overrides (F15 / owner decisions outrank it; a hymn with `mode_override` is skipped).  Backup of both files goes to the digitization project's output/backups.
  python3 tools/apply_mode_resolution.py            apply (idempotent)
  python3 tools/apply_mode_resolution.py --revert   restore every hymn's mode_before_j2
"""
import json, os, sys, shutil, collections, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
OUT = os.path.join(SITE, 'data', 'calendar')
PROJ = os.environ.get('DIGI', '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization')

def write_json(path, obj):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f: json.dump(obj, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    json.loads(open(tmp, encoding='utf-8').read()); os.replace(tmp, path)

def apply(revert=False, resolution_file=None):
    hp, cpp = os.path.join(OUT, 'hymn_index.json'), os.path.join(OUT, 'canon_parts.json')
    rp = resolution_file or os.path.join(OUT, 'mode_resolution.json')
    res = {c['id']: c for c in json.load(open(rp, encoding='utf-8'))['changes']} if os.path.exists(rp) else {}
    hi = json.load(open(hp, encoding='utf-8')); cp = json.load(open(cpp, encoding='utf-8'))
    ts = datetime.datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')
    bk = os.path.join(PROJ, 'output/backups', f'J2-before-mode-resolution-{ts}-' + ('revert' if revert else 'apply')); os.makedirs(bk, exist_ok=True)
    for f in (hp, cpp, rp):
        if os.path.exists(f): shutil.copy2(f, bk)
    n = 0
    for h in hi['hymns']:
        if revert:
            if 'mode_before_j2' in h:
                h['mode'] = h.pop('mode_before_j2'); h['mode_status'] = h.pop('status_before_j2'); n += 1
                h.pop('mode_resolution', None)
                for k, v in h.pop('mode_prev_fields_j2').items():   # exact restore: a field that did not exist before is removed again
                    if v is None: h.pop(k, None)
                    else: h[k] = v
            continue
        c = res.get(h['id'])
        if not c or h.get('mode_override') or 'mode_before_j2' in h or h['mode'] != c['old']: continue
        h['mode_before_j2'] = h['mode']; h['status_before_j2'] = h['mode_status']
        h['mode_prev_fields_j2'] = {k: h.get(k) for k in ('mode_index', 'mode_basis', 'mode_refs', 'mode_confidence', 'mode_review', 'mode_alternatives')}
        h['mode'] = c['new']; h['mode_status'] = 'reference_vote'
        h.setdefault('mode_index', c['index'] or c['old'])
        h['mode_refs'] = {**(h.get('mode_refs') or {}), **{k: (v if isinstance(v, str) else max(v, key=v.get)) for k, v in c['witnesses'].items() if k in 'EJLXD'}}
        h['mode_confidence'] = c['confidence']; h['mode_review'] = c['review_status']; h['mode_alternatives'] = sorted({c['old']} | set(h['mode_refs'].values()) - {c['new']})
        h['mode_resolution'] = {'class': c['class'], 'supporting': c['supporting'], 'against': c['against'], 'basis': c['basis'], 'witnesses': c['witnesses']}
        h['mode_basis'] = f"J2 list vote ({'+'.join(c['supporting'])}): the earlier {c['old']} is read as {c['new']}"
        n += 1
    cnt = collections.Counter(h['mode_status'] for h in hi['hymns'])
    hi['mode_fixes']['mode_status'] = dict(cnt)
    mp = {h['id']: h['mode'] for h in hi['hymns']}
    for cn in cp['canons'].values():
        for h in cn['hymns']:
            if h['id'] in mp and h.get('mode') != mp[h['id']] and not h.get('mode_override'): h['mode'] = mp[h['id']]
    write_json(hp, hi); write_json(cpp, cp)
    return n

if __name__ == '__main__':
    f = sys.argv[sys.argv.index('--file') + 1] if '--file' in sys.argv else None
    print(('reverted' if '--revert' in sys.argv else 'applied'), apply('--revert' in sys.argv, f))

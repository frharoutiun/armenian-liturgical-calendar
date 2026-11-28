#!/usr/bin/env python3
"""year_scrub: a combined «Մնկ. եւ Հմբ.» tag shows the printed hymn once and sets BOTH parts to it (source printed_directory_YYYY), for 2022 and 2026."""
import json, subprocess, sys, os, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D6 = os.path.join(ROOT, '..', '06 - Donatsooyts Digitization', 'output', 'directories_v4')
if not os.path.isdir(D6) and not os.environ.get('ALLOW_MISSING_SIBLING'):
    print('SKIPPED (required sibling data missing, nothing was tested): ' + D6 + ' (set ALLOW_MISSING_SIBLING=1 to accept)'); sys.exit(2)
for year in (2022, 2026):
    out = tempfile.mktemp(suffix='.json')
    r = subprocess.run([sys.executable, ROOT + '/tools/year_scrub.py', '--year', str(year), '--from-oracle', '--out', out], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    ov = json.load(open(out)); both = [(d, v) for d, v in ov['days'].items() if v.get('mankunk', {}).get('combined') and v.get('hampartsi', {}).get('combined')]
    assert len(both) >= 5, (year, len(both))
    for d, v in both:
        m, h = v['mankunk'], v['hampartsi']
        assert m['hymnId'] == h['hymnId'] and m['source'] == h['source'] == f'printed_directory_{year}', (year, d)
    one = [d for d, v in ov['days'].items() if v.get('mankunk') and not v['mankunk'].get('combined') and v.get('hampartsi') and not v['hampartsi'].get('combined')]
    assert all(ov['days'][d]['mankunk']['source'] == f'printed_directory_{year}' for d in one)
    print(year, 'combined days', len(both))
print('OK')

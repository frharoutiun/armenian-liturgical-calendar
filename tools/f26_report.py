#!/usr/bin/env python3
"""Round 17: write F22_HADOR_AGREEMENT.md from the json of f26_agreement.py plus the rules that cannot be measured."""
import json, sys, os, collections
sys.path.insert(0, os.path.dirname(__file__))
D6 = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/'
J = json.load(open(D6 + 'site_build/F22_HADOR_AGREEMENT.json')); R = J['rules']
def pct(x): return None if not x or not x.get('n') or x['n'] < 5 else x['agree'] / x['n']
def cell(x):
    if not x: return '-'
    if not x.get('n'): return '0 (n/a)' if x.get('note') else '0'
    return f"{x['agree']}/{x['n']} ({100*x['agree']/x['n']:.0f}%)"
THR = 0.90
def met(x): p = pct(x); return None if p is None else p >= THR
lines = ['# F22 - Do our principles agree with each Hador, the directories and sacredtradition.am?', '',
 f"Measurement only (no engine change). Generated {J['generated']} by `tools/f26_dump.mjs`, `tools/f26_agreement.py`, `tools/f26_report.py` (07 repo). Engine = shipped engine (commit after round 16): the 2026-2030 sweep (1,826 days) and the directory dates (8 years, only the days where the directory prints the part); directories = the eight printed Օրացոյց years (oracle.json, 2019 included); site = the 72 same-year 2026 sacredtradition.am days (Matins, Lauds, Vespers where cached). A rule is counted as MET by a source when it agrees on at least 90 % of the days where it applies (n >= 5).", '',
 '## 1. Measured rules', '',
 '| rule | Hador / record | statement | engine 2026-30 | engine on directory dates | directories | site (2026) | verdict |', '|---|---|---|---|---|---|---|---|']
flags = []
for k, v in R.items():
    e, ed, d, s = v.get('engine'), v.get('engine_on_directory_dates'), v.get('directories'), v.get('site')
    me, md, ms = met(e), met(d), met(s)
    verdict = []
    if me is False or met(ed) is False: verdict.append('ENGINE departs')
    if md is False: verdict.append('directories depart')
    if ms is False: verdict.append('site departs')
    if not verdict and (me or md or ms): verdict.append('met')
    lines.append(f"| {k} | {v['hador']} {v['record']} | {v['text']} | {cell(e)} | {cell(ed)} | {cell(d)} | {cell(s)} | {', '.join(verdict) or 'not enough days'} |")
    flags.append((k, v, me, met(ed), md, ms))
lines += ['', '## 2. Rules stated in the Hadors that are not measurable here (calendar, naming, or the rule text is missing)', '',
 '| # | record | statement | why not measured |', '|---|---|---|---|',
 '| 1 | 392 Ա | Volume II (Taregir) governs Volume I | principle; Hador 2 rows are measured above (H2-ROWS) |',
 '| 2 | 277 | the Taregir fixes the martyrs\' and fasts\' Harts, the Resurrection Hampartsi, the modes and the months | principle; the pointer phases are tested in part 4 |',
 '| 3 | 392 Դ | if the mode is not marked, count the modes from the Nativity «khtman» to Bun Barekendan | day mode: engine against the directories\' printed mode on every day (calendar, 100 % in the validation of the calgen) |',
 '| 5-7, 9, 23 | 392 Զ, Է, 391, 50, 313, 333, 253 | naming of saints, moved feasts, days kept like a Sunday, immovable measures, week counts of intervals | calendar, no hymn |',
 '| 10 | 168 | Resurrection Hampartsi displaced: two said when the same mode returns | measured as H1-168 for the mode; the pairing needs the displaced-turn bug fix of round 14c (the look-up used milliseconds) |',
 '| 12 | 171 | Wednesday morning song «Ես ասացի» | not a sharagan |',
 '| 14 | 173 | Friday Harts «այսպէս ասա...» | **rule text elided in the source** (the raw record has the same ellipsis): nothing to test; the Friday cycle comes from R-FRIDAY-HNK-CYCLE |',
 '| 17 | 176 | martyrs\' and common saints\' feasts without a proper Orhnutyun: «Martyrs\'» Տէր յերկնից from the mode | needs the list of days that take it |',
 '| 24 | 110 | week of the dead: Orhnutyun Resurrection «Տէր յերկնից» | a few days a year |',
 '| 25 | Sharagnots canon rubrics | «continue in order» notes | not read |',
 '| R-CYCLE-8MODES, R-AGHTSMI-POINTER, R-FEAST-COLLISION, R-SAME-HYMN-DUPLICATES, R-H2-YEAR-TABLE, R-H2-ANCHORS, R-H2-NO-FRIDAYS (hador_rules.json) | | principles and methods | R-FEAST-COLLISION and the pointers are exercised by the rows above; the pointer starts are part 4 |', '']
# headline
total = len(flags); mE = sum(1 for f in flags if f[2]); mD = sum(1 for f in flags if f[4]); mS = sum(1 for f in flags if f[5]); jE = sum(1 for f in flags if f[2] is not None); jD = sum(1 for f in flags if f[4] is not None); jS = sum(1 for f in flags if f[5] is not None)
lines += ['## 3. Headline', '',
 f"* {total} measurable Hador statements. Judged (enough days): engine {jE}, directories {jD}, site {jS}.",
 f"* Met at >= 90 %: engine {mE} of {jE}; directories {mD} of {jD}; site {mS} of {jS} (the site column rests on 0-11 days per rule: most rules have n = 0 or 1 in the 72 same-year days).",
 '* Rules the engine departs from (engine below 90 % on the 2026-2030 sweep or on the directory dates): ' + ', '.join(f[0] for f in flags if f[2] is False or f[3] is False) + '.',
 '* Rules the directories depart from: ' + ', '.join(f[0] for f in flags if f[4] is False) + '.',
 '* Rules the site departs from: ' + ', '.join(f[0] for f in flags if f[5] is False) + '.', '']
lines += ['## 4. Concrete departures (first dates; engine = 2026-2030 sweep, directories and site = the year of the date)', '', '| rule | source | dates |', '|---|---|---|']
for k, v in R.items():
    for src in ('engine', 'directories', 'site'):
        x = v.get(src)
        if x and x.get('departures') and (x['agree'] / max(x['n'], 1)) < 1: lines.append(f"| {k} | {src} | {', '.join(x['departures'])} |")
lines += ['', 'Caveats of the measurement: H1-50b (Hampartsi = last hymn of the Orhnutyun) uses the engine\'s own Orhnutyun list of the day as the reference for all three sources; the engine dropped the pairing in round 12 because the directories\' consensus beat it (0 of 23), and the directories do not print it either (0 of 35): the printed Lenten Sunday Hampartsi (e.g. «Որ գերագոյն» p.53) is not the last ode of the printed Orhnutyun (p.103); H1-33 (saints in fasts, penitence Orhnutyun) and H1-344 (martyrs\' Mankunk) use the day\'s name words to select the days and may include days the Hador does not mean; H1-178 is judged on consecutive printed days that sit in the 12-hymn cycle (the engine has the pointer disabled: 35 % against 78 % in the directories); the site column has 0-11 days per rule. 2016 and 2020 (leap years) have no Hador 2 row table in the lookup (`hador2_hymn_rows` keys the non-leap tables), so H2-ROWS covers 2013, 2015, 2017, 2019, 2022, 2026 and 2027, 2029, 2030 for the engine.', '']
open(D6 + 'site_build/F22_HADOR_AGREEMENT.md', 'w').write('\n'.join(lines))
print('\n'.join(lines[-8:]))

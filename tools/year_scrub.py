#!/usr/bin/env python3
"""Round 22: deterministic 'year scrub'. Turns the printed Օրացոյց of a year into data/calendar/year_overlays/<year>.json (no AI, no network).
Reader (all deterministic, text-layer + fixed grammar, reused from the directories_v4 pipeline of the 06 repo): PyMuPDF text -> tools/f10_parse_text_years.raw_entries/date_seq (day segmentation by «day weekday. mode.»)
 -> tools/f10_build_oracle.parse_tags (fixed tag grammar: part abbreviation Հրց./Մնկ./Ողր./Մեծ./Տրյ./Ճշ. շրկ./Հմբ./Օրհ., mode ձայն/կողմ letters, series letter, opening words) -> resolve() (longest-catalog-prefix 20/14/10/7 letters, then edit distance <= 2; confidence high/medium/low; mode agreement).
Overlay: a printed pick with status resolved and confidence high|medium (mode agreeing) is 'confident'; everything else (ambiguous, low, unresolved) goes to the review list and the engine keeps its own pick.
If the PDF has no text layer the tool OCRs the pages with tesseract (non-AI, classical OCR) when it is installed, and reports it; otherwise it stops and says so.
  python3 tools/year_scrub.py --year 2027 --pdf "Oracuyc 2027.pdf"            # new directory
  python3 tools/year_scrub.py --year 2026 --from-oracle                     # rebuild from the already parsed directories_v4/<year>.json (test mode)
  options: --keep-fraction 0.5 (leave-some-printed-out test, deterministic: keeps the printed days whose day-of-year is even), --out PATH, --dry-run"""
import json, sys, os, re, argparse, datetime, shutil, subprocess, tempfile, collections
SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); D6 = os.path.abspath(os.path.join(SITE, '..', '06 - Donatsooyts Digitization'))
sys.path.insert(0, os.path.join(D6, 'tools'))
PARTS = ['harts', 'metsatsutse', 'voghormya', 'der_hergnits', 'mankunk', 'jashoo', 'hampartsi']
def days_from_pdf(pdf, year):
    import fitz
    import f10_parse_text_years as P
    d = fitz.open(pdf); chars = sum(len(d[i].get_text().strip()) for i in range(min(d.page_count, 8)))
    ocr = False
    if chars < 200:
        if not shutil.which('tesseract'): raise SystemExit('the PDF has no text layer and tesseract is not installed: nothing to read')
        ocr = True; tmp = tempfile.mkdtemp(); txt = []
        for i in range(d.page_count):
            png = os.path.join(tmp, f'p{i}.png'); d[i].get_pixmap(dpi=200).save(png)
            txt.append(subprocess.run(['tesseract', png, '-', '-l', 'hye'], capture_output=True, text=True).stdout)
        raise SystemExit('OCR text produced (%d pages) but the OCR route is not yet wired to the day segmentation: save it as text and use --text' % len(txt))
    raw = P.raw_entries(pdf); dated = P.date_seq(raw, year); days = {}
    for dt, r in dated: days.setdefault(dt.isoformat(), {'raw': re.sub(r'\s+', ' ', r['text']).strip(), 'page': r.get('page'), 'printed_mode': r.get('mode'), 'weekday_abbr': r.get('weekday_abbr')})
    n = 366 if year % 4 == 0 else 365
    miss = [(datetime.date(year, 1, 1) + datetime.timedelta(k)).isoformat() for k in range(n) if (datetime.date(year, 1, 1) + datetime.timedelta(k)).isoformat() not in days]
    return days, {'ocr': ocr, 'raw_entries': len(raw), 'days_dated': len(days), 'missing_dates': len(miss)}
def build_year_from_days(days, year):
    import f10_build_oracle as B
    recs = {}
    for iso in sorted(days):
        v = days[iso]; raw = v.get('raw') or v.get('body_start') or ''; parts = {}
        for t in B.parse_tags(raw):
            if t['part'] in B.NONHYMN: continue
            r = B.resolve(t['part'], t['mode'], t['incipit_text'] or '', t['kind']); rec = dict(t, resolution=r)
            base = t['part']; parts[base if base not in parts else base + '#2'] = rec
        recs[iso] = {'date': iso, 'parts': parts}
    return recs
def build_overlay(recs, year, keep_fraction=1.0, source=''):
    days, review = {}, []
    for iso in sorted(recs):
        doy = datetime.date.fromisoformat(iso).timetuple().tm_yday
        if keep_fraction < 1.0 and doy % 2 != 0: continue
        for pname, rec in recs[iso]['parts'].items():
            base = pname.split('#')[0]; targets = {'mankunk+hampartsi': ['mankunk', 'hampartsi'], 'mankunk+jashoo': ['mankunk', 'jashoo']}.get(base, [base])
            r = rec['resolution']
            for part in targets:
                if part not in PARTS: continue
                row = {'source': f'printed_directory_{year}', 'combined': base in ('mankunk+hampartsi', 'mankunk+jashoo') or None, 'tag': rec['tag_verbatim'][:80], 'incipit': rec.get('incipit_text'), 'mode': rec.get('mode'), 'kind': rec.get('kind'), 'series': rec.get('series_no')}
                ok = r['status'] == 'resolved' and r.get('confidence') in ('high', 'medium') and r.get('hymn_id') and r.get('mode_agrees') is not False
                if ok and part not in days.setdefault(iso, {}): days[iso][part] = dict(row, hymnId=r['hymn_id'], page=r.get('page'), confidence=r['confidence'], match=r.get('match'))
                elif not ok: review.append(dict(row, date=iso, part=part, status=r['status'], confidence=r.get('confidence'), candidates=[c.get('hymn_id') for c in (r.get('candidates') or [])][:4], why='ambiguous / low / unresolved read: the engine keeps its own pick'))
    return {'schema': 'year-overlay/1', 'year': year, 'source': source, 'generated': datetime.datetime.now().isoformat(timespec='seconds'), 'rule': 'a confident printed pick replaces the engine pick for that date and part unless a Hador rule names another opening (then the conflict is flagged); the pointers are re-phased from the printed picks; low-confidence reads are not used', 'days': days, 'review': review}
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--year', type=int, required=True); ap.add_argument('--pdf'); ap.add_argument('--from-oracle', action='store_true'); ap.add_argument('--keep-fraction', type=float, default=1.0); ap.add_argument('--out'); ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args(); info = {}
    if a.from_oracle:
        recs = json.load(open(os.path.join(D6, 'output', 'directories_v4', f'{a.year}.json'), encoding='utf-8'))['days']; src = f'directories_v4/{a.year}.json (parsed by the deterministic readers)'
    elif a.pdf:
        days, info = days_from_pdf(a.pdf, a.year); recs = build_year_from_days(days, a.year); src = os.path.basename(a.pdf)
    else: raise SystemExit('give --pdf or --from-oracle')
    ov = build_overlay(recs, a.year, a.keep_fraction, src); ov['reader'] = info
    conf = sum(len(v) for v in ov['days'].values()); print(f"{a.year}: {conf} confident printed picks on {len(ov['days'])} days; {len(ov['review'])} reads sent to review; reader {info or 'directories_v4 (already parsed)'}")
    if a.dry_run: return
    out = a.out or os.path.join(SITE, 'data', 'calendar', 'year_overlays', f'{a.year}.json')
    if os.path.exists(out): shutil.copy2(out, out + '.bak-' + datetime.datetime.now().strftime('%Y%m%d%H%M%S'))
    tmp = out + '.tmp'; json.dump(ov, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False); json.load(open(tmp, encoding='utf-8')); os.replace(tmp, out)   # atomic: write, validate, publish
    idx = os.path.join(os.path.dirname(out), 'index.json')
    if not a.out:
        years = sorted({int(f[:4]) for f in os.listdir(os.path.dirname(out)) if re.fullmatch(r'\d{4}\.json', f)}); json.dump({'years': years}, open(idx + '.tmp', 'w')); os.replace(idx + '.tmp', idx)
    print('wrote', out)
if __name__ == '__main__': main()

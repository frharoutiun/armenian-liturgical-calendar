#!/usr/bin/env python3
"""F13: parse EVERY cached sacredtradition.am hours page (f9/*.html: 110401 Matins, 110402 Lauds, 110407 Vespers) into one table.
Extends f11_st_parse: keeps every hymn section (not only the first), separates Repose (Hangstean) from Orhnutyun, records the page's weekday/heading lines,
and resolves each printed opening to a hymn id / page / canon of the Sharagnots corpus (candidates kept; ambiguity recorded). Armenian kept verbatim.
Output: output/site_build/F13_site_days.json   python3 tools/f13_parse.py"""
import re, html, glob, json, os, datetime
D = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization'
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = D + '/output/reference/sacredtradition_cache/f9'
SERVICE = {'110401': 'matins', '110402': 'lauds', '110407': 'vespers'}
HEAD = {'ՀԱՐՑ': 'harts', 'ՄԵԾԱՑՈՒՍՑԷ': 'metsatsutse', 'ՈՂՈՐՄԵԱ': 'voghormya', 'ՏԷՐ ՅԵՐԿՆԻՑ': 'der_hergnits', 'ՄԱՆԿՈՒՆՔ': 'mankunk', 'ՀԱՄԲԱՐՁԻ': 'hampartsi', 'ՕՐՀՆՈՒԹԵԱՆ': 'orhnutyun', 'ԱՊԱՇԽԱՐՈՒԹԵԱՆ': 'orhnutyun', 'ՀԱՆԳՍՏԵԱՆ': 'hangstean'}
MODES = {'աձ': 'ԱՁ', 'ակ': 'ԱԿ', 'բձ': 'ԲՁ', 'բկ': 'ԲԿ', 'գձ': 'ԳՁ', 'գկ': 'ԳԿ', 'դձ': 'ԴՁ', 'դկ': 'ԴԿ'}
SER = set('ԱԲԳԴԵԶ')
def lines(t):
    t = re.sub(r'<script.*?</script>|<style.*?</style>', '', t, flags=re.S)
    return [l.strip() for l in html.unescape(re.sub(r'<[^>]+>', '\n', t)).split('\n') if l.strip()]
def parse_tag(tag):
    m = re.sub(r'[()]', '', tag).strip(); toks = re.findall(r'[^\s\.,։:]+', m)
    mode = next((MODES[x.lower()] for x in toks if x.lower() in MODES), None)
    ser = next((x for x in toks if x in SER), None)
    kind = ' '.join(x for x in toks[1:] if x.lower() not in MODES and x not in SER)
    return {'tag': m, 'mode': mode, 'series': ser, 'kind': kind}
def parse_page(path):
    L = lines(open(path, encoding='utf-8', errors='ignore').read()); secs = []
    head = {'weekday_line': None, 'titles': []}
    for i, l in enumerate(L):
        if re.match(r'^\d+ \w+ \d{4}y\. \w+', l):
            head['weekday_line'] = l
            for x in L[i + 1:i + 5]:
                if x.startswith('Կարգաւորութիւն') or re.search(r'[Ա-և]', x): break
                head['titles'].append(x)
            break
    for i, l in enumerate(L):
        if l == 'ՇԱՐԱԿԱՆ' and i + 1 < len(L) and L[i + 1].startswith('('):   # bare heading: the section is named only by the tag's first word (e.g. a second Harts at Vespers)
            d = parse_tag(L[i + 1]); d['opening'] = re.sub(r'\s+', ' ', L[i + 2] if i + 2 < len(L) else '')[:90]; d['part'] = 'bare_' + (d['tag'].split() or ['?'])[0].strip('.'); secs.append(d); continue
        m = re.match(r'^«?([^»]+?)»?\s+ՇԱՐԱԿԱՆ$', l) or re.match(r'^(ՇԱՐԱԿԱՆ)\s+(ՕՐՀՆՈՒԹԵԱՆ|ԱՊԱՇԽԱՐՈՒԹԵԱՆ|ՀԱՆԳՍՏԵԱՆ)', l)
        if not m: continue
        key = m.group(1).strip() if not l.startswith('ՇԱՐԱԿԱՆ') else m.group(2)
        part = HEAD.get(key)
        if not part: continue
        nxt = L[i + 1] if i + 1 < len(L) else ''
        tag = nxt if nxt.startswith('(') else ''
        body = L[i + 2] if tag else nxt
        titled = (not l.startswith('ՇԱՐԱԿԱՆ')) and not nxt.startswith('(') and i + 2 < len(L) and L[i + 2].startswith('(')
        if l.startswith('ՇԱՐԱԿԱՆ') or titled:   # Matins form (also Vespers/Lauds when a title line precedes the tag): title line (kind + mode), then the first stanza's source tag, then the text
            title = nxt; st = L[i + 2] if i + 2 < len(L) and L[i + 2].startswith('(') else ''
            body = L[i + 3] if st else (L[i + 2] if i + 2 < len(L) else '')
            d = parse_tag(title); d['stanza_tag'] = st.strip('()'); d['mode'] = d['mode']; d['series'] = None
            d['title_line'] = title
        else:
            d = parse_tag(tag) if tag else {'tag': '', 'mode': None, 'series': None, 'kind': ''}
            if tag.startswith('(') and body.rstrip('.') in SER and i + 3 < len(L): d['series_line'] = body; body = L[i + 3]
        d['opening'] = re.sub(r'\s+', ' ', body)[:90]; d['part'] = part; secs.append(d)
    return head, secs
def ak(x): return re.sub(r'[^ա-և]', '', (x or '').lower().replace('ու', 'ւ').replace('ը', ''))
def lev(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1]
def same_open(a, b, n=9):
    a, b = ak(a)[:n], ak(b)[:n]; k = min(len(a), len(b)); return k >= 5 and lev(a[:k], b[:k]) <= 2
_CP = None
def corpus():
    global _CP
    if _CP: return _CP
    cp = json.load(open(W + '/data/calendar/canon_parts.json'))['canons']; hi = {h['id']: h for h in json.load(open(W + '/data/calendar/hymn_index.json'))['hymns']}
    rows = []
    for cid, c in cp.items():
        for h in c['hymns']:
            rows.append({'id': h['id'], 'canon': cid, 'canon_title': re.sub(r'\s+', ' ', c.get('title') or ''), 'part': h.get('part'), 'mode': h.get('mode'), 'incipit': h.get('incipit'), 'page': h.get('page')})
    _CP = rows; return rows
def resolve(sec):
    """candidates whose incipit opens like the printed opening; prefer same part type and same mode; keep all candidates."""
    c = [r for r in corpus() if same_open(sec['opening'], r['incipit'])]
    pt = 'orhnutyun' if sec['part'] == 'hangstean' else sec['part']
    best = [r for r in c if r['part'] == pt and r['mode'] == sec['mode']] or [r for r in c if r['part'] == pt] or [r for r in c if r['mode'] == sec['mode']] or c
    return best, len(c)
if __name__ == '__main__':
    days = {}
    for f in sorted(glob.glob(CACHE + '/*.html')):
        ymd, im = os.path.basename(f)[:8], os.path.basename(f)[9:15]
        if im not in SERVICE or ymd[:4] != '2026': continue   # v1 table = the 2026 days; past-year pages are handled by tools/f13_v2.py
        iso = '%s-%s-%s' % (ymd[:4], ymd[4:6], ymd[6:]); head, secs = parse_page(f)
        d = days.setdefault(iso, {'date': iso, 'weekday': datetime.date.fromisoformat(iso).strftime('%a'), 'pages': [], 'titles': head['titles'], 'parts': []})
        d['pages'].append(SERVICE[im]); d['titles'] = d['titles'] or head['titles']
        seen = {}
        for s in secs:
            n = seen[s['part']] = seen.get(s['part'], 0) + 1
            best, ncand = resolve(s)
            s = dict(s, service=SERVICE[im], occurrence=n, page_id=im, resolved=[{k: r[k] for k in ('id', 'canon', 'part', 'mode', 'page', 'incipit')} for r in best[:6]], n_candidates_opening=ncand, ambiguous=len({r['id'] for r in best}) > 1)
            d['parts'].append(s)
    out = {'schema': 'f13-site-days/1', 'built': datetime.datetime.now().isoformat(timespec='seconds'), 'source': 'sacredtradition.am cached pages f9 (110401 matins, 110402 lauds, 110407 vespers)', 'days': days}
    p = W.replace(W, D) + '/output/site_build/F13_site_days.json'; open(p + '.tmp', 'w').write(json.dumps(out, ensure_ascii=False, indent=1)); os.replace(p + '.tmp', p)
    print(len(days), 'days;', sum(len(d['parts']) for d in days.values()), 'hymn sections;', sum(1 for d in days.values() if {'matins', 'lauds', 'vespers'} <= set(d['pages'])), 'days with all three services')

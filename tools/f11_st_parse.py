#!/usr/bin/env python3
"""Round 9: read the CACHED sacredtradition.am pages (no network): for each hymn section the site prints a directory-style tag in parentheses, e.g. «ՀԱՐՑ» ՇԱՐԱԿԱՆ / (Հրց. ապաշխարութեան դձ. Զ.) and then the hymn's text.
Output: output/reference/sacredtradition_cache/parsed_round9.json  {iso: {part: {tag, kind, mode, series, opening}}}   python3 tools/f11_st_parse.py"""
import re, html, glob, json, os, sys
D = os.environ.get('F10_DONATSOOYTS', '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization')
CACHE = D + '/output/reference/sacredtradition_cache'
HEAD = {'ՀԱՐՑ': 'harts', 'ՄԵԾԱՑՈՒՍՑԷ': 'metsatsutse', 'ՈՂՈՐՄԵԱ': 'voghormya', 'ՏԷՐ ՅԵՐԿՆԻՑ': 'der_hergnits', 'ՄԱՆԿՈՒՆՔ': 'mankunk', 'ՀԱՄԲԱՐՁԻ': 'hampartsi', 'ՕՐՀՆՈՒԹԵԱՆ': 'orhnutyun', 'ԱՊԱՇԽԱՐՈՒԹԵԱՆ': 'orhnutyun', 'ՀԱՆԳՍՏԵԱՆ': 'orhnutyun'}
MODES = {'աձ': 'ԱՁ', 'ակ': 'ԱԿ', 'բձ': 'ԲՁ', 'բկ': 'ԲԿ', 'գձ': 'ԳՁ', 'գկ': 'ԳԿ', 'դձ': 'ԴՁ', 'դկ': 'ԴԿ'}
SER = {'Ա': 'Ա', 'Բ': 'Բ', 'Գ': 'Գ', 'Դ': 'Դ', 'Ե': 'Ե', 'Զ': 'Զ'}
def lines(t):
    t = re.sub(r'<script.*?</script>|<style.*?</style>', '', t, flags=re.S)
    return [l.strip() for l in html.unescape(re.sub(r'<[^>]+>', '\n', t)).split('\n') if l.strip()]
def parse_tag(tag):
    m = re.sub(r'[()]', '', tag).strip(); toks = re.findall(r'[^\s\.,։:]+', m)
    mode = next((MODES[x.lower()] for x in toks if x.lower() in MODES), None)
    ser = next((x for x in toks if x in SER), None)
    kind = ' '.join(x for x in toks[1:] if x.lower() not in MODES and x not in SER)
    return {'tag': m, 'mode': mode, 'series': ser, 'kind': kind}
def parse(path):
    L = lines(open(path, encoding='utf-8', errors='ignore').read()); out = {}
    for i, l in enumerate(L):
        m = re.match(r'^«?([^»]+?)»?\s+ՇԱՐԱԿԱՆ$', l) or re.match(r'^(ՇԱՐԱԿԱՆ)\s+(ՕՐՀՆՈՒԹԵԱՆ|ԱՊԱՇԽԱՐՈՒԹԵԱՆ|ՀԱՆԳՍՏԵԱՆ)', l)
        if not m: continue
        key = m.group(1).strip() if not l.startswith('ՇԱՐԱԿԱՆ') else m.group(2)
        part = HEAD.get(key)
        if not part: continue
        nxt = L[i + 1] if i + 1 < len(L) else ''
        tag = nxt if nxt.startswith('(') else ''
        body = L[i + 2] if tag else nxt
        if part == 'orhnutyun' and not tag: tag, body = nxt, (L[i + 2] if i + 2 < len(L) else '')   # the Matins page prints «Օրհնութիւն համօրէն մարտիրոսաց ակ.» (kind + mode) as the title line
        d = parse_tag(tag) if tag else {'tag': '', 'mode': None, 'series': None, 'kind': ''}
        d['opening'] = re.sub(r'\s+', ' ', body)[:90]; out.setdefault(part, d)
    return out
if __name__ == '__main__':
    res = {}
    for f in sorted(glob.glob(CACHE + '/f9/*.html')):
        ymd, im = os.path.basename(f)[:8], os.path.basename(f)[9:15]
        iso = '%s-%s-%s' % (ymd[:4], ymd[4:6], ymd[6:])
        for part, d in parse(f).items(): res.setdefault(iso, {})[part] = dict(d, page=im)
    json.dump(res, open(CACHE + '/parsed_round9.json', 'w'), ensure_ascii=False, indent=1)
    print(len(res), 'days', sum(len(v) for v in res.values()), 'tags')
    for iso in sorted(res)[:3]: print(iso, json.dumps(res[iso], ensure_ascii=False)[:600])

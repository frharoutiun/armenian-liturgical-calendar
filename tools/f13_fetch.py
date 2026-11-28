#!/usr/bin/env python3
"""F13: ONE polite fetcher for sacredtradition.am (single owner: the F13 agent). queue lines '<iM> <yyyymmdd>'.
90-120 s jitter between requests; every page cached in f9/; cap 100; strain (>10 s, error, empty) => 15 min pause, double gap, skip page (no retry);
any HTTP status other than 200 or a clean 404 => stop the run. Lock file shared with fetch_queue.py."""
import os, sys, time, random, subprocess
D = '/Users/frharoutiun/Documents/Church/Coding/06 - Donatsooyts Digitization/output/reference/sacredtradition_cache'
OUT = D + '/f9'; LOG = OUT + '/requests.log'; LOCK = D + '/fetch.lock'
CAP = 100
if os.path.exists(LOCK):
    try:
        pid = int(open(LOCK).read().strip()); os.kill(pid, 0); print('another fetcher runs', pid); sys.exit(1)
    except (ValueError, ProcessLookupError): pass
open(LOCK, 'w').write(str(os.getpid()))
def log(s): open(LOG, 'a').write(s + '\n')
queue = [l.split() for l in open(sys.argv[1]) if l.strip() and not l.startswith('#')]
gap = (90, 120); n = 0
try:
    for im, ymd in queue:
        path = '%s/%s_%s.html' % (OUT, ymd, im)
        if os.path.exists(path) and os.path.getsize(path) > 0: continue
        if n >= CAP: log('F13 cap reached'); break
        url = 'https://www.sacredtradition.am/Calendar/zham.php?NM=0&iM=%s&iL=2&ymd=%s' % (im, ymd)
        t0 = time.time()
        r = subprocess.run(['curl', '-sS', '-m', '30', '-A', 'ArmenianLectionaryAudit/1.0 (church lectionary research; one page per 90-120 s)', '-o', path + '.tmp', '-w', 'http=%{http_code} bytes=%{size_download} t=%{time_total}', url], capture_output=True, text=True)
        n += 1; dt = time.time() - t0; info = r.stdout.strip() or ('error ' + r.stderr.strip()[:80])
        log('%s %s %s' % (ymd, im, info))
        size = os.path.getsize(path + '.tmp') if os.path.exists(path + '.tmp') else 0
        code = info.split('http=')[1][:3] if 'http=' in info else '000'
        if code == '404': log('F13: clean 404 for %s %s (page missing), continuing' % (ymd, im)); os.path.exists(path + '.tmp') and os.remove(path + '.tmp')
        elif code != '200' and code != '000': log('F13: HTTP %s on %s %s: STOPPING the run (needs the owner)' % (code, ymd, im)); os.path.exists(path + '.tmp') and os.remove(path + '.tmp'); break
        elif code == '000' or size < 2000 or dt > 10:
            if code == '200' and size >= 2000: os.replace(path + '.tmp', path)
            elif os.path.exists(path + '.tmp'): os.remove(path + '.tmp')
            log('F13 STRAIN on %s %s (%.1fs, %d bytes): pause 15 min, gap doubled' % (ymd, im, dt, size)); time.sleep(900); gap = (gap[0] * 2, gap[1] * 2)
        else: os.replace(path + '.tmp', path)
        time.sleep(random.uniform(*gap))
    log('F13 run finished or stopped after %d requests (pid %d)' % (n, os.getpid()))
finally:
    os.path.exists(LOCK) and os.remove(LOCK)

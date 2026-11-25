// F9: oracle-agreement test. The printed directories (2013-2026) name the Orhnutyun of each day by KIND and MODE; the engine must agree.
// Principles under test: the penitential Orhnutyun of the day's mode on fast days; the martyrs' Orhnutyun for martyrs' commemorations; the Harts of repose in the mirror mode;
// a hymn the Tonatsoyts names is not replaced by the first hymn of another canon. The fixture is a frozen sample; the full oracle run is tools/f9_compare.mjs.
import { createCalendar } from '../engine/calendar.mjs';
import { armKey, lev } from '../engine/hymns.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const fx = JSON.parse(fs.readFileSync(new URL('fixtures/f9_oracle_sample.json', import.meta.url), 'utf8')).rows;
const key = (s) => armKey(s).slice(0, 12);
const same = (a, b) => { const x = key(a), y = key(b); const n = Math.min(x.length, y.length, 10); return n >= 4 && lev(x.slice(0, n), y.slice(0, n), 2) <= 2; };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
// 1. the day the owner found wrong: 2026-11-25 (Wed, fast, tone ԲՁ): «Դարձո զցասումն», p.89
{ const o = cal.resolveDay('2026-11-25').canon.parts.find((p) => p.part === 'orhnutyun'); ok(o.source === 'orhnutyun_series_penitential' && same('Դարձո զցասումն', o.hymns[0].incipit) && o.hymns[0].page === 89, '2026-11-25 Orhnutyun = penitential ԲՁ «Դարձո զցասումն» p89 (was: ԱՁ «Հայր բազմողորմ» p87)'); }
// 2. agreement rates on the frozen sample
const stat = {};
for (const r of fx) {
  const day = cal.resolveDay(r.date); const parts = day.canon.parts.filter((p) => p.part === r.part && !p.suppressed); const hs = parts.flatMap((p) => p.hymns);
  const k = r.part + ':' + (r.kind || '-'); const s = (stat[k] = stat[k] || { n: 0, first: 0 }); s.n++;
  if (hs.length && same(r.incipit, hs[0].incipit)) s.first++;
}
for (const [k, s] of Object.entries(stat)) console.log('   ', k, s.first + '/' + s.n, (100 * s.first / s.n).toFixed(0) + '%');
const rate = (k) => (stat[k] ? stat[k].first / stat[k].n : 0);
ok(rate('orhnutyun:Ապշ.') >= 0.9, 'penitential Orhnutyun days agree with the printed directories (>= 90%)');
ok(rate('orhnutyun:Մրտ.') >= 0.7, "martyrs' Orhnutyun days agree (>= 70%; the rest have the martyr's own canon in the book)");
const all = Object.entries(stat).filter(([k]) => k.startsWith('orhnutyun')).reduce((a, [, s]) => [a[0] + s.first, a[1] + s.n], [0, 0]);
ok(all[0] / all[1] >= 0.72, 'all sampled Orhnutyun days: first hymn = printed incipit (>= 72%; before F9 about 39%)');
ok(rate('harts:Հնգ.') >= 0.55, 'Harts of repose in the mirror mode agree (>= 55%; before F9 about 0%)');
// 3. the series data is complete
const ser = JSON.parse(fs.readFileSync(new URL('data/calendar/orhnutyun_series.json', root), 'utf8')).series;
ok(['penitential', 'martyrs'].every((k) => ['ԱՁ', 'ԲՁ', 'ԳՁ', 'ԴՁ', 'ԱԿ', 'ԲԿ', 'ԳԿ', 'ԴԿ'].every((m) => ser[k] && ser[k][m] && ser[k][m].hymns.length)), 'both eight-mode series have a hymn list for every mode');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);

// Gospel pages of the Jashoo Avedaran books (ja / kg) returned by the engine on the Jashoo Gospel reading (engine/bookpages.mjs + data/calendar/gospel_pages.json).
// Run: node tests/test_gospel_pages.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createCalendar } = await import(pathToFileURL(path.join(site, 'engine', 'calendar.mjs')).href);
const cal = await createCalendar({ baseUrl: pathToFileURL(path.join(site, 'engine') + '/').href, dataUrl: pathToFileURL(path.join(site, 'data', 'calendar') + '/').href });
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } };
const jg = (iso) => cal.resolveDay(iso).readings.filter((x) => x.kind === 'gospel' && x.service && x.service.class === 'jashoo');
const one = (iso, cit) => jg(iso).find((x) => x.citationEn === cit);

// 1. an ordinary Sunday: the page the scans show (ja p.300 prints «Նոյեմբեր 29 - Դեկտեմբեր 5», Luke 13:1-9; kg photo 115 left page)
let r = one('2026-11-29', 'Luke 13:1-9');
ok(r && r.bookPages && r.bookPages.ja && r.bookPages.ja.page === 300 && r.bookPages.ja.confidence === 'high', 'Luke 13:1-9 on 2026-11-29 must be ja p.300 (high)');
ok(r && r.bookPages.kg && r.bookPages.kg.page === 227, 'Luke 13:1-9 on 2026-11-29 must be kg seq 227');
// 2. a year the pipeline was never run by hand: a different year must work the same (any date)
r = one('2033-11-27', 'Luke 13:1-9'); ok(!r || (r.bookPages && r.bookPages.ja), '2033: a Jashoo Gospel always carries a bookPages object');
// 3. a feast: the Nativity/Theophany Jashoo Gospel
r = one('2027-01-06', 'Matthew 1:18-25'); ok(r && r.bookPages.ja && r.bookPages.ja.page === 1, 'Jan 6: Matthew 1:18-25 is ja p.1');
// 4. owner ruling: Palm Sunday is Matthew 20:29-21:17, ja p.68 (round 4: the engine now follows the book, Matthew 20:29-21:17 at the Jashoo)
r = one('2026-03-29', 'Matthew 20:29–21:17'); ok(r && r.bookPages.ja && r.bookPages.ja.page === 68, 'Palm Sunday Jashoo Gospel (Matthew 20:29-21:17, round 4: the book wins) is ja p.68');
// 5. Assumption octave: the same reading is printed on different pages on different days (selector by the day's heading)
const pagesOf = (iso, cit) => { const x = one(iso, cit); return x && x.bookPages && x.bookPages.ja ? x.bookPages.ja.page : null; };
ok(pagesOf('2026-08-18', 'Luke 2:1-7') === 205 && pagesOf('2026-08-21', 'Luke 2:1-7') === 207 && pagesOf('2026-08-24', 'Luke 2:1-7') === 210, 'Assumption days 3, 6, 9 (Luke 2:1-7) are ja p.205, 207, 210');
ok(pagesOf('2026-08-17', 'Luke 1:39-56') === 203 && pagesOf('2026-08-20', 'Luke 1:39-56') === 206, 'Assumption days 2 and 5 (Luke 1:39-56) are ja p.203 and 206');
// 6. Marian feasts: the feast's Luke 1:39-56 is the permitted alternative, the day's own reading is carried in dayOwn
r = one('2026-12-09', 'Luke 1:39-56');
ok(r && r.bookPages.ja && r.bookPages.ja.page === 332, 'Dec 9: Luke 1:39-56 is ja p.332');
ok(r && r.bookPages.dayOwn && r.bookPages.dayOwn.record === 361 && r.bookPages.dayOwn.citationKey === 'Luke 14:25-27' && r.bookPages.dayOwn.ja.page === 308, 'Dec 9 2026: the day\'s own reading is record 361, Luke 14:25-27, ja p.308');
r = one('2026-11-21', 'Luke 1:39-56'); ok(r && r.bookPages.dayOwn && r.bookPages.dayOwn.record === 342, 'Nov 21 2026: the displaced record is 342');
// 7. a reading the book does not print has no page but is not an error
const all = []; for (let d = 1; d <= 31; d++) all.push(...jg('2026-03-' + String(d).padStart(2, '0')));
ok(all.every((x) => x.bookPages === undefined || x.bookPages === null || typeof x.bookPages === 'object'), 'bookPages is an object or absent');
// 8. kill switch
globalThis.__GOSPEL_PAGES_OFF = true; r = one('2026-11-29', 'Luke 13:1-9'); ok(r && r.bookPages === undefined, 'kill switch removes bookPages'); delete globalThis.__GOSPEL_PAGES_OFF;
// 9. every Jashoo Gospel of one full year has the field (a table gap shows up here)
// normalised citations (READ_CORR: recs 188, 215) key the table under the printed citation; gap recorded in the checkpoint
let n = 0, miss = 0; for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) for (const x of jg('2029-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'))) { n++; if (!x.bookPages && !((x.flags || []).includes('citation_normalised_L1_sweep') || (x.flags || []).some((f) => /^added_after_page_break/.test(f)))) miss++; }
ok(miss === 0, miss + ' of ' + n + ' Jashoo Gospels in 2029 have no bookPages: the table has a gap, rerun scripts/gospel_pages');
if (fails) { console.log(fails + ' failure(s)'); process.exit(1); }
console.log('gospel pages: all checks passed');

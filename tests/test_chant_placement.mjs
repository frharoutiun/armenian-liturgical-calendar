// Chants attach to the reading they precede (never a standalone card); run: node tests/test_chant_placement.mjs
import fs from 'fs'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (u) => { const p = decodeURIComponent(String(u).replace('file://', '')); const b = fs.readFileSync(p); return { ok: true, json: async () => JSON.parse(b), text: async () => b.toString() }; };
const { createCalendar } = await import(pathToFileURL(path.join(root, 'engine', 'calendar.mjs')).href);
const { attachRuleItems, posFor } = await import(pathToFileURL(path.join(root, 'chant-placement.mjs')).href);
const { refDisplay } = await import(pathToFileURL(path.join(root, 'engine', 'chants-day.mjs')).href);
const cal = await createCalendar({ baseUrl: pathToFileURL(path.join(root, 'engine') + '/').href, dataUrl: pathToFileURL(path.join(root, 'data', 'calendar') + '/').href });
let fails = 0; const bad = (m) => { fails++; console.log('FAIL', m); };
// synthetic placement rules
const R = (...b) => b.map((book) => ({ book }));
const it = (slot) => ({ slot });
let a = attachRuleItems(R('Isaiah', 'Romans', 'John'), [0, 1, 2], [it('psalm'), it('mesedi'), it('alleluia')]);
if (a.loose.length || a.byReading.get(0)[0].slot !== 'psalm' || a.byReading.get(1)[0].slot !== 'mesedi' || a.byReading.get(2)[0].slot !== 'alleluia') bad('standard placement');
a = attachRuleItems(R('Acts', 'John'), [0, 1], [it('psalm'), it('mesedi'), it('alleluia')]);
if (!a.byReading.get(0).some((x) => x.slot === 'psalm') || !a.byReading.get(1).some((x) => x.slot === 'mesedi') || !a.byReading.get(1).some((x) => x.slot === 'alleluia')) bad('Acts + Gospel placement');
a = attachRuleItems(R('Isaiah', 'Genesis'), [0, 1], [it('mesedi')]);
if (a.byReading.get(1)?.[0]?.slot !== 'mesedi') bad('no epistle: Meseti before second reading');
a = attachRuleItems([], [], [it('psalm'), it('alleluia')]);
if (a.byReading.size || a.loose.length !== 2) bad('no readings: chants stay standalone');
a = attachRuleItems(R('Isaiah'), [0], [it('psalm'), it('mesedi')]);
if (a.byReading.get(0).length !== 1 || a.loose.length !== 1) bad('single reading: psalm attached, Meseti loose');
if (refDisplay('Ps 64:2', 'Psalm 65:1') !== 'Psalm 64:2 [65:1]') bad('refDisplay');
// real days: every rule chant is either attached to a reading of the Jashoo list or reported loose, none lost
const dates = ['2026-11-29', '2026-04-08', '2027-03-10', '2026-03-04', '2026-12-25'];
for (const d of dates) {
  const day = await cal.resolveDay(d), items = (day.chantsRules && day.chantsRules.items) || [], rd = day.readings || [];
  const main = rd.map((r, i) => i).filter((i) => rd[i].service && rd[i].service.class === 'jashoo'), lead = main.length ? main : rd.map((r, i) => i);
  const { byReading, loose } = attachRuleItems(rd, lead, items);
  const n = [...byReading.values()].reduce((s, l) => s + l.length, 0) + loose.length;
  if (n !== items.length) bad(d + ' chant lost or duplicated ' + n + '/' + items.length);
  if (rd.length && lead.length && items.some((x) => x.slot === 'psalm') && !byReading.has(lead[0])) bad(d + ' psalm not attached to first reading');
  console.log(d, 'readings', rd.length, 'chants', items.map((x) => x.slot).join('+') || '-', 'attached', n - loose.length, 'loose', loose.length);
}
console.log(fails ? fails + ' FAILED' : 'chant placement OK'); process.exit(fails ? 1 : 0);

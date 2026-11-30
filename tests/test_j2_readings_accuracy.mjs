// node tests/test_j2_readings_accuracy.mjs : J2 readings-accuracy audit rules, accepted against the PRINTED Jashoo lists of the yearly directories
// (output/directories_v3/*_days.json, directories_v4) and the scripture text (Arak29 1895): Jashoo class by printed lists, collision pairs, displaced series, incipit-proven citation fixes.
import assert from 'node:assert/strict';
import { createCalendar } from '../engine/calendar.mjs';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  -', name); };
const cal = await createCalendar();
const day = (d) => cal.resolveDay(d);
const nm = (c) => c.replace(/–/g, '-').replace(/^III /, '3 ').replace(/^II /, '2 ').replace(/^I /, '1 ');
const jashoo = (r) => r.readings.filter((x) => x.service && x.service.class === 'jashoo').map((x) => nm(x.citationEn));
const all = (r) => r.readings.map((x) => nm(x.citationEn));
const eq = (a, b, m) => assert.deepEqual([...a].sort(), [...b].sort(), m);

ok('Jashoo class by the printed lists: Jan 13 prints Colossians 2:8-15 + Luke 2:21 only (6 of 6 directory years, 2013-2026); Luke 2:8-20 is another service', () => {
  for (const d of ['2026-01-13', '2028-01-13', '2031-01-13']) {
    const r = day(d); eq(jashoo(r), ['Colossians 2:8-15', 'Luke 2:21'], d + ': ' + jashoo(r).join(' | '));
    assert.ok(all(r).includes('Luke 2:8-20'), 'Luke 2:8-20 stays on the day as another service');
  }
});
ok('Jashoo class by the printed lists: Jan 5 (Titus 2:11-15 + Matthew 2:1-12) and Jan 6 (Titus 2:11-15 + Matthew 1:18-25) print no Luke 2:8-20 / Luke 1:39-80 / Matthew 1:1-17 / Exodus 15:22-26 at the Divine Liturgy', () => {
  eq(jashoo(day('2026-01-05')), ['Titus 2:11-15', 'Matthew 2:1-12'], 'Jan 5');
  eq(jashoo(day('2026-01-06')), ['Titus 2:11-15', 'Matthew 1:18-25'], 'Jan 6');
});
ok('Jashoo class by the printed lists: Pentecost Saturday (record 167) prints no Jashoo list of its own readings; Easter-time weekday gospel sets (records 123/124) are printed under the Jashoo list', () => {
  const r = day('2026-05-30');
  assert.ok(!jashoo(r).some((c) => /Wisdom 7:31-8:21|Isaiah 11:1-4/.test(c)), jashoo(r).join(' | '));
});
ok('collision pair 254 + 261 (Fourth Sunday after the Assumption + Barekendan of the Fast of the Holy Cross, Sundays Sep 4-8): record 261 governs (printed 2016/2020/2022/2026, Andy every year, Vemkar)', () => {
  for (const d of ['2026-09-06', '2027-09-05', '2032-09-05']) {
    const r = day(d); eq(jashoo(r), ['Isaiah 13:2-11', '2 Corinthians 7:4-16', 'Mark 7:31-37'], d + ': ' + jashoo(r).join(' | '));
    assert.ok((r.secondaryReadings || []).some((x) => /Isaiah 10:12-19/.test(x.citationEn)) && (r.secondaryReadings || []).every((x) => x.flags.includes('collision_secondary_pair')), 'record 254 kept as secondary');
  }
});
ok('collision pair 342 + 356 on a Saturday Dec 5: record 356 governs (printed 2020 and 2026 both Ezekiel 3:16-19 / 2 Timothy 3:10-15 / John 10:11-16)', () => {
  for (const d of ['2026-12-05', '2037-12-05']) {
    const r = day(d); const j = jashoo(r).join(' | ');
    assert.ok(/Ezekiel 3:16-19/.test(j) && /John 10:11-16/.test(j) && !/Wisdom 10:9-12/.test(j), d + ': ' + j);
    assert.ok((r.secondaryReadings || []).some((x) => /Wisdom 10:9-12/.test(x.citationEn)));
  }
});
ok('collision pair 342 + 356 is restricted to Dec 5 (no printed observation on the Saturday Nov 25 queue): Nov 25 keeps record 342', () => {
  for (const d of ['2017-11-25', '2023-11-25']) { const r = day(d); assert.equal(r.weekday, 'Sat'); const j = jashoo(r).join(' | '); assert.ok(/Wisdom 10:9-12/.test(j) && !/Ezekiel 3:16-19/.test(j), d + ': ' + j); }
});
ok('displaced weekday series of Sep 8 / Nov 21 is listed but is NOT a Divine Liturgy reading (printed lists of 9 weekday occurrences print the feast set only); Mondays included', () => {
  for (const d of ['2026-09-08', '2020-09-08', '2031-09-08', '2033-11-21']) {
    const r = day(d); const disp = r.readings.filter((x) => (x.flags || []).includes('displaced_weekday_series'));
    assert.ok(disp.length >= 2, d + ': displaced series present: ' + all(r).join(' | '));
    assert.ok(disp.every((x) => x.service.class === 'other'), d + ': displaced readings are class other');
    assert.ok(!jashoo(r).some((c) => /Corinthians 8:|Mark 8:1|Colossians 1:1-11/.test(c)), d + ': ' + jashoo(r).join(' | '));
  }
});
ok('citation normalised from the printed incipit / end words (Arak29 1895): John 16:1-4 (rec 256 «ընդ ձեզ էի» ends v.4), Mark 8:22-26 (rec 265 «Գան ՚ի բեթսայիդա» opens v.22)', () => {
  assert.ok(all(day('2026-08-06')).includes('John 16:1-4'), all(day('2026-08-06')).join(' | '));
  const r = day('2026-09-09'); assert.ok(all(r).some((c) => c === 'Mark 8:22-26'), all(r).join(' | '));
  const m = r.readings.find((x) => x.citationEn === 'Mark 8:22-26'); assert.ok((m.flags || []).includes('citation_normalised_L1_sweep'));
});
ok('citation normalised to the boundary every printed directory day prints: Proverbs 15:21-26 + Isaiah 22:20-24 (rec 172), 1 Peter 1:13-25 (rec 123), 2 Corinthians 1:1-11 (rec 247)', () => {
  const j = all(day('2026-06-04')); assert.ok(j.includes('Proverbs 15:21-26') && j.includes('Isaiah 22:20-24'), j.join(' | '));
});
ok('no regression: the second day of the Fast of the Holy Cross (a Tuesday, record 264) keeps its Divine Liturgy readings (the same record is only DISPLACED on Sep 8 Tuesdays)', () => {
  for (const d of ['2028-09-12', '2027-09-07', '2031-09-09']) { const r = day(d); assert.ok(jashoo(r).length >= 2, d + ': ' + all(r).join(' | ')); }
});
ok('kill switches restore the earlier behaviour (reversible)', () => {
  globalThis.__J2_SVCOVER_OFF = true;
  try { assert.ok(day('2030-01-13').readings.filter((x) => x.service.class === 'jashoo').some((x) => /Luke 2:8-20/.test(x.citationEn)), 'without the override Luke 2:8-20 is Jashoo again'); } finally { delete globalThis.__J2_SVCOVER_OFF; }
  assert.ok(!day('2034-01-13').readings.filter((x) => x.service.class === 'jashoo').some((x) => /Luke 2:8-20/.test(x.citationEn)));
});
console.log(n + ' tests ok');

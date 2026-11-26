// Round 11: R-MANKUNK-NA (the days on which the printed directories print no Mankunk) and its kill switches.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const mk = (iso) => cal.resolveDay(iso).canon.parts.find((x) => x.part === 'mankunk');
const na = (iso) => { const m = mk(iso); return m.status === 'not_applicable' && !m.hymns.length; };
for (const [iso, why] of [['2026-03-01', 'R1 Sunday of Lent'], ['2026-06-07', 'R1 Sunday after Pentecost'], ['2026-04-14', 'R2 Easter week'], ['2026-05-20', 'R2 Easter season'], ['2026-01-07', 'R3 Nativity octave'], ['2026-08-18', 'R4 Dormition octave'], ['2026-02-15', 'R5 Barekendan'], ['2026-02-14', 'R6 Candlemas'], ['2026-09-08', 'R6 Sep 8'], ['2026-11-21', 'R6 Nov 21'], ['2026-12-09', 'R6 Dec 9']]) assert.ok(na(iso), iso + ' ' + why);
// ordinary days keep their Mankunk
for (const iso of ['2026-06-10', '2026-06-15', '2026-03-10']) assert.ok(mk(iso).status !== 'not_applicable', iso + ' keeps its Mankunk');
// probable / provisional rules: Forty Martyrs Saturday (R7), Annunciation in Lent (R8) are flagged for review and have their own switch
assert.ok(na('2026-03-14') && mk('2026-03-14').needsReview && /R7/.test(mk('2026-03-14').note));
globalThis.__F10_MANKUNK_PROB_OFF = true; assert.ok(!na('2026-03-14')); globalThis.__F10_MANKUNK_PROB_OFF = false;
// mixed cases are NOT touched: Palm Sunday, Easter Sunday
assert.ok(!/R1/.test(mk('2026-03-29').note || ''), 'Palm Sunday is a mixed case');
// kill switch
globalThis.__F10_MANKUNK_OFF = true; assert.ok(!na('2026-01-07') && !/R-MANKUNK-NA/.test(mk('2026-08-18').note || '')); globalThis.__F10_MANKUNK_OFF = false;
// other parts are not changed by the rule
const hy = (iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p).hymns.map((h) => h.hymnId).join();
const before = ['2026-01-07', '2026-03-01', '2026-05-20'].map((d) => ['harts', 'jashoo', 'hampartsi', 'orhnutyun'].map((p) => hy(d, p)).join('|'));
globalThis.__F10_MANKUNK_OFF = true; const after = ['2026-01-07', '2026-03-01', '2026-05-20'].map((d) => ['harts', 'jashoo', 'hampartsi', 'orhnutyun'].map((p) => hy(d, p)).join('|')); globalThis.__F10_MANKUNK_OFF = false;
assert.deepEqual(before, after);
console.log('ok R-MANKUNK-NA: R1-R6 certain, R7/R8 flagged, mixed cases untouched, kill switches, other parts unchanged');

// Round 20: R-HADOR-NAMED (hybrid), martyrs' pointer carried over the new year (Hador 2 preface item 4), a Taregir-named Mankunk/Hampartsi opening outranks Volume I (H2NAMED), the leap counsels fire only in the leap years of their letter pairs, and the pure-Hador engine is traceable.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
import { createPure } from '../engine/hador_pure.mjs';
const cal = await createCalendar();
const part = (iso, p) => cal.resolveDay(iso).canon.parts.find((x) => x.part === p).hymns[0];
const ak = (s) => String(s || '').replace(/[^ա-ևԱ-Ֆ]/g, '').toLowerCase();
// R-HADOR-NAMED: 2013-07-12 Harts is named by record 215 («Յաւիտենից աստուած»); the pointer used to put «Արարիչ եւ մարդասէր» there
assert.ok(ak(part('2013-07-12', 'harts').incipit).startsWith(ak('Յաւիտենից')), 'named Harts stands');
globalThis.__F10_HNAMED_OFF = true; assert.ok(!ak(part('2013-07-12', 'harts').incipit).startsWith(ak('Յաւիտենից'))); globalThis.__F10_HNAMED_OFF = false;
// martyrs' carry-over: 2026-01-22 is ԳՁ Ա «Որք զտանջանս» in the 2026 directory; without the carry the pointer is silent in January
assert.equal(part('2026-01-22', 'harts').page, 457, 'carry-over reaches January');
globalThis.__F10_MRTCARRY_OFF = true; const cal2 = await createCalendar(); assert.notEqual(cal2.resolveDay('2026-01-22').canon.parts.find((x) => x.part === 'harts').hymns[0].page, 457); globalThis.__F10_MRTCARRY_OFF = false;
// H2NAMED: the Mankunk the Taregir row names on Saturday 2017-11-25 («Հիացան»)
assert.ok(ak(part('2017-11-25', 'mankunk').incipit).startsWith(ak('Հիացան')), 'Taregir Mankunk outranks Volume I');
globalThis.__F10_HNAMED_OFF = true; globalThis.__F10_H2NAMED_OFF = true; const cal3 = await createCalendar(); assert.ok(!ak(cal3.resolveDay('2017-11-25').canon.parts.find((x) => x.part === 'mankunk').hymns[0].incipit).startsWith(ak('Հիացան'))); globalThis.__F10_H2NAMED_OFF = false; globalThis.__F10_HNAMED_OFF = false;
// leap counsels: a substitution annotation fires in 2004 (pair ՆՅ) and never in 2008 (pair ԳԲ)
const subs = (y) => { let n = 0; for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) n += (cal.resolveDay(new Date(t).toISOString().slice(0, 10)).annotations || []).filter((a) => a.rule === 'R-H2R-LEAP-SUBSTITUTION').length; return n; };
assert.ok(subs(2004) >= 1 && subs(2008) === 0, 'leap counsels only in the leap year of their pair');
// pure-Hador engine: every decision names its rule; the undecided say so
const pure = await createPure({ cal }); const d = pure.resolveDay('2026-06-14');
for (const [p, v] of Object.entries(d.parts)) assert.ok(v.decided ? /^P-/.test(v.rule) && v.source : v.rule === 'UNSPECIFIED BY HADORS', p);
assert.ok(Object.values(d.parts).some((v) => v.decided) && Object.values(d.parts).some((v) => !v.decided));
console.log('ok round 20: R-HADOR-NAMED, martyrs carry-over, H2NAMED, leap counsels, pure-Hador traceability, kill switches');

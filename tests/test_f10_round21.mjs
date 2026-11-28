// Round 21: martyrs' cycle day set. (1) an own-day Harts is recognised by its opening (2026-02-02 «Զինուորութիւնք» no longer consumes a step); (2) a martyrs/common-saints day inside a fast (penitential Orhnutyun) still consumes a step.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const page = (iso) => cal.resolveDay(iso).canon.parts.find((x) => x.part === 'harts').hymns[0].page;
// the 2026 directory prints ԴՁ Ա p461 on 02-03, ԴՁ Բ p462 on 02-05, ԴԿ Ա p464 on 02-09 and on 10-26
assert.deepEqual(['2026-02-03', '2026-02-05', '2026-02-09', '2026-10-26'].map(page), [461, 462, 464, 464]);
globalThis.__F10_MRTOWNKEY_OFF = true; const c2 = await createCalendar(); assert.notEqual(c2.resolveDay('2026-02-03').canon.parts.find((x) => x.part === 'harts').hymns[0].page, 461); globalThis.__F10_MRTOWNKEY_OFF = false;
globalThis.__F10_MRTPEN_OFF = true; globalThis.__F10_MRTCUEFIX_OFF = true; /* pass 4: the cue-day fix makes the penitential-day rule redundant for 2026-10-26: both are switched off */ const c3 = await createCalendar(); assert.notEqual(c3.resolveDay('2026-10-26').canon.parts.find((x) => x.part === 'harts').hymns[0].page, 464); globalThis.__F10_MRTPEN_OFF = false; globalThis.__F10_MRTCUEFIX_OFF = false;
// the Gordzk does not end the Harts' place: 2026-06-07 Der Hergnits follows the Harts p355 (the site prints «Որ զարդարեաց», p355)
const dh = async (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'der_hergnits').hymns[0].page;
assert.equal(await dh(cal, '2026-06-07'), 355);
globalThis.__F10_GORDZK_OFF = true; const c4 = await createCalendar(); assert.notEqual(await dh(c4, '2026-06-07'), 355); globalThis.__F10_GORDZK_OFF = false;
// an empty Voghormya follows the Harts' place: 2026-07-19 has a Voghormya now
const vo = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'voghormya').hymns.length;
assert.ok(await vo(cal, '2026-07-19') >= 1);
globalThis.__F10_INHEMPTY_OFF = true; const c5 = await createCalendar(); assert.equal(await vo(c5, '2026-07-19'), 0); globalThis.__F10_INHEMPTY_OFF = false;
console.log('ok round 21: martyrs cycle day set (own-day opening, penitential saints days), Gordzk inside a place, kill switches');

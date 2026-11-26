// Round 23: L1 sweep integration. R-ORH-SAINT-NOCUE: a saint day with no Hador-named Orhnutyun takes the martyrs' series of the day's mode.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const orh = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'orhnutyun').hymns[0].page;
assert.equal(orh(cal, '2026-09-24'), 439, 'hierarchs of 24 Sept: the martyrs\' series of the day\'s mode (ԳՁ, «Զարիական մահ» p439), as the 2015 directory prints');
globalThis.__F10_ORHNOCUE_OFF = true; assert.notEqual(orh(await createCalendar(), '2026-09-24'), 439); globalThis.__F10_ORHNOCUE_OFF = false;
// ER-J1 is opt-in (owner decision pending on the ԲԿ member): default off changes nothing, on gives the series of the day's mode
const jas = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'jashoo').hymns[0].page;
const off0 = jas(cal, '2027-07-13'); globalThis.__F10_ERJ1_ON = true; assert.equal(jas(await createCalendar(), '2027-07-13'), 303); globalThis.__F10_ERJ1_ON = false; assert.equal(jas(await createCalendar(), '2027-07-13'), off0);
console.log('ok round 23: R-ORH-SAINT-NOCUE, ER-J1');

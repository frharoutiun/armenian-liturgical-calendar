// Round 23: L1 sweep integration. R-ORH-SAINT-NOCUE: a saint day with no Hador-named Orhnutyun takes the martyrs' series of the day's mode.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const orh = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'orhnutyun').hymns[0].page;
assert.equal(orh(cal, '2026-09-24'), 439, 'hierarchs of 24 Sept: the martyrs\' series of the day\'s mode (ԳՁ, «Զարիական մահ» p439), as the 2015 directory prints');
globalThis.__F10_ORHNOCUE_OFF = true; assert.notEqual(orh(await createCalendar(), '2026-09-24'), 439); globalThis.__F10_ORHNOCUE_OFF = false;
// ER-J1: the Jashoo of a martyrs' day with no named opening is the common-series hymn of the day's mode (2026-08-04: Andrew the general, ԱԿ day -> «Ի տաճարի» p55, as the 2015 and 2026 directories print)
const jas = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'jashoo').hymns[0].page;
assert.equal(jas(cal, '2026-08-04'), 55);
globalThis.__F10_ERJ1_OFF = true; assert.notEqual(jas(await createCalendar(), '2026-08-04'), 55); globalThis.__F10_ERJ1_OFF = false;
console.log('ok round 23: R-ORH-SAINT-NOCUE, ER-J1');

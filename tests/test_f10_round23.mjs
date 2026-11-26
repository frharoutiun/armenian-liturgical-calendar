// Round 23: L1 sweep integration. R-ORH-SAINT-NOCUE: a saint day with no Hador-named Orhnutyun takes the martyrs' series of the day's mode.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const orh = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'orhnutyun').hymns[0].page;
assert.equal(orh(cal, '2026-09-24'), 439, 'hierarchs of 24 Sept: the martyrs\' series of the day\'s mode (ԳՁ, «Զարիական մահ» p439), as the 2015 directory prints');
globalThis.__F10_ORHNOCUE_OFF = true; assert.notEqual(orh(await createCalendar(), '2026-09-24'), 439); globalThis.__F10_ORHNOCUE_OFF = false;
console.log('ok round 23: R-ORH-SAINT-NOCUE');
